// Tamanho do card de cada formato (px). Fica à parte de modes.js para o resto dos dados poder calcular a grade
// sem importar o registro de formatos (que importa os tipos de slide: ciclo).
// 1080x1350 = 4:5, o post retrato do Instagram. Banners em A4 (150dpi) e 16:9; certificado A4 deitado com células inteiras.
export const CANVAS_SIZES = {
  event: { width: 1080, height: 1350 },
  content: { width: 1080, height: 1350 },
  club: { width: 1240, height: 1754 },
  waiting: { width: 1920, height: 1080 },
  presentation: { width: 1920, height: 1080 },
  certificate: { width: 1760, height: 1245 },
  // Banner horizontal do Student Community Day (1200x685, o tamanho usado no Meetup)
  meetup: { width: 1200, height: 685 },
};
