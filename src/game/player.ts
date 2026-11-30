import {
  engine,
  Entity,
  Transform,
  inputSystem,
  InputAction,
  PointerEventType,
  AvatarLocomotionSettings,
  GltfContainer,
  Animator,
  VisibilityComponent,
  TouchScreenControls,
  InputModifier
} from '@dcl/sdk/ecs'
import { Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { movePlayerTo } from '~system/RestrictedActions'
import { heroAction, heroHold, setHeroAim, setHeroShield } from './hero'
import { hideVfx, playVfx } from './vfx'
import { followCamForward } from './followcam'
import { playSfx } from './audio'
import * as C from './config'
import { bossDistance, crystalsInReach, damageBossPercent, damageCrystal, fireballAim, stunBoss } from './boss'
import { CYAN, ORANGE, WHITE, popText, ringBlast, shatter } from './fx'
import { damageRatPercent, ratFireballAim, tryHitRat } from './rat'
import { Phase, after, game, isFighting, now, playerPos } from './state'

export const playerEvents = { onDefeat: () => {} }

export const playerState = {
  shieldOn: false,
  shieldTime: 0,
  shieldCooldownUntil: 0,
  comboStep: 0, // 0 = next click starts the combo; 1..4 = last attack played
  nextAttackAt: 0, // earliest time the next click is accepted
  comboExpiresAt: 0, // after this the combo resets to the first attack
  flash: 0 // seconds of red hit flash left (HUD)
}

// ---------- the 4-hit left-click combo ----------
// The player wears the hero costume (hero.ts). Every strike plays a RANDOM swing clip of
// DCL_Player_FireBlade.glb (never the same twice in a row); the hero swings its fire blade.
export const HIT_CLIPS: { clip: string; seconds: number }[] = [
  { clip: 'Swing_1', seconds: 0.87 },
  { clip: 'Swing_2', seconds: 0.87 },
  { clip: 'Swing_3_Slam', seconds: 1.07 },
  { clip: 'Low_Swing', seconds: 0.93 }
]
export const DEATH_CLIP = 'Defeat' // the hero's knock-out when health runs out
let lastHitClip = ''

function playRandomSwing() {
  const options = HIT_CLIPS.filter((h) => h.clip !== lastHitClip)
  const pick = options[Math.floor(Math.random() * options.length)]
  lastHitClip = pick.clip
  heroAction(pick.clip, pick.seconds, 0.45) // the swing itself, then legs take over if running
  playSfx('swing')
}

type Attack = {
  name: string
  duration: number // seconds before the next click is accepted
  damage: number
  reach: number
  arc?: number // half angle in front of the player; undefined = all around
  lunge?: number // metres the player lunges forward
}
export const COMBO: Attack[] = [
  { name: 'SLASH', duration: 0.45, damage: 1, reach: C.ATTACK_REACH, arc: 80 },
  { name: 'THRUST', duration: 0.4, damage: 1, reach: C.ATTACK_REACH + 0.5, arc: 45 },
  { name: 'CLEAVE', duration: 0.6, damage: 2, reach: C.ATTACK_REACH, arc: 90 },
  { name: 'LEAP STRIKE', duration: 0.8, damage: 3, reach: C.ATTACK_REACH + 1, lunge: 2 }
]
const COMBO_RESET = 1.2 // seconds without clicking before the combo starts over

let pointerWasHeld = false
let lastEPress = -10
let eDownAt = -10
let shieldBubble: Entity | undefined
let shieldRooted = false // this module set the InputModifier (so it only removes its own)

// Controls (owner 2026-11-26, ready for mobile): click = attack, F = Fireball, E = tap parry / hold shield,
// 1 = Power Hit, Space = jump, Shift = sprint. Right-click can't be used: Decentraland reserves it for the
// camera and phones have none. Both E and F have their own on-screen button on mobile.
const FIREBALL_KEY = InputAction.IA_SECONDARY // F
const SHIELD_KEY = InputAction.IA_PRIMARY // E

export function setupPlayer() {
  setupFireball()
  // mobile: show E, F and 1 next to jump + attack; hide the unused 2 / 3 / 4 and the crosshair dot (no-op on desktop)
  TouchScreenControls.createOrReplace(engine.RootEntity, {
    hideJoystick: false,
    hideCrosshair: true, // owner: no centre dot (the attacks aim with the camera, not the dot)
    touchInputs: [InputAction.IA_ACTION_4, InputAction.IA_ACTION_5, InputAction.IA_ACTION_6].map((inputAction) => ({ inputAction, hide: true }))
  })
  // the hero costume (hero.ts) carries the fire blade, the shield is a VFX.
  // Faster movement; Shift is the client's sprint key, so runSpeed = the Shift sprint.
  AvatarLocomotionSettings.createOrReplace(engine.PlayerEntity, {
    jogSpeed: C.PLAYER_JOG_SPEED,
    runSpeed: C.PLAYER_SPRINT_SPEED
  })
}

export function resetPlayer() {
  game.hp = C.MAX_HP
  game.invuln = 0
  game.hitsTaken = 0
  game.parries = 0
  game.combos = 0
  game.meter = 0
  setShield(false)
  playerState.shieldCooldownUntil = 0
  playerState.comboStep = 0
  playerState.nextAttackAt = 0
  playerState.comboExpiresAt = 0
  playerState.flash = 0
  endFireball()
  fireballReadyAt = 0
}

function setShield(on: boolean) {
  if (on && !playerState.shieldOn) playSfx('shieldUp')
  // Shield_Hold has no leg movement, so walking with the shield up slid the hero across the ice:
  // the player stands their ground while the shield is up (camera still turns), and moves again when it drops
  if (on && !playerState.shieldOn) {
    InputModifier.createOrReplace(engine.PlayerEntity, {
      mode: InputModifier.Mode.Standard({ disableWalk: true, disableJog: true, disableRun: true, disableJump: true })
    })
    shieldRooted = true
  } else if (!on && shieldRooted) {
    InputModifier.deleteFrom(engine.PlayerEntity)
    shieldRooted = false
  }
  playerState.shieldOn = on
  if (!on) playerState.shieldTime = 0
  setHeroShield(on)
  // DCL_Player_FireBlade.glb shows its own fire shield in Shield_Hold / Parry, so vfx_shield_bubble is
  // no longer shown (it doubled up). To bring it back, show it here while `on`.
  if (!on && shieldBubble) {
    hideVfx(shieldBubble)
    shieldBubble = undefined
  }
}

function cameraForward(): Vector3 {
  // the game's follow camera (followcam.ts) when it is on, so swings aim where you look
  const follow = followCamForward()
  if (follow) return follow
  const cam = Transform.getOrNull(engine.CameraEntity)
  const f = cam ? Vector3.rotate(Vector3.Forward(), cam.rotation) : Vector3.Forward()
  return Vector3.normalize(Vector3.create(f.x, 0, f.z))
}

function above(offset = 2.2): Vector3 {
  return Vector3.add(playerPos(), Vector3.create(0, offset, 0))
}

export type HitResult = 'hit' | 'blocked' | 'parried' | 'ignored'

// Every source of damage goes through here: parry first, then shield, then hearts.
export function hitPlayer(opts: { parryable: boolean; damage?: number; stun?: number; parryWindow?: number; onParry?: () => void }): HitResult {
  if (!isFighting()) return 'ignored'
  if (opts.parryable && now() - lastEPress <= (opts.parryWindow ?? C.PARRY_WINDOW)) {
    game.parries++
    game.meter = Math.min(1, game.meter + C.METER_PER_PARRY)
    ringBlast(playerPos(), 8, 'parry')
    heroAction('Parry', 0.53, 0.3)
    playSfx('parry')
    popText(above(), 'PARRY!', ORANGE)
    if (game.phase !== Phase.RatChase) stunBoss(opts.stun ?? C.PARRY_STUN)
    if (game.tutorialStep === 1) game.tutorialStep = 2
    if (opts.onParry) opts.onParry()
    return 'parried'
  }
  if (playerState.shieldOn) {
    popText(above(), 'BLOCKED', ORANGE)
    heroAction('Shield_Impact', 0.6, 0.25)
    playSfx('parry', 0.5, 0.75)
    return 'blocked'
  }
  if (game.invuln > 0) return 'ignored'
  const damage = opts.damage ?? C.HIT_DAMAGE
  game.hp = Math.max(0, game.hp - damage)
  game.hitsTaken++
  game.invuln = C.INVULN_TIME
  playerState.flash = 0.25
  popText(above(), `-${damage}%`, Color4.create(1, 0.3, 0.3, 1))
  playSfx('hurt')
  if (game.hp <= 0) {
    heroHold(DEATH_CLIP) // the hero is knocked out and stays down
    playerEvents.onDefeat()
  } else if (damage >= C.HIT_DAMAGE) heroAction('Hit_Knockback', 1.2, 0.6)
  else heroAction('Hit_Light', 0.47, 0.25)
  return 'hit'
}

// Cracking Ice: no teleport on the open platform, the heart loss is the penalty.
export function respawnAtEdge() {}

export function movePlayerToStart() {
  void movePlayerTo({
    newRelativePosition: C.PLAYER_START,
    cameraTarget: Vector3.create(C.ARENA_CENTER.x, C.FLOOR_Y + 3, C.ARENA_CENTER.z)
  })
}

// Start menu: park the player under the menu camera, out of its shot (only works once the player is
// inside the scene, so game.ts calls it a few times during the black load screen).
export function movePlayerToMenuSpot() {
  movePlayerTo({
    newRelativePosition: C.MENU_PLAYER_POS,
    cameraTarget: Vector3.create(C.ARENA_CENTER.x, C.FLOOR_Y + 3, C.ARENA_CENTER.z)
  }).catch(() => {})
}

// ---------- abilities ----------
function attack() {
  const t = now()
  if (t < playerState.nextAttackAt) return
  if (t > playerState.comboExpiresAt || playerState.comboStep >= COMBO.length) playerState.comboStep = 0
  const a = COMBO[playerState.comboStep]
  playerState.comboStep++
  playerState.nextAttackAt = t + a.duration
  playerState.comboExpiresAt = t + a.duration + COMBO_RESET
  playRandomSwing()

  const f = cameraForward()
  if (a.lunge) {
    const p = playerPos()
    void movePlayerTo({ newRelativePosition: Vector3.add(Vector3.create(p.x, p.y, p.z), Vector3.scale(f, a.lunge)) })
    ringBlast(Vector3.add(p, Vector3.scale(f, a.lunge)), 4, 'flame')
  }
  shatter(Vector3.add(playerPos(), Vector3.add(Vector3.scale(f, 1.5), Vector3.create(0, 1.3, 0))), WHITE, a.lunge ? 6 : 3)

  if (game.phase === Phase.RatChase) {
    if (tryHitRat(C.RAT_REACH + (a.lunge ?? 0))) popText(above(2.6), a.name, ORANGE)
    return
  }
  const targets = crystalsInReach(a.reach, f, a.arc)
  // the first three strikes hit one crystal; the leap strike hits every crystal in reach
  const hit = a.lunge ? targets : targets.slice(0, 1)
  for (const c of hit) damageCrystal(c, a.damage, false)
  if (hit.length > 0) {
    popText(above(2.6), a.name, playerState.comboStep === COMBO.length ? ORANGE : WHITE)
    if (playerState.comboStep === COMBO.length) game.combos++
    if (game.tutorialStep === 0) game.tutorialStep = 1
  } else if (bossDistance() > 8) popText(above(1.9), 'Get closer!', WHITE)
}

function powerHit() {
  if (game.meter < 1) {
    popText(above(), `Power ${Math.floor(game.meter * 100)}%`, ORANGE)
    return
  }
  game.meter = 0
  heroAction('Flame_Burst', 1.53, 0.8)
  playSfx('explosion')
  ringBlast(playerPos(), 10, 'flame')
  popText(above(2.6), 'POWER HIT!', ORANGE)
  if (game.phase === Phase.RatChase) {
    tryHitRat(C.POWER_REACH)
    return
  }
  for (const c of crystalsInReach(C.POWER_REACH)) damageCrystal(c, C.POWER_DAMAGE, false)
  if (bossDistance() < C.POWER_REACH + 2) stunBoss(C.POWER_STUN)
  if (game.tutorialStep === 2) game.tutorialStep = 3
}

// ---------- F: fireball special ----------
// The hero turns to the Yeti (or Squeak during the rat chase) and plays "Special animation"; when the staff points forward
// (FIREBALL_RELEASE) Fireball_VFX.glb flies from it, homing in on his chest, with
// vfx_fire_arrow_trail behind it. On impact: Fireball_Impact + the Yeti / Squeak loses 5% of his health bar.
type FireStage = 'off' | 'charge' | 'fly' | 'impact'
const HIDDEN = Vector3.create(0, -60, 0)
let fireball: Entity
let fireStage: FireStage = 'off'
let firePos = Vector3.Zero()
let fireYaw = 0
let fireStageAt = 0
let fireTrail: Entity | undefined
let fireballReadyAt = 0

function setupFireball() {
  fireball = engine.addEntity()
  Transform.create(fireball, { position: HIDDEN })
  VisibilityComponent.create(fireball, { visible: false })
  GltfContainer.create(fireball, { src: C.FIREBALL_SRC, visibleMeshesCollisionMask: 0, invisibleMeshesCollisionMask: 0 })
  Animator.create(fireball, {
    states: [
      { clip: 'Fireball_Charge', playing: false, loop: false, shouldReset: true },
      { clip: 'Fireball_Loop', playing: false, loop: true, shouldReset: true },
      { clip: 'Fireball_Impact', playing: false, loop: false, shouldReset: true }
    ]
  })
}

// what the fireball flies at: Squeak during the rat chase, otherwise the Yeti
function fireTarget(): Vector3 | undefined {
  return game.phase === Phase.RatChase ? ratFireballAim() : fireballAim()
}

function yawTo(from: Vector3, to: Vector3): number {
  return (Math.atan2(to.x - from.x, to.z - from.z) * 180) / Math.PI
}

// in front of the hero at the staff tip (model ~2 m tall, staff points ~1.6 m ahead at chest height)
function staffTip(): Vector3 {
  const f = Vector3.rotate(Vector3.Forward(), Quaternion.fromEulerDegrees(0, fireYaw, 0))
  return Vector3.add(playerPos(), Vector3.add(Vector3.scale(f, 1.6), Vector3.create(0, 1.0, 0)))
}

function placeFireball(scale: number, dir?: Vector3) {
  let rot = Quaternion.fromEulerDegrees(0, fireYaw, 0)
  if (dir) {
    const flat = Math.hypot(dir.x, dir.z)
    rot = Quaternion.fromEulerDegrees((-Math.atan2(dir.y, flat) * 180) / Math.PI, (Math.atan2(dir.x, dir.z) * 180) / Math.PI, 0)
  }
  Transform.createOrReplace(fireball, { position: firePos, rotation: rot, scale: Vector3.create(scale, scale, scale) })
}

function castFireball() {
  if (fireStage !== 'off') return
  const target = fireTarget()
  if (!target) {
    popText(above(), 'Nothing to hit!', WHITE)
    return
  }
  if (now() < fireballReadyAt) {
    popText(above(), `Fireball ${Math.ceil(fireballReadyAt - now())}s`, ORANGE)
    return
  }
  fireballReadyAt = now() + C.FIREBALL_COOLDOWN
  fireYaw = yawTo(playerPos(), target)
  setHeroAim(fireYaw)
  heroAction('Special animation', 1.47, C.FIREBALL_RELEASE + 0.2) // staff points, ball flies, then run
  playerState.nextAttackAt = now() + C.FIREBALL_RELEASE + 0.1 // a click cannot cut the cast short
  fireStage = 'charge'
  fireStageAt = now()
  firePos = staffTip()
  placeFireball(0.2)
  VisibilityComponent.createOrReplace(fireball, { visible: true })
  Animator.playSingleAnimation(fireball, 'Fireball_Charge', true)
  playSfx('fireballCast')
  popText(above(2.6), 'FIREBALL!', ORANGE)
}

function endFireball() {
  if (!fireball) return
  fireStage = 'off'
  if (fireTrail) hideVfx(fireTrail)
  fireTrail = undefined
  VisibilityComponent.createOrReplace(fireball, { visible: false })
  Transform.createOrReplace(fireball, { position: HIDDEN })
  setHeroAim(undefined)
}

function impactFireball(hurt: boolean) {
  fireStage = 'impact'
  fireStageAt = now()
  if (fireTrail) hideVfx(fireTrail)
  fireTrail = undefined
  placeFireball(C.FIREBALL_SCALE * 1.6)
  Animator.playSingleAnimation(fireball, 'Fireball_Impact', true)
  playSfx('explosion', 0.7, 1.2)
  if (hurt && game.phase === Phase.RatChase) damageRatPercent(C.FIREBALL_DAMAGE_PCT, firePos)
  else if (hurt) damageBossPercent(C.FIREBALL_DAMAGE_PCT, firePos)
  shatter(firePos, ORANGE, 6)
}

function updateFireball(dt: number) {
  if (fireStage === 'off') return
  const t = now() - fireStageAt
  if (fireStage === 'charge') {
    // keep facing the Yeti while the hero winds up; the ball grows at the staff tip
    const target = fireTarget()
    if (target) fireYaw = yawTo(playerPos(), target)
    setHeroAim(fireYaw)
    firePos = staffTip()
    placeFireball(C.FIREBALL_SCALE * Math.min(1, 0.2 + t / C.FIREBALL_RELEASE))
    if (t >= C.FIREBALL_RELEASE) {
      fireStage = 'fly'
      fireStageAt = now()
      Animator.playSingleAnimation(fireball, 'Fireball_Loop', true)
      playSfx('fireballFly')
      fireTrail = playVfx('fire_arrow_trail', Vector3.Zero(), { parent: fireball, scale: 0.6 })
      // the hero keeps pointing at the Yeti until "Special animation" ends, then turns back
      after(1.47 - C.FIREBALL_RELEASE, () => fireStage !== 'charge' && setHeroAim(undefined))
    }
    return
  }
  if (fireStage === 'fly') {
    const target = fireTarget()
    if (!target || t > 3) {
      impactFireball(false) // the target vanished (portal, Squeak escaped) or it flew too long: it fizzles
      return
    }
    const d = Vector3.subtract(target, firePos)
    const dist = Vector3.length(d)
    const step = C.FIREBALL_SPEED * dt
    if (dist <= step + 0.8) {
      firePos = target
      impactFireball(true)
      return
    }
    firePos = Vector3.add(firePos, Vector3.scale(d, step / dist))
    placeFireball(C.FIREBALL_SCALE, d)
    return
  }
  if (fireStage === 'impact' && t >= 0.5) endFireball()
}

let wasFighting = false
let fireIgnoreUntil = 0

engine.addSystem((dt: number) => {
  if (game.invuln > 0) game.invuln -= dt
  if (playerState.flash > 0) playerState.flash -= dt
  if (playerState.comboStep > 0 && now() > playerState.comboExpiresAt) playerState.comboStep = 0

  const fighting = isFighting()
  // the key that skips the intro must not also cast a fireball
  if (fighting && !wasFighting) fireIgnoreUntil = now() + 0.3
  wasFighting = fighting
  if (!fighting && (fireStage === 'charge' || fireStage === 'fly')) endFireball()
  updateFireball(dt)

  // E: tap = parry, hold = shield (3 s max, 2 s cooldown)
  if (inputSystem.isTriggered(SHIELD_KEY, PointerEventType.PET_DOWN)) {
    lastEPress = now()
    eDownAt = now()
  }
  const holding = inputSystem.isPressed(SHIELD_KEY)
  if (fighting && holding && now() - eDownAt >= C.SHIELD_HOLD_DELAY && now() >= playerState.shieldCooldownUntil) {
    if (!playerState.shieldOn) setShield(true)
    playerState.shieldTime += dt
    if (playerState.shieldTime >= C.SHIELD_MAX) {
      setShield(false)
      playerState.shieldCooldownUntil = now() + C.SHIELD_COOLDOWN
      popText(above(), 'SHIELD BROKE', CYAN)
    }
  } else if (playerState.shieldOn && (!holding || !fighting)) {
    setShield(false)
    playerState.shieldCooldownUntil = now() + 0.3
  }

  if (!fighting) return
  // left click: combo. Also caught from the held state (press edge) in case the click event is
  // dropped while the avatar is in the air; nextAttackAt stops a double swing from the same click.
  const pointerHeld = inputSystem.isPressed(InputAction.IA_POINTER)
  const clicked = inputSystem.isTriggered(InputAction.IA_POINTER, PointerEventType.PET_DOWN) || (pointerHeld && !pointerWasHeld)
  pointerWasHeld = pointerHeld
  if (clicked) attack()
  if (inputSystem.isTriggered(InputAction.IA_ACTION_3, PointerEventType.PET_DOWN)) powerHit() // 1: power hit
  if (inputSystem.isTriggered(FIREBALL_KEY, PointerEventType.PET_DOWN) && now() >= fireIgnoreUntil) castFireball() // F: fireball
})
