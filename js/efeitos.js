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
  document.startViewTransition(trocar);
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
