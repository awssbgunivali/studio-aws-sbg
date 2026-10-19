import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import Icon from './Icon';
import { MODES } from '../../data/modes';
import { SLIDE_TYPES } from '../../data/slideTypes';
import { TEMPLATES } from '../../data/templates';

// O Icon usa um mapa explícito (para não importar o lucide inteiro): todo ícone citado nos
// dados precisa estar no mapa, senão aparece o ícone genérico sem ninguém perceber.
describe('Icon', () => {
  const fallback = renderToStaticMarkup(<Icon name="__nao-existe__" />);
  const names = [
    ...Object.values(MODES).map((m) => m.icon),
    ...Object.values(SLIDE_TYPES).map((t) => t.icon),
    ...TEMPLATES.map((t) => t.icon),
  ];

  it.each([...new Set(names)])('tem o ícone "%s" no mapa', (name) => {
    const markup = renderToStaticMarkup(<Icon name={name} />);
    if (name !== 'layout-template') expect(markup).not.toBe(fallback);
  });
});
