// Chamado pelo gatilho do Apps Script a cada 15 minutos, com os dados da planilha no corpo.
// Decide o que está na hora para cada pessoa e envia. Quem guarda o que já foi enviado é o Apps Script.
import { json, igual, enviarPush, pushConfigurado, agoraSP, inscricaoValida } from './_lib/servidor.js';
import { avisosDevidos, estadoDe } from '../js/rotina.js';
import { abrirSala, montar } from '../js/amigo.js';
import { placar, avisosDaDisputa, segunda } from '../js/jogo.js';

export async function POST(request) {
  const chave = (process.env.SHEETS_TOKEN || '').trim();
  if (!chave || !igual(request.headers.get('authorization') || '', `Bearer ${chave}`)) return json({ ok: false, error: 'Não autorizado.' }, 401);
  if (!pushConfigurado()) return json({ ok: false, error: 'Faltam as chaves VAPID na Vercel.' }, 503);

  const corpo = await request.json();
  const { dono = {}, sala = [], ranking = null } = corpo;
  // Planilha ainda com o Code.gs anterior ao jogo: um dono só, e a resposta é uma lista simples
  const antigo = corpo.dados;
  const jogadores = antigo ? [{ id: 'dono', inscricoes: corpo.inscricoes || [], enviados: corpo.enviados }] : corpo.jogadores || [];
  const { data, min } = agoraSP();
  const P = placar(abrirSala(sala), data);
  // A disputa só chama de dia. À noite a comparação fica guardada para a manhã seguinte.
  const deDia = min >= 510 && min < 1290;
  const mortas = new Set(), enviados = {};

  await Promise.all(jogadores.map(async (j) => {
    enviados[j.id] = [];
    try {
      const x = antigo || sala.find((s) => s.id === j.id);
      const D = antigo || (x.amigo ? montar({ ...x, eu: { id: x.id } }) : { ...dono, ...x, eu: { id: x.id }, estado: { ...x.estado, usos: dono.usos } });
      const E = estadoDe(D), ja = j.enviados?.data === data ? j.enviados.ids : [];
      const devidos = avisosDevidos(D, E, data, min, ja);
      if (!antigo && deDia && E.rotina.avisos.jogo) devidos.push(...avisosDaDisputa(ranking, P, j.id, data, min).filter((a) => !ja.includes(a.id)));
      const saiu = [];
      // Se acumulou, manda só os 3 mais recentes para não virar enxurrada.
      for (const a of devidos.slice(-3)) {
        const r = await Promise.all(j.inscricoes.filter((i) => inscricaoValida(i) && !mortas.has(i.endpoint)).map(async (i) => {
          const s = await enviarPush(request, i, { ...a, data });
          if (s === 'morta') mortas.add(i.endpoint);
          return s;
        }));
        if (r.includes('ok')) saiu.push(a.id);
      }
      enviados[j.id] = [...(saiu.length ? devidos.slice(0, -3).map((a) => a.id) : []), ...saiu];
    } catch (e) {
      console.error('avisos de um jogador falharam', e.message); // o erro de um não pode calar os outros
    }
  }));
  if (antigo) return json({ ok: true, data: { data, enviados: enviados.dono, mortas: [...mortas] } });
  const novo = deDia ? { semana: segunda(data), m: Object.fromEntries(P.jogadores.map((j) => [j.id, j.semana])) } : ranking;
  return json({ ok: true, data: { data, enviados, mortas: [...mortas], ranking: novo } });
}
