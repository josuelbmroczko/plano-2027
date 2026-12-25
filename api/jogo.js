// Convites e cutucões entre amigos.
import { json, quem, faltando, planilha, protegerSenha, cookieSessao, travado, errou, enviarPush, inscricaoValida, pushConfigurado, agoraSP } from './_lib/servidor.js';
import { CUTUCOES } from '../js/jogo.js';

export async function POST(request) {
  if (faltando().length) return json({ ok: false, error: 'O servidor ainda não está configurado.' }, 503);
  const p = await request.json().catch(() => ({}));
  if (p.acao === 'aceitar') return aceitar(request, p);
  const jogador = quem(request);
  if (!jogador) return json({ ok: false, code: 'LOGIN', error: 'Entre com a sua senha para continuar.' }, 401);
  if (p.acao === 'cutucar') return cutucar(request, p, jogador);
  return json({ ok: false, error: 'Ação desconhecida.' }, 400);
}

/** O amigo abriu o link do convite e escolheu usuário e senha. */
async function aceitar(request, p) {
  if (travado('convite')) return json({ ok: false, error: 'Muitas tentativas. Espere 10 minutos.' }, 429);
  const senha = String(p.senha || '');
  if (senha.length < 8 || senha.length > 200) return json({ ok: false, error: 'A senha precisa ter 8 caracteres ou mais.' }, 400);
  if (!/^[0-9a-f]{32}$/.test(p.codigo || '')) return json({ ok: false, error: 'O link do convite está incompleto. Peça outro.' }, 400);
  const r = await planilha('aceitarConvite', { codigo: p.codigo, nome: p.nome, usuario: String(p.usuario || '').trim().toLowerCase(), avatar: p.avatar, senha: await protegerSenha(senha) });
  if (!r.ok) {
    await errou('convite');
    return json(r);
  }
  return json({ ok: true, data: { usuario: r.data.usuario } }, 200, { 'Set-Cookie': cookieSessao(request, r.data.id) });
}

async function cutucar(request, p, jogador) {
  const t = Object.hasOwn(CUTUCOES, p.tipo) && CUTUCOES[p.tipo];
  if (!t) return json({ ok: false, error: 'Mensagem desconhecida.' }, 400);
  if (!pushConfigurado()) return json({ ok: false, error: 'Os avisos ainda não estão configurados.' }, 503);
  const { min, data } = agoraSP();
  if (min < 420 || min >= 1320) return json({ ok: false, error: 'Agora é hora de dormir. Dá para chamar das 7h às 22h.' });
  const r = await planilha('cutucar', { para: p.para }, jogador);
  if (!r.ok) return json(r);
  const res = await Promise.all(r.data.inscricoes.filter(inscricaoValida).map((i) => enviarPush(request, i, { id: `cutucao-${jogador}`, titulo: `${t[0]} ${r.data.de}: ${t[1].toLowerCase()}`, corpo: t[2], url: '/#/jogo', data })));
  return res.includes('ok') ? json({ ok: true, data: { para: r.data.para } }) : json({ ok: false, error: `O aviso não chegou para ${r.data.para}.` });
}
