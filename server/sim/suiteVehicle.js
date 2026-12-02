// Installed as server/sim/suiteVehicle.js in both games.
import { ATTACK_ANIM_TIME, COLS, MOVE_SCALE, ROWS } from './constants.js';
import { bodyDist } from './body.js';
import { canTargetEnemy } from './targeting.js';

const STEPS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const INSET = .499;
const EPS = 1e-8;
const range = u => u.def.raw.suiteRadius;
const inReach = (u, e, x = u.x, y = u.y) => bodyDist(e, x, y) <= range(u) + EPS;
const selectable = (u, e, profile) => canTargetEnemy(u, e, profile)
  && !(e.s.flags.invulnerable || e.s.flags.damageImmune);

export function vehicleTargets(battle, unit, profile = unit.profile) {
  let best = null, distance = Infinity;
  for (const enemy of battle.enemies) {
    if (!selectable(unit, enemy, profile)) continue;
    const d = bodyDist(enemy, unit.x, unit.y);
    if (d <= range(unit) + EPS && (d < distance || (d === distance && enemy.id < best?.id))) {
      best = enemy;
      distance = d;
    }
  }
  return best ? [best] : [];
}

function attackPoint(enemy, row, col) {
  return [Math.max(col - INSET, Math.min(col + INSET, enemy.x)),
    Math.max(row - INSET, Math.min(row + INSET, enemy.y))];
}

function plan(battle, unit) {
  const enemies = battle.enemies.filter(e => selectable(unit, e, unit.profile))
    .map(e => ({ e, distance: bodyDist(e, unit.x, unit.y) }))
    .sort((a, b) => a.distance - b.distance || a.e.id - b.e.id);
  if (!enemies.length) return null;
  // One ground search, then pick the nearest enemy with a reachable attack position.
  const start = unit.tileR * COLS + unit.tileC;
  const prev = new Int16Array(ROWS * COLS).fill(-2);
  prev[start] = -1;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const key = queue[head], row = (key / COLS) | 0, col = key % COLS;
    for (const [dr, dc] of STEPS) {
      const r = row + dr, c = col + dc;
      if (!battle.grid.groundPassable(r, c)) continue;
      const next = r * COLS + c;
      if (prev[next] === -2) { prev[next] = key; queue.push(next); }
    }
  }
  for (const { e } of enemies) for (const goal of queue) {
    const r = (goal / COLS) | 0, c = goal % COLS;
    if (!battle.grid.groundPassable(r, c)) continue;
    if (!inReach(unit, e, ...attackPoint(e, r, c))) continue;
    const path = [];
    for (let key = goal; key !== start; key = prev[key]) path.push([key % COLS, (key / COLS) | 0]);
    return { e, r, c, path, version: battle.grid.version };
  }
  return null;
}

function pursue(battle, unit, dt, state) {
  unit.moving = false;
  if (!unit.alive || !unit.deployed || !unit.canAct || unit.s.flags.noMove || unit.s.moveSpeed <= 0 ||
      battle.time - unit.lastAttackAt < ATTACK_ANIM_TIME || vehicleTargets(battle, unit).length) return;
  const old = state.route;
  if (battle.time >= state.replanAt || (old && (old.version !== battle.grid.version ||
      !selectable(unit, old.e, unit.profile) || !inReach(unit, old.e, ...attackPoint(old.e, old.r, old.c))))) {
    state.route = plan(battle, unit);
    state.replanAt = battle.time + .2;
  }
  const route = state.route;
  if (!route) return;
  const waypoint = route.path.at(-1);
  const [x, y] = waypoint ?? attackPoint(route.e, route.r, route.c);
  const dx = x - unit.x, dy = y - unit.y;
  // Follow cardinal segments. At a turn, center the cross-axis before crossing the next tile edge.
  const alongX = waypoint && Math.round(x) !== unit.tileC ? Math.abs(dy) <= EPS : Math.abs(dx) > EPS;
  const d = alongX ? dx : dy;
  if (Math.abs(d) <= EPS) {
    if (waypoint) route.path.pop();
    return;
  }
  const step = Math.sign(d) * Math.min(Math.abs(d), unit.s.moveSpeed * MOVE_SCALE * dt);
  const nx = alongX ? unit.x + step : unit.x, ny = alongX ? unit.y : unit.y + step;
  const row = Math.round(ny), col = Math.round(nx);
  if ((row !== unit.tileR || col !== unit.tileC) && !battle.grid.groundPassable(row, col)) {
    state.route = null;
    state.replanAt = battle.time;
    return;
  }
  unit.x = nx;
  unit.y = ny;
  unit.tileC = col;
  unit.tileR = row;
  unit.moving = true;
  if (waypoint && Math.abs(x - nx) <= EPS && Math.abs(y - ny) <= EPS) route.path.pop();
}

export function installVehicle(battle, unit) {
  unit.base.moveSpeed = unit.def.stats.moveSpeed;
  unit.markDirty();
  const state = { route: null, replanAt: 0 };
  battle.on('tick', ({ dt }) => pursue(battle, unit, dt, state), { owner: unit });
}
