import * as L from './logica.js';
import { REACOES } from './reacoes.js';
import * as N from './nuvem.js';
import * as I from './stories.js';

const CHAVE = 'estante-leitura-v1';
const $ = s => document.querySelector(s);
const tela = $('#tela'), nav = $('#nav'), folha = $('#folha');
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- dados ----------
let S = L.vazio();
try { const g = JSON.parse(localStorage.getItem(CHAVE)); if (g && Array.isArray(g.livros)) S = { ...S, ...g }; }
catch { setTimeout(() => avisar('Não consegui ler os livros guardados.'), 300); }
function gravar(novo) { if (!guardarAqui(L.marcar(S, novo))) return false; agendar(); setTimeout(colorir, 50); return true; }
function guardarAqui(novo) {
  try { localStorage.setItem(CHAVE, JSON.stringify(novo)); S = novo; navigator.storage?.persist?.(); return true; }
  catch { avisar('Não consegui salvar: a memória do app está cheia.'); return false; }
}
const livro = id => S.livros.find(l => l.id === id);
const trocar = l => gravar({ ...S, livros: S.livros.map(x => x.id === l.id ? l : x) });
let tAviso;
function avisar(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('on'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('on'), 2800); }

// ---------- nuvem ----------
// O login só aparece neste computador até ser liberado para o link.
const LOGIN = ['localhost', '127.0.0.1'].includes(location.hostname);
let nuvem = '', rodando = null, tSinc, tenta = 0;
function agendar(ms = 1500) { if (!N.usuario()) return; clearTimeout(tSinc); tSinc = setTimeout(sincronizar, ms); }
function estadoNuvem(t) { nuvem = t; const c = $('#nuvem'); if (c) c.textContent = t; }
// Cada conta tem os próprios livros neste aparelho: nunca misturar duas pessoas.
function assumir() {
  const u = N.usuario(); if (!u || S.dono === u.id) return true;
  if (!S.dono) return guardarAqui({ ...S, dono: u.id });
  try {
    localStorage.setItem(`${CHAVE}-${S.dono}`, JSON.stringify(S));
    const g = JSON.parse(localStorage.getItem(`${CHAVE}-${u.id}`));
    if (!guardarAqui({ ...L.vazio(), tema: S.tema, ...g, dono: u.id })) return false;
    localStorage.removeItem(`${CHAVE}-${u.id}`); return true;
  } catch { avisar('Não consegui trocar de conta neste aparelho.'); return false; }
}
function sincronizar() { return rodando ||= fazerSinc().finally(() => { rodando = null; }); }
async function fazerSinc() {
  const u = N.usuario(); if (!u || !assumir()) return false;
  estadoNuvem('Salvando na nuvem...');
  try {
    const [ind, aj] = await Promise.all([N.indice(), N.lerAjuste()]);
    const temos = Object.fromEntries([...S.livros.map(l => [l.id, l.mod || 1]), ...Object.entries(S.apagados || {})]);
    const linhas = await N.baixar(Object.keys(ind).filter(id => ind[id] > (temos[id] || 0)));
    if (N.usuario()?.id !== u.id || S.dono !== u.id) return false;
    const antes = S, novo = L.mesclar(S, linhas, aj);
    if (linhas.length || novo.metas !== antes.metas) { if (!guardarAqui(novo)) { estadoNuvem('A memória do app está cheia.'); return false; } if (['estante', 'lista', 'metas'].includes(rota.t) && !folha.open && !tela.contains(document.activeElement?.closest('input'))) desenhar(); }
    const sobe = L.pendentes(S, ind), metas = S.metas, metasMod = S.metasMod || (Object.keys(metas).length ? 1 : 0);
    if (sobe.length) await N.subir(sobe);
    if (metasMod > (aj?.mod || 0)) await N.subirAjuste({ mod: metasMod, metas });
    tenta = 0;
    // mudou alguma coisa enquanto subia? passa de novo
    const foi = { ...ind, ...Object.fromEntries(sobe.map(x => [x.id, x.mod])) };
    if (L.pendentes(S, foi).length || (S.metasMod || 0) > Math.max(metasMod, aj?.mod || 0)) { agendar(); return false; }
    estadoNuvem('Tudo salvo na nuvem.'); return true;
  } catch (x) {
    if (x.cod === 'sem_login') { estadoNuvem(''); avisar('Entre de novo na sua conta para salvar na nuvem.'); if (rota.t === 'ajustes') desenhar(); }
    else { estadoNuvem(x.cod === 'sem_internet' ? 'Sem internet. Vou salvar na nuvem quando ela voltar.' : 'A nuvem não respondeu. Vou tentar de novo.'); agendar(Math.min(300000, 15000 * 2 ** tenta++)); }
    return false;
  }
}
addEventListener('online', () => agendar(300));
document.addEventListener('visibilitychange', () => { if (!document.hidden) agendar(300); else if (N.usuario()) sincronizar(); });

// ---------- desenhos ----------
const svg = d => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const IC = { estante: 'M4 4h4v16H4zM10 4h4v16h-4zM16 5l4-1 3 15-4 1z', registrar: 'M12 4v16M4 12h16', metas: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  volta: 'M20 12H4M11 5l-7 7 7 7', ajustes: 'M4 7h8M20 7h.1M4 17h.1M12 17h8M16 4.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM8 14.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z' };
const rx = n => REACOES[n] ? `<svg aria-hidden="true" viewBox="0 0 48 48">${REACOES[n]}</svg>` : '';
const P = I.ESTRELA;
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
const capa = (l, w) => { const u = urlCapa(l.capa); return `<div class="capa" style="width:${w}px"><span>${e(l.titulo)}</span>${u ? `<img src="${e(u)}" alt="" ${u.includes('covers.openlibrary.org') ? 'crossorigin="anonymous"' : ''} onerror="this.remove()">` : ''}</div>`; };
const barra = p => `<div class="bar" role="img" aria-label="${p}%"><i style="width:${p}%"></i></div>`;
const seg = (nome, ops, v, c = '') => `<div class="seg ${c}" role="group">${ops.map(([k, t]) => `<button type="button" data-seg="${nome}" data-v="${k}" aria-pressed="${k === v}">${t}</button>`).join('')}</div>`;
const NOMES = { '#0B1B33': 'azul escuro', '#1558C0': 'azul', '#B3261E': 'vermelho', '#2E7D4F': 'verde', '#F2C14E': 'amarelo', '#E58FB1': 'rosa', '#FFFFFF': 'branco', '#8FBDEB': 'azul claro' };
const cores = (nome, v, ops) => `<div class="cores" role="group">${ops.map(c => `<button type="button" data-a="cor" data-n="${nome}" data-v="${c}" aria-label="${NOMES[c]}" aria-pressed="${c.toLowerCase() === v.toLowerCase()}" style="background:${c}"></button>`).join('')}<label class="outra">Outra<input type="color" data-n="${nome}" value="${v}"></label></div>`;
function poeCor(n, v) { if (n === 'corlomb') { lerCampos(); rasc.cor = v; desenhar(); } else mudaImg(n, v); }
const milhar = n => n.toLocaleString('pt-BR');
const dataBR = d => d ? d.split('-').reverse().join('/') : '';
const topo = (t, dir = '') => `<div class="row"><button class="ic" data-a="voltar" aria-label="Voltar">${svg(IC.volta)}</button><h1 class="g">${t}</h1>${dir}</div>`;

// ---------- telas ----------
const ano = () => new Date().getFullYear();
let rota = { t: 'estante' }, pilha = [], anoVisto = ano(), busca = '';

function ir(r, guarda = true) { if (guarda) pilha.push(rota); rota = r; desenhar(); scrollTo(0, 0); tela.focus({ preventScroll: true }); }
function voltar() { rota = pilha.pop() || { t: 'estante' }; desenhar(); scrollTo(0, 0); }

function desenhar() {
  const T = { estante, registrar, livro: telaLivro, metas, ajustes, lista, conta, senha, imagem };
  tela.innerHTML = T[rota.t]();
  if (rota.t === 'imagem') pintaImg();
  nav.innerHTML = [['estante', 'Estante'], ['registrar', 'Registrar'], ['metas', 'Metas']].map(([k, n]) => `<button data-a="aba" data-v="${k}" ${rota.t === k ? 'aria-current="page"' : ''}>${svg(IC[k])}${n}</button>`).join('');
}

const daEstante = s => S.livros.filter(l => l.status === s).sort((a, b) => (b.fim || b.criado).localeCompare(a.fim || a.criado));

function lombada(l) {
  const b = L.lombada(l), claras = document.documentElement.dataset.tema === 'escuro' ? [1, 3, 5] : [3, 5];
  const escura = l.cor ? L.clara(l.cor) : claras.includes(b.cor);
  return `<button class="lomb" data-a="abrir" data-id="${l.id}" aria-label="${e(l.titulo)}" style="width:${b.largura}px;height:${b.altura}px;color:${escura ? '#0B1B33' : '#fff'};background:linear-gradient(90deg,rgba(0,0,0,.28),rgba(255,255,255,.2) 22%,transparent 55%,rgba(0,0,0,.24)),${l.cor || `var(--s${b.cor})`}"><span>${e(l.titulo)}</span></button>`;
}
// Lê a cor da capa uma vez por livro. É só deste aparelho: não conta como mudança para a nuvem.
const semCor = new Set(); let colorindo = false;
async function lerCor(url) {
  const im = await I.carregar(url.replace(/(covers\.openlibrary\.org.*)-[ML]\.jpg/, '$1-S.jpg')); if (!im) return '';
  try { const c = document.createElement('canvas'); c.width = 30; c.height = 45; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 30, 45); return L.corDaCapa(x.getImageData(0, 0, 30, 45).data); } catch { return ''; }
}
async function colorir() {
  if (colorindo) return; colorindo = true; let mudou = false;
  try {
    for (;;) {
      const fila = S.livros.filter(l => !l.cor && urlCapa(l.capa) && !semCor.has(l.id + l.capa)).slice(0, 4); if (!fila.length) break;
      const cores = await Promise.all(fila.map(l => lerCor(l.capa))), mapa = new Map();
      fila.forEach((l, i) => { if (cores[i]) mapa.set(l.id, [l.capa, cores[i]]); else semCor.add(l.id + l.capa); });
      if (mapa.size) { if (!guardarAqui({ ...S, livros: S.livros.map(l => mapa.has(l.id) && !l.cor && l.capa === mapa.get(l.id)[0] ? { ...l, cor: mapa.get(l.id)[1], corManual: false } : l) })) break; mudou = true; }
    }
  } finally { colorindo = false; }
  if (mudou && rota.t === 'estante' && !folha.open) desenhar();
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
const novoRasc = () => ({ titulo: '', autor: '', paginas: '', capa: '', status: 'lido', quando: 'hoje', data: L.hoje(), cor: '' });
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
  ${ed ? `<div class="col"><b>Cor da lombada</b>${seg('lomb', [['', 'Da capa'], ['m', 'Eu escolho']], rasc.cor ? 'm' : '')}${rasc.cor ? cores('corlomb', rasc.cor, ['#0B1B33', '#1558C0', '#B3261E', '#2E7D4F', '#F2C14E', '#E58FB1']) : ''}</div>` : `<div class="col"><b>Você já leu?</b>${seg('status', [['lido', 'Já li'], ['quero', 'Ainda não li'], ['lendo', 'Estou lendo'], ['abandonado', 'Abandonei']], rasc.status)}</div>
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
    if (rasc.cor) { n.cor = rasc.cor; n.corManual = true; } else if (l.corManual || l.capa !== n.capa) { delete n.cor; delete n.corManual; semCor.clear(); }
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
  <button class="b s" data-a="imagem" data-id="${l.id}">Criar imagem para os stories</button>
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

// ---------- imagem para os stories ----------
let rxImg = null, pronta = null, vezImg = 0, tImg, capas = {};
const op = () => ({ ...I.PADRAO, ...S.img });
function mudaImg(k, v) { guardarAqui({ ...S, img: { ...op(), [k]: v } }); pintaOpcoes(); pintaImg(); }
function imagem() {
  const l = livro(rota.id); if (!l) return topo('Livro não encontrado'); rxImg ||= L.maisSentidas(l);
  return `${topo('Criar imagem')}<div class="palco"><canvas id="cv" role="img" aria-label="Prévia da imagem"></canvas></div><button class="b w" id="mandar" data-a="mandar" disabled>Salvar ou postar</button><div class="col" id="opcoes" style="gap:18px">${opcoes()}</div>`;
}
const chave = (k, n, o) => `<button type="button" class="chave" role="switch" aria-checked="${!!o[k]}" data-a="chave" data-v="${k}"><span class="g">${n}</span><i></i></button>`;
function opcoes() {
  const o = op(), l = livro(rota.id), bl = (t, h) => `<div class="col"><b>${t}</b>${h}</div>`;
  return `${bl('Tipo', seg('img-tipo', [['story', 'Story'], ['mini', 'Miniatura']], o.tipo))}
  ${o.tipo === 'story' ? bl('Modelo', seg('img-modelo', I.MODELOS, o.modelo)) : ''}
  ${bl('Fundo', seg('img-fundo', [['capa', 'Capa'], ['cor', 'Cor'], ['nada', 'Sem fundo']], o.fundo, 't3'))}
  ${o.fundo === 'capa' ? `<label class="f">Desfoque da capa<input type="range" id="desfoque" min="0" max="100" value="${o.desfoque}"></label>` : ''}
  ${o.fundo === 'cor' ? bl('Cor do fundo', cores('corFundo', o.corFundo, ['#1558C0', '#0B1B33', '#8FBDEB', '#E58FB1', '#F2C14E'])) : ''}
  ${o.tipo === 'story' && o.modelo === 'recibo' ? '' : bl('Cor do título', cores('corTitulo', o.corTitulo, ['#FFFFFF', '#0B1B33', '#8FBDEB', '#F2C14E']))}
  <div class="card">${[['capa', 'Capa do livro'], ['titulo', 'Título e autor'], ['progresso', 'Progresso da leitura'], ['reacoes', 'Reações'], ['estrelas', l.nota === null ? 'Estrelas (dê uma nota antes)' : 'Estrelas'], ['redonda', 'Cantos arredondados'], ['borda', 'Borda colorida']].map(([k, n]) => chave(k, n, o)).join('')}</div>
  ${o.borda ? bl('Cor da borda', cores('corBorda', o.corBorda, ['#8FBDEB', '#1558C0', '#0B1B33', '#FFFFFF', '#F2C14E'])) : ''}
  ${o.reacoes && !(o.tipo === 'story' && o.modelo === 'montanha') ? `<div class="col"><div class="row"><b class="g">Reações da imagem</b><span class="mut">${rxImg.length} de ${L.MAX_REACOES}</span></div><div class="grade">${Object.keys(REACOES).map(n => { const on = rxImg.includes(n); return `<button class="rx" data-a="rximg" data-v="${n}" aria-pressed="${on}" ${!on && rxImg.length >= L.MAX_REACOES ? 'disabled' : ''}>${rx(n)}${n}</button>`; }).join('')}</div></div>` : ''}`;
}
function pintaOpcoes() { const c = $('#opcoes'); if (c) c.innerHTML = opcoes(); }
function pintaImg() {
  pronta = null; const b = $('#mandar'); if (b) b.disabled = true; const n = ++vezImg; clearTimeout(tImg);
  tImg = setTimeout(async () => {
    const l = livro(rota.id); if (!l || rota.t !== 'imagem') return;
    const u = urlCapa(l.capa).replace(/(covers\.openlibrary\.org.*)-[SM]\.jpg/, '$1-L.jpg');
    try {
      const im = u ? await (capas[u] ||= I.carregar(u)) : null; if (u && !im) delete capas[u];
      const c = document.createElement('canvas'); await I.desenharImagem(c, l, op(), rxImg, im, fonte());
      const blob = await new Promise(r => c.toBlob(r, 'image/png')); const v = $('#cv'); if (n !== vezImg || !v || !blob) return;
      v.width = c.width; v.height = c.height; v.getContext('2d').drawImage(c, 0, 0); v.parentElement.classList.toggle('vazado', op().fundo === 'nada' || op().redonda);
      pronta = new File([blob], `leitura-${op().tipo}.png`, { type: 'image/png' }); $('#mandar').disabled = false;
      if (u && !im) avisar('Não consegui usar a capa deste livro na imagem.');
    } catch { avisar('Não consegui criar a imagem.'); }
  }, 60);
}
// a imagem já está pronta antes do toque: o iPhone só abre o compartilhar na hora do toque
async function mandarImg() {
  if (!pronta) return;
  try {
    if (navigator.canShare?.({ files: [pronta] }) && /iPhone|iPad|Android/.test(navigator.userAgent)) await navigator.share({ files: [pronta] });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(pronta); a.download = pronta.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  } catch (x) { if (x.name !== 'AbortError') avisar('Não consegui compartilhar a imagem.'); }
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
  return `${topo('Ajustes')}<div class="card col"><h2>Aparência</h2>${seg('tema', [['claro', 'Clara'], ['escuro', 'Noite'], ['auto', 'Do iPhone']], S.tema, 't3')}<h2>Letra</h2><div class="seg" role="group">${Object.entries(FONTES).map(([k, f]) => `<button type="button" data-a="fonte" data-v="${k}" aria-pressed="${k === (S.fonte || 'redonda')}" style="font-family:${f.titulo.replace(/"/g, "'")};font-size:18px">${f.nome}</button>`).join('')}</div></div>
  ${cartaoConta()}
  <div class="card col"><h2>Cópia de segurança</h2><p>${N.usuario() ? 'Seus livros estão na nuvem. Se quiser, guarde também uma cópia em arquivo.' : 'Sem conta, seus livros ficam guardados só neste aparelho. Salve uma cópia de vez em quando para não perder nada.'}</p><p class="mut p">${S.ultimaCopia ? `Última cópia: ${dataBR(S.ultimaCopia)}` : 'Você ainda não salvou nenhuma cópia.'}</p><button class="b" data-a="copia">Salvar uma cópia</button><label class="b s row" style="justify-content:center;cursor:pointer">Trazer livros de uma cópia<input type="file" id="trazer" accept=".json,application/json" hidden></label></div>
  <p class="mut p">Busca de livros: Open Library e Google Livros.</p>`;
}
function cartaoConta() {
  if (!LOGIN) return '';
  const u = N.usuario();
  if (!u) return '<div class="card hi col"><h2>Salvar na nuvem</h2><p>Com uma conta, você não perde seus livros se trocar de celular.</p><button class="b" data-a="conta">Entrar ou criar conta</button></div>';
  return `<div class="card col"><h2>Minha conta</h2><p style="overflow-wrap:anywhere">${e(u.email)}</p><p class="mut p" id="nuvem" role="status">${e(nuvem)}</p><button class="b s" data-a="sinc">Salvar na nuvem agora</button><button class="b s" data-a="sair">Sair da conta</button><button class="lk" data-a="apagarconta">Apagar minha conta</button></div>`;
}
let modo = 'entrar', emailConta = '', ocupado = false;
function conta() {
  const novo = modo === 'criar';
  return `${topo('Minha conta')}${seg('modo', [['entrar', 'Já tenho conta'], ['criar', 'Criar conta']], modo)}
  <form id="fconta" class="col" style="gap:16px"><label class="f">E-mail<input type="email" id="email" name="email" autocomplete="username" autocapitalize="none" spellcheck="false" required value="${e(emailConta)}"></label>
  <label class="f">Senha<input type="password" id="senha1" name="password" autocomplete="${novo ? 'new-password' : 'current-password'}" minlength="${novo ? 8 : 1}" required></label>
  ${novo ? '<p class="mut p">Use pelo menos 8 caracteres e não repita a senha do e-mail.</p>' : ''}
  <button class="b w" ${ocupado ? 'disabled' : ''}>${ocupado ? 'Um instante...' : novo ? 'Criar conta' : 'Entrar'}</button></form>
  ${novo ? '' : '<button class="lk" data-a="esqueci">Esqueci a senha</button>'}
  ${S.livros.length && !S.dono ? '<p class="mut p">Os livros que já estão neste aparelho vão para a sua conta.</p>' : ''}`;
}
const senha = () => `<h1>Nova senha</h1><form id="fsenha" class="col" style="gap:16px"><label class="f">Escolha uma nova senha<input type="password" id="senha2" autocomplete="new-password" minlength="8" required></label><button class="b w">Salvar senha</button></form>`;
const ERROS = { sem_internet: 'Sem internet agora. Tente de novo daqui a pouco.', invalid_credentials: 'E-mail ou senha não conferem.', user_already_exists: 'Este e-mail já tem conta. Toque em Já tenho conta.', email_exists: 'Este e-mail já tem conta. Toque em Já tenho conta.',
  weak_password: 'Essa senha é fraca. Tente uma maior.', email_not_confirmed: 'Confirme o e-mail que mandamos antes de entrar.', email_address_invalid: 'Confira o e-mail.', validation_failed: 'Confira o e-mail.', same_password: 'Escolha uma senha diferente da atual.',
  over_email_send_rate_limit: 'Muitos e-mails enviados. Tente mais tarde.', over_request_rate_limit: 'Muitas tentativas. Espere um pouco.', email_address_not_authorized: 'Ainda não conseguimos mandar e-mail para esse endereço.' };
const erro = x => avisar(ERROS[x.cod] || 'Não deu certo. Tente de novo daqui a pouco.');
async function enviarConta() {
  if (ocupado) return;
  emailConta = $('#email').value.trim(); const s = $('#senha1').value, b = $('#fconta button'); ocupado = true; b.disabled = true; b.textContent = 'Um instante...';
  try {
    if (modo === 'criar') { if (await N.criar(emailConta, s) === 'confirmar') return abrirFolha('<h2>Confirme seu e-mail</h2><p>Mandamos um link para você. Depois de tocar nele, volte aqui e entre.</p><button class="b" data-a="fechar">Entendi</button>'); }
    else await N.entrar(emailConta, s);
    if (!assumir()) return;
    pilha = [{ t: 'estante' }]; ir({ t: 'ajustes' }, false); avisar('Você entrou!'); await sincronizar();
  } catch (x) { erro(x); }
  finally { ocupado = false; if (rota.t === 'conta') { b.disabled = false; b.textContent = modo === 'criar' ? 'Criar conta' : 'Entrar'; } }
}
async function sairConta() {
  // só limpa o aparelho depois de ter certeza de que está tudo na nuvem
  if (rodando) await rodando;
  if (!await sincronizar()) return avisar('Ainda não salvei tudo na nuvem. Tente sair quando a internet voltar.');
  clearTimeout(tSinc); await N.sair(); guardarAqui({ ...L.vazio(), tema: S.tema }); nuvem = ''; desenhar(); avisar('Você saiu da conta.');
}
async function apagarContaSim() {
  try { clearTimeout(tSinc); if (rodando) await rodando; await N.apagarConta(); const { dono, ...resto } = S; guardarAqui(resto); nuvem = ''; fecharFolha(); desenhar(); avisar('Conta apagada.'); }
  catch (x) { erro(x); }
}
async function copia() {
  const nome = `minha-estante-${L.hoje()}.json`, arq = new File([JSON.stringify({ ...S, ultimaCopia: L.hoje() }, null, 1)], nome, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [arq] }) && /iPhone|iPad/.test(navigator.userAgent)) await navigator.share({ files: [arq] });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(arq); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    guardarAqui({ ...S, ultimaCopia: L.hoje() }); desenhar();
  } catch (x) { if (x.name !== 'AbortError') avisar('Não consegui salvar a cópia.'); }
}
async function trazer(arq) {
  try { const { estado, novos } = L.juntarCopia(S, JSON.parse(await arq.text())); if (gravar(estado)) { desenhar(); avisar(novos === 1 ? '1 livro entrou na estante.' : `${novos} livros entraram na estante.`); } }
  catch { avisar('Este arquivo não é uma cópia do app.'); }
}
const escuro = matchMedia('(prefers-color-scheme: dark)');
const FONTES = {
  redonda: { nome: 'Redondinha', titulo: 'Fredoka, sans-serif', texto: 'Nunito, sans-serif' },
  livro: { nome: 'De livro', titulo: 'Lora, serif', texto: 'Lora, serif' },
  elegante: { nome: 'Elegante', titulo: '"Playfair Display", serif', texto: 'Nunito, sans-serif' },
  moderna: { nome: 'Moderna', titulo: 'Poppins, sans-serif', texto: 'Poppins, sans-serif' },
  mao: { nome: 'Feita à mão', titulo: '"Patrick Hand", cursive', texto: '"Patrick Hand", cursive' },
  maquina: { nome: 'Máquina', titulo: '"Courier Prime", monospace', texto: '"Courier Prime", monospace' },
};
const fonte = () => FONTES[S.fonte] || FONTES.redonda;
const poeFonte = () => { const r = document.documentElement.style; r.setProperty('--ft', fonte().titulo); r.setProperty('--fc', fonte().texto); };
const tema = () => { document.documentElement.dataset.tema = S.tema === 'escuro' || (S.tema === 'auto' && escuro.matches) ? 'escuro' : 'claro'; };
escuro.addEventListener('change', () => { tema(); if (rota.t === 'estante') desenhar(); });

// ---------- toques ----------
const A = {
  fonte: d => { guardarAqui({ ...S, fonte: d.v }); poeFonte(); desenhar(); }, cor: d => poeCor(d.n, d.v),
  imagem: d => { rxImg = null; ir({ t: 'imagem', id: d.id }); }, chave: d => mudaImg(d.v, !op()[d.v]), rximg: d => { rxImg = L.alternarReacao(rxImg, d.v); pintaOpcoes(); pintaImg(); }, mandar: mandarImg,
  conta: () => ir({ t: 'conta' }), sair: sairConta,
  sinc: async () => { if (await sincronizar()) avisar('Tudo salvo na nuvem.'); },
  esqueci: async () => { emailConta = $('#email').value.trim(); if (!emailConta) return avisar('Escreva seu e-mail primeiro.'); try { await N.esqueci(emailConta); avisar('Se esse e-mail tem conta, o link está a caminho.'); } catch (x) { erro(x); } },
  apagarconta: () => abrirFolha('<h2>Apagar sua conta?</h2><p>Seus livros saem da nuvem e não dá para desfazer. Os que estão neste aparelho continuam aqui.</p><button class="b" data-a="apagarcontasim">Apagar conta</button><button class="b s" data-a="fechar">Cancelar</button>'), apagarcontasim: apagarContaSim,
  aba: d => { if (rota.t === 'registrar') lerCampos(); if (d.v === 'registrar' && (rota.t !== 'registrar' || rota.id)) { if (rota.id && rota.t === 'registrar') rasc = novoRasc(); } pilha = []; ir({ t: d.v }, false); },
  voltar: () => { if (rota.t === 'registrar') { rasc = novoRasc(); achados = null; } voltar(); },
  abrir: d => ir({ t: 'livro', id: d.id }), lista: d => { busca = ''; ir({ t: 'lista', s: d.v }); }, ajustes: () => ir({ t: 'ajustes' }),
  buscar: procurar, guardar, semcapa: () => { lerCampos(); rasc.capa = ''; desenhar(); },
  usar: d => { lerCampos(); Object.assign(rasc, achados[d.i], { paginas: String(achados[d.i].paginas) }); achados = null; desenhar(); $('#paginas').scrollIntoView({ block: 'center' }); },
  repetir: () => { lerCampos(); incluir(L.criarLivro({ ...rasc, fim: { hoje: L.hoje(), data: rasc.data, nao: null }[rasc.quando] })); },
  editar: d => { const l = livro(d.id); rasc = { ...novoRasc(), titulo: l.titulo, autor: l.autor, paginas: l.paginas || '', capa: l.capa, cor: l.corManual ? l.cor : '' }; achados = null; ir({ t: 'registrar', id: l.id }); },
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
  if (s) { if (s.dataset.seg === 'tema') { guardarAqui({ ...S, tema: s.dataset.v }); tema(); } else if (s.dataset.seg === 'modo') { emailConta = $('#email').value; modo = s.dataset.v; } else if (s.dataset.seg === 'lomb') { lerCampos(); rasc.cor = s.dataset.v ? livro(rota.id).cor || '#1558C0' : ''; } else if (s.dataset.seg.startsWith('img-')) return mudaImg(s.dataset.seg.slice(4), s.dataset.v); else { lerCampos(); rasc[s.dataset.seg] = s.dataset.v; } return desenhar(); }
  const b = ev.target.closest('[data-a]'); if (b) A[b.dataset.a](b.dataset);
});
document.addEventListener('input', ev => {
  if (ev.target.id === 'desfoque') { S = { ...S, img: { ...op(), desfoque: Number(ev.target.value) } }; pintaImg(); }
  if (ev.target.id === 'fnota') { F.nota = L.nota(ev.target.value); verNota(); }
  if (ev.target.id === 'filtro') { busca = ev.target.value; const x = document.createElement('div'); x.innerHTML = lista(); $('#itens').replaceWith(x.querySelector('#itens')); }
});
document.addEventListener('change', ev => {
  const f = ev.target.files?.[0];
  if (ev.target.id === 'desfoque') guardarAqui(S);
  if (ev.target.type === 'color') poeCor(ev.target.dataset.n, ev.target.value);
  if (ev.target.id === 'foto' && f) fotoCapa(f);
  if (ev.target.id === 'trazer' && f) trazer(f);
  if (ev.target.id === 'meta') poeMeta(L.inteiro(ev.target.value, 999));
});
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'titulo' && !rota.id) { ev.preventDefault(); ev.target.blur(); procurar(); } });

document.addEventListener('submit', async ev => {
  ev.preventDefault();
  if (ev.target.id === 'fconta') enviarConta();
  if (ev.target.id === 'fsenha') try { await N.novaSenha($('#senha2').value); avisar('Senha trocada!'); pilha = []; ir({ t: 'estante' }, false); } catch (x) { erro(x); }
});

tema(); poeFonte(); desenhar();
if (LOGIN) N.lerLink().then(r => { if (r === 'senha') ir({ t: 'senha' }, false); if (r === 'vencido') avisar('Esse link venceu. Peça outro.'); if (r === 'entrou') avisar('E-mail confirmado!'); }).catch(erro).finally(() => agendar(200));
colorir();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
