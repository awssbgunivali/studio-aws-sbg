import { describe, it, expect } from 'vitest';
import { certificateFileName, fillCertificateText, isEmail, parseRecipientsCsv } from './certificates';

describe('fillCertificateText', () => {
  const slide = { title: 'Meetup #04', date: '12/11/2026', location: 'Univali', hours: '2 horas' };
  it('troca os campos pelos valores', () => {
    expect(fillCertificateText('{nome} participou do {evento}, em {data}, em {local}, com {horas}.', slide, 'Ana'))
      .toBe('Ana participou do Meetup #04, em 12/11/2026, em Univali, com 2 horas.');
  });
  it('campo vazio não deixa vírgula sobrando', () => {
    expect(fillCertificateText('participou do {evento}, realizado em {data}, em {local}.', { title: 'X', location: 'Y' }, 'Ana'))
      .toBe('participou do X, em Y.');
  });
});

describe('parseRecipientsCsv', () => {
  it('lê nome, sobrenome e e-mail com ; (Excel em português) e ignora maiúsculas/acentos no cabeçalho', () => {
    const { rows, errors } = parseRecipientsCsv('﻿Nome;Sobrenome;E-mail\nMaria;da Silva;Maria@X.com\nJoão;Pereira;joao@x.com\n');
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      { firstName: 'Maria', lastName: 'da Silva', email: 'maria@x.com', status: 'pending' },
      { firstName: 'João', lastName: 'Pereira', email: 'joao@x.com', status: 'pending' },
    ]);
  });
  it('aceita nome completo (formato do gerador antigo) e aspas', () => {
    const { rows } = parseRecipientsCsv('NOME_PARTICIPANTE,Email\n"Ana Paula Souza",ana@x.com');
    expect(rows[0]).toMatchObject({ firstName: 'Ana', lastName: 'Paula Souza', email: 'ana@x.com' });
  });
  it('aponta linhas com problema sem descartar as boas', () => {
    const { rows, errors } = parseRecipientsCsv('nome,sobrenome,email\nA,B,a@x.com\n,C,c@x.com\nD,E,nao-e-email\nF,G,a@x.com');
    expect(rows).toHaveLength(1);
    expect(errors).toHaveLength(3);
  });
  it('explica quando faltam colunas', () => {
    expect(parseRecipientsCsv('foo,bar\n1,2').errors[0]).toMatch(/colunas/);
  });
});

describe('helpers', () => {
  it('valida e-mail e gera nome de arquivo seguro', () => {
    expect(isEmail('a@b.co')).toBe(true);
    expect(isEmail('a@b')).toBe(false);
    expect(certificateFileName('João da Silva')).toBe('Certificado_Joao_da_Silva.pdf');
  });
});
