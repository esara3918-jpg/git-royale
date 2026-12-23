// سيرفر Git Royale: غرفة لكل عالم، يدير الجولات والعاصفة والبوتات والإصابات بشكل موثوق.
// يقدّم أيضاً ملفات الواجهة الثابتة، لذلك يكفي تشغيل سيرفر واحد.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { WORLDS, SKIN_IDS, SKINS, W, PHASES, generate, heightAt, moveEntity, raySphere } from '../shared/world.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 8080;
const MAX_HUMANS = 40;      // لاعبون بشريون في كل غرفة
const TOTAL = 20;           // إجمالي المتسابقين في الجولة (بشر + بوتات)
const LOBBY_WAIT = 12;      // ثوانٍ قبل بدء الجولة بعد دخول أول لاعب
const END_WAIT = 10;        // ثوانٍ عرض نتيجة الجولة
const TICK = 0.05;          // 20 تحديث في الثانية للمحاكاة
const GRACE = 10;
const MIN_PLAYERS = 2;     // لا تبدأ الجولة إلا بلاعبين حقيقيين على الأقل
const BOT_FILL = false;     // لا بوتات: اللعب بين لاعبين فقط            // ثوانٍ حماية في بداية الجولة (بلا ضرر)
const SNAP_EVERY = 1;       // 10 لقطات في الثانية للعملاء
const NAMES = ['Merge Conflict', 'Force Push', 'Detached HEAD', 'Rebase Ninja', 'Stash Pop', 'Cherry Pick', 'Null Pointer', 'Segfault', 'Hotfix Hero', 'Blame Game', 'Dangling Commit', 'Kernel Panic', 'Bug Hunter', 'Yak Shaver', 'Sudo Chad', 'Off-by-One', 'Race Condition', 'Dev Null', 'Tab vs Space'];

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const ALLOWED = /^\/(index\.html|i18n\.js|characters\.js|shared\/[\w.-]+|vendor\/[\w.-]+)$/;

/* ---------- HTTP ---------- */
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/health') return res.end(`ok · build 2026-12-19-nobots · bots=${BOT_FILL ? 'on' : 'off'} · minPlayers=${MIN_PLAYERS}`);
  if (url.pathname === '/api/rooms') {
    const body = {};
    for (const [id, room] of rooms) body[id] = { players: [...room.ents.values()].filter(e => e.human).length, phase: room.phase };
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    return res.end(JSON.stringify(body));
  }
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  if (!ALLOWED.test(p)) { res.writeHead(404); return res.end('not found'); }
  const file = path.join(ROOT, p);
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

/* ---------- الغرف ---------- */
const rooms = new Map();
let nextId = 1;
for (const cfg of Object.values(WORLDS)) rooms.set(cfg.id, makeRoom(cfg));

function makeRoom(cfg) {
  const gen = generate(cfg);
  return {
    cfg, gen, vehicles: gen.vehicles.map(v => ({ id: v.id, x: v.x, z: v.z, y: v.h + 1.4, yaw: 0, driver: 0, hx: v.x, hz: v.z, hy: v.h + 1.4 })), ents: new Map(), phase: 'lobby', timer: LOBBY_WAIT,
    roundId: 0, taken: new Set(), storm: newStorm(), tickN: 0, grace: 0,
  };
}
function newStorm() {
  return { cx: 0, cz: 0, r: 240, fromR: 240, toR: 240, fromC: { x: 0, z: 0 }, toC: { x: 0, z: 0 }, stage: 'wait', timer: 0, idx: 0, dps: 0 };
}
function newEnt(room, name, skin, human) {
  const s = room.gen.spawns[Math.floor(Math.random() * room.gen.spawns.length)];
  return {
    id: nextId++, name, skin, human, ws: null,
    x: s.x, z: s.z, y: heightAt(room.cfg, s.x, s.z), yaw: Math.random() * 6, pitch: 0.35,
    hp: 100, shield: 0, alive: false, inRound: false,
    weapon: 'pistol', ammo: W.pistol.mag, cool: 0, reloadT: 0, kills: 0,
    trigger: 0, goal: null, retarget: 0, combat: false, veh: null, lastHit: 0,
  };
}
const aliveCount = room => [...room.ents.values()].filter(e => e.inRound && e.alive).length;
const broadcast = (room, msg) => {
  const data = JSON.stringify(msg);
  for (const e of room.ents.values()) if (e.human && e.ws && e.ws.readyState === 1) e.ws.send(data);
};
const send = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };

/* ---------- الجولة ---------- */
function startRound(room) {
  room.roundId++;
  room.taken = new Set();
  room.storm = newStorm();
  for (const e of [...room.ents.values()]) if (!e.human) room.ents.delete(e.id);
  const humans = [...room.ents.values()].length;
  for (let i = 0; BOT_FILL && i < Math.max(0, TOTAL - humans); i++) {
    const name = NAMES[i % NAMES.length] + (i >= NAMES.length ? ` ${i}` : '');
    const skin = SKIN_IDS[Math.floor(Math.random() * SKIN_IDS.length)];
    const b = newEnt(room, name, skin, false);
    room.ents.set(b.id, b);
  }
  const spawns = shuffle(room.gen.spawns.slice());
  const spawnMap = {};
  let k = 0;
  for (const e of room.ents.values()) {
    const s = spawns[k++ % spawns.length];
    Object.assign(e, { x: s.x, z: s.z, y: heightAt(room.cfg, s.x, s.z), hp: 100, shield: 50, alive: true, inRound: true, veh: null, lastHit: 0,
      weapon: 'rifle', ammo: W.rifle.mag, reloadT: 0, cool: 0, kills: 0, goal: null, trigger: 0 });
    spawnMap[e.id] = [s.x, s.z];
  }
  resetVehicles(room);
  room.phase = 'play';
  room.grace = GRACE;
  broadcast(room, { t: 'start', roundId: room.roundId, spawns: spawnMap });
}
function resetLobby(room) {
  for (const e of [...room.ents.values()]) {
    if (!e.human) { room.ents.delete(e.id); continue; }
    e.inRound = false; e.alive = false;
  }
  resetVehicles(room);
  room.phase = 'lobby';
  room.timer = LOBBY_WAIT;
  broadcast(room, { t: 'lobby' });
}
function checkWin(room) {
  const alive = [...room.ents.values()].filter(e => e.inRound && e.alive);
  if (alive.length <= 1) {
    room.phase = 'end';
    room.timer = END_WAIT;
    const w = alive[0];
    broadcast(room, { t: 'end', winner: w ? { id: w.id, name: w.name, skin: w.skin } : null });
  }
}

function tickRoom(room, dt) {
  const humans = [...room.ents.values()].filter(e => e.human).length;
  if (room.phase === 'lobby') {
    if (humans >= MIN_PLAYERS) { room.timer -= dt; if (room.timer <= 0) startRound(room); }
    else room.timer = LOBBY_WAIT;
  } else if (room.phase === 'play') {
    if (humans === 0) { resetLobby(room); return; }   // لا توجد جولات بلا لاعبين
    room.grace = Math.max(0, room.grace - dt);
    stormUpdate(room, dt);
    stormDamage(room, dt);
    for (const e of room.ents.values()) {
      if (!e.inRound || !e.alive) continue;
      e.cool = Math.max(0, e.cool - dt);
      if (e.hp < 100 && Date.now() - e.lastHit > 6000) e.hp = Math.min(100, e.hp + 2 * dt);
      if (e.reloadT > 0) { e.reloadT -= dt; if (e.reloadT <= 0) { e.reloadT = 0; e.ammo = W[e.weapon].mag; } }
      if (!e.human) { botThink(room, e, dt); botPickup(room, e); }
    }
    checkWin(room);
  } else if (room.phase === 'end') {
    room.timer -= dt;
    if (room.timer <= 0) resetLobby(room);
  }
  room.tickN++;
  if (room.tickN % SNAP_EVERY === 0) sendSnap(room);
}

function sendSnap(room) {
  const st = room.storm;
  const P = PHASES[st.idx];
  const msg = {
    t: 'snap', p: room.phase, r: room.roundId, tm: room.phase === 'lobby' && [...room.ents.values()].filter(e => e.human).length < MIN_PLAYERS ? 0 : +room.timer.toFixed(2), al: aliveCount(room),
    v: room.vehicles.map(v => [v.id, +v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2), +v.yaw.toFixed(2), v.driver]),
    st: { cx: st.cx, cz: st.cz, r: st.r, stage: st.stage, tm: +st.timer.toFixed(2), idx: st.idx, w: P ? P.wait : 0, d: P ? P.dur : 0, dps: st.dps },
    e: [...room.ents.values()].map(e => ({ id: e.id, n: e.name, s: e.skin, h: e.human ? 1 : 0, x: +e.x.toFixed(2), y: +e.y.toFixed(2), z: +e.z.toFixed(2), yaw: +e.yaw.toFixed(2), pitch: +e.pitch.toFixed(2), w: e.weapon, hp: Math.round(e.hp), sh: Math.round(e.shield), a: e.alive ? 1 : 0, ir: e.inRound ? 1 : 0, vh: e.veh === null ? -1 : e.veh, k: e.kills, am: e.ammo, rl: e.reloadT > 0 ? 1 : 0 })),
  };
  broadcast(room, msg);
}

/* ---------- العاصفة ---------- */
function stormUpdate(room, dt) {
  const st = room.storm;
  if (st.idx >= PHASES.length) return;
  st.timer += dt;
  const P = PHASES[st.idx];
  if (st.stage === 'wait') {
    if (st.timer >= P.wait) {
      st.stage = 'shrink'; st.timer = 0;
      st.fromR = st.r; st.fromC = { x: st.cx, z: st.cz };
      const a = Math.random() * Math.PI * 2, d = Math.random() * Math.max(0, st.r - P.r) * 0.8;
      st.toC = { x: st.cx + Math.cos(a) * d, z: st.cz + Math.sin(a) * d };
      st.toR = P.r; st.dps = P.dps;
      broadcast(room, { t: 'storm', idx: st.idx });
    }
  } else {
    const k = Math.min(1, st.timer / P.dur);
    st.r = st.fromR + (st.toR - st.fromR) * k;
    st.cx = st.fromC.x + (st.toC.x - st.fromC.x) * k;
    st.cz = st.fromC.z + (st.toC.z - st.fromC.z) * k;
    if (k >= 1) { st.stage = 'wait'; st.timer = 0; st.idx++; }
  }
}
function stormDamage(room, dt) {
  const st = room.storm;
  if (st.dps <= 0 || room.grace > 0) return;
  for (const e of room.ents.values()) {
    if (!e.inRound || !e.alive) continue;
    if (Math.hypot(e.x - st.cx, e.z - st.cz) > st.r) applyDamage(room, e, st.dps * dt, null, true);
  }
}

/* ---------- القتال ---------- */
function applyDamage(room, target, amt, src, quiet = false) {
  if (!target.alive || room.grace > 0) return;
  let a = src ? amt * 0.7 : amt * 0.5;   // لعبة أسهل: ضرر أقل من اللاعبين ومن العاصفة
  target.lastHit = Date.now();
  if (target.shield > 0) { const s = Math.min(target.shield, a); target.shield -= s; a -= s; }
  target.hp -= a;
  if (target.hp <= 0) {
    target.hp = 0; target.alive = false;
    if (target.veh !== null) freeVehicle(room, room.vehicles[target.veh]);
    if (src && src !== target) src.kills++;
    broadcast(room, {
      t: 'elim', victim: target.id, victimName: target.name,
      by: src ? src.id : 0, byName: src ? src.name : null, place: aliveCount(room) + 1,
    });
  } else if (!quiet) {
    broadcast(room, { t: 'hit', to: target.id, from: src ? src.id : 0 });
  }
}
function fire(room, ent, o, d, extraSpread = 0) {
  const w = W[ent.weapon];
  if (!ent.alive || !ent.inRound || ent.cool > 0 || ent.reloadT > 0) return false;
  if (ent.ammo <= 0) { startReload(ent); return false; }
  ent.ammo--; ent.cool = w.rate;
  const s = w.spread + extraSpread;
  let dd = [d[0] + (Math.random() * 2 - 1) * s, d[1] + (Math.random() * 2 - 1) * s, d[2] + (Math.random() * 2 - 1) * s];
  const len = Math.hypot(dd[0], dd[1], dd[2]) || 1;
  dd = dd.map(v => v / len);
  let best = null, bt = w.range;
  for (const t of room.ents.values()) {
    if (t === ent || !t.alive || !t.inRound) continue;
    // ثلاث كرات (قدمان، صدر، رأس) أكبر قليلاً لتعويض التأخر الشبكي
    for (const [oy, rr] of [[0.5, 0.7], [1.1, 1.0], [1.75, 0.6]]) {
      const tt = rayHit(o, dd, [t.x, t.y + oy, t.z], rr);
      if (tt > 0 && tt < bt) { bt = tt; best = t; }
    }
  }
  const reach = best ? bt : Math.min(w.range, 150);
  const end = [o[0] + dd[0] * reach, o[1] + dd[1] * reach, o[2] + dd[2] * reach];
  broadcast(room, { t: 'shot', from: ent.id, o, e: end, w: ent.weapon });
  if (best) applyDamage(room, best, w.dmg, ent);
  return true;
}
function startReload(e) {
  if (!e.alive || e.reloadT > 0 || e.ammo === W[e.weapon].mag) return;
  e.reloadT = W[e.weapon].reload;
}
function takePickup(room, e, p) {
  let used = false;
  if (p.kind === 'weapon') {
    if (e.human || e.weapon === 'pistol') { e.weapon = p.key; e.ammo = W[p.key].mag; e.reloadT = 0; used = true; }
  } else if (p.kind === 'heal') {
    if (e.hp < 100) { e.hp = Math.min(100, e.hp + 35); used = true; }
  } else if (e.shield < 100) { e.shield = Math.min(100, e.shield + 50); used = true; }
  if (!used) return false;
  room.taken.add(p.id);
  broadcast(room, { t: 'pickup', id: p.id, kind: p.kind, key: p.key, by: e.id });
  return true;
}
function botPickup(room, b) {
  for (const p of room.gen.pickups) {
    if (room.taken.has(p.id)) continue;
    if (Math.hypot(p.x - b.x, p.z - b.z) < 1.6) takePickup(room, b, p);
  }
}

/* ---------- البوتات ---------- */
function botThink(room, b, dt) {
  const cfg = room.cfg;
  b.retarget -= dt; b.trigger -= dt;
  let enemy = null, ed = 1e9;
  for (const f of room.ents.values()) {
    if (f === b || !f.alive || !f.inRound) continue;
    const d = Math.hypot(f.x - b.x, f.z - b.z);
    if (d < ed) { ed = d; enemy = f; }
  }
  b.combat = !!enemy && ed < 50 && room.grace <= 0;
  if (b.combat) { b.goal = { x: enemy.x, z: enemy.z }; b.yaw = Math.atan2(enemy.x - b.x, enemy.z - b.z); }
  else if (!b.goal || b.retarget <= 0) { b.goal = botGoal(room, b); b.retarget = 3 + Math.random() * 3; }
  if (b.goal) {
    const dx = b.goal.x - b.x, dz = b.goal.z - b.z, d = Math.hypot(dx, dz);
    const stop = b.combat ? 12 : 1.5;
    if (d > stop) {
      if (!b.combat) b.yaw = Math.atan2(dx, dz);
      const sp = 5.5 * dt;
      moveEntity(cfg, room.gen.obstacles, b, dx / d * sp, dz / d * sp);
    } else if (!b.combat) b.goal = null;
  }
  b.y = heightAt(cfg, b.x, b.z);
  if (enemy && b.combat && ed <= W[b.weapon].range * 0.8 && b.trigger <= 0) {
    if (b.ammo <= 0) startReload(b);
    else {
      const o = [b.x, b.y + 1.6, b.z];
      const d = [enemy.x - o[0], enemy.y + 1.1 - o[1], enemy.z - o[2]];
      if (fire(room, b, o, d, 0.02 + ed * 0.0008)) b.trigger = 0.35 + Math.random() * 0.4;
    }
  }
}
function botGoal(room, b) {
  const st = room.storm;
  if (Math.hypot(b.x - st.cx, b.z - st.cz) > st.r * 0.95) return { x: st.cx, z: st.cz };
  if (b.weapon === 'pistol') { const p = nearestPickup(room, b, 'weapon', 90); if (p) return { x: p.x, z: p.z }; }
  if (b.hp < 55) { const p = nearestPickup(room, b, 'heal', 90) || nearestPickup(room, b, 'shield', 90); if (p) return { x: p.x, z: p.z }; }
  const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * st.r * 0.7;
  return { x: st.cx + Math.cos(a) * rr, z: st.cz + Math.sin(a) * rr };
}
function nearestPickup(room, f, kind, range) {
  let best = null, bd = range;
  for (const p of room.gen.pickups) {
    if (room.taken.has(p.id) || p.kind !== kind) continue;
    const d = Math.hypot(p.x - f.x, p.z - f.z);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}
function freeVehicle(room, veh, notify = true) {
  if (!veh || !veh.driver) return;
  const d = room.ents.get(veh.driver);
  veh.driver = 0;
  if (d) { d.veh = null; if (notify && d.ws) send(d.ws, { t: 'exit' }); }
}
function resetVehicles(room) {
  for (const v of room.vehicles) { freeVehicle(room, v); v.x = v.hx; v.z = v.hz; v.y = v.hy; v.yaw = 0; }
}
function rayHit(o, d, c, r) {   // مع مساعدة تصويب بسيطة: يتسع القطر مع المسافة
  const ox = c[0] - o[0], oy = c[1] - o[1], oz = c[2] - o[2];
  const t = ox * d[0] + oy * d[1] + oz * d[2];
  if (t <= 0) return -1;
  const px = ox - d[0] * t, py = oy - d[1] * t, pz = oz - d[2] * t;
  return Math.hypot(px, py, pz) < r + t * 0.04 ? t : -1;
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* ---------- الاتصالات ---------- */
const wss = new WebSocketServer({ server, maxPayload: 4096 });
wss.on('connection', ws => {
  ws.room = null; ws.ent = null;
  ws.on('message', raw => {
    let m;
    try { m = JSON.parse(String(raw)); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'join') return onJoin(ws, m);
    if (!ws.room || !ws.ent) return;
    const room = ws.room, e = ws.ent;
    switch (m.t) {
      case 'state': {
        if (e.inRound && !e.alive) return;
        const nums = [m.x, m.y, m.z, m.yaw, m.pitch];
        if (!nums.every(Number.isFinite)) return;
        e.x = Math.max(-200, Math.min(200, m.x));
        e.z = Math.max(-200, Math.min(200, m.z));
        e.y = Math.max(-50, Math.min(200, m.y));
        e.yaw = m.yaw; e.pitch = Math.max(-0.1, Math.min(1.1, m.pitch));
        if (e.veh !== null) { const v = room.vehicles[e.veh]; v.x = e.x; v.y = e.y; v.z = e.z; v.yaw = e.yaw; e.y = e.y - 0.6; }
        break;
      }
      case 'shot': {
        if (room.phase !== 'play' || !e.alive || !e.inRound) return;
        const o = m.o, d = m.d;
        if (!Array.isArray(o) || !Array.isArray(d) || o.length !== 3 || d.length !== 3) return;
        if (![...o, ...d].every(Number.isFinite)) return;
        fire(room, e, o, d, 0);
        break;
      }
      case 'enter': {
        if (e.veh !== null || !room.vehicles.length || room.phase === 'end' || (e.inRound && !e.alive)) return;
        const v = room.vehicles[Number(m.id)];
        if (!v || v.driver || Math.hypot(v.x - e.x, v.z - e.z) > 5) return;
        v.driver = e.id; e.veh = v.id;
        send(ws, { t: 'enter', id: v.id });
        break;
      }
      case 'exit': if (e.veh !== null) freeVehicle(room, room.vehicles[e.veh]); break;
      case 'reload': if (room.phase === 'play' && e.alive) startReload(e); break;
      case 'pickup': {
        if (room.phase !== 'play' || !e.alive || !e.inRound) return;
        const p = room.gen.pickups[Number(m.id)];
        if (!p || room.taken.has(p.id)) return;
        if (Math.hypot(p.x - e.x, p.z - e.z) > 2.5) return;
        takePickup(room, e, p);
        break;
      }
    }
  });
  ws.on('close', () => {
    if (!ws.room || !ws.ent) return;
    if (ws.ent.veh !== null) freeVehicle(ws.room, ws.room.vehicles[ws.ent.veh], false);
    ws.room.ents.delete(ws.ent.id);
    if (ws.room.phase === 'play') checkWin(ws.room);
  });
});

function onJoin(ws, m) {
  if (ws.room) return;
  const room = rooms.get(String(m.world));
  if (!room) return send(ws, { t: 'error', msg: 'unknown_world' });
  const humans = [...room.ents.values()].filter(e => e.human).length;
  if (humans >= MAX_HUMANS) return send(ws, { t: 'error', msg: 'room_full' });
  const name = String(m.name || 'Player').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || 'Player';
  const skin = SKINS[m.skin] ? m.skin : 'dune_warden';
  const e = newEnt(room, name, skin, true);
  e.ws = ws;
  room.ents.set(e.id, e);
  ws.room = room; ws.ent = e;
  send(ws, {
    t: 'welcome', id: e.id, world: room.cfg.id, phase: room.phase, roundId: room.roundId,
    taken: [...room.taken], x: e.x, z: e.z, tm: room.timer,
  });
}

/* ---------- حلقة المحاكاة ---------- */
setInterval(() => { for (const room of rooms.values()) tickRoom(room, TICK); }, TICK * 1000);

server.listen(PORT, () => console.log(`Git Royale server on http://localhost:${PORT}`));
