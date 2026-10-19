import { useEffect, useState } from 'react';
import { getBase64Image } from '../../utils/image';
import { iconUrl } from '../../data/brand';

// Ícone oficial do kit (pixel art), do bucket "brand". Vira Base64 antes de aparecer (como as demais
// imagens do card) para a exportação não depender de CORS nem de rede. Enquanto carrega ocupa o
// espaço sem mostrar nada; se o arquivo não existir no bucket, mostra o `fallback` (o desenho antigo).
export default function BrandIcon({ name, color = 'white', style, className, fallback = null }) {
  const [state, setState] = useState({ url: '', src: '', failed: false });
  const url = iconUrl(name, color);

  useEffect(() => {
    let cancelled = false;
    if (!url) { setState({ url, src: '', failed: true }); return undefined; }
    getBase64Image(url, { proxy: false }).then((src) => { if (!cancelled) setState({ url, src, failed: !src }); });
    return () => { cancelled = true; };
  }, [url]);

  if (state.url === url && state.failed) return fallback;
  if (state.url !== url || !state.src) return <span className={className} style={{ display: 'inline-block', ...style }} aria-hidden="true" />;
  return <img src={state.src} alt="" className={className} style={{ objectFit: 'contain', display: 'block', ...style }} />;
}
