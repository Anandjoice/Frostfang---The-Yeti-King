import { engine, Entity, Transform, GltfContainer, Animator } from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import * as C from './config'
import { ratSnowball } from './boss'
import { ORANGE, WHITE, growSnowball, hide, popText, shatter } from './fx'
import { playVfx } from './vfx'
import { playSfx } from './audio'
import { Phase, after, flatDistance, game, now, playerPos, randomRange } from './state'

const CLIPS = [
  'idle', 'run', 'walk', 'hide_peek', 'flick_snowball', 'hit_squeak', 'last_dodge', 'laugh', 'dive',
  'tumble_land', 'sulk', 'party_cheer', 'pilot_idle', 'pilot_panic', 'shake_off', 'zigzag_dodge', 'idle_look_sideways'
]
const LOOPING = ['idle', 'run', 'walk', 'hide_peek', 'sulk', 'party_cheer', 'pilot_idle', 'idle_look_sideways']

let rat: Entity
let home = Vector3.clone(C.ARENA_CENTER) // where the suit burst; Squeak runs around this spot
let pos = Vector3.clone(C.ARENA_CENTER)
let target = Vector3.clone(C.ARENA_CENTER)
let active = false // chase running
let pausedUntil = 0
let nextMove = 0
let nextFlick = 0
let chaseStart = 0
let hits = 0
let stepIn = 0
let shown = false // Squeak is on stage (chasing or escaping)
let token = 0 // bumped when he is hidden / stopped, so old escape timers do nothing
let round = 1 // 1 = first chase, 2 = Squeak #2 (shorter, faster, 2 snowballs, more hits)
let onChaseEnd: () => void = () => {}

// per-round settings
export function ratMaxHits(): number {
  return round === 2 ? C.RAT2_HITS : C.RAT_HITS
}
const chaseTime = () => (round === 2 ? C.RAT2_CHASE_TIME : C.RAT_CHASE_TIME)
const moveEvery = () => (round === 2 ? C.RAT2_MOVE_EVERY : C.RAT_MOVE_EVERY)
const flickEvery = () => (round === 2 ? C.RAT2_FLICK_EVERY : C.RAT_FLICK_EVERY)
const speedMult = () => (round === 2 ? C.RAT2_SPEED_MULT : 1)

export function setupRat() {
  rat = engine.addEntity()
  Transform.create(rat, { position: Vector3.create(0, -20, 0), scale: Vector3.create(C.RAT_SCALE, C.RAT_SCALE, C.RAT_SCALE) })
  GltfContainer.create(rat, { src: 'assets/Models/squeakV2/squeakV2.glb', visibleMeshesCollisionMask: 0, invisibleMeshesCollisionMask: 0 })
  Animator.create(rat, { states: CLIPS.map((clip) => ({ clip, playing: clip === 'idle', loop: LOOPING.includes(clip), shouldReset: true })) })
  hide(rat, true)
}

function anim(clip: string) {
  Animator.playSingleAnimation(rat, clip, true)
}

function place(p: Vector3, faceTo?: Vector3) {
  pos = p
  const t = Transform.getMutable(rat)
  t.position = p
  if (faceTo) {
    const yaw = (Math.atan2(faceTo.x - p.x, faceTo.z - p.z) * 180) / Math.PI
    t.rotation = Quaternion.fromEulerDegrees(0, yaw, 0)
  }
}

export function hideRat() {
  active = false
  shown = false
  token++
  hide(rat, true)
  // full reset of the transform
  pos = Vector3.create(0, -20, 0)
  Transform.createOrReplace(rat, { position: pos, scale: Vector3.create(C.RAT_SCALE, C.RAT_SCALE, C.RAT_SCALE) })
}

export function ratEntity(): Entity {
  return rat
}

export function ratHits(): number {
  return hits
}

// Phase 1 (round 1) or phase 2 (round 2) ends: the suit bursts and Squeak tumbles out at the boss's feet.
export function startRatChase(from: Vector3, onEnd: () => void, chaseRound = 1) {
  onChaseEnd = onEnd
  round = chaseRound
  hits = 0
  home = Vector3.create(from.x, C.FLOOR_Y, from.z)
  shown = true
  token++
  hide(rat, false)
  place(Vector3.create(from.x, C.FLOOR_Y, from.z), playerPos())
  anim('tumble_land')
  after(0.5, () => active && playSfx('squeak', 1, 1.1))
  shatter(Vector3.add(from, Vector3.create(0, 1, 0)), WHITE, 10)
  playVfx('snow_burst', Vector3.create(from.x, C.FLOOR_Y, from.z), { scale: 6, duration: 1 })
  chaseStart = now()
  pausedUntil = now() + 1.6
  nextMove = now() + 1.6
  nextFlick = now() + 4
  target = Vector3.clone(pos)
  active = true
}

function escape() {
  active = false
  const t = token
  anim('last_dodge')
  after(0.75, () => {
    if (t !== token) return
    anim('laugh')
    playSfx('squeakLaugh')
  })
  after(2.0, () => {
    if (t !== token) return
    anim('dive')
    playVfx('snow_burst', Vector3.create(pos.x, C.FLOOR_Y, pos.z), { scale: 6, duration: 1 })
  })
  after(3.0, () => {
    if (t !== token) return
    shatter(Vector3.add(pos, Vector3.create(0, 0.3, 0)), WHITE, 8)
    hideRat()
    onChaseEnd()
  })
}

// A sword strike: hits Squeak if he is within reach.
export function tryHitRat(reach: number): boolean {
  if (!active || game.phase !== Phase.RatChase) return false
  if (flatDistance(playerPos(), pos) > reach) return false
  bonk()
  return true
}

// ---------- F fireball (player.ts) ----------
// Where the fireball flies during the chase: Squeak's middle. undefined when he can't be hit.
export function ratFireballAim(): Vector3 | undefined {
  if (!active || game.phase !== Phase.RatChase) return undefined
  return Vector3.add(pos, Vector3.create(0, 0.6 * C.RAT_SCALE, 0))
}

// The fireball lands on Squeak: he loses `fraction` of his health bar (his bar = RAT_HITS sword bonks,
// so 5% = 0.15 of a bonk). Reaching the end works like the last bonk (he escapes).
export function damageRatPercent(fraction: number, at: Vector3) {
  if (!active || game.phase !== Phase.RatChase) return
  hits = Math.min(ratMaxHits(), hits + fraction * ratMaxHits())
  playSfx('squeak', 1, 1.15)
  popText(Vector3.add(at, Vector3.create(0, 0.8, 0)), `-${Math.round(fraction * 100)}%`, ORANGE)
  playVfx('hit_spark', at, { scale: 1.6, grow: { from: 0.5, ms: 120 }, duration: 0.3 })
  if (hits >= ratMaxHits() - 0.0001) {
    popText(Vector3.add(pos, Vector3.create(0, 1.6, 0)), 'Nyeh-heh!', ORANGE)
    escape()
    return
  }
  anim('hit_squeak')
  pausedUntil = Math.max(pausedUntil, now() + 0.3)
  nextMove = Math.max(nextMove, now() + 0.3)
}

function bonk() {
  hits++
  playSfx('squeak')
  popText(Vector3.add(pos, Vector3.create(0, 1.6, 0)), hits >= ratMaxHits() ? 'Nyeh-heh!' : 'SQUEAK!', ORANGE)
  if (hits >= ratMaxHits()) {
    escape()
    return
  }
  anim('hit_squeak')
  playVfx('stun_stars', Vector3.add(pos, Vector3.create(0, 1.3 * C.RAT_SCALE, 0)), { scale: 1.2, duration: 0.9 })
  pausedUntil = now() + C.RAT_BONK_PAUSE
  nextMove = now() + C.RAT_BONK_PAUSE
}

function pickTarget() {
  const p = playerPos()
  // dart to a spot near where the suit burst, preferring the side away from the player
  const away = Math.atan2(pos.z - p.z, pos.x - p.x)
  const a = away + randomRange(-1.4, 1.4)
  const r = randomRange(C.RAT_DART[0], C.RAT_DART[1])
  target = Vector3.create(home.x + Math.cos(a) * r, C.FLOOR_Y, home.z + Math.sin(a) * r)
  const dx = target.x - C.ARENA_CENTER.x
  const dz = target.z - C.ARENA_CENTER.z
  const d = Math.sqrt(dx * dx + dz * dz)
  if (d > C.ARENA_RADIUS - 3) target = Vector3.create(C.ARENA_CENTER.x + (dx / d) * (C.ARENA_RADIUS - 3), C.FLOOR_Y, C.ARENA_CENTER.z + (dz / d) * (C.ARENA_RADIUS - 3))
}

engine.addSystem((dt: number) => {
  if (!active) return
  if (now() - chaseStart > chaseTime()) {
    escape()
    return
  }
  if (now() < pausedUntil) return
  if (now() >= nextMove) {
    pickTarget()
    nextMove = now() + moveEvery()
    anim('run')
    // faster Squeak = faster legs (the clip looks right at RAT_RUN_CLIP_SPEED m/s)
    const run = Animator.getClipOrNull(rat, 'run')
    if (run) run.speed = Math.min(2, Math.max(1, ((C.RAT_SPEED + hits * C.RAT_SPEED_PER_HIT) * speedMult()) / C.RAT_RUN_CLIP_SPEED))
  }
  if (now() >= nextFlick) {
    // stop, face the player and make a snowball: small -> medium -> big, then throw it
    nextFlick = now() + randomRange(flickEvery()[0], flickEvery()[1])
    const sizes = [0.2, 0.4, 0.65]
    const step = 0.45
    place(pos, playerPos())
    anim('idle_look_sideways')
    const p = playerPos()
    const fwd = Vector3.normalize(Vector3.create(p.x - pos.x, 0, p.z - pos.z))
    const hand = Vector3.add(pos, Vector3.add(Vector3.scale(fwd, 0.5 * C.RAT_SCALE), Vector3.create(0, 0.75 * C.RAT_SCALE, 0)))
    pausedUntil = now() + sizes.length * step + (round === 2 ? 1.1 : 0.7)
    nextMove = pausedUntil
    growSnowball(hand, sizes, step, () => {
      if (!active) return
      anim('flick_snowball')
      ratSnowball(hand, sizes[sizes.length - 1])
      // Squeak #2 throws a second one right after
      if (round === 2)
        after(0.4, () => {
          if (!active) return
          anim('flick_snowball')
          ratSnowball(hand, sizes[sizes.length - 1])
        })
    })
    return
  }
  const d = flatDistance(pos, target)
  if (d > 0.2) {
    const dir = Vector3.normalize(Vector3.create(target.x - pos.x, 0, target.z - pos.z))
    const speed = (C.RAT_SPEED + hits * C.RAT_SPEED_PER_HIT) * speedMult()
    place(Vector3.add(pos, Vector3.scale(dir, Math.min(d, speed * dt))), target)
    // tiny pitter-patter
    stepIn -= dt
    if (stepIn <= 0) {
      stepIn = 0.13
      playSfx('squeakStep')
    }
  } else {
    anim('hide_peek')
    pausedUntil = now() + C.RAT_PEEK_PAUSE
  }
})

// Game over while Squeak is out (defeat or timeout during the chase): he stops, turns to the camera,
// laughs and keeps cheering until RETRY. Returns false if he isn't on stage.
export function ratPosition(): Vector3 {
  return pos
}

export function ratGloat(): boolean {
  if (!shown) return false
  active = false
  token++ // cancels a running escape (no dive / hide / heal)
  anim('laugh')
  playSfx('squeakLaugh')
  const t = token
  after(1.2, () => t === token && anim('party_cheer'))
  return true
}

// Game over during a chase (owner 2026-11-30): Squeak dives into the ground and is gone; the Yeti then rises out
// of the same spot to gloat (game.ts endFight). Returns false if Squeak isn't on stage.
export function ratDiveAway(): boolean {
  if (!shown) return false
  active = false
  token++ // cancels a running escape / taunt
  const t = token
  anim('dive')
  playSfx('squeakLaugh')
  after(0.35, () => {
    if (t !== token) return
    playVfx('snow_burst', Vector3.create(pos.x, C.FLOOR_Y, pos.z), { scale: 6, duration: 1 })
    shatter(Vector3.add(pos, Vector3.create(0, 0.3, 0)), WHITE, 8)
  })
  after(0.9, () => {
    if (t !== token) return
    active = false
    shown = false
    hide(rat, true)
  })
  return true
}

export function ratFace(p: Vector3) {
  if (shown) place(pos, p)
}

// Victory payoff: Squeak lands in the snow, sulks, then cheers with the fireworks.
export function ratVictory(at: Vector3) {
  active = false
  hide(rat, false)
  place(Vector3.create(at.x, C.FLOOR_Y, at.z), playerPos())
  anim('tumble_land')
  after(1.3, () => anim('sulk'))
  after(5.5, () => anim('party_cheer'))
}
