import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CalendarClock, Check, ExternalLink, Loader2, RotateCcw, Send, ShieldCheck, Trash2, X } from 'lucide-react';
import { InstagramIcon, LinkedinIcon } from '../canvas/BrandIcons';
import { useAppState } from '../../state/AppStateContext';
import { useAuth } from '../../state/AuthContext';
import { MODES } from '../../data/modes';
import { DEFAULT_THEME, THEMES } from '../../data/theme';
import { buildPdf, captureNode, wait } from '../../utils/download';
import { buildCaption } from '../../utils/caption';
import { loadMentions, toLinkedinText } from '../../lib/mentions';
import { reviewProject } from '../../utils/review';
import {
  CHANNELS, STATUS, approveSocialPost, cancelSocialPost, captionLimitFor, createSocialPost, deleteSocialPost, kickPublisher, listSocialPosts, notifyPublication, rejectSocialPost, resubmitSocialPost, retrySocialPost, uploadPostMedia, validatePost,
} from '../../lib/socialPosts';
import { Dialog, useConfirm } from '../ui/Dialog';
import DateTimeField from '../fields/DateTimeField';
import { useToast } from '../Toast';
import CaptionEditor from './CaptionEditor';
import { groupBrand } from '../../lib/groupBrand';

const CHANNEL_ICON = { instagram: InstagramIcon, linkedin: LinkedinIcon };
const TONE = { success: 'text-ui-success', accent: 'text-ui-accent', danger: 'text-ui-danger', warn: 'text-[#ff9900]', muted: 'text-ui-faint' };

const when = (iso) => new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const inOneHour = () => new Date(Math.ceil((Date.now() + 30 * 60_000) / 900_000) * 900_000).toISOString();

// Publicar nas redes do grupo (Instagram e LinkedIn) direto do Studio: agora ou agendado. Exporta os
// slides, envia as mídias, grava o post na fila e o workflow do n8n publica. A aba "Fila" acompanha
// o que está agendado, publicado ou com erro.
export default function PublishDialog({ open, onClose }) {
  const { mode, slides, globalSettings, updateGlobalSettings, slideNodes, exportCardRef, projectTitle, approval, approvalAvailable, cloudId } = useAppState();
  const { showToast } = useToast();
  const { profile } = useAuth();
  // Líder publica e agenda direto; o core envia para o líder aprovar (aprovou, o post entra na fila no horário escolhido)
  const leader = profile?.role === 'leader';
  const confirm = useConfirm();
  const [tab, setTab] = useState('new');
  const [channels, setChannels] = useState(['instagram', 'linkedin']);
  const [scheduled, setScheduled] = useState(false);
  const [publishAt, setPublishAt] = useState(inOneHour);
  const [busy, setBusy] = useState('');
  const [posts, setPosts] = useState(null);
  const [listError, setListError] = useState('');

  const caption = globalSettings.caption ?? '';
  const setCaption = (v) => updateGlobalSettings({ caption: v });
  const { width, height } = MODES[mode].canvasSize;
  const backgroundColor = (THEMES[globalSettings.theme] || THEMES[DEFAULT_THEME]).bg;
  const handle = (globalSettings.instagramHandle || groupBrand().instagram).replace(/^@/, '');
  const problems = validatePost({ channels, caption, imageCount: slides.length, scheduled, publishAt });
  const limit = captionLimitFor(channels);
  // Avisos que não impedem de publicar, só apontam o que costuma passar batido
  const review = reviewProject({ slides, mode, caption, approval: approvalAvailable && cloudId ? approval : null });

  const load = useCallback(() => listSocialPosts().then((rows) => { setPosts(rows); setListError(''); }).catch((e) => { setListError(e.message); setPosts((p) => p ?? []); }), []);

  useEffect(() => {
    if (!open) return;
    load();
    // Sem legenda ainda: já deixa a montagem local como ponto de partida
    if (!globalSettings.caption?.trim()) updateGlobalSettings({ caption: buildCaption(slides, mode) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Enquanto algum post estiver na fila ou publicando, atualiza sozinho
  const live = posts?.some((p) => p.status === 'scheduled' || p.status === 'publishing' || p.status === 'pending_approval');
  useEffect(() => {
    if (!open || !live) return;
    const id = setInterval(load, 15_000);
    return () => clearInterval(id);
  }, [open, live, load]);

  const toggleChannel = (c) => setChannels((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));

  async function submit() {
    if (busy || problems.length) return;
    const names = channels.map((c) => CHANNELS[c].label).join(' e ');
    const ok = await confirm(leader ? {
      title: scheduled ? `Agendar para ${when(publishAt)}?` : `Publicar agora no ${names}?`,
      description: scheduled
        ? `O post vai ao ar sozinho nesse horário no ${names}. Até lá dá para cancelar na aba Fila.`
        : `Vai ao ar de verdade no ${names}, nas contas do grupo. Depois de publicado, só dá para apagar direto na rede.`,
      confirmLabel: scheduled ? 'Agendar' : 'Publicar',
    } : {
      title: 'Enviar para o líder aprovar?',
      description: `O líder recebe um aviso (e-mail e painel do site). Se aprovar, o post entra na fila ${scheduled ? `para ${when(publishAt)}` : 'e sai assim que for aprovado'} no ${names}. Se pedir ajustes, você vê o motivo na aba Fila.`,
      confirmLabel: 'Enviar para aprovação',
    });
    if (!ok) return;

    const postId = crypto.randomUUID();
    try {
      setBusy('Exportando os slides…');
      await wait(250); // as miniaturas acompanham a edição com um pequeno atraso
      const opts = { width, height, backgroundColor, pixelRatio: 1, format: 'jpg' };
      const blobs = [];
      for (let i = 0; i < slides.length; i++) {
        setBusy(`Exportando slide ${i + 1} de ${slides.length}…`);
        blobs.push(await captureNode(slideNodes.current.get(slides[i].id) || exportCardRef.current, opts));
      }
      const wantsPdf = channels.includes('linkedin');
      if (wantsPdf) setBusy('Montando o PDF do LinkedIn…');
      const pdf = wantsPdf ? await buildPdf(blobs, width, height) : null;

      setBusy('Enviando as imagens…');
      const { imageUrls, pdfUrl } = await uploadPostMedia(postId, { images: channels.includes('instagram') ? blobs : [], pdf });

      setBusy(!leader ? 'Enviando para aprovação…' : scheduled ? 'Agendando…' : 'Publicando…');
      await createSocialPost({
        id: postId,
        title: projectTitle || slides.find((s) => s.title?.trim())?.title || 'Post',
        caption,
        channels,
        imageUrls,
        pdfUrl,
        linkedinCaption: channels.includes('linkedin') ? toLinkedinText(caption.trim(), loadMentions()) : null,
        publishAt: scheduled ? new Date(publishAt).toISOString() : new Date().toISOString(),
        status: leader ? 'scheduled' : 'pending_approval',
      });
      if (!leader) {
        setBusy('Avisando o líder…');
        const sent = await notifyPublication(postId, 'requested');
        showToast(sent.ok ? 'Enviado para aprovação. O líder foi avisado por e-mail e no painel do site.' : `Enviado para aprovação (o líder vê no painel do site). O e-mail não saiu: ${sent.error}`, sent.ok ? 'success' : 'info');
      } else {
        if (!scheduled) kickPublisher(postId);
        showToast(scheduled ? `Agendado para ${when(publishAt)}.` : 'Post enviado para publicação. Acompanhe na aba Fila.');
      }
      await load();
      setTab('queue');
    } catch (err) {
      console.error('Erro ao publicar:', err);
      showToast(`Não foi possível ${!leader ? 'enviar para aprovação' : scheduled ? 'agendar' : 'publicar'}: ${err?.message || err}`, 'error');
    } finally {
      setBusy('');
    }
  }

  const act = async (fn, okMsg, errPrefix) => {
    try {
      await fn();
      if (okMsg) showToast(okMsg);
    } catch (e) {
      showToast(`${errPrefix}: ${e.message}`, 'error');
    }
    load();
  };

  const remove = async (post) => {
    if (!(await confirm({ title: `Excluir “${post.title}” da fila?`, description: 'Só remove o registro e as imagens daqui. O que já foi publicado continua nas redes.', confirmLabel: 'Excluir', danger: true }))) return;
    act(() => deleteSocialPost(post), 'Post removido da fila.', 'Não foi possível excluir');
  };

  const queueCount = posts?.filter((p) => p.status === 'scheduled' || p.status === 'publishing' || p.status === 'pending_approval').length ?? 0;

  // Líder aprova: o post entra na fila no horário que o core escolheu (se já passou, sai em instantes) e o autor é avisado
  const approve = async (post) => {
    const late = new Date(post.publish_at).getTime() < Date.now();
    if (late && !(await confirm({ title: 'O horário escolhido já passou', description: 'Se você aprovar agora, o post sai em instantes nas redes.', confirmLabel: 'Aprovar e publicar' }))) return;
    await act(async () => {
      await approveSocialPost(post.id);
      if (late) kickPublisher(post.id);
      const sent = await notifyPublication(post.id, 'approved');
      if (!sent.ok) showToast(`Aprovado. O e-mail para quem criou não saiu: ${sent.error}`, 'info');
    }, late ? 'Aprovado: publicando em instantes.' : `Aprovado: entra na fila para ${when(post.publish_at)}.`, 'Não foi possível aprovar');
  };
  const reject = (post, reason) => act(async () => {
    await rejectSocialPost(post.id, reason);
    const sent = await notifyPublication(post.id, 'rejected');
    if (!sent.ok) showToast(`Pedido de ajustes salvo. O e-mail para quem criou não saiu: ${sent.error}`, 'info');
  }, 'Ajustes pedidos: quem criou o post foi avisado.', 'Não foi possível pedir ajustes');
  const resubmit = (post) => act(async () => {
    await resubmitSocialPost(post.id);
    const sent = await notifyPublication(post.id, 'requested');
    if (!sent.ok) showToast(`Reenviado. O e-mail para o líder não saiu: ${sent.error}`, 'info');
  }, 'Reenviado para o líder aprovar.', 'Não foi possível reenviar');

  return (
    <Dialog open={open} onClose={() => { if (!busy) onClose(); }} title="Publicar nas redes" description={leader ? 'Instagram e LinkedIn do grupo, agora ou agendado.' : 'Prepare o post: o líder aprova e ele entra na fila no horário que você escolher.'} width="max-w-3xl" labelledBy="publish-title">
      <div className="px-5 pb-5">
        <div className="ui-segmented w-full sm:w-72 mb-4" role="tablist" aria-label="Publicar">
          <button type="button" role="tab" aria-selected={tab === 'new'} onClick={() => setTab('new')}><Send className="w-3.5 h-3.5" /> Novo post</button>
          <button type="button" role="tab" aria-selected={tab === 'queue'} onClick={() => setTab('queue')}>
            <CalendarClock className="w-3.5 h-3.5" /> Fila{queueCount > 0 ? ` · ${queueCount}` : ''}
          </button>
        </div>

        {tab === 'new' ? (
          <div className="flex flex-col gap-4">
            <fieldset>
              <legend className="ui-label">Onde publicar</legend>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(CHANNELS).map(([id, c]) => {
                  const Ico = CHANNEL_ICON[id];
                  const on = channels.includes(id);
                  return (
                    <label key={id} className={`flex items-start gap-2.5 rounded-xl p-3 h-full cursor-pointer transition-colors ${on ? 'bg-ui-accent-soft shadow-[inset_0_0_0_1px_var(--color-ui-accent)]' : 'bg-ui-2 hover:bg-ui-3'}`}>
                      <input type="checkbox" className="ui-check mt-0.5" checked={on} onChange={() => toggleChannel(id)} />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 text-[13px] font-semibold"><Ico className="w-4 h-4" aria-hidden="true" /> {c.label}</span>
                        <span className="block text-[11px] text-ui-muted leading-snug mt-0.5">
                          {id === 'instagram' ? `Carrossel (JPG, até ${c.maxImages} imagens) no perfil do grupo.` : 'Carrossel em PDF na página do grupo.'}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <CaptionEditor value={caption} onChange={setCaption} limit={limit} mode={mode} slides={slides} handle={handle} minHeight="10rem" />

            <fieldset>
              <legend className="ui-label">{leader ? 'Quando' : 'Quando publicar (depois de aprovado)'}</legend>
              <div className="flex flex-wrap items-center gap-3">
                <div className="ui-segmented" role="radiogroup" aria-label="Quando publicar">
                  <button type="button" role="radio" aria-checked={!scheduled} aria-pressed={!scheduled} onClick={() => setScheduled(false)}>{leader ? 'Agora' : 'Assim que aprovar'}</button>
                  <button type="button" role="radio" aria-checked={scheduled} aria-pressed={scheduled} onClick={() => setScheduled(true)}><CalendarClock className="w-3.5 h-3.5" /> Agendar</button>
                </div>
                {scheduled && <div className="w-64"><DateTimeField label="Publicar em" value={publishAt} onChange={(v) => setPublishAt(v || '')} /></div>}
              </div>
              {scheduled && <p className="ui-hint">O n8n confere a fila a cada minuto, então pode sair com até 1 minuto de diferença.</p>}
            </fieldset>

            {problems.length > 0 && (
              <ul className="flex flex-col gap-1 text-[12px] text-ui-danger" role="alert">
                {problems.map((p) => <li key={p} className="flex items-start gap-1.5"><AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" /> {p}</li>)}
              </ul>
            )}

            {review.length > 0 && (
              <div className="rounded-lg bg-ui-2 px-3 py-2.5">
                <p className="text-[12px] font-medium text-ui-text mb-1">Vale conferir antes de publicar</p>
                <ul className="flex flex-col gap-1 text-[12px] text-ui-muted">
                  {review.map((p) => <li key={p} className="flex items-start gap-1.5"><AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-ui-accent" /> {p}</li>)}
                </ul>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-ui-faint">{slides.length} slides · {width}×{height}</p>
              <div className="flex gap-2">
                <button type="button" className="ui-btn ui-btn-ghost" onClick={onClose} disabled={!!busy}>Fechar</button>
                <button type="button" className="ui-btn ui-btn-primary" onClick={submit} disabled={!!busy || problems.length > 0}>
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : !leader ? <ShieldCheck className="w-4 h-4" /> : scheduled ? <CalendarClock className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                  {busy || (!leader ? 'Enviar para aprovação' : scheduled ? 'Agendar' : 'Publicar agora')}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <Queue posts={posts} error={listError} me={profile?.id} leader={leader} onApprove={approve} onReject={reject} onResubmit={resubmit} onCancel={(p) => act(() => cancelSocialPost(p.id), 'Agendamento cancelado.', 'Não foi possível cancelar')} onRetry={(p) => act(async () => { await retrySocialPost(p.id); kickPublisher(p.id); }, 'Nova tentativa enviada.', 'Não foi possível tentar de novo')} onDelete={remove} />
        )}
      </div>
    </Dialog>
  );
}

function Queue({ posts, error, me, leader, onApprove, onReject, onResubmit, onCancel, onRetry, onDelete }) {
  const [rejecting, setRejecting] = useState(null); // id do post cujo motivo está sendo escrito
  const [reason, setReason] = useState('');
  if (posts === null) return <div className="py-12 flex justify-center text-ui-muted"><Loader2 className="w-5 h-5 animate-spin" aria-label="Carregando" /></div>;
  return (
    <div>
      {error && <p className="pb-3 text-[12px] text-ui-danger" role="alert">Não foi possível carregar a fila: {error}</p>}
      {posts.length === 0 && !error && <p className="py-12 text-center text-sm text-ui-muted">Nada na fila ainda. Os posts publicados e agendados aparecem aqui.</p>}
      <ul className="flex flex-col gap-2">
        {posts.map((p) => {
          const st = STATUS[p.status] || { label: p.status, tone: 'muted' };
          return (
            <li key={p.id} className="rounded-xl bg-ui-2 p-3">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold truncate">{p.title}</p>
                  <p className="text-[11px] text-ui-faint">
                    <span className={`font-semibold ${TONE[st.tone]}`}>{st.label}</span> · {['scheduled', 'pending_approval'].includes(p.status) ? `para ${when(p.publish_at)}` : when(p.updated_at)}
                  </p>
                </div>
                <div className="flex items-center gap-0.5 flex-shrink-0">
                  {p.status === 'pending_approval' && leader && (
                    <>
                      <button type="button" className="ui-btn ui-btn-primary ui-btn-sm" onClick={() => onApprove(p)}><Check className="w-3.5 h-3.5" /> Aprovar</button>
                      <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => { setRejecting(rejecting === p.id ? null : p.id); setReason(''); }} aria-expanded={rejecting === p.id}>Pedir ajustes</button>
                    </>
                  )}
                  {p.status === 'rejected' && (p.created_by === me || leader) && <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => onResubmit(p)}><Send className="w-3.5 h-3.5" /> Reenviar</button>}
                  {(p.status === 'scheduled' || ((p.status === 'pending_approval' || p.status === 'rejected') && (p.created_by === me || leader))) && <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => onCancel(p)}><X className="w-3.5 h-3.5" /> Cancelar</button>}
                  {(p.status === 'failed' || p.status === 'partial') && <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => onRetry(p)}><RotateCcw className="w-3.5 h-3.5" /> Tentar de novo</button>}
                  {p.status !== 'publishing' && <button type="button" className="ui-icon-btn ui-icon-btn-sm hover:!text-ui-danger" onClick={() => onDelete(p)} aria-label={`Excluir ${p.title}`} title="Excluir da fila"><Trash2 className="w-4 h-4" /></button>}
                </div>
              </div>
              {p.status === 'rejected' && (
                <p className="mt-2 text-[12px] rounded-lg bg-ui-1 px-2.5 py-2"><span className="text-ui-danger font-medium">O líder pediu ajustes:</span> {p.rejected_reason || 'sem motivo escrito'}</p>
              )}
              {rejecting === p.id && (
                <form className="mt-2 flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); onReject(p, reason); setRejecting(null); }}>
                  <label>
                    <span className="ui-label">O que precisa mudar?</span>
                    <textarea className="ui-input" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: trocar a data, revisar a legenda…" autoFocus />
                  </label>
                  <div className="flex gap-2 justify-end">
                    <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => setRejecting(null)}>Voltar</button>
                    <button type="submit" className="ui-btn ui-btn-primary ui-btn-sm">Enviar pedido de ajustes</button>
                  </div>
                </form>
              )}
              <ul className="mt-2 flex flex-col gap-1">
                {p.channels.map((c) => {
                  const r = p.results?.[c];
                  const Ico = CHANNEL_ICON[c];
                  return (
                    <li key={c} className="flex items-start gap-2 text-[12px] min-h-5">
                      <Ico className="w-3.5 h-3.5 mt-0.5 text-ui-muted flex-shrink-0" aria-hidden="true" />
                      <span className="font-medium">{CHANNELS[c].label}</span>
                      {r?.status === 'published' && (
                        <span className="inline-flex items-center gap-4 min-w-0 flex-1">
                          {/* O card todo já diz "Publicado": só repete por canal quando o post saiu em parte */}
                          {p.status !== 'published' && <span className="text-ui-success inline-flex items-center gap-1"><Check className="w-3.5 h-3.5" /> publicado</span>}
                          {r.url && <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-ui-accent hover:underline inline-flex items-center gap-1 whitespace-nowrap">Ver post <ExternalLink className="w-3 h-3" /></a>}
                        </span>
                      )}
                      {r?.status === 'failed' && <span className="text-ui-danger min-w-0 break-words">falhou: {r.error || 'erro desconhecido'}</span>}
                      {!r && p.status === 'canceled' && <span className="text-ui-faint">cancelado</span>}
                      {!r && (p.status === 'scheduled' || p.status === 'publishing') && <span className="text-ui-faint">aguardando</span>}
                      {!r && p.status === 'pending_approval' && <span className="text-ui-faint">sai depois que o líder aprovar</span>}
                      {!r && p.status === 'rejected' && <span className="text-ui-faint">não publicado</span>}
                      {!r && (p.status === 'failed' || p.status === 'partial') && <span className="text-ui-muted min-w-0">sem confirmação — confira na rede se saiu antes de tentar de novo</span>}
                      {!r && p.status === 'published' && <span className="text-ui-faint">não publicado neste post</span>}
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
