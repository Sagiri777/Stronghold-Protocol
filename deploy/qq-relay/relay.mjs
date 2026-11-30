import http from 'node:http';
import { readFileSync } from 'node:fs';
import { createGate } from './qq-gate.mjs';

const host = process.env.STRONGHOLD_RELAY_HOST;
if (!host || !/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/i.test(host)) {
  throw new Error('Set STRONGHOLD_RELAY_HOST to the HTTPS hostname, without a port');
}

const unverified = new Set();
const gate = process.env.QQ_GATE_KEY_FILE ? createGate(
  readFileSync(process.env.QQ_GATE_KEY_FILE, 'utf8').trim(),
  { marker: process.env.QQ_GATE_MARKER, groupNumber: process.env.QQ_GROUP_NUMBER, onEnforce: () => {
    for (const socket of unverified) socket.destroy();
  } }
) : null;

const ports = { ops: 8443, monster: 10000 };
const services = [
  { bind: 13100, backend: 3100, authority: `${host}:8443`, camp: 'ops' },
  { bind: 13101, backend: 3101, authority: `${host}:10000`, camp: 'monster' },
  { bind: 13102, backend: 3102, authority: host },
];

function requestPath(req) {
  if (!req.url?.startsWith('/') || req.url.startsWith('//') || req.url.length > 4096) return null;
  try {
    const pathname = decodeURIComponent(req.url.split('?')[0]);
    if (pathname.includes('\\') || /[\u0000-\u001f\u007f]/.test(pathname)) return null;
    const segments = pathname.split('/').filter(Boolean);
    if (segments.some((part) => part === '.' || part === '..' || part.startsWith('.'))) return null;
    if (['studio', 'x', 'dev'].includes(segments[0]?.toLowerCase())) return null;
    return pathname;
  } catch {
    return null;
  }
}

function backendRequest(req, service, headers, url = req.url) {
  return http.request({
    host: '127.0.0.1', port: service.backend, path: url,
    method: req.method, headers: { ...headers, host: service.authority },
  });
}

const allowedHeaders = ['accept', 'accept-encoding', 'if-modified-since', 'if-none-match', 'if-range', 'range'];
const wsHeaders = ['sec-websocket-key', 'sec-websocket-version', 'sec-websocket-extensions', 'sec-websocket-protocol'];
const select = (source, names) => Object.fromEntries(names.filter((name) => source[name] !== undefined)
  .map((name) => [name, source[name]]));

function respond(res, status) {
  res.writeHead(status, { 'Cache-Control': 'no-store', 'Content-Length': 0 });
  res.end();
}

function campConfig(req, res, service) {
  const upstream = backendRequest(req, service, {}, '/camp.js');
  upstream.on('response', (r) => {
    if (r.statusCode !== 200) { r.resume(); respond(res, 502); return; }
    let body = '';
    r.setEncoding('utf8');
    r.on('data', (chunk) => {
      body += chunk;
      if (body.length > 8192) r.destroy();
    });
    r.on('error', () => res.destroy());
    r.on('end', () => {
      try {
        const match = /^window\.__SP_CAMP__ = ({[^\n]+});$/m.exec(body);
        const cfg = JSON.parse(match?.[1]);
        if (cfg.camp !== service.camp) throw new Error('camp mismatch');
        const js = `window.__SP_CAMP__ = ${JSON.stringify({ ...cfg, ports, front: ports.ops })};\n`;
        res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff' });
        res.end(js);
      } catch { respond(res, 502); }
    });
  });
  upstream.setTimeout(8000, () => upstream.destroy());
  upstream.on('error', () => respond(res, 502));
  upstream.end();
}

const htmlAttr = (text) => text.replace(/[&<>"']/g, (ch) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[ch]);

function serve(service) {
  const server = http.createServer({ requestTimeout: 20_000, headersTimeout: 10_000 }, async (req, res) => {
    const pathname = requestPath(req);
    if (!pathname) { respond(res, 404); return; }
    if (gate) {
      try { if (await gate.handle(req, res, pathname, service)) return; }
      catch { if (!res.headersSent) respond(res, 500); else res.destroy(); return; }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { respond(res, 405); return; }
    if (service.camp && pathname === '/camp.js' && req.method === 'GET') {
      campConfig(req, res, service);
      return;
    }
    const player = req.method === 'GET' && ['/', '/index.html'].includes(pathname) ? gate?.session(req) : null;
    const upstream = backendRequest(req, service, player ? {} : select(req.headers, allowedHeaders),
      pathname === '/healthz' ? '/healthz' : req.url);
    upstream.on('response', (r) => {
      if (player && r.statusCode === 200 && /^text\/html\b/.test(r.headers['content-type'] ?? '')) {
        let html = '';
        r.setEncoding('utf8');
        r.on('data', (chunk) => { html += chunk; if (html.length > 128 * 1024) r.destroy(new Error('html limit')); });
        r.on('error', () => respond(res, 502));
        r.on('end', () => {
          const metadata = '<meta name="qq-player" content="' + htmlAttr(player.name) + '">' +
            '<link rel="stylesheet" href="/_qq/ui.css"><script src="/_qq/ui.js"></' + 'script>';
          if (!html.includes('<head>')) { respond(res, 502); return; }
          const headers = { ...r.headers, 'cache-control': 'private, no-store' };
          for (const h of ['content-length', 'etag', 'last-modified', 'accept-ranges', 'content-encoding']) delete headers[h];
          res.writeHead(200, headers);
          res.end(html.replace('<head>', () => '<head>' + metadata));
        });
        return;
      }
      res.writeHead(r.statusCode, r.headers);
      r.on('error', () => res.destroy());
      r.pipe(res);
    });
    upstream.setTimeout(30_000, () => upstream.destroy());
    upstream.on('error', () => res.headersSent ? res.destroy() : respond(res, 502));
    res.on('close', () => upstream.destroy());
    upstream.end();
  });

  server.on('upgrade', (req, client, head) => {
    client.on('error', () => client.destroy());
    const reject = (status) => client.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    if (req.method !== 'GET' || requestPath(req) !== '/ws' || req.headers.upgrade?.toLowerCase() !== 'websocket') {
      reject('404 Not Found'); return;
    }
    if (req.headers.origin !== `https://${service.authority}`) { reject('403 Forbidden'); return; }
    const member = gate?.session(req);
    if (gate?.enforced() && !member) { reject('401 Unauthorized'); return; }
    if (gate && !member) {
      unverified.add(client);
      client.once('close', () => unverified.delete(client));
    }
    const forward = select(req.headers, wsHeaders);
    if (member) delete forward['sec-websocket-extensions'];
    const upstream = backendRequest(req, service, { ...forward,
      origin: req.headers.origin, upgrade: 'websocket', connection: 'Upgrade' }, '/ws');
    upstream.on('response', (r) => {
      r.resume();
      reject(r.statusCode === 429 ? '429 Too Many Requests' : r.statusCode === 503 ? '503 Service Unavailable' : '400 Bad Request');
    });
    upstream.on('upgrade', (r, peer, peerHead) => {
      peer.setTimeout(0);
      if (member) gate.observe(member, service, client, peer, head, peerHead);
      let headers = 'HTTP/1.1 101 Switching Protocols\r\n';
      for (let i = 0; i < r.rawHeaders.length; i += 2) headers += `${r.rawHeaders[i]}: ${r.rawHeaders[i + 1]}\r\n`;
      client.write(`${headers}\r\n`);
      if (peerHead.length) client.write(peerHead);
      if (head.length) peer.write(head);
      peer.on('error', () => client.destroy());
      peer.on('close', () => client.destroy());
      client.on('close', () => peer.destroy());
      client.pipe(peer);
      peer.pipe(client);
    });
    upstream.setTimeout(8000, () => upstream.destroy());
    upstream.on('error', () => reject('502 Bad Gateway'));
    client.once('close', () => upstream.destroy());
    upstream.end();
  });
  server.listen(service.bind, '127.0.0.1');
}

services.forEach(serve);
