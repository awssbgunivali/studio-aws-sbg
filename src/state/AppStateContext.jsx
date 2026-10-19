import { restyleSlides } from '../data/templates';
import { warmSiteSponsors } from '../lib/siteSponsors';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { SLIDE_TYPES, createSlide } from '../data/slideTypes';
import { MODES, DEFAULT_MODE } from '../data/modes';
import { MAX_ELEMENTS, addCopyTo, clampElement, createElement, elementsOf, moveElementBy, reorder } from '../data/freeElements';
import { gridMetrics } from '../utils/gridMetrics';
import { applyCustomFontFace, getDefaultGlobalSettings, sanitizeGlobalSettings } from '../data/theme';
import { loadState, saveState, clearStoredState } from '../utils/storage';
import { downloadBlob, slugify } from '../utils/download';
import { useToast } from '../components/Toast';
import { useConfirm } from '../components/ui/Dialog';
import { generateId } from '../utils/id';
import { projectTitleOf } from '../utils/projectTitle';
import { upgradeLegacyProject } from '../data/components';
import { approvalAvailable, getApproval, setApproval as setApprovalRow, saveCloudProject, loadCloudProject, listFolders, createFolder as createFolderRow, renameFolder as renameFolderRow, deleteFolder as deleteFolderRow, foldersAvailable } from '../lib/cloudProjects';
import { applyEventToSlides, personalizeSlide, personalizeSlides } from '../lib/fillFromSite';
import { fetchLeaderName, fetchSiteEvents, pickDefaultEvent } from '../lib/siteEvents';

const AppStateContext = createContext(null);

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState deve ser usado dentro de <AppStateProvider>');
  return ctx;
}

const HISTORY_LIMIT = 80;
// Digitação contínua vira UM passo de desfazer: só "fecha" o passo depois de uma pausa
const HISTORY_IDLE_MS = 600;
export const PROJECT_FILE_VERSION = 1;

// Formatos que um evento do site sabe preencher (ver lib/fillFromSite)
const AUTO_FILL_MODES = new Set(['event', 'waiting', 'certificate', 'presentation', 'meetup']);

const clampIndex = (i, total) => Math.min(Math.max(i, 0), Math.max(total - 1, 0));

/** Valida um arquivo de projeto (.json) aberto pelo usuário e devolve { mode, slides, globalSettings } */
export function parseProjectFile(data) {
  if (!data || typeof data !== 'object') throw new Error('Arquivo inválido.');
  if (!MODES[data.mode]) throw new Error('Tipo de projeto desconhecido.');
  if (!Array.isArray(data.slides) || data.slides.length === 0) throw new Error('O arquivo não tem slides.');
  // Projeto de antes dos componentes livres: o canto de cada elemento vira posição no slide (data/components.js)
  const legacy = data.globalSettings?.freeComponents !== true;
  const slides = data.slides.map((s) => {
    if (!s || !SLIDE_TYPES[s.type]) throw new Error('O arquivo tem um tipo de slide desconhecido.');
    const base = createSlide(s.type, data.mode);
    if (legacy) delete base.elements;
    // Campos que hoje nascem ligados (mascote, logo do certificado): um arquivo salvo antes deles continua como era
    if ('mascotUrl' in base && !('mascotUrl' in s)) base.mascotUrl = '';
    if ('badge' in base && !('badge' in s)) base.badge = 'none';
    return { ...base, ...s, id: generateId() };
  });
  const up = upgradeLegacyProject({ mode: data.mode, slides, globalSettings: data.globalSettings });
  return { mode: data.mode, slides: up.slides, globalSettings: sanitizeGlobalSettings(up.globalSettings) };
}

// Fonte única de verdade do app: modo + slides + configurações globais + slide selecionado.
// Cuida também de: autosave no localStorage, histórico (desfazer/refazer), arquivo de projeto
// (.json para guardar/compartilhar) e o registro dos nós de cada slide (miniaturas), que a
// exportação usa para capturar qualquer slide sem trocar o que está na tela.
// `allowedModes` vem do cargo (lib/access.js): o palestrante só tem 'presentation'.
// `scope`: chave do rascunho salvo no navegador (pessoa + grupo: o rascunho de um grupo nunca abre em outro).
export function AppStateProvider({ children, userId = null, scope = userId, profile = null, allowedModes = Object.keys(MODES) }) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const canUseMode = (m) => Boolean(MODES[m]) && allowedModes.includes(m);
  const restored = useMemo(() => {
    const r = loadState(scope, { legacyFallback: false });
    if (!r || !canUseMode(r.mode)) return null;
    // Projeto de antes dos componentes livres: logo, contador, hashtags e "Deslize" viram elementos do slide
    const up = upgradeLegacyProject({ mode: r.mode, slides: r.slides, globalSettings: r.globalSettings });
    return { ...r, slides: up.slides, globalSettings: up.globalSettings };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const initialMode = allowedModes.includes(DEFAULT_MODE) ? DEFAULT_MODE : allowedModes[0];
  // Slides novos de apresentação já saem com nome, foto, cargo e contatos do perfil do site
  const fresh = (m, list) => (m === 'presentation' ? personalizeSlides(list, profile) : list);

  const [mode, setMode] = useState(() => restored?.mode ?? initialMode);
  const [slides, setSlides] = useState(() => restored?.slides ?? fresh(mode, MODES[mode].getDefaultSlides()));
  // sanitize: projetos salvos com layouts/temas antigos abrem no design atual
  const [globalSettings, setGlobalSettings] = useState(() => sanitizeGlobalSettings(restored?.globalSettings));
  const [currentSlideIndex, setCurrentSlideIndexRaw] = useState(() =>
    clampIndex(restored?.currentSlideIndex ?? 0, (restored?.slides ?? MODES[mode].getDefaultSlides()).length),
  );
  const [saveStatus, setSaveStatus] = useState('saved'); // 'saved' | 'pending' | 'error'
  // Projeto na nuvem que está aberto (atualiza a mesma linha ao salvar de novo)
  const [cloudId, setCloudId] = useState(() => restored?.cloudId ?? null);
  // Pasta ("Projeto") do arquivo aberto: agrupa arquivos de formatos diferentes (ver lib/cloudProjects.js)
  const [folderId, setFolderId] = useState(() => restored?.folderId ?? null);
  const folderIdRef = useRef(folderId);
  folderIdRef.current = folderId;
  const [folders, setFolders] = useState(null); // null = carregando
  // Versão do arquivo da nuvem que esta pessoa abriu/salvou por último: se alguém da equipe salvar depois, o próximo
  // salvamento não sobrescreve (vira uma cópia). Vai junto no salvamento local para valer também depois de recarregar.
  const cloudUpdatedAtRef = useRef(restored?.cloudUpdatedAt ?? null);
  // Aprovação do arquivo aberto (rascunho / em revisão / aprovado): o core envia para revisão, o líder aprova
  const [approval, setApprovalState] = useState('draft');
  const [cloudBusy, setCloudBusy] = useState(false);
  // Salvamento automático na nuvem ('idle' | 'pending' | 'saving' | 'saved' | 'error'). A
  // preferência (ligado por padrão) fica neste navegador.
  const [cloudStatus, setCloudStatus] = useState(() => (restored?.cloudId ? 'saved' : 'idle'));
  const [cloudSavedAt, setCloudSavedAt] = useState(null);
  const [autoCloud, setAutoCloudState] = useState(() => { try { return localStorage.getItem('studioAutoCloud') !== '0'; } catch { return true; } });
  const setAutoCloud = (v) => { setAutoCloudState(v); try { localStorage.setItem('studioAutoCloud', v ? '1' : '0'); } catch { /* sem storage */ } };

  const setCurrentSlideIndex = useCallback((next) => {
    setCurrentSlideIndexRaw((prev) => (typeof next === 'function' ? next(prev) : next));
  }, []);

  const didShowRestoreToast = useRef(false);
  // Apoiadores do site: lista e logos já em cache quando o slide de apoiadores aparecer
  useEffect(() => { warmSiteSponsors(); }, []);

  useEffect(() => {
    if (restored && !didShowRestoreToast.current) {
      didShowRestoreToast.current = true;
      showToast('Projeto anterior restaurado.', 'info');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A fonte enviada pelo usuário fica salva em Base64; ao reabrir o app ela precisa ser
  // registrada de novo (@font-face), senão o card cai na fonte padrão sem aviso.
  useEffect(() => {
    if (globalSettings.fontFamily === 'custom' && globalSettings.customFontBase64) applyCustomFontFace(globalSettings.customFontBase64);
  }, [globalSettings.fontFamily, globalSettings.customFontBase64]);

  // ---------------------------------------------------------------- autosave
  // Se o localStorage estourar a cota (ex.: muitas imagens grandes), avisa em vez de falhar em
  // silêncio — sem isso a pessoa fecha a aba achando que o projeto foi salvo.
  const saveTimeout = useRef(null);
  const lastSaveFailed = useRef(false);
  useEffect(() => {
    setSaveStatus('pending');
    clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(() => {
      const ok = saveState({ mode, slides, globalSettings, currentSlideIndex, cloudId, folderId, cloudUpdatedAt: cloudUpdatedAtRef.current }, scope);
      if (!ok && !lastSaveFailed.current) {
        showToast('Não foi possível salvar no navegador (armazenamento cheio). Use "Salvar projeto" para não perder o trabalho.', 'error');
      }
      lastSaveFailed.current = !ok;
      setSaveStatus(ok ? 'saved' : 'error');
    }, 400);
    return () => clearTimeout(saveTimeout.current);
  }, [mode, slides, globalSettings, currentSlideIndex, cloudId, folderId, cloudSavedAt, scope, showToast]);

  // ---------------------------------------------------------------- histórico
  const stateRef = useRef(null);
  stateRef.current = { mode, slides, globalSettings };
  const hist = useRef({ past: [], future: [], committed: null, burstBase: null, timer: null });
  const [, setHistVersion] = useState(0);

  const commitBurst = useCallback(() => {
    const h = hist.current;
    if (!h.timer) return;
    clearTimeout(h.timer);
    h.timer = null;
    h.past.push(h.burstBase);
    if (h.past.length > HISTORY_LIMIT) h.past.shift();
    h.future = [];
    h.committed = stateRef.current;
    setHistVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    const h = hist.current;
    const cur = stateRef.current;
    if (!h.committed) { h.committed = cur; return; }
    const c = h.committed;
    // Mudança vinda do próprio desfazer/refazer: já está registrada
    if (c.mode === cur.mode && c.slides === cur.slides && c.globalSettings === cur.globalSettings) return;
    if (!h.timer) h.burstBase = c;
    clearTimeout(h.timer);
    h.timer = setTimeout(() => { h.timer = 1; commitBurst(); }, HISTORY_IDLE_MS);
  }, [mode, slides, globalSettings, commitBurst]);

  const restoreSnapshot = (snap) => {
    hist.current.committed = snap;
    setMode(snap.mode);
    setSlides(snap.slides);
    setGlobalSettings(snap.globalSettings);
    setCurrentSlideIndexRaw((i) => clampIndex(i, snap.slides.length));
    setHistVersion((v) => v + 1);
  };

  const undo = useCallback(() => {
    commitBurst();
    const h = hist.current;
    if (!h.past.length) return false;
    const prev = h.past.pop();
    h.future.push(stateRef.current);
    restoreSnapshot(prev);
    return true;
  }, [commitBurst]);

  const redo = useCallback(() => {
    commitBurst();
    const h = hist.current;
    if (!h.future.length) return false;
    const next = h.future.pop();
    h.past.push(stateRef.current);
    restoreSnapshot(next);
    return true;
  }, [commitBurst]);

  const canUndo = hist.current.past.length > 0 || !!hist.current.timer;
  const canRedo = hist.current.future.length > 0;

  // Troca o projeto inteiro (modo/template/IA/arquivo) como UM passo de histórico
  // Projeto recém-criado (formato trocado, template, "novo projeto"): enquanto ninguém editar, o
  // salvamento automático NÃO cria linha na nuvem. Guarda as referências do estado inicial; qualquer
  // edição troca o array de slides ou o objeto de visual, e aí ele passa a contar como projeto.
  const pristineRef = useRef(null);
  const markPristine = (nextSlides, nextSettings) => { pristineRef.current = { slides: nextSlides, globalSettings: nextSettings }; };

  const replaceProject = (next, { keepCloud = false } = {}) => {
    commitBurst();
    if (!keepCloud) { setCloudId(next.cloudId ?? null); cloudUpdatedAtRef.current = next.cloudUpdatedAt ?? null; }
    // A pasta só muda quando quem chama diz (abrir arquivo de uma pasta, novo arquivo dentro de uma pasta)
    if ('folderId' in next) setFolderId(next.folderId ?? null);
    if (next.mode) setMode(next.mode);
    if (next.slides) setSlides(next.slides);
    if (next.globalSettings) setGlobalSettings(next.globalSettings);
    setCurrentSlideIndexRaw(0);
  };

  // ---------------------------------------------------------------- preenchimento com o site
  // Projeto novo (primeira vez, "Novo projeto" ou troca de formato) já sai com o próximo evento do
  // site (ou o último, se não houver nenhum marcado) em vez de só texto de exemplo. Se a pessoa
  // mexer nos slides antes dos dados chegarem, não sobrescreve nada.
  const slidesRef = useRef(slides);
  slidesRef.current = slides;
  const autoFillToken = useRef(0);
  const autoFillFromSite = async (targetMode, baseSlides) => {
    if (!AUTO_FILL_MODES.has(targetMode)) return;
    const token = ++autoFillToken.current;
    const pristine = JSON.stringify(baseSlides);
    // Certificado: quem assina por padrão é o líder do grupo (normalmente é ele que assina)
    const leaderP = targetMode === 'certificate' ? fetchLeaderName().catch(() => '') : Promise.resolve('');
    let event = null;
    try {
      event = pickDefaultEvent(await fetchSiteEvents());
    } catch {
      // sem internet ou sem banco: ficam os textos de exemplo
    }
    const leader = await leaderP;
    if (token !== autoFillToken.current || JSON.stringify(slidesRef.current) !== pristine) return;
    let { slides: next, changes } = event ? applyEventToSlides(targetMode, baseSlides, event, profile) : { slides: baseSlides, changes: [] };
    if (leader && next.some((s) => s.type === 'certificate' && !s.signer1Name?.trim())) {
      next = next.map((s) => (s.type === 'certificate' && !s.signer1Name?.trim() ? { ...s, signer1Name: leader } : s));
      changes = [...changes, 'assinatura do líder'];
    }
    if (!changes.length) return;
    setSlides(next);
    setGlobalSettings((prev) => {
      const settings = event ? { ...prev, linkedEvent: { id: event.id, title: event.title } } : prev;
      // Preenchimento automático não é edição: o projeto continua sem ir para a nuvem
      if (pristineRef.current?.slides === slidesRef.current) markPristine(next, settings);
      return settings;
    });
    showToast(event ? `Preenchido com "${event.title}". Para usar outro evento, clique em "Evento do site".` : `Assinatura preenchida com ${leader}, o líder do grupo.`, 'info');
  };

  // Primeira vez no Studio (nada salvo neste navegador): preenche com o evento do site
  useEffect(() => {
    if (!restored) {
      markPristine(slides, globalSettings);
      autoFillFromSite(mode, slides);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------------------------------------------------------- slides
  const currentSlide = slides[currentSlideIndex];
  const exportCardRef = useRef(null);

  // Nós (DOM) de cada slide renderizado nas miniaturas, por id — usados na exportação
  const slideNodes = useRef(new Map());
  const registerSlideNode = useCallback((id, el) => {
    if (el) slideNodes.current.set(id, el);
    else slideNodes.current.delete(id);
  }, []);

  function updateSlideField(field, value) {
    setSlides((prev) => prev.map((s, i) => (i === currentSlideIndex ? { ...s, [field]: value } : s)));
  }

  function updateSlideFields(patch) {
    setSlides((prev) => prev.map((s, i) => (i === currentSlideIndex ? { ...s, ...patch } : s)));
  }

  // ---------------------------------------------------------------- ícones e imagens livres
  // Posição e tamanho em células da grade (ver data/freeElements.js). Tudo passa pelo histórico (Ctrl+Z).
  const elementMetrics = gridMetrics(mode, globalSettings.gridSize);
  const elements = elementsOf(slides[currentSlideIndex], elementMetrics);
  const [selectedElementId, setSelectedElementId] = useState(null);
  // Trocou de slide ou de formato: nada fica selecionado
  useEffect(() => { setSelectedElementId(null); }, [slides[currentSlideIndex]?.id, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  function updateElements(fn) {
    setSlides((prev) => prev.map((s, i) => (i === currentSlideIndex ? { ...s, elements: fn(elementsOf(s, elementMetrics)) } : s)));
  }

  function addElement(kind, overrides) {
    if (elements.length >= MAX_ELEMENTS) { showToast(`Cada slide aceita até ${MAX_ELEMENTS} ícones e imagens.`, 'info'); return null; }
    const el = createElement(kind, elementMetrics, overrides);
    updateElements((list) => [...list, el]);
    setSelectedElementId(el.id);
    return el;
  }

  const updateElement = (id, patch) => updateElements((list) => list.map((e) => (e.id === id ? clampElement({ ...e, ...patch }, elementMetrics) : e)));
  const nudgeElement = (id, dx, dy) => updateElements((list) => list.map((e) => (e.id === id ? moveElementBy(e, dx, dy, elementMetrics) : e)));
  const reorderElement = (id, dir) => updateElements((list) => reorder(list, id, dir));

  function removeElement(id) {
    updateElements((list) => list.filter((e) => e.id !== id));
    setSelectedElementId((cur) => (cur === id ? null : cur));
  }

  function duplicateElement(id) {
    const src = elements.find((e) => e.id === id);
    if (!src || elements.length >= MAX_ELEMENTS) return;
    const copy = clampElement({ ...src, id: generateId(), x: src.x + 1, y: src.y + 1 }, elementMetrics);
    updateElements((list) => [...list, copy]);
    setSelectedElementId(copy.id);
  }

  // Copia um ícone/imagem livre para outros slides (`target`: índice do slide ou 'all'), na mesma posição
  function copyElementTo(id, target) {
    const src = elements.find((e) => e.id === id);
    if (!src) return;
    const copyIn = (s, i) => {
      if (i === currentSlideIndex || (target !== 'all' && i !== target)) return s;
      const list = elementsOf(s, elementMetrics);
      const next = addCopyTo(list, src, generateId());
      return next === list ? s : { ...s, elements: next };
    };
    const count = slides.filter((s, i) => copyIn(s, i) !== s).length;
    if (count) setSlides((prev) => prev.map(copyIn));
    showToast(count ? `Copiado para ${count} ${count === 1 ? 'slide' : 'slides'}.` : 'Nada a copiar: já está igual lá (ou o slide está cheio).', count ? 'success' : 'info');
  }

  function updateAllSlides(patch) {
    setSlides((prev) => prev.map((s) => ({ ...s, ...patch })));
    showToast('Aplicado em todos os slides.');
  }

  function addSlide(type) {
    const newSlide = mode === 'presentation' ? personalizeSlide(createSlide(type, mode), profile) : createSlide(type, mode);
    // No modo Evento todos os slides compartilham a mesma cor de destaque (a identidade é
    // do evento, não do tipo de card) — um slide novo herda a cor já usada na Capa, em vez
    // da cor "de fábrica" do tipo. No modo Conteúdo cada tópico pode ter sua própria cor.
    if (mode === 'event') {
      const eventColor = slides.find((s) => s.type === 'cover')?.color;
      if (eventColor) newSlide.color = eventColor;
    }
    const insertAt = currentSlideIndex + 1;
    setSlides((prev) => {
      const next = prev.slice();
      next.splice(insertAt, 0, newSlide);
      return next;
    });
    setCurrentSlideIndexRaw(insertAt);
  }

  function duplicateSlide(index = currentSlideIndex) {
    const source = slides[index];
    if (!source) return;
    const copy = { ...structuredClone(source), id: generateId() };
    setSlides((prev) => {
      const next = prev.slice();
      next.splice(index + 1, 0, copy);
      return next;
    });
    setCurrentSlideIndexRaw(index + 1);
    showToast('Slide duplicado.');
  }

  // Sem confirmação: excluir é desfazível (Ctrl+Z), e o aviso diz isso
  function deleteSlide(index = currentSlideIndex) {
    if (slides.length <= 1) {
      showToast('O projeto precisa de pelo menos 1 slide.', 'info');
      return;
    }
    commitBurst();
    setSlides((prev) => prev.filter((_, i) => i !== index));
    setCurrentSlideIndexRaw((prev) => clampIndex(prev > index ? prev - 1 : prev, slides.length - 1));
    showToast('Slide excluído. Ctrl+Z desfaz.', 'info');
  }

  function moveSlide(direction, index = currentSlideIndex) {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= slides.length) return;
    reorderSlides(index, newIndex);
  }

  function reorderSlides(fromIndex, toIndex) {
    if (Number.isNaN(fromIndex) || Number.isNaN(toIndex) || fromIndex === toIndex) return;
    setSlides((prev) => {
      const next = prev.slice();
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
    setCurrentSlideIndexRaw((idx) => {
      if (idx === fromIndex) return toIndex;
      if (fromIndex < idx && toIndex >= idx) return idx - 1;
      if (fromIndex > idx && toIndex <= idx) return idx + 1;
      return idx;
    });
  }

  function updateGlobalSettings(patch) {
    setGlobalSettings((prev) => ({ ...prev, ...patch }));
  }

  // ---------------------------------------------------------------- projeto
  async function clearProject() {
    const ok = await confirm({
      title: 'Começar um projeto novo?',
      description: 'Os slides e o visual voltam ao padrão deste tipo de projeto. Dá para desfazer com Ctrl+Z enquanto a aba estiver aberta.',
      confirmLabel: 'Começar do zero',
      danger: true,
    });
    if (!ok) return;
    await flushCloud();
    clearStoredState(scope);
    const base = fresh(mode, MODES[mode].getDefaultSlides());
    const settings = getDefaultGlobalSettings();
    replaceProject({ slides: base, globalSettings: settings });
    markPristine(base, settings);
    showToast('Projeto novo criado.');
    autoFillFromSite(mode, base);
  }

  // Tela inicial: projeto novo do formato escolhido, sem perguntar (o atual já foi para a nuvem)
  async function newProject(newMode, { folderId: inFolder = null } = {}) {
    if (!canUseMode(newMode)) return false;
    if (hasUnsavedWork()) {
      const ok = await confirm({
        title: 'Começar um projeto novo?',
        description: 'O projeto aberto agora só existe neste navegador e seria substituído. Salve na nuvem antes se quiser guardá-lo.',
        confirmLabel: 'Começar do zero',
        danger: true,
      });
      if (!ok) return false;
    }
    await flushCloud();
    clearStoredState(scope);
    skipAutoCloud.current = true;
    const base = fresh(newMode, MODES[newMode].getDefaultSlides());
    const settings = getDefaultGlobalSettings();
    replaceProject({ mode: newMode, slides: base, globalSettings: settings, folderId: inFolder });
    markPristine(base, settings);
    setCloudStatus('idle');
    autoFillFromSite(newMode, base);
    return true;
  }

  // Trocar de modo troca o "tipo de projeto": carrega os slides padrão daquele modo
  async function switchMode(newMode) {
    if (newMode === mode || !canUseMode(newMode)) return;
    const ok = await confirm({
      title: `Mudar para "${MODES[newMode].label}"?`,
      description: `${MODES[newMode].description} Os slides atuais são substituídos pelos slides de exemplo desse formato (Ctrl+Z desfaz).`,
      confirmLabel: 'Mudar formato',
    });
    if (!ok) return;
    await flushCloud();
    const base = fresh(newMode, MODES[newMode].getDefaultSlides());
    replaceProject({ mode: newMode, slides: base });
    markPristine(base, globalSettings);
    showToast(`Formato "${MODES[newMode].label}" ativado.`);
    autoFillFromSite(newMode, base);
  }

  // Aplica um template (galeria). Projeto com trabalho feito e no mesmo formato: o visual do template (tema, grade e
  // cores) vai para o conteúdo da pessoa, que continua como está. Projeto ainda intocado, ou `keepContent: false`:
  // entram também os slides e textos de exemplo do template.
  async function applyTemplate(template, { keepContent = true } = {}) {
    if (!canUseMode(template.mode)) return false;
    const touched = !(pristineRef.current && pristineRef.current.slides === slides && pristineRef.current.globalSettings === globalSettings);
    const restyle = keepContent && touched && template.mode === mode;
    const ok = await confirm({
      title: `Usar o template "${template.label}"?`,
      description: restyle
        ? 'O visual do template (tema, grade e cores) é aplicado aos seus slides. O seu texto, as imagens e a ordem dos slides continuam como estão (Ctrl+Z desfaz).'
        : 'Os slides e o visual atuais são substituídos pelos do template. A fonte continua a sua (Ctrl+Z desfaz).',
      confirmLabel: 'Usar template',
    });
    if (!ok) return false;
    const tplSettings = {
      ...globalSettings,
      theme: template.theme,
      composition: template.composition || 'open',
      gridLines: template.gridLines || 'lines',
      pattern: template.pattern || 'auto',
      gridSize: template.gridSize || 'compact',
    };
    if (restyle) {
      // É o mesmo arquivo, só com outra aparência: continua ligado ao arquivo da nuvem
      replaceProject({ slides: restyleSlides(slides, template), globalSettings: tplSettings }, { keepCloud: true });
      showToast(`Visual do template "${template.label}" aplicado ao seu conteúdo.`);
      return true;
    }
    await flushCloud();
    const tplSlides = fresh(template.mode, template.getSlides(template.mode));
    replaceProject({ mode: template.mode, slides: tplSlides, globalSettings: tplSettings });
    markPristine(tplSlides, tplSettings);
    showToast(`Template "${template.label}" aplicado.`);
    return true;
  }

  const projectName = slugify(globalSettings.projectTitle?.trim() || slides.find((s) => s.type === 'cover' || s.title)?.title || MODES[mode].label) || 'projeto';

  // Arquivo .json com tudo (imagens enviadas vão junto em Base64): backup e compartilhar com o time
  function saveProjectFile() {
    const data = { app: 'aws-posts-builder', version: PROJECT_FILE_VERSION, savedAt: new Date().toISOString(), mode, slides, globalSettings };
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `${projectName}.posts.json`);
    showToast('Projeto salvo no seu computador.');
  }

  async function openProjectFile(file) {
    try {
      const parsed = parseProjectFile(JSON.parse(await file.text()));
      if (!canUseMode(parsed.mode)) throw new Error(`o seu cargo não tem acesso ao formato "${MODES[parsed.mode].label}".`);
      const ok = await confirm({
        title: `Abrir "${file.name}"?`,
        description: 'O projeto atual é substituído pelo do arquivo (Ctrl+Z desfaz).',
        confirmLabel: 'Abrir projeto',
      });
      if (!ok) return;
      await flushCloud();
      replaceProject(parsed);
      showToast('Projeto aberto.');
    } catch (err) {
      showToast(`Não foi possível abrir o arquivo: ${err instanceof SyntaxError ? 'não é um JSON válido.' : err.message}`, 'error');
    }
  }

  // Título legível do projeto (lista "Meus projetos"): o primeiro título preenchido
  const projectTitle = projectTitleOf({ slides, globalSettings, modeLabel: MODES[mode].label });

  // Refs: o salvamento automático roda num timer e precisa do estado mais recente (sem criar
  // duas linhas se um salvamento ainda estiver em andamento)
  const cloudIdRef = useRef(cloudId);
  cloudIdRef.current = cloudId;
  const cloudBusyRef = useRef(false);
  const cloudErrorShown = useRef(false);
  const skipAutoCloud = useRef(true);
  const pendingCloudRef = useRef(false);

  // Devolve o id do projeto na nuvem (ou null se não deu para salvar)
  async function saveToCloud({ silent = false } = {}) {
    if (cloudBusyRef.current) {
      // Já tem um salvamento em andamento: espera ele terminar e devolve o id
      while (cloudBusyRef.current) await new Promise((r) => setTimeout(r, 150));
      return cloudIdRef.current;
    }
    cloudBusyRef.current = true;
    setCloudBusy(true);
    setCloudStatus('saving');
    const { mode: m, slides: sl, globalSettings: gs } = stateRef.current;
    const title = projectTitleOf({ slides: sl, globalSettings: gs, modeLabel: MODES[m].label });
    const data = { app: 'aws-posts-builder', version: PROJECT_FILE_VERSION, mode: m, slides: sl, globalSettings: gs };
    try {
      let row;
      try {
        row = await saveCloudProject({ id: cloudIdRef.current, title, mode: m, data, folderId: folderIdRef.current, expectedUpdatedAt: cloudUpdatedAtRef.current });
      } catch (err) {
        if (cloudIdRef.current && err?.code === 'PGRST116') {
          // A linha foi apagada em outro lugar: cria de novo
          row = await saveCloudProject({ title, mode: m, data, folderId: folderIdRef.current });
        } else if (cloudIdRef.current && err?.code === 'CONFLICT') {
          // Alguém da equipe salvou este arquivo depois de você abrir: nada é sobrescrito, o seu trabalho vira uma cópia
          row = await saveCloudProject({ title: `${title} (sua versão)`, mode: m, data, folderId: folderIdRef.current });
          showToast('Alguém da equipe salvou este arquivo antes de você. Seu trabalho foi salvo como uma cópia: "(sua versão)".', 'info');
        } else throw err;
      }
      cloudUpdatedAtRef.current = row.updated_at ?? null;
      cloudIdRef.current = row.id;
      // Quem não é o líder editando um arquivo aprovado o devolve a rascunho (o banco faz isso): atualiza o selo
      getApproval(row.id).then(setApprovalState).catch(() => {});
      setCloudId(row.id);
      setCloudStatus('saved');
      setCloudSavedAt(new Date());
      cloudErrorShown.current = false;
      if (!silent) showToast('Projeto salvo na nuvem.');
      return row.id;
    } catch (err) {
      setCloudStatus('error');
      const tooBig = /check constraint|payload|too large|413/i.test(err?.message || '');
      if (tooBig) setAutoCloud(false);
      if (!silent || !cloudErrorShown.current) {
        cloudErrorShown.current = true;
        showToast(
          tooBig
            ? 'Projeto grande demais para a nuvem (máx. 8 MB). O salvamento automático foi pausado: use imagens menores ou "Baixar arquivo do projeto".'
            : `Não foi possível salvar na nuvem: ${err?.message || err}`,
          'error',
        );
      }
      return null;
    } finally {
      cloudBusyRef.current = false;
      setCloudBusy(false);
    }
  }

  // Salvamento automático: 4s depois da última alteração. Não dispara ao abrir o app nem ao
  // abrir um projeto (só quando a pessoa muda alguma coisa).
  useEffect(() => {
    if (skipAutoCloud.current) { skipAutoCloud.current = false; return undefined; }
    if (!autoCloud) return undefined;
    // Projeto novo que ninguém editou ainda (só trocou de formato, abriu um template...): não
    // cria um projeto na nuvem. O primeiro ajuste de verdade é que cria.
    const pristine = pristineRef.current;
    if (!cloudIdRef.current && pristine && pristine.slides === slides && pristine.globalSettings === globalSettings) {
      pendingCloudRef.current = false;
      setCloudStatus('idle');
      return undefined;
    }
    pendingCloudRef.current = true;
    setCloudStatus('pending');
    const t = setTimeout(() => { pendingCloudRef.current = false; saveToCloud({ silent: true }); }, 4000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, slides, globalSettings, folderId, autoCloud]);

  // Antes de trocar de projeto (formato, template, abrir outro): grava o que ainda estava esperando
  // o salvamento automático no projeto ATUAL, para não perder os últimos segundos de edição
  async function flushCloud() {
    if (!autoCloud || !pendingCloudRef.current) return;
    pendingCloudRef.current = false;
    await saveToCloud({ silent: true });
  }

  // O que está aberto tem trabalho que só existe neste navegador? (mexeu e ainda não foi para a nuvem)
  const hasUnsavedWork = () => {
    const p = pristineRef.current;
    const touched = !(p && p.slides === stateRef.current.slides && p.globalSettings === stateRef.current.globalSettings);
    return touched && !cloudIdRef.current && !autoCloud;
  };

  // `quiet`: vindo da tela inicial, abrir um projeto seu não precisa de confirmação (nada se perde,
  // porque o que estava aberto já foi para a nuvem)
  async function openCloudProject(id, { quiet = false } = {}) {
    try {
      const row = await loadCloudProject(id);
      const parsed = parseProjectFile(row.data);
      if (!canUseMode(parsed.mode)) throw new Error('o seu cargo não tem acesso a esse formato.');
      // Líder e core editam o MESMO arquivo da equipe (menos apresentações, que são de quem as criou)
      const team = ['core', 'leader'].includes(profile?.role) && row.mode !== 'presentation';
      const mine = row.owner_id === userId || team;
      const shared = mine && row.owner_id !== userId;
      const ok = quiet && mine && !hasUnsavedWork() || await confirm({
        title: `Abrir "${row.title}"?`,
        description: shared
          ? 'Este arquivo é da equipe: você edita o mesmo arquivo e as mudanças ficam salvas para todos (Ctrl+Z desfaz o que você mexer).'
          : mine
            ? 'O arquivo aberto agora é substituído (Ctrl+Z desfaz).'
            : 'Este arquivo é de outra pessoa: abre uma CÓPIA sua. O original continua intacto.',
        confirmLabel: mine ? 'Abrir arquivo' : 'Abrir cópia',
      });
      if (!ok) return false;
      await flushCloud();
      skipAutoCloud.current = true;
      replaceProject({ ...parsed, cloudId: mine ? row.id : null, folderId: mine ? row.folder_id : null, cloudUpdatedAt: mine ? row.updated_at : null });
      setCloudStatus(mine ? 'saved' : 'idle');
      showToast(mine ? 'Projeto aberto.' : 'Cópia aberta. Ao salvar, ela vira um projeto seu.');
      return true;
    } catch (err) {
      showToast(`Não foi possível abrir: ${err?.message || err}`, 'error');
      return false;
    }
  }

  // Dados de um evento do site -> slides do formato atual (um passo de desfazer)
  function applySiteEvent(event) {
    const { slides: next, changes } = applyEventToSlides(mode, slides, event, profile);
    commitBurst();
    setSlides(next);
    setGlobalSettings((prev) => ({ ...prev, linkedEvent: { id: event.id, title: event.title } }));
    showToast(changes.length ? `Evento aplicado: ${changes.join(', ')}. Ctrl+Z desfaz.` : 'Evento vinculado.', 'success');
  }

  // ---------------------------------------------------------------- aprovação
  useEffect(() => {
    if (!cloudId) { setApprovalState('draft'); return; }
    getApproval(cloudId).then(setApprovalState).catch(() => {});
  }, [cloudId]);

  async function changeApproval(status) {
    if (!cloudIdRef.current) return false;
    try {
      await flushCloud();
      await setApprovalRow(cloudIdRef.current, status);
      setApprovalState(status);
      showToast({ draft: 'Voltou para rascunho.', review: 'Enviado para o líder revisar.', approved: 'Arquivo aprovado.' }[status], 'success');
      return true;
    } catch (err) {
      showToast(`Não foi possível mudar a aprovação: ${err?.message || err}`, 'error');
      return false;
    }
  }

  // ---------------------------------------------------------------- pastas ("Projetos")
  const refreshFolders = useCallback(async () => {
    try {
      setFolders(await listFolders());
    } catch {
      setFolders((prev) => prev ?? []);
    }
  }, []);
  useEffect(() => { refreshFolders(); }, [refreshFolders]);

  async function createFolder(name) {
    try {
      const row = await createFolderRow(name);
      setFolders((prev) => [row, ...(prev ?? [])]);
      return row;
    } catch (err) {
      showToast(`Não foi possível criar o projeto: ${err?.message || err}`, 'error');
      return null;
    }
  }

  async function renameFolder(id, name) {
    try {
      await renameFolderRow(id, name);
      setFolders((prev) => (prev ?? []).map((f) => (f.id === id ? { ...f, name: name.trim().slice(0, 80) || f.name } : f)));
      return true;
    } catch (err) {
      showToast(`Não foi possível renomear: ${err?.message || err}`, 'error');
      return false;
    }
  }

  async function deleteFolder(id, opts) {
    try {
      await deleteFolderRow(id, opts);
      setFolders((prev) => (prev ?? []).filter((f) => f.id !== id));
      if (folderIdRef.current === id) setFolderId(null);
      return true;
    } catch (err) {
      showToast(`Não foi possível excluir: ${err?.message || err}`, 'error');
      return false;
    }
  }

  /** Coloca o arquivo aberto numa pasta (null = solto). O salvamento automático grava a mudança */
  function moveToFolder(id) {
    setFolderId(id);
    if (cloudIdRef.current) setCloudStatus('pending');
    showToast(id ? `Movido para "${(folders ?? []).find((f) => f.id === id)?.name ?? 'o projeto'}".` : 'Tirado do projeto (arquivo solto).');
  }

  const value = {
    profile,
    approval,
    approvalAvailable: approvalAvailable(),
    changeApproval,
    folders,
    folderId,
    foldersAvailable: foldersAvailable(),
    refreshFolders,
    createFolder,
    renameFolder,
    deleteFolder,
    moveToFolder,
    applySiteEvent,
    cloudStatus,
    cloudSavedAt,
    autoCloud,
    setAutoCloud,
    allowedModes,
    projectTitle,
    cloudId,
    cloudBusy,
    saveToCloud,
    openCloudProject,
    newProject,
    hasWork: !(pristineRef.current && pristineRef.current.slides === slides && pristineRef.current.globalSettings === globalSettings),
    mode,
    switchMode,
    applyTemplate,
    slides,
    setCurrentSlideIndex,
    currentSlideIndex,
    currentSlide,
    globalSettings,
    updateSlideField,
    updateSlideFields,
    elements,
    elementMetrics,
    selectedElementId,
    setSelectedElementId,
    addElement,
    updateElement,
    nudgeElement,
    reorderElement,
    removeElement,
    duplicateElement,
    copyElementTo,
    updateAllSlides,
    addSlide,
    duplicateSlide,
    deleteSlide,
    moveSlide,
    reorderSlides,
    updateGlobalSettings,
    clearProject,
    saveProjectFile,
    openProjectFile,
    projectName,
    saveStatus,
    undo,
    redo,
    canUndo,
    canRedo,
    exportCardRef,
    slideNodes,
    registerSlideNode,
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}
