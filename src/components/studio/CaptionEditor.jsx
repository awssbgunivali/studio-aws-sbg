import { useId, useRef, useState } from 'react';
import { Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { HASHTAG_LIMIT, buildCaption, countHashtags } from '../../utils/caption';
import { insertMention } from '../../lib/mentions';
import { aiCaptionAvailable, generateAiCaption } from '../../lib/aiCaption';
import { useConfirm } from '../ui/Dialog';
import { useToast } from '../Toast';
import MentionBar from './MentionBar';

// Legenda do post: texto editável com contadores e dois atalhos para escrever — "Gerar com IA"
// (Gemini, via n8n) e "Gerar dos slides" (montagem local, sem IA). Compartilhado entre a
// pré-visualização do feed e o diálogo de publicar.
export default function CaptionEditor({ value, onChange, limit, mode, slides, handle, minHeight = '16rem', hashtagLimit = HASHTAG_LIMIT }) {
  const id = useId();
  const confirm = useConfirm();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const area = useRef(null);
  const chars = [...(value || '')].length;
  const tags = countHashtags(value);

  // Não apaga uma legenda escrita sem perguntar
  const replace = async (make) => {
    if (value?.trim() && !(await confirm({ title: 'Substituir a legenda atual?', description: 'O texto que você escreveu será trocado pelo novo.', confirmLabel: 'Substituir' }))) return;
    await make();
  };

  const withAi = () => replace(async () => {
    setBusy(true);
    try {
      onChange(await generateAiCaption({ mode, slides, handle }));
    } catch (err) {
      showToast(`Não foi possível gerar a legenda: ${err.message}.`, 'error');
    } finally {
      setBusy(false);
    }
  });

  // Coloca o @ no ponto do cursor e devolve o foco ao texto, com o cursor logo depois
  const mention = (handle) => {
    const el = area.current;
    const text = value || '';
    const { text: next, caret } = insertMention(text, handle, el?.selectionStart ?? text.length, el?.selectionEnd ?? text.length);
    onChange(next);
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(caret, caret); });
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex items-center justify-between gap-1">
        <label htmlFor={id} className="ui-label">Legenda</label>
        <div className="flex items-center -mt-1.5">
          <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm !px-2" onClick={withAi} disabled={busy || !aiCaptionAvailable} title={aiCaptionAvailable ? 'A IA escreve a legenda a partir do texto dos slides' : 'Defina VITE_N8N_WEBHOOK_URL no .env para ativar'}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />} Gerar com IA
          </button>
          <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm !px-2" onClick={() => replace(() => onChange(buildCaption(slides, mode)))} disabled={busy} title="Montar a legenda com o texto dos slides, sem IA">
            <RefreshCw className="w-3.5 h-3.5" /> Dos slides
          </button>
        </div>
      </div>
      <textarea ref={area} id={id} className="ui-input flex-1" style={{ minHeight }} value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder="Escreva a legenda ou use “Gerar com IA”." disabled={busy} />
      <MentionBar onInsert={mention} />
      <div className="mt-2 flex items-center gap-4 text-[11px] tabular-nums">
        <span className={chars > limit ? 'text-ui-danger' : 'text-ui-faint'}>{chars} / {limit} caracteres</span>
        <span className={tags > hashtagLimit ? 'text-ui-danger' : 'text-ui-faint'}>{tags} / {hashtagLimit} hashtags</span>
      </div>
    </div>
  );
}
