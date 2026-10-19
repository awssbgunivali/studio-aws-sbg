import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown, ArrowUp, CalendarClock, ChevronDown, ChevronUp, Clock, Copy, ExternalLink, EyeOff, Info, Laptop, Link2, Loader2, Paintbrush, Pencil, Plus, Power, Smartphone, Star, Timer, Trash2, Undo2,
} from 'lucide-react';
import { useConfirm } from '../ui/Dialog';
import Sheet from '../ui/Sheet';
import { useToast } from '../Toast';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { UserMenu } from '../studio/TopBar';
import Icon from '../ui/Icon';
import LinksPreview from './LinksPreview';
import DateTimeField from '../fields/DateTimeField';
import ImageField from '../fields/ImageField';
import { captionFromFileName, galleryUrl, uploadAsset } from '../../lib/gallery';
import { groupBrand } from '../../lib/groupBrand';
import {
  EMPTY_PAGE, linksUrl, deleteLink, getLinkPage, groupLinks, isHttpUrl, linkStatus, listLinks, moveGroup, moveWithinGroup, patchLink, publicView,
  saveLink, saveLinkPage, saveOrder,
} from '../../lib/links';

const STATUS = {
  live: { text: 'No ar', dot: 'bg-ui-success', cls: 'text-ui-success' },
  scheduled: { text: 'Agendado', dot: 'bg-ui-accent', cls: 'text-ui-accent' },
  off: { text: 'Desligado', dot: 'bg-ui-faint', cls: 'text-ui-muted' },
  ended: { text: 'Encerrado', dot: 'bg-ui-faint', cls: 'text-ui-faint' },
};

const EMPTY = { title: '', url: 'https://', description: '', group_label: '', enabled: true, highlight: false, countdown: true, starts_at: null, ends_at: null };
const FIELDS = ['title', 'url', 'description', 'group_label', 'enabled', 'highlight', 'countdown', 'starts_at', 'ends_at'];
const norm = (v) => (v === undefined || v === '' ? null : v);
const same = (a, b) => FIELDS.every((k) => norm(a?.[k]) === norm(b?.[k]));
const NEW_ID = '__novo';

const when = (iso) => new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Explica em uma frase o que acontece com o link no horário da prévia */
function explain(link, at) {
  const st = linkStatus(link, at);
  if (st === 'off') return { tone: 'muted', text: 'Desligado: não aparece na página até você ligar de novo.' };
  if (st === 'ended') return { tone: 'muted', text: `Encerrado em ${when(link.ends_at)}: já saiu da página.` };
  if (st === 'scheduled') {
    return link.countdown
      ? { tone: 'accent', text: `Aparece travado, com contagem regressiva, até ${when(link.starts_at)}. O endereço só é liberado nessa hora.` }
      : { tone: 'accent', text: `Totalmente oculto até ${when(link.starts_at)}. Depois aparece sozinho.` };
  }
  return { tone: 'success', text: link.ends_at ? `No ar até ${when(link.ends_at)}, depois some sozinho.` : 'No ar, até você desligar.' };
}

// ---------------------------------------------------------------- lista
// Em blocos por grupo, na mesma ordem da página. As setas do grupo movem o grupo inteiro; as de
// cada link movem o link dentro do grupo (para trocar de grupo, edite o link).
function LinkList({ links, selectedId, onSelect, onNew, onMove, onMoveGroup, onToggle, onAppearance, now }) {
  const groups = groupLinks(links ?? []);
  return (
    <div className="flex flex-col h-full">
      <div className="h-14 flex-shrink-0 flex items-center justify-between gap-2 px-4 border-b border-ui-line">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold flex items-center gap-2"><Link2 className="w-4 h-4 text-ui-accent" aria-hidden="true" /> Links</p>
          <p className="text-[11px] text-ui-faint truncate">{links ? `${links.length} cadastrados` : 'Carregando…'}</p>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button type="button" className="ui-btn ui-btn-sm" onClick={onAppearance} title="Foto de fundo e foto abaixo do nome"><Paintbrush className="w-3.5 h-3.5" /> Aparência</button>
          <button type="button" className="ui-btn ui-btn-primary ui-btn-sm" onClick={onNew} disabled={!links}><Plus className="w-3.5 h-3.5" /> Novo</button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto ui-scroll p-2">
        {links?.length === 0 && <p className="px-3 py-8 text-center text-[13px] text-ui-muted">Nenhum link ainda. Crie o primeiro!</p>}
        {groups.map((g, gi) => {
          const name = g.label ?? 'Sem grupo';
          return (
            <section key={g.label ?? '_'} aria-label={`Grupo ${name}`} className={gi ? 'mt-3' : ''}>
              <div className="flex items-center gap-1 pl-3 pr-1 h-8">
                <p className="flex-1 min-w-0 truncate text-[11px] font-semibold uppercase tracking-wider text-ui-muted">
                  {name} <span className="font-normal normal-case tracking-normal text-ui-faint">· {g.items.length}</span>
                </p>
                {groups.length > 1 && (
                  <>
                    <button type="button" className="ui-icon-btn ui-icon-btn-sm !w-6" disabled={gi === 0} onClick={() => onMoveGroup(g.label, -1)} aria-label={`Subir o grupo ${name}`} title="Subir o grupo na página"><ChevronUp className="w-4 h-4" /></button>
                    <button type="button" className="ui-icon-btn ui-icon-btn-sm !w-6" disabled={gi === groups.length - 1} onClick={() => onMoveGroup(g.label, 1)} aria-label={`Descer o grupo ${name}`} title="Descer o grupo na página"><ChevronDown className="w-4 h-4" /></button>
                  </>
                )}
              </div>
              <ul className="space-y-0.5">
                {g.items.map((link, i) => {
                  const st = linkStatus(link, now);
                  const s = STATUS[st];
                  const active = link.id === selectedId;
                  return (
                    <li key={link.id} className={`group flex items-center gap-1 rounded-lg pr-1 ${active ? 'bg-ui-accent-soft' : 'hover:bg-ui-2'}`}>
                      <button type="button" onClick={() => onSelect(link.id)} className="flex-1 min-w-0 flex items-start gap-2.5 text-left pl-3 py-2" aria-current={active || undefined}>
                        <span className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${s.dot}`} aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5 text-[13px] font-medium leading-snug">
                            {link.highlight && <Star className="w-3 h-3 text-ui-accent flex-shrink-0" aria-label="Destaque" />}
                            <span className="truncate">{link.title}</span>
                          </span>
                          <span className="block text-[11px] text-ui-faint truncate">
                            <span className={s.cls}>{s.text}</span>
                            {st === 'scheduled' && <> · {link.countdown ? 'abre' : 'oculto até'} {when(link.starts_at)}</>}
                          </span>
                        </span>
                      </button>
                      <div className="flex items-center opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 transition-opacity">
                        <button type="button" className="ui-icon-btn ui-icon-btn-sm !w-6" disabled={i === 0} onClick={() => onMove(link.id, -1)} aria-label={`Subir ${link.title}`} title="Subir"><ArrowUp className="w-3.5 h-3.5" /></button>
                        <button type="button" className="ui-icon-btn ui-icon-btn-sm !w-6" disabled={i === g.items.length - 1} onClick={() => onMove(link.id, 1)} aria-label={`Descer ${link.title}`} title="Descer"><ArrowDown className="w-3.5 h-3.5" /></button>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={link.enabled}
                        aria-label={link.enabled ? `Desligar ${link.title}` : `Ligar ${link.title}`}
                        title={link.enabled ? 'Desligar' : 'Ligar'}
                        className={`ui-icon-btn ui-icon-btn-sm ${link.enabled ? 'text-ui-success' : 'text-ui-faint'}`}
                        onClick={() => onToggle(link)}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- aparência da página
const samePage = (a, b) => (a?.background_url || null) === (b?.background_url || null) && (a?.hero_url || null) === (b?.hero_url || null);

// Envia para a galeria (como asset "Só Studio") e usa a URL pública: a página é pública e o banco
// só aceita endereços http(s), então o Base64 que o Studio usa nos cards não serve aqui.
const uploadToGallery = async (file) => galleryUrl((await uploadAsset(file, { caption: captionFromFileName(file.name) })).storage_path);

function PageAppearance({ draft, setDraft, saved, busy, error, onSave }) {
  const set = (fields) => setDraft((d) => ({ ...d, ...fields }));
  const dirty = !samePage(draft, saved);
  const valid = [draft.background_url, draft.hero_url].every((v) => !v || isHttpUrl(v));
  return (
    <section className="p-4 space-y-4 border-b border-ui-line" aria-labelledby="lk-appearance">
      <div>
        <p id="lk-appearance" className="text-[13px] font-semibold flex items-center gap-2"><Paintbrush className="w-4 h-4 text-ui-accent" aria-hidden="true" /> Aparência da página</p>
        <p className="ui-hint !mt-1">Escolha na galeria ou envie uma foto (ela vai para a galeria como “Só Studio”). A prévia já mostra antes de salvar.</p>
      </div>
      {error && <p className="text-[12px] text-ui-danger" role="alert">Não foi possível carregar a aparência: {error}</p>}
      <ImageField
        label="Foto de fundo"
        value={draft.background_url ?? ''}
        onChange={(v) => set({ background_url: v })}
        onRemove={draft.background_url ? () => set({ background_url: null }) : undefined}
        onUploadFile={uploadToGallery}
        hint="Ocupa a página inteira, escurecida para os links continuarem legíveis. Ex.: foto do evento."
      />
      <ImageField
        label="Foto abaixo do nome"
        value={draft.hero_url ?? ''}
        onChange={(v) => set({ hero_url: v })}
        onRemove={draft.hero_url ? () => set({ hero_url: null }) : undefined}
        onUploadFile={uploadToGallery}
        hint="Ex.: foto de todo mundo do grupo. Fica logo abaixo do nome, recortada no tamanho da grade."
      />
      {!valid && <p className="ui-hint !text-ui-danger">Use endereços completos começando com https://</p>}
      {dirty && (
        <div className="flex justify-end gap-2">
          <button type="button" className="ui-btn ui-btn-ghost" onClick={() => setDraft({ ...saved })}>Descartar</button>
          <button type="button" className="ui-btn ui-btn-primary" onClick={onSave} disabled={!valid || busy}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Salvar aparência
          </button>
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- grupo
// Botões com os grupos que já existem + "Novo grupo" (campo de texto). Um grupo existe enquanto
// algum link estiver nele; a ordem dos grupos na página segue o primeiro link de cada um.
function GroupPicker({ value, groups, onChange }) {
  const known = groups.includes(value) || value === '';
  const [creating, setCreating] = useState(!known);
  const all = known || !value ? groups : [...groups, value];
  const chip = (active) => `h-8 px-3 rounded-lg text-[12px] font-medium border transition-colors ${active ? 'bg-ui-accent-soft border-ui-accent text-ui-accent' : 'border-ui-line text-ui-muted hover:text-ui-text hover:border-ui-line-strong'}`;

  return (
    <div role="group" aria-labelledby="lk-group-label">
      <p id="lk-group-label" className="ui-label">Grupo</p>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={chip(!creating && value === '')} aria-pressed={!creating && value === ''} onClick={() => { setCreating(false); onChange(''); }}>Sem grupo</button>
        {all.filter((g) => !creating || g !== value).map((g) => (
          <button key={g} type="button" className={chip(!creating && value === g)} aria-pressed={!creating && value === g} onClick={() => { setCreating(false); onChange(g); }}>{g}</button>
        ))}
        <button type="button" className={chip(creating)} aria-pressed={creating} onClick={() => { setCreating(true); onChange(''); }}>
          <Plus className="w-3 h-3 inline -mt-0.5" /> Novo grupo
        </button>
      </div>
      {creating && (
        <input
          className="ui-input mt-2"
          maxLength={40}
          autoFocus
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Nome do grupo (ex.: Evento de hoje)"
          aria-label="Nome do novo grupo"
        />
      )}
      <p className="ui-hint">Links do mesmo grupo ficam juntos na página, com o nome do grupo em cima. Links sem grupo aparecem em “Links”.</p>
    </div>
  );
}

// ---------------------------------------------------------------- editor
function LinkEditor({ draft, setDraft, original, groups, busy, onSave, onDiscard, onDelete, appearance }) {
  if (!draft) {
    return (
      <div className="h-full overflow-y-auto ui-scroll">
      {appearance}
      <div className="p-5 space-y-4 text-[13px] leading-relaxed text-ui-muted">
        <p className="text-ui-text font-semibold flex items-center gap-2"><Info className="w-4 h-4 text-ui-accent" /> Como funciona</p>
        <p>A prévia no centro é a página pública, igualzinha ao site. Clique num link (na lista ou na prévia) para editar; as mudanças aparecem na prévia antes de salvar.</p>
        <ul className="space-y-2.5">
          <li className="flex gap-2"><Power className="w-4 h-4 mt-0.5 text-ui-success flex-shrink-0" /> <span><b className="text-ui-text">Ligar/desligar</b> tira ou coloca o link na hora.</span></li>
          <li className="flex gap-2"><Timer className="w-4 h-4 mt-0.5 text-ui-accent flex-shrink-0" /> <span><b className="text-ui-text">Aparece em</b>: antes do horário o link fica travado com contagem regressiva (ou oculto) e o endereço não é enviado a ninguém.</span></li>
          <li className="flex gap-2"><CalendarClock className="w-4 h-4 mt-0.5 text-ui-accent flex-shrink-0" /> <span><b className="text-ui-text">Some em</b>: o link sai sozinho depois do horário.</span></li>
          <li className="flex gap-2"><Clock className="w-4 h-4 mt-0.5 text-ui-muted flex-shrink-0" /> <span>Use <b className="text-ui-text">Simular horário</b> em cima da prévia para ver a página como vai estar mais tarde (ex.: às 19h do evento).</span></li>
          <li className="flex gap-2"><ChevronUp className="w-4 h-4 mt-0.5 text-ui-muted flex-shrink-0" /> <span>Na lista, as setas ao lado do nome do grupo mudam a <b className="text-ui-text">ordem dos grupos</b> na página.</span></li>
        </ul>
      </div>
      </div>
    );
  }

  const set = (fields) => setDraft((d) => ({ ...d, ...fields }));
  const urlOk = isHttpUrl(draft.url);
  const windowOk = !draft.starts_at || !draft.ends_at || Date.parse(draft.ends_at) > Date.parse(draft.starts_at);
  const valid = draft.title.trim() && urlOk && windowOk;
  const dirty = !same(draft, original ?? EMPTY);
  const isNew = !draft.id;

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (valid) onSave(); }} className="flex flex-col h-full">
      <div className="h-14 flex-shrink-0 flex items-center justify-between gap-2 px-4 border-b border-ui-line">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold truncate flex items-center gap-2">
            {isNew ? <Plus className="w-4 h-4 text-ui-accent flex-shrink-0" aria-hidden="true" /> : <Pencil className="w-4 h-4 text-ui-accent flex-shrink-0" aria-hidden="true" />}
            {isNew ? 'Novo link' : 'Editar link'}
          </p>
          <p className={`text-[11px] ${dirty ? 'text-ui-accent' : 'text-ui-faint'}`}>{dirty ? 'Alterações não salvas (só na prévia)' : 'Tudo salvo'}</p>
        </div>
        {!isNew && (
          <button type="button" className="ui-icon-btn ui-icon-btn-sm hover:text-ui-danger" onClick={onDelete} aria-label="Excluir link" title="Excluir link"><Trash2 className="w-4 h-4" /></button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto ui-scroll p-4 space-y-4">
        <div>
          <label className="ui-label" htmlFor="lk-title">Título</label>
          <input id="lk-title" className="ui-input" maxLength={80} value={draft.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ex.: Lista de presença" />
        </div>
        <div>
          <label className="ui-label" htmlFor="lk-url">Endereço (URL)</label>
          <input id="lk-url" className="ui-input font-[family-name:var(--font-ui-mono)] !text-[12px]" type="url" maxLength={500} value={draft.url} onChange={(e) => set({ url: e.target.value })} placeholder="https://forms.gle/…" aria-invalid={!urlOk} />
          {!urlOk && draft.url !== 'https://' && <p className="ui-hint !text-ui-danger">Use um endereço completo começando com https://</p>}
        </div>
        <div>
          <label className="ui-label" htmlFor="lk-desc">Descrição <span className="text-ui-faint font-normal">(opcional)</span></label>
          <input id="lk-desc" className="ui-input" maxLength={160} value={draft.description ?? ''} onChange={(e) => set({ description: e.target.value })} placeholder="Aparece abaixo do título" />
        </div>
        <GroupPicker key={draft.id ?? 'novo'} value={draft.group_label ?? ''} groups={groups} onChange={(group_label) => set({ group_label })} />

        <div className="flex flex-col gap-2.5">
          <label className="flex items-center gap-2.5 text-[13px] cursor-pointer">
            <input type="checkbox" className="ui-check" checked={draft.enabled} onChange={(e) => set({ enabled: e.target.checked })} /> Ligado
          </label>
          <label className="flex items-center gap-2.5 text-[13px] cursor-pointer">
            <input type="checkbox" className="ui-check" checked={draft.highlight} onChange={(e) => set({ highlight: e.target.checked })} /> Destacar (ícone roxo)
          </label>
        </div>

        <fieldset className="rounded-xl border border-ui-line p-3 space-y-3">
          <legend className="px-1 text-[12px] font-semibold flex items-center gap-1.5"><CalendarClock className="w-3.5 h-3.5 text-ui-accent" /> Horário (opcional)</legend>
          <div>
            <label className="ui-label" htmlFor="lk-start">Aparece em</label>
            <div className="flex gap-1.5">
              <DateTimeField id="lk-start" label="Aparece em" value={draft.starts_at} onChange={(starts_at) => set({ starts_at })} />
              {draft.starts_at && <button type="button" className="ui-icon-btn" onClick={() => set({ starts_at: null })} aria-label="Limpar horário de abertura" title="Limpar"><Undo2 className="w-4 h-4" /></button>}
            </div>
          </div>
          {draft.starts_at && (
            <label className="flex items-start gap-2.5 text-[12px] cursor-pointer">
              <input type="checkbox" className="ui-check mt-0.5" checked={draft.countdown} onChange={(e) => set({ countdown: e.target.checked })} />
              <span>Antes disso, mostrar travado com contagem regressiva<span className="block text-[11px] text-ui-faint">Desmarcado, fica totalmente oculto até a hora.</span></span>
            </label>
          )}
          <div>
            <label className="ui-label" htmlFor="lk-end">Some em</label>
            <div className="flex gap-1.5">
              <DateTimeField id="lk-end" label="Some em" value={draft.ends_at} onChange={(ends_at) => set({ ends_at })} invalid={!windowOk} />
              {draft.ends_at && <button type="button" className="ui-icon-btn" onClick={() => set({ ends_at: null })} aria-label="Limpar horário de encerramento" title="Limpar"><Undo2 className="w-4 h-4" /></button>}
            </div>
            {!windowOk && <p className="ui-hint !text-ui-danger">Precisa ser depois de “Aparece em”.</p>}
          </div>
        </fieldset>
      </div>

      <div className="flex-shrink-0 flex justify-end gap-2 px-4 py-3 border-t border-ui-line">
        <button type="button" className="ui-btn ui-btn-ghost" onClick={onDiscard}>{dirty ? 'Descartar' : 'Fechar'}</button>
        <button type="submit" className="ui-btn ui-btn-primary" disabled={!valid || busy || (!dirty && !isNew)}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} {isNew ? 'Criar link' : 'Salvar'}
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------- área "Links" do Studio
export default function LinksWorkspace({ onWorkspace, initialLinkId = null }) {
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [links, setLinks] = useState(null);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [device, setDevice] = useState('phone');
  const [simulate, setSimulate] = useState(false);
  const [simAt, setSimAt] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const [mobileTab, setMobileTab] = useState('list');
  const [page, setPage] = useState(EMPTY_PAGE);
  const [pageDraft, setPageDraft] = useState(EMPTY_PAGE);
  const [pageError, setPageError] = useState('');
  const [pageBusy, setPageBusy] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);

  const load = () => listLinks().then((rows) => { setLinks(rows); setError(''); }).catch((e) => { setLinks((prev) => prev ?? []); setError(e.message); });
  useEffect(() => {
    getLinkPage().then((row) => { setPage(row); setPageDraft(row); }).catch((e) => setPageError(e.message));
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const original = links?.find((l) => l.id === selectedId) ?? null;
  const dirty = draft && !same(draft, original ?? EMPTY);
  const groups = useMemo(() => [...new Set((links ?? []).map((l) => l.group_label).filter(Boolean))], [links]);
  const at = simulate && simAt ? Date.parse(simAt) : now;

  // Prévia = o que está salvo + o rascunho aberto no editor
  const previewLinks = useMemo(() => {
    const rows = links ?? [];
    if (!draft) return rows;
    return draft.id ? rows.map((l) => (l.id === draft.id ? { ...l, ...draft } : l)) : [...rows, { ...draft, id: NEW_ID }];
  }, [links, draft]);
  const view = publicView(previewLinks, at);
  const counts = {
    live: view.filter((l) => l.live).length,
    locked: view.filter((l) => !l.live).length,
    hidden: previewLinks.length - view.length,
  };

  const leave = async () => !dirty || confirm({ title: 'Descartar as alterações?', description: 'O que você mudou neste link ainda não foi salvo.', confirmLabel: 'Descartar', danger: true });

  // Vindo da aba Links da tela inicial com um link escolhido: abre o editor já nele
  const openedInitial = useRef(false);
  useEffect(() => {
    if (openedInitial.current || !initialLinkId || !links) return;
    openedInitial.current = true;
    const row = links.find((l) => l.id === initialLinkId);
    if (row) { setSelectedId(row.id); setDraft({ ...row }); }
  }, [links, initialLinkId]);

  const select = async (id) => {
    if (id === NEW_ID || id === selectedId) return;
    if (!(await leave())) return;
    const row = links.find((l) => l.id === id);
    setSelectedId(id);
    setDraft(row ? { ...row } : null);
    if (!isDesktop) setMobileTab('list');
  };

  const startNew = async () => {
    if (!(await leave())) return;
    const position = (links ?? []).reduce((m, l) => Math.max(m, l.position), 0) + 10;
    setSelectedId(null);
    setDraft({ ...EMPTY, position });
  };

  const close = () => { setDraft(null); setSelectedId(null); };

  const replace = (row) => setLinks((prev) => (prev.some((l) => l.id === row.id) ? prev.map((l) => (l.id === row.id ? row : l)) : [...prev, row]));

  const save = async () => {
    setBusy(true);
    try {
      const row = await saveLink(draft);
      replace(row);
      setSelectedId(row.id);
      setDraft({ ...row });
      showToast(draft.id ? 'Link salvo. Já está valendo na página.' : 'Link criado. Já está valendo na página.');
    } catch (e) {
      showToast(`Não foi possível salvar: ${e.message}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const ok = await confirm({ title: `Excluir “${original.title}”?`, description: 'O link sai da página na hora. Não dá para desfazer.', confirmLabel: 'Excluir', danger: true });
    if (!ok) return;
    try {
      await deleteLink(original.id);
      setLinks((prev) => prev.filter((l) => l.id !== original.id));
      close();
      showToast('Link excluído.');
    } catch (e) {
      showToast(`Não foi possível excluir: ${e.message}`, 'error');
    }
  };

  const toggle = async (link) => {
    try {
      const row = await patchLink(link.id, { enabled: !link.enabled });
      replace(row);
      if (draft?.id === row.id) setDraft((d) => ({ ...d, enabled: row.enabled }));
      showToast(row.enabled ? `“${row.title}” ligado.` : `“${row.title}” desligado.`);
    } catch (e) {
      showToast(`Não foi possível alterar: ${e.message}`, 'error');
    }
  };

  // Grava a lista na ordem nova (grupos em blocos, na ordem em que aparecem na página)
  const reorder = async (next) => {
    setLinks(next.map((l, i) => ({ ...l, position: (i + 1) * 10 })));
    try { await saveOrder(next); } catch (e) { showToast(`Não foi possível reordenar: ${e.message}`, 'error'); load(); }
  };
  const move = (id, dir) => reorder(moveWithinGroup(links, id, dir));
  const moveGroupBy = (label, dir) => reorder(moveGroup(links, label, dir));

  const savePage = async () => {
    setPageBusy(true);
    try {
      const row = await saveLinkPage(pageDraft);
      setPage(row);
      setPageDraft(row);
      setPageError('');
      showToast('Aparência salva. Já está valendo na página.');
    } catch (e) {
      showToast(`Não foi possível salvar a aparência: ${e.message}`, 'error');
    } finally {
      setPageBusy(false);
    }
  };

  const openAppearance = async () => {
    if (!(await leave())) return;
    close();
    if (!isDesktop) setAppearanceOpen(true);
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(linksUrl()); showToast('Endereço copiado.'); } catch { showToast('Não foi possível copiar.', 'error'); }
  };

  const note = draft && explain(draft, at);

  const list = <LinkList links={links} selectedId={selectedId} onSelect={select} onNew={startNew} onMove={move} onMoveGroup={moveGroupBy} onToggle={toggle} onAppearance={openAppearance} now={now} />;
  const appearance = <PageAppearance draft={pageDraft} setDraft={setPageDraft} saved={page} busy={pageBusy} error={pageError} onSave={savePage} />;
  const editor = (
    <LinkEditor draft={draft} setDraft={setDraft} original={original} groups={groups} busy={busy} onSave={save} onDiscard={close} onDelete={remove} appearance={isDesktop ? appearance : null} />
  );

  const stage = (
    <div className="flex-1 min-h-0 flex flex-col bg-ui-0">
      <div className="flex-shrink-0 flex flex-wrap items-center gap-2 px-3 py-2 border-b border-ui-line">
        <div className="ui-segmented" role="tablist" aria-label="Aparelho da prévia">
          <button type="button" role="tab" aria-selected={device === 'phone'} onClick={() => setDevice('phone')} title="Celular"><Smartphone className="w-3.5 h-3.5" /> <span className="hidden xl:inline">Celular</span></button>
          <button type="button" role="tab" aria-selected={device === 'desktop'} onClick={() => setDevice('desktop')} title="Computador"><Laptop className="w-3.5 h-3.5" /> <span className="hidden xl:inline">Computador</span></button>
        </div>
        <div className="ui-segmented" role="tablist" aria-label="Horário da prévia">
          <button type="button" role="tab" aria-selected={!simulate} onClick={() => setSimulate(false)}>Agora</button>
          <button type="button" role="tab" aria-selected={simulate} onClick={() => { setSimulate(true); if (!simAt) setSimAt(new Date(Math.ceil(Date.now() / 3_600_000) * 3_600_000).toISOString()); }}>
            <Clock className="w-3.5 h-3.5" /> Simular horário
          </button>
        </div>
        {simulate && (
          <div className="w-[17rem]"><DateTimeField label="Ver a página como em" value={simAt} onChange={(v) => v && setSimAt(v)} className="ui-input !h-8" /></div>
        )}
        <span className="ml-auto text-[11px] text-ui-faint flex items-center gap-3">
          <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-ui-success" /> {counts.live} no ar</span>
          {counts.locked > 0 && <span className="inline-flex items-center gap-1"><Timer className="w-3 h-3 text-ui-accent" /> {counts.locked} em contagem</span>}
          {counts.hidden > 0 && <span className="inline-flex items-center gap-1"><EyeOff className="w-3 h-3" /> {counts.hidden} fora da página</span>}
        </span>
      </div>

      {note && (
        <p className={`flex-shrink-0 flex items-start gap-2 px-4 py-2 text-[12px] border-b border-ui-line ${note.tone === 'success' ? 'text-ui-success' : note.tone === 'accent' ? 'text-ui-accent' : 'text-ui-muted'}`}>
          <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
          <span><b className="font-semibold">{draft.title || 'Novo link'}</b>{simulate ? ' (no horário simulado)' : ''}: {note.text}</span>
        </p>
      )}
      {error && <p className="flex-shrink-0 px-4 py-2 text-[12px] text-ui-danger border-b border-ui-line" role="alert">Não foi possível carregar os links: {error}</p>}

      <div className="flex-1 min-h-0 p-4 sm:p-6">
        {links === null
          ? <div className="h-full flex items-center justify-center text-ui-muted"><Loader2 className="w-5 h-5 animate-spin" aria-label="Carregando" /></div>
          : <LinksPreview links={previewLinks} now={at} device={device} selectedId={draft ? (draft.id ?? NEW_ID) : null} onSelect={select} page={pageDraft} />}
      </div>
    </div>
  );

  return (
    <div className="h-dvh flex flex-col overflow-hidden text-ui-text">
      <header className="h-14 flex-shrink-0 flex items-center gap-2 pl-2 sm:pl-0 pr-2 sm:pr-3 border-b border-ui-line bg-ui-1">
        {/* Marca = voltar ao início do Studio (onde ficam Criação, Projetos e Links) */}
        <button
          type="button"
          onClick={async () => { if (await leave()) onWorkspace('studio'); }}
          className="h-full flex items-center gap-2.5 pl-2 sm:pl-4 pr-3 lg:w-80 lg:border-r lg:border-ui-line flex-shrink-0 text-left hover:bg-ui-2/60"
          aria-label="Voltar ao início do Studio"
          title="Início do Studio"
        >
          <span className="w-7 h-7 rounded-lg bg-ui-accent text-ui-accent-ink flex items-center justify-center"><Icon name="layers" className="w-4 h-4" /></span>
          <span className="leading-tight hidden sm:block">
            <span className="block text-[13px] font-semibold">Studio</span>
            <span className="block text-[11px] text-ui-faint">{groupBrand().name}</span>
          </span>
        </button>
        <div className="flex-1" />
        {linksUrl() && (
          <div className="hidden md:flex items-center gap-1 rounded-lg bg-ui-2 pl-3 pr-1 h-9 max-w-[22rem]">
            <span className="truncate text-[12px] font-[family-name:var(--font-ui-mono)] text-ui-muted">{linksUrl().replace(/^https?:\/\//, '')}</span>
            <button type="button" className="ui-icon-btn ui-icon-btn-sm" onClick={copy} aria-label="Copiar endereço da página" title="Copiar endereço"><Copy className="w-3.5 h-3.5" /></button>
          </div>
        )}
        {linksUrl() && (
          <a className="ui-btn" href={linksUrl()} target="_blank" rel="noopener noreferrer" title="Abrir a página publicada">
            <ExternalLink className="w-4 h-4" /> <span className="hidden sm:inline">Abrir página</span>
          </a>
        )}
        <span className="w-px h-6 bg-ui-line mx-1 hidden sm:block" />
        <UserMenu />
      </header>

      {isDesktop ? (
        <div className="flex-1 min-h-0 flex">
          <aside aria-label="Lista de links" className="w-80 flex-shrink-0 border-r border-ui-line bg-ui-1">{list}</aside>
          <main className="flex-1 min-w-0 flex flex-col">{stage}</main>
          <aside aria-label="Editar link" className="w-80 flex-shrink-0 border-l border-ui-line bg-ui-1">{editor}</aside>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0 flex flex-col">{mobileTab === 'list' ? <div className="flex-1 min-h-0 bg-ui-1">{list}</div> : stage}</div>
          <div className="flex gap-2 px-3 py-2 border-t border-ui-line bg-ui-1">
            <div className="ui-segmented w-full" role="tablist" aria-label="Ver">
              <button type="button" role="tab" aria-selected={mobileTab === 'list'} onClick={() => setMobileTab('list')}>Lista</button>
              <button type="button" role="tab" aria-selected={mobileTab === 'preview'} onClick={() => setMobileTab('preview')}>Prévia</button>
            </div>
          </div>
          {draft && (
            <Sheet title={draft.id ? 'Editar link' : 'Novo link'} onClose={async () => { if (await leave()) close(); }}>
              {editor}
            </Sheet>
          )}
          {!draft && appearanceOpen && (
            <Sheet title="Aparência da página" onClose={() => setAppearanceOpen(false)}>
              {appearance}
            </Sheet>
          )}
        </div>
      )}
    </div>
  );
}
