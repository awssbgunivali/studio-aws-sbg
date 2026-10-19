import { describe, expect, it } from 'vitest';
import { insertMention, isValidHandle, loadMentions, normalizeHandle, removeMention, saveMention, toLinkedinText } from './mentions';

const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

describe('normalizeHandle', () => {
  it('tira @, ponto final e caixa', () => {
    expect(normalizeHandle('@AWS.Brasil.')).toBe('aws.brasil');
    expect(isValidHandle('aws.brasil')).toBe(true);
    expect(isValidHandle('aws brasil')).toBe(false);
  });
});

describe('saveMention', () => {
  it('adiciona, atualiza pelo @ e remove', () => {
    const s = store();
    let r = saveMention([], { name: 'AWS Brasil', instagram: '@awsbrasil' }, 'a', s);
    expect(r.status).toBe('added');
    r = saveMention(r.list, { name: 'AWS BR', instagram: 'AwsBrasil', linkedinOrgId: '123456' }, 'b', s);
    expect(r.status).toBe('updated');
    expect(r.list).toHaveLength(1);
    expect(r.list[0]).toMatchObject({ id: 'a', name: 'AWS BR', linkedinOrgId: '123456', linkedinName: 'AWS BR' });
    expect(loadMentions(s)).toHaveLength(1);
    expect(removeMention(r.list, 'a', s)).toEqual([]);
  });
  it('recusa @ e ID inválidos', () => {
    expect(saveMention([], { instagram: 'a b' }, 'x', store()).status).toBe('invalid-handle');
    expect(saveMention([], { instagram: 'ok', linkedinOrgId: 'abc' }, 'x', store()).status).toBe('invalid-org');
  });
});

describe('insertMention', () => {
  it('coloca no cursor com espaços certos', () => {
    expect(insertMention('Oi', 'aws')).toEqual({ text: 'Oi @aws ', caret: 8 });
    expect(insertMention('Oi  fim', 'aws', 3)).toEqual({ text: 'Oi @aws fim', caret: 7 });
    expect(insertMention('', '@aws')).toEqual({ text: '@aws ', caret: 5 });
  });
});

describe('toLinkedinText', () => {
  const list = [{ id: '1', name: 'AWS Brasil', instagram: 'awsbrasil', linkedinOrgId: '2382910', linkedinName: 'AWS Brasil' }, { id: '2', name: 'Ana', instagram: 'ana' }];
  it('troca só quem tem ID de página e escapa o resto', () => {
    expect(toLinkedinText('Valeu @awsbrasil e @ana! (ao vivo) #AWS', list))
      .toBe('Valeu @[AWS Brasil](urn:li:organization:2382910) e \\@ana! \\(ao vivo\\) #AWS');
  });
  it('ignora ponto final colado e caixa', () => {
    expect(toLinkedinText('Com @AWSBrasil.', list)).toBe('Com @[AWS Brasil](urn:li:organization:2382910).');
  });
  it('devolve null sem nenhuma conversão', () => {
    expect(toLinkedinText('Sem marcação @ana', list)).toBeNull();
    expect(toLinkedinText('x', [])).toBeNull();
  });
});
