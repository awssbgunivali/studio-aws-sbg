import { useState } from 'react';
import { Check, ChevronDown, Download, FileArchive, FileImage, FileText, LayoutDashboard, Loader2, Presentation } from 'lucide-react';
import { publishExports } from '../../lib/cloudProjects';
import { useAppState } from '../../state/AppStateContext';
import { MODES } from '../../data/modes';
import { DEFAULT_THEME, THEMES } from '../../data/theme';
import { SLIDE_TYPES } from '../../data/slideTypes';
import { buildCaption } from '../../utils/caption';
import { reviewProject } from '../../utils/review';
import { buildPdf, buildPptx, captureNode, downloadBlob, slugify, wait, zipFiles } from '../../utils/download';
import { useAuth } from '../../state/AuthContext';
import { useToast } from '../Toast';
import Menu from '../ui/Menu';
import { groupBrand } from '../../lib/groupBrand';

// Exportação: slide atual (JPG/PNG), carrossel inteiro num .zip e PDF para o LinkedIn. Cada
// slide é capturado do próprio nó (miniatura), então o editor não fica "pulando" de slide.
export default function ExportMenu() {
  const { mode, slides, currentSlideIndex, globalSettings, exportCardRef, slideNodes, projectName, projectTitle, saveToCloud } = useAppState();
  const { profile } = useAuth();
  const isDeck = mode === 'presentation';
  const { showToast, updateToast } = useToast();
  const [busy, setBusy] = useState(false);
  // 2×: o dobro de pixels (ex.: Banner A4 a ~300 dpi para gráfica). Lembrado neste navegador.
  const [hiRes, setHiResState] = useState(() => { try { return localStorage.getItem('exportHiRes') === '1'; } catch { return false; } });
  const setHiRes = (v) => { setHiResState(v); try { localStorage.setItem('exportHiRes', v ? '1' : '0'); } catch { /* sem storage */ } };
  const ratio = hiRes ? 2 : 1;
  const { width, height } = MODES[mode].canvasSize;
  const isBanner = mode === 'club' || mode === 'waiting' || mode === 'meetup';
  const many = slides.length > 1;
  const backgroundColor = (THEMES[globalSettings.theme] || THEMES[DEFAULT_THEME]).bg;

  const fileBase = (slide, i) => `${projectName}-${String(i + 1).padStart(2, '0')}-${slugify(SLIDE_TYPES[slide.type]?.label || slide.type)}${hiRes ? '@2x' : ''}`;
  // Captura sempre da miniatura: o card do palco tem as linhas engrossadas pelo zoom (--hl) e
  // sairia diferente do real. O palco só é usado se a miniatura ainda não existir.
  const nodeFor = (slide) => slideNodes.current.get(slide.id) || exportCardRef.current;

  async function run(kind) {
    if (busy) return;
    setBusy(true);
    const tid = showToast('Preparando a exportação…', 'info', { persist: true });
    try {
      // As miniaturas acompanham a edição com um pequeno atraso (useDeferredValue)
      await wait(250);
      const opts = { width, height, backgroundColor, pixelRatio: ratio };

      if (kind === 'jpg' || kind === 'png') {
        const slide = slides[currentSlideIndex];
        const blob = await captureNode(nodeFor(slide), { ...opts, format: kind });
        downloadBlob(blob, `${fileBase(slide, currentSlideIndex)}.${kind}`);
        updateToast(tid, `Imagem ${width * ratio}×${height * ratio} baixada.`, 'success');
      } else {
        const files = [];
        for (let i = 0; i < slides.length; i++) {
          updateToast(tid, `Exportando slide ${i + 1} de ${slides.length}…`);
          const blob = await captureNode(nodeFor(slides[i]), { ...opts, format: 'jpg' });
          files.push({ name: `${fileBase(slides[i], i)}.jpg`, blob });
        }
        if (kind === 'panel') {
          // Painel do site: salva o projeto na nuvem (precisa do id) e envia os arquivos para a
          // pasta privada da pessoa. Apresentação: PDF + PowerPoint; posts e banners: PDF + .zip.
          updateToast(tid, 'Salvando o projeto…');
          const projectId = await saveToCloud({ silent: true });
          if (!projectId) throw new Error('Não foi possível salvar o projeto na nuvem.');
          const blobs = files.map((f) => f.blob);
          const out = [{ kind: 'pdf', name: `${projectName}.pdf`, blob: await buildPdf(blobs, width, height) }];
          if (isDeck) {
            updateToast(tid, 'Montando o PowerPoint…');
            out.push({ kind: 'pptx', name: `${projectName}.pptx`, blob: await buildPptx(slides, blobs, { title: projectTitle, author: profile?.name }) });
          } else {
            out.push({ kind: 'zip', name: `${projectName}-imagens.zip`, blob: await zipFiles(files) });
          }
          updateToast(tid, 'Enviando para o seu painel…');
          await publishExports({ userId: profile.id, projectId, files: out });
          updateToast(tid, 'Pronto: os arquivos estão no seu painel do site (Dashboard → Meus materiais).', 'success');
        } else if (kind === 'pptx') {
          updateToast(tid, 'Montando o PowerPoint…');
          downloadBlob(await buildPptx(slides, files.map((f) => f.blob), { title: projectTitle, author: profile?.name }), `${projectName}.pptx`);
          updateToast(tid, 'PowerPoint pronto (com as notas do apresentador).', 'success');
        } else if (kind === 'zip') {
          updateToast(tid, 'Compactando…');
          // A legenda vai junto (a escrita no projeto ou, sem ela, a montada dos slides): é só copiar e colar na rede
          const caption = globalSettings.caption?.trim() || buildCaption(slides, mode);
          const withCaption = caption ? [...files, { name: 'legenda.txt', blob: new Blob([caption], { type: 'text/plain;charset=utf-8' }) }] : files;
          downloadBlob(await zipFiles(withCaption), `${projectName}-${isBanner ? 'banners' : 'carrossel'}.zip`);
          updateToast(tid, `${files.length} imagens${caption ? ' e a legenda' : ''} baixadas em um .zip.`, 'success');
          const issues = reviewProject({ slides, mode, caption });
          if (issues.length) showToast(`Vale conferir: ${issues.slice(0, 2).join(' ')}${issues.length > 2 ? ` (+${issues.length - 2})` : ''}`, 'info');
        } else {
          updateToast(tid, 'Montando o PDF…');
          downloadBlob(await buildPdf(files.map((f) => f.blob), width, height), `${projectName}${isDeck ? '' : '-linkedin'}${hiRes ? '@2x' : ''}.pdf`);
          updateToast(tid, isDeck ? 'PDF da apresentação pronto.' : 'PDF pronto para postar no LinkedIn.', 'success');
        }
      }
    } catch (err) {
      console.error('Erro na exportação:', err);
      const tooBig = /exceeded|too large|413|maximum allowed size/i.test(err?.message || '');
      updateToast(
        tid,
        kind === 'panel'
          ? tooBig ? 'Arquivo grande demais para o painel (máx. 50 MB). Desligue a alta resolução ou use imagens menores.' : `Não foi possível enviar para o painel: ${err?.message || err}`
          : 'Não foi possível exportar. Se o card usa imagem de outro site, envie o arquivo em vez da URL.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  const size = `${width * ratio}×${height * ratio}`;
  const Item = ({ kind, icon: Ico, label, meta, disabled }) => (
    <button type="button" role="menuitem" data-close-menu className="ui-menu-item" disabled={disabled} onClick={() => run(kind)}>
      <Ico className="w-4 h-4 text-ui-muted" />
      <span>{label}</span>
      <span className="ui-menu-meta">{meta}</span>
    </button>
  );

  return (
    <Menu
      align="right"
      menuClassName="w-72"
      renderTrigger={({ toggle, props }) => (
        <button type="button" onClick={toggle} disabled={busy} {...props} className="ui-btn ui-btn-primary">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          <span className="hidden sm:inline">{busy ? 'Exportando…' : 'Exportar'}</span>
          <ChevronDown className="w-3.5 h-3.5 -mr-1 hidden sm:block" />
        </button>
      )}
    >
      <div className="ui-menu-heading">{isBanner ? 'Este banner' : 'Slide atual'}</div>
      <Item kind="jpg" icon={FileImage} label="Imagem JPG" meta={size} />
      <Item kind="png" icon={FileImage} label={mode === 'club' ? 'Imagem PNG (impressão)' : 'Imagem PNG'} meta={size} />
      {isDeck && (
        <>
          <div className="ui-menu-sep" />
          <div className="ui-menu-heading">Apresentação inteira · {slides.length}</div>
          <Item kind="pdf" icon={FileText} label="PDF" meta="PDF" />
          <Item kind="pptx" icon={Presentation} label="PowerPoint (com notas)" meta="PPTX" />
          <Item kind="zip" icon={FileArchive} label="Imagens em .zip" meta="ZIP" />
        </>
      )}
      {many && !isDeck && (
        <>
          <div className="ui-menu-sep" />
          <div className="ui-menu-heading">{isBanner ? 'Todos os banners' : 'Carrossel inteiro'} · {slides.length}</div>
          <Item kind="zip" icon={FileArchive} label={isBanner ? 'Imagens em .zip' : 'Instagram (.zip com JPGs e legenda)'} meta="ZIP" />
          <Item kind="pdf" icon={FileText} label="LinkedIn (documento)" meta="PDF" />
        </>
      )}
      <div className="ui-menu-sep" />
      <div className="ui-menu-heading">Site do {groupBrand().short}</div>
      <button type="button" role="menuitem" data-close-menu className="ui-menu-item !items-start" onClick={() => run('panel')}>
        <LayoutDashboard className="w-4 h-4 mt-0.5 text-ui-muted" />
        <span className="flex-1">
          Enviar para o meu painel
          <span className="block text-[11px] leading-snug text-ui-faint mt-0.5">{isDeck ? 'PDF + PowerPoint' : 'PDF + imagens'} prontos para baixar no Dashboard do site. Só você vê.</span>
        </span>
      </button>
      <div className="ui-menu-sep" />
      <button type="button" role="menuitemcheckbox" aria-checked={hiRes} className="ui-menu-item" onClick={() => setHiRes(!hiRes)}>
        <span className={`w-4 h-4 rounded flex items-center justify-center ${hiRes ? 'bg-ui-accent text-ui-accent-ink' : 'shadow-[inset_0_0_0_1px_var(--color-ui-line-strong)]'}`}>
          {hiRes && <Check className="w-3 h-3" />}
        </span>
        <span>Alta resolução (2×)</span>
        <span className="ui-menu-meta">{mode === 'club' ? 'impressão' : 'nitidez extra'}</span>
      </button>
    </Menu>
  );
}
