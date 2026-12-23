// منطق مشترك بين المتصفح والسيرفر: العوالم، التوليد الحتمي، الحركة، الأسلحة، الجلود.
// أي تعديل هنا يؤثر على الطرفين، لذلك يجب أن يبقى بلا أي اعتماد على DOM أو Three.js.

export const WORLDS = {
  crystal: {
    id: 'crystal', seed: 1001, water: true, amp: 1, freq: 1,
    sky: 0x9fdcff, fogNear: 110, fogFar: 330, hemi: [0xe3f4ff, 0x4b6b35], sun: 0xfff3d6,
    trees: 220, rocks: 90, buildings: 14, emissive: false,
    cols: { low: 0xe8d59a, mid: 0x5aa04a, high: 0x3d7d3a, peak: 0x80786e },
    waterCol: 0x2b82d9, treeLeaf: 0x2f8a3a, bldg: [0xe9d8a6, 0xb5838d, 0x6d6875, 0xffcb77, 0x90be6d, 0x9ecae1, 0xf4a261],
  },
  desert: {
    id: 'desert', seed: 2002, water: false, amp: 0.8, freq: 0.8,
    sky: 0xf6c890, fogNear: 90, fogFar: 300, hemi: [0xfff0d0, 0x8a6a3a], sun: 0xffe0a0,
    trees: 25, rocks: 120, buildings: 18, emissive: false,
    cols: { low: 0xe9c46a, mid: 0xd9a05b, high: 0xc07f45, peak: 0x9d6b4e },
    waterCol: 0, treeLeaf: 0x6f8f3a, bldg: [0xd9b38c, 0xc9a27e, 0xe8cfa6, 0xb7865b],
  },
  frost: {
    id: 'frost', seed: 3003, water: true, amp: 2.2, freq: 1.2,
    sky: 0x2c3e6b, fogNear: 100, fogFar: 300, hemi: [0xbfd8ff, 0x566c8a], sun: 0xdde8ff,
    trees: 90, rocks: 60, buildings: 8, emissive: false,
    cols: { low: 0xb8dcef, mid: 0xeaf6ff, high: 0xdfe9f5, peak: 0xffffff },
    waterCol: 0x5fa8d3, treeLeaf: 0x2e5e56, bldg: [0x9fb3c8, 0x6d86a3, 0xcad7e6],
  },
  neon: {
    id: 'neon', seed: 4004, water: false, amp: 0.3, freq: 0.6,
    sky: 0x12061f, fogNear: 80, fogFar: 260, hemi: [0x8a6bff, 0x1b0f33], sun: 0xff7ad9,
    trees: 0, rocks: 10, buildings: 60, emissive: true,
    cols: { low: 0x1d1433, mid: 0x2a1b4d, high: 0x33205c, peak: 0x3d2a6e }, waterCol: 0, treeLeaf: 0x00e5ff,
    bldg: [0x00e5ff, 0xff3ea5, 0x7c4dff, 0xffd166, 0x06d6a0],
  },
  galaxy: {
    id: 'galaxy', seed: 5005, water: false, amp: 1.3, freq: 0.9, grav: 14, jump: 9.5, vehicles: 6,
    sky: 0x02030a, fogNear: 140, fogFar: 420, hemi: [0x9a8cff, 0x1a1440], sun: 0xcfd8ff,
    trees: 0, rocks: 140, buildings: 26, emissive: true,
    cols: { low: 0x3a3560, mid: 0x4b4a8a, high: 0x6a5fb0, peak: 0xb9a9ff }, waterCol: 0, treeLeaf: 0,
    bldg: [0x7fe7ff, 0xb18cff, 0xff7ad9, 0xffffff, 0x6ef0b5],
  },
};

// الجلود: أسماء أصلية وتصنيفات نادرة. الأسطورية والميثيكية تحصل على وهج.
export const SKINS = {
  dune_warden:    { rarity: 'common',    body: 0xb08d57, trim: 0x6b5335, aura: null },
  frost_ranger:   { rarity: 'rare',      body: 0x4fb3ff, trim: 0xe6f7ff, aura: null },
  neon_rogue:     { rarity: 'epic',      body: 0x8c3cff, trim: 0x00ffd5, aura: 0x00ffd5 },
  nova_krait:     { rarity: 'legendary', body: 0x1f0f3d, trim: 0xd45cff, aura: 0xd45cff },
  blaze_vortex:   { rarity: 'legendary', body: 0xff4d12, trim: 0xffd34d, aura: 0xff8a00 },
  tempest_oracle: { rarity: 'mythic',    body: 0x2be2ff, trim: 0xffffff, aura: 0x9ff7ff },
  aurum_knight:   { rarity: 'mythic',    body: 0xffc83d, trim: 0xffffff, aura: 0xfff2a8 },
  glitch_phantom: { rarity: 'mythic',    body: 0x101820, trim: 0x39ff14, aura: 0x39ff14 },
};
export const SKIN_IDS = Object.keys(SKINS);

export const W = {
  pistol: { key: 'weapon_pistol', dmg: 18, rate: 0.3, mag: 12, range: 120, spread: 0.012, reload: 1.1, color: 0xcccccc },
  rifle:  { key: 'weapon_rifle',  dmg: 11, rate: 0.1, mag: 30, range: 200, spread: 0.025, reload: 1.8, color: 0x44aaff },
  sniper: { key: 'weapon_sniper', dmg: 75, rate: 1.2, mag: 5,  range: 400, spread: 0.002, reload: 2.4, color: 0xffaa33 },
};

// مراحل العاصفة: مدة الانتظار ومدة الانكماش والنصف قطر الهدف والضرر في الثانية
export const PHASES = [
  { wait: 35, r: 150, dur: 45, dps: 1 },
  { wait: 20, r: 75,  dur: 35, dps: 3 },
  { wait: 12, r: 30,  dur: 25, dps: 6 },
  { wait: 8,  r: 6,   dur: 18, dps: 10 },
];

export function mulberry32(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function heightAt(cfg, x, z) {
  const f = cfg.freq, a = cfg.amp;
  const d = Math.hypot(x, z);
  let h = (Math.sin(x * 0.031 * f) * Math.cos(z * 0.027 * f) * 9
        + Math.sin((x + z) * 0.073 * f + 1.3) * 3.2
        + Math.cos(x * 0.11 * f - z * 0.093 * f) * 1.4
        + Math.sin(x * 0.2 * f + z * 0.17 * f) * 0.6) * a;
  if (cfg.water) h -= Math.max(0, d - 140) * 0.35;
  return h;
}

// يولّد كل ما يحتاجه العالم بشكل حتمي من البذرة: أشجار، صخور، مباني، التقاطات، نقاط انطلاق
export function generate(cfg) {
  const rng = mulberry32(cfg.seed);
  const trees = [], rocks = [], buildings = [], pickups = [], spawns = [], obstacles = [], vehicles = [];
  const minLand = cfg.water ? 1.5 : -999;
  const maxLand = cfg.water ? 11 : 999;
  const place = (n, minH, maxH, fn) => {
    let placed = 0, tries = 0;
    while (placed < n && tries < n * 30) {
      tries++;
      const x = (rng() * 2 - 1) * 185, z = (rng() * 2 - 1) * 185;
      const h = heightAt(cfg, x, z);
      if (h < minH || h > maxH || Math.hypot(x, z) < 8) continue;
      fn(x, z, h); placed++;
    }
  };
  place(cfg.trees, minLand, maxLand, (x, z, h) => {
    const s = 0.8 + rng() * 0.6, rot = rng() * 6;
    trees.push({ x, z, h, s, rot });
    obstacles.push({ x, z, r: 0.9 * s });
  });
  place(cfg.rocks, cfg.water ? 0.5 : -999, 999, (x, z, h) => {
    const s = 0.7 + rng() * 1.0, rot = rng() * 3;
    rocks.push({ x, z, h, s, rot });
    obstacles.push({ x, z, r: 1.0 * s });
  });
  place(cfg.buildings, cfg.water ? 2 : -999, 999, (x, z, h) => {
    const w = 7 + rng() * 5, d = 7 + rng() * 5, ht = 8 + rng() * 10;
    const color = cfg.bldg[Math.floor(rng() * cfg.bldg.length)];
    buildings.push({ x, z, h, w, d, ht, color });
    obstacles.push({ x, z, r: Math.max(w, d) * 0.5 + 0.4 });
  });
  place(60, minLand, 999, (x, z, h) => {
    const r = rng();
    let kind, key = null;
    if (r < 0.4) { kind = 'weapon'; key = ['rifle', 'sniper', 'pistol'][Math.floor(rng() * 3)]; }
    else if (r < 0.7) kind = 'heal';
    else kind = 'shield';
    pickups.push({ id: pickups.length, kind, key, x, z, h });
  });
  place(60, cfg.water ? 1.5 : -999, 999, (x, z) => spawns.push({ x, z }));
  place(cfg.vehicles || 0, -999, 999, (x, z, h) => vehicles.push({ id: vehicles.length, x, z, h }));
  return { trees, rocks, buildings, pickups, spawns, obstacles, vehicles };
}

export function moveEntity(cfg, obstacles, e, dx, dz) {
  let nx = Math.max(-190, Math.min(190, e.x + dx));
  let nz = Math.max(-190, Math.min(190, e.z + dz));
  if (cfg.water && heightAt(cfg, nx, nz) < -1) {
    if (heightAt(cfg, e.x + dx, e.z) >= -1) nz = e.z;
    else if (heightAt(cfg, e.x, e.z + dz) >= -1) nx = e.x;
    else return;
  }
  for (const o of obstacles) {
    const ox = nx - o.x, oz = nz - o.z, d = Math.hypot(ox, oz), m = o.r + 0.45;
    if (d < m && d > 1e-4) { nx = o.x + ox / d * m; nz = o.z + oz / d * m; }
  }
  e.x = nx; e.z = nz;
}

export function raySphere(o, d, c, r) {
  const ox = o[0] - c[0], oy = o[1] - c[1], oz = o[2] - c[2];
  const b = ox * d[0] + oy * d[1] + oz * d[2];
  const cc = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - cc;
  if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc);
  return t > 0 ? t : -1;
}
