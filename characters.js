// شخصيات ثلاثية الأبعاد مفصّلة: كل شخصية نموذج مستقل بأطراف منفصلة (رأس، ذراعان، ساقان)
// تتحرك عند المشي وتقفز عند القفز. الأشكال مبنية بالكود، ويمكن لاحقاً استبدالها بملفات GLB.
import * as THREE from './vendor/three.module.min.js';
import { SKINS } from './shared/world.js';

const SKIN = 0xffd7b0;
const lam = (c, glow = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: glow ? c : 0x000000, emissiveIntensity: glow });
const add = (p, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); p.add(m); return m; };
const box = (p, w, h, d, mat, x, y, z) => add(p, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
const ball = (p, r, mat, x, y, z) => add(p, new THREE.SphereGeometry(r, 16, 12), mat, x, y, z);
const cone = (p, r, h, mat, x, y, z, seg = 6) => add(p, new THREE.ConeGeometry(r, h, seg), mat, x, y, z);
const cyl = (p, rt, rb, h, mat, x, y, z, seg = 16) => add(p, new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z);
const ring = (p, R, r, mat, x, y, z, flat = true) => { const m = add(p, new THREE.TorusGeometry(R, r, 8, 28), mat, x, y, z); if (flat) m.rotation.x = Math.PI / 2; return m; };
const group = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };

function limb(parent, x, y, z, w, len, d, mat, capMat) {
  const pv = group(parent, x, y, z);
  box(pv, w, len, d, mat, 0, -len / 2, 0);
  if (capMat) box(pv, w * 1.18, len * 0.26, d * 1.18, capMat, 0, -len * 0.87, 0);
  return pv;
}

// الهيكل المشترك: كل جزء في مجموعة محورها المفصل ليدور بشكل صحيح
function base(P) {
  const g = new THREE.Group(), upper = group(g, 0, 0, 0);
  const main = lam(P.main), trim = lam(P.trim), dark = lam(P.dark);
  box(upper, 0.78, 0.9, 0.46, main, 0, 1.05, 0);
  box(upper, 0.82, 0.13, 0.5, trim, 0, 0.66, 0);
  const headG = group(upper, 0, 1.74, 0);
  const face = ball(headG, 0.3, lam(P.skin ?? SKIN), 0, 0, 0);
  const eye = lam(0x1a2233);
  box(face, 0.06, 0.07, 0.02, eye, 0.1, 0.03, 0.29);
  box(face, 0.06, 0.07, 0.02, eye, -0.1, 0.03, 0.29);
  const sleeve = P.sleeve ? lam(P.sleeve) : main;
  const glove = () => lam(P.glove ?? P.dark, P.gloveGlow || 0);
  const boot = () => lam(P.boots ?? P.trim, P.bootGlow || 0);
  const armA = limb(upper, 0.54, 1.45, 0, 0.24, 0.66, 0.26, sleeve, glove());
  const armB = limb(upper, -0.54, 1.45, 0, 0.24, 0.66, 0.26, sleeve, glove());
  const legA = limb(g, 0.2, 0.76, 0, 0.3, 0.76, 0.32, dark, boot());
  const legB = limb(g, -0.2, 0.76, 0, 0.3, 0.76, 0.32, dark, boot());
  const gun = box(g, 0.14, 0.16, 0.7, lam(0xcccccc), 0.54, 1.3, 0.5);
  armA.rotation.x = -1.4;          // الذراع اليمنى ترفع السلاح للأمام
  return { g, upper, headG, face, armA, armB, legA, legB, gun, sway: [], flick: [], orbit: [], hover: 0, phase: 0, skirt: null };
}

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// تفاصيل كل شخصية
const FX = {
  aurum_knight(r, P) {
    r.face.visible = false;
    const gold = lam(P.main), teal = lam(0x2a9fb0);
    box(r.headG, 0.56, 0.58, 0.56, gold, 0, 0.03, 0);
    box(r.headG, 0.44, 0.09, 0.06, lam(0x1a1208), 0, 0.02, 0.29);
    box(r.headG, 0.1, 0.2, 0.42, lam(P.trim), 0, 0.38, 0);
    ball(r.upper, 0.23, gold, 0.58, 1.52, 0).scale.set(1, 0.7, 1.1);
    ball(r.upper, 0.23, gold, -0.58, 1.52, 0).scale.set(1, 0.7, 1.1);
    box(r.upper, 0.34, 0.6, 0.04, teal, 0, 0.95, 0.25);
    const sc = group(r.upper, 0, 1.52, -0.26);
    box(sc, 0.24, 0.9, 0.06, teal, 0, -0.45, 0);
    r.sway.push({ o: sc, base: 0.15, amp: 0.1, ph: 0 });
    const hg = group(r.upper, -0.12, 1.2, -0.34); hg.rotation.z = 0.6;
    box(hg, 0.07, 0.9, 0.07, lam(0x6b4a2b), 0, 0, 0);
    box(hg, 0.3, 0.22, 0.22, lam(0xffc04d, 0.6), 0, 0.5, 0);
  },
  frost_ranger(r, P) {
    const blue = lam(P.main), white = lam(0xf2f8ff), brown = lam(0x6b4a2b);
    ball(r.headG, 0.37, blue, 0, 0.04, -0.09);
    ring(r.headG, 0.3, 0.05, white, 0, 0.02, 0.12, false);
    box(r.headG, 0.34, 0.7, 0.1, lam(0xdfe9f5), 0, -0.35, -0.3);
    box(r.armA, 0.3, 0.12, 0.3, white, 0, -0.46, 0);
    box(r.armB, 0.3, 0.12, 0.3, white, 0, -0.46, 0);
    box(r.legA, 0.4, 0.14, 0.4, white, 0, -0.58, 0);
    box(r.legB, 0.4, 0.14, 0.4, white, 0, -0.58, 0);
    box(r.g, 0.86, 0.38, 0.54, blue, 0, 0.62, 0);
    box(r.upper, 0.2, 0.32, 0.03, lam(0xcfe6ff, 0.3), 0, 1.0, 0.24);
    const qv = group(r.upper, 0.28, 1.3, -0.34); qv.rotation.z = -0.35;
    cyl(qv, 0.09, 0.09, 0.6, brown, 0, 0, 0, 10);
    for (let i = 0; i < 3; i++) box(qv, 0.04, 0.14, 0.04, lam(0x4fd0ff, 0.5), (i - 1) * 0.045, 0.36, 0);
  },
  blaze_vortex(r, P) {
    const fo = lam(0xff7a1a, 0.6), fy = lam(0xffd43d, 0.7);
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) / 3;
      const c = cone(r.headG, 0.1 + (i % 2) * 0.04, 0.5 + (3 - Math.abs(i - 3)) * 0.15, i % 2 ? fy : fo, a * 0.26, 0.38, -0.05 - Math.abs(a) * 0.05, 5);
      c.rotation.z = -a * 0.5;
      r.flick.push({ o: c, ph: i, base: 1, amp: 0.18 });
    }
    for (const s of [1, -1]) { const c = cone(r.upper, 0.2, 0.5, lam(P.trim, 0.3), s * 0.6, 1.7, 0); c.rotation.z = -s * 0.5; }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const c = cone(r.g, 0.14, 0.5, i % 2 ? fy : fo, Math.sin(a) * 0.34, 0.5, Math.cos(a) * 0.3, 5);
      c.rotation.x = Math.PI;
      r.flick.push({ o: c, ph: i + 3, base: 1, amp: 0.2 });
    }
    ball(r.upper, 0.1, lam(0xffe066, 1), 0, 1.1, 0.25);
  },
  nova_krait(r, P) {
    r.face.visible = false;
    const hood = lam(0x1e1338), pur = lam(0xb15cff, 1);
    ball(r.headG, 0.4, hood, 0, 0.03, -0.04);
    ball(r.headG, 0.26, lam(0x05030a), 0, 0, 0.12);
    box(r.headG, 0.08, 0.05, 0.02, pur, 0.1, 0.02, 0.385);
    box(r.headG, 0.08, 0.05, 0.02, pur, -0.1, 0.02, 0.385);
    const sc = group(r.upper, 0, 1.55, -0.27);
    box(sc, 0.9, 1.15, 0.07, hood, 0, -0.58, 0);
    r.sway.push({ o: sc, base: 0.08, amp: 0.06, ph: 1 });
    box(r.upper, 0.05, 0.7, 0.02, pur, 0, 1.05, 0.24);
    box(r.upper, 0.05, 0.4, 0.02, pur, 0.2, 1.15, 0.24).rotation.z = 0.5;
    box(r.upper, 0.05, 0.4, 0.02, pur, -0.2, 1.15, 0.24).rotation.z = -0.5;
    box(r.armA, 0.04, 0.5, 0.27, pur, 0, -0.33, 0);
    box(r.armB, 0.04, 0.5, 0.27, pur, 0, -0.33, 0);
    box(r.legA, 0.04, 0.55, 0.33, pur, 0, -0.4, 0);
    box(r.legB, 0.04, 0.55, 0.33, pur, 0, -0.4, 0);
    for (const s of [1, -1]) { const c = cone(r.upper, 0.12, 0.4, lam(P.trim, 0.4), s * 0.58, 1.7, 0, 5); c.rotation.z = -s * 0.3; }
  },
  tempest_oracle(r, P) {
    r.hover = 0.32;
    r.legA.visible = false; r.legB.visible = false;
    const white = lam(0xf4f7ff), gold = lam(0xffd34d, 0.4), cy = lam(0x35e6ff, 0.9);
    r.skirt = cyl(r.g, 0.3, 0.64, 1.0, white, 0, 0.72, 0);
    ring(r.g, 0.62, 0.04, gold, 0, 0.24, 0);
    const tail = cone(r.g, 0.26, 0.7, cy, 0, 0, 0, 8); tail.rotation.x = Math.PI;
    r.flick.push({ o: tail, ph: 0, base: 1, amp: 0.2 });
    ball(r.headG, 0.37, white, 0, 0.04, -0.09);
    ring(r.headG, 0.3, 0.035, gold, 0, 0.62, -0.05);
    box(r.upper, 0.08, 0.9, 0.02, gold, 0, 1.05, 0.24);
    box(r.armA, 0.3, 0.1, 0.3, gold, 0, -0.4, 0);
    box(r.armB, 0.3, 0.1, 0.3, gold, 0, -0.4, 0);
  },
  glitch_phantom(r, P) {
    r.face.visible = false;
    const blk = lam(0x070b10), gr = lam(0x39ff14, 1);
    ball(r.headG, 0.38, blk, 0, 0.03, -0.05);
    ball(r.headG, 0.25, lam(0x020406), 0, 0, 0.12);
    box(r.headG, 0.09, 0.06, 0.02, gr, 0.1, 0.03, 0.385);
    box(r.headG, 0.09, 0.06, 0.02, gr, -0.1, 0.03, 0.385);
    for (let i = 0; i < 8; i++) box(r.upper, 0.08, 0.08, 0.03, gr, (rnd() - 0.5) * 0.7, 0.7 + rnd() * 0.8, 0.24);
    for (let i = 0; i < 11; i++) {
      const s = 0.07 + rnd() * 0.07;
      const m = box(r.g, s, s, s, gr, 0, 1, 0);
      r.orbit.push({ m, a: rnd() * 6.28, rad: 0.7 + rnd() * 0.35, h: 0.3 + rnd() * 1.7, sp: (0.6 + rnd()) * (i % 2 ? 1 : -1) });
    }
  },
  dune_warden(r, P) {
    const cream = lam(0xeadcb5);
    ball(r.headG, 0.34, cream, 0, 0.12, -0.02).scale.set(1, 0.85, 1);
    box(r.headG, 0.46, 0.1, 0.06, lam(0x222222), 0, 0.04, 0.29);
    box(r.headG, 0.4, 0.06, 0.02, lam(0x4fd0ff, 0.5), 0, 0.04, 0.325);
    const sc = group(r.upper, 0, 1.5, -0.26);
    box(sc, 0.7, 0.7, 0.06, lam(0x8a6a3a), 0, -0.35, 0);
    r.sway.push({ o: sc, base: 0.1, amp: 0.08, ph: 2 });
  },
  neon_rogue(r, P) {
    const cy = lam(0x00ffd5, 1);
    box(r.headG, 0.5, 0.12, 0.08, cy, 0, 0.04, 0.29);
    for (let i = -1; i <= 1; i++) { const c = cone(r.headG, 0.07, 0.34, cy, i * 0.12, 0.38, -0.02, 5); c.rotation.z = -i * 0.3; }
    box(r.upper, 0.05, 0.7, 0.02, cy, 0, 1.05, 0.24);
    box(r.armA, 0.04, 0.5, 0.27, cy, 0, -0.33, 0);
    box(r.armB, 0.04, 0.5, 0.27, cy, 0, -0.33, 0);
  },
};

const PAL = {
  aurum_knight:   { main: 0xd9a441, trim: 0x8c5a1e, dark: 0x6b4a1c, boots: 0x8c5a1e, glove: 0x6b4a1c },
  frost_ranger:   { main: 0x2f6bd1, trim: 0x5a3b22, dark: 0x1f3f86, boots: 0x1f3f86, glove: 0x3a2a1c },
  blaze_vortex:   { main: 0xf26a1b, trim: 0xffc23d, dark: 0x4a2a1a, boots: 0xff8a1f, glove: 0x2a1a12 },
  nova_krait:     { main: 0x241743, trim: 0x8a3cff, dark: 0x120a24, boots: 0x2a1a50, glove: 0x120a24 },
  tempest_oracle: { main: 0xf4f7ff, trim: 0xffd34d, dark: 0xe8eefc, boots: 0x35e6ff, glove: 0x35e6ff, gloveGlow: 0.8, sleeve: 0xf4f7ff },
  glitch_phantom: { main: 0x0b1117, trim: 0x39ff14, dark: 0x05080c, boots: 0x39ff14, bootGlow: 0.9, glove: 0x39ff14, gloveGlow: 0.8, skin: 0x05080c },
  dune_warden:    { main: 0xb08d57, trim: 0x6b5335, dark: 0x4a3a24, boots: 0x6b5335, glove: 0x4a3a24 },
  neon_rogue:     { main: 0x6a2bd6, trim: 0x00ffd5, dark: 0x1b1033, boots: 0x00ffd5, glove: 0x1b1033 },
};

export function buildCharacter(skinId) {
  const id = PAL[skinId] ? skinId : 'dune_warden';
  const P = PAL[id];
  const rig = base(P);
  (FX[id] || (() => {}))(rig, P);
  const group_ = new THREE.Group();
  group_.add(rig.g);
  const S = SKINS[id];
  let aura = null;
  if (S && S.aura) {
    aura = ring(group_, 0.75, 0.05, new THREE.MeshBasicMaterial({ color: S.aura }), 0, 0.05, 0);
  }
  if (S && S.rarity === 'mythic') {
    const halo = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 12), new THREE.MeshBasicMaterial({ color: S.aura, transparent: true, opacity: 0.12, depthWrite: false }));
    halo.position.y = 1.1; group_.add(halo);
  }
  return { group: group_, gun: rig.gun, aura, rig, yaw: 0, target: null };
}

// st: { speed: 0..1, air: bool }
export function animateRig(r, st, dt, now) {
  const speed = st.speed || 0, air = !!st.air;
  const k = 1 - Math.pow(0.0005, dt);
  r.phase += dt * (6 + speed * 8);
  const sw = Math.sin(r.phase) * 0.95 * speed;
  const ease = (o, ax, t) => { o.rotation[ax] += (t - o.rotation[ax]) * k; };
  ease(r.legA, 'x', air ? -0.75 : sw);
  ease(r.legB, 'x', air ? 0.45 : -sw);
  ease(r.armB, 'x', air ? -2.6 : -sw * 0.9);
  ease(r.armA, 'x', air ? -1.8 : -1.4 + Math.sin(r.phase * 2) * 0.04 * speed);
  ease(r.armB, 'z', air ? -0.35 : -0.08);
  ease(r.armA, 'z', air ? 0.25 : 0.05);
  ease(r.upper, 'x', air ? -0.05 : 0.12 * speed);
  const bob = air ? 0.05 : Math.abs(Math.cos(r.phase)) * 0.07 * speed + Math.sin(now * 2) * 0.012;
  r.upper.position.y += (bob - r.upper.position.y) * k;
  r.g.position.y = r.hover + (r.hover ? Math.sin(now * 2) * 0.05 : 0);
  for (const s of r.sway) s.o.rotation.x = s.base + speed * 0.55 + (air ? 0.5 : 0) + Math.sin(now * 4 + s.ph) * s.amp;
  for (const f of r.flick) f.o.scale.y = f.base * (1 + Math.sin(now * 9 + f.ph * 1.7) * f.amp);
  for (const o of r.orbit) {
    const a = o.a + now * o.sp, q = 0.07;
    o.m.position.set(Math.round(Math.cos(a) * o.rad / q) * q, o.h + Math.round(Math.sin(now * 2 + o.a) * 0.15 / q) * q, Math.round(Math.sin(a) * o.rad / q) * q);
  }
  if (r.skirt) { r.skirt.rotation.z = Math.sin(now * 2) * 0.03; r.skirt.scale.x = 1 + speed * 0.05; }
}
