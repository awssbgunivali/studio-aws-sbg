import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Eye, FileSpreadsheet, Loader2, Mail, Plus, Search, Send, Square, Trash2, Users } from 'lucide-react';
import { useAppState } from '../../state/AppStateContext';
import { MODES } from '../../data/modes';
import { DEFAULT_THEME, THEMES } from '../../data/theme';
import { supabase } from '../../lib/supabase';
import { currentGroup, gid } from '../../lib/group';
import { buildPdf, captureNode, downloadBlob, wait, zipFiles } from '../../utils/download';
import { certificateFileName, fullName, isEmail, parseRecipientsCsv } from '../../utils/certificates';
import GridCard from '../canvas/grid/GridCard';
import { Dialog, useConfirm } from '../ui/Dialog';
import { useToast } from '../Toast';

const DEFAULT_SUBJECT = 'Seu certificado · {evento}';
const defaultMessage = (groupName) => `Olá, {nome}!\n\nSegue em anexo o seu certificado de participação no {evento}.\n\nFoi um prazer ter você com a gente. Até o próximo encontro!\n\n${groupName}`;

const STATUS = {
  pending: { label: 'Pendente', cls: 'text-ui-faint' },
  sent: { label: 'Enviado', cls: 'text-ui-success', icon: CheckCircle2 },
  error: { label: 'Erro', cls: 'text-ui-danger', icon: AlertTriangle },
};

const blobToBase64 = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1]);
  r.onerror = reject;
  r.readAsDataURL(blob);
});

// Membros do GRUPO em uso (a equipe lê a lista com e-mail): nome e e-mail para a lista
async function fetchMembers() {
  const { data, error } = await supabase.rpc('list_group_members', { g: gid() });
  if (error) throw error;
  return (data ?? []).filter((p) => !p.pending && p.full_name?.trim() && isEmail(p.email)).map((p) => ({ id: p.user_id, full_name: p.full_name, email: p.email })).sort((a, b) => a.full_name.localeCompare(b.full_name));
}

// Participantes e envio: CSV, membros do site ou manual; baixa os PDFs num .zip ou envia cada
// certificado por e-mail (Edge Function send-certificate, só core/líder). Os participantes ficam
// salvos no próprio projeto (privado), com o status de cada envio.
export default function CertificateSender({ open, onClose }) {
  const { mode, slides, currentSlide: slide, updateSlideFields, globalSettings } = useAppState();
  const { showToast, updateToast } = useToast();
  const confirm = useConfirm();
  const fileRef = useRef(null);
  const renderRef = useRef(null);
  const stopRef = useRef(false);
  const [renderName, setRenderName] = useState(null);
  const [busy, setBusy] = useState(null); // 'zip' | 'send' | null
  const [progress, setProgress] = useState('');
  const [members, setMembers] = useState(null);
  const [memberQuery, setMemberQuery] = useState('');
  const [draft, setDraft] = useState({ firstName: '', lastName: '', email: '' });
  const [csvErrors, setCsvErrors] = useState([]);

  const recipients = slide?.recipients ?? [];
  const setRecipients = (list) => updateSlideFields({ recipients: list });
  const subject = slide?.emailSubject ?? DEFAULT_SUBJECT;
  const message = slide?.emailMessage ?? defaultMessage(currentGroup()?.name ?? '');
  const { width, height } = MODES[mode].canvasSize;
  const bg = (THEMES[globalSettings.theme] || THEMES[DEFAULT_THEME]).bg;

  useEffect(() => { if (!open) { setMembers(null); setCsvErrors([]); } }, [open]);

  if (!slide || slide.type !== 'certificate') return null;

  // Junta sem repetir e-mail (o que já estava na lista mantém o status)
  const addRecipients = (rows) => {
    const byEmail = new Map(recipients.map((r) => [r.email, r]));
    let added = 0;
    for (const r of rows) {
      if (!byEmail.has(r.email)) { byEmail.set(r.email, { ...r, status: 'pending' }); added++; }
    }
    setRecipients([...byEmail.values()]);
    return added;
  };

  async function importCsv(file) {
    const { rows, errors } = parseRecipientsCsv(await file.text());
    setCsvErrors(errors);
    const added = addRecipients(rows);
    showToast(`${added} participante${added === 1 ? '' : 's'} importado${added === 1 ? '' : 's'}${errors.length ? ` · ${errors.length} linha(s) com problema` : ''}.`, errors.length ? 'info' : 'success');
  }

  async function loadMembers() {
    try {
      setMembers(await fetchMembers());
    } catch (e) {
      setMembers([]);
      showToast(`Não foi possível carregar os membros: ${e.message}`, 'error');
    }
  }

  const addMember = (m) => {
    const [first, ...rest] = m.full_name.trim().split(/\s+/);
    addRecipients([{ firstName: first, lastName: rest.join(' '), email: m.email.toLowerCase() }]);
  };

  const addManual = () => {
    if (!draft.firstName.trim() || !isEmail(draft.email)) return showToast('Preencha nome e um e-mail válido.', 'info');
    if (!addRecipients([{ firstName: draft.firstName.trim(), lastName: draft.lastName.trim(), email: draft.email.trim().toLowerCase() }])) {
      return showToast('Esse e-mail já está na lista.', 'info');
    }
    setDraft({ firstName: '', lastName: '', email: '' });
  };

  // Renderiza o certificado de UMA pessoa (fora da tela) e devolve o PDF
  async function renderPdf(name) {
    setRenderName(name);
    await wait(60);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await wait(120);
    const jpg = await captureNode(renderRef.current, { width, height, backgroundColor: bg, format: 'jpg' });
    return buildPdf([jpg], width, height);
  }

  async function downloadAll() {
    if (!recipients.length) return;
    setBusy('zip');
    stopRef.current = false;
    const tid = showToast('Gerando os certificados…', 'info', { persist: true });
    try {
      const files = [];
      for (let i = 0; i < recipients.length && !stopRef.current; i++) {
        const name = fullName(recipients[i]);
        setProgress(`Gerando ${i + 1} de ${recipients.length}`);
        updateToast(tid, `Gerando ${i + 1} de ${recipients.length}: ${name}`);
        files.push({ name: certificateFileName(name), blob: await renderPdf(name) });
      }
      downloadBlob(await zipFiles(files), `certificados-${(slide.title || 'evento').normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase()}.zip`);
      updateToast(tid, `${files.length} certificados baixados em .zip.`, 'success');
    } catch (e) {
      updateToast(tid, `Não foi possível gerar: ${e.message}`, 'error');
    } finally {
      setBusy(null);
      setRenderName(null);
      setProgress('');
    }
  }

  async function sendAll({ onlyPending = true } = {}) {
    const targets = recipients.filter((r) => !onlyPending || r.status !== 'sent');
    if (!targets.length) return showToast('Todos já receberam o certificado.', 'info');
    const ok = await confirm({
      title: `Enviar ${targets.length} certificado${targets.length === 1 ? '' : 's'} por e-mail?`,
      description: `Cada pessoa recebe o próprio PDF, com o assunto “${fill(subject)}”. Confira o modelo na prévia antes de enviar.`,
      confirmLabel: 'Enviar agora',
    });
    if (!ok) return;
    setBusy('send');
    stopRef.current = false;
    let list = [...recipients];
    let sent = 0;
    let failed = 0;
    try {
      for (const target of targets) {
        if (stopRef.current) break;
        const name = fullName(target);
        setProgress(`Enviando ${sent + failed + 1} de ${targets.length}: ${name}`);
        let status = 'sent';
        let errorMsg = '';
        try {
          const pdf = await renderPdf(name);
          const { data, error } = await supabase.functions.invoke('send-certificate', {
            body: { group_id: gid(), to: target.email, name, subject: fill(subject), message: fill(message, true), filename: certificateFileName(name), pdfBase64: await blobToBase64(pdf) },
          });
          if (error) {
            // A mensagem do servidor vem no corpo da resposta
            const detail = await error.context?.json?.().catch(() => null);
            throw new Error(detail?.error || error.message);
          }
          if (!data?.ok) throw new Error(data?.error || 'resposta inesperada');
          sent++;
        } catch (e) {
          status = 'error';
          errorMsg = e.message;
          failed++;
          // Sem SMTP configurado ou sem permissão: não adianta continuar
          if (/não configurado|Só o líder|login/i.test(e.message)) {
            list = list.map((r) => (r.email === target.email ? { ...r, status, error: errorMsg } : r));
            setRecipients(list);
            showToast(e.message, 'error');
            return;
          }
        }
        list = list.map((r) => (r.email === target.email ? { ...r, status, error: errorMsg || undefined, sentAt: status === 'sent' ? new Date().toISOString() : r.sentAt } : r));
        setRecipients(list);
      }
      showToast(`${sent} enviado${sent === 1 ? '' : 's'}${failed ? ` · ${failed} com erro (veja na lista)` : ''}.`, failed ? 'error' : 'success');
    } finally {
      setBusy(null);
      setRenderName(null);
      setProgress('');
    }
  }

  // Campos do assunto/mensagem ({nome} fica para o servidor trocar por pessoa)
  function fill(text, keepName = false) {
    const values = { evento: slide.title?.trim() || '', data: slide.date?.trim() || '', local: slide.location?.trim() || '', horas: slide.hours?.trim() || '' };
    return text.replace(/\{(evento|data|local|horas|nome)\}/gi, (m, k) => (k.toLowerCase() === 'nome' ? (keepName ? m : '') : values[k.toLowerCase()]));
  }

  const counts = recipients.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] || 0) + 1 }), {});
  const q = memberQuery.trim().toLowerCase();
  const inList = new Set(recipients.map((r) => r.email));
  const shownMembers = (members ?? []).filter((m) => !q || `${m.full_name} ${m.email}`.toLowerCase().includes(q));

  return (
    <Dialog open={open} onClose={() => { if (!busy) onClose(); }} title="Participantes e envio" description="Cada pessoa recebe o próprio certificado em PDF. A lista fica salva só neste projeto (privado)." width="max-w-4xl" labelledBy="cert-title">
      <div className="grid md:grid-cols-[minmax(0,1fr)_18rem] gap-5 px-5 pb-5">
        {/* Lista */}
        <section className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <button type="button" className="ui-btn ui-btn-sm" onClick={() => fileRef.current?.click()} disabled={!!busy}><FileSpreadsheet className="w-3.5 h-3.5" /> Importar CSV</button>
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files[0]; if (f) importCsv(f); e.target.value = ''; }} />
            <button type="button" className="ui-btn ui-btn-sm" onClick={loadMembers} disabled={!!busy}><Users className="w-3.5 h-3.5" /> Membros do site</button>
            {recipients.length > 0 && (
              <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm ml-auto hover:!text-ui-danger" disabled={!!busy} onClick={async () => { if (await confirm({ title: 'Limpar a lista?', description: 'Remove todos os participantes deste certificado.', confirmLabel: 'Limpar', danger: true })) setRecipients([]); }}>
                <Trash2 className="w-3.5 h-3.5" /> Limpar
              </button>
            )}
          </div>
          <p className="ui-hint !mt-0 mb-3">CSV com as colunas <strong>nome, sobrenome, email</strong> (ou <strong>nome completo, email</strong>). Separador vírgula ou ponto e vírgula.</p>
          {csvErrors.length > 0 && (
            <details className="mb-3 text-xs text-ui-danger">
              <summary className="cursor-pointer">{csvErrors.length} linha(s) do CSV ignoradas</summary>
              <ul className="mt-1 ml-4 list-disc text-ui-muted">{csvErrors.slice(0, 20).map((e) => <li key={e}>{e}</li>)}</ul>
            </details>
          )}

          {members && (
            <div className="mb-4 rounded-lg border border-ui-line">
              <label className="flex items-center gap-2 px-3 h-9 border-b border-ui-line">
                <Search className="w-3.5 h-3.5 text-ui-faint" />
                <input className="flex-1 bg-transparent outline-none text-[13px]" placeholder="Buscar membro" value={memberQuery} onChange={(e) => setMemberQuery(e.target.value)} aria-label="Buscar membro" />
                <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm !h-7" onClick={() => shownMembers.forEach((m) => !inList.has(m.email.toLowerCase()) && addMember(m))}>Adicionar todos</button>
              </label>
              <ul className="max-h-44 overflow-y-auto ui-scroll divide-y divide-ui-line">
                {shownMembers.map((m) => (
                  <li key={m.id} className="flex items-center gap-2 px-3 py-1.5 text-[13px]">
                    <span className="flex-1 min-w-0 truncate">{m.full_name} <span className="text-ui-faint">· {m.email}</span></span>
                    {inList.has(m.email.toLowerCase()) ? <CheckCircle2 className="w-4 h-4 text-ui-success" aria-label="Na lista" /> : (
                      <button type="button" className="ui-icon-btn ui-icon-btn-sm" onClick={() => addMember(m)} aria-label={`Adicionar ${m.full_name}`}><Plus className="w-4 h-4" /></button>
                    )}
                  </li>
                ))}
                {!shownMembers.length && <li className="px-3 py-3 text-xs text-ui-faint">Nenhum membro encontrado.</li>}
              </ul>
            </div>
          )}

          <div className="rounded-lg border border-ui-line overflow-hidden">
            <div className="grid grid-cols-[1fr_1fr_1.4fr_auto] gap-2 p-2 border-b border-ui-line bg-ui-2/50">
              <input className="ui-input !h-8" placeholder="Nome" value={draft.firstName} onChange={(e) => setDraft({ ...draft, firstName: e.target.value })} aria-label="Nome" />
              <input className="ui-input !h-8" placeholder="Sobrenome" value={draft.lastName} onChange={(e) => setDraft({ ...draft, lastName: e.target.value })} aria-label="Sobrenome" />
              <input className="ui-input !h-8" placeholder="e-mail" type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && addManual()} aria-label="E-mail" />
              <button type="button" className="ui-icon-btn ui-icon-btn-sm bg-ui-3" onClick={addManual} aria-label="Adicionar participante" title="Adicionar"><Plus className="w-4 h-4" /></button>
            </div>
            <ul className="max-h-72 overflow-y-auto ui-scroll divide-y divide-ui-line">
              {recipients.map((r) => {
                const st = STATUS[r.status] || STATUS.pending;
                const StIcon = st.icon;
                const name = fullName(r);
                return (
                  <li key={r.email} className="flex items-center gap-2 px-3 py-2 text-[13px]">
                    <span className="flex-1 min-w-0">
                      <span className="block truncate font-medium">{name}</span>
                      <span className="block truncate text-[11px] text-ui-faint">{r.email}</span>
                      {r.status === 'error' && r.error && <span className="block text-[11px] text-ui-danger truncate" title={r.error}>{r.error}</span>}
                    </span>
                    <span className={`inline-flex items-center gap-1 text-[11px] ${st.cls}`}>{StIcon && <StIcon className="w-3.5 h-3.5" />}{st.label}</span>
                    <button type="button" className="ui-icon-btn ui-icon-btn-sm" onClick={() => updateSlideFields({ previewName: name })} aria-label={`Ver certificado de ${name}`} title="Ver na prévia"><Eye className="w-4 h-4" /></button>
                    <button type="button" className="ui-icon-btn ui-icon-btn-sm hover:!text-ui-danger" disabled={!!busy} onClick={() => setRecipients(recipients.filter((x) => x.email !== r.email))} aria-label={`Remover ${name}`} title="Remover"><Trash2 className="w-4 h-4" /></button>
                  </li>
                );
              })}
              {!recipients.length && <li className="px-3 py-8 text-center text-sm text-ui-muted">Nenhum participante ainda. Importe um CSV, puxe os membros do site ou adicione acima.</li>}
            </ul>
          </div>
          {recipients.length > 0 && (
            <p className="mt-2 text-[11px] text-ui-faint tabular-nums">
              {recipients.length} participante{recipients.length === 1 ? '' : 's'} · {counts.sent || 0} enviado{counts.sent === 1 ? '' : 's'} · {counts.pending || 0} pendente{counts.pending === 1 ? '' : 's'}{counts.error ? ` · ${counts.error} com erro` : ''}
            </p>
          )}
        </section>

        {/* E-mail e ações */}
        <aside className="flex flex-col gap-3">
          <div>
            <label htmlFor="cert-subject" className="ui-label">Assunto do e-mail</label>
            <input id="cert-subject" className="ui-input" value={subject} maxLength={200} onChange={(e) => updateSlideFields({ emailSubject: e.target.value })} />
          </div>
          <div>
            <label htmlFor="cert-message" className="ui-label">Mensagem</label>
            <textarea id="cert-message" className="ui-input !min-h-[11rem]" value={message} maxLength={5000} onChange={(e) => updateSlideFields({ emailMessage: e.target.value })} />
            <p className="ui-hint">{'{nome}'}, {'{evento}'}, {'{data}'}, {'{local}'} e {'{horas}'} viram os valores de cada certificado.</p>
          </div>
          {busy ? (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-ui-muted flex items-center gap-2" aria-live="polite"><Loader2 className="w-3.5 h-3.5 animate-spin" /> {progress}</p>
              <button type="button" className="ui-btn ui-btn-danger" onClick={() => { stopRef.current = true; }}><Square className="w-3.5 h-3.5" /> Parar</button>
            </div>
          ) : (
            <>
              <button type="button" className="ui-btn ui-btn-primary" disabled={!recipients.length} onClick={() => sendAll()}>
                <Send className="w-4 h-4" /> {counts.sent ? `Enviar pendentes (${recipients.length - counts.sent})` : `Enviar por e-mail (${recipients.length})`}
              </button>
              {counts.sent > 0 && (
                <button type="button" className="ui-btn ui-btn-sm" onClick={() => sendAll({ onlyPending: false })}><Mail className="w-3.5 h-3.5" /> Reenviar para todos</button>
              )}
              <button type="button" className="ui-btn" disabled={!recipients.length} onClick={downloadAll}><Download className="w-4 h-4" /> Baixar PDFs (.zip)</button>
            </>
          )}
          <p className="ui-hint">O envio usa o e-mail configurado no Supabase (Edge Function <code>send-certificate</code>) e só funciona para o líder e o core team.</p>
        </aside>
      </div>

      {/* Certificado de cada pessoa, renderizado fora da tela para virar PDF */}
      {renderName !== null && (
        <div aria-hidden="true" style={{ position: 'fixed', left: -100000, top: 0, pointerEvents: 'none' }}>
          <GridCard mode={mode} slides={slides} slide={{ ...slide, recipientName: renderName }} globalSettings={globalSettings} exportCardRef={renderRef} />
        </div>
      )}
    </Dialog>
  );
}
