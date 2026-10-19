import { useId } from 'react';
import { Type } from 'lucide-react';
import { useAppState } from '../../state/AppStateContext';
import { GOOGLE_FONTS, applyCustomFontFace, loadGoogleFont } from '../../data/theme';
import { readFileAsDataURL } from '../../utils/image';
import SectionTitle from '../ui/SectionTitle';
import { useToast } from '../Toast';

// Fonte do texto do projeto inteiro (títulos, rótulos e botões usam sempre a mono do kit). Fica no painel da
// esquerda, junto do conteúdo.
export default function TypographySection() {
  const { globalSettings: g, updateGlobalSettings } = useAppState();
  const { showToast } = useToast();
  const fontId = useId();

  async function handleCustomFontUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      showToast('Fonte muito grande (máx. 1,5 MB). Prefira .woff2.', 'error');
      return;
    }
    const base64Font = await readFileAsDataURL(file);
    applyCustomFontFace(base64Font);
    updateGlobalSettings({ fontFamily: 'custom', customFontBase64: base64Font });
    showToast('Fonte aplicada.');
  }

  return (
      <section className="ui-section flex flex-col gap-3">
        <SectionTitle icon={Type}>Tipografia</SectionTitle>
        <div>
          <label htmlFor={fontId} className="ui-label">Fonte do texto</label>
          <select
            id={fontId}
            value={g.fontFamily}
            onChange={(e) => {
              updateGlobalSettings({ fontFamily: e.target.value });
              if (e.target.value !== 'custom') loadGoogleFont(e.target.value);
            }}
            className="ui-input"
          >
            {GOOGLE_FONTS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
          <p className="ui-hint">Títulos, rótulos e botões usam sempre a fonte mono do kit.</p>
        </div>
        {g.fontFamily === 'custom' && (
          <div>
            <span className="ui-label">Arquivo da fonte</span>
            <input
              type="file"
              accept=".ttf,.otf,.woff,.woff2"
              onChange={handleCustomFontUpload}
              className="w-full text-xs text-ui-muted file:mr-3 file:h-8 file:px-3 file:rounded-md file:border-0 file:bg-ui-3 file:text-ui-text file:font-semibold hover:file:bg-ui-line-strong cursor-pointer"
            />
            <p className="ui-hint">{g.customFontBase64 ? 'Fonte carregada e salva neste navegador.' : 'Envie um .woff2, .ttf ou .otf (fica salva só neste navegador).'}</p>
          </div>
        )}
      </section>
  );
}
