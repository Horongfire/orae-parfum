/* ORAE, day: what the light is doing at every hour, from five in the morning round to five again */
import * as THREE from 'three';
export const V3 = THREE.Vector3, clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const C = (h, k = 1) => { const c = new THREE.Color(h); return [c.r * k, c.g * k, c.b * k]; };
/* hour, top of the sky, middle, horizon, glow round the sun, clouds, sunlight, water, light from everywhere, exposure */
const K = [
  [4.6, C('#101d3a', .8), C('#38486f', .8), C('#b98a86', .8), [.55, .26, .16], C('#8d7f95', .7), [0, 0, 0], C('#122233'), C('#6f7fa6', .42), 1.45],
  [5.5, C('#1f3862'), C('#8c7f9c'), C('#f0a577', 1.1), [1.3, .56, .26], C('#e79a86', 1.0), [1.6, .62, .26], C('#1a2f3c'), C('#a08f9c', .5), 1.18],
  [6.6, C('#34609c'), C('#d9ae95'), C('#ffd3a0', 1.25), [1.5, .82, .42], C('#ffcfa8', 1.2), [6.4, 3.7, 1.9], C('#23474f'), C('#c0aca2', .6), .98],
  [9.0, C('#2f6db8'), C('#93bfe4'), C('#dbe8ee', 1.15), [.9, .75, .55], C('#ffffff', 1.25), [8.6, 7.2, 5.5], C('#1d5560'), C('#b9cbdc', .8), .84],
  [13, C('#1f5fb4'), C('#74aee2'), C('#cfe3ee', 1.1), [.7, .66, .56], C('#ffffff', 1.3), [9.6, 8.8, 7.6], C('#136273'), C('#b5cfe6', .9), .78],
  [15.2, C('#2560ae'), C('#86b2da'), C('#e6e4da', 1.12), [.8, .68, .5], C('#fff6e6', 1.3), [9.2, 7.8, 6.0], C('#155c6c'), C('#b5cbe0', .85), .8],
  [16.9, C('#2f5a9c'), C('#cba79a'), C('#ffd49a', 1.2), [1.2, .8, .42], C('#ffe4bd', 1.25), [8.2, 5.9, 3.5], C('#1e5560'), C('#c3b9ab', .72), .88],
  [18.0, C('#2b3a78'), C('#c4707a'), C('#ff9a54', 1.35), [2.0, .72, .28], C('#ff8d6a', 1.25), [5.6, 2.1, .78], C('#253a4e'), C('#a8848e', .58), 1.0],
  [19.0, C('#141a44'), C('#6a3f6c'), C('#d9683f', 1.05), [1.2, .34, .14], C('#a4506a', .8), [.5, .13, .05], C('#1a2236'), C('#6c5a80', .42), 1.3],
  [20.6, C('#080f22'), C('#1a2947'), C('#4e5270', .9), [0, 0, 0], C('#475878', .8), [0, 0, 0], C('#0b1826'), C('#5c74a0', .6), 1.7],
  [27.4, C('#080f22'), C('#1a2947'), C('#444e6c', .9), [0, 0, 0], C('#475878', .8), [0, 0, 0], C('#0b1826'), C('#5c74a0', .6), 1.7],
  [28.6, C('#101d3a', .8), C('#38486f', .8), C('#b98a86', .8), [.55, .26, .16], C('#8d7f95', .7), [0, 0, 0], C('#122233'), C('#6f7fa6', .42), 1.45]];
export function light(H, out) {
  let h = H; if (h < 4.6) h += 24; if (h > 28.6) h -= 24; let i = 0; while (i < K.length - 2 && h > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], t = clamp((h - a[0]) / (b[0] - a[0]));
  const m = (j) => a[j].map((x, q) => lerp(x, b[j][q], t)); out.zen = m(1); out.mid = m(2); out.hor = m(3); out.glow = m(4); out.cloud = m(5); out.sunC = m(6); out.sea = m(7); out.amb = m(8); out.exp = lerp(a[9], b[9], t);
  const s = (h - 5.35) / 13.3, el = Math.sin(s * Math.PI) * 1.02 * (s > 1 || s < 0 ? 1.4 : 1), az = lerp(-0.80, 0.70, clamp(s, -0.15, 1.15)); out.sun = new V3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  const n = h < 18 && h > 6 ? 0 : h >= 18 ? ss(19.0, 20.8, h) * (1 - ss(27.6, 28.6, h)) : 0; out.night = n; const u = clamp((h - 19.2) / 9), me = lerp(0.06, 0.27, Math.sin(u * Math.PI)), ma = lerp(-0.98, -0.02, u); out.moon = new V3(Math.sin(ma) * Math.cos(me), Math.sin(me), -Math.cos(ma) * Math.cos(me));
  const day = Math.max(...out.sunC) > 0.02 && out.sun.y > 0; out.L = (day ? out.sun : out.moon).clone(); if (day) { out.L.y = Math.max(out.L.y, 0.075); out.L.normalize(); out.LC = out.sunC; } else { out.LC = [1.9 * n, 2.5 * n, 3.7 * n]; }
  out.sunK = out.sun.y > -0.03 ? out.sunC.map((x) => x * 9 + 2 * (out.glow[0] > .3 ? 1 : 0)) : [0, 0, 0]; return out;
}
export const SCENT = [
  { name: 'First Light', hour: 5.9, abs: [.10, .46, 1.55], notes: 'Fig leaf, bergamot, cold air' },
  { name: 'Salt Air', hour: 14.0, abs: [1.25, .26, .36], notes: 'Sea wind, warm stone, white cedar' },
  { name: 'Night Fig', hour: 23.0, abs: [1.05, 3.1, 1.12], notes: 'Ripe fig, plum skin, a little smoke' }];
export const clock = (H) => { const m = Math.round(((H % 24) + 24) % 24 * 60) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
