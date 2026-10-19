import { useEffect, useRef, useState } from 'react';
import { useMediaQuery } from './hooks/useMediaQuery';
import { Palette, PenLine } from 'lucide-react';
import Sheet from './components/ui/Sheet';
import { ToastProvider } from './components/Toast';
import { ConfirmProvider } from './components/ui/Dialog';
import { AppStateProvider, useAppState } from './state/AppStateContext';
import { AuthProvider, useAuth } from './state/AuthContext';
import { AuthErrorScreen, LoadingScreen, LoginScreen, NoAccessScreen } from './components/studio/AuthScreens';
import Presenter from './components/studio/Presenter';
import Home from './components/studio/Home';
import CloudProjects from './components/studio/CloudProjects';
import SiteEvents from './components/studio/SiteEvents';
import CertificateSender from './components/studio/CertificateSender';
import LinksWorkspace from './components/links/LinksWorkspace';
import TopBar from './components/studio/TopBar';
import SlidePanel from './components/studio/SlidePanel';
import DesignPanel from './components/studio/DesignPanel';
import CanvasStage from './components/studio/CanvasStage';
import Filmstrip from './components/studio/Filmstrip';
import TemplateGallery from './components/studio/TemplateGallery';
import ShortcutsDialog from './components/studio/ShortcutsDialog';
import PostPreview from './components/studio/PostPreview';
import PublishDialog from './components/studio/PublishDialog';
import ClaudeConnect from './components/studio/ClaudeConnect';

const DESKTOP = '(min-width: 1024px)';
const isTyping = (el) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

// Atalhos globais (ver ShortcutsDialog). Não disparam enquanto a pessoa digita num campo, nem
// com um diálogo aberto — exceto desfazer/refazer/salvar, que valem em qualquer lugar fora de campos.
function useShortcuts({ stageRef, openShortcuts, openPreview, present }) {
  const { mode, undo, redo, duplicateSlide, deleteSlide, saveToCloud, slides, setCurrentSlideIndex, selectedElementId, setSelectedElementId, nudgeElement, removeElement, duplicateElement } = useAppState();
  const handlers = useRef();
  handlers.current = (e) => {
    const mod = e.metaKey || e.ctrlKey;
    if (document.querySelector('[data-presenter]')) return; // o modo Apresentar tem os próprios atalhos
    if (document.querySelector('dialog[open]') || isTyping(e.target)) {
      if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); saveToCloud(); }
      return;
    }
    const key = e.key.toLowerCase();
    if (mod && key === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (mod && key === 'y') { e.preventDefault(); redo(); return; }
    if (mod && key === 'd') { e.preventDefault(); if (selectedElementId) duplicateElement(selectedElementId); else duplicateSlide(); return; }
    if (mod && key === 's') { e.preventDefault(); saveToCloud(); return; }
    if (key === 'f5' && mode === 'presentation') { e.preventDefault(); present(); return; }
    if (mod || e.altKey) return;
    // Ícone ou imagem selecionado no palco: as teclas mexem nele (Esc solta e as setas voltam aos slides)
    if (selectedElementId) {
      const step = e.shiftKey ? 1 : 0.5;
      const arrows = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] };
      if (arrows[key]) { e.preventDefault(); nudgeElement(selectedElementId, ...arrows[key]); return; }
      if (key === 'delete' || key === 'backspace') { e.preventDefault(); removeElement(selectedElementId); return; }
      if (key === 'escape') { e.preventDefault(); setSelectedElementId(null); return; }
    }
    const go = (fn) => { e.preventDefault(); setCurrentSlideIndex((i) => Math.min(Math.max(fn(i), 0), slides.length - 1)); };
    if (key === 'arrowleft' || key === 'pageup') return go((i) => i - 1);
    if (key === 'arrowright' || key === 'pagedown') return go((i) => i + 1);
    if (key === 'home') return go(() => 0);
    if (key === 'end') return go(() => slides.length - 1);
    if (key === 'delete' || key === 'backspace') { e.preventDefault(); deleteSlide(); return; }
    if (key === '+' || key === '=') return stageRef.current?.zoomIn();
    if (key === '-' || key === '_') return stageRef.current?.zoomOut();
    if (key === '0') return stageRef.current?.fit();
    if (key === 'f') return stageRef.current?.toggleFullscreen();
    if (key === 'p' && (mode === 'event' || mode === 'content')) { e.preventDefault(); openPreview(); return; }
    if (key === '?') { e.preventDefault(); openShortcuts(); }
  };
  useEffect(() => {
    const onKey = (e) => handlers.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

function Studio({ onHome }) {
  const isDesktop = useMediaQuery(DESKTOP);
  const stageRef = useRef(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [cloudOpen, setCloudOpen] = useState(false);
  const [eventsOpen, setEventsOpen] = useState(false);
  const [certOpen, setCertOpen] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [sheet, setSheet] = useState(null); // 'slide' | 'design' | null (telas menores)
  // Link vindo do painel do site ("Editar no Studio"): ?projeto=<id> abre o projeto da nuvem
  const { openCloudProject } = useAppState();
  useEffect(() => {
    const url = new URL(window.location.href);
    const id = url.searchParams.get('projeto');
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return;
    url.searchParams.delete('projeto');
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    openCloudProject(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useShortcuts({ stageRef, openShortcuts: () => setShortcutsOpen(true), openPreview: () => setPreviewOpen(true), present: () => setPresenting(true) });

  return (
    <div className="h-dvh flex flex-col overflow-hidden text-ui-text">
      <TopBar
        onOpenTemplates={() => setTemplatesOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenPreview={() => setPreviewOpen(true)}
        onOpenPublish={() => setPublishOpen(true)}
        onOpenCloud={() => setCloudOpen(true)}
        onOpenEvents={() => setEventsOpen(true)}
        onOpenCertificates={() => setCertOpen(true)}
        onHome={onHome}
        onPresent={() => setPresenting(true)}
      />

      <div className="flex-1 min-h-0 flex">
        {isDesktop && (
          <aside aria-label="Conteúdo do slide" className="w-80 flex-shrink-0 border-r border-ui-line bg-ui-1 overflow-y-auto ui-scroll">
            <SlidePanel onOpenCertificates={() => setCertOpen(true)} />
          </aside>
        )}

        <main className="flex-1 min-w-0 flex flex-col">
          <CanvasStage ref={stageRef} />
          {!isDesktop && (
            <div className="flex gap-2 px-3 py-2 border-t border-ui-line bg-ui-1">
              <button type="button" className="ui-btn flex-1" onClick={() => setSheet('slide')}><PenLine className="w-4 h-4" /> Conteúdo</button>
              <button type="button" className="ui-btn flex-1" onClick={() => setSheet('design')}><Palette className="w-4 h-4" /> Design</button>
            </div>
          )}
          <Filmstrip />
        </main>

        {isDesktop && (
          <aside aria-label="Design do projeto" className="w-[21rem] flex-shrink-0 border-l border-ui-line bg-ui-1 overflow-y-auto ui-scroll">
            <DesignPanel />
          </aside>
        )}
      </div>

      {!isDesktop && sheet && (
        <Sheet title={sheet === 'slide' ? 'Conteúdo do slide' : 'Design do projeto'} onClose={() => setSheet(null)}>
          {sheet === 'slide' ? <SlidePanel onOpenCertificates={() => { setSheet(null); setCertOpen(true); }} /> : <DesignPanel />}
        </Sheet>
      )}

      <TemplateGallery open={templatesOpen} onClose={() => setTemplatesOpen(false)} />
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <PostPreview open={previewOpen} onClose={() => setPreviewOpen(false)} />
      <PublishDialog open={publishOpen} onClose={() => setPublishOpen(false)} />
      <CloudProjects open={cloudOpen} onClose={() => setCloudOpen(false)} />
      <SiteEvents open={eventsOpen} onClose={() => setEventsOpen(false)} />
      <CertificateSender open={certOpen} onClose={() => setCertOpen(false)} />
      {presenting && <Presenter onClose={() => setPresenting(false)} />}
    </div>
  );
}

// Criação (canvas) ou página de links. O estado do projeto fica no AppStateProvider, então trocar
// de área não perde nada; os atalhos do canvas só existem enquanto a Criação está aberta.
function Workspaces() {
  const { access } = useAuth();
  const [workspace, setWorkspace] = useState(() => (access.full && new URLSearchParams(window.location.search).get('aba') === 'links' ? 'links' : 'studio'));
  // Aba da tela inicial (Início, Criação, Projetos, Tarefas, Links): fica aqui para voltar a ela ao sair dos editores
  const [section, setSection] = useState(() => (workspace === 'links' ? 'links' : 'hub'));
  const [linkId, setLinkId] = useState(null);
  const change = (w) => {
    setWorkspace(w);
    const url = new URL(window.location.href);
    if (w === 'links') url.searchParams.set('aba', 'links'); else url.searchParams.delete('aba');
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  };
  // Entra na tela inicial (todos os projetos). Só vai direto ao editor com o link "Editar no Studio" (?projeto=)
  const [view, setView] = useState(() => (new URLSearchParams(window.location.search).get('projeto') ? 'editor' : 'home'));
  if (workspace === 'links' && access.full) return <LinksWorkspace onWorkspace={change} initialLinkId={linkId} />;
  if (view === 'home') {
    return (
      <Home
        onEnter={() => setView('editor')}
        workspace={workspace}
        onWorkspace={change}
        section={section}
        onSection={setSection}
        onEditLinks={(id) => { setLinkId(id ?? null); change('links'); }}
      />
    );
  }
  return <Studio onHome={() => setView('home')} />;
}

// Só entra no estúdio quem tem cargo com acesso em algum grupo (lib/access.js). O `key` recria o estado ao trocar de
// conta ou de grupo, e cada conta+grupo tem o próprio rascunho salvo no navegador.
function Gate() {
  const { status, profile, group, access } = useAuth();
  if (status === 'loading') return <LoadingScreen />;
  if (status === 'error') return <AuthErrorScreen />;
  if (status === 'signed-out' || !profile) return <LoginScreen />;
  if (!access.canUse) return <NoAccessScreen />;
  return (
    <AppStateProvider key={`${profile.id}:${group.id}`} userId={profile.id} scope={`${profile.id}:${group.id}`} profile={profile} allowedModes={access.modes}>
      <Workspaces />
      <ClaudeConnect />
    </AppStateProvider>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <AuthProvider>
          <Gate />
        </AuthProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
}
