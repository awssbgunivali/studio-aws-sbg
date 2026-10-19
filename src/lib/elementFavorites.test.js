import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_FAVORITES, addFavorite, loadFavorites, removeFavorite } from './elementFavorites';

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
let store;
beforeEach(() => { store = memory(); });

describe('favoritos de elementos', () => {
  it('guarda sem a posição e relê', () => {
    const { list, status } = addFavorite([], { kind: 'icon', icon: 'bolt', color: 'mint', x: 3, y: 4, w: 2, h: 2, id: 'zzz' }, 'f1', store);
    expect(status).toBe('added');
    expect(list[0]).toEqual({ id: 'f1', kind: 'icon', icon: 'bolt', color: 'mint', w: 2, h: 2 });
    expect(loadFavorites(store)).toEqual(list);
  });

  it('não repete o mesmo', () => {
    const first = addFavorite([], { kind: 'icon', icon: 'bolt', w: 2, h: 2 }, 'f1', store).list;
    expect(addFavorite(first, { kind: 'icon', icon: 'bolt', w: 2, h: 2, x: 9 }, 'f2', store).status).toBe('exists');
  });

  it('recusa imagem sem arquivo e imagem enviada grande demais', () => {
    expect(addFavorite([], { kind: 'image', src: '', w: 4, h: 4 }, 'f', store).status).toBe('empty');
    expect(addFavorite([], { kind: 'image', src: `data:image/png;base64,${'a'.repeat(500_000)}`, w: 4, h: 4 }, 'f', store).status).toBe('too-big');
  });

  it('respeita o limite e remove', () => {
    let list = [];
    for (let i = 0; i < MAX_FAVORITES; i++) list = addFavorite(list, { kind: 'image', src: `https://x/${i}.png`, w: 4, h: 4 }, `f${i}`, store).list;
    expect(addFavorite(list, { kind: 'image', src: 'https://x/novo.png', w: 4, h: 4 }, 'n', store).status).toBe('full');
    expect(removeFavorite(list, 'f0', store)).toHaveLength(MAX_FAVORITES - 1);
  });

  it('lixo no armazenamento vira lista vazia', () => {
    store.setItem('studio-element-favorites-v1', '{oops');
    expect(loadFavorites(store)).toEqual([]);
  });
});
