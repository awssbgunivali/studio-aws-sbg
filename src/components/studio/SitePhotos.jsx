import { useEffect, useRef, useState } from 'react';
import { Check, Loader2, Search, Upload } from 'lucide-react';
import { useAuth } from '../../state/AuthContext';
import { captionFromFileName, fetchGallery, galleryUrl, GALLERY_FILTERS, uploadAsset } from '../../lib/gallery';
import { Dialog } from '../ui/Dialog';
import BrandPanel from './BrandPanel';

// Galeria e assets: as fotos da galeria do site e os assets que ficam só no Studio (badges da AWS,
// logos...), para usar no card sem baixar e subir de novo. Core e líder também enviam assets
// daqui; o que é enviado aqui fica fora da galeria pública do site (dá para mudar no painel do site).
// `multiple`: para listas de imagens (slide de Conteúdo). O modal fica aberto, `current` é a lista
// do campo e cada clique adiciona ou tira a imagem (quem decide é o onPick).
const PAGE = 24;

export default function SitePhotos({ open, onClose, onPick, current, multiple = false }) {
  const { access } = useAuth();
  const fileRef = useRef(null);
  const requestId = useRef(0);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(null);

  const load = async (from) => {
    const id = ++requestId.current;
    setBusy(true);
    try {
      const page = await fetchGallery({ from, count: PAGE, filter, search });
      if (id !== requestId.current) return;
      setTotal(page.total);
      setItems((prev) => [...(from ? prev ?? [] : []), ...page.items]);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(`Não foi possível carregar a galeria: ${err.message}`);
      setItems((prev) => prev ?? []);
    } finally {
      if (id === requestId.current) setBusy(false);
    }
  };

  // Recarrega ao abrir e ao trocar filtro ou busca (a busca espera a pessoa parar de digitar)
  useEffect(() => {
    if (!open || filter === 'brand') return undefined;
    setError('');
    setItems(null);
    const t = setTimeout(() => load(0), search ? 250 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, filter, search]);

  const upload = async (files) => {
    const list = [...files].filter((f) => /^image\/(png|jpeg|webp)$/.test(f.type));
    if (!list.length) { setError('Envie imagens PNG, JPG ou WebP.'); return; }
    setError('');
    try {
      for (let i = 0; i < list.length; i++) {
        setUploading({ n: i + 1, total: list.length });
        await uploadAsset(list[i], { caption: captionFromFileName(list[i].name) });
      }
      if (filter === 'site') setFilter('assets');
      else load(0);
    } catch (err) {
      setError(`Não foi possível enviar: ${err.message}`);
    } finally {
      setUploading(null);
    }
  };

  const date = (d) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
  const emptyText = search
    ? 'Nada encontrado com essa busca.'
    : filter === 'assets'
      ? 'Nenhum asset ainda. Envie badges, logos e outras imagens para reutilizar.'
      : 'A galeria ainda não tem fotos.';

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Galeria e assets"
      description={multiple
        ? 'Fotos da galeria do site, assets do Studio e os arquivos oficiais da marca. Clique para adicionar ou tirar do slide.'
        : 'Fotos da galeria do site, assets do Studio e os arquivos oficiais da marca. Clique para usar.'}
      width="max-w-3xl"
      labelledBy="site-photos-title"
      footer={multiple ? (
        <button type="button" className="ui-btn ui-btn-primary" onClick={onClose}>
          <Check className="w-4 h-4" /> Concluir
        </button>
      ) : null}
    >
      <div className="px-5 pb-5">
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <div role="group" aria-label="Mostrar" className="flex rounded-lg bg-ui-2 p-0.5 shadow-[inset_0_0_0_1px_var(--color-ui-line)]">
            {GALLERY_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`px-3 h-8 rounded-md text-xs font-medium transition-colors ${filter === f.id ? 'bg-ui-3 text-ui-text' : 'text-ui-muted hover:text-ui-text'}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          {filter !== 'brand' && <label className="relative flex-1 min-w-40">
            <span className="sr-only">Buscar pela legenda</span>
            <Search className="w-4 h-4 text-ui-faint absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar pela legenda" className="ui-input !pl-8" />
          </label>}
          {access.full && filter !== 'brand' && (
            <>
              <button type="button" className="ui-btn" onClick={() => fileRef.current?.click()} disabled={!!uploading}>
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploading ? `Enviando ${uploading.n} de ${uploading.total}` : 'Enviar asset'}
              </button>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
            </>
          )}
        </div>

        {filter === 'brand' ? (
          <BrandPanel onPick={(url) => { onPick(url); if (!multiple) onClose(); }} current={current} />
        ) : (
          <>
        {error && <p className="pb-4 text-sm text-ui-danger" role="alert">{error}</p>}
        {items === null && <div className="py-12 flex justify-center text-ui-muted"><Loader2 className="w-5 h-5 animate-spin" aria-label="Carregando" /></div>}
        {items?.length === 0 && !error && <p className="py-12 text-center text-sm text-ui-muted">{emptyText}</p>}
        {items?.length > 0 && (
          <ul className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {items.map((p) => {
              const url = galleryUrl(p.storage_path);
              const active = multiple ? (current || []).includes(url) : current === url;
              const asset = !p.show_on_site;
              const label = [p.caption, date(p.taken_at)].filter(Boolean).join(' · ') || (asset ? 'Asset do Studio' : 'Foto da galeria');
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => { onPick(url); if (!multiple) onClose(); }}
                    aria-pressed={multiple ? active : undefined}
                    className={`group relative block w-full aspect-square rounded-lg overflow-hidden ${
                      asset ? 'bg-[repeating-conic-gradient(oklch(0.3_0.01_255)_0_25%,oklch(0.24_0.01_255)_0_50%)] bg-[length:14px_14px]' : 'bg-ui-2'
                    } ${active ? 'shadow-[0_0_0_2px_var(--color-ui-accent)]' : 'hover:shadow-[0_0_0_2px_var(--color-ui-line-strong)]'}`}
                    title={label}
                    aria-label={multiple ? `${active ? 'Tirar' : 'Adicionar'}: ${label}` : `Usar: ${label}`}
                  >
                    {/* Asset aparece inteiro (badge ou logo com transparência); foto preenche o quadro */}
                    <img
                      src={url}
                      alt=""
                      loading="lazy"
                      className={`w-full h-full transition-transform duration-300 group-hover:scale-105 ${asset ? 'object-contain p-3' : 'object-cover'}`}
                    />
                    {asset && <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/65 text-white text-[10px] font-medium">Só Studio</span>}
                    {active && <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-ui-accent text-ui-accent-ink flex items-center justify-center"><Check className="w-3.5 h-3.5" /></span>}
                    {(p.caption || p.taken_at) && (
                      <span className="absolute inset-x-0 bottom-0 px-2 py-1.5 text-left text-[10px] leading-tight text-white bg-gradient-to-t from-black/75 to-transparent opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity truncate">{label}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {items && items.length < total && (
          <div className="flex justify-center mt-4">
            <button type="button" className="ui-btn" onClick={() => load(items.length)} disabled={busy}>
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} Carregar mais ({total - items.length})
            </button>
          </div>
        )}
          </>
        )}
      </div>
    </Dialog>
  );
}
