import { useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Loader2 } from 'lucide-react';
import { Dialog, useConfirm } from '../ui/Dialog';
import { useToast } from '../Toast';
import { relativeTime } from '../../utils/projectTitle';
import { MCP_URL, claudeCodeCommand, connectorUrl, createToken, listTokens, revokeToken, tokensAvailable } from '../../lib/mcpTokens';

function CopyField({ label, value, hint }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* o texto continua selecionável */ }
  };
  return (
    <div>
      <span className="ui-label">{label}</span>
      <div className="flex gap-2">
        <input readOnly className="ui-input font-mono !text-[12px]" value={value} onFocus={(e) => e.target.select()} />
        <button type="button" className="ui-btn shrink-0" onClick={copy} aria-label={`Copiar ${label}`}>{copied ? <Check className="w-4 h-4 text-ui-success" /> : <Copy className="w-4 h-4" />}</button>
      </div>
      {hint && <p className="ui-hint">{hint}</p>}
    </div>
  );
}

/**
 * Conectar ao Claude: gera o token pessoal do servidor MCP do Studio, mostra como conectar (claude.ai e Claude Code)
 * e lista os tokens para revogar. Com o Studio conectado, o Claude cria carrosséis direto aqui, em nome de quem gerou.
 */
export default function ClaudeConnect() {
  const confirm = useConfirm();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [tokens, setTokens] = useState(null);
  const [name, setName] = useState('');
  const [fresh, setFresh] = useState(null); // token recém-criado (só aparece agora)
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener('studio:claude-connect', onOpen);
    return () => window.removeEventListener('studio:claude-connect', onOpen);
  }, []);

  useEffect(() => {
    if (!open) { setFresh(null); setName(''); return; }
    setTokens(null);
    listTokens().then(setTokens).catch((e) => { setTokens([]); showToast(`Não foi possível carregar os tokens: ${e.message}`, 'error'); });
  }, [open, showToast]);

  async function generate(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const { row, token } = await createToken(name || 'Claude');
      setTokens((list) => [row, ...(list ?? [])]);
      setFresh(token);
      setName('');
    } catch (err) {
      showToast(`Não foi possível gerar: ${err.message}`, 'error');
    }
    setBusy(false);
  }

  async function revoke(t) {
    const ok = await confirm({ title: `Revogar "${t.name}"?`, description: 'O Claude que usa este token perde o acesso na hora. Para conectar de novo, gere outro.', confirmLabel: 'Revogar', danger: true });
    if (!ok) return;
    try {
      await revokeToken(t.id);
      setTokens((list) => list.map((x) => (x.id === t.id ? { ...x, revoked_at: new Date().toISOString() } : x)));
    } catch (err) {
      showToast(`Não foi possível revogar: ${err.message}`, 'error');
    }
  }

  const active = (tokens ?? []).filter((t) => !t.revoked_at);

  return (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      title="Conectar ao Claude"
      description="Com o Studio conectado, você pede no Claude (“cria um carrossel sobre Lambda, igual o da semana passada”) e ele monta o material aqui, como rascunho, e manda o link."
      labelledBy="claude-connect-title"
      width="max-w-xl"
      footer={<button type="button" className="ui-btn" onClick={() => setOpen(false)}>Fechar</button>}
    >
      <div className="px-5 pb-5 flex flex-col gap-5">
        {!MCP_URL && <p className="text-[13px] text-ui-danger">Defina VITE_SUPABASE_URL (ou VITE_MCP_URL) no .env para gerar a conexão.</p>}
        {!tokensAvailable() && (
          <p className="text-[13px] text-ui-muted">Para conectar, aplique no Supabase as migrations do repositório supabase-aws-sbg (20261110000000_studio.sql) e publique a função studio-mcp (docs/MCP.md).</p>
        )}

        {fresh ? (
          <section className="flex flex-col gap-4 p-4 rounded-xl border border-ui-accent bg-ui-accent-soft">
            <p className="text-[13px] font-semibold">Token gerado. Copie agora: ele não aparece de novo.</p>
            <CopyField label="claude.ai (Configurações > Conectores > Adicionar conector personalizado)" value={connectorUrl(fresh)} hint="Cole como URL do servidor. O token vai junto na URL: não compartilhe este endereço." />
            <CopyField label="Claude Code (terminal)" value={claudeCodeCommand(fresh)} />
          </section>
        ) : (
          tokensAvailable() && MCP_URL && (
            <form onSubmit={generate} className="flex gap-2 items-end">
              <label className="flex-1">
                <span className="ui-label">Nome da conexão</span>
                <input className="ui-input" value={name} maxLength={60} placeholder="Ex.: Claude do notebook" onChange={(e) => setName(e.target.value)} />
              </label>
              <button type="submit" className="ui-btn ui-btn-primary" disabled={busy}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />} Gerar conexão</button>
            </form>
          )
        )}

        <section>
          <span className="ui-label">Conexões ativas{tokens ? ` · ${active.length}` : ''}</span>
          {tokens === null && <p className="text-[12px] text-ui-faint">Carregando…</p>}
          {tokens && active.length === 0 && <p className="text-[12px] text-ui-faint">Nenhuma ainda.</p>}
          <ul className="flex flex-col gap-1.5">
            {active.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-ui-0/60 border border-ui-line">
                <KeyRound className="w-4 h-4 text-ui-muted shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-[13px] truncate">{t.name}</span>
                  <span className="block text-[11px] text-ui-faint">Criada {relativeTime(t.created_at)} · {t.last_used_at ? `usada ${relativeTime(t.last_used_at)}` : 'ainda não usada'}</span>
                </span>
                <button type="button" className="ui-btn ui-btn-danger ui-btn-sm" onClick={() => revoke(t)}>Revogar</button>
              </li>
            ))}
          </ul>
        </section>

        <p className="text-[11px] leading-relaxed text-ui-faint">
          O Claude cria carrosséis de Conteúdo e de Evento em seu nome, com as mesmas permissões que você tem no Studio, e pode ler os materiais que você vê (para seguir o mesmo estilo). Revogue a conexão quando não usar mais.
        </p>
      </div>
    </Dialog>
  );
}
