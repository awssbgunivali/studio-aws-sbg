import { useId, useRef, useState } from 'react';
import { Image as ImageIcon, Images, Loader2, Upload, X } from 'lucide-react';
import { readImageFileAsDataURL } from '../../utils/image';
import { isSupabaseConfigured } from '../../lib/supabase';
import SitePhotos from '../studio/SitePhotos';

// Campo de imagem: URL pública, código <svg> colado ou upload do computador (vira Base64
// redimensionado — ver readImageFileAsDataURL — para exportar sem CORS e caber no autosave).
// Aceita arrastar e soltar um arquivo em cima. Controlado 100% via props. `scale`/`onScaleChange`
// opcionais mostram a barra de tamanho dessa imagem no card; `gallery` mostra o botão "Galeria e
// assets" (fotos do site + badges/logos do Studio, ligado em todo campo por padrão); `maxDimension`
// é o maior lado do upload (fotos de fundo pedem mais que um logo). `onUploadFile(file)` troca o
// Base64 por um envio de verdade (ex.: para a galeria) e deve devolver a URL pública.
export default function ImageField({ label, value, onChange, onRemove, scale, onScaleChange, hint, gallery = true, maxDimension, onUploadFile }) {
  const id = useId();
  const fileInputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const isLocalUpload = (value || '').startsWith('data:');
  const previewSrc = (value || '').trim().toLowerCase().startsWith('<svg')
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(value)}`
    : value || '';

  async function takeFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    setBusy(true);
    setUploadError('');
    try {
      onChange(onUploadFile ? await onUploadFile(file) : await readImageFileAsDataURL(file, maxDimension ? { maxDimension } : undefined));
    } catch (err) {
      setUploadError(`Não foi possível enviar: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      onDragOver={(e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); setDragOver(true); } }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => { e.preventDefault(); setDragOver(false); takeFile(e.dataTransfer.files[0]); }}
    >
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="ui-label">{label}</label>
        {onRemove && (
          <button type="button" onClick={onRemove} className="text-[11px] font-medium text-ui-faint hover:text-ui-danger mb-1.5 inline-flex items-center gap-1">
            <X className="w-3 h-3" /> Remover
          </button>
        )}
      </div>
      <div className={`flex items-center gap-2 rounded-lg transition-shadow ${dragOver ? 'shadow-[0_0_0_2px_var(--color-ui-accent)]' : ''}`}>
        <div className="w-9 h-9 rounded-lg bg-[repeating-conic-gradient(oklch(0.3_0.01_255)_0_25%,oklch(0.24_0.01_255)_0_50%)] bg-[length:10px_10px] flex-shrink-0 overflow-hidden flex items-center justify-center shadow-[inset_0_0_0_1px_var(--color-ui-line)]">
          {busy ? <Loader2 className="w-4 h-4 animate-spin text-ui-muted" /> : previewSrc ? <img src={previewSrc} className="w-full h-full object-contain" alt="" /> : <ImageIcon className="w-4 h-4 text-ui-faint" />}
        </div>
        <input
          id={id}
          type="text"
          value={isLocalUpload ? '' : value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={isLocalUpload ? 'Imagem enviada do computador' : 'Cole a URL ou arraste um arquivo'}
          className="ui-input"
        />
        <button type="button" title="Enviar do computador" aria-label={`Enviar imagem: ${label}`} onClick={() => fileInputRef.current?.click()} className="ui-icon-btn border border-ui-line bg-ui-2 hover:bg-ui-3">
          <Upload className="w-4 h-4" />
        </button>
        {gallery && isSupabaseConfigured && (
          <button type="button" title="Escolher na galeria e assets" aria-label={`Galeria e assets: ${label}`} onClick={() => setGalleryOpen(true)} className="ui-icon-btn border border-ui-line bg-ui-2 hover:bg-ui-3">
            <Images className="w-4 h-4" />
          </button>
        )}
        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { takeFile(e.target.files[0]); e.target.value = ''; }} />
      </div>
      {gallery && <SitePhotos open={galleryOpen} onClose={() => setGalleryOpen(false)} onPick={onChange} current={value} />}
      {onScaleChange && previewSrc && (
        <div className="flex items-center gap-3 mt-2.5">
          <span className="text-[11px] text-ui-faint flex-shrink-0 w-14">Tamanho</span>
          <input type="range" min="40" max="500" value={scale ?? 100} onChange={(e) => onScaleChange(Number(e.target.value))} className="ui-range" aria-label={`Tamanho: ${label}`} />
          <button type="button" onClick={() => onScaleChange(100)} title="Voltar para 100%" className="text-[11px] tabular-nums font-[family-name:var(--font-ui-mono)] text-ui-muted hover:text-ui-text w-10 text-right flex-shrink-0">
            {scale ?? 100}%
          </button>
        </div>
      )}
      {uploadError && <p className="ui-hint !text-ui-danger" role="alert">{uploadError}</p>}
      {hint && <p className="ui-hint">{hint}</p>}
    </div>
  );
}
