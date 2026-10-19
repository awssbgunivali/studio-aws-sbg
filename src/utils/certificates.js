// Certificados: texto com campos, leitura de CSV de participantes e helpers de e-mail.

/** Troca {nome}, {evento}, {data}, {local} e {horas} pelos valores do certificado */
/** Logo do certificado, numa linha própria acima do tipo (ver certificateBody.jsx) */
export const CERTIFICATE_BADGES = {
  none: { label: 'Sem logo', aws: false, mascot: false },
  aws: { label: 'Logo da AWS', aws: true, mascot: false },
  mascot: { label: 'Mascote (Aurora)', aws: false, mascot: true },
  both: { label: 'Mascote e logo da AWS', aws: true, mascot: true },
};

/** Onde a logo do certificado fica (lugares prontos do layout, ver certificateBody.jsx) */
export const CERTIFICATE_BADGE_POSITIONS = {
  footer: 'No rodapé, entre a assinatura e as informações',
  top: 'Na linha do tipo (acima do nome)',
};

export function fillCertificateText(template, slide, name) {
  const values = {
    nome: name,
    evento: slide.title?.trim() || '',
    data: slide.date?.trim() || '',
    local: slide.location?.trim() || '',
    horas: slide.hours?.trim() || '',
  };
  const src = (template || '').trim();
  const has = (k) => Boolean(values[k.toLowerCase()]);
  // Trecho (entre vírgulas) com um campo vazio sai inteiro: "realizado em {data}" sem data some
  // em vez de deixar "realizado em ," no certificado
  const kept = src
    .split(',')
    .filter((clause) => [...clause.matchAll(/\{(nome|evento|data|local|horas)\}/gi)].every((m) => has(m[1])));
  let out = kept
    .join(',')
    .replace(/\{(nome|evento|data|local|horas)\}/gi, (_, k) => values[k.toLowerCase()])
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (/[.!]$/.test(src) && !/[.!]$/.test(out)) out += src.slice(-1);
  return out;
}

export const fullName = (r) => `${r.firstName || ''} ${r.lastName || ''}`.replace(/\s+/g, ' ').trim();

const EMAIL = /^[^\s@<>()"',;]+@[^\s@<>()"',;]+\.[^\s@<>()"',;]{2,}$/;
export const isEmail = (v) => EMAIL.test((v || '').trim());

const norm = (s) => (s || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z]/g, '');

// Cabeçalhos aceitos (sem acento/maiúsculas/símbolos): o CSV pode vir do Forms, do Meetup, do Sympla...
const FIRST = ['nome', 'primeironome', 'firstname', 'first', 'name', 'nomedoparticipante'];
const LAST = ['sobrenome', 'ultimonome', 'lastname', 'last', 'surname'];
const FULL = ['nomecompleto', 'fullname', 'nomeparticipante', 'participante', 'nomecompletodoparticipante'];
const MAIL = ['email', 'emailaddress', 'enderecodeemail', 'correo', 'mail'];

/** Divide uma linha de CSV respeitando aspas ("Silva, João") */
function splitLine(line, sep) {
  const out = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out.map((v) => v.trim());
}

/**
 * Lê o CSV de participantes. Colunas: nome + sobrenome + e-mail, OU nome completo + e-mail
 * (aí o nome é dividido no primeiro espaço). Separador , ou ; (Excel em português usa ;).
 * Devolve { rows, errors } — linhas sem nome ou com e-mail inválido vão para `errors`.
 */
export function parseRecipientsCsv(text) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return { rows: [], errors: ['O arquivo precisa de um cabeçalho e pelo menos uma linha.'] };
  const sep = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ';' : ',';
  const header = splitLine(lines[0], sep).map(norm);
  const find = (names) => header.findIndex((h) => names.includes(h));
  let iFirst = find(FIRST);
  const iLast = find(LAST);
  const iFull = find(FULL);
  const iMail = find(MAIL);
  // Só uma coluna "nome" e nenhuma de sobrenome: tratamos como nome completo
  const useFull = iFull >= 0 || iLast < 0;
  const iName = iFull >= 0 ? iFull : iFirst;
  if (iName < 0 || iMail < 0) {
    return { rows: [], errors: ['Não encontrei as colunas. Use: nome, sobrenome, email (ou nome completo, email).'] };
  }
  if (useFull) iFirst = -1;

  const rows = [];
  const errors = [];
  const seen = new Set();
  lines.slice(1).forEach((line, idx) => {
    const cols = splitLine(line, sep);
    const email = (cols[iMail] || '').trim().toLowerCase();
    let firstName;
    let lastName;
    if (useFull) {
      const parts = (cols[iName] || '').trim().split(/\s+/);
      firstName = parts.shift() || '';
      lastName = parts.join(' ');
    } else {
      firstName = (cols[iFirst] || '').trim();
      lastName = (cols[iLast] || '').trim();
    }
    const n = idx + 2;
    if (!firstName) return errors.push(`Linha ${n}: sem nome.`);
    if (!isEmail(email)) return errors.push(`Linha ${n}: e-mail inválido (${email || 'vazio'}).`);
    if (seen.has(email)) return errors.push(`Linha ${n}: e-mail repetido (${email}).`);
    seen.add(email);
    rows.push({ firstName, lastName, email, status: 'pending' });
  });
  return { rows, errors };
}

/** Nome de arquivo seguro: Certificado_Maria_da_Silva.pdf */
export const certificateFileName = (name) =>
  `Certificado_${name.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'participante'}.pdf`;
