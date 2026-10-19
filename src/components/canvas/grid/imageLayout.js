// Encaixe das imagens na grade menor (quadradinho = meia célula). Tudo em quadradinhos inteiros:
// tamanho de cada imagem, espaço entre elas (1) e margem em volta (1). A altura final da faixa é
// sempre par (células inteiras), para o que vem depois continuar em cima da grade.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function layoutImages({ aspects, colsSub, baseSub, maxSub, scale = 1, align = 'center' }) {
  const avail = Math.max(2, colsSub - 2);
  const sizes = aspects.map((aspect) => {
    const a = aspect > 0 && Number.isFinite(aspect) ? aspect : 1;
    let h = clamp(Math.round(baseSub * scale), 2, maxSub);
    let w = Math.max(2, Math.round(h * a));
    if (w > avail) {
      w = avail;
      h = clamp(Math.round(w / a), 2, maxSub);
    }
    return { w, h };
  });

  // Linhas de imagens (quebra quando não cabe mais na largura)
  const rows = [];
  sizes.forEach((s, i) => {
    const row = rows[rows.length - 1];
    if (row && row.w + 1 + s.w <= avail) {
      row.items.push(i);
      row.w += 1 + s.w;
      row.h = Math.max(row.h, s.h);
    } else {
      rows.push({ items: [i], w: s.w, h: s.h });
    }
  });

  const contentSub = rows.reduce((sum, r) => sum + r.h, 0) + Math.max(0, rows.length - 1);
  let heightSub = contentSub + 2;
  if (heightSub % 2) heightSub += 1;

  const items = new Array(sizes.length);
  let y = Math.floor((heightSub - contentSub) / 2);
  rows.forEach((row) => {
    let x = align === 'flex-start'
      ? Math.min(1, colsSub - row.w)
      : align === 'flex-end'
        ? Math.max(0, colsSub - row.w - 1)
        : Math.floor((colsSub - row.w) / 2);
    row.items.forEach((i) => {
      const { w, h } = sizes[i];
      items[i] = { x, y: y + Math.floor((row.h - h) / 2), w, h };
      x += w + 1;
    });
    y += row.h + 1;
  });

  return { items, heightSub: sizes.length ? heightSub : 0 };
}
