import { currentGroup } from './group';
import { SITE_URL } from './access';

// Textos padrão dos materiais (nome do grupo, hashtag, local, redes...) vêm do GRUPO em uso: o líder já cadastrou isso
// no painel do site, então nada de nome de grupo fixo no código. Cada função lê o grupo na hora de criar o slide.

const clean = (v) => String(v ?? '').trim();
/** Último trecho do caminho de uma URL (https://instagram.com/x/ -> x) */
const lastSegment = (url) => {
  try { return decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean).pop() || ''); } catch { return ''; }
};
/** Só letras e números, sem acento: "Meu Grupo SP" -> "MeuGrupoSP" */
const compact = (text) => clean(text).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '');
const stripProtocol = (url) => clean(url).replace(/^https?:\/\//, '').replace(/\/$/, '');

/** Endereço público do site do grupo (domínio próprio ou <site>/<grupo>); vazio se não houver como saber */
function siteOf(group) {
  // O servidor MCP já calcula o endereço (não tem VITE_SITE_URL): `siteUrl` no objeto do grupo vale mais que tudo
  if (group.siteUrl !== undefined) return clean(group.siteUrl).replace(/\/$/, '');
  if (group.domain) return `https://${group.domain}`;
  return SITE_URL && group.slug ? `${SITE_URL}/${group.slug}` : '';
}

/** Tokens do grupo em uso. Campos que o grupo não tem ficam vazios (o slide simplesmente não mostra). */
export function groupBrand(group = currentGroup()) {
  const g = group || {};
  const socials = g.socials || {};
  const name = clean(g.name) || 'AWS Student Builder Group';
  const short = clean(g.short_name) || name;
  const site = siteOf(g);
  const insta = lastSegment(socials.instagram);
  const linkedin = (() => {
    try {
      const parts = new URL(socials.linkedin).pathname.split('/').filter(Boolean);
      return parts.length ? `/${parts.slice(0, 2).join('/')}` : '';
    } catch { return ''; }
  })();
  const youtube = lastSegment(socials.youtube);
  return {
    name,
    short,
    /** #AWSSBGMeuGrupo: hashtag do grupo */
    tag: `#AWSSBG${compact(short)}`,
    /** "Faculdade · Cidade" */
    place: [clean(g.institution), clean(g.city)].filter(Boolean).join(' · '),
    instagram: insta ? `@${insta.replace(/^@/, '')}` : '',
    linkedin,
    youtube: youtube ? (youtube.startsWith('@') ? youtube : `@${youtube}`) : '',
    meetup: lastSegment(socials.meetup),
    site: stripProtocol(site),
    siteUrl: site,
    /** Página de links do grupo (alvo dos QR codes) */
    linksUrl: site ? `${site}/links` : '',
    /** Mesma página, sem o https:// (para escrever no card) */
    links: site ? stripProtocol(`${site}/links`) : '',
    mascotName: clean(g.mascot?.name),
    mascotImage: clean(g.mascot?.image),
  };
}

/** Imagem do mascote do grupo ('' se ele não tem): os slides só mostram o mascote quando existe */
export const mascotUrl = () => groupBrand().mascotImage;
