// Datas sempre como texto 'aaaa-mm-dd' para não ter problema de fuso.

export function ymd(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function parse(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s, n) {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
}

export function diffDays(a, b) {
  return Math.round((parse(a) - parse(b)) / 86400000);
}

export function daysInMonth(s) {
  const d = parse(s);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

export function br(s) {
  if (!s) return '';
  const [y, m, d] = s.split('-');
  return `${d}/${m}/${y}`;
}

export function brCurto(s) {
  if (!s) return '';
  const [, m, d] = s.split('-');
  return `${d}/${m}`;
}

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export function diaSemana(s) {
  return DIAS[parse(s).getDay()];
}

export function num(v, casas = 1) {
  if (v === null || v === undefined || v === '' || isNaN(v)) return '–';
  return Number(v).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

export function int(v) {
  if (v === null || v === undefined || v === '' || isNaN(v)) return '–';
  return Math.round(Number(v)).toLocaleString('pt-BR');
}

export function brl(v) {
  if (v === null || v === undefined || isNaN(v)) return '–';
  return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Aceita "117,4" ou "117.4"
export function toNum(v) {
  if (v === null || v === undefined) return null;
  let s = String(v).trim().replace(/\s/g, '');
  if (s === '') return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); // 1.234,5
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // 10.000
  const n = Number(s);
  return isNaN(n) ? null : n;
}

export function avg(arr) {
  const v = arr.filter((x) => x !== null && x !== undefined && !isNaN(x));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
