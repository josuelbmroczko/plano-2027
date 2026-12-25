// Liga e desliga os avisos neste aparelho.
import * as api from './api.js';

const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

export async function inscricaoAtual() {
  const reg = await navigator.serviceWorker?.getRegistration();
  return (await reg?.pushManager?.getSubscription()) || null;
}

/** 'ligado' | 'desligado' | motivo de não dar para ligar */
export async function situacao() {
  if (api.modo() !== 'servidor') return 'servidor';
  if (iOS && !instalado()) return 'instalar';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'navegador';
  if (!api.sessao.push) return navigator.onLine ? 'vapid' : 'internet';
  if (Notification.permission === 'denied') return 'bloqueado';
  return Notification.permission === 'granted' && (await inscricaoAtual()) ? 'ligado' : 'desligado';
}

function chave(b64) {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

export async function ligar() {
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Você não autorizou os avisos. Libere nas configurações do celular ou do navegador.');
  const reg = await navigator.serviceWorker.ready;
  await (await reg.pushManager.getSubscription())?.unsubscribe(); // pode ter sido criada com outra chave
  const insc = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave(api.sessao.push) });
  try {
    await api.push('assinar', insc.toJSON());
  } catch (e) {
    await insc.unsubscribe();
    throw e;
  }
}

export async function desligar() {
  const insc = await inscricaoAtual();
  if (!insc) return;
  await api.push('cancelar', insc.toJSON());
  await insc.unsubscribe();
}

export async function testar() {
  await api.push('teste', (await inscricaoAtual()).toJSON());
}

/** O navegador troca o endereço dos avisos de vez em quando: reenvia uma vez por dia. */
export async function manterEmDia(hoje) {
  if ((await situacao()) !== 'ligado' || localStorage.getItem('p27_insc') === hoje) return;
  await api.push('assinar', (await inscricaoAtual()).toJSON());
  localStorage.setItem('p27_insc', hoje);
}
