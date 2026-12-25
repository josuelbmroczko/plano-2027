// Funções comuns do servidor. As chaves só existem aqui, nas variáveis de ambiente da Vercel.
import { createHmac, createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import webpush from 'web-push';

const env = (n) => (process.env[n] || '').trim();
const COOKIE = 'p27_sessao';
const DIAS = 180;

export function json(obj, status = 200, headers = {}) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } });
}

/** Nomes (nunca valores) das variáveis obrigatórias que faltam. */
export function faltando() {
  return ['SHEETS_URL', 'SHEETS_TOKEN', 'APP_SENHA'].filter((n) => !env(n));
}
export function pushConfigurado() {
  return !!(env('VAPID_PUBLIC_KEY') && env('VAPID_PRIVATE_KEY'));
}

/** Compara textos sem revelar pelo tempo de resposta onde eles diferem. */
export function igual(a, b) {
  const h = (s) => createHash('sha256').update(String(s)).digest();
  return timingSafeEqual(h(a), h(b));
}

/* ---------- Sessão ---------- */

// Trocar a senha ou o token derruba todas as sessões.
function assinar(txt) {
  return createHmac('sha256', `${env('APP_SENHA')}|${env('SHEETS_TOKEN')}`).update(txt).digest('base64url');
}
export function senhaCerta(s) {
  return !!env('APP_SENHA') && igual(s, env('APP_SENHA'));
}
export function senhaCurta() {
  return env('APP_SENHA').length < 10;
}
export function cookieSessao(request, jogador, sair = false) {
  const valor = sair ? '' : `${jogador}.${Date.now() + DIAS * 86400000}`;
  const seguro = new URL(request.url).hostname === 'localhost' ? '' : ' Secure;';
  return `${COOKIE}=${valor && `${valor}.${assinar(valor)}`}; Path=/; HttpOnly;${seguro} SameSite=Strict; Max-Age=${sair ? 0 : DIAS * 86400}`;
}
/** Quem está usando: 'dono', o id de um amigo, ou null sem login. */
export function quem(request) {
  if (faltando().length) return null;
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=(?:(dono|j_\\w+)\\.)?(\\d+)\\.([\\w-]+)`).exec(request.headers.get('cookie') || '');
  if (!m || Number(m[2]) <= Date.now()) return null;
  // Sem nome no cookie: sessão aberta antes de existirem amigos, que só podia ser do dono
  return igual(m[3], assinar(m[1] ? `${m[1]}.${m[2]}` : m[2])) ? m[1] || 'dono' : null;
}

/* ---------- Senha dos amigos ---------- */

const embaralhar = promisify(scrypt);
const VAZIA = `scrypt:${'0'.repeat(32)}:${'0'.repeat(128)}`; // usuário inexistente gasta o mesmo tempo

export async function protegerSenha(senha) {
  const sal = randomBytes(16).toString('hex');
  return `scrypt:${sal}:${(await embaralhar(senha, sal, 64)).toString('hex')}`;
}
export async function senhaConfere(senha, guardada) {
  const [, sal, h] = (guardada || VAZIA).split(':');
  const certa = igual((await embaralhar(String(senha), sal, 64)).toString('hex'), h);
  return !!guardada && certa;
}

const tentativas = new Map();
/** Trava depois de 10 erros em 10 minutos, separada para cada usuário. */
export function travado(nome) {
  const agora = Date.now();
  if (tentativas.size > 500) tentativas.clear();
  const l = (tentativas.get(nome) || []).filter((t) => agora - t < 600000);
  tentativas.set(nome, l);
  return l.length >= 10;
}
export async function errou(nome) {
  tentativas.get(nome)?.push(Date.now());
  await new Promise((r) => setTimeout(r, 800));
}

/* ---------- Planilha ---------- */

export async function planilha(action, payload = {}, jogador = 'dono') {
  let res;
  try {
    res = await fetch(env('SHEETS_URL'), {
      method: 'POST',
      body: JSON.stringify({ token: env('SHEETS_TOKEN'), jogador, action, payload }),
      signal: AbortSignal.timeout(50000),
    });
  } catch {
    return { ok: false, code: 'HTTP', error: 'O Google demorou para responder. Tente de novo.' };
  }
  if (!res.ok) return { ok: false, code: 'HTTP', error: `A planilha respondeu com erro ${res.status}.` };
  try {
    return await res.json();
  } catch {
    return { ok: false, code: 'URL', error: 'A planilha não respondeu em JSON. Confira SHEETS_URL na Vercel (termina em /exec) e o acesso "Qualquer pessoa".' };
  }
}

/* ---------- Avisos ---------- */

export function enderecoApp(request) {
  const prod = env('VERCEL_PROJECT_PRODUCTION_URL');
  return prod ? `https://${prod}` : new URL(request.url).origin;
}

export function inscricaoValida(i) {
  try {
    return new URL(i.endpoint).protocol === 'https:' && i.endpoint.length < 2000 && !!i.keys.p256dh && !!i.keys.auth;
  } catch {
    return false;
  }
}

/** Envia um aviso. Devolve 'ok', 'morta' (o aparelho cancelou) ou 'erro'. */
export async function enviarPush(request, inscricao, aviso) {
  const base = enderecoApp(request);
  try {
    await webpush.sendNotification(inscricao, JSON.stringify(aviso), {
      vapidDetails: {
        subject: env('VAPID_SUBJECT') || (base.startsWith('https:') ? base : 'https://example.com'),
        publicKey: env('VAPID_PUBLIC_KEY'), privateKey: env('VAPID_PRIVATE_KEY'),
      },
      TTL: 3600, urgency: 'high', timeout: 10000,
    });
    return 'ok';
  } catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) return 'morta';
    console.error('push falhou', e.statusCode || e.message);
    return 'erro';
  }
}

/** Data e minuto do dia em São Paulo (o servidor roda em UTC). */
export function agoraSP(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(d).map((x) => [x.type, x.value]));
  return { data: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}
