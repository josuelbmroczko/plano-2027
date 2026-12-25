// Acompanhamento do físico por fotos: linha do tempo, pedido de análise e texto guardado na planilha.
import { esc, num, br } from './util.js';

const CORPO = ['Frente', 'Lado', 'Costas'];
export const ehCorpo = (f) => CORPO.includes(f.tipo);
const porData = (a, b) => (a.data === b.data ? a.row - b.row : a.data < b.data ? -1 : 1);

/** Fotos que entram na comparação: a primeira do mesmo ângulo, a anterior e a atual. */
export function paraComparar(D, f) {
  const l = D.fotos.filter((x) => x.tipo === f.tipo).sort(porData);
  const i = l.findIndex((x) => x.fileId === f.fileId);
  return [...new Set([l[0], l[i - 1], l[i]])].filter(Boolean);
}

export function pedido(D, f) {
  const fotos = paraComparar(D, f);
  const med = (D.medidas || []).filter((m) => m.cintura !== null && m.cintura !== undefined && m.data <= f.data).pop();
  const ultima = [...D.fotos].sort(porData).reverse().find((x) => x.analise && x.fileId !== f.fileId && x.data <= f.data);
  return [
    `Analise a evolução do meu físico. ${fotos.length > 1 ? `São ${fotos.length} fotos, nesta ordem:` : 'Esta é a minha primeira foto deste ângulo:'}`,
    ...fotos.map((x, i) => `${i + 1}. ${br(x.data)}, ${x.tipo.toLowerCase()}${x.peso ? `, ${num(x.peso)} kg` : ''}`),
    med ? `Última cintura medida: ${num(med.cintura)} cm.` : '',
    ultima ? `Sua análise anterior (${br(ultima.data)}): ${ultima.analise}` : '',
    '',
    fotos.length > 1
      ? 'Diga o que mudou em barriga, cintura, peito, braços e postura, e o que não dá para concluir por causa de luz, pose ou roupa.'
      : 'Descreva o ponto de partida em barriga, cintura, peito, braços e postura, para comparar depois.',
    'Não estime percentual de gordura em número. Seja honesto e respeitoso.',
    'Termine com um foco para o próximo mês. Até 120 palavras, sem formatação, porque vou guardar no app.',
  ].filter((x, i, l) => x || (i && l[i - 1])).join('\n');
}

export function viewEvolucao(D) {
  const l = D.fotos.filter(ehCorpo).sort(porData);
  if (!l.length) return '';
  const base = l.find((f) => f.peso);
  const falta = l.filter((f) => !f.analise).length;
  return `<section class="card"><h3>Evolução do físico</h3>
    <p class="muted">${falta ? 'Toque em uma foto para pedir a análise ao Claude e guardar a resposta aqui.' : 'Todas as fotos já têm análise.'}</p>
    <ol class="evolucao">${[...l].reverse().map((f) => {
      const dif = base && f.peso && f !== base ? f.peso - base.peso : null;
      return `<li><button data-act="ver-foto" data-id="${f.fileId}" data-row="${f.row}"><img data-foto="${f.fileId}" data-thumb="1" alt="${esc(f.tipo)}, ${br(f.data)}"></button>
        <div><b>${br(f.data)}, ${esc(f.tipo.toLowerCase())}</b>
        ${f.peso ? `<p class="muted">${num(f.peso)} kg${dif ? `, ${num(Math.abs(dif))} kg a ${dif < 0 ? 'menos' : 'mais'} que no começo` : ''}</p>` : ''}
        ${f.analise ? `<p class="analise">${esc(f.analise)}</p>` : `<button class="mini-btn" data-act="ver-foto" data-id="${f.fileId}" data-row="${f.row}">Pedir análise</button>`}</div></li>`;
    }).join('')}</ol></section>`;
}

export function blocoAnalise(f) {
  return `<div class="bloco-analise">
    <button class="btn largo" data-enviar="1">Enviar para o Claude analisar</button>
    <p class="muted" data-dica>As fotos saem do app só quando você toca no botão.</p>
    <label>Análise<textarea rows="5" maxlength="4000" placeholder="Cole aqui a resposta do Claude">${esc(f.analise || '')}</textarea></label>
    <button class="btn sec largo" data-guardar="1">Guardar análise</button></div>`;
}

function arquivo(dataUrl, nome) {
  const [cab, b64] = dataUrl.split(',');
  return new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], nome, { type: /:(.*?);/.exec(cab)[1] });
}

/** Celular: abre o menu de compartilhar. Notebook: baixa as fotos e copia o pedido. */
export async function enviar(texto, fotos) {
  const files = fotos.map((x, i) => arquivo(x.dataUrl, `${i + 1}-${x.data}-${x.tipo.toLowerCase()}.jpg`));
  const copiou = navigator.clipboard?.writeText(texto).then(() => true, () => false);
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files, text: texto });
      return (await copiou) ? 'Escolha o Claude. Se o texto não aparecer, cole: ele já foi copiado.' : 'Escolha o Claude e peça a análise.';
    } catch (e) {
      if (e.name === 'AbortError') return 'Envio cancelado.';
    }
  }
  for (const f of files) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  const n = files.length === 1 ? 'A foto foi baixada' : 'As fotos foram baixadas';
  return (await copiou) ? `${n} e o pedido foi copiado. Anexe e cole na conversa com o Claude.` : `${n}. Anexe na conversa com o Claude.`;
}
