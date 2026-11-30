import assert from 'node:assert/strict';
import { once, EventEmitter } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { Sender } from 'ws';
import { createGate } from './qq-gate.mjs';

test('QQ validation, private bot controls, live room ownership and invitation delivery', async (t) => {
  const group = 'qq-official-group', sender = 'qq-official-host-1', recipient = 'qq-official-peer-2';
  const gate = createGate('test-key', { controlPort: 0 });
  const svc = { authority: 'games.example' };
  const server = http.createServer(async (req, res) => {
    if (!await gate.handle(req, res, req.url, svc)) res.end('game');
  }).listen(0, '127.0.0.1');
  t.after(() => { server.close(); gate.close(); });
  await once(server, 'listening');
  const web = `http://127.0.0.1:${server.address().port}`;
  const control = `http://127.0.0.1:${gate.controlAddress().port}`;
  const headers = { 'Content-Type': 'application/json', Origin: 'https://games.example', 'X-QQ-Game': '1' };
  const post = (url, json, extra = {}) => fetch(url, { method: 'POST', headers: { ...headers, ...extra }, body: JSON.stringify(json) });
  const internal = (action, data) => post(control + '/' + action, data, { Authorization: 'Bearer test-key' });
  assert.equal(await (await fetch(web)).text(), 'game');
  assert.equal((await post(control + '/heartbeat', { group })).status, 403);
  await internal('heartbeat', { group });
  assert.equal(gate.enforced(), true);
  assert.match(await (await fetch(web)).text(), /QQ 群验证/);
  assert.equal((await fetch(web + '/js/main.js')).status, 401);
  assert.equal((await post(web + '/_qq/start', { name: 'Tester' }, { Origin: 'https://elsewhere.example' })).status, 403);
  async function login(member, name) {
    const response = await post(web + '/_qq/start', { name });
    const Cookie = response.headers.get('set-cookie').split(';')[0];
    const { code } = await response.json();
    assert.equal((await post(web + '/_qq/finish', {}, { Cookie })).status, 403);
    assert.equal((await internal('verify', { group: 'qq-other-group-1', member, code })).status, 403);
    assert.equal((await internal('verify', { group, member, code })).status, 200);
    assert.equal((await internal('verify', { group, member, code })).status, 404);
    assert.equal((await post(web + '/_qq/finish', {})).status, 403);
    const verified = await post(web + '/_qq/finish', {}, { Cookie });
    const [session, cleared] = verified.headers.getSetCookie();
    const cookie = session.split(';')[0];
    assert.match(session, /^__Host-qqGame=[a-f0-9]+; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=1209600$/);
    assert.match(cleared, /^__Host-qqGamePending=; .*Max-Age=0$/);
    return { Cookie: cookie, ...await (await fetch(web + '/_qq/state', { headers: { Cookie: cookie } })).json() };
  }
  const host = await login(sender, 'Host');
  const peer = await login(recipient, 'Peer');
  const invite = () => post(web + '/_qq/invite', { csrf: host.csrf, room: 'ABCD', player: peer.player }, host);
  assert.equal((await invite()).status, 403);
  class Wire extends EventEmitter { destroy() { this.emit('close'); } }
  const browser = new Wire(), game = new Wire();
  gate.observe(gate.session({ headers: { cookie: host.Cookie } }), svc, browser, game, Buffer.alloc(0), Buffer.alloc(0));
  t.after(() => browser.destroy());
  const frame = (wire, message, mask = false) => {
    const bytes = Buffer.concat(Sender.frame(Buffer.from(JSON.stringify(message)), { opcode: 1, fin: true, mask, rsv1: false }));
    const original = Buffer.from(bytes);
    wire.emit('data', bytes);
    assert.deepEqual(bytes, original, 'tracking must not change bytes forwarded by the relay');
  };
  frame(game, { t: 'welcome', playerId: 'the-host' });
  frame(game, { t: 'room.state', mode: 'coop', hostId: 'the-host', code: 'ABCD' });
  const first = await (await invite()).json();
  const polled = await (await internal('heartbeat', { group })).json();
  assert.deepEqual(polled.job, { code: first.code, game: '卫戍协议：盟约', url: 'https://games.example/?room=ABCD', member: recipient, room: 'ABCD' });
  assert.equal((await internal('invite', { group, member: sender, code: first.code })).status, 404);
  await internal('delivery', { group, code: first.code, result: 'sent' });
  const status = async (code) => (await (await post(web + '/_qq/invite-status', { csrf: host.csrf, code }, host)).json()).delivery;
  assert.equal(await status(first.code), 'sent');
  const second = await (await invite()).json();
  await internal('heartbeat', { group });
  await internal('delivery', { group, code: second.code, result: 'fallback' });
  assert.equal(await status(second.code), 'fallback');
  assert.equal((await internal('invite', { group, member: recipient, code: second.code })).status, 404);
  assert.equal((await internal('invite', { group, member: sender, code: second.code })).status, 200);
  assert.equal((await internal('invite', { group, member: sender, code: second.code })).status, 404);
  frame(browser, { t: 'room.leave' }, true);
  await delay(1);
  assert.equal((await invite()).status, 403);
});

test('QQ browser session and nickname survive restart and are cleared on expiry or unpairing', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'stronghold-sessions-'));
  const marker = join(dir, 'group'), saved = join(dir, 'sessions.json');
  const group = 'qq-official-group', member = 'qq-official-peer-2';
  const maxAge = 14 * 24 * 60 * 60 * 1000;
  let time = Date.now();
  t.mock.method(Date, 'now', () => time);
  let gate;
  t.after(() => { gate?.close(); rmSync(dir, { recursive: true, force: true }); });
  async function restart() {
    gate?.close();
    gate = createGate('test-key', { marker, controlPort: 0 });
    if (!gate.controlAddress()) await delay(0);
    assert.ok(gate.controlAddress());
  }
  const services = ['games.example', 'games.example:8443', 'games.example:10000'];
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://test');
    if (!await gate.handle(req, res, url.pathname, { authority: services[Number(url.searchParams.get('game'))] })) res.end('game');
  }).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const web = `http://127.0.0.1:${server.address().port}`;
  const post = (url, data, headers = {}) => fetch(url, { method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(data) });
  const internal = (action, data) => post(`http://127.0.0.1:${gate.controlAddress().port}/${action}`, data,
    { Authorization: 'Bearer test-key' });
  const browser = (action, data, Cookie = '') => post(`${web}/_qq/${action}`, data,
    { Cookie, Origin: 'https://games.example', 'X-QQ-Game': '1' });
  const state = (Cookie, game = 0) => fetch(`${web}/_qq/state?game=${game}`, { headers: { Cookie } }).then((res) => res.json());
  async function login(name) {
    const start = await browser('start', { name });
    const pending = start.headers.getSetCookie()[0].split(';')[0];
    const { code } = await start.json();
    assert.equal((await internal('verify', { group, member, code })).status, 200);
    const finish = await browser('finish', {}, pending);
    assert.equal(finish.status, 200);
    return { cookie: finish.headers.getSetCookie()[0].split(';')[0], pending };
  }
  await restart();
  assert.equal((await internal('heartbeat', { group })).status, 200);
  const { cookie, pending } = await login('卫戍测试');
  const before = await state(cookie);
  assert.equal(before.name, '卫戍测试');
  assert.ok(before.player);
  assert.doesNotMatch(readFileSync(saved, 'utf8'), new RegExp(cookie.split('=')[1]));
  await restart();
  for (const game of services.keys()) {
    const after = await state(cookie, game);
    assert.equal(after.name, before.name);
    assert.equal(after.player, before.player);
    assert.notEqual(after.csrf, before.csrf);
  }
  assert.equal((await state(pending)).name, undefined);
  assert.equal((await internal('heartbeat', { group })).status, 200);
  assert.equal((await state(cookie)).name, before.name);
  time += maxAge;
  await restart();
  assert.equal((await state(cookie)).name, undefined);
  assert.equal((await internal('heartbeat', { group })).status, 200);
  const { cookie: current } = await login('新昵称');
  assert.equal((await state(current)).name, '新昵称');
  assert.equal((await internal('heartbeat', { group: null })).status, 200);
  await restart();
  assert.equal((await state(current)).name, undefined);
});
