import { toCanvas } from 'html-to-image';
import { groupBrand } from '../lib/groupBrand';

// Exportação dos cards. Cada slide é capturado a partir do seu próprio nó no DOM (as miniaturas
// da faixa de slides renderizam todos os cards no tamanho real, só reduzidos por CSS), então dá
// para exportar o carrossel inteiro sem trocar o slide que está aberto no editor.

export const EXPORT_FORMATS = {
  jpg: { label: 'JPG', mime: 'image/jpeg', ext: 'jpg' },
  png: { label: 'PNG', mime: 'image/png', ext: 'png' },
};

/** "Cloud Bootcamp SGB!" -> "cloud-bootcamp-sgb" (nome de arquivo seguro) */
export function slugify(text) {
  return (text || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Captura um nó (card) como Blob no tamanho real do formato */
export async function captureNode(node, { width, height, backgroundColor, format = 'jpg', pixelRatio = 1 }) {
  if (!node) throw new Error('Slide não encontrado para exportar.');
  await document.fonts?.ready;
  const canvas = await toCanvas(node, {
    width,
    height,
    pixelRatio,
    backgroundColor,
    // O card pode estar dentro de uma miniatura reduzida: garante que a captura sai sem transformação
    style: { transform: 'none', margin: '0' },
  });
  // O toBlob() do html-to-image ignora o formato e sempre gera PNG — por isso o canvas direto
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, EXPORT_FORMATS[format].mime, 0.92));
  if (!blob) throw new Error('A captura voltou vazia.');
  return blob;
}

/** Vários arquivos em um .zip (um download só, em vez de o navegador pedir permissão N vezes) */
export async function zipFiles(files) {
  const { zipSync } = await import('fflate');
  const entries = {};
  for (const f of files) entries[f.name] = [new Uint8Array(await f.blob.arrayBuffer()), { level: 0 }];
  return new Blob([zipSync(entries)], { type: 'application/zip' });
}

/** PDF com uma página por slide — formato de "post de documento" que o LinkedIn usa para carrosséis */
export async function buildPdf(blobs, width, height) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'px', format: [width, height], orientation: width > height ? 'landscape' : 'portrait', compress: true });
  for (let i = 0; i < blobs.length; i++) {
    const bytes = new Uint8Array(await blobs[i].arrayBuffer());
    if (i > 0) pdf.addPage([width, height], width > height ? 'landscape' : 'portrait');
    pdf.addImage(bytes, 'JPEG', 0, 0, width, height);
  }
  return pdf.output('blob');
}

/**
 * PowerPoint (.pptx) com um slide por imagem, no tamanho 16:9, e as notas do apresentador nas
 * anotações de cada slide. Fiel ao visual (é o próprio card), mas o texto não fica editável no
 * PowerPoint — para editar, volte ao estúdio.
 */
export async function buildPptx(slides, blobs, { title, author } = {}) {
  const { default: PptxGenJS } = await import('pptxgenjs');
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13,33 × 7,5 pol (16:9)
  if (title) pptx.title = title;
  if (author) pptx.author = author;
  pptx.company = groupBrand().name;
  for (let i = 0; i < blobs.length; i++) {
    const data = await blobToDataUrl(blobs[i]);
    const s = pptx.addSlide();
    s.addImage({ data, x: 0, y: 0, w: '100%', h: '100%' });
    if (slides[i]?.notes?.trim()) s.addNotes(slides[i].notes.trim());
  }
  return pptx.write({ outputType: 'blob' });
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

export function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
