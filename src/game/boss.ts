import { engine, Entity, Transform, GltfContainer, Animator, MeshRenderer, MeshCollider, ColliderLayer, Tween, EasingFunction } from '@dcl/sdk/ecs'
import { Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import * as C from './config'
import { hideVfx, playVfx } from './vfx'
import { playSfx } from './audio'
import { CYAN, ORANGE, RED_SOLID, WHITE, burstIcePieces, dropIcePieces, dropIcicle, eruptSpikes, hide, paint, popText, ringBlast, shatter, throwBall, warnBox, warnDisc, wave } from './fx'
import { Phase, after, flatDistance, game, isFighting, now, playerAirborne, playerPos, randomRange } from './state'
import { hitPlayer, respawnAtEdge } from './player'
import { groundShake } from './shake'

// ---------- boss entity ----------
const CLIPS = [
  'idle', 'idle_angry', 'rise', 'stomp', 'double_smash', 'snowball_throw', 'roar_icicles', 'ground_punch',
  'belly_slide', 'frost_breath', 'hit_react', 'stunned', 'crystal_break', 'taunt', 'suit_burst', 'death',
  'walk', 'run'
]
const LOOPING = ['idle', 'idle_angry', 'stunned', 'walk', 'run']

export let bossRoot: Entity
let bossBody: Entity
let bossCollider: Entity
let scale = C.BOSS_SCALE
let yaw = 0 // degrees, 0 = facing +Z
let pos = Vector3.clone(C.ARENA_CENTER)
let turning = true
let stunnedUntil = 0
let busyUntil = 0
let lastAttack = ''
let animToken = 0

export type CrystalKind = 'fist' | 'back' | 'heart' | 'core' // core = cracked chest after the heart (phase 4)
export type Crystal = {
  e: Entity
  kind: CrystalKind
  offset: Vector3 // in model units (x scale = metres)
  hp: number
  maxHp: number
  meltLeft: number // heart only: seconds it stays open after a parried Belly Slide
  broken: boolean
}
export const crystals: Crystal[] = []

// Fired by the game when every crystal of the current phase is broken.
export const bossEvents = { onPhaseCleared: (_kind: CrystalKind) => {} }

export function setupBoss() {
  bossRoot = engine.addEntity()
  Transform.create(bossRoot, { position: pos })
  bossBody = engine.addEntity()
  Transform.create(bossBody, { parent: bossRoot, scale: Vector3.create(scale, scale, scale) })
  GltfContainer.create(bossBody, {
    src: 'assets/Models/frostfangV2/frostfangV2.glb', // V2 (walk + run clips included)
    visibleMeshesCollisionMask: 0,
    invisibleMeshesCollisionMask: 0
  })
  Animator.create(bossBody, {
    states: CLIPS.map((clip) => ({ clip, playing: clip === 'idle', loop: LOOPING.includes(clip), shouldReset: true }))
  })
  // Simple body collider so the player can't walk through him.
  bossCollider = engine.addEntity()
  Transform.create(bossCollider, { parent: bossRoot })
  MeshCollider.setCylinder(bossCollider, 0.5, 0.5, ColliderLayer.CL_PHYSICS)

  const add = (kind: CrystalKind, offset: Vector3, hp: number) => {
    const e = engine.addEntity()
    Transform.create(e, { parent: bossRoot })
    // invisible hit point: the crystals you see are part of frostfangV2.glb itself
    crystals.push({ e, kind, offset, hp, maxHp: hp, meltLeft: 0, broken: false })
  }
  add('fist', Vector3.create(0.42, 0.32, 0.1), C.FIST_HP)
  add('fist', Vector3.create(-0.42, 0.32, 0.1), C.FIST_HP)
  add('back', Vector3.create(0, 0.62, -0.2), C.BACK_HP)
  add('back', Vector3.create(0.16, 0.55, -0.2), C.BACK_HP)
  add('back', Vector3.create(-0.16, 0.55, -0.2), C.BACK_HP)
  add('heart', Vector3.create(0, 0.5, 0.2), C.HEART_HP)
  add('core', C.CORE_OFFSET, C.CORE_HP)
  applyScale()
  showBoss(false)
  setupIceShield()
  setupPortals()
}

function applyScale() {
  Transform.getMutable(bossBody).scale = Vector3.create(scale, scale, scale)
  const col = Transform.getMutable(bossCollider)
  col.scale = Vector3.create(0.45 * scale, 0.8 * scale, 0.45 * scale)
  col.position = Vector3.create(0, 0.4 * scale, 0)
  for (const c of crystals) {
    const t = Transform.getMutable(c.e)
    t.position = Vector3.scale(c.offset, scale)
    const size = c.kind === 'heart' ? 0.11 : 0.08
    t.scale = Vector3.create(size * scale, size * scale * 1.5, size * scale)
    t.rotation = Quaternion.fromEulerDegrees(0, 45, 0)
  }
}

export function bossScale(): number {
  return scale
}

export function setBossScale(s: number) {
  scale = s
  applyScale()
}

export function showBoss(visible: boolean) {
  hide(bossBody, !visible)
  Transform.getMutable(bossCollider).position = visible ? Vector3.create(0, 0.4 * scale, 0) : Vector3.create(0, -40, 0)
  for (const c of crystals) refreshCrystal(c)
}

let bossVisible = false
export function setBossVisible(v: boolean) {
  bossVisible = v
  showBoss(v)
}

export function bossBodyEntity(): Entity {
  return bossBody
}

export function isBossVisible(): boolean {
  return bossVisible
}

// He comes up out of the ground (story intro, Mega rebuilds). Showing him and starting 'rise' in the same
// frame drew one frame of his standing pose before the clip put him under the ice: he popped up, vanished,
// then rose. Now the clip starts while he is shrunk to almost nothing, and he gets his real size back
// RISE_HIDE seconds later, when the clip already has him below the floor.
const RISE_HIDE = 0.2
let riseToken = 0
export function riseFromGround(seconds: number, shake = true) {
  const token = ++riseToken
  Transform.getMutable(bossBody).scale = Vector3.create(0.001, 0.001, 0.001)
  setBossVisible(true)
  playAnim('rise', seconds)
  after(RISE_HIDE, () => token === riseToken && applyScale())
  // the ground shakes while he climbs out (owner: also when he comes back after Squeak). Follow camera only;
  // the cinematic shakes its own camera. No shake when he rises on the GAME OVER screen (owner).
  if (shake) groundShake(pos, 0.45, 1.3)
}

// Puts him at a spot on the platform (game over after a Squeak chase: he rises where Squeak dived).
export function placeBoss(p: Vector3) {
  pos = clampToArena(Vector3.create(p.x, C.FLOOR_Y, p.z))
  writeTransform()
}

// Attack timers (wind-up -> impact) are scheduled with later(): when a phase is cleared they are all
// cancelled, so a smash / icicle / eruption that was still winding up can't land during the Squeak
// chase or carry over into the next phase.
let attackEpoch = 0
function later(seconds: number, fn: () => void) {
  const epoch = attackEpoch
  after(seconds, () => epoch === attackEpoch && fn())
}

export function cancelBossAttacks() {
  attackEpoch++
  waves.length = 0
  slide = undefined
  turning = true // a cancelled lockFacing() would otherwise leave him unable to turn
  lowerIceShield(false)
  resetPortals()
}

export function bossPosition(): Vector3 {
  return pos
}

export function playAnim(clip: string, seconds = 0, then: string = 'idle') {
  if (clip !== 'walk' && clip !== 'run') moveClip = ''
  animToken++
  const token = animToken
  Animator.playSingleAnimation(bossBody, clip, true)
  if (seconds > 0) after(seconds, () => token === animToken && Animator.playSingleAnimation(bossBody, idleClip(then), true))
}

function idleClip(fallback: string) {
  if (fallback !== 'idle') return fallback
  return game.phase === Phase.P3 || game.phase === Phase.P4 ? 'idle_angry' : 'idle'
}

export function resetBoss() {
  pos = Vector3.clone(C.ARENA_CENTER)
  yaw = 180 // face the player's start spot (south)
  stunnedUntil = 0
  busyUntil = now() + 2
  lastAttack = ''
  cancelBossAttacks()
  gloatAt = undefined
  setBossScale(C.BOSS_SCALE)
  for (const c of crystals) {
    c.hp = c.maxHp
    c.broken = false
    c.meltLeft = 0
  }
  turning = true
  moveClip = ''
  lowerIceShield(false)
  writeTransform()
  playAnim('idle')
}

function writeTransform() {
  const t = Transform.getMutable(bossRoot)
  t.position = pos
  t.rotation = Quaternion.fromEulerDegrees(0, yaw, 0)
}

// Snap straight to face the player (used whenever he appears: menu, intro, countdown,
// Mega rebuild, coming out of the portal).
// Where the game-over camera stands (he faces it while gloating). Cleared by resetBoss.
let gloatAt: Vector3 | undefined
export function setGloatTarget(p: Vector3 | undefined) {
  gloatAt = p
  if (p) facePoint(p)
}

export function facePlayerNow() {
  facePoint(playerPos())
}

function facePoint(p: Vector3) {
  if (flatDistance(p, pos) < 0.1) return
  yaw = (Math.atan2(p.x - pos.x, p.z - pos.z) * 180) / Math.PI
  writeTransform()
}

function forward(): Vector3 {
  return Vector3.rotate(Vector3.Forward(), Quaternion.fromEulerDegrees(0, yaw, 0))
}

function speed(): number {
  return game.phase === Phase.P4 ? C.PHASE4_SPEED : game.phase === Phase.P3 ? C.PHASE3_SPEED : 1
}

export function isStunned(): boolean {
  return now() < stunnedUntil
}

export function stunBoss(seconds: number) {
  if (inPortal) return
  closePortal(portalIn) // a portal slide that gets interrupted never reaches its portal
  stunnedUntil = now() + seconds
  busyUntil = Math.max(busyUntil, stunnedUntil + 0.5)
  slide = undefined
  playAnim('stunned', seconds)
  playVfx('stun_stars', Vector3.create(0, scale * 0.98, 0), { parent: bossRoot, scale: 2.5 * (scale / C.BOSS_SCALE), duration: seconds })
  popText(Vector3.add(pos, Vector3.create(0, scale * 0.95, 0)), 'STUNNED', ORANGE)
}

// ---------- crystals ----------
export function activeKind(): CrystalKind | undefined {
  if (game.phase === Phase.P1) return 'fist'
  if (game.phase === Phase.P2) return 'back'
  if (game.phase === Phase.P3) return 'heart'
  if (game.phase === Phase.P4) return 'core'
  return undefined
}

// Crystals of the current phase take sword damage. The phase 3 heart always takes damage:
// half while locked, full while open (after a parried Belly Slide).
function isTargetable(c: Crystal): boolean {
  return bossVisible && !inPortal && !c.broken && c.kind === activeKind()
}

// Weak points are invisible hit points placed on the model's own crystals (no blocks drawn).
function refreshCrystal(c: Crystal) {
  hide(c.e, true)
}

export function refreshCrystals() {
  for (const c of crystals) refreshCrystal(c)
}

export function crystalWorldPos(c: Crystal): Vector3 {
  return Vector3.add(pos, Vector3.rotate(Vector3.scale(c.offset, scale), Quaternion.fromEulerDegrees(0, yaw, 0)))
}

// Hittable crystals within `reach` of the player (3D distance, so tall crystals need you close).
// In the air (jump attack) any swing that reaches his body connects (height and facing ignored).
// The phase 3 heart is hit by any swing that reaches his body (he is huge, the heart is high).
// With `arcDeg`, only those in front of the player's facing direction count.
export function crystalsInReach(reach: number, facing?: Vector3, arcDeg?: number): Crystal[] {
  const p = Vector3.add(playerPos(), Vector3.create(0, 1, 0))
  const r = reach * (scale / C.BOSS_SCALE) // the Mega suit is bigger: a little more reach
  const airborne = playerAirborne(C.JUMP_CLEARANCE)
  const bodyRadius = 0.225 * scale // same as the body collider
  return crystals
    .filter((c) => isTargetable(c))
    .filter((c) => {
      const heart = c.kind === 'heart' || c.kind === 'core' // both sit on his chest: body hit
      // body hit: the heart always, and ANY crystal on a jump attack - the swing only has to reach his
      // body (flat distance to his centre minus his radius), wherever you face in the air
      const bodyHit = heart || airborne
      const w = heart ? pos : crystalWorldPos(c)
      const d = bodyHit ? flatDistance(p, pos) - bodyRadius : Vector3.distance(p, w)
      if (d > (bodyHit ? reach : r)) return false
      if (!facing || arcDeg === undefined || airborne) return true
      if (heart && flatDistance(p, pos) <= bodyRadius + 0.5) return true // right against him
      const to = Vector3.normalize(Vector3.create(w.x - p.x, 0, w.z - p.z))
      const angle = (Math.acos(Math.max(-1, Math.min(1, Vector3.dot(to, facing)))) * 180) / Math.PI
      return angle <= arcDeg
    })
    .sort((a, b) => Vector3.distance(p, crystalWorldPos(a)) - Vector3.distance(p, crystalWorldPos(b)))
}

export function hasLockedHeart(): boolean {
  const heart = crystals.find((c) => c.kind === 'heart')
  return game.phase === Phase.P3 && !!heart && !heart.broken && heart.meltLeft <= 0
}

export function bossDistance(): number {
  return flatDistance(playerPos(), pos)
}

export function openHeart() {
  const heart = crystals.find((c) => c.kind === 'heart')
  if (heart && !heart.broken) {
    heart.meltLeft = C.HEART_OPEN_TIME
    refreshCrystal(heart)
    // vfx_melt_flame burns on the open heart so you can see where to hit
    playVfx('melt_flame', Vector3.scale(heart.offset, scale), { parent: bossRoot, scale: 4, duration: C.HEART_OPEN_TIME })
    popText(Vector3.add(crystalWorldPos(heart), Vector3.create(0, 1, 0)), 'HEART OPEN!', ORANGE)
  }
}

let comboHits: number[] = []

// A sword strike lands on a crystal. Basic attacks build the combo: 3 within 2 s and the
// 3rd one does double damage.
export function damageCrystal(c: Crystal, baseDamage: number, countsForCombo: boolean) {
  if (!isFighting() || !isTargetable(c)) return
  if (shieldUntil > now()) {
    popText(crystalWorldPos(c), 'SHIELDED', CYAN)
    playSfx('crystalHit', 0.6, 0.8)
    return
  }
  const p = crystalWorldPos(c)
  playSfx('crystalHit')
  let dmg = baseDamage
  if (countsForCombo) {
    const t = now()
    comboHits = comboHits.filter((h) => t - h <= C.COMBO_WINDOW)
    comboHits.push(t)
    if (comboHits.length >= 3) {
      dmg *= 2
      game.combos++
      comboHits = []
      popText(Vector3.add(p, Vector3.create(0, 0.8, 0)), 'COMBO x3', ORANGE)
    }
  }
  const lockedHeart = c.kind === 'heart' && c.meltLeft <= 0
  if (lockedHeart) dmg *= C.HEART_LOCKED_DAMAGE
  c.hp = Math.max(0, c.hp - dmg)
  game.meter = Math.min(1, game.meter + C.METER_PER_HIT)
  popText(p, `-${Math.round(dmg * 10) / 10}`, lockedHeart ? CYAN : WHITE)
  playVfx('hit_spark', p, { scale: 1.4, grow: { from: 0.4, ms: 120 }, duration: 0.3 })
  shatter(p, CYAN, 3)
  if (!isStunned() && !slide && moveClip === '') playAnim('hit_react', 0.45)
  if (c.hp <= 0) breakCrystal(c)
}

function breakCrystal(c: Crystal) {
  playSfx('crystalBreak')
  c.broken = true
  c.meltLeft = 0
  const cp = crystalWorldPos(c)
  burstIcePieces(cp, 4, 0.8, true)
  shatter(cp, CYAN, 8)
  refreshCrystal(c)
  if (crystals.filter((k) => k.kind === c.kind).every((k) => k.broken)) {
    cancelBossAttacks()
    bossEvents.onPhaseCleared(c.kind)
  } else {
    playAnim('crystal_break', 1.25)
    busyUntil = Math.max(busyUntil, now() + 1.3)
  }
}

// ---------- F fireball (player.ts) ----------
// Where the fireball flies: his chest. undefined while he can't be hit (hidden, in a portal).
export function fireballAim(): Vector3 | undefined {
  if (!bossVisible || inPortal) return undefined
  return Vector3.add(pos, Vector3.create(0, 0.5 * scale, 0))
}

// The fireball lands: the Yeti loses `fraction` of his WHOLE health bar (all crystals together),
// taken from the current phase's crystals (spills into the next one if a crystal breaks).
// Not reduced by the locked heart; the Ice Shield still blocks it. Returns true if it hurt him.
export function damageBossPercent(fraction: number, at: Vector3): boolean {
  if (!isFighting()) return false
  const targets = crystals.filter((c) => isTargetable(c))
  if (targets.length === 0) return false
  if (shieldUntil > now()) {
    popText(at, 'SHIELDED', CYAN)
    return false
  }
  targets.sort((a, b) => a.hp - b.hp)
  let left = fraction * crystals.reduce((s, c) => s + c.maxHp, 0)
  let broke = false
  for (const c of targets) {
    if (left <= 0 || c.broken || !isTargetable(c)) break // stop once the phase has ended
    const d = Math.min(c.hp, left)
    c.hp -= d
    left -= d
    if (c.hp <= 0.0001) {
      c.hp = 0
      broke = true
      breakCrystal(c)
    }
  }
  popText(Vector3.add(at, Vector3.create(0, 1, 0)), `-${Math.round(fraction * 100)}%`, ORANGE)
  playVfx('hit_spark', at, { scale: 2.5, grow: { from: 0.6, ms: 120 }, duration: 0.35 })
  // a broken crystal already plays crystal_break / suit_burst: don't cover it with hit_react
  if (!broke && !isStunned() && !slide && moveClip === '' && bossVisible) playAnim('hit_react', 0.45)
  return true
}

export function comboCount(): number {
  return comboHits.filter((h) => now() - h <= C.COMBO_WINDOW).length
}

// HUD helper: 0..1 of one phase's crystal HP left (fists / back / heart / core). The bar empties fully
// at the end of each phase and is full again when the next one starts.
export function phaseHealthFraction(kind: CrystalKind): number {
  const list = crystals.filter((c) => c.kind === kind)
  const total = list.reduce((s, c) => s + c.maxHp, 0)
  const left = list.reduce((s, c) => s + c.hp, 0)
  return total > 0 ? left / total : 0
}

// 0..1 of the whole fight's crystal HP left (not shown any more; the bar is per phase).
export function bossHealthFraction(): number {
  const total = crystals.reduce((s, c) => s + c.maxHp, 0)
  const left = crystals.reduce((s, c) => s + c.hp, 0)
  return total > 0 ? left / total : 0
}

// ---------- attacks ----------
type Wave = { center: Vector3; r: number; hit: boolean }
const waves: Wave[] = []
let slide: { dir: Vector3; end: Vector3; hit: boolean; portal: boolean } | undefined

// vfx_energy_charge: cyan swirl on both fists during an attack wind-up
function chargeFists(seconds: number) {
  const k = scale / C.BOSS_SCALE
  for (const side of [1, -1]) {
    playVfx('energy_charge', Vector3.create(0.42 * side * scale, 0.28 * scale, 0.1 * scale), { parent: bossRoot, scale: 1.6 * k, duration: seconds })
  }
}

// fist hits the ground: vfx_impact_star (pop) + a big vfx_ground_crack under him + snow
function groundImpact(at: Vector3) {
  const k = scale / C.BOSS_SCALE
  const g = Vector3.create(at.x, C.FLOOR_Y, at.z)
  playSfx('yetiSlam')
  groundShake(g, 0.35 * Math.min(1.4, k)) // the screen shakes (owner); the Mega / Final suits hit harder
  playVfx('impact_star', Vector3.add(g, Vector3.create(0, 1, 0)), { scale: 3 * k, grow: { from: 0.5, ms: 150 }, duration: 0.35 })
  // ground crack 5x bigger, centred under the yeti
  playVfx('ground_crack', g, { scale: 20 * k, yaw: Math.random() * 360, duration: 2.5 })
  playVfx('snow_burst', g, { scale: 8 * k, duration: 1 })
}

// Cinematic intro (cinematic.ts): he punches the ice for show - fists charge, then impact flash, crack,
// snow and flying ice chunks. Visual only: it can't hurt the player.
export function cinematicGroundPunch() {
  playAnim('ground_punch', 1.55, 'idle_angry')
  chargeFists(C.PUNCH_IMPACT)
  after(C.PUNCH_IMPACT, () => {
    const at = Vector3.add(pos, Vector3.scale(forward(), 2.5 * (scale / C.BOSS_SCALE)))
    groundImpact(at)
    burstIcePieces(at, C.ICE_PIECES)
    shatter(Vector3.add(at, Vector3.create(0, 0.5, 0)), WHITE, 8)
  })
}

function lockFacing(seconds: number) {
  turning = false
  later(seconds, () => (turning = true))
}

function stomp(slow: boolean) {
  const k = speed() * (slow ? 0.7 : 1)
  const warn = C.STOMP_WARN / k
  lockFacing(warn + 0.5)
  playAnim('stomp', 1.85 / k)
  chargeFists(warn)
  warnDisc(pos, 3, warn)
  later(warn, () => {
    if (isStunned()) return
    shatter(Vector3.add(pos, Vector3.create(0, 0.5, 0)), WHITE, 6)
    groundImpact(pos)
    burstIcePieces(pos, slow ? 3 : C.ICE_PIECES, 1.1)
    wave(pos, C.STOMP_RADIUS, C.STOMP_RADIUS / C.STOMP_WAVE_SPEED)
    waves.push({ center: Vector3.clone(pos), r: 0, hit: false })
  })
  return warn + C.STOMP_RADIUS / C.STOMP_WAVE_SPEED
}

function snowballToss(small = false, from?: Vector3, size?: number) {
  const k = speed()
  const target = Vector3.clone(playerPos())
  target.y = C.FLOOR_Y
  const flight = C.TOSS_FLIGHT / k
  const origin = from ?? Vector3.add(pos, Vector3.add(Vector3.scale(forward(), scale * 0.3), Vector3.create(0, scale * 0.7, 0)))
  if (!from) playAnim('snowball_throw', 1.65 / k)
  playSfx('snowThrow', small ? 0.7 : 1, small ? 1.2 : 0.85)
  warnDisc(target, C.TOSS_HIT_RADIUS, flight)
  throwBall(origin, target, flight, size ?? (small ? 0.5 : 1.2), WHITE, small ? 2 : 4, () => {
    playSfx('snowSplat', small ? 0.7 : 1, small ? 1.1 : 0.8)
    if (flatDistance(playerPos(), target) > C.TOSS_HIT_RADIUS) return
    hitPlayer({
      parryable: true,
      onParry: () => {
        // a parried snowball flies back and cracks a crystal for free
        const c = crystals.find((k) => isTargetable(k))
        if (c) throwBall(playerPos(), crystalWorldPos(c), 0.5, 0.6, ORANGE, 1, () => damageCrystal(c, 1, false))
      }
    })
  })
  return flight + 0.2
}

function doubleSmash() {
  const k = speed()
  const warn = C.SMASH_WARN / k
  lockFacing(warn + 1.5)
  playAnim('double_smash', 2.05 / k)
  chargeFists(warn)
  const origin = Vector3.clone(pos)
  const f = forward()
  const yawNow = yaw
  warnBox(origin, yawNow, C.SMASH_LENGTH, C.SMASH_WIDTH, warn)
  later(warn, () => {
    if (isStunned()) return
    shatter(Vector3.add(origin, Vector3.scale(f, 4)), WHITE, 6)
    groundImpact(origin)
    burstIcePieces(Vector3.add(origin, Vector3.scale(f, 4)), C.ICE_PIECES / 2)
    if (inBox(playerPos(), origin, f, C.SMASH_LENGTH, C.SMASH_WIDTH)) hitPlayer({ parryable: true })
  })
  return warn + 1.2 // stays low for ~1 s: free hits on the fists
}

// Fist Punch: a quick jab with one fist straight at the player (parry it with E).
function fistPunch() {
  const k = speed()
  const warn = C.PUNCH_WARN / k
  const sk = scale / C.BOSS_SCALE
  lockFacing(warn + 0.6)
  playAnim(C.PUNCH_CLIP, C.PUNCH_CLIP_TIME / k)
  // only the punching (right) fist charges
  playVfx('energy_charge', Vector3.create(0.42 * scale, 0.28 * scale, 0.1 * scale), { parent: bossRoot, scale: 1.6 * sk, duration: warn })
  const origin = Vector3.clone(pos)
  const f = forward()
  const length = C.PUNCH_LENGTH * Math.max(1, sk * 0.85)
  warnBox(origin, yaw, length, C.PUNCH_WIDTH, warn)
  later(warn, () => {
    if (isStunned() || !isFighting()) return
    const fist = Vector3.add(origin, Vector3.add(Vector3.scale(f, length * 0.7), Vector3.create(0, 1.5, 0)))
    playSfx('yetiWhoosh')
    playSfx('yetiSlam', 0.5, 1.25)
    playVfx('impact_star', fist, { scale: 2.5 * sk, grow: { from: 0.5, ms: 120 }, duration: 0.3 })
    shatter(fist, WHITE, 5)
    if (inBox(playerPos(), origin, f, length, C.PUNCH_WIDTH)) hitPlayer({ parryable: true })
  })
  return warn + 0.7
}

function icicleRain() {
  const k = speed()
  const warn = C.ICICLE_WARN / k
  playAnim('roar_icicles', 2.25 / k)
  later(C.ROAR_AT_ICICLES, () => isFighting() && playSfx('yetiRoar', 0.8))
  const p = playerPos()
  const spots: Vector3[] = [Vector3.create(p.x, C.FLOOR_Y, p.z)]
  for (let i = 1; i < C.ICICLE_COUNT; i++) spots.push(clampToArena(Vector3.create(p.x + randomRange(-7, 7), C.FLOOR_Y, p.z + randomRange(-7, 7))))
  // spikes fall one after another (not all at once); each one only hurts where it lands
  const delays = spots.map((_, i) => i * C.ICICLE_STAGGER + Math.random() * C.ICICLE_STAGGER)
  spots.forEach((s, i) => warnDisc(s, C.ICICLE_RADIUS, warn + delays[i] + 0.5))
  later(warn, () => {
    spots.forEach((s, i) =>
      dropIcicle(s, delays[i], () => {
        playSfx('icicle')
        if (isFighting() && flatDistance(playerPos(), s) <= C.ICICLE_RADIUS) hitPlayer({ parryable: false })
      })
    )
  })
  return warn + Math.max(...delays) + 0.9
}

// Ice Eruption (replaces the old Ice Wall boxes): he punches the floor and a line of ice
// spikes (DCL_Boss_Fight_Spike) bursts out of the ground toward the player, one after another.
function iceWall() {
  const k = speed()
  const warn = C.ERUPT_WARN / k
  lockFacing(warn + 1)
  playAnim('ground_punch', 1.55 / k)
  chargeFists(warn)
  const p = playerPos()
  const dir = Vector3.normalize(Vector3.create(p.x - pos.x, 0, p.z - pos.z))
  const spots: Vector3[] = []
  for (let i = 1; i <= C.ERUPT_COUNT; i++) spots.push(clampToArena(Vector3.add(Vector3.create(pos.x, C.FLOOR_Y, pos.z), Vector3.scale(dir, 3 + i * C.ERUPT_SPACING))))
  spots.forEach((sp, i) => warnDisc(sp, C.ERUPT_RADIUS, warn + i * C.ERUPT_STEP))
  spots.forEach((sp, i) =>
    later(warn + i * C.ERUPT_STEP, () => {
      if (isStunned() || !isFighting()) return
      eruptSpikes(sp, C.ERUPT_RADIUS)
      playVfx('snow_burst', sp, { scale: 5, duration: 1 })
      if (flatDistance(playerPos(), sp) <= C.ERUPT_RADIUS) hitPlayer({ parryable: false })
    })
  )
  // the moment his fists hit the floor, ice chunks burst out of the impact
  const punchAt = Vector3.add(pos, Vector3.scale(dir, 2.5 * (scale / C.BOSS_SCALE)))
  later(C.PUNCH_IMPACT / k, () => {
    if (!isFighting()) return
    playSfx('yetiSlam', 0.8)
    groundShake(punchAt, 0.3)
    burstIcePieces(punchAt, C.ICE_PIECES)
  })
  return warn + C.ERUPT_COUNT * C.ERUPT_STEP + 0.4
}

function bellySlide() {
  const k = speed()
  const warn = C.SLIDE_WARN / k
  lockFacing(warn + 3)
  playAnim('belly_slide', 2.55 / k)
  const p = playerPos()
  const toPlayer = Vector3.normalize(Vector3.create(p.x - pos.x, 0, p.z - pos.z))
  // slide 5 m past the player
  const rawEnd = Vector3.add(Vector3.create(p.x, C.FLOOR_Y, p.z), Vector3.scale(toPlayer, 5))
  // would that take him off the platform? then he slides into a portal at the edge instead
  const viaPortal = flatDistance(rawEnd, C.ARENA_CENTER) > C.ARENA_RADIUS - 4
  const end = viaPortal ? edgeAlong(pos, toPlayer, C.ARENA_RADIUS - C.PORTAL_EDGE_MARGIN) : rawEnd
  // aim straight at the end point so he always arrives there and stops
  const length = flatDistance(pos, end)
  const dir = length > 0.5 ? Vector3.normalize(Vector3.create(end.x - pos.x, 0, end.z - pos.z)) : toPlayer
  yaw = (Math.atan2(dir.x, dir.z) * 180) / Math.PI
  writeTransform()
  warnBox(pos, yaw, length, C.SLIDE_HIT_RADIUS * 2, warn, 'line')
  if (viaPortal) openPortal(portalIn, end, yaw + 180) // swirl faces him as he slides in
  later(warn, () => {
    if (isStunned()) return
    playVfx('snow_burst', Vector3.create(pos.x, C.FLOOR_Y, pos.z), { scale: 6, duration: 1 })
    playSfx('bellySlide')
    slide = { dir, end, hit: false, portal: viaPortal }
  })
  return warn + length / C.SLIDE_SPEED + 1.8
}

function crackingIce() {
  const k = speed()
  const warn = C.CRACK_WARN / k
  playAnim('ground_punch', 1.55 / k)
  const p = playerPos()
  const tiles: Vector3[] = [Vector3.create(p.x, C.FLOOR_Y, p.z)]
  for (let i = 0; i < 2; i++) tiles.push(clampToArena(Vector3.create(p.x + randomRange(-8, 8), C.FLOOR_Y, p.z + randomRange(-8, 8))))
  for (const t of tiles) warnBox(Vector3.add(t, Vector3.create(0, 0, -C.CRACK_TILE / 2)), 0, C.CRACK_TILE, C.CRACK_TILE, warn)
  later(warn, () => {
    playSfx('iceCrack')
    const pp = playerPos()
    for (const t of tiles) {
      shatter(Vector3.add(t, Vector3.create(0, 0.3, 0)), CYAN, 4)
      eruptSpikes(t, C.CRACK_TILE / 2)
      burstIcePieces(t, 2, 0.7)
    }
    const onTile = tiles.some((t) => Math.abs(pp.x - t.x) <= C.CRACK_TILE / 2 && Math.abs(pp.z - t.z) <= C.CRACK_TILE / 2)
    if (onTile && hitPlayer({ parryable: false }) === 'hit') respawnAtEdge()
  })
  return warn + 0.5
}

function frostBreath() {
  const k = speed()
  const warn = C.BREATH_WARN / k
  lockFacing(warn + 1.2)
  playAnim('frost_breath', 2.05 / k)
  const origin = Vector3.clone(pos)
  const f = forward()
  const width = 2 * C.BREATH_LENGTH * Math.tan((C.BREATH_HALF_ANGLE * Math.PI) / 180) * 0.6
  warnBox(origin, yaw, C.BREATH_LENGTH, width, warn + 0.8, 'cone')
  const yawNow = yaw
  later(warn, () => {
    if (!isStunned()) {
      const mouth = Vector3.add(origin, Vector3.add(Vector3.scale(f, scale * 0.25), Vector3.create(0, scale * 0.55, 0)))
      playVfx('frost_breath', mouth, { yaw: yawNow, scale: C.BREATH_LENGTH / 2.87, duration: 1.1 })
      playSfx('frostBreath')
    }
    if (isStunned()) return
    const pp = playerPos()
    const to = Vector3.create(pp.x - origin.x, 0, pp.z - origin.z)
    const d = Vector3.length(to)
    const angle = (Math.acos(Math.max(-1, Math.min(1, Vector3.dot(Vector3.normalize(to), f)))) * 180) / Math.PI
    if (d <= C.BREATH_LENGTH && angle <= C.BREATH_HALF_ANGLE) hitPlayer({ parryable: true })
    shatter(Vector3.add(origin, Vector3.add(Vector3.scale(f, 5), Vector3.create(0, 2, 0))), CYAN, 6)
  })
  return warn + 1
}

// Rat chase: Squeak flicks tiny snowballs from his own position.
export function ratSnowball(from: Vector3, size = 0.5) {
  snowballToss(true, from, size)
}

function inBox(p: Vector3, origin: Vector3, fwd: Vector3, length: number, width: number): boolean {
  const to = Vector3.create(p.x - origin.x, 0, p.z - origin.z)
  const along = Vector3.dot(to, fwd)
  const side = Math.abs(to.x * fwd.z - to.z * fwd.x)
  return along >= 0 && along <= length && side <= width / 2
}

// Point where a ray from `from` (inside the platform) along `dir` meets the circle of `radius`.
function edgeAlong(from: Vector3, dir: Vector3, radius: number): Vector3 {
  const ox = from.x - C.ARENA_CENTER.x
  const oz = from.z - C.ARENA_CENTER.z
  const b = ox * dir.x + oz * dir.z
  const c = ox * ox + oz * oz - radius * radius
  const t = Math.max(0, -b + Math.sqrt(Math.max(0, b * b - c)))
  return Vector3.create(from.x + dir.x * t, C.FLOOR_Y, from.z + dir.z * t)
}

function clampToArena(p: Vector3, radius = C.ARENA_RADIUS - 2): Vector3 {
  const dx = p.x - C.ARENA_CENTER.x
  const dz = p.z - C.ARENA_CENTER.z
  const d = Math.sqrt(dx * dx + dz * dz)
  if (d <= radius) return p
  return Vector3.create(C.ARENA_CENTER.x + (dx / d) * radius, C.FLOOR_Y, C.ARENA_CENTER.z + (dz / d) * radius)
}

// Up close he uses melee attacks; while chasing from farther away he sometimes throws
// something ranged. Returns undefined when he should just keep chasing.
function pickAttack(dist: number): (() => number) | undefined {
  const choose = (names: string[]) => {
    const options = names.filter((n) => n !== lastAttack)
    const n = options.length > 0 ? options[Math.floor(Math.random() * options.length)] : names[0]
    lastAttack = n
    return n
  }
  const near = dist <= C.BOSS_MELEE_RANGE * Math.max(1, (scale / C.BOSS_SCALE) * 0.85)
  if (game.phase === Phase.P1) {
    if (game.phaseTime < C.ONBOARDING_TIME && game.firstFight) return near ? () => stomp(true) : undefined
    const n = choose(near ? ['punch', 'stomp', 'smash', 'toss', 'shield'] : ['toss'])
    return n === 'punch' ? fistPunch : n === 'stomp' ? () => stomp(false) : n === 'toss' ? () => snowballToss() : n === 'shield' ? iceShield : doubleSmash
  }
  if (game.phase === Phase.P2) {
    const n = choose(near ? ['punch', 'icicles', 'wall', 'stomp', 'shield'] : ['toss', 'icicles'])
    return n === 'punch' ? fistPunch : n === 'icicles' ? icicleRain : n === 'wall' ? iceWall : n === 'stomp' ? () => stomp(false) : n === 'shield' ? iceShield : () => snowballToss()
  }
  if (game.phase === Phase.P4) {
    // his last stand: every attack of every phase, faster (PHASE4_SPEED)
    const n = choose(near ? ['punch', 'slide', 'stomp', 'smash', 'crack', 'breath', 'icicles'] : ['slide', 'toss', 'icicles'])
    return n === 'punch'
      ? fistPunch
      : n === 'slide'
        ? bellySlide
        : n === 'stomp'
          ? () => stomp(false)
          : n === 'smash'
            ? doubleSmash
            : n === 'crack'
              ? crackingIce
              : n === 'breath'
                ? frostBreath
                : n === 'icicles'
                  ? icicleRain
                  : () => snowballToss()
  }
  // Belly Slide is the only way to open the heart: while it is locked he slides more often
  // ('slide' listed twice = double chance)
  const slides = hasLockedHeart() ? ['slide', 'slide'] : ['slide']
  const n = choose(near ? ['punch', ...slides, 'crack', 'breath', 'shield'] : [...slides, 'toss'])
  return n === 'punch' ? fistPunch : n === 'slide' ? bellySlide : n === 'crack' ? crackingIce : n === 'breath' ? frostBreath : n === 'shield' ? iceShield : () => snowballToss()
}

// ---------- walk / run (frostfanV1 clips) ----------
let moveClip = '' // 'walk' | 'run' while chasing, '' when standing
let movedThisFrame = false

function updateLocomotion() {
  if (movedThisFrame && moveClip === '') return
  if (!movedThisFrame && moveClip !== '') {
    moveClip = ''
    playAnim(idleClip('idle'))
  }
}

function setMoveClip(clip: string) {
  if (moveClip === clip) return
  moveClip = clip
  playAnim(clip)
}

// ---------- Ice Shield (DCL_Boss_Shield.glb) ----------
// He punches the floor and the spiked ice ring rises around him for a couple of seconds:
// sword hits are blocked while it is up (it does no damage). When it opens again, ice
// pieces fall around him.
let shieldRing: Entity
let shieldUntil = 0
let shieldCenter = Vector3.Zero()

export function setupIceShield() {
  shieldRing = engine.addEntity()
  Transform.create(shieldRing, { position: Vector3.create(0, -40, 0), scale: Vector3.Zero() })
  GltfContainer.create(shieldRing, {
    src: 'assets/Models/DCL_Boss_Shield/DCL_Boss_Shield.glb',
    visibleMeshesCollisionMask: 0,
    invisibleMeshesCollisionMask: 0
  })
}

function iceShield() {
  lockFacing(C.ICE_SHIELD_TIME + 1)
  playAnim('ground_punch', 1.55, 'idle_angry')
  chargeFists(0.7)
  later(C.PUNCH_IMPACT, () => {
    if (!isFighting()) return
    const at = Vector3.add(pos, Vector3.scale(forward(), 2.5 * (scale / C.BOSS_SCALE)))
    groundShake(at, 0.3)
    burstIcePieces(at, C.ICE_PIECES)
  })
  const k = scale / C.BOSS_SCALE
  const size = C.ICE_SHIELD_RADIUS * 2 * k
  shieldCenter = Vector3.create(pos.x, C.FLOOR_Y, pos.z)
  warnDisc(shieldCenter, C.ICE_SHIELD_RADIUS * k, 0.7)
  later(0.7, () => {
    if (isStunned() || !isFighting()) return
    playSfx('iceShield')
    Transform.createOrReplace(shieldRing, { position: shieldCenter, scale: Vector3.create(size, 0.05, size) })
    Tween.createOrReplace(shieldRing, {
      mode: Tween.Mode.Scale({ start: Vector3.create(size, 0.05, size), end: Vector3.create(size, size * 0.5, size) }),
      duration: C.ICE_SHIELD_RISE * 1000,
      easingFunction: EasingFunction.EF_EASEOUTBACK
    })
    shatter(Vector3.add(shieldCenter, Vector3.create(0, 1, 0)), CYAN, 8)
    shieldUntil = now() + C.ICE_SHIELD_TIME
    popText(Vector3.add(pos, Vector3.create(0, scale * 0.9, 0)), 'ICE SHIELD', CYAN)
  })
  later(0.7 + C.ICE_SHIELD_TIME, () => lowerIceShield(true))
  return 0.7 + C.ICE_SHIELD_TIME + 0.3
}

export function lowerIceShield(withIce: boolean) {
  const wasUp = shieldUntil > 0
  shieldUntil = 0
  if (!shieldRing) return
  Tween.deleteFrom(shieldRing)
  Transform.getMutable(shieldRing).position = Vector3.create(0, -40, 0)
  Transform.getMutable(shieldRing).scale = Vector3.Zero()
  if (withIce && wasUp && isFighting()) {
    shatter(Vector3.add(shieldCenter, Vector3.create(0, 1, 0)), CYAN, 10)
    dropIcePieces(shieldCenter, C.ICE_PIECES, C.ICE_SHIELD_RADIUS + 3)
    playAnim('taunt', 1.55)
  }
}

// ---------- Portal (Portal.glb) ----------
// A Belly Slide that would carry him off the platform ends in a portal at the edge: he vanishes,
// and after PORTAL_TRAVEL seconds walks out of a second portal on the opposite side; both close.
let portalIn: Entity
let portalOut: Entity
let portalToken = 0 // bumped on reset so old portal timers do nothing
let inPortal = false // travelling: hidden, no AI, can't be hit
let emerge: { dir: Vector3; left: number } | undefined
const portalOpen = new Map<Entity, number>() // entity -> open size (missing = closed)

function setupPortals() {
  const make = () => {
    const e = engine.addEntity()
    Transform.create(e, { position: Vector3.create(0, -40, 0), scale: Vector3.Zero() })
    GltfContainer.create(e, { src: C.PORTAL_SRC, visibleMeshesCollisionMask: 0, invisibleMeshesCollisionMask: 0 })
    Animator.create(e, { states: [{ clip: 'PortalLoop', playing: true, loop: true }] })
    return e
  }
  portalIn = make()
  portalOut = make()
}

function parkPortal(e: Entity) {
  portalOpen.delete(e)
  Tween.deleteFrom(e)
  const t = Transform.getMutable(e)
  t.position = Vector3.create(0, -40, 0)
  t.scale = Vector3.Zero()
}

function resetPortals() {
  portalToken++
  inPortal = false
  emerge = undefined
  if (portalIn) parkPortal(portalIn)
  if (portalOut) parkPortal(portalOut)
}

// faceYaw: the direction the swirl's front faces (degrees)
function openPortal(e: Entity, at: Vector3, faceYaw: number) {
  playSfx('portal')
  const s = C.PORTAL_SCALE * (scale / C.BOSS_SCALE)
  const tiny = Vector3.create(0.01, 0.01, 0.01)
  portalOpen.set(e, s)
  // the disc is centred on the model origin, radius ~1.14 m: lift it so its bottom touches the floor
  Transform.createOrReplace(e, { position: Vector3.create(at.x, C.FLOOR_Y + 1.14 * s, at.z), rotation: Quaternion.fromEulerDegrees(0, faceYaw, 0), scale: tiny })
  Tween.createOrReplace(e, {
    mode: Tween.Mode.Scale({ start: tiny, end: Vector3.create(s, s, s) }),
    duration: C.PORTAL_OPEN * 1000,
    easingFunction: EasingFunction.EF_EASEOUTBACK
  })
  playVfx('snow_burst', Vector3.create(at.x, C.FLOOR_Y, at.z), { scale: 6, duration: 1 })
}

function closePortal(e: Entity) {
  const s = e ? portalOpen.get(e) : undefined
  if (s === undefined) return
  portalOpen.delete(e)
  Tween.createOrReplace(e, {
    mode: Tween.Mode.Scale({ start: Vector3.create(s, s, s), end: Vector3.create(0.01, 0.01, 0.01) }),
    duration: C.PORTAL_OPEN * 1000,
    easingFunction: EasingFunction.EF_EASEINBACK
  })
  const token = portalToken
  after(C.PORTAL_OPEN + 0.05, () => token === portalToken && !portalOpen.has(e) && parkPortal(e))
}

function enterPortal(at: Vector3) {
  inPortal = true
  const token = portalToken
  showBoss(false)
  shatter(Vector3.add(at, Vector3.create(0, 2, 0)), CYAN, 8)
  after(0.3, () => token === portalToken && closePortal(portalIn))
  busyUntil = Math.max(busyUntil, now() + C.PORTAL_TRAVEL + 3)
  // come back out on the opposite side of the platform, facing the player
  const out = Vector3.create(2 * C.ARENA_CENTER.x - at.x, C.FLOOR_Y, 2 * C.ARENA_CENTER.z - at.z)
  const towardPlayer = () => {
    const p = playerPos()
    const d = Vector3.create(p.x - out.x, 0, p.z - out.z)
    return Vector3.length(d) > 0.1 ? Vector3.normalize(d) : Vector3.normalize(Vector3.create(C.ARENA_CENTER.x - out.x, 0, C.ARENA_CENTER.z - out.z))
  }
  const yawOf = (d: Vector3) => (Math.atan2(d.x, d.z) * 180) / Math.PI
  after(C.PORTAL_TRAVEL - C.PORTAL_OPEN, () => token === portalToken && isFighting() && openPortal(portalOut, out, yawOf(towardPlayer())))
  after(C.PORTAL_TRAVEL, () => {
    if (token !== portalToken) return
    inPortal = false
    const dir = towardPlayer()
    pos = Vector3.clone(out)
    yaw = yawOf(dir)
    writeTransform()
    showBoss(bossVisible)
    if (!isFighting()) return closePortal(portalOut)
    emerge = { dir, left: C.PORTAL_EXIT_WALK }
    busyUntil = now() + C.PORTAL_EXIT_WALK / C.BOSS_WALK_SPEED + 0.3
    after(C.PORTAL_EXIT_WALK / C.BOSS_WALK_SPEED, () => token === portalToken && closePortal(portalOut))
  })
}

// ---------- boss system ----------
engine.addSystem((dt: number) => {
  // melting timers
  for (const c of crystals) {
    if (c.meltLeft > 0) {
      c.meltLeft -= dt
      if (c.meltLeft <= 0) {
        c.meltLeft = 0
        refreshCrystal(c)
      }
    }
  }
  const fighting = game.phase === Phase.P1 || game.phase === Phase.P2 || game.phase === Phase.P3 || game.phase === Phase.P4
  // while he (re)appears - menu, intro, countdown, Mega rebuild - he always faces the player
  const spawning = game.phase === Phase.Menu || game.phase === Phase.Intro || game.phase === Phase.Countdown || game.phase === Phase.Rebuild
  if (spawning && bossVisible) facePlayerNow()
  // he won (defeat / timeout): he gloats straight at the game-over camera
  if ((game.phase === Phase.Defeat || game.phase === Phase.Timeout) && bossVisible) {
    const cam = Transform.getOrNull(engine.CameraEntity)
    if (gloatAt) facePoint(gloatAt)
    else if (cam) facePoint(cam.position)
  }
  if (!fighting || !bossVisible) {
    // fight ended (win / defeat / timeout / phase change): don't leave a portal hanging open
    if (portalOpen.size > 0 && !inPortal) {
      slide = undefined
      closePortal(portalIn)
      closePortal(portalOut)
    }
    return
  }
  const p = playerPos()

  // shockwaves: jump over the ring
  for (let i = waves.length - 1; i >= 0; i--) {
    const w = waves[i]
    w.r += C.STOMP_WAVE_SPEED * dt
    if (!w.hit && Math.abs(flatDistance(p, w.center) - w.r) < 1.0 && !playerAirborne(C.JUMP_CLEARANCE)) {
      w.hit = true
      hitPlayer({ parryable: false })
    }
    if (w.r > C.STOMP_RADIUS) waves.splice(i, 1)
  }

  // belly slide movement
  if (slide) {
    const step = C.SLIDE_SPEED * dt
    const toEnd = Vector3.create(slide.end.x - pos.x, 0, slide.end.z - pos.z)
    // finished when close enough or already past the end point (never overshoot)
    const arrived = Vector3.length(toEnd) <= step || Vector3.dot(toEnd, slide.dir) <= 0
    const left = arrived ? 0 : Vector3.length(toEnd)
    pos = arrived ? Vector3.clone(slide.end) : clampToArena(Vector3.add(pos, Vector3.scale(slide.dir, step)))
    writeTransform()
    if (!slide.hit && flatDistance(p, pos) <= C.SLIDE_HIT_RADIUS * (scale / C.BOSS_SCALE)) {
      slide.hit = true
      hitPlayer({
        parryable: true,
        stun: C.SLIDE_PARRY_STUN,
        parryWindow: C.SLIDE_PARRY_WINDOW, // he arrives fast: easier timing than other parries
        onParry: () => {
          if (game.phase === Phase.P3) openHeart()
        }
      })
    }
    if (left <= step) {
      const intoPortal = slide.portal
      slide = undefined
      if (intoPortal) enterPortal(pos)
      else playVfx('snow_burst', Vector3.create(pos.x, C.FLOOR_Y, pos.z), { scale: 7, duration: 1 })
    }
  } else if (inPortal) {
    // gone through the portal: hidden until he comes out the other side
  } else if (emerge) {
    // walking out of the exit portal toward the player (stop early if already close)
    if (flatDistance(p, pos) <= C.BOSS_MELEE_RANGE) emerge.left = 0
    const step = Math.min(C.BOSS_WALK_SPEED * dt, emerge.left)
    emerge.left -= step
    pos = clampToArena(Vector3.add(pos, Vector3.scale(emerge.dir, step)))
    writeTransform()
    movedThisFrame = true
    setMoveClip('walk')
    if (emerge.left <= 0.001) {
      emerge = undefined
      busyUntil = Math.min(busyUntil, now() + 0.2) // straight back to fighting
    }
  } else if (!isStunned() && shieldUntil <= now() && now() >= busyUntil) {
    // ---- AI: detect -> turn -> walk/run -> attack -> recover ----
    const dist = flatDistance(p, pos)
    const k = scale / C.BOSS_SCALE
    const meleeRange = C.BOSS_MELEE_RANGE * Math.max(1, k * 0.85)
    if (dist <= C.BOSS_DETECT_RADIUS) {
      // 1) turn to face the player (fast), 2) move the way he faces, 3) attack when ready
      turnToward(p, dt, C.BOSS_TURN_SPEED)
      const facingErr = angleTo(p)
      const recovering = now() < recoverUntil
      const onboarding = game.phase === Phase.P1 && game.phaseTime < C.ONBOARDING_TIME && game.firstFight
      if (!recovering && dist <= meleeRange && facingErr <= C.BOSS_FACING_TOLERANCE) {
        startAttack(pickAttack(dist), onboarding)
      } else if (!recovering && !onboarding && dist > meleeRange && now() >= rangedReadyAt && facingErr <= C.BOSS_FACING_TOLERANCE) {
        rangedReadyAt = now() + C.BOSS_RANGED_COOLDOWN
        startAttack(pickAttack(dist), onboarding)
      } else if (dist > meleeRange * 0.75) {
        // walk or run forward; slow down while still turning so he arcs instead of sliding sideways
        const running = dist > C.BOSS_RUN_DISTANCE
        const turnFactor = facingErr > 60 ? 0.25 : facingErr > 25 ? 0.6 : 1
        const step = Math.min((running ? C.BOSS_RUN_SPEED : C.BOSS_WALK_SPEED) * speed() * turnFactor * dt, dist - meleeRange * 0.7)
        if (step > 0.001) {
          pos = clampToArena(Vector3.add(pos, Vector3.scale(forward(), step)))
          writeTransform()
          movedThisFrame = true
          setMoveClip(running ? 'run' : 'walk')
        }
      }
    }
  } else if (!isStunned() && !slide && turning && now() < busyUntil) {
    // between attack beats he keeps tracking the player slowly
    turnToward(p, dt, C.BOSS_TURN_SPEED * 0.4)
  }
  // safety net: if anything ever pushes him off the platform, put him back on it
  if (flatDistance(pos, C.ARENA_CENTER) > C.ARENA_RADIUS - 2) {
    pos = clampToArena(pos)
    writeTransform()
  }
  // footsteps while he walks / runs (faster steps when running, and in the faster phases)
  if (moveClip !== '' && bossVisible) {
    stepIn -= dt * speed()
    if (stepIn <= 0) {
      stepIn = moveClip === 'run' ? 0.38 : 0.62
      playSfx('yetiStep', scale > C.BOSS_SCALE ? 1.1 : 0.9, scale > C.BOSS_SCALE ? 0.85 : 1)
    }
  } else stepIn = 0.15
  updateLocomotion()
  movedThisFrame = false
})

let stepIn = 0
let recoverUntil = 0
let rangedReadyAt = 0

function startAttack(attack: (() => number) | undefined, onboarding: boolean) {
  if (!attack) return
  const duration = attack()
  busyUntil = now() + duration
  recoverUntil = busyUntil + (onboarding ? 2.5 : C.PAUSE_BETWEEN_ATTACKS / speed())
}

function turnToward(target: Vector3, dt: number, degPerSec: number) {
  if (!turning) return
  const want = (Math.atan2(target.x - pos.x, target.z - pos.z) * 180) / Math.PI
  let diff = ((want - yaw + 540) % 360) - 180
  const maxTurn = degPerSec * speed() * dt
  diff = Math.max(-maxTurn, Math.min(maxTurn, diff))
  yaw += diff
  writeTransform()
}

// degrees between where he faces and where the player is
function angleTo(target: Vector3): number {
  const want = (Math.atan2(target.x - pos.x, target.z - pos.z) * 180) / Math.PI
  return Math.abs(((want - yaw + 540) % 360) - 180)
}

// Game over: he faces the camera and gloats on a loop (taunt, roar, taunt...)
// until RETRY (resetAll cancels the timers). The model has no laugh clip, so taunt + roar it is.
export function celebrate() {
  // facing: the boss system turns him to the camera every frame while the game is lost
  const still = () => game.phase === Phase.Defeat || game.phase === Phase.Timeout
  const loop = (n: number) => {
    if (!still()) return
    if (n % 3 === 2) {
      playAnim('roar_icicles', 0)
      after(C.ROAR_AT_ICICLES, () => still() && playSfx('yetiRoar'))
      const k = scale / C.BOSS_SCALE
      playVfx('roar_wave', Vector3.add(pos, Vector3.create(0, scale * 0.5, 0)), { scale: 15 * k, grow: { from: 1, ms: 800 }, duration: 0.85 })
      after(2.25, () => loop(n + 1))
    } else {
      playAnim('taunt', 0)
      after(1.55, () => loop(n + 1))
    }
  }
  loop(0)
}

export function holdAttacks(seconds: number) {
  busyUntil = now() + seconds
  recoverUntil = busyUntil
  rangedReadyAt = now() + seconds + 2
}

export const BOSS_RED = RED_SOLID
