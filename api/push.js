// Liga, desliga e testa os avisos deste aparelho.
import { json, logado, planilha, pushConfigurado, inscricaoValida, enviarPush, enderecoApp } from './_lib/servidor.js';

export async function POST(request) {
  if (!logado(request)) return json({ ok: false, code: 'LOGIN', error: 'Entre com a sua senha para continuar.' }, 401);
  if (!pushConfigurado()) return json({ ok: false, error: 'Faltam VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY na Vercel.' }, 503);
  const { acao, inscricao } = await request.json().catch(() => ({}));
  if (!inscricaoValida(inscricao)) return json({ ok: false, error: 'Inscrição de avisos inválida.' }, 400);

  if (acao === 'assinar') return json(await planilha('salvarInscricao', { inscricao, appUrl: enderecoApp(request) }));
  if (acao === 'cancelar') return json(await planilha('removerInscricao', { endpoint: inscricao.endpoint }));
  if (acao === 'teste') {
    const r = await enviarPush(request, inscricao, { id: 'teste', titulo: 'Avisos funcionando', corpo: 'É assim que o app vai te chamar.', url: '/#/rotina' });
    return r === 'ok' ? json({ ok: true, data: {} }) : json({ ok: false, error: 'O aviso não saiu. Desligue e ligue os avisos de novo.' });
  }
  return json({ ok: false, error: 'Ação desconhecida.' }, 400);
}
