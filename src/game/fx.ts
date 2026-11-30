import {
  engine,
  Entity,
  Transform,
  MeshRenderer,
  Material,
  MaterialTransparencyMode,
  Tween,
  EasingFunction,
  TextShape,
  Billboard,
  VisibilityComponent,
  GltfContainer,
  Font
} from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { FLOOR_Y, SPIKE_SCALE } from './config'
import { after } from './state'
import { playVfx } from './vfx'
import { playSfx } from './audio'

// Pooled effects: every warning disc, zone, projectile and chip is created once and reused
// (GDD: never create entities during the fight). Colours follow the GDD palette:
// red = danger, orange = player power, cyan/blue = boss.

export const RED = Color4.create(1, 0.1, 0.1, 0.45)
export const RED_SOLID = Color4.create(1, 0.15, 0.1, 1)
export const ORANGE = Color4.create(1, 0.55, 0.1, 1)
export const CYAN = Color4.create(0.3, 0.9, 1, 1)
export const WHITE = Color4.create(1, 1, 1, 1)
export const FONT_NUMBERS = 'assets/fonts/Bungee-Regular.ttf'
export const FONT_WORDS = 'assets/fonts/FredokaOne-Regular.ttf'

export function paint(e: Entity, color: Color4, glow = 0.8, transparent = false) {
  Material.setPbrMaterial(e, {
    albedoColor: color,
    emissiveColor: Color3.create(color.r, color.g, color.b),
    emissiveIntensity: glow,
    transparencyMode: transparent ? MaterialTransparencyMode.MTM_ALPHA_BLEND : MaterialTransparencyMode.MTM_OPAQUE
  })
}

const HIDDEN = Vector3.create(0, -50, 0)

type Pool = { items: Entity[]; free: Entity[] }
function makePool(count: number, build: (e: Entity) => void): Pool {
  const items: Entity[] = []
  for (let i = 0; i < count; i++) {
    const e = engine.addEntity()
    Transform.create(e, { position: HIDDEN, scale: Vector3.Zero() })
    build(e)
    items.push(e)
  }
  return { items, free: [...items] }
}
function take(pool: Pool): Entity {
  const e = pool.free.pop()
  if (e !== undefined) return e
  return pool.items[0] // pool exhausted: reuse the oldest
}
function give(pool: Pool, e: Entity) {
  Tween.deleteFrom(e)
  const t = Transform.getMutable(e)
  t.position = HIDDEN
  t.scale = Vector3.Zero()
  if (!pool.free.includes(e)) pool.free.push(e)
}

let discs: Pool
let boxes: Pool
let balls: Pool
let icicles: Pool
let icePieces: Pool
let chips: Pool
let texts: Pool

export function setupFx() {
  discs = makePool(16, (e) => {
    MeshRenderer.setCylinder(e, 0.5, 0.5)
    paint(e, RED, 1, true)
  })
  boxes = makePool(6, (e) => {
    MeshRenderer.setBox(e)
    paint(e, RED, 1, true)
  })
  balls = makePool(6, (e) => {
    MeshRenderer.setSphere(e)
    paint(e, WHITE, 0.4)
  })
  // Icicle Rain drops the DCL_Boss_Fight_Spike model, point down
  icicles = makePool(20, (e) => {
    GltfContainer.create(e, { src: 'assets/Models/DCL_Boss_Fight_Spike/DCL_Boss_Fight_Spike.glb', visibleMeshesCollisionMask: 0, invisibleMeshesCollisionMask: 0 })
  })
  // big impacts and the ice shield opening throw DCL_Boss_Fight_Ice_Piece chunks around
  icePieces = makePool(16, (e) => {
    GltfContainer.create(e, { src: 'assets/Models/DCL_Boss_Fight_Ice_Piece/DCL_Boss_Fight_Ice_Piece.glb', visibleMeshesCollisionMask: 0, invisibleMeshesCollisionMask: 0 })
  })
  chips = makePool(12, (e) => {
    MeshRenderer.setBox(e)
    paint(e, CYAN, 1)
  })
  texts = makePool(6, (e) => {
    TextShape.create(e, { text: '', fontSize: 4, textColor: WHITE, outlineWidth: 0.2, outlineColor: Color4.Black(), font: Font.F_SANS_SERIF })
    Billboard.create(e)
  })
}

export function clearAllFx() {
  for (const p of [discs, boxes, balls, icicles, icePieces, chips, texts]) for (const e of p.items) give(p, e)
  projectiles.length = 0
  bodies.length = 0
}

// ---------- warnings (VFX pack) ----------
// vfx_warning_disc: flat red circle (2 m wide) that grows to `radius` over `duration`.
export function warnDisc(pos: Vector3, radius: number, duration: number, keepAfter = 0): Entity {
  return playVfx('warning_disc', Vector3.create(pos.x, FLOOR_Y + 0.03, pos.z), {
    scale: Vector3.create(radius, 1, radius),
    grow: { from: Vector3.create(0.2, 1, 0.2), ms: duration * 1000 },
    duration: duration + keepAfter
  })
}

// Warning zone `length` forward from `origin` along `yawDeg`, `width` wide.
// 'line' = vfx_warning_line (Belly Slide), 'cone' = vfx_warning_cone (Frost Breath),
// 'box' = a plain red rectangle (Double Smash, Cracking Ice tiles).
export function warnBox(origin: Vector3, yawDeg: number, length: number, width: number, duration: number, kind: 'box' | 'line' | 'cone' = 'box') {
  const base = Vector3.create(origin.x, FLOOR_Y + 0.03, origin.z)
  if (kind === 'line') {
    playVfx('warning_line', base, { yaw: yawDeg, scale: Vector3.create(width / 0.84, 1, length), grow: { from: Vector3.create(width / 0.84, 1, 0.5), ms: duration * 700 }, duration })
    return
  }
  if (kind === 'cone') {
    playVfx('warning_cone', base, { yaw: yawDeg, scale: Vector3.create(width, 1, length), grow: { from: Vector3.create(width * 0.2, 1, length * 0.2), ms: duration * 700 }, duration })
    return
  }
  const e = take(boxes)
  paint(e, RED, 1, true)
  const rot = Quaternion.fromEulerDegrees(0, yawDeg, 0)
  const fwd = Vector3.rotate(Vector3.Forward(), rot)
  const center = Vector3.add(Vector3.create(origin.x, FLOOR_Y + 0.05, origin.z), Vector3.scale(fwd, length / 2))
  Transform.createOrReplace(e, { position: center, rotation: rot, scale: Vector3.create(width, 0.04, length) })
  after(duration, () => give(boxes, e))
}

// Stomp shockwave: a faint red-orange disc that spreads out to `radius` (jump over its edge).
export function wave(center: Vector3, radius: number, duration: number) {
  const e = take(discs)
  paint(e, Color4.create(1, 0.3, 0.2, 0.25), 1, true)
  const p = Vector3.create(center.x, FLOOR_Y + 0.08, center.z)
  Transform.createOrReplace(e, { position: p, scale: Vector3.create(0.5, 0.06, 0.5) })
  Tween.createOrReplace(e, {
    mode: Tween.Mode.Scale({ start: Vector3.create(0.5, 0.06, 0.5), end: Vector3.create(radius * 2, 0.06, radius * 2) }),
    duration: duration * 1000,
    easingFunction: EasingFunction.EF_LINEAR
  })
  after(duration, () => give(discs, e))
}

// Player blasts: 'parry' = vfx_parry_ring (bright orange ring), 'flame' = vfx_flame_burst (ring of flame spikes).
export function ringBlast(center: Vector3, radius: number, kind: 'parry' | 'flame' = 'parry') {
  if (kind === 'flame') {
    playVfx('flame_burst', Vector3.create(center.x, FLOOR_Y + 0.02, center.z), { scale: radius, duration: 1.25 })
    return
  }
  playVfx('parry_ring', Vector3.create(center.x, center.y + 1.2, center.z), {
    scale: radius / 1.39,
    grow: { from: 1 / 1.39, ms: 350 },
    duration: 0.45
  })
}

// ---------- floating text ----------
export function popText(pos: Vector3, text: string, color: Color4 = WHITE) {
  const e = take(texts)
  const t = TextShape.getMutable(e)
  t.text = text
  // numbers (-2, +25% HEALTH) in Bungee, words (PARRY!, SLASH) in Fredoka One
  t.fontSrc = /^[-+]?\d/.test(text) ? FONT_NUMBERS : FONT_WORDS
  t.textColor = color
  Transform.createOrReplace(e, { position: pos, scale: Vector3.One() })
  Tween.createOrReplace(e, {
    mode: Tween.Mode.Move({ start: pos, end: Vector3.add(pos, Vector3.create(0, 1.5, 0)) }),
    duration: 900,
    easingFunction: EasingFunction.EF_EASEOUTQUAD
  })
  after(0.9, () => give(texts, e))
}

// ---------- shatter chips ----------
export function shatter(pos: Vector3, color: Color4 = CYAN, count = 5) {
  for (let i = 0; i < count; i++) {
    const e = take(chips)
    paint(e, color, 1.2)
    const dir = Vector3.create(Math.random() - 0.5, Math.random() * 0.8 + 0.2, Math.random() - 0.5)
    const end = Vector3.add(pos, Vector3.scale(Vector3.normalize(dir), 2 + Math.random() * 2))
    Transform.createOrReplace(e, { position: pos, scale: Vector3.create(0.3, 0.3, 0.3) })
    Tween.createOrReplace(e, { mode: Tween.Mode.Move({ start: pos, end }), duration: 500, easingFunction: EasingFunction.EF_EASEOUTQUAD })
    after(0.55, () => give(chips, e))
  }
}

// ---------- projectiles (snowballs, thrown fire orbs) ----------
type Projectile = { e: Entity; from: Vector3; to: Vector3; t: number; flight: number; arc: number; onLand: () => void }
const projectiles: Projectile[] = []

export function throwBall(from: Vector3, to: Vector3, flight: number, size: number, color: Color4, arc: number, onLand: () => void) {
  const e = take(balls)
  paint(e, color, color === WHITE ? 0.3 : 2)
  Transform.createOrReplace(e, { position: from, scale: Vector3.create(size, size, size) })
  projectiles.push({ e, from, to, t: 0, flight, arc, onLand })
}

// ---------- falling ice with simple physics ----------
// Spikes (DCL_Boss_Fight_Spike) and ice pieces (DCL_Boss_Fight_Ice_Piece) move with velocity +
// gravity. Spikes stick point-first into the ice and wobble; pieces spin, bounce once, settle.
const GRAVITY = 28 // m/s^2 (a little stronger than real for a punchy feel)

type Body = {
  e: Entity
  pool: Pool
  pos: Vector3
  vel: Vector3
  spin: Vector3 // deg/s
  rot: Vector3 // euler degrees
  delay: number
  kind: 'spike' | 'piece'
  bounced: boolean
  landed: boolean
  life: number // seconds left after landing
  onLand?: () => void
}
const bodies: Body[] = []

// One spike drops from the sky after `delay` s and calls onLand when it hits the ice.
export function dropIcicle(pos: Vector3, delay = 0, onLand?: () => void) {
  const e = take(icicles)
  const start = Vector3.create(pos.x, FLOOR_Y + 14 + Math.random() * 3, pos.z)
  const yaw = Math.random() * 360
  Transform.createOrReplace(e, { position: start, rotation: Quaternion.fromEulerDegrees(180, yaw, 0), scale: Vector3.create(SPIKE_SCALE, SPIKE_SCALE, SPIKE_SCALE) })
  hide(e, delay > 0)
  bodies.push({ e, pool: icicles, pos: start, vel: Vector3.create(0, -4, 0), spin: Vector3.Zero(), rot: Vector3.create(180, yaw, 0), delay, kind: 'spike', bounced: false, landed: false, life: 1.4, onLand })
}

// Ice spikes burst up out of the ground (Ice Eruption): 3 spikes per spot, tips up.
export function eruptSpikes(at: Vector3, radius: number) {
  playSfx('spikes')
  for (let i = 0; i < 3; i++) {
    const e = take(icicles)
    const a = (i / 3) * Math.PI * 2 + Math.random()
    const r = i === 0 ? 0 : radius * 0.45
    const base = Vector3.create(at.x + Math.cos(a) * r, FLOOR_Y, at.z + Math.sin(a) * r)
    const size = SPIKE_SCALE * (i === 0 ? 1.3 : 0.9)
    const tilt = Quaternion.fromEulerDegrees(Math.random() * 24 - 12, Math.random() * 360, Math.random() * 24 - 12)
    const below = Vector3.create(base.x, FLOOR_Y - size, base.z)
    Transform.createOrReplace(e, { position: below, rotation: tilt, scale: Vector3.create(size, size, size) })
    hide(e, false)
    Tween.createOrReplace(e, { mode: Tween.Mode.Move({ start: below, end: base }), duration: 140, easingFunction: EasingFunction.EF_EASEOUTBACK })
    after(1.3, () => Tween.createOrReplace(e, { mode: Tween.Mode.Move({ start: base, end: below }), duration: 350, easingFunction: EasingFunction.EF_EASEINQUAD }))
    after(1.7, () => give(icicles, e))
  }
}

function launchPiece(start: Vector3, vel: Vector3, delay: number) {
  const e = take(icePieces)
  const size = 0.7 + Math.random() * 0.9
  const rot = Vector3.create(Math.random() * 360, Math.random() * 360, Math.random() * 360)
  Transform.createOrReplace(e, { position: start, rotation: Quaternion.fromEulerDegrees(rot.x, rot.y, rot.z), scale: Vector3.create(size, size, size) })
  hide(e, delay > 0)
  const spin = Vector3.create(Math.random() * 600 - 300, Math.random() * 600 - 300, Math.random() * 600 - 300)
  bodies.push({ e, pool: icePieces, pos: start, vel, spin, rot, delay, kind: 'piece', bounced: false, landed: false, life: 1.6 })
}

// A punch on the ground: ice chunks burst out of the impact point right away and fly outward.
export function burstIcePieces(center: Vector3, count: number, power = 1, fromCenterHeight = false) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2
    const out = (3 + Math.random() * 4) * power
    const up = (6 + Math.random() * 5) * power
    const start = Vector3.create(center.x, fromCenterHeight ? center.y : FLOOR_Y + 0.4, center.z)
    launchPiece(start, Vector3.create(Math.cos(a) * out, up, Math.sin(a) * out), 0)
  }
}

// Ice chunks rain down around a point (the shield opening), each starting a little later.
export function dropIcePieces(center: Vector3, count: number, radius: number) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2
    const r = 1 + Math.random() * radius
    const start = Vector3.create(center.x + Math.cos(a) * r, FLOOR_Y + 7 + Math.random() * 5, center.z + Math.sin(a) * r)
    launchPiece(start, Vector3.create(0, -2, 0), i * 0.08 + Math.random() * 0.25)
  }
}

engine.addSystem((dt: number) => {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i]
    p.t += dt
    const k = Math.min(1, p.t / p.flight)
    const pos = Vector3.lerp(p.from, p.to, k)
    pos.y += Math.sin(k * Math.PI) * p.arc
    Transform.getMutable(p.e).position = pos
    if (k >= 1) {
      projectiles.splice(i, 1)
      give(balls, p.e)
      shatter(p.to, WHITE, 3)
      p.onLand()
    }
  }

  for (let i = bodies.length - 1; i >= 0; i--) {
    const b = bodies[i]
    if (b.delay > 0) {
      b.delay -= dt
      if (b.delay <= 0) hide(b.e, false)
      continue
    }
    if (b.landed) {
      b.life -= dt
      if (b.kind === 'spike' && b.life > 1.1) {
        // wobble after sticking into the ice
        const w = Math.sin((1.4 - b.life) * 40) * 6 * (b.life - 1.1) * 3
        Transform.getMutable(b.e).rotation = Quaternion.fromEulerDegrees(180 + w, b.rot.y, w * 0.5)
      }
      if (b.life <= 0) {
        bodies.splice(i, 1)
        give(b.pool, b.e)
      }
      continue
    }
    b.vel = Vector3.create(b.vel.x, b.vel.y - GRAVITY * dt, b.vel.z)
    b.pos = Vector3.add(b.pos, Vector3.scale(b.vel, dt))
    b.rot = Vector3.add(b.rot, Vector3.scale(b.spin, dt))
    const groundY = b.kind === 'spike' ? FLOOR_Y + SPIKE_SCALE * 0.85 : FLOOR_Y + 0.12
    if (b.pos.y <= groundY) {
      b.pos = Vector3.create(b.pos.x, groundY, b.pos.z)
      if (b.kind === 'spike') {
        b.landed = true
        playVfx('snow_burst', Vector3.create(b.pos.x, FLOOR_Y, b.pos.z), { scale: 6, duration: 1 })
        shatter(Vector3.create(b.pos.x, FLOOR_Y + 0.3, b.pos.z), CYAN, 3)
        if (b.onLand) b.onLand()
      } else if (!b.bounced && b.vel.y < -3) {
        // one bounce, losing most of its energy
        b.bounced = true
        b.vel = Vector3.create(b.vel.x * 0.5, -b.vel.y * 0.3, b.vel.z * 0.5)
        b.spin = Vector3.scale(b.spin, 0.4)
        shatter(Vector3.create(b.pos.x, FLOOR_Y + 0.2, b.pos.z), WHITE, 1)
      } else {
        b.landed = true
      }
    }
    const t = Transform.getMutable(b.e)
    t.position = b.pos
    if (b.kind === 'piece') t.rotation = Quaternion.fromEulerDegrees(b.rot.x, b.rot.y, b.rot.z)
  }
})

// A snowball forms in a hand: it starts tiny and grows smoothly to full size, then onDone() throws it.
export function growSnowball(at: Vector3, sizes: number[], stepSeconds: number, onDone: () => void) {
  const e = take(balls)
  paint(e, WHITE, 0.3)
  const full = sizes[sizes.length - 1]
  const total = sizes.length * stepSeconds
  Transform.createOrReplace(e, { position: at, scale: Vector3.create(0.05, 0.05, 0.05) })
  Tween.createOrReplace(e, {
    mode: Tween.Mode.Scale({ start: Vector3.create(0.05, 0.05, 0.05), end: Vector3.create(full, full, full) }),
    duration: total * 1000,
    easingFunction: EasingFunction.EF_EASESINE
  })
  // a few snow puffs while he packs it
  for (let i = 1; i < 4; i++) after((total * i) / 4, () => shatter(at, WHITE, 1))
  after(total, () => {
    give(balls, e)
    onDone()
  })
}

export function hide(e: Entity, hidden: boolean) {
  VisibilityComponent.createOrReplace(e, { visible: !hidden })
}
