// Utilitários de imagem: qualquer URL pública/SVG é convertida para Base64 para que o
// html-to-image consiga exportar o card sem cair em bloqueios de CORS. Uploads locais já
// chegam como Base64 (via readFileAsDataURL) e passam direto, sem requisição de rede.

const imageCache = {};
// Endereço que falhou: não insiste por 1 minuto (cada nova tentativa pelo proxy público é lenta e deixava o slide esperando)
const failedAt = {};
const FAIL_TTL = 60_000;
const FETCH_TIMEOUT = 8000;
export const EMPTY_IMAGE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

// `proxy: false` não tenta o proxy público se o endereço bloquear CORS (arquivos da marca, nossos)
export async function getBase64Image(url, { proxy = true } = {}) {
  if (!url) return '';
  const cleanUrl = url.trim();

  if (cleanUrl.toLowerCase().startsWith('<svg')) {
    try {
      const sanitized = cleanUrl.replace(/\r?\n|\r/g, '');
      return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(sanitized)))}`;
    } catch {
      return '';
    }
  }

  if (cleanUrl.startsWith('data:')) return cleanUrl;
  if (imageCache[cleanUrl]) return imageCache[cleanUrl];
  if (failedAt[cleanUrl] && Date.now() - failedAt[cleanUrl] < FAIL_TTL) return '';

  try {
    let res;
    try {
      res = await fetch(cleanUrl, { mode: 'cors', signal: AbortSignal.timeout(FETCH_TIMEOUT) });
    } catch (err) {
      if (!proxy) throw err;
      res = await fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(cleanUrl)}`, { signal: AbortSignal.timeout(FETCH_TIMEOUT) });
    }
    if (!res.ok) throw new Error('Fetch failed');

    const contentType = res.headers.get('content-type');
    // Endereço errado costuma voltar a página do app (HTML) com status 200: não é imagem
    if (contentType && /text\/html/i.test(contentType)) throw new Error('Not an image');
    if (cleanUrl.toLowerCase().endsWith('.svg') || (contentType && contentType.includes('svg'))) {
      const text = await res.text();
      const dataUrl = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(text)))}`;
      imageCache[cleanUrl] = dataUrl;
      return dataUrl;
    }

    const blob = await res.blob();
    const b64 = await readFileAsDataURL(blob);
    imageCache[cleanUrl] = b64;
    return b64;
  } catch {
    failedAt[cleanUrl] = Date.now();
    return '';
  }
}

export function readFileAsDataURL(fileOrBlob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(fileOrBlob);
  });
}

// Upload local de imagem -> Base64, redimensionando no canvas antes de guardar. Fotos de
// celular (4000px+, vários MB) do jeito que vêm rapidamente estourariam a cota do
// localStorage (~5-10MB por origem) e deixariam o app lento; 1600px/JPEG 0.85 mantém boa
// nitidez no card de 1080x1080 exportado a uma fração do tamanho. SVG é preservado como
// vetor (não teria ganho em rasterizar, e perderia qualidade).
export async function readImageFileAsDataURL(file, { maxDimension = 1600, quality = 0.85 } = {}) {
  if (file.type === 'image/svg+xml') return readFileAsDataURL(file);

  const original = await readFileAsDataURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = original;
    });

    let { width, height } = img;
    if (width <= maxDimension && height <= maxDimension) return original;

    const scale = maxDimension / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);

    const preserveTransparency = file.type === 'image/png' || file.type === 'image/gif';
    return canvas.toDataURL(preserveTransparency ? 'image/png' : 'image/jpeg', quality);
  } catch {
    // Se o redimensionamento falhar por qualquer motivo, cai para o arquivo original.
    return original;
  }
}
