// Onde há logo, hashtags, ícone ou imagem a grade some (fica o fundo liso), como sob as imagens da
// faixa de imagens. Recebe retângulos em células (podem se sobrepor) e devolve um clip-path com
// buracos para as camadas de linhas da grade.

/** Junta os retângulos numa lista sem sobreposição: uma faixa por linha, com as células vizinhas coladas */
export function mergeCells(rects, { cols, R }) {
  const out = [];
  for (let y = 0; y < R; y++) {
    const on = Array.from({ length: cols }, (_, x) => rects.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h));
    for (let x = 0; x < cols; x++) {
      if (!on[x]) continue;
      let w = 1;
      while (x + w < cols && on[x + w]) w++;
      out.push({ x, y, w, h: 1 });
      x += w;
    }
  }
  // Cola faixas iguais de linhas seguidas (menos pedaços no caminho)
  const merged = [];
  out.forEach((r) => {
    const above = merged.find((m) => m.x === r.x && m.w === r.w && m.y + m.h === r.y);
    if (above) above.h += 1;
    else merged.push({ ...r });
  });
  return merged;
}

/** Quais células estão cobertas (true), em colunas × linhas */
function coverage(rects, { cols, R }) {
  return Array.from({ length: R }, (_, y) => Array.from({ length: cols }, (_, x) => rects.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)));
}

/** Faixas de células seguidas com o mesmo valor, juntando linhas iguais em retângulos */
function runs(grid, want) {
  const out = [];
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== want) continue;
      let w = 1;
      while (x + w < row.length && row[x + w] === want) w++;
      const above = out.find((m) => m.x === x && m.w === w && m.y + m.h === y);
      if (above) above.h += 1;
      else out.push({ x, y, w, h: 1 });
      x += w;
    }
  });
  return out;
}

/**
 * A grade do fundo SEM os retângulos, em pedaços: o que sobra (a grade) como retângulos de células inteiras e,
 * para as linhas do contorno, faixas finas na borda esquerda e de cima de cada área limpa (a grade desenha cada
 * linha na borda esquerda/superior da célula, então sem elas só o lado de baixo/direita ficava com linha).
 * Sem máscara: o mesmo desenho sai igual na tela e na exportação (a máscara CSS se perdia ao exportar a imagem).
 * Devolve `null` quando não há o que esconder.
 */
export function gridPieces(rects, { cols, R }) {
  const hidden = coverage(rects, { cols, R });
  if (!hidden.some((row) => row.some(Boolean))) return null;
  const edges = { top: hidden.map((row, y) => row.map((v, x) => v && !(y > 0 && hidden[y - 1][x]))), left: hidden.map((row) => row.map((v, x) => v && !(x > 0 && row[x - 1]))) };
  // Faixas do contorno: células seguidas na horizontal (de cima) ou na vertical (da esquerda)
  const top = runs(edges.top, true).map((r) => ({ x: r.x, y: r.y, w: r.w, h: 1 }));
  const leftRows = edges.left.map((row) => row.slice());
  const left = [];
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < R; y++) {
      if (!leftRows[y][x]) continue;
      let h = 1;
      while (y + h < R && leftRows[y + h][x]) h++;
      left.push({ x, y, w: 1, h });
      y += h;
    }
  }
  return { grid: runs(hidden, false), top, left };
}
