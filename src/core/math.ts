// Small allocation-friendly math kit used by the simulation, the baker and the tests.
// Convention: right-handed, +Y up, -Z forward (same as the render engine).

export class V3 {
  constructor(public x = 0, public y = 0, public z = 0) {}
  set(x: number, y: number, z: number) { this.x = x; this.y = y; this.z = z; return this; }
  copy(a: V3) { this.x = a.x; this.y = a.y; this.z = a.z; return this; }
  clone() { return new V3(this.x, this.y, this.z); }
  add(a: V3) { this.x += a.x; this.y += a.y; this.z += a.z; return this; }
  sub(a: V3) { this.x -= a.x; this.y -= a.y; this.z -= a.z; return this; }
  addS(a: V3, s: number) { this.x += a.x * s; this.y += a.y * s; this.z += a.z * s; return this; }
  mul(s: number) { this.x *= s; this.y *= s; this.z *= s; return this; }
  dot(a: V3) { return this.x * a.x + this.y * a.y + this.z * a.z; }
  len() { return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z); }
  len2() { return this.x * this.x + this.y * this.y + this.z * this.z; }
  norm() { const l = this.len(); return l > 1e-9 ? this.mul(1 / l) : this; }
  cross(a: V3) {
    const x = this.y * a.z - this.z * a.y, y = this.z * a.x - this.x * a.z, z = this.x * a.y - this.y * a.x;
    return this.set(x, y, z);
  }
  dist(a: V3) { return Math.hypot(this.x - a.x, this.y - a.y, this.z - a.z); }
  lerp(a: V3, t: number) { this.x += (a.x - this.x) * t; this.y += (a.y - this.y) * t; this.z += (a.z - this.z) * t; return this; }
}

export const v3 = (x = 0, y = 0, z = 0) => new V3(x, y, z);
export const add = (a: V3, b: V3) => new V3(a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (a: V3, b: V3) => new V3(a.x - b.x, a.y - b.y, a.z - b.z);
export const scale = (a: V3, s: number) => new V3(a.x * s, a.y * s, a.z * s);
export const cross = (a: V3, b: V3) => new V3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
export const mix3 = (a: V3, b: V3, t: number) => new V3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Frame-rate independent approach factor. */
export const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt);

export class Quat {
  constructor(public x = 0, public y = 0, public z = 0, public w = 1) {}
  copy(q: Quat) { this.x = q.x; this.y = q.y; this.z = q.z; this.w = q.w; return this; }
  clone() { return new Quat(this.x, this.y, this.z, this.w); }
  static axis(ax: number, ay: number, az: number, ang: number) {
    const s = Math.sin(ang / 2);
    return new Quat(ax * s, ay * s, az * s, Math.cos(ang / 2));
  }
  /** this = this * q (q applied in local space) */
  mul(q: Quat) {
    const { x, y, z, w } = this;
    this.x = w * q.x + x * q.w + y * q.z - z * q.y;
    this.y = w * q.y - x * q.z + y * q.w + z * q.x;
    this.z = w * q.z + x * q.y - y * q.x + z * q.w;
    this.w = w * q.w - x * q.x - y * q.y - z * q.z;
    return this;
  }
  norm() {
    const l = Math.hypot(this.x, this.y, this.z, this.w) || 1;
    this.x /= l; this.y /= l; this.z /= l; this.w /= l; return this;
  }
  rot(v: V3, out = new V3()) {
    const { x, y, z, w } = this;
    const tx = 2 * (y * v.z - z * v.y), ty = 2 * (z * v.x - x * v.z), tz = 2 * (x * v.y - y * v.x);
    return out.set(v.x + w * tx + y * tz - z * ty, v.y + w * ty + z * tx - x * tz, v.z + w * tz + x * ty - y * tx);
  }
  unrot(v: V3, out = new V3()) {
    const x = -this.x, y = -this.y, z = -this.z, w = this.w;
    const tx = 2 * (y * v.z - z * v.y), ty = 2 * (z * v.x - x * v.z), tz = 2 * (x * v.y - y * v.x);
    return out.set(v.x + w * tx + y * tz - z * ty, v.y + w * ty + z * tx - x * tz, v.z + w * tz + x * ty - y * tx);
  }
  fwd(out = new V3()) { return this.rot(FWD, out); }
  up(out = new V3()) { return this.rot(UP, out); }
  right(out = new V3()) { return this.rot(RIGHT, out); }
  slerp(q: Quat, t: number) {
    let d = this.x * q.x + this.y * q.y + this.z * q.z + this.w * q.w;
    let s = 1;
    if (d < 0) { d = -d; s = -1; }
    let a = 1 - t, b = t;
    if (d < 0.9995) {
      const th = Math.acos(d), si = Math.sin(th);
      a = Math.sin((1 - t) * th) / si; b = Math.sin(t * th) / si;
    }
    b *= s;
    this.x = a * this.x + b * q.x; this.y = a * this.y + b * q.y; this.z = a * this.z + b * q.z; this.w = a * this.w + b * q.w;
    return this.norm();
  }
  /** Orientation whose -Z looks along f and whose +Y is as close as possible to up. */
  static look(f: V3, up: V3 = UP) {
    const z = scale(f, -1).norm();
    let x = cross(up, z);
    if (x.len2() < 1e-6) x = cross(Math.abs(z.y) > 0.9 ? new V3(0, 0, 1) : UP, z);
    x.norm();
    const y = cross(z, x);
    return Quat.basis(x, y, z);
  }
  static basis(x: V3, y: V3, z: V3) {
    const t = x.x + y.y + z.z;
    const q = new Quat();
    if (t > 0) {
      const s = 0.5 / Math.sqrt(t + 1);
      q.w = 0.25 / s; q.x = (y.z - z.y) * s; q.y = (z.x - x.z) * s; q.z = (x.y - y.x) * s;
    } else if (x.x > y.y && x.x > z.z) {
      const s = 2 * Math.sqrt(1 + x.x - y.y - z.z);
      q.w = (y.z - z.y) / s; q.x = 0.25 * s; q.y = (y.x + x.y) / s; q.z = (z.x + x.z) / s;
    } else if (y.y > z.z) {
      const s = 2 * Math.sqrt(1 + y.y - x.x - z.z);
      q.w = (z.x - x.z) / s; q.x = (y.x + x.y) / s; q.y = 0.25 * s; q.z = (z.y + y.z) / s;
    } else {
      const s = 2 * Math.sqrt(1 + z.z - x.x - y.y);
      q.w = (x.y - y.x) / s; q.x = (z.x + x.z) / s; q.y = (z.y + y.z) / s; q.z = 0.25 * s;
    }
    return q.norm();
  }
}
export const FWD = Object.freeze(new V3(0, 0, -1)) as V3;
export const UP = Object.freeze(new V3(0, 1, 0)) as V3;
export const RIGHT = Object.freeze(new V3(1, 0, 0)) as V3;

/** Deterministic random numbers (mulberry32). */
export class Rng {
  constructor(private s = 1) {}
  next() {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(n: number) { return Math.floor(this.next() * n); }
  pick<T>(a: T[]) { return a[this.int(a.length)]; }
  dir(out = new V3()) {
    const z = this.range(-1, 1), a = this.range(0, Math.PI * 2), r = Math.sqrt(1 - z * z);
    return out.set(r * Math.cos(a), r * Math.sin(a), z);
  }
}

/** Oriented box: used for doors, crates, moving obstacles and shields. */
export class Obb {
  constructor(public c: V3, public h: V3, public q = new Quat()) {}
  /** Pushes a sphere out. Returns penetration depth (0 if none) and writes the normal. */
  sphere(p: V3, r: number, n: V3) {
    const l = this.q.unrot(sub(p, this.c), T0);
    const cx = clamp(l.x, -this.h.x, this.h.x), cy = clamp(l.y, -this.h.y, this.h.y), cz = clamp(l.z, -this.h.z, this.h.z);
    let dx = l.x - cx, dy = l.y - cy, dz = l.z - cz;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > r * r) return 0;
    if (d2 > 1e-10) {
      const d = Math.sqrt(d2);
      this.q.rot(T0.set(dx / d, dy / d, dz / d), n);
      return r - d;
    }
    // centre inside the box: leave through the closest face
    const ex = this.h.x - Math.abs(l.x), ey = this.h.y - Math.abs(l.y), ez = this.h.z - Math.abs(l.z);
    dx = dy = dz = 0;
    let e;
    if (ex < ey && ex < ez) { dx = Math.sign(l.x) || 1; e = ex; } else if (ey < ez) { dy = Math.sign(l.y) || 1; e = ey; } else { dz = Math.sign(l.z) || 1; e = ez; }
    this.q.rot(T0.set(dx, dy, dz), n);
    return r + e;
  }
  /** Segment/ray test with an optional inflation radius. Returns distance or Infinity. */
  ray(o: V3, d: V3, max: number, pad = 0, n?: V3) {
    const lo = this.q.unrot(sub(o, this.c), T1), ld = this.q.unrot(d, T2);
    let t0 = 0, t1 = max, ax = -1, sg = 1;
    const O = [lo.x, lo.y, lo.z], D = [ld.x, ld.y, ld.z], H = [this.h.x + pad, this.h.y + pad, this.h.z + pad];
    for (let i = 0; i < 3; i++) {
      if (Math.abs(D[i]) < 1e-9) { if (Math.abs(O[i]) > H[i]) return Infinity; continue; }
      let a = (-H[i] - O[i]) / D[i], b = (H[i] - O[i]) / D[i], s = -1;
      if (a > b) { const q = a; a = b; b = q; s = 1; }
      if (a > t0) { t0 = a; ax = i; sg = s; }
      if (b < t1) t1 = b;
      if (t0 > t1) return Infinity;
    }
    if (n) { if (ax < 0) n.set(-d.x, -d.y, -d.z); else this.q.rot(T0.set(ax === 0 ? sg : 0, ax === 1 ? sg : 0, ax === 2 ? sg : 0), n); }
    return t0;
  }
}
const T0 = new V3(), T1 = new V3(), T2 = new V3();

/** Distance along a unit ray to a sphere, or Infinity. */
export function raySphere(o: V3, d: V3, c: V3, r: number, max: number) {
  const mx = o.x - c.x, my = o.y - c.y, mz = o.z - c.z;
  const b = mx * d.x + my * d.y + mz * d.z, cc = mx * mx + my * my + mz * mz - r * r;
  if (cc <= 0) return 0;
  if (b > 0) return Infinity;
  const disc = b * b - cc;
  if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc);
  return t <= max ? t : Infinity;
}
