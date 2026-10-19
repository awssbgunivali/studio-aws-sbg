import { Check, ChevronDown, CircleDashed, Hourglass } from 'lucide-react';
import { useAppState } from '../../state/AppStateContext';
import { useAuth } from '../../state/AuthContext';
import { APPROVAL } from '../../lib/cloudProjects';
import Menu from '../ui/Menu';

const LOOK = {
  draft: { icon: CircleDashed, cls: 'text-ui-muted' },
  review: { icon: Hourglass, cls: 'text-[#ff9900]' },
  approved: { icon: Check, cls: 'text-ui-success' },
};

// Aprovação do arquivo aberto: o core envia para revisão e o líder aprova (ou pede ajustes). O banco garante que só o
// líder aprova e que mexer num arquivo aprovado o devolve a rascunho. Só aparece para arquivos da equipe já salvos na nuvem.
export default function ApprovalChip() {
  const { approval, approvalAvailable, changeApproval, cloudId, mode } = useAppState();
  const { profile } = useAuth();
  const team = ['core', 'leader'].includes(profile?.role) && mode !== 'presentation';
  if (!team || !approvalAvailable || !cloudId) return null;
  const leader = profile.role === 'leader';
  const { icon: I, cls } = LOOK[approval] || LOOK.draft;

  const actions = [];
  if (approval === 'draft') actions.push(['review', 'Enviar para aprovação']);
  if (approval === 'review') {
    if (leader) actions.push(['approved', 'Aprovar'], ['draft', 'Pedir ajustes (volta a rascunho)']);
    else actions.push(['draft', 'Voltar para rascunho']);
  }
  if (approval === 'approved' && leader) actions.push(['draft', 'Reabrir (volta a rascunho)']);

  return (
    <Menu
      align="right"
      menuClassName="w-64"
      renderTrigger={({ toggle, props }) => (
        <button type="button" onClick={toggle} {...props} className={`ui-btn ui-btn-ghost !px-2.5 ${cls}`} title="Aprovação do arquivo (o líder aprova)">
          <I className="w-4 h-4" /> <span className="hidden xl:inline">{APPROVAL[approval]}</span> <ChevronDown className="w-3.5 h-3.5 text-ui-faint" />
        </button>
      )}
    >
      <div className="ui-menu-heading">Aprovação · {APPROVAL[approval]}</div>
      {actions.length === 0 && (
        <p className="px-2.5 pb-2 text-[11px] leading-snug text-ui-faint">
          {approval === 'approved' ? 'Aprovado pelo líder. Se alguém editar o conteúdo, volta a rascunho.' : 'Aguardando o líder revisar.'}
        </p>
      )}
      {actions.map(([status, text]) => (
        <button key={status} type="button" role="menuitem" data-close-menu className="ui-menu-item" onClick={() => changeApproval(status)}>
          {text}
        </button>
      ))}
    </Menu>
  );
}
