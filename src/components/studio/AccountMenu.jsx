import { ArrowUpRight, Check, LayoutDashboard, LogOut, Sparkles, User } from 'lucide-react';
import { useAuth } from '../../state/AuthContext';
import { ROLE_LABELS, SITE_URL } from '../../lib/access';
import { openClaudeConnect } from '../../lib/mcpTokens';

// Lista do menu da conta, igual à do site (Header.tsx): itens de 1 célula de altura, rótulo mono de 14 px, ícone roxo,
// linha entre os itens e "Sair" em vermelho. Usada na tela inicial e no editor.
export default function AccountMenu({ onDone }) {
  const { signOut, access, group, groups, selectGroup } = useAuth();
  const done = () => onDone?.();
  return (
    <div role="menu" className="acct-menu">
      {/* Grupo em uso: quem tem cargo em mais de um escolhe aqui (a página recarrega no grupo escolhido) */}
      {groups.length > 1 && groups.map((g) => (
        <button key={g.id} type="button" role="menuitemradio" aria-checked={g.id === group?.id} className="acct-item" onClick={() => { done(); if (g.id !== group?.id) selectGroup(g.id); }}>
          <Check size={16} className={g.id === group?.id ? 'text-ui-accent' : 'opacity-0'} />
          <span className="truncate">{g.short_name || g.name}</span>
          <span className="ml-auto text-[11px] opacity-60">{ROLE_LABELS[g.role] || ''}</span>
        </button>
      ))}
      {SITE_URL && (
        <>
          <a role="menuitem" href={`${SITE_URL}/perfil`} className="acct-item" onClick={done}><User size={16} className="text-ui-accent" /> Perfil</a>
          <a role="menuitem" href={group ? `${SITE_URL}/${group.slug}/dashboard` : `${SITE_URL}/perfil`} className="acct-item" onClick={done}><LayoutDashboard size={16} className="text-ui-accent" /> Dashboard</a>
          <a role="menuitem" href={group ? `${SITE_URL}/${group.slug}` : SITE_URL} className="acct-item" onClick={done}>
            <ArrowUpRight size={16} className="text-ui-accent" /> Ir para o site
          </a>
        </>
      )}
      {/* Conectar ao Claude (MCP): por enquanto ele cria carrosséis, que são de líder e core */}
      {access.full && <button type="button" role="menuitem" className="acct-item" onClick={() => { done(); openClaudeConnect(); }}><Sparkles size={16} className="text-ui-accent" /> Conectar ao Claude</button>}
      <button type="button" role="menuitem" className="acct-item acct-danger" onClick={() => { done(); signOut(); }}><LogOut size={16} /> Sair</button>
    </div>
  );
}
