import { MODES } from '../data/modes';

// Quem usa o quê (a regra de verdade para salvar na nuvem está no banco: RLS de studio_projects).
//   líder / core team -> todos os formatos
//   palestrante       -> só apresentações
//   membro / sem conta -> sem acesso
export const ROLE_LABELS = { leader: 'Líder', core: 'Core team', speaker: 'Palestrante', member: 'Membro' };

export function accessFor(role) {
  if (role === 'leader' || role === 'core') return { canUse: true, modes: Object.keys(MODES), full: true };
  if (role === 'speaker') return { canUse: true, modes: ['presentation'], full: false };
  return { canUse: false, modes: [], full: false };
}

/** Endereço do site do AWS Student Builder Groups (botão "Voltar ao site"). Vazio = botão escondido. */
export const PLATFORM_NAME = import.meta.env.VITE_PLATFORM_NAME || 'AWS Student Builder Groups';

export const SITE_URL = (import.meta.env.VITE_SITE_URL || '').replace(/\/$/, '');
