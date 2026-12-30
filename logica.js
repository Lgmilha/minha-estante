// Regras e contas do app. Sem tela aqui, para poder testar.
export const MAX_REACOES = 9;
export const STATUS = { lendo: 'Lendo', lido: 'Lidos', quero: 'Quero ler', abandonado: 'Abandonados' };

export const vazio = () => ({ v: 1, livros: [], metas: {}, tema: 'auto', ultimaCopia: null });

const dois = n => String(n).padStart(2, '0');
export const hoje = (d = new Date()) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function inteiro(v, max = 99999) {
  const n = parseInt(String(v ?? '').replace(/\D/g, ''), 10);
  return Number.isFinite(n) ? Math.min(n, max) : 0;
}

// Nota de −5 a 5, de meia em meia. Sem nota = null (zero é uma nota).
export function nota(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Math.round(Number(v) * 2) / 2;
  return Number.isFinite(n) ? Math.max(-5, Math.min(5, n)) : null;
}
export const textoNota = n => (n < 0 ? '−' : '') + String(Math.abs(n)).replace('.', ',');

export function criarLivro(d, dia = hoje()) {
  const status = STATUS[d.status] ? d.status : 'quero';
  const paginas = inteiro(d.paginas);
  return {
    id: d.id || novoId(), titulo: String(d.titulo || '').trim(), autor: String(d.autor || '').trim(),
    paginas, capa: d.capa || '', status, pagina: status === 'lido' ? paginas : Math.min(inteiro(d.pagina), paginas || 99999),
    nota: nota(d.nota), resenha: String(d.resenha || ''), criado: d.criado || dia,
    inicio: d.inicio || (status === 'lendo' ? dia : null), fim: status === 'lido' ? (d.fim || null) : null,
    registros: Array.isArray(d.registros) ? d.registros : [],
    ...(corValida(d.cor) ? { cor: d.cor, corManual: !!d.corManual } : {}),
  };
}

export function mudarStatus(l, status, dia = hoje()) {
  const n = { ...l, status };
  if (status === 'lido') { n.fim = l.fim || dia; n.pagina = l.paginas || l.pagina; }
  else n.fim = null;
  if (status === 'lendo') {
    n.inicio = l.inicio || dia;
    if (l.status === 'lido') n.pagina = 0; // releitura começa do zero
  }
  return n;
}

export function registrar(l, { pagina, reacoes = [], texto = '' }, dia = hoje()) {
  const p = l.paginas ? Math.min(inteiro(pagina), l.paginas) : inteiro(pagina);
  const r = { id: novoId(), data: dia, pagina: p, reacoes: [...new Set(reacoes)].slice(0, MAX_REACOES), texto: String(texto).trim() };
  return { ...l, pagina: p, inicio: l.inicio || dia, registros: [r, ...l.registros] };
}

export function alternarReacao(lista, nome) {
  if (lista.includes(nome)) return lista.filter(x => x !== nome);
  return lista.length >= MAX_REACOES ? lista : [...lista, nome];
}

export const porcento = l => l.paginas ? Math.round(100 * Math.min(l.pagina, l.paginas) / l.paginas) : 0;

// Só contam livros terminados com data. Abandonados nunca entram.
export function resumoAno(livros, ano) {
  const ls = livros.filter(l => l.status === 'lido' && l.fim && l.fim.startsWith(`${ano}-`));
  const meses = Array(12).fill(0);
  ls.forEach(l => { meses[Number(l.fim.slice(5, 7)) - 1]++; });
  return { livros: ls.length, paginas: ls.reduce((s, l) => s + (l.paginas || 0), 0), meses };
}

export const semAcento = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const chave = l => semAcento(l.titulo) + '|' + semAcento(l.autor);
export const repetido = (livros, l) => livros.find(x => x.id !== l.id && chave(x) === chave(l));

// Junta uma cópia aos livros que já existem, sem apagar nem repetir nada.
export function juntarCopia(atual, copia) {
  if (!copia || !Array.isArray(copia.livros)) throw new Error('Este arquivo não é uma cópia do app.');
  const livros = [...atual.livros]; let novos = 0;
  for (const bruto of copia.livros) {
    if (!bruto || !String(bruto.titulo || '').trim()) continue;
    const l = criarLivro(bruto);
    if (livros.some(x => x.id === l.id || chave(x) === chave(l))) continue;
    livros.push(l); novos++;
  }
  return { estado: { ...atual, livros, metas: { ...(copia.metas || {}), ...atual.metas } }, novos };
}

export function lombada(l) {
  let h = 0; for (const c of l.titulo + l.autor) h = (h * 31 + c.codePointAt(0)) >>> 0;
  return { cor: h % 7, altura: 100 + (h >>> 4) % 21, largura: Math.round(Math.max(26, Math.min(42, 22 + (l.paginas || 250) / 30))) };
}

// ---------- nuvem ----------
// Marca o que mudou (mod = hora da mudança) e guarda o rastro do que foi apagado.
export function marcar(antes, novo, agora = Date.now()) {
  const velhos = new Map(antes.livros.map(l => [l.id, l])), apagados = { ...(novo.apagados || {}) };
  const livros = novo.livros.map(l => {
    const v = velhos.get(l.id); velhos.delete(l.id);
    if (v === l) return l;
    const mod = Math.max(agora, (v?.mod || 0) + 1, (apagados[l.id] || 0) + 1);
    delete apagados[l.id];
    return { ...l, mod };
  });
  for (const [id, v] of velhos) apagados[id] = Math.max(agora, (v.mod || 0) + 1);
  const metasMod = novo.metas === antes.metas ? antes.metasMod || 0 : Math.max(agora, (antes.metasMod || 0) + 1);
  return { ...novo, livros, apagados, metasMod };
}

// Traz da nuvem só o que é mais novo. O que mudou aqui depois continua valendo.
export function mesclar(S, linhas, ajuste) {
  const mapa = new Map(S.livros.map(l => [l.id, l])), apagados = { ...(S.apagados || {}) };
  for (const r of linhas) {
    const aqui = mapa.has(r.id) ? mapa.get(r.id).mod || 1 : apagados[r.id] || 0;
    if (r.mod <= aqui) continue;
    if (r.apagado) { mapa.delete(r.id); apagados[r.id] = r.mod; }
    else if (r.dados) { mapa.set(r.id, { ...criarLivro({ ...r.dados, id: r.id }), mod: r.mod }); delete apagados[r.id]; }
  }
  const n = { ...S, livros: [...mapa.values()], apagados };
  if (ajuste && ajuste.mod > (S.metasMod || 0)) {
    // primeira vez neste aparelho: junta as metas em vez de trocar
    n.metas = S.metasMod ? ajuste.metas : { ...S.metas, ...ajuste.metas }; n.metasMod = ajuste.mod;
  }
  return n;
}

// O que falta subir, comparando com a lista {id: mod} da nuvem.
export function pendentes(S, indice) {
  return [
    ...S.livros.filter(l => (l.mod || 1) > (indice[l.id] || 0)).map(({ mod, ...dados }) => ({ id: dados.id, mod: mod || 1, apagado: false, dados })),
    ...Object.entries(S.apagados || {}).filter(([id, mod]) => mod > (indice[id] || 0)).map(([id, mod]) => ({ id, mod, apagado: true, dados: null })),
  ];
}

// ---------- cor da lombada ----------
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const corValida = c => /^#[0-9a-f]{6}$/i.test(c || '');
export const clara = c => { const [r, g, b] = rgb(c); return .299 * r + .587 * g + .114 * b > 150; };
// A cor que mais marca a capa: junta tons parecidos e dá mais peso às cores vivas que ao branco, cinza e preto.
export function corDaCapa(px) {
  const g = {};
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 200) continue;
    const [r, v, b] = [px[i], px[i + 1], px[i + 2]], mx = Math.max(r, v, b), mn = Math.min(r, v, b), viva = mx ? (mx - mn) / mx * (mx / 255) : 0;
    const k = (r >> 5) + ',' + (v >> 5) + ',' + (b >> 5), c = g[k] ||= [0, 0, 0, 0, 0];
    c[0] += r; c[1] += v; c[2] += b; c[3]++; c[4] += .25 + viva * 1.5;
  }
  const m = Object.values(g).sort((a, b) => b[4] - a[4])[0];
  return m ? '#' + m.slice(0, 3).map(s => Math.round(s / m[3]).toString(16).padStart(2, '0')).join('') : '';
}

// Reações sugeridas para a imagem: as mais marcadas do livro, até 9
export function maisSentidas(l) {
  const c = {}; l.registros.forEach(r => r.reacoes.forEach(n => { c[n] = (c[n] || 0) + 1; }));
  return Object.keys(c).sort((a, b) => c[b] - c[a]).slice(0, MAX_REACOES);
}
