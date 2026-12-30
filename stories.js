// Desenha a imagem para os stories (1080 x 1920) ou a miniatura (1080 x 504).
import { REACOES } from './reacoes.js';
import { porcento, textoNota, clara } from './logica.js';

export const ESTRELA = 'M12 1.5l3.2 6.7 7.3 1-5.3 5.1 1.3 7.3L12 18l-6.5 3.6 1.3-7.3L1.5 9.2l7.3-1z';
export const MODELOS = [['simples', 'Simples'], ['adesivos', 'Adesivos'], ['recibo', 'Recibo'], ['montanha', 'Montanha-russa']];
export const PADRAO = { tipo: 'story', modelo: 'simples', fundo: 'capa', corFundo: '#1558C0', desfoque: 60, corTitulo: '#FFFFFF', corBorda: '#8FBDEB',
  capa: true, titulo: true, progresso: true, reacoes: true, estrelas: true, redonda: false, borda: false };
const TINTA = '#0B1B33', AZUL = '#1558C0';

export function carregar(url) {
  return new Promise(ok => { if (!url) return ok(null); const i = new Image(); if (!url.startsWith('data:')) i.crossOrigin = 'anonymous'; const t = setTimeout(() => ok(null), 12000); i.onload = () => { clearTimeout(t); ok(i); }; i.onerror = () => { clearTimeout(t); ok(null); }; i.src = url; });
}
const icones = {};
const icone = n => icones[n] ||= carregar('data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 48 48">${REACOES[n]}</svg>`));

// Quanto cada reação "sobe" ou "desce" na montanha-russa
const HUMOR = { Amei: 5, Apaixonei: 5, Perfeito: 5, Surtei: 4, Orgulho: 4, Empolguei: 4, Gargalhei: 4, 'Que fofo': 4, 'Pegou fogo': 3, 'Eu sabia': 2, 'Plot twist': 2, 'Sem dormir': 2, Choque: 1, Suspeitei: 0, 'Tensão': 0, Saudade: -1, Confusa: -1, Medo: -2, Chorei: -3, 'Tédio': -3, 'Deu sono': -3, Aff: -3, Partiu: -4, 'Traição': -4, Morri: -4, 'Que raiva': -4, 'Que nojo': -5, Arremessei: -5 };
export function pontosMontanha(l) {
  return l.registros.filter(r => r.reacoes.length).slice().reverse().sort((a, b) => a.pagina - b.pagina).slice(-9)
    .map(r => ({ pagina: r.pagina, rx: r.reacoes[0], y: r.reacoes.reduce((s, n) => s + (HUMOR[n] ?? 0), 0) / r.reacoes.length }));
}

export async function desenharImagem(cv, l, o, rx, capa, fontes) {
  const mini = o.tipo === 'mini', W = 1080, H = mini ? 504 : 1920;
  const lista = o.reacoes ? rx.slice(0, 9) : [], pts = pontosMontanha(l);
  const ic = Object.fromEntries(await Promise.all([...new Set([...lista, ...pts.map(p => p.rx)])].map(async n => [n, await icone(n)])));
  await Promise.all([`600 60px ${fontes.titulo}`, `700 40px ${fontes.texto}`].map(f => document.fonts.load(f, 'Aãç9').catch(() => 0)));
  const x = cv.getContext('2d', { willReadFrequently: true }); cv.width = W; cv.height = H;
  x.imageSmoothingQuality = 'high';
  const corLivro = l.cor || '#0F2F5C', cor = o.corTitulo;
  const T = (px, p = 600) => `${p} ${px}px ${fontes.titulo}`, C = (px, p = 700) => `${p} ${px}px ${fontes.texto}`;
  const caixa = (a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
  const sombra = (b = 50, y = 20) => { x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = b; x.shadowOffsetY = y; };
  const semSombra = () => { x.shadowColor = 'transparent'; };

  function linhas(txt, fonte, larg, max) {
    x.font = fonte; const saida = []; let atual = '';
    for (const p of String(txt).split(/\s+/)) {
      const t = atual ? atual + ' ' + p : p;
      if (x.measureText(t).width <= larg || !atual) atual = t; else { saida.push(atual); atual = p; }
    }
    if (atual) saida.push(atual);
    const r = saida.slice(0, max); if (saida.length > max) r[max - 1] += '…';
    return r.map(s => { while (x.measureText(s).width > larg && s.length > 2) s = s.replace(/.…?$/u, '') + '…'; return s; });
  }
  // escreve e devolve a altura usada
  function texto(txt, fonte, px, cx, y, larg, max, alinhar, c) {
    const ls = linhas(txt, fonte, larg, max); x.font = fonte; x.fillStyle = c; x.textAlign = alinhar; x.textBaseline = 'middle';
    ls.forEach((s, i) => x.fillText(s, cx, y + px * 1.18 * (i + .5))); return ls.length * px * 1.18;
  }
  const altura = (txt, fonte, px, larg, max) => linhas(txt, fonte, larg, max).length * px * 1.18;
  function livro(cx, cy, w, giro = 0) {
    const h = w * 1.5; x.save(); x.translate(cx, cy); x.rotate(giro); sombra(); x.fillStyle = corLivro; caixa(-w / 2, -h / 2, w, h, w * .035); x.fill(); semSombra(); x.clip();
    if (capa) { const k = Math.max(w / capa.width, h / capa.height); x.drawImage(capa, -capa.width * k / 2, -capa.height * k / 2, capa.width * k, capa.height * k); }
    else texto(l.titulo, T(w * .13), w * .13, 0, -h * .4, w * .84, 5, 'center', clara(corLivro) ? TINTA : '#FFFFFF');
    x.restore();
  }
  function figurinha(n, cx, cy, d) { x.save(); sombra(18, 6); x.fillStyle = '#FFFFFF'; x.beginPath(); x.arc(cx, cy, d / 2, 0, 7); x.fill(); semSombra(); if (ic[n]) x.drawImage(ic[n], cx - d * .35, cy - d * .35, d * .7, d * .7); x.restore(); }
  function fileiras(ns, cx, y, d, vao, porLinha) {
    for (let i = 0; i < ns.length; i += porLinha) { const f = ns.slice(i, i + porLinha), w = f.length * d + (f.length - 1) * vao; f.forEach((n, j) => figurinha(n, cx - w / 2 + d / 2 + j * (d + vao), y + d / 2 + (i / porLinha) * (d + vao), d)); }
  }
  const altFileiras = (n, d, vao, p) => n ? Math.ceil(n / p) * (d + vao) - vao : 0;
  function estrelas(cx, y, d, c, fundoRacha) {
    const a = Math.abs(l.nota), v = d * .14, w = 5 * d + 4 * v, p = new Path2D(ESTRELA);
    for (let i = 0; i < 5; i++) {
      x.save(); x.translate(cx - w / 2 + i * (d + v), y); x.scale(d / 24, d / 24); const q = Math.max(0, Math.min(1, a - i)); x.fillStyle = x.strokeStyle = c; x.lineWidth = 1.4;
      x.globalAlpha = q ? 1 : .55; x.stroke(p); x.globalAlpha = 1;
      if (q) { x.save(); x.beginPath(); x.rect(0, 0, 24 * q, 24); x.clip(); x.fill(p); x.restore(); }
      if (l.nota < 0 && q === 1) { x.strokeStyle = fundoRacha; x.lineWidth = 2; x.stroke(new Path2D('M13 3l-3 6 4 3-3 7')); }
      x.restore();
    }
  }
  const pct = l.status === 'lido' ? 100 : porcento(l), temPct = o.progresso && (l.paginas || l.status === 'lido') && l.status !== 'quero';
  function pilula(cx, y, px) { x.font = C(px, 800); const s = pct + '%', w = x.measureText(s).width + px * 1.5, h = px * 1.6; x.fillStyle = '#FFFFFF'; caixa(cx - w / 2, y, w, h, h / 2); x.fill(); x.fillStyle = TINTA; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, cx, y + h / 2 + px * .04); }
  const temNota = o.estrelas && l.nota !== null;
  const frase = { lido: 'Terminei de ler', lendo: 'Estou lendo', quero: 'Quero ler', abandonado: 'Abandonei' }[l.status];

  // ----- fundo -----
  const raio = o.redonda ? (mini ? 60 : 90) : 0;
  x.save(); if (raio) { caixa(0, 0, W, H, raio); x.clip(); }
  let racha = o.corFundo;
  if (o.fundo === 'capa') {
    x.fillStyle = corLivro; x.fillRect(0, 0, W, H); racha = corLivro;
    if (capa) {
      const w = 135, h = Math.round(w * H / W), p = document.createElement('canvas'), k = Math.max(w / capa.width, h / capa.height) * 1.12; p.width = w; p.height = h;
      const z = p.getContext('2d', { willReadFrequently: true });
      if (o.desfoque > 0) { z.drawImage(capa, (w - capa.width * k) / 2, (h - capa.height * k) / 2, capa.width * k, capa.height * k); borrar(z, w, h, Math.round(o.desfoque / 100 * 16)); x.drawImage(p, 0, 0, W, H); }
      else { const g = k * W / w; x.drawImage(capa, (W - capa.width * g) / 2, (H - capa.height * g) / 2, capa.width * g, capa.height * g); }
    }
    // véu que ajuda a ler o título
    x.fillStyle = clara(cor) ? 'rgba(6,14,30,.42)' : 'rgba(255,255,255,.5)'; x.fillRect(0, 0, W, H);
  } else if (o.fundo === 'cor') { x.fillStyle = o.corFundo; x.fillRect(0, 0, W, H); }
  else racha = clara(cor) ? TINTA : '#FFFFFF';

  // ----- modelos -----
  if (mini) {
    const m = 54, wc = 252, tx = o.capa ? m + wc + 48 : m, larg = W - tx - m;
    if (o.capa) livro(m + wc / 2, H / 2, wc);
    const d = lista.length > 5 ? 68 : 84, hTit = o.titulo ? altura(l.titulo, T(62), 62, larg, 2) : 0, hAut = o.titulo && l.autor ? 48 : 0;
    const partes = [hTit + hAut, temNota ? 50 : 0, temPct ? 62 : 0, lista.length ? d : 0].filter(Boolean), v = 20; let y = (H - partes.reduce((a, b) => a + b, 0) - v * (partes.length - 1)) / 2;
    if (o.titulo) { y += texto(l.titulo, T(62), 62, tx, y, larg, 2, 'left', cor); if (l.autor) y += texto(l.autor, C(38), 40, tx, y + 2, larg, 1, 'left', cor); y += v; }
    if (temNota) { estrelas(tx + 139, y, 50, cor, racha); y += 50 + v; }
    if (temPct) { x.font = C(38, 800); pilula(tx + (x.measureText(pct + '%').width + 57) / 2, y, 38); y += 62 + v; }
    const passo = Math.min(d + 10, (larg - d) / Math.max(1, lista.length - 1)); lista.forEach((n, i) => figurinha(n, tx + d / 2 + i * passo, y + d / 2, d));
  } else if (o.modelo === 'recibo') {
    const w = 860, px = 70, it = [], conta = {}; l.registros.forEach(r => r.reacoes.forEach(n => { conta[n] = (conta[n] || 0) + 1; }));
    const hTit = o.titulo ? altura(l.titulo, T(64), 64, w - px * 2 - (o.capa ? 260 : 0), 3) + (l.autor ? 54 : 0) : 0, hTopo = Math.max(hTit, o.capa ? 330 : 0);
    if (temPct) it.push([l.status === 'lido' || !l.paginas ? 'Páginas lidas' : 'Página', l.status === 'lido' ? String(l.paginas || 'todas') : `${l.pagina} de ${l.paginas}`]);
    if (l.fim) it.push(['Terminei em', l.fim.split('-').reverse().join('/')]);
    const h = 190 + hTopo + 50 + it.length * 66 + (lista.length ? 40 + lista.length * 78 : 0) + (temNota ? 190 : 0) + 70;
    x.translate(W / 2, H / 2); x.rotate(-.022); x.translate(-w / 2, -h / 2); sombra(); x.fillStyle = '#FFFFFF'; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(w, h); for (let i = 0; i < 20; i++) x.lineTo(w - (i + .5) * w / 20, h + (i % 2 ? 0 : 22)); x.lineTo(0, h); x.closePath(); x.fill(); semSombra();
    const traco = y => { x.strokeStyle = TINTA; x.lineWidth = 4; x.setLineDash([16, 12]); x.beginPath(); x.moveTo(px, y); x.lineTo(w - px, y); x.stroke(); x.setLineDash([]); };
    texto('Recibo de leitura', T(66), 66, w / 2, 56, w - px * 2, 1, 'center', TINTA); let y = 160; traco(y); y += 34;
    if (o.capa) livro(px + 105, y + 158, 210);
    if (o.titulo) { const tx = px + (o.capa ? 260 : 0), a = y + Math.max(0, (hTopo - hTit) / 2), q = texto(l.titulo, T(64), 64, tx, a, w - px - tx, 3, 'left', TINTA); if (l.autor) texto(l.autor, C(40), 44, tx, a + q + 4, w - px - tx, 1, 'left', '#4A5B73'); }
    y += hTopo + 30; const par = (a, b, yy, tx = px) => { texto(a, C(42), 44, tx, yy, 460, 1, 'left', TINTA); texto(b, C(42, 800), 44, w - px, yy, 330, 1, 'right', TINTA); };
    it.forEach(([a, b]) => { par(a, b, y); y += 66; });
    if (lista.length) { traco(y + 4); y += 30; lista.forEach(n => { if (ic[n]) x.drawImage(ic[n], px, y - 4, 62, 62); par(n, conta[n] > 1 ? `${conta[n]}x` : '1x', y + 2, px + 84); y += 78; }); }
    if (temNota) { traco(y + 6); y += 38; texto('Total', T(56), 60, px, y + 26, 240, 1, 'left', TINTA); estrelas(w - px - 210, y, 74, AZUL, '#FFFFFF'); texto(textoNota(l.nota) + ' de 5', C(40, 800), 44, w - px, y + 84, 400, 1, 'right', TINTA); }
  } else if (o.modelo === 'adesivos') {
    texto(frase, T(84), 84, W / 2, 190, 900, 1, 'center', cor);
    const cy = 800; if (o.capa) livro(W / 2, cy, 560, -.05);
    const onde = [[190, 460], [890, 520], [170, 800], [915, 850], [215, 1130], [870, 1170], [400, 1235], [660, 1250], [540, 395]];
    lista.forEach((n, i) => { const [a, b] = onde[i]; figurinha(n, a, b, i % 3 === 0 ? 190 : 164); });
    let y = 1370; if (o.titulo) { y += texto(l.titulo, T(82), 82, W / 2, y, 920, 2, 'center', cor); if (l.autor) y += texto(l.autor, C(46), 50, W / 2, y + 6, 900, 1, 'center', cor) + 6; y += 26; }
    if (temNota) { estrelas(W / 2, y, 82, cor, racha); y += 108; } if (temPct && l.status !== 'lido') pilula(W / 2, y, 48);
  } else if (o.modelo === 'montanha') {
    let y = 210, tx = 100; if (o.capa) { livro(210, 370, 230); tx = 370; }
    if (o.titulo) { y += texto(l.titulo, T(74), 74, tx, y, W - tx - 80, 3, 'left', cor); if (l.autor) y += texto(l.autor, C(44), 48, tx, y + 4, W - tx - 80, 1, 'left', cor); y += 20; }
    if (temNota) estrelas(tx + 170, y, 62, cor, racha);
    texto('Minha montanha-russa', T(60), 60, W / 2, 660, 900, 1, 'center', cor);
    if (pts.length > 1) {
      const a = 130, b = W - 130, topo = 900, base = 1530, X = i => a + (b - a) * i / (pts.length - 1), Y = v => topo + (5 - v) / 10 * (base - topo);
      x.strokeStyle = cor; x.globalAlpha = .45; x.lineWidth = 4; x.setLineDash([14, 14]); x.beginPath(); x.moveTo(70, Y(0)); x.lineTo(W - 70, Y(0)); x.stroke(); x.setLineDash([]); x.globalAlpha = 1;
      x.lineWidth = 14; x.lineJoin = x.lineCap = 'round'; x.beginPath(); pts.forEach((p, i) => { const xx = X(i), yy = Y(p.y); if (!i) x.moveTo(xx, yy); else { const m = (X(i - 1) + xx) / 2; x.bezierCurveTo(m, Y(pts[i - 1].y), m, yy, xx, yy); } }); x.stroke();
      const d = pts.length > 6 ? 118 : 146; pts.forEach((p, i) => { figurinha(p.rx, X(i), Y(p.y), d); texto(String(p.pagina), C(34, 800), 36, X(i), Y(p.y) + d / 2 + 10, 130, 1, 'center', cor); });
      texto('Página em que senti cada coisa', C(38), 42, W / 2, 1690, 900, 1, 'center', cor);
    } else texto('Marque reações em pelo menos duas atualizações da leitura para a montanha aparecer aqui.', C(46), 54, W / 2, 1080, 800, 4, 'center', cor);
  } else {
    const d = 138, vao = 26, wc = 500, hT = o.titulo ? altura(l.titulo, T(98), 98, 920, 3) + (l.autor ? 66 : 0) : 0;
    const partes = [o.capa ? wc * 1.5 : 0, hT, temNota ? 84 : 0, temPct ? 92 : 0, altFileiras(lista.length, d, vao, 5)].filter(Boolean), v = 48; let y = (H - partes.reduce((a, b) => a + b, 0) - v * (partes.length - 1)) / 2;
    if (o.capa) { livro(W / 2, y + wc * .75, wc); y += wc * 1.5 + v; }
    if (o.titulo) { y += texto(l.titulo, T(98), 98, W / 2, y, 920, 3, 'center', cor); if (l.autor) y += texto(l.autor, C(52), 56, W / 2, y, 900, 1, 'center', cor); y += v; }
    if (temNota) { estrelas(W / 2, y, 84, cor, racha); y += 84 + v; }
    if (temPct) { pilula(W / 2, y, 57); y += 92 + v; }
    fileiras(lista, W / 2, y, d, vao, 5);
  }
  x.restore();
  if (o.borda) { const g = mini ? 20 : 30; x.strokeStyle = o.corBorda; x.lineWidth = g; caixa(g / 2, g / 2, W - g, H - g, Math.max(0, raio - g / 2)); x.stroke(); }
}

// Desfoque próprio: o Safari antigo não tem o filtro pronto
function borrar(z, w, h, r) {
  if (r < 1) return; const im = z.getImageData(0, 0, w, h); let a = im.data, b = new Uint8ClampedArray(a);
  const passa = (o, d, n, m, pn, pm) => { for (let i = 0; i < m; i++) for (let c = 0; c < 3; c++) { let s = 0; const g = k => o[i * pm + Math.max(0, Math.min(n - 1, k)) * pn + c]; for (let k = -r; k <= r; k++) s += g(k); for (let j = 0; j < n; j++) { d[i * pm + j * pn + c] = s / (2 * r + 1); s += g(j + r + 1) - g(j - r); } } };
  for (let v = 0; v < 3; v++) { passa(a, b, w, h, 4, w * 4); passa(b, a, h, w, w * 4, 4); }
  z.putImageData(im, 0, 0);
}
