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
