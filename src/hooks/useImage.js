import { useEffect, useState } from 'react';
import { getBase64Image } from '../utils/image';

// Resolve uma única URL/SVG/Base64 para uma string pronta para <img src>.
export function useBase64(url) {
  const [b64, setB64] = useState('');

  useEffect(() => {
    let cancelled = false;
    getBase64Image(url).then((result) => {
      if (!cancelled) setB64(result);
    });
    return () => { cancelled = true; };
  }, [url]);

  return b64;
}

// Resolve uma lista de URLs (uma por linha) para um array de imagens em Base64.
export function useBase64List(multilineText) {
  const [list, setList] = useState([]);

  useEffect(() => {
    const urls = (multilineText || '').split('\n').map((u) => u.trim()).filter(Boolean);
    let cancelled = false;
    Promise.all(urls.map((u) => getBase64Image(u))).then((results) => {
      if (!cancelled) setList(results);
    });
    return () => { cancelled = true; };
  }, [multilineText]);

  return list;
}

// Foto "pixelada" (efeito Pixel): reduz para `blocks` pixels de largura e amplia sem suavizar.
// Gera uma imagem nova (e não só CSS) para a exportação sair igual à tela.
export function usePixelated(src, blocks, enabled) {
  const [out, setOut] = useState('');

  useEffect(() => {
    if (!enabled || !src) { setOut(''); return undefined; }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const w = Math.max(4, Math.round(blocks));
      const h = Math.max(4, Math.round((w * img.naturalHeight) / img.naturalWidth));
      const small = document.createElement('canvas');
      small.width = w;
      small.height = h;
      small.getContext('2d').drawImage(img, 0, 0, w, h);
      const scale = Math.max(1, Math.floor(1600 / w));
      const big = document.createElement('canvas');
      big.width = w * scale;
      big.height = h * scale;
      const ctx = big.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, 0, 0, big.width, big.height);
      setOut(big.toDataURL('image/png'));
    };
    img.src = src;
    return () => { cancelled = true; };
  }, [src, blocks, enabled]);

  return out;
}
