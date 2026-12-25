// Animações. Todas respeitam "reduzir movimento" do celular.
export const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function vibrar(ms = 12) {
  if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(ms);
}

const valores = new Map(); // último valor mostrado de cada medidor, para animar a partir dele

/** Barras (data-barra, 0 a 1) e números (data-conta) andam do valor antigo até o novo. */
export function animarMedidores(raiz) {
  raiz.querySelectorAll('[data-barra]').forEach((el) => {
    const id = 'b:' + el.dataset.id, novo = Number(el.dataset.barra), antes = calmo() ? novo : valores.get(id) ?? 0;
    valores.set(id, novo);
    el.style.transition = 'none';
    el.style.transform = `scaleX(${antes})`;
    el.getBoundingClientRect();
    el.style.transition = '';
    el.style.transform = `scaleX(${novo})`;
  });
  raiz.querySelectorAll('[data-conta]').forEach((el) => {
    const id = 'n:' + el.dataset.id, novo = Number(el.dataset.conta), antes = valores.get(id) ?? novo;
    const casas = Number(el.dataset.casas || 0);
    const mostrar = (v) => { el.textContent = v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }); };
    valores.set(id, novo);
    if (antes === novo || calmo()) return mostrar(novo);
    correr(600, (k) => mostrar(antes + (novo - antes) * k));
  });
}

export function correr(ms, passo, fim) {
  const t0 = performance.now();
  const f = (t) => {
    const k = Math.min(1, Math.max(0, (t - t0) / ms));
    passo(1 - (1 - k) ** 3);
    if (k < 1) requestAnimationFrame(f); else fim?.();
  };
  requestAnimationFrame(f);
}

/** Troca de tela: desliza para o lado da aba escolhida. */
export function trocarTela(direcao, trocar) {
  if (!document.startViewTransition || calmo() || document.hidden) return trocar();
  document.documentElement.dataset.dir = direcao;
  const t = document.startViewTransition(trocar);
  [t.ready, t.finished].forEach((x) => x.catch(() => {})); // trocar de tela de novo antes de acabar é normal
}

/** Comemoração curta quando uma meta é batida. */
export function festejar() {
  vibrar([20, 40, 30]);
  if (calmo()) return;
  const c = document.createElement('canvas');
  c.className = 'confete';
  c.width = innerWidth;
  c.height = innerHeight;
  document.body.append(c);
  const g = c.getContext('2d');
  const cores = ['#f2b33d', '#e8743b', '#5fae7e', '#8cc7de', '#ffffff'];
  const ps = Array.from({ length: 70 }, (_, i) => ({
    x: innerWidth / 2, y: innerHeight * 0.55, vx: (Math.random() - 0.5) * 13, vy: -7 - Math.random() * 11,
    r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, l: 5 + Math.random() * 6, cor: cores[i % cores.length],
  }));
  const t0 = performance.now();
  let ant = t0;
  const f = (t) => {
    const dt = Math.min(3, (t - ant) / 16.7);
    ant = t;
    g.clearRect(0, 0, c.width, c.height);
    g.globalAlpha = Math.max(0, Math.min(1, (1700 - (t - t0)) / 500));
    ps.forEach((p) => {
      p.vy += 0.42 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.cor; g.fillRect(-p.l / 2, -p.l / 4, p.l, p.l / 2); g.restore();
    });
    if (t - t0 < 1700) requestAnimationFrame(f); else c.remove();
  };
  requestAnimationFrame(f);
}

/* ---------- Jogo: sons curtos e recompensa na tela ---------- */

export const somLigado = () => localStorage.getItem('p27_som') !== 'nao';
export function mudarSom() {
  localStorage.setItem('p27_som', somLigado() ? 'nao' : 'sim');
  if (somLigado()) tocar('missao');
}

const NOTAS = { ganho: [660, 880], missao: [523, 659, 784], bau: [392, 523, 659, 784, 1047], passou: [587, 784, 988] };
let audio = null;
/** tom: semitons acima, para o som ir subindo com o dia. */
export function tocar(nome, tom = 0) {
  if (!somLigado() || document.hidden || navigator.userActivation?.hasBeenActive === false) return;
  try {
    audio ||= new AudioContext();
    audio.resume();
    NOTAS[nome].forEach((hz, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.085;
      o.type = 'triangle';
      o.frequency.value = hz * 2 ** (tom / 12);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.07, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + 0.26);
    });
  } catch { /* aparelho sem áudio */ }
}

/** Os metros ganhos sobem na tela, como quem subiu mais um trecho. */
export function subir(metros) {
  const el = document.createElement('div');
  el.className = 'subiu';
  el.textContent = `+${metros} m`;
  (document.querySelector('dialog[open]') || document.body).append(el);
  setTimeout(() => el.remove(), 1300);
}

const fila = [];
/** Cartões de conquista, um por vez. */
export function conquista(icone, titulo, texto) {
  fila.push([icone, titulo, texto]);
  if (fila.length === 1) proxima();
}
function proxima() {
  const [icone, titulo, texto] = fila[0];
  const el = document.createElement('div');
  el.className = 'conquista';
  el.setAttribute('role', 'status');
  [['span', icone], ['b', titulo], ['p', texto]].forEach(([tag, t]) => { const x = document.createElement(tag); x.textContent = t; el.append(x); });
  document.body.append(el);
  setTimeout(() => el.classList.add('sai'), 2600);
  setTimeout(() => { el.remove(); fila.shift(); if (fila.length) proxima(); }, 2950);
}
