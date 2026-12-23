// A small local stand-in for Vercel: serves the page and runs api/*.js. Usage: node tools/dev.js [port]
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
const root = new URL('../', import.meta.url), port = +process.argv[2] || 3000;
const { headers: rules } = JSON.parse(await readFile(new URL('vercel.json', root), 'utf8'));
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', mp3: 'audio/mpeg', png: 'image/png', woff2: 'font/woff2', json: 'application/json' };
http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`), api = /^\/api\/(\w+)$/.exec(url.pathname);
  for (const h of rules[0].headers) res.setHeader(h.key, h.value);
  try {
    if (api) {
      const mod = await import(new URL(`api/${api[1]}.js`, root)), gone = new AbortController(); res.on('close', () => gone.abort());
      const body = /POST|PUT/.test(req.method) ? Readable.toWeb(req) : undefined, out = mod[req.method] ? await mod[req.method](new Request(url, { method: req.method, headers: req.headers, body, duplex: 'half', signal: gone.signal })) : new Response(null, { status: 405 });
      res.writeHead(out.status, Object.fromEntries(out.headers)); if (out.body) for await (const c of out.body) res.write(c); return res.end();
    }
    const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1); if (file.includes('..')) throw 0;
    const data = await readFile(new URL(file, root)); res.writeHead(200, { 'content-type': TYPES[file.split('.').pop()] || 'application/octet-stream' }); res.end(data);
  } catch (e) { if (e && e.message && !/ENOENT/.test(e.message)) console.error(e.message); if (!res.headersSent) res.writeHead(404); res.end(); }
}).listen(port, () => console.log('http://localhost:' + port));
