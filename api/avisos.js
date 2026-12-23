// Chamado pelo gatilho do Apps Script a cada 15 minutos, com os dados da planilha no corpo.
// Decide o que está na hora e envia. Quem guarda o que já foi enviado é o Apps Script.
import { json, igual, enviarPush, pushConfigurado, agoraSP, inscricaoValida } from './_lib/servidor.js';
import { avisosDevidos, estadoDe } from '../js/rotina.js';

export async function POST(request) {
  const chave = (process.env.SHEETS_TOKEN || '').trim();
  if (!chave || !igual(request.headers.get('authorization') || '', `Bearer ${chave}`)) return json({ ok: false, error: 'Não autorizado.' }, 401);
  if (!pushConfigurado()) return json({ ok: false, error: 'Faltam as chaves VAPID na Vercel.' }, 503);

  const { dados, inscricoes = [], enviados = {} } = await request.json();
  const { data, min } = agoraSP();
  const devidos = avisosDevidos(dados, estadoDe(dados), data, min, enviados.data === data ? enviados.ids : []);
  const mortas = new Set();
  const saiu = [];
  // Se acumulou, manda só os 2 mais recentes para não virar enxurrada.
  for (const a of devidos.slice(-2)) {
    const r = await Promise.all(inscricoes.filter((i) => inscricaoValida(i) && !mortas.has(i.endpoint)).map(async (i) => {
      const s = await enviarPush(request, i, { ...a, data });
      if (s === 'morta') mortas.add(i.endpoint);
      return s;
    }));
    if (r.includes('ok')) saiu.push(a.id);
  }
  const antigos = saiu.length ? devidos.slice(0, -2).map((a) => a.id) : [];
  return json({ ok: true, data: { data, enviados: [...antigos, ...saiu], mortas: [...mortas] } });
}
