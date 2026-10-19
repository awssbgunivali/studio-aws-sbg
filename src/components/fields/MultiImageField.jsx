import { ImagePlus, Images, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { readImageFileAsDataURL } from '../../utils/image';
import { isSupabaseConfigured } from '../../lib/supabase';
import SitePhotos from '../studio/SitePhotos';

// Imagens do slide de Conteúdo (lado a lado no card). Guardadas como texto, uma por linha
// (URL, <svg> ou Base64) — o formato que o card já lê —, mas editadas como uma lista. O botão
// "Galeria" abre a galeria e assets do site em modo múltiplo (clique adiciona ou tira).
export default function MultiImageField({ value, onChange }) {
  const fileInputRef = useRef(null);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const items = (value || '').split('\n').map((v) => v.trim()).filter(Boolean);
  const save = (list) => onChange(list.join('\n'));
  const toggleFromGallery = (url) => save(items.includes(url) ? items.filter((v) => v !== url) : [...items, url]);

  async function addFiles(files) {
    const added = [];
    for (const f of files) if (f.type.startsWith('image/')) added.push(await readImageFileAsDataURL(f));
    if (added.length) save([...items, ...added]);
  }

  const preview = (v) => (v.toLowerCase().startsWith('<svg') ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(v)}` : v);

  return (
    <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addFiles([...e.dataTransfer.files]); }}>
      <span className="ui-label">Imagens</span>
      {items.length > 0 && (
        <ul className="flex flex-col gap-1.5 mb-2">
          {items.map((v, i) => (
            <li key={i} className="flex items-center gap-2">
              <img src={preview(v)} alt="" className="w-9 h-9 rounded-md object-contain bg-ui-2 shadow-[inset_0_0_0_1px_var(--color-ui-line)] flex-shrink-0" />
              <input
                className="ui-input"
                value={v.startsWith('data:') ? '' : v}
                placeholder="Imagem enviada do computador"
                readOnly={v.startsWith('data:')}
                onChange={(e) => save(items.map((x, j) => (j === i ? e.target.value : x)))}
                aria-label={`Imagem ${i + 1}`}
              />
              <button type="button" className="ui-icon-btn ui-icon-btn-sm hover:!text-ui-danger" aria-label={`Remover imagem ${i + 1}`} title="Remover" onClick={() => save(items.filter((_, j) => j !== i))}>
                <X className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-2">
        <input
          className="ui-input"
          placeholder="Cole uma URL e aperte Enter"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && e.currentTarget.value.trim()) {
              e.preventDefault();
              save([...items, e.currentTarget.value.trim()]);
              e.currentTarget.value = '';
            }
          }}
          aria-label="Adicionar imagem por URL"
        />
        <div className={`grid gap-2 ${isSupabaseConfigured ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <button type="button" className="ui-btn" onClick={() => fileInputRef.current?.click()}>
            <ImagePlus className="w-4 h-4" /> Enviar
          </button>
          {isSupabaseConfigured && (
            <button type="button" className="ui-btn" onClick={() => setGalleryOpen(true)} title="Escolher na galeria e assets">
              <Images className="w-4 h-4" /> Galeria
            </button>
          )}
        </div>
        <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addFiles([...e.target.files]); e.target.value = ''; }} />
      </div>
      {isSupabaseConfigured && <SitePhotos open={galleryOpen} onClose={() => setGalleryOpen(false)} onPick={toggleFromGallery} current={items} multiple />}
      <p className="ui-hint">Ícones da AWS em SVG ficam nítidos em qualquer tamanho. Dá para arrastar arquivos aqui.</p>
    </div>
  );
}
