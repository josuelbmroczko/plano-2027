// GET: situação do servidor. POST { usuario, senha }: entra. DELETE: sai.
import { json, faltando, quem, pushConfigurado, senhaCerta, senhaCurta, cookieSessao, planilha, senhaConfere, travado, errou } from './_lib/servidor.js';

export async function GET(request) {
  const falta = faltando();
  const jogador = quem(request);
  return json({
    configurado: !falta.length, faltando: falta, logado: !!jogador, jogador,
    push: jogador && pushConfigurado() ? process.env.VAPID_PUBLIC_KEY.trim() : null,
    planilha: jogador === 'dono' ? process.env.SHEETS_LINK || '' : '',
  });
}

export async function POST(request) {
  if (faltando().length) return json({ ok: false, error: `Faltam variáveis na Vercel: ${faltando().join(', ')}.` }, 503);
  if (senhaCurta()) return json({ ok: false, error: 'APP_SENHA precisa ter pelo menos 10 caracteres. Troque na Vercel e publique de novo.' }, 503);
  const corpo = await request.json().catch(() => ({}));
  const senha = String(corpo.senha || '').slice(0, 200), usuario = String(corpo.usuario || '').trim().toLowerCase().slice(0, 40);
  const dono = ['', 'dono', 'plano-2027'].includes(usuario), nome = dono ? 'dono' : usuario;
  if (travado(nome)) return json({ ok: false, error: 'Muitas tentativas. Espere 10 minutos.' }, 429);

  let id = 'dono', certa;
  if (dono) certa = senhaCerta(senha);
  else {
    const r = await planilha('credencial', { usuario });
    if (!r.ok) return json(r, 502);
    id = r.data.id;
    certa = await senhaConfere(senha, r.data.senha);
  }
  if (!certa) {
    await errou(nome);
    return json({ ok: false, error: 'Usuário ou senha errada.' }, 401);
  }
  return json({ ok: true }, 200, { 'Set-Cookie': cookieSessao(request, id) });
}

export async function DELETE(request) {
  return json({ ok: true }, 200, { 'Set-Cookie': cookieSessao(request, '', true) });
}
