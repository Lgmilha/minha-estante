import * as L from './logica.js';
import { REACOES } from './reacoes.js';

const CHAVE = 'estante-leitura-v1';
const $ = s => document.querySelector(s);
const tela = $('#tela'), nav = $('#nav'), folha = $('#folha');
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- dados ----------
let S = L.vazio();
try { const g = JSON.parse(localStorage.getItem(CHAVE)); if (g && Array.isArray(g.livros)) S = { ...S, ...g }; }
catch { setTimeout(() => avisar('Não consegui ler os livros guardados.'), 300); }
function gravar(novo) {
  try { localStorage.setItem(CHAVE, JSON.stringify(novo)); S = novo; navigator.storage?.persist?.(); return true; }
  catch { avisar('Não consegui salvar: a memória do app está cheia.'); return false; }
}
const livro = id => S.livros.find(l => l.id === id);
const trocar = l => gravar({ ...S, livros: S.livros.map(x => x.id === l.id ? l : x) });
let tAviso;
function avisar(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('on'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('on'), 2800); }

// ---------- desenhos ----------
const svg = d => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const IC = { estante: 'M4 4h4v16H4zM10 4h4v16h-4zM16 5l4-1 3 15-4 1z', registrar: 'M12 4v16M4 12h16', metas: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  volta: 'M20 12H4M11 5l-7 7 7 7', ajustes: 'M4 7h8M20 7h.1M4 17h.1M12 17h8M16 4.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM8 14.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z' };
const rx = n => REACOES[n] ? `<svg aria-hidden="true" viewBox="0 0 48 48">${REACOES[n]}</svg>` : '';
const P = 'M12 1.500l3.200 6.700 7.300 1-5.300 5.100 1.300 7.300L12 18l-6.500 3.600 1.300-7.300L1.500 9.200l7.300-1z';
function umaEstrela(q, neg) {
  const cor = neg ? 'var(--neg)' : 'var(--main)';
  const cheio = q === 1 ? `<path d="${P}" fill="${cor}"/>` : q === .5 ? `<path d="M12 1.500V18l-6.500 3.600 1.300-7.300L1.500 9.200l7.300-1z" fill="${cor}"/>` : '';
  const racha = neg && q === 1 ? '<path d="M13 3l-3 6 4 3-3 7" fill="none" stroke="var(--bg)" stroke-width="1.800"/>' : '';
  return `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${P}" fill="none" stroke="${q ? cor : 'var(--off)'}" stroke-width="1.500"/>${cheio}${racha}</svg>`;
}
function estrelas(n, grande) {
  if (n === null) return '';
  const a = Math.abs(n);
  return `<span class="est ${grande ? 'gr' : ''}" role="img" aria-label="Nota ${L.textoNota(n)} de 5">${[0, 1, 2, 3, 4].map(i => umaEstrela(a - i >= 1 ? 1 : a - i > 0 ? .5 : 0, n < 0)).join('')}</span>`;
}
const urlCapa = u => /^(https:\/\/|data:image\/)/.test(u || '') ? u : '';
const capa = (l, w) => `<div class="capa" style="width:${w}px">${urlCapa(l.capa) ? `<img src="${e(l.capa)}" alt="" loading="lazy">` : `<span>${e(l.titulo)}</span>`}</div>`;
const barra = p => `<div class="bar" role="img" aria-label="${p}%"><i style="width:${p}%"></i></div>`;
const seg = (nome, ops, v, c = '') => `<div class="seg ${c}" role="group">${ops.map(([k, t]) => `<button type="button" data-seg="${nome}" data-v="${k}" aria-pressed="${k === v}">${t}</button>`).join('')}</div>`;
const milhar = n => n.toLocaleString('pt-BR');
const dataBR = d => d ? d.split('-').reverse().join('/') : '';
const topo = (t, dir = '') => `<div class="row"><button class="ic" data-a="voltar" aria-label="Voltar">${svg(IC.volta)}</button><h1 class="g">${t}</h1>${dir}</div>`;

// ---------- telas ----------
const ano = () => new Date().getFullYear();
let rota = { t: 'estante' }, pilha = [], anoVisto = ano(), busca = '';

function ir(r, guarda = true) { if (guarda) pilha.push(rota); rota = r; desenhar(); scrollTo(0, 0); tela.focus({ preventScroll: true }); }
function voltar() { rota = pilha.pop() || { t: 'estante' }; desenhar(); scrollTo(0, 0); }

function desenhar() {
  const T = { estante, registrar, livro: telaLivro, metas, ajustes, lista };
  tela.innerHTML = T[rota.t]();
  nav.innerHTML = [['estante', 'Estante'], ['registrar', 'Registrar'], ['metas', 'Metas']].map(([k, n]) => `<button data-a="aba" data-v="${k}" ${rota.t === k ? 'aria-current="page"' : ''}>${svg(IC[k])}${n}</button>`).join('');
}

const daEstante = s => S.livros.filter(l => l.status === s).sort((a, b) => (b.fim || b.criado).localeCompare(a.fim || a.criado));

function lombada(l) {
  const b = L.lombada(l);
  const clara = document.documentElement.dataset.tema === 'escuro' ? [1, 3, 5] : [3, 5];
  return `<button class="lomb" data-a="abrir" data-id="${l.id}" aria-label="${e(l.titulo)}" style="width:${b.largura}px;height:${b.altura}px;color:${clara.includes(b.cor) ? '#0B1B33' : '#fff'};background:linear-gradient(90deg,rgba(0,0,0,.28),rgba(255,255,255,.2) 22%,transparent 55%,rgba(0,0,0,.24)),var(--s${b.cor})"><span>${e(l.titulo)}</span></button>`;
}

function estante() {
  const r = L.resumoAno(S.livros, ano()), meta = S.metas[ano()];
  const lendo = daEstante('lendo');
  const prat = [['lido', 'Os livros que você terminar ficam aqui.'], ['quero', 'Guarde aqui os que chamaram sua atenção.'], ['abandonado', 'Nenhum livro abandonado.']];
  return `<div class="row"><h1 class="g">Minha estante</h1>${meta ? `<span class="card hi p" style="padding:6px 10px;border-radius:14px">${r.livros} de ${meta} em ${ano()}</span>` : ''}</div>
  ${lendo.map(l => `<div class="card row" style="padding:12px"><button data-a="abrir" data-id="${l.id}" aria-label="Abrir ${e(l.titulo)}" style="border:0;background:none;padding:0">${capa(l, 62)}</button><div class="g col" style="gap:6px"><b>${e(l.titulo)}</b>${l.paginas ? barra(L.porcento(l)) : ''}<span class="mut p">Página ${l.pagina}${l.paginas ? ` de ${l.paginas}` : ''}</span></div><button class="b x" data-a="atualizar" data-id="${l.id}">Atualizar</button></div>`).join('')}
  ${S.livros.length ? '' : `<div class="card hi col"><h2>Sua estante está vazia</h2><p>Registre o primeiro livro. Leva menos de um minuto.</p><button class="b" data-a="aba" data-v="registrar">Registrar livro</button></div>`}
  <div class="case">${prat.map(([s, vazia]) => { const ls = daEstante(s); return `<div class="prat">${ls.slice(0, 40).map(lombada).join('') || `<p class="mut p">${vazia}</p>`}</div><button class="eti" data-a="lista" data-v="${s}"><span>${L.STATUS[s]}</span><span>${ls.length}</span></button>`; }).join('')}</div>`;
}

const linha = l => `<button class="item" data-a="abrir" data-id="${l.id}">${capa(l, 46)}<span class="g"><b>${e(l.titulo)}</b><span class="mut p">${e(l.autor)}</span>${estrelas(l.nota)}</span></button>`;
function lista() {
  const q = L.semAcento(busca), ls = daEstante(rota.s).filter(l => L.semAcento(l.titulo + ' ' + l.autor).includes(q));
  return `${topo(L.STATUS[rota.s])}<input type="search" id="filtro" aria-label="Procurar na estante" placeholder="Procurar por nome ou autor" value="${e(busca)}"><div class="col" id="itens">${ls.map(linha).join('') || '<p class="mut">Nenhum livro aqui.</p>'}</div>`;
}

// ---------- registrar ----------
const novoRasc = () => ({ titulo: '', autor: '', paginas: '', capa: '', status: 'lido', quando: 'hoje', data: L.hoje() });
let rasc = novoRasc(), achados = null, buscando = false, pedido = 0;

function registrar() {
  const ed = rota.id;
  return `${ed ? topo('Editar livro') : '<h1>Registrar livro</h1>'}
  <label class="f">Nome do livro<input type="text" id="titulo" value="${e(rasc.titulo)}" autocomplete="off" enterkeyhint="search"></label>
  <div class="row" style="gap:8px"><button class="b g" data-a="buscar" ${buscando ? 'disabled' : ''} style="padding:0 8px">${buscando ? 'Procurando...' : 'Procurar livro'}</button><label class="b s g row" style="justify-content:center;cursor:pointer;padding:0 8px">Foto da capa<input type="file" id="foto" accept="image/*" hidden></label></div>
  ${achados ? `<div class="col">${achados.map((a, i) => `<button class="item" data-a="usar" data-i="${i}">${capa(a, 46)}<span class="g"><b>${e(a.titulo)}</b><span class="mut p">${e(a.autor)}${a.paginas ? `, ${a.paginas} páginas` : ''}</span></span></button>`).join('')}<p class="mut p">${achados.length ? 'Toque no seu livro. Se não for nenhum desses, preencha abaixo.' : 'Não achei esse livro. Preencha abaixo, é rapidinho.'}</p></div>` : ''}
  ${rasc.capa ? `<div class="row">${capa(rasc, 74)}<button class="lk" data-a="semcapa">Tirar capa</button></div>` : ''}
  <label class="f">Nome do autor<input type="text" id="autor" value="${e(rasc.autor)}" autocomplete="off"></label>
  <label class="f">Quantidade de páginas<input type="text" inputmode="numeric" id="paginas" value="${e(rasc.paginas)}"></label>
  ${ed ? '' : `<div class="col"><b>Você já leu?</b>${seg('status', [['lido', 'Já li'], ['quero', 'Ainda não li'], ['lendo', 'Estou lendo'], ['abandonado', 'Abandonei']], rasc.status)}</div>
  ${rasc.status === 'lido' ? `<div class="col"><b>Quando terminou?</b>${seg('quando', [['hoje', 'Hoje'], ['data', 'Outro dia'], ['nao', 'Não lembro']], rasc.quando, 't3')}${rasc.quando === 'data' ? `<input type="date" id="data" aria-label="Dia em que terminou" value="${rasc.data}" max="${L.hoje()}">` : ''}${rasc.quando === 'nao' ? '<p class="mut p">Ele vai para a estante, mas não conta na meta do ano.</p>' : ''}</div>` : ''}`}
  <button class="b w" data-a="guardar">${ed ? 'Salvar' : 'Colocar na estante'}</button>`;
}
function lerCampos() { for (const k of ['titulo', 'autor', 'paginas', 'data']) { const c = $('#' + k); if (c) rasc[k] = c.value; } }

async function procurar() {
  lerCampos();
  if (rasc.titulo.trim().length < 2) return avisar('Escreva o nome do livro primeiro.');
  const n = ++pedido, q = encodeURIComponent(rasc.titulo.trim());
  buscando = true; achados = null; desenhar();
  const pega = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
  let r = [], falhas = 0;
  try {
    const d = await pega(`https://openlibrary.org/search.json?q=${q}&limit=8&lang=pt&fields=key,title,author_name,number_of_pages_median,cover_i,editions,editions.key,editions.title,editions.cover_i,editions.number_of_pages`);
    r = (d.docs || []).map(x => { const ed = x.editions?.docs?.[0] || {}; const c = ed.cover_i || x.cover_i;
      return { titulo: ed.title || x.title, autor: (x.author_name || []).slice(0, 2).join(', '), paginas: ed.number_of_pages || x.number_of_pages_median || '', capa: c > 0 ? `https://covers.openlibrary.org/b/id/${c}-M.jpg` : '' }; });
  } catch { falhas++; }
  if (r.length < 3) try {
    const d = await pega(`https://www.googleapis.com/books/v1/volumes?q=${q}&maxResults=8&country=BR&printType=books`);
    r.push(...(d.items || []).map(({ volumeInfo: v }) => ({ titulo: v.title, autor: (v.authors || []).slice(0, 2).join(', '), paginas: v.pageCount || '', capa: (v.imageLinks?.thumbnail || '').replace('http:', 'https:') })));
  } catch { falhas++; }
  if (n !== pedido) return;
  if (rota.t === 'registrar') lerCampos();
  buscando = false; achados = r.filter(x => x.titulo).slice(0, 6);
  if (!achados.length && falhas === 2) { achados = null; avisar('A busca não respondeu. Dá para preencher à mão.'); }
  if (rota.t === 'registrar') desenhar();
}

async function fotoCapa(arq) {
  lerCampos();
  const u = URL.createObjectURL(arq);
  try {
    const im = new Image(); im.src = u; await im.decode();
    const c = document.createElement('canvas'), w = 240, h = 360, k = Math.max(w / im.width, h / im.height);
    c.width = w; c.height = h; c.getContext('2d').drawImage(im, (w - im.width * k) / 2, (h - im.height * k) / 2, im.width * k, im.height * k);
    rasc.capa = c.toDataURL('image/jpeg', .72); desenhar();
  } catch { avisar('Não consegui abrir essa foto.'); } finally { URL.revokeObjectURL(u); }
}

function guardar() {
  lerCampos();
  if (!rasc.titulo.trim()) return avisar('Falta o nome do livro.');
  if (rota.id) {
    const l = livro(rota.id), paginas = L.inteiro(rasc.paginas);
    const n = { ...l, titulo: rasc.titulo.trim(), autor: rasc.autor.trim(), paginas, capa: rasc.capa };
    n.pagina = l.status === 'lido' ? paginas : paginas ? Math.min(l.pagina, paginas) : l.pagina;
    if (trocar(n)) { avisar('Livro atualizado.'); rasc = novoRasc(); achados = null; voltar(); }
    return;
  }
  if (rasc.status === 'lido' && rasc.quando === 'data' && (!rasc.data || rasc.data > L.hoje())) return avisar('Confira o dia em que terminou.');
  const fim = { hoje: L.hoje(), data: rasc.data, nao: null }[rasc.quando];
  const l = L.criarLivro({ ...rasc, fim });
  if (L.repetido(S.livros, l)) return abrirFolha(`<h2>${e(l.titulo)} já está na sua estante</h2><p>Quer colocar outra vez mesmo assim?</p><button class="b" data-a="repetir">Colocar de novo</button><button class="b s" data-a="fechar">Cancelar</button>`);
  incluir(l);
}
function incluir(l) {
  if (!gravar({ ...S, livros: [l, ...S.livros] })) return;
  rasc = novoRasc(); achados = null; fecharFolha(); pilha = [{ t: 'estante' }]; ir({ t: 'livro', id: l.id }, false); avisar('Está na estante!');
  if (l.status === 'lido') folhaNota(l.id);
}

// ---------- livro ----------
function telaLivro() {
  const l = livro(rota.id); if (!l) return topo('Livro não encontrado');
  const p = L.porcento(l);
  return `${topo('', `<button class="lk" data-a="editar" data-id="${l.id}">Editar</button>`)}
  <div class="row top" style="gap:16px">${capa(l, 104)}<div class="g col"><h1>${e(l.titulo)}</h1><span class="mut">${e(l.autor)}</span><span class="p">${{ lendo: 'Lendo', lido: 'Lido', quero: 'Quero ler', abandonado: 'Abandonado' }[l.status]}${l.fim ? ` em ${dataBR(l.fim)}` : ''}${l.paginas ? `, ${l.paginas} páginas` : ''}</span>${estrelas(l.nota)}</div></div>
  ${l.status === 'lendo' ? `<div class="card col"><b>Página ${l.pagina}${l.paginas ? ` de ${l.paginas}, ${p}%` : ''}</b>${l.paginas ? barra(p) : ''}<button class="b" data-a="atualizar" data-id="${l.id}">Atualizar leitura</button></div>
  <div class="row"><button class="b s g" data-a="status" data-v="lido">Terminei</button><button class="b s g" data-a="status" data-v="abandonado">Abandonei</button></div>` : ''}
  ${l.status === 'quero' ? '<button class="b" data-a="status" data-v="lendo">Começar a ler</button>' : ''}
  ${l.status === 'abandonado' ? '<button class="b" data-a="status" data-v="lendo">Voltar a ler</button>' : ''}
  ${l.status === 'lido' || l.status === 'abandonado' ? `<button class="b ${l.nota === null && l.status === 'lido' ? '' : 's'}" data-a="nota">${l.nota === null ? 'Dar uma nota' : 'Mudar nota e resenha'}</button>` : ''}
  ${l.resenha ? `<div class="card col"><h2>Resenha</h2><p style="white-space:pre-wrap;overflow-wrap:anywhere">${e(l.resenha)}</p></div>` : ''}
  ${l.registros.length ? `<h2>Como foi a leitura</h2>${l.registros.map(r => `<div class="card col" style="padding:12px 14px"><div class="row"><b class="g">Página ${r.pagina}</b><span class="mut p">${dataBR(r.data)}</span></div>${r.reacoes.length ? `<div class="rs" role="img" aria-label="${e(r.reacoes.join(', '))}">${r.reacoes.map(rx).join('')}</div>` : ''}${r.texto ? `<p style="white-space:pre-wrap;overflow-wrap:anywhere">${e(r.texto)}</p>` : ''}</div>`).join('')}` : ''}
  ${l.status === 'lido' ? '<button class="lk" data-a="status" data-v="lendo">Ler de novo</button>' : ''}
  <button class="lk" data-a="apagar">Apagar este livro</button>`;
}

// ---------- folhas ----------
let F = {};
function abrirFolha(h) { folha.innerHTML = `<div class="col">${h}</div>`; if (!folha.open) folha.showModal(); folha.scrollTop = 0; }
function fecharFolha() { if (folha.open) folha.close(); }
function pegaFolha() { for (const [k, id] of [['pagina', '#fpag'], ['texto', '#ftxt'], ['resenha', '#fres']]) { const c = $(id); if (c) F[k] = c.value; } }

function folhaAtualizar(id) { const l = livro(id); F = { id, pagina: l.pagina || '', texto: '', reacoes: [], todas: false }; pintaAtualizar(); }
function pintaAtualizar() {
  const l = livro(F.id), sobe = folha.scrollTop, nomes = Object.keys(REACOES);
  const mostra = F.todas ? nomes : [...new Set([...F.reacoes, 'Surtei', 'Amei', 'Chorei', 'Choque', 'Que raiva', 'Plot twist', 'Tédio', 'Que fofo'])].slice(0, Math.max(8, F.reacoes.length));
  abrirFolha(`<h1>${e(l.titulo)}</h1>
  <div class="row"><label class="g" for="fpag"><b>Parei na página</b></label><input type="text" inputmode="numeric" id="fpag" value="${e(F.pagina)}" style="width:96px;text-align:center;font-size:22px">${l.paginas ? `<span>de ${l.paginas}</span>` : ''}</div>
  <div class="row"><b class="g">O que você sentiu?</b><span class="mut">${F.reacoes.length} de ${L.MAX_REACOES}</span></div>
  <div class="grade">${mostra.map(n => { const on = F.reacoes.includes(n); return `<button class="rx" data-a="reagir" data-v="${n}" aria-pressed="${on}" ${!on && F.reacoes.length >= L.MAX_REACOES ? 'disabled' : ''}>${rx(n)}${n}</button>`; }).join('')}</div>
  ${F.todas ? '' : `<button class="lk" data-a="todas">Ver as ${nomes.length} reações</button>`}
  <textarea id="ftxt" aria-label="Comentário" placeholder="Quer comentar alguma coisa?">${e(F.texto)}</textarea>
  <div class="row fixo"><button class="b s" data-a="fechar">Cancelar</button><button class="b g" data-a="salvarleitura">Salvar</button></div>`);
  folha.scrollTop = sobe;
}
function salvarLeitura() {
  pegaFolha(); const l = livro(F.id);
  if (String(F.pagina).trim() === '') return avisar('Diga em que página você está.');
  if (l.paginas && L.inteiro(F.pagina) > l.paginas) { fecharFolha(); return abrirFolha(`<h2>Este livro tem ${l.paginas} páginas</h2><p>Você escreveu ${L.inteiro(F.pagina)}. Se a sua edição é maior, corrija em Editar.</p><button class="b" data-a="repintar">Corrigir a página</button>`); }
  const n = L.registrar(l, F);
  if (!trocar(n)) return;
  desenhar();
  if (n.paginas && n.pagina === n.paginas) return abrirFolha(`<h1>Você chegou ao fim!</h1><p>Marcar ${e(n.titulo)} como lido?</p><button class="b" data-a="terminei" data-id="${n.id}">Sim, terminei</button><button class="b s" data-a="fechar">Ainda não</button>`);
  fecharFolha(); avisar('Leitura salva!');
}

function folhaNota(id) {
  const l = livro(id); F = { id, nota: l.nota, resenha: l.resenha };
  abrirFolha(`<h1>${e(l.titulo)}</h1><div id="vernota" class="col" style="align-items:center"></div>
  <input type="range" id="fnota" min="-5" max="5" step="0.5" value="${l.nota ?? 0}" aria-label="Nota de menos 5 a 5">
  <div class="row p" style="justify-content:space-between"><span>−5</span><span>0</span><span>5</span></div>
  <p class="mut p">Deslize para a esquerda para dar nota negativa.</p>
  <label class="f">Resenha<textarea id="fres" placeholder="Se quiser, conte o que achou">${e(l.resenha)}</textarea></label>
  <div class="row fixo"><button class="b s" data-a="fechar">Agora não</button><button class="b g" data-a="salvarnota">Salvar</button></div>`);
  verNota();
}
function verNota() {
  const n = F.nota;
  $('#vernota').innerHTML = n === null ? `<span class="num" style="font-size:30px">Sem nota ainda</span>${estrelas(0, true)}` : `<span class="num" style="font-size:52px">${L.textoNota(n)}</span>${estrelas(n, true)}`;
}

// ---------- metas ----------
function metas() {
  const r = L.resumoAno(S.livros, anoVisto), meta = S.metas[anoVisto] || 0, p = meta ? Math.min(100, Math.round(100 * r.livros / meta)) : 0, mx = Math.max(1, ...r.meses);
  return `<div class="row"><h1 class="g">Minha meta</h1><button class="ic" data-a="ajustes" aria-label="Ajustes">${svg(IC.ajustes)}</button></div>
  <div class="row" style="justify-content:center"><button class="ic" data-a="ano" data-v="-1" aria-label="Ano anterior">${svg('M15 5l-7 7 7 7')}</button><span class="num" style="font-size:24px;width:90px;text-align:center">${anoVisto}</span><button class="ic" data-a="ano" data-v="1" aria-label="Próximo ano" ${anoVisto > ano() ? 'disabled style="opacity:.4"' : ''}>${svg('M9 5l7 7-7 7')}</button></div>
  <div class="card hi col"><div class="row"><span class="num" style="font-size:68px">${r.livros}</span><b style="font-size:19px">${r.livros === 1 ? 'livro lido' : 'livros lidos'}${meta ? ` de ${meta}` : ''}</b></div>${meta ? barra(p) : ''}<p>${meta && r.livros >= meta ? 'Meta batida!' : 'Cada livro que você termina entra sozinho aqui. Não precisa escolher antes.'}</p></div>
  <div class="card row"><b class="g">Quero ler no ano</b><button class="ic" data-a="meta" data-v="-1" aria-label="Diminuir meta" ${meta ? '' : 'disabled'}>${svg('M5 12h14')}</button><input type="text" inputmode="numeric" id="meta" aria-label="Meta de livros" value="${meta || ''}" placeholder="0" style="width:66px;text-align:center;padding:0;font-size:22px"><button class="ic" data-a="meta" data-v="1" aria-label="Aumentar meta">${svg('M12 5v14M5 12h14')}</button></div>
  <div class="card"><span class="num" style="font-size:32px">${milhar(r.paginas)}</span><p>páginas dos livros lidos, sem contar os abandonados</p></div>
  <div class="card col"><h2>Livros por mês</h2><div class="meses">${r.meses.map((v, i) => `<div>${v || ''}<i style="height:${v ? Math.round(74 * v / mx) + 4 : 2}px"></i>${'JFMAMJJASOND'[i]}</div>`).join('')}</div></div>`;
}
function poeMeta(n) { const m = { ...S.metas }; n = Math.max(0, Math.min(999, n)); if (n) m[anoVisto] = n; else delete m[anoVisto]; if (gravar({ ...S, metas: m })) desenhar(); }

// ---------- ajustes ----------
function ajustes() {
  return `${topo('Ajustes')}<div class="card col"><h2>Aparência</h2>${seg('tema', [['claro', 'Clara'], ['escuro', 'Noite'], ['auto', 'Do iPhone']], S.tema, 't3')}</div>
  <div class="card col"><h2>Cópia de segurança</h2><p>Seus livros ficam guardados só neste aparelho. Salve uma cópia de vez em quando para não perder nada.</p><p class="mut p">${S.ultimaCopia ? `Última cópia: ${dataBR(S.ultimaCopia)}` : 'Você ainda não salvou nenhuma cópia.'}</p><button class="b" data-a="copia">Salvar uma cópia</button><label class="b s row" style="justify-content:center;cursor:pointer">Trazer livros de uma cópia<input type="file" id="trazer" accept=".json,application/json" hidden></label></div>
  <p class="mut p">Busca de livros: Open Library e Google Livros.</p>`;
}
async function copia() {
  const nome = `minha-estante-${L.hoje()}.json`, arq = new File([JSON.stringify({ ...S, ultimaCopia: L.hoje() }, null, 1)], nome, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [arq] }) && /iPhone|iPad/.test(navigator.userAgent)) await navigator.share({ files: [arq] });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(arq); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    gravar({ ...S, ultimaCopia: L.hoje() }); desenhar();
  } catch (x) { if (x.name !== 'AbortError') avisar('Não consegui salvar a cópia.'); }
}
async function trazer(arq) {
  try { const { estado, novos } = L.juntarCopia(S, JSON.parse(await arq.text())); if (gravar(estado)) { desenhar(); avisar(novos === 1 ? '1 livro entrou na estante.' : `${novos} livros entraram na estante.`); } }
  catch { avisar('Este arquivo não é uma cópia do app.'); }
}
const escuro = matchMedia('(prefers-color-scheme: dark)');
const tema = () => { document.documentElement.dataset.tema = S.tema === 'escuro' || (S.tema === 'auto' && escuro.matches) ? 'escuro' : 'claro'; };
escuro.addEventListener('change', () => { tema(); if (rota.t === 'estante') desenhar(); });

// ---------- toques ----------
const A = {
  aba: d => { if (rota.t === 'registrar') lerCampos(); if (d.v === 'registrar' && (rota.t !== 'registrar' || rota.id)) { if (rota.id && rota.t === 'registrar') rasc = novoRasc(); } pilha = []; ir({ t: d.v }, false); },
  voltar: () => { if (rota.t === 'registrar') { rasc = novoRasc(); achados = null; } voltar(); },
  abrir: d => ir({ t: 'livro', id: d.id }), lista: d => { busca = ''; ir({ t: 'lista', s: d.v }); }, ajustes: () => ir({ t: 'ajustes' }),
  buscar: procurar, guardar, semcapa: () => { lerCampos(); rasc.capa = ''; desenhar(); },
  usar: d => { lerCampos(); Object.assign(rasc, achados[d.i], { paginas: String(achados[d.i].paginas) }); achados = null; desenhar(); $('#paginas').scrollIntoView({ block: 'center' }); },
  repetir: () => { lerCampos(); incluir(L.criarLivro({ ...rasc, fim: { hoje: L.hoje(), data: rasc.data, nao: null }[rasc.quando] })); },
  editar: d => { const l = livro(d.id); rasc = { ...novoRasc(), titulo: l.titulo, autor: l.autor, paginas: l.paginas || '', capa: l.capa }; achados = null; ir({ t: 'registrar', id: l.id }); },
  atualizar: d => folhaAtualizar(d.id), reagir: d => { pegaFolha(); F.reacoes = L.alternarReacao(F.reacoes, d.v); pintaAtualizar(); }, todas: () => { pegaFolha(); F.todas = true; pintaAtualizar(); },
  repintar: () => pintaAtualizar(), salvarleitura: salvarLeitura, fechar: fecharFolha,
  terminei: d => { if (trocar(L.mudarStatus(livro(d.id), 'lido'))) { ir({ t: 'livro', id: d.id }, rota.t !== 'livro'); folhaNota(d.id); } },
  status: d => { const id = rota.id; if (!trocar(L.mudarStatus(livro(id), d.v))) return; desenhar(); if (d.v === 'lido') folhaNota(id); else avisar(d.v === 'lendo' ? 'Boa leitura!' : 'Foi para Abandonados.'); },
  nota: () => folhaNota(rota.id),
  salvarnota: () => { pegaFolha(); if (trocar({ ...livro(F.id), nota: F.nota, resenha: F.resenha.trim() })) { fecharFolha(); desenhar(); avisar('Salvo!'); } },
  apagar: () => abrirFolha(`<h2>Apagar ${e(livro(rota.id).titulo)}?</h2><p>A nota, as reações e os comentários somem junto. Não dá para desfazer.</p><button class="b" data-a="apagarsim">Apagar</button><button class="b s" data-a="fechar">Cancelar</button>`),
  apagarsim: () => { if (gravar({ ...S, livros: S.livros.filter(l => l.id !== rota.id) })) { fecharFolha(); voltar(); avisar('Livro apagado.'); } },
  ano: d => { anoVisto = Math.min(ano() + 1, anoVisto + Number(d.v)); desenhar(); }, meta: d => poeMeta((S.metas[anoVisto] || 0) + Number(d.v)), copia,
};
document.addEventListener('click', ev => {
  if (ev.target === folha) return; // toque fora não fecha: evita perder o que foi escrito
  const s = ev.target.closest('[data-seg]');
  if (s) { if (s.dataset.seg === 'tema') { gravar({ ...S, tema: s.dataset.v }); tema(); } else { lerCampos(); rasc[s.dataset.seg] = s.dataset.v; } return desenhar(); }
  const b = ev.target.closest('[data-a]'); if (b) A[b.dataset.a](b.dataset);
});
document.addEventListener('input', ev => {
  if (ev.target.id === 'fnota') { F.nota = L.nota(ev.target.value); verNota(); }
  if (ev.target.id === 'filtro') { busca = ev.target.value; const x = document.createElement('div'); x.innerHTML = lista(); $('#itens').replaceWith(x.querySelector('#itens')); }
});
document.addEventListener('change', ev => {
  const f = ev.target.files?.[0];
  if (ev.target.id === 'foto' && f) fotoCapa(f);
  if (ev.target.id === 'trazer' && f) trazer(f);
  if (ev.target.id === 'meta') poeMeta(L.inteiro(ev.target.value, 999));
});
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'titulo' && !rota.id) { ev.preventDefault(); ev.target.blur(); procurar(); } });

tema(); desenhar();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
