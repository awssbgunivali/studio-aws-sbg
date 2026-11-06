import { brandUrl } from '../data/brand';

// Ícone do programa (chip pixelado). O desenho não fica no repositório: vem do bucket público "brand" do Supabase
// (site/sbg-icon.svg, ver docs/MARCA.md) e é usado como máscara, na cor pedida. Sem o arquivo, o ícone não aparece (a máscara não carrega).
export default function SbgIcon({ size, color = 'currentColor', className = '', style }) {
  const url = brandUrl('site/sbg-icon.svg');
  const mask = url
    ? { WebkitMaskImage: `url("${url}")`, maskImage: `url("${url}")`, WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center' }
    : {};
  const box = size ? { width: size, height: size } : {};
  return <span aria-hidden="true" className={`inline-block ${className}`} style={{ backgroundColor: color, ...box, ...mask, ...style }} />;
}
