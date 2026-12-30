// Conversa com a nuvem (Supabase). A chave abaixo é pública de propósito:
// quem protege os livros é a regra do banco, que só libera as linhas da própria pessoa.
const URL_ = 'https://thrjjxtilmfpejqooqvo.supabase.co';
const CHAVE = 'sb_publishable_7qEPGT9s7ML_tEm17flClA_eBahG8Et';
const GUARDA = 'estante-sessao-v1';

let sessao = null;
try { sessao = JSON.parse(localStorage.getItem(GUARDA)); } catch { /* sem sessão */ }
function guardar(s) {
  sessao = s;
  if (s) localStorage.setItem(GUARDA, JSON.stringify(s)); else localStorage.removeItem(GUARDA);
}
const deResposta = r => ({ token: r.access_token, renova: r.refresh_token, vence: Date.now() + (r.expires_in - 60) * 1000, id: r.user.id, email: r.user.email });
export const usuario = () => sessao && { id: sessao.id, email: sessao.email };

export class Falha extends Error { constructor(cod, status) { super(cod); this.cod = cod; this.status = status; } }

async function pede(caminho, { metodo = 'POST', corpo, token, extra = {} } = {}) {
  let r;
  try {
    r = await fetch(URL_ + caminho, { method: metodo, signal: AbortSignal.timeout(20000), body: corpo === undefined ? undefined : JSON.stringify(corpo),
      headers: { apikey: CHAVE, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra } });
  } catch { throw new Falha('sem_internet', 0); }
  const t = await r.text(); let d = null; try { d = t ? JSON.parse(t) : null; } catch { /* resposta sem JSON */ }
  if (!r.ok) throw new Falha(d?.error_code || d?.code || 'erro', r.status);
  return d;
}

export async function entrar(email, password) { guardar(deResposta(await pede('/auth/v1/token?grant_type=password', { corpo: { email, password } }))); }
export async function criar(email, password) {
  const r = await pede(`/auth/v1/signup?redirect_to=${encodeURIComponent(aqui())}`, { corpo: { email, password } });
  if (!r.access_token) return 'confirmar';
  guardar(deResposta(r)); return 'ok';
}
const aqui = () => location.origin + location.pathname;
export const esqueci = email => pede(`/auth/v1/recover?redirect_to=${encodeURIComponent(aqui())}`, { corpo: { email } });
export async function sair() { try { await pede('/auth/v1/logout?scope=local', { token: await token() }); } catch { /* sai deste aparelho mesmo assim */ } guardar(null); }
export async function novaSenha(password) { await pede('/auth/v1/user', { metodo: 'PUT', corpo: { password }, token: await token() }); }
export async function apagarConta() { await pede('/rest/v1/rpc/apagar_minha_conta', { corpo: {}, token: await token() }); guardar(null); }

let renovando = null;
async function token() {
  if (!sessao) throw new Falha('sem_login', 401);
  if (Date.now() < sessao.vence) return sessao.token;
  renovando ||= (async () => {
    try { guardar(deResposta(await pede('/auth/v1/token?grant_type=refresh_token', { corpo: { refresh_token: sessao.renova } }))); }
    catch (x) { if ([400, 401, 403].includes(x.status)) { guardar(null); throw new Falha('sem_login', 401); } throw x; }
    finally { renovando = null; }
  })();
  await renovando; return sessao.token;
}

// Link do e-mail (confirmar conta ou trocar senha) volta com os dados depois do #
export async function lerLink() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (!h.get('access_token') && !h.get('error_code')) return null;
  history.replaceState(null, '', location.pathname);
  if (h.get('error_code')) return 'vencido';
  const user = await pede('/auth/v1/user', { metodo: 'GET', token: h.get('access_token') });
  guardar(deResposta({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_in: Number(h.get('expires_in')) || 3600, user }));
  return h.get('type') === 'recovery' ? 'senha' : 'entrou';
}

export async function indice() {
  const o = {};
  for (let de = 0; ; de += 1000) {
    const p = await pede(`/rest/v1/livros?select=id,mod&order=id&limit=1000&offset=${de}`, { metodo: 'GET', token: await token() });
    p.forEach(x => { o[x.id] = x.mod; });
    if (p.length < 1000) return o;
  }
}
export async function baixar(ids) {
  const o = [];
  for (let i = 0; i < ids.length; i += 40) {
    const lista = encodeURIComponent(ids.slice(i, i + 40).map(x => `"${x.replace(/["\\]/g, '')}"`).join(','));
    o.push(...await pede(`/rest/v1/livros?select=id,mod,apagado,dados&id=in.(${lista})`, { metodo: 'GET', token: await token() }));
  }
  return o;
}
const SOBE = { Prefer: 'resolution=merge-duplicates,return=minimal' };
export async function subir(linhas) {
  for (let i = 0; i < linhas.length; i += 40) await pede('/rest/v1/livros?on_conflict=user_id,id', { corpo: linhas.slice(i, i + 40), token: await token(), extra: SOBE });
}
export const lerAjuste = async () => (await pede('/rest/v1/ajustes?select=mod,metas', { metodo: 'GET', token: await token() }))[0] || null;
export const subirAjuste = async a => pede('/rest/v1/ajustes?on_conflict=user_id', { corpo: a, token: await token(), extra: SOBE });
