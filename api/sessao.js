// GET: situação do servidor. POST { senha }: entra. DELETE: sai.
import { json, faltando, logado, pushConfigurado, senhaCerta, senhaCurta, cookieSessao } from './_lib/servidor.js';

const tentativas = [];

export async function GET(request) {
  const falta = faltando();
  const dentro = logado(request);
  return json({
    configurado: !falta.length, faltando: falta, logado: dentro,
    push: dentro && pushConfigurado() ? process.env.VAPID_PUBLIC_KEY.trim() : null,
    planilha: dentro ? process.env.SHEETS_LINK || '' : '',
  });
}

export async function POST(request) {
  if (faltando().length) return json({ ok: false, error: `Faltam variáveis na Vercel: ${faltando().join(', ')}.` }, 503);
  if (senhaCurta()) return json({ ok: false, error: 'APP_SENHA precisa ter pelo menos 10 caracteres. Troque na Vercel e publique de novo.' }, 503);
  const agora = Date.now();
  while (tentativas.length && agora - tentativas[0] > 600000) tentativas.shift();
  if (tentativas.length >= 10) return json({ ok: false, error: 'Muitas tentativas. Espere 10 minutos.' }, 429);
  const { senha } = await request.json().catch(() => ({}));
  if (!senhaCerta(senha || '')) {
    tentativas.push(agora);
    await new Promise((r) => setTimeout(r, 800));
    return json({ ok: false, error: 'Senha errada.' }, 401);
  }
  return json({ ok: true }, 200, { 'Set-Cookie': cookieSessao(request) });
}

export async function DELETE(request) {
  return json({ ok: true }, 200, { 'Set-Cookie': cookieSessao(request, true) });
}
