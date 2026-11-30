import http from 'node:http';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Receiver } from 'ws';

const file = (name) => readFileSync(new URL('./qq-ui/' + name, import.meta.url));
const page = file('login.html').toString('utf8');
const resources = {
  '/_qq/ui.js': [file('ui.js'), 'text/javascript; charset=utf-8'],
  '/_qq/ui.css': [file('ui.css'), 'text/css; charset=utf-8'],
};
const nonce = (n = 24) => randomBytes(n).toString('hex');
const digest = (s) => createHash('sha256').update(s).digest('hex');
const key = (s) => typeof s === 'string' && /^[a-f0-9]{48}$/.test(s);
const account = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{16,128}$/.test(s);
const playerCode = (s) => typeof s === 'string' && /^[A-F0-9]{12}$/.test(s);
const roomCode = (s) => typeof s === 'string' && /^[A-Z0-9]{4}$/.test(s);
const now = () => Date.now();
const minute = 60_000;
const ttl = 14 * 24 * 60 * minute;
const cookieName = '__Host-qqGame';
const pendingCookie = '__Host-qqGamePending';
const cookie = (name, value, age) => `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${age}`;

const reply = (res, status, value, headers = {}) => res.writeHead(status, {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer', 'Content-Type': 'application/json; charset=utf-8', ...headers,
}).end(typeof value === 'object' && !Buffer.isBuffer(value) ? JSON.stringify(value) : value);
const fail = (res, status, error) => reply(res, status, { error });
function body(req) {
  if (req.headers['content-type'] !== 'application/json' || Number(req.headers['content-length']) > 2048) throw new Error('body');
  return (async () => {
    let bytes = 0;
    const chunks = [];
    for await (const chunk of req) {
      bytes += chunk.length;
      if (bytes > 2048) throw new Error('body');
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString());
  })();
}

export function createGate(secret, { controlPort = 13103, controlHost = '127.0.0.1', marker, groupNumber, onEnforce } = {}) {
  const loginPage = page.replace('{{QQ_GROUP}}', /^[0-9]{5,12}$/.test(groupNumber ?? '')
    ? `QQ 群：<strong>${groupNumber}</strong>` : '请在指定 QQ 群完成验证。');
  const pending = new Map(), challenges = new Map(), sessions = new Map();
  const members = new Map(), invites = new Map(), slots = new Map();
  const sessionFile = marker && join(dirname(marker), 'sessions.json');
  let activeGroup = null, heartbeat = 0, lockedGroup = null, clearSavedSessions = false;
  if (marker) {
    try {
      lockedGroup = readFileSync(marker, 'utf8').trim();
      if (!account(lockedGroup)) throw new Error('Invalid QQ gate marker');
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  function remember({ identity, player, expires }) {
    if ((members.get(player)?.expires ?? 0) < expires) members.set(player, { identity, player, expires });
  }
  function saveSessions(rows) {
    if (!sessionFile) return;
    // Store cookie hashes and login data; live connections and CSRF tokens are process-local.
    const data = Array.from(rows, ([id, { identity, player, name, group, expires }]) =>
      [id, { identity, player, name, group, expires }]);
    const temp = sessionFile + '.tmp';
    writeFileSync(temp, JSON.stringify(data), { mode: 0o600, flush: true });
    renameSync(temp, sessionFile);
  }
  if (lockedGroup) {
    activeGroup = lockedGroup;
    try {
      const saved = JSON.parse(readFileSync(sessionFile, 'utf8'));
      for (const [id, row] of saved) {
        if (row.group !== lockedGroup || row.expires <= now()) continue;
        sessions.set(id, { ...row, csrf: nonce(), connections: new Set() });
        remember(row);
      }
      if (sessions.size !== saved.length) saveSessions(sessions);
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  const ready = () => !!activeGroup && now() - heartbeat < 30_000;
  const prune = () => {
    const time = now();
    const live = [...sessions].filter(([, row]) => row.expires > time);
    if (live.length !== sessions.size) {
      try {
        saveSessions(live);
        for (const [id, row] of sessions) if (row.expires <= time) sessions.delete(id);
      } catch (error) { console.error('Could not prune QQ sessions:', error.code ?? error.name); }
    }
    for (const map of [pending, challenges, members, invites, slots]) {
      for (const [id, row] of map) if (row.expires <= time) map.delete(id);
    }
  };
  const clock = setInterval(prune, minute); clock.unref();
  const admit = (id, max, seconds) => {
    let row = slots.get(id);
    if (!row || row.expires <= now()) slots.set(id, row = { count: 0, expires: now() + seconds * 1000 });
    if (row.count >= max) return false;
    row.count++;
    return true;
  };
  const browserKey = (req, name) => req.headers.cookie?.split(/;\s*/).find((x) => x.startsWith(name + '='))?.slice(name.length + 1);
  const lookup = (req, name, map) => {
    const id = browserKey(req, name);
    const row = key(id) && map.get(digest(id));
    return row && row.expires > now() ? row : null;
  };
  const session = (req) => {
    const row = lookup(req, cookieName, sessions);
    return row && row.group === activeGroup ? row : null;
  };
  const origin = (svc) => svc.origin ?? 'https://' + svc.authority;
  function hosted(row, svc, code) {
    return [...row.connections].some((c) => c.service === svc.authority && c.room === code);
  }
  const deliverable = (invite) => invite && invite.expires > now() &&
    invite.sender.expires > now() && hosted(invite.sender, invite.svc, invite.room);
  const payload = (invite) => ({
    member: invite.target.identity,
    game: invite.svc.camp ? '卫戍协议：侵略' : '卫戍协议：盟约',
    url: origin(invite.svc) + '/?room=' + invite.room,
    room: invite.room,
  });
  const ctl = http.createServer({ requestTimeout: 5000, headersTimeout: 4000 }, async (req, res) => {
    const expected = Buffer.from('Bearer ' + secret);
    const auth = Buffer.from(req.headers.authorization ?? '');
    if (req.method !== 'POST' || auth.length !== expected.length || !timingSafeEqual(auth, expected)) return fail(res, 403, 'forbidden');
    try {
      const data = await body(req);
      if (req.url === '/heartbeat') {
        const next = account(data.group) ? data.group : null;
        if (next && lockedGroup && lockedGroup !== next) return fail(res, 403, 'group changed');
        if (next && !lockedGroup) {
          saveSessions([]);
          if (marker) writeFileSync(marker, next + '\n', { mode: 0o600, flag: 'wx' });
          lockedGroup = next;
          onEnforce?.();
        }
        if (next !== activeGroup) {
          for (const row of pending.values()) row.identity = null;
        }
        if (!next && sessions.size) {
          for (const current of sessions.values()) for (const c of current.connections) c.client.destroy();
          sessions.clear(); members.clear(); invites.clear();
          clearSavedSessions = true;
        }
        if (clearSavedSessions) {
          saveSessions([]);
          clearSavedSessions = false;
        }
        activeGroup = next; heartbeat = now();
        let job;
        if (next) {
          for (const [code, invite] of invites) {
            if (invite.delivery !== 'queued' || !deliverable(invite)) continue;
            invite.delivery = 'sending'; job = { code, ...payload(invite) }; break;
          }
        }
        return reply(res, 200, { ok: true, job });
      }
      if (!ready() || data.group !== activeGroup) return fail(res, 403, 'group');
      if (req.url === '/delivery') {
        const invite = invites.get(data.code);
        if (!invite || invite.delivery !== 'sending') return fail(res, 404, 'expired');
        invite.delivery = ['sent', 'fallback'].includes(data.result) ? data.result : 'unknown';
        return reply(res, 200, { ok: true });
      }
      if (!account(data.member)) return fail(res, 403, 'member');
      if (req.url === '/verify') {
        const row = challenges.get(data.code);
        if (!row || row.expires <= now() || row.identity || row.group !== data.group) return fail(res, 404, 'expired');
        row.identity = data.member;
        challenges.delete(data.code);
        return reply(res, 200, { ok: true });
      }
      if (req.url === '/invite') {
        const invite = invites.get(data.code);
        if (!deliverable(invite) || invite.sender.identity !== data.member ||
            invite.delivery !== 'fallback') return fail(res, 404, 'expired');
        invites.delete(data.code);
        return reply(res, 200, payload(invite));
      }
      return fail(res, 404, 'not found');
    } catch { if (!res.headersSent) fail(res, 400, 'invalid'); }
  }).listen(controlPort, controlHost);

  async function handle(req, res, pathname, svc) {
    if (pathname === '/_qq/login' && session(req)) {
      reply(res, 303, '', { Location: '/' });
      return true;
    }
    if (pathname in resources && ['GET', 'HEAD'].includes(req.method)) {
      const [content, type] = resources[pathname];
      reply(res, 200, req.method === 'HEAD' ? '' : content, { 'Content-Type': type });
      return true;
    }
    if (!pathname.startsWith('/_qq/') || pathname === '/_qq/login') {
      if (pathname !== '/_qq/login' && (!lockedGroup || session(req) || pathname === '/healthz')) return false;
      if (pathname === '/_qq/login') pathname = '/';
      if (!['GET', 'HEAD'].includes(req.method) || !['/', '/index.html'].includes(pathname)) {
        fail(res, 401, '请先完成 QQ 群验证');
      } else {
        reply(res, 200, req.method === 'HEAD' ? '' : loginPage, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy': "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
        });
      }
      return true;
    }
    const row = session(req);
    if (req.method === 'GET' && pathname === '/_qq/state') {
      const wait = lookup(req, pendingCookie, pending);
      reply(res, 200, row ? {
        name: row.name, player: row.player, csrf: row.csrf,
        room: [...row.connections].find((c) => c.service === svc.authority && c.room)?.room ?? null,
      } : { ready: ready(), verified: !!wait?.identity, pending: wait?.expires ?? null, code: wait?.identity ? null : wait?.code ?? null });
      return true;
    }
    if (req.method !== 'POST' || req.headers.origin !== origin(svc) || req.headers['x-qq-game'] !== '1') {
      fail(res, 403, '请从游戏网页操作');
      return true;
    }
    try {
      const data = await body(req);
      if (pathname === '/_qq/start') {
        if (!ready()) fail(res, 503, 'QQ 群验证尚未就绪，请联系群管理员。');
        else if (row) fail(res, 409, '已经绑定，请刷新网页。');
        else {
          const name = typeof data.name === 'string' ? data.name.trim() : '';
          const old = lookup(req, pendingCookie, pending);
          if (!name || name.length > 12 || /\p{C}/u.test(name)) fail(res, 400, '请输入 1 至 12 个字符的昵称。');
          else if (old?.identity) fail(res, 409, '身份已确认，请刷新以继续。');
          else if (pending.size >= 256 || !admit('starts', 40, 60)) fail(res, 429, '验证请求过多，请稍后再试。');
          else {
            const id = nonce(), code = 'SH-' + nonce(10).toUpperCase();
            if (old) { pending.delete(digest(browserKey(req, pendingCookie))); challenges.delete(old.code); }
            const item = { name, code, group: activeGroup, expires: now() + 5 * minute };
            challenges.set(code, item); pending.set(digest(id), item);
            reply(res, 200, { code, expires: item.expires }, { 'Set-Cookie': cookie(pendingCookie, id, 300) });
          }
        }
      } else if (pathname === '/_qq/finish') {
        const wait = lookup(req, pendingCookie, pending);
        if (row) reply(res, 200, { ok: true });
        else if (!wait?.identity || wait.group !== activeGroup || !ready()) fail(res, 403, '请先在指定 QQ 群完成验证。');
        else if (sessions.size >= 512) fail(res, 429, '在线人数已满，请稍后再试。');
        else {
          const id = nonce();
          const hashed = digest(id);
          const member = [...members.values()].find((m) => m.identity === wait.identity && m.expires > now())
            ?? { identity: wait.identity, player: nonce(6).toUpperCase() };
          const login = { ...member, name: wait.name, group: wait.group, expires: now() + ttl, csrf: nonce(), connections: new Set() };
          try { saveSessions([...sessions, [hashed, login]]); }
          catch (error) {
            console.error('Could not save QQ session:', error.code ?? error.name);
            fail(res, 503, '暂时无法保存登录，请稍后再试。');
            return true;
          }
          remember(login);
          sessions.set(hashed, login);
          pending.delete(digest(browserKey(req, pendingCookie)));
          reply(res, 200, { ok: true }, { 'Set-Cookie': [cookie(cookieName, id, ttl / 1000), cookie(pendingCookie, '', 0)] });
        }
      } else if (pathname === '/_qq/invite') {
        const target = playerCode(data.player) && members.get(data.player);
        if (!row || data.csrf !== row.csrf || !ready() || !roomCode(data.room) || !hosted(row, svc, data.room)) fail(res, 403, '只有当前同盟房主可以邀请。');
        else if (!target || target.expires <= now() || target.identity === row.identity) fail(res, 404, '找不到可邀请的玩家，请确认对方已经验证。');
        else if (!admit('invite:' + row.identity, 5, 600) || !admit('inbox:' + target.identity, 3, 600) ||
          !admit('invite-global', 40, 600)) fail(res, 429, '邀请太频繁，请稍后再试。');
        else {
          const code = 'SI-' + nonce(8).toUpperCase();
          invites.set(code, { sender: row, target, svc, room: data.room, delivery: 'queued', expires: now() + 3 * minute });
          reply(res, 200, { code });
        }
      } else if (pathname === '/_qq/invite-status') {
        const invite = invites.get(data.code);
        if (!row || data.csrf !== row.csrf || !deliverable(invite) || invite.sender !== row) fail(res, 404, '邀请已失效。');
        else reply(res, 200, { delivery: invite.delivery, ...(invite.delivery === 'fallback' ? { command: '/卫戍邀请 ' + data.code } : {}) });
      } else fail(res, 404, '未找到');
    } catch { if (!res.headersSent) fail(res, 400, '请求格式无效。'); }
    return true;
  }

  function observe(row, svc, client, peer, head, peerHead) {
    const state = { service: svc.authority, room: null, player: null, client };
    const serverFrames = new Receiver({ maxPayload: 1024 * 1024 });
    const clientFrames = new Receiver({ maxPayload: 1024 * 1024, isServer: true });
    row.connections.add(state);
    const untilExpiry = setTimeout(() => client.destroy(), Math.max(1, row.expires - now()));
    client.once('close', () => { row.connections.delete(state); clearTimeout(untilExpiry); });
    function track(wire, receiver, initial, listener) {
      // ws unmasks client frames in place. Keep the forwarded bytes intact.
      const feed = (data) => { if (data.length && !receiver.destroyed) receiver.write(Buffer.from(data)); };
      receiver.on('error', () => { wire.off('data', feed); state.room = null; state.monitorBroken = true; });
      receiver.on('message', (frame, binary) => {
        if (binary) return;
        try { listener(JSON.parse(frame)); } catch { /* game handles invalid messages */ }
      });
      feed(initial); wire.on('data', feed);
    }
    track(client, clientFrames, head, (m) => {
      if (['room.leave', 'g.leave', 'room.join', 'room.spectate', 'room.create'].includes(m.t)) state.room = null;
    });
    track(peer, serverFrames, peerHead, (m) => {
      if (m.t === 'welcome') { state.player = m.playerId; state.room = null; }
      if (m.t === 'room.closed') state.room = null;
      if (m.t === 'room.state') state.room = !state.monitorBroken && state.player && state.player === m.hostId &&
        m.mode === 'coop' && !m.inMatch && roomCode(m.code) ? m.code : null;
    });
  }
  return { handle, session, observe, enforced: () => !!lockedGroup,
    controlAddress: () => ctl.address(),
    close: () => { clearInterval(clock); ctl.close(); } };
}
