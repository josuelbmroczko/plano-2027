// Ponte entre o app e a planilha. O token do Google nunca chega ao celular.
import { json, quem, planilha, agoraSP } from './_lib/servidor.js';
import { abrirSala } from '../js/amigo.js';
import { placar } from '../js/jogo.js';

// Devolvem senha protegida ou endereço de aparelho: só o servidor usa
const INTERNAS = ['credencial', 'aceitarConvite', 'cutucar'];

export async function POST(request) {
  const jogador = quem(request);
  if (!jogador) return json({ ok: false, code: 'LOGIN', error: 'Entre com a sua senha para continuar.' }, 401);
  const { action, payload } = await request.json().catch(() => ({}));
  if (typeof action !== 'string' || INTERNAS.includes(action)) return json({ ok: false, error: 'Pedido inválido.' }, 400);
  const r = await planilha(action, payload, jogador);
  if (r.ok && r.data?.sala) {
    // Os registros de cada um param aqui: para o celular vão só os pontos
    r.data.placar = placar(abrirSala(r.data.sala), agoraSP().data);
    delete r.data.sala;
  }
  return json(r);
}
