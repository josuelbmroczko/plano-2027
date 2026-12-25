// Servidor local: arquivos do app + funções de api/, lendo as variáveis do arquivo .env.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

if (existsSync('.env')) process.loadEnvFile('.env');
const PORTA = Number(process.env.PORT) || 8790;
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const PASTAS = /^\/(js|css|icons|fonts)\/[\w.-]+$|^\/(index\.html|sw\.js|manifest\.webmanifest)$/;
const FUNCOES = ['sessao', 'planilha', 'push', 'avisos', 'jogo'];

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORTA}`);
  try {
    const nome = url.pathname.replace('/api/', '');
    if (url.pathname.startsWith('/api/') && FUNCOES.includes(nome)) {
      const partes = [];
      for await (const p of req) partes.push(p);
      const fn = (await import(`./api/${nome}.js`))[req.method];
      const r = fn ? await fn(new Request(url, { method: req.method, headers: req.headers, body: partes.length ? Buffer.concat(partes) : undefined })) : new Response('', { status: 405 });
      res.writeHead(r.status, Object.fromEntries(r.headers));
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    const arq = url.pathname === '/' ? '/index.html' : url.pathname;
    if (!PASTAS.test(arq)) throw new Error('404');
    const corpo = await readFile(join(import.meta.dirname, normalize(arq)));
    res.writeHead(200, { 'Content-Type': TIPOS[extname(arq)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(corpo);
  } catch (e) {
    if (url.pathname.startsWith('/api/')) console.error(e);
    res.writeHead(404).end('Não encontrado');
  }
}).listen(PORTA, '127.0.0.1', () => console.log(`App em http://localhost:${PORTA}`));
