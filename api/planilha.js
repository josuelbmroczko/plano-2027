// Ponte entre o app e a planilha. O token do Google nunca chega ao celular.
import { json, logado, planilha } from './_lib/servidor.js';

export async function POST(request) {
  if (!logado(request)) return json({ ok: false, code: 'LOGIN', error: 'Entre com a sua senha para continuar.' }, 401);
  const { action, payload } = await request.json().catch(() => ({}));
  if (typeof action !== 'string') return json({ ok: false, error: 'Pedido inválido.' }, 400);
  return json(await planilha(action, payload));
}
