import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  CalendarDays, Check, Send, ChevronDown, Cloud, CloudOff, CloudUpload, Eye, FilePlus2, FolderOpen, Keyboard, LayoutTemplate, Loader2,
  CircleHelp, MoreHorizontal, Play, Redo2, Save, Undo2,
} from 'lucide-react';
import { useAppState } from '../../state/AppStateContext';
import { useAuth } from '../../state/AuthContext';
import { ROLE_LABELS } from '../../lib/access';
import { isSupabaseConfigured } from '../../lib/supabase';
import { countPendingApprovals, publishEnabled } from '../../lib/socialPosts';
import { MODES } from '../../data/modes';
import Menu from '../ui/Menu';
import Icon from '../ui/Icon';
import ExportMenu from './ExportMenu';
import ProjectTitle from './ProjectTitle';
import AccountMenu from './AccountMenu';
import { useDropdown } from './kitGrid';
import FolderChip from './FolderChip';
import ApprovalChip from './ApprovalChip';
import { MOD } from '../../utils/platform';

// Estado do salvamento: a nuvem (quando ligada) tem prioridade sobre o navegador
function SaveStatus({ status, cloudStatus, autoCloud }) {
  // Um texto por situação, sempre no mesmo formato (ícone + frase curta). Com o salvamento automático, o
  // que conta é a nuvem; sem ele, o navegador.
  const S = {
    'local-error': { icon: CloudOff, text: 'Não salvo: armazenamento cheio', cls: 'text-ui-danger' },
    'local-saved': { icon: Check, text: 'Salvo neste navegador', cls: 'text-ui-faint' },
    'local-pending': { icon: Loader2, text: 'Salvando…', cls: 'text-ui-faint', spin: true },
    'cloud-idle': { icon: Cloud, text: 'Ainda não está na nuvem', cls: 'text-ui-faint' },
    'cloud-pending': { icon: Loader2, text: 'Salvando na nuvem…', cls: 'text-ui-faint', spin: true },
    'cloud-saving': { icon: Loader2, text: 'Salvando na nuvem…', cls: 'text-ui-faint', spin: true },
    'cloud-saved': { icon: Cloud, text: 'Salvo na nuvem', cls: 'text-ui-success' },
    'cloud-error': { icon: CloudOff, text: 'Falha ao salvar na nuvem', cls: 'text-ui-danger' },
  };
  const key = status === 'error' ? 'local-error' : autoCloud ? `cloud-${cloudStatus}` : `local-${status}`;
  const s = S[key] || S['local-saved'];
  const I = s.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 min-w-0 whitespace-nowrap text-[11px] leading-4 ${s.cls}`} title={s.text} role="status">
      <I className={`w-3 h-3 flex-shrink-0 ${s.spin ? 'animate-spin' : ''}`} aria-hidden="true" />
      <span className="truncate">{s.text}</span>
    </span>
  );
}

// Formato do projeto: menu com nome e descrição (cabe qualquer quantidade de formatos). Quem só
// tem um formato liberado (palestrante) vê apenas o nome, sem menu.
function FormatPicker() {
  const { mode, switchMode, allowedModes } = useAppState();
  const current = MODES[mode];
  if (allowedModes.length <= 1) {
    return (
      <span className="inline-flex items-center gap-2 h-9 px-3 rounded-lg text-[13px] font-semibold">
        <Icon name={current.icon} className="w-4 h-4 text-ui-accent" /> {current.label}
      </span>
    );
  }
  return (
    <Menu
      menuClassName="w-80"
      renderTrigger={({ toggle, props }) => (
        <button type="button" onClick={toggle} {...props} className="ui-btn ui-btn-ghost !px-3" title="Formato do projeto">
          <Icon name={current.icon} className="w-4 h-4 text-ui-accent" />
          <span className="tb-label hidden sm:inline">{current.label}</span>
          <ChevronDown className="w-3.5 h-3.5 text-ui-faint" />
        </button>
      )}
    >
      <div className="ui-menu-heading">Formato do projeto</div>
      {allowedModes.map((key) => {
        const def = MODES[key];
        const { width, height } = def.canvasSize;
        return (
          <button key={key} type="button" role="menuitemradio" aria-checked={key === mode} data-close-menu className="ui-menu-item !items-start" onClick={() => switchMode(key)}>
            <Icon name={def.icon} className={`w-4 h-4 mt-0.5 flex-shrink-0 ${key === mode ? 'text-ui-accent' : 'text-ui-muted'}`} />
            <span className="flex-1 min-w-0">
              <span className="flex items-center gap-2">
                <span className="font-semibold">{def.label}</span>
                <span className="text-[11px] font-[family-name:var(--font-ui-mono)] text-ui-faint">{width}×{height}</span>
              </span>
              <span className="block text-[11px] leading-snug text-ui-muted mt-0.5">{def.description}</span>
            </span>
            {key === mode && <Check className="w-4 h-4 mt-0.5 text-ui-accent flex-shrink-0" />}
          </button>
        );
      })}
    </Menu>
  );
}

export function UserMenu() {
  const { profile } = useAuth();
  const menu = useDropdown();
  if (!profile) return null;
  const initials = (profile.name || '?').split(' ').filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return (
    <div ref={menu.ref} className="relative">
      <button type="button" onClick={menu.toggle} aria-haspopup="menu" aria-expanded={menu.open} className="w-9 h-9 overflow-hidden flex-shrink-0 bg-ui-accent text-ui-accent-ink text-xs font-semibold flex items-center justify-center hover:brightness-110" aria-label={`Conta: ${profile.name}`} title={`${profile.name} · ${ROLE_LABELS[profile.role] || ''}`}>
        {profile.avatarUrl ? <img src={profile.avatarUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : initials}
      </button>
      {menu.open && <AccountMenu onDone={() => menu.setOpen(false)} />}
    </div>
  );
}

// Barra superior do estúdio: formato do projeto; à direita, templates, IA, desfazer/refazer,
// menu do projeto (nuvem/arquivo), pré-visualizar ou apresentar, Exportar e a conta.
export default function TopBar({ onOpenTemplates, onOpenShortcuts, onOpenPreview, onOpenPublish, onOpenCloud, onOpenEvents, onPresent, onOpenCertificates, onHome }) {
  const { cloudStatus, autoCloud, setAutoCloud, mode, undo, redo, canUndo, canRedo, clearProject, saveProjectFile, openProjectFile, saveStatus, cloudId, cloudBusy, saveToCloud } = useAppState();
  const { access, profile } = useAuth();
  const fileRef = useRef(null);
  // O líder vê quantas publicações esperam a aprovação dele (o core envia pelo botão Publicar)
  const [pending, setPending] = useState(0);
  useEffect(() => {
    if (profile?.role !== 'leader' || !isSupabaseConfigured) return undefined;
    const load = () => countPendingApprovals().then(setPending).catch(() => {});
    load();
    const id = setInterval(load, 60_000);
    return () => clearInterval(id);
  }, [profile?.role]);
  // Ferramentas da esquerda: mostram o nome quando cabe. Sem espaço, somem primeiro os nomes das
  // ferramentas (nível 1) e, se ainda faltar, também os do formato (nível 2).
  // Mede cada nível direto na tela (sem piscar) e usa o primeiro que couber.
  const toolsRef = useRef(null);
  const [compact, setCompact] = useState(0);
  useLayoutEffect(() => {
    const el = toolsRef.current;
    if (!el) return undefined;
    const fit = () => {
      const was = el.dataset.compact;
      let level = 2;
      for (const candidate of [0, 1]) {
        if (candidate) el.dataset.compact = String(candidate); else delete el.dataset.compact;
        if (el.scrollWidth <= el.clientWidth + 1) { level = candidate; break; }
      }
      if (was !== undefined) el.dataset.compact = was; else delete el.dataset.compact;
      setCompact(level);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode]);
  const isPost = mode === 'event' || mode === 'content';
  const isDeck = mode === 'presentation';

  return (
    <header className="h-14 flex-shrink-0 flex items-center gap-1 sm:gap-2 pl-2 sm:pl-0 pr-2 sm:pr-3 border-b border-ui-line bg-ui-1 [&_.ui-btn]:font-[family-name:var(--font-ui-mono)] [&_.ui-btn]:text-[12.8px] [&_.ui-btn]:tracking-[0.02em] [&_.ui-btn]:font-normal">
      {/* Marca — mesma largura do painel esquerdo, para as colunas alinharem */}
      <div className="h-full flex items-center gap-2 sm:pl-4 lg:w-80 lg:border-r lg:border-ui-line flex-1 sm:flex-none sm:flex-shrink-0 min-w-0">
        <button type="button" onClick={onHome} className="group w-8 h-8 bg-ui-accent text-ui-accent-ink flex items-center justify-center flex-shrink-0" aria-label="Voltar ao início (todos os projetos)" title="Início: todos os projetos">
          <Icon name="layers" className="w-4 h-4 transition-transform duration-500 motion-reduce:transition-none group-hover:rotate-90" />
        </button>
        <div className="leading-tight min-w-0">
          <ProjectTitle />
          <div className="hidden sm:flex h-4 pl-[9px] items-center gap-2 min-w-0 max-w-full"><FolderChip /><SaveStatus status={saveStatus} cloudStatus={cloudStatus} autoCloud={autoCloud} /></div>
        </div>
      </div>

      <div ref={toolsRef} data-compact={compact || undefined} className="tb-tools flex-1 min-w-0 hidden sm:flex items-center gap-1">
        <FormatPicker />
        <button type="button" className="ui-btn ui-btn-ghost" onClick={onOpenTemplates} title="Galeria de templates">
          <LayoutTemplate className="w-4 h-4" /> <span className="tb-label tb-label-opt">Templates</span>
        </button>
        {(mode === 'event' || mode === 'presentation' || mode === 'waiting' || mode === 'certificate' || mode === 'meetup') && (
          <button type="button" className="ui-btn ui-btn-ghost" onClick={onOpenEvents} title="Preencher com um evento cadastrado no site">
            <CalendarDays className="w-4 h-4" /> <span className="tb-label tb-label-opt">Evento do site</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-1 flex-shrink-0">
        {/* Desfazer e refazer juntos, num grupo só */}
        <div className="hidden xl:flex items-center border border-ui-line" role="group" aria-label="Histórico">
          <button type="button" className="ui-icon-btn" onClick={undo} disabled={!canUndo} aria-label="Desfazer" title={`Desfazer (${MOD}+Z)`}>
            <Undo2 className="w-4 h-4" />
          </button>
          <span className="w-px h-5 bg-ui-line" />
          <button type="button" className="ui-icon-btn" onClick={redo} disabled={!canRedo} aria-label="Refazer" title={`Refazer (${MOD}+Shift+Z)`}>
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
        <button type="button" className="ui-icon-btn hidden sm:inline-flex" onClick={onOpenCloud} aria-label="Meus arquivos" title="Meus arquivos na nuvem">
          {cloudBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Cloud className="w-4 h-4" />}
        </button>

        <Menu
          align="right"
          menuClassName="w-72"
          renderTrigger={({ toggle, props }) => (
            <button type="button" onClick={toggle} {...props} className="ui-icon-btn" aria-label="Menu do projeto" title="Projeto">
              <MoreHorizontal className="w-4 h-4" />
            </button>
          )}
        >
          {/* No celular a barra só tem o essencial: o resto vem para cá */}
          {isPost && <button type="button" role="menuitem" data-close-menu className="ui-menu-item sm:hidden" onClick={onOpenPreview}><Eye className="w-4 h-4 text-ui-muted" /> Pré-visualizar</button>}
          {isPost && access.full && isSupabaseConfigured && publishEnabled() && <button type="button" role="menuitem" data-close-menu className="ui-menu-item sm:hidden" onClick={onOpenPublish}><Send className="w-4 h-4 text-ui-muted" /> Publicar</button>}
          <button type="button" role="menuitem" data-close-menu className="ui-menu-item sm:hidden" onClick={onHome}><Icon name="layers" className="w-4 h-4 text-ui-muted" /> Início (todos os arquivos)</button>
          <div className="ui-menu-sep sm:hidden" />
          <button type="button" role="menuitem" data-close-menu className="ui-menu-item" onClick={onOpenTemplates}>
            <LayoutTemplate className="w-4 h-4 text-ui-muted" /> Templates…
          </button>
          <button type="button" role="menuitem" data-close-menu className="ui-menu-item" onClick={clearProject}>
            <FilePlus2 className="w-4 h-4 text-ui-muted" /> Recomeçar do zero
          </button>
          <div className="ui-menu-sep" />
          <div className="ui-menu-heading">Nuvem (sua conta)</div>
          <button type="button" role="menuitem" data-close-menu className="ui-menu-item" onClick={saveToCloud} disabled={cloudBusy}>
            <CloudUpload className="w-4 h-4 text-ui-muted" /> {cloudId ? 'Salvar alterações na nuvem' : 'Salvar na nuvem'} <span className="ui-menu-meta">{MOD}+S</span>
          </button>
          <button type="button" role="menuitem" data-close-menu className="ui-menu-item" onClick={onOpenCloud}>
            <Cloud className="w-4 h-4 text-ui-muted" /> Meus arquivos…
          </button>
          <button type="button" role="menuitemcheckbox" aria-checked={autoCloud} className="ui-menu-item" onClick={() => setAutoCloud(!autoCloud)}>
            <span className={`w-4 h-4 rounded flex items-center justify-center ${autoCloud ? 'bg-ui-accent text-ui-accent-ink' : 'shadow-[inset_0_0_0_1px_var(--color-ui-line-strong)]'}`}>
              {autoCloud && <Check className="w-3 h-3" />}
            </span>
            Salvar automaticamente
          </button>
          <div className="ui-menu-sep" />
          <div className="ui-menu-heading">Arquivo (.json)</div>
          <button type="button" role="menuitem" data-close-menu className="ui-menu-item" onClick={() => fileRef.current?.click()}>
            <FolderOpen className="w-4 h-4 text-ui-muted" /> Abrir arquivo…
          </button>
          <button type="button" role="menuitem" data-close-menu className="ui-menu-item" onClick={saveProjectFile}>
            <Save className="w-4 h-4 text-ui-muted" /> Baixar arquivo do projeto
          </button>
          <div className="ui-menu-sep" />
          <button type="button" role="menuitem" data-close-menu className="ui-menu-item xl:hidden" onClick={undo} disabled={!canUndo}>
            <Undo2 className="w-4 h-4 text-ui-muted" /> Desfazer
          </button>
          <button type="button" role="menuitem" data-close-menu className="ui-menu-item xl:hidden" onClick={redo} disabled={!canRedo}>
            <Redo2 className="w-4 h-4 text-ui-muted" /> Refazer
          </button>
          <button type="button" role="menuitem" data-close-menu className="ui-menu-item" onClick={onOpenShortcuts}>
            <Keyboard className="w-4 h-4 text-ui-muted" /> Atalhos de teclado <span className="ui-menu-meta">?</span>
          </button>
        </Menu>
        <button type="button" className="ui-icon-btn hidden md:inline-flex" onClick={onOpenShortcuts} aria-label="Atalhos de teclado" title="Atalhos de teclado (?)">
          <CircleHelp className="w-4 h-4" />
        </button>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files[0]; if (f) openProjectFile(f); e.target.value = ''; }} />

        <span className="w-px h-6 bg-ui-line mx-1 hidden sm:block" />
        <span className="hidden sm:inline-flex"><ApprovalChip /></span>
        {isPost && (
          <button type="button" className="ui-btn ui-btn-ghost hidden sm:inline-flex" onClick={onOpenPreview} title="Pré-visualizar no feed e escrever a legenda (P)">
            <Eye className="w-4 h-4" /> <span className="hidden 2xl:inline">Pré-visualizar</span>
          </button>
        )}
        {isPost && access.full && isSupabaseConfigured && publishEnabled() && (
          <button type="button" className="ui-btn hidden sm:inline-flex" onClick={onOpenPublish} title="Publicar ou agendar no Instagram e no LinkedIn do grupo">
            <Send className="w-4 h-4" /> <span className="hidden xl:inline">Publicar</span>
            {pending > 0 && <span className="ml-0.5 min-w-5 h-5 px-1 inline-flex items-center justify-center text-[11px] font-semibold bg-[#ff9900] text-[#161d26]" title={`${pending} publicação(ões) esperando a sua aprovação`}>{pending}</span>}
          </button>
        )}
        {mode === 'certificate' && (
          <button type="button" className="ui-btn" onClick={onOpenCertificates} title="Participantes, PDFs e envio por e-mail">
            <Send className="w-4 h-4" /> <span className="hidden sm:inline">Enviar certificados</span>
          </button>
        )}
        {isDeck && (
          <button type="button" className="ui-btn" onClick={onPresent} title="Apresentar em tela cheia (F5)">
            <Play className="w-4 h-4" /> <span className="hidden sm:inline">Apresentar</span>
          </button>
        )}
        <ExportMenu />
        <span className="w-px h-6 bg-ui-line mx-1 hidden sm:block" />
        <span className="hidden sm:block"><UserMenu /></span>
      </div>
    </header>
  );
}
