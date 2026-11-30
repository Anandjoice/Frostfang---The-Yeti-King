import {
  engine,
  Entity,
  Transform,
  GltfContainer,
  Animator,
  AvatarModifierArea,
  AvatarModifierType,
  CameraModeArea,
  CameraType,
  VisibilityComponent
} from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import { HERO_SCALE, HERO_SRC, PLAYER_JOG_SPEED, PLAYER_SPRINT_SPEED } from './config'
import { now, playerAirborne, playerPos } from './state'

// The player wears the FROSTFANG hero costume (DCL Player FireBlade, DCL_Player_FireBlade.glb):
// - a scene-wide AvatarModifierArea hides the normal Decentraland avatar,
// - the hero model is parented to engine.PlayerEntity (follows the player's feet + facing),
// - its own clips play from what the player is doing (idle, run, jump, shield) plus one-shot
//   actions the game triggers (swings, parry, hits, Defeat, Victory).
// A scene-wide CameraModeArea keeps third person, so you never look out from inside the hero.
// Each visitor sees their own hero; other players' avatars are hidden in this scene.

// Clips of DCL_Player_FireBlade.glb that the game plays (owner: Frozen_Shiver and Victory_Wave are not used).
const CLIPS = [
  'Idle_Combat', 'Run', 'Chase_Run', 'Jump', 'Swing_1', 'Swing_2', 'Swing_3_Slam', 'Low_Swing', 'Parry',
  'Shield_Hold', 'Shield_Impact', 'Hit_Light', 'Hit_Knockback', 'Defeat', 'Victory', 'Surprised',
  'Flame_Burst', 'Special animation'
]
const LOOPING = ['Idle_Combat', 'Run', 'Chase_Run', 'Shield_Hold', 'Victory']

let hero: Entity
let current = ''
let actionUntil = 0
let softUntil = 0 // after this, moving cuts the current action short (back to Run)
let lastPos = Vector3.Zero()
let lastMoveAt = 0 // when the player's position last changed
let speed = 0 // smoothed ground speed, m/s
let shieldHeld = false
let aimYaw: number | undefined // world yaw (degrees) the hero turns to while casting the fireball

// Scene-wide box (parcels 0,0 to 9,9), kept just inside the scene edges; 60 m tall (jumps, launches).
const AREA_CENTER = Vector3.create(80, 30, 80)
const AREA_SIZE = Vector3.create(159, 60, 159)
const REFRESH_EVERY = 3 // s: safety net, re-applies the hide in case the client ever misses it
let hideArea: Entity | undefined
let nudge = false

// Hides the normal Decentraland avatar (and nametag) everywhere in the scene, so only the hero shows.
// ONE area, created once and never deleted (owner 2026-11-30: "sometimes the Decentraland avatar shows").
// It used to be deleted and re-created to re-apply the hide, but deleting an area SHOWS every avatar inside it
// again (player-avatar skill, modifier-areas GOTCHA): the avatar flashed, and stayed visible if the client
// missed the new area. Now a re-apply changes a field in place (the area grows / shrinks by 1 cm), which makes
// the client re-apply AMT_HIDE_AVATARS to everyone inside without ever un-hiding them.
export function refreshAvatarHiding() {
  if (hideArea === undefined) {
    hideArea = engine.addEntity()
    Transform.create(hideArea, { position: AREA_CENTER, scale: AREA_SIZE })
    AvatarModifierArea.create(hideArea, { area: AREA_SIZE, modifiers: [AvatarModifierType.AMT_HIDE_AVATARS], excludeIds: [] })
    return
  }
  nudge = !nudge
  const size = nudge ? Vector3.add(AREA_SIZE, Vector3.create(0.01, 0.01, 0.01)) : AREA_SIZE
  AvatarModifierArea.getMutable(hideArea).area = size
  Transform.getMutable(hideArea).scale = size // keep the editor gizmo / scale in step with `area`
}

export function setupHero() {
  refreshAvatarHiding()
  // re-apply after the player has loaded in, then every REFRESH_EVERY seconds (in place: no flash)
  let t = 0
  engine.addSystem((dt: number) => {
    t += dt
    if (t >= REFRESH_EVERY || (t > 1 && t - dt <= 1)) {
      if (t >= REFRESH_EVERY) t = 0
      refreshAvatarHiding()
    }
  })

  const cameraArea = engine.addEntity()
  Transform.create(cameraArea, { position: AREA_CENTER, scale: AREA_SIZE })
  CameraModeArea.create(cameraArea, { area: AREA_SIZE, mode: CameraType.CT_THIRD_PERSON })

  hero = engine.addEntity()
  Transform.create(hero, { parent: engine.PlayerEntity, scale: Vector3.create(HERO_SCALE, HERO_SCALE, HERO_SCALE) })
  GltfContainer.create(hero, { src: HERO_SRC, visibleMeshesCollisionMask: 0, invisibleMeshesCollisionMask: 0 })
  Animator.create(hero, {
    states: CLIPS.map((clip) => ({ clip, playing: clip === 'Idle_Combat', loop: LOOPING.includes(clip), shouldReset: true }))
  })
  current = 'Idle_Combat'
  lastPos = Vector3.clone(playerPos())
}

function play(clip: string) {
  if (current === clip) return
  current = clip
  Animator.playSingleAnimation(hero, clip, true)
}

// One-shot action (swing, parry, hit...). `seconds` = how long it overrides locomotion.
// One-shot action (swing, parry, hit...). `seconds` = how long it overrides locomotion.
// `keepSeconds` (optional): after that, if the player is moving, the action ends early and the hero
// runs again - so attacking / getting hit on the move doesn't slide a standing pose across the ice.
export function heroAction(clip: string, seconds: number, keepSeconds?: number) {
  actionUntil = now() + seconds
  softUntil = keepSeconds !== undefined ? now() + keepSeconds : actionUntil
  current = ''
  play(clip)
}

// Hold a clip until heroReset() (Defeat, Victory).
export function heroHold(clip: string) {
  heroAction(clip, 1e6)
}

// Game over hides the hero (the player "isn't there" any more); RETRY shows it again.
export function setHeroVisible(visible: boolean) {
  if (hero) VisibilityComponent.createOrReplace(hero, { visible })
}

export function heroReset() {
  setHeroVisible(true)
  setHeroAim(undefined)
  actionUntil = 0
  current = ''
  play('Idle_Combat')
}

export function heroEntity(): Entity {
  return hero
}

export function setHeroShield(on: boolean) {
  shieldHeld = on
}

// Turn the hero (not the player) to a world yaw, e.g. toward the Yeti while casting; undefined = normal.
export function setHeroAim(yawDeg: number | undefined) {
  aimYaw = yawDeg
  if (hero && yawDeg === undefined) Transform.getMutable(hero).rotation = Quaternion.Identity()
}

engine.addSystem((dt: number) => {
  if (!hero) return
  // Ground speed. The player's position doesn't update every frame, so a per-frame reading drops to 0 now
  // and then and the hero flickered to Idle while moving (sliding). Measure across position updates and
  // only call it stopped after 0.2 s without any movement.
  const p = playerPos()
  const moved = Math.hypot(p.x - lastPos.x, p.z - lastPos.z)
  const t = now()
  if (moved > 0.001) {
    // metres since the last update / seconds since it. (It used to divide by at most 0.2 s, which over-read the
    // speed whenever updates came slower - phones - so a normal run read as a sprint and the clip flickered.)
    const span = Math.max(dt, t - lastMoveAt)
    const raw = span <= 0.6 && moved < 8 ? moved / span : speed // long gap or a teleport: keep the old reading
    speed += (raw - speed) * Math.min(1, dt * 12)
    lastMoveAt = t
    lastPos = Vector3.clone(p)
  } else if (t - lastMoveAt > 0.3) speed = 0
  if (aimYaw !== undefined) {
    // the hero is a child of the player: local rotation = inverse(player rotation) * aim rotation
    const pr = Transform.getOrNull(engine.PlayerEntity)?.rotation ?? Quaternion.Identity()
    const inv = Quaternion.create(-pr.x, -pr.y, -pr.z, pr.w)
    Transform.getMutable(hero).rotation = Quaternion.multiply(inv, Quaternion.fromEulerDegrees(0, aimYaw, 0))
  }
  if (now() < actionUntil) {
    // moving after the action's key part: back to running instead of sliding in the action pose
    const moving = speed > 1.5 && !shieldHeld
    if (!(actionUntil < 1e6 && moving && now() >= softUntil)) return
    actionUntil = 0
  }
  if (actionUntil > 0 && actionUntil < 1e6) actionUntil = 0
  if (shieldHeld) return play('Shield_Hold')
  if (playerAirborne(0.45)) return play('Jump')
  // Idle / Run / Chase_Run with hysteresis (owner: walk / run flickered on phones, where the analog joystick gives
  // speeds that sit right on a threshold): a clip is entered above one speed and only left below a lower one,
  // and a new clip must be wanted for LOCO_HOLD seconds before it plays.
  const sprintMid = (PLAYER_JOG_SPEED + PLAYER_SPRINT_SPEED) / 2
  const inSprint = current === 'Chase_Run'
  const inRun = current === 'Run' || inSprint
  const want =
    speed > (inSprint ? sprintMid - 1.5 : sprintMid + 1) ? 'Chase_Run' : speed > (inRun ? 0.35 : 1.0) ? 'Run' : 'Idle_Combat'
  if (want === current || !LOCO.includes(current)) {
    locoWant = want
    locoSince = t
    if (want !== current) play(want) // coming out of a jump / shield / action: switch straight away
    return
  }
  if (want !== locoWant) {
    locoWant = want
    locoSince = t
  }
  if (t - locoSince >= LOCO_HOLD) play(want)
})

const LOCO = ['Idle_Combat', 'Run', 'Chase_Run']
const LOCO_HOLD = 0.15 // s a new locomotion clip must be wanted before it plays
let locoWant = 'Idle_Combat'
let locoSince = 0
