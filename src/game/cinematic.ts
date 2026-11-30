import { engine, Entity, Transform, VirtualCamera, MainCamera, Tween, EasingFunction } from '@dcl/sdk/ecs'
import { Vector3 } from '@dcl/sdk/math'
import * as C from './config'
import { bossPosition, cinematicGroundPunch, playAnim, riseFromGround } from './boss'
import { playVfx } from './vfx'
import { playSfx, playVoice } from './audio'
import { heroAction, setHeroAim } from './hero'
import { showBanner, showTip } from './hud'
import { WHITE, ringBlast, shatter } from './fx'
import { after, playerPos } from './state'

// TEST (owner 2026-11-30): 30 s cinematic intro instead of the text story (config CINEMATIC_INTRO).
// Eight in-game camera shots (VirtualCameras) with the existing clips, VFX and sounds, timed to the owner's
// voice lines (assets/Audio/voice, played with playVoice so the music dips; subtitles in the tip line):
//  0-4     wide drift over the frozen arena          "NEW YEAR'S EVE - 11:55 PM"   Ember 1 (4.1 s)
//  4-8     hero close-up, the ice cracks, Surprised  Ember 2 "Wait... what's that?!" (1.7 s)
//  8-12    low shot up at the centre: the Yeti rises out of the ice and roars
//  12-19   close-up from below: taunt                Frostfang 1 "No more years... FOREVER." (7.1 s)
//  19-22.5 side shot: fists charge, he punches the ice  Ember 3 (2.7 s)
//  22.5-27 over the hero's shoulder: Flame_Burst     Hero 1 "Not on my watch..." (3.4 s)
//  27-29.5 wide two-shot                             FROSTFANG: THE YETI KING / BEAT HIM BEFORE MIDNIGHT!
//  29.5-31.5 camera swings back behind the hero      -> 3-2-1
// All shot positions are relative to the player's start spot and the Yeti (arena centre), so moving
// PLAYER_START / ARENA_CENTER keeps them framed. The hero is turned to face the Yeti for the whole cinematic.

export const CINEMATIC_TIME = 31.5 // 30 s planned; the recorded lines are a little longer

type Shot = {
  at: number // seconds into the cinematic
  from: Vector3 // camera position
  to?: Vector3 // optional: camera drifts here over the shot
  look: Vector3 // point the camera looks at
  blend: number // seconds to blend in from the previous shot (0 = hard cut)
  length: number // seconds (for the drift)
}

let cams: Entity[] = []
let looks: Entity[] = []
let next = 0 // which of the two camera entities the next shot uses
let running = false

function ensureEntities() {
  if (cams.length > 0) return
  for (let i = 0; i < 2; i++) {
    const cam = engine.addEntity()
    Transform.create(cam, { position: Vector3.create(C.ARENA_CENTER.x, 10, C.ARENA_CENTER.z) })
    cams.push(cam)
    const look = engine.addEntity()
    Transform.create(look, { position: C.ARENA_CENTER })
    looks.push(look)
  }
}

// ---------- screen shake (owner: the ground shakes before the Yeti comes out of the ice) ----------
// The camera itself is gliding on a Tween, so the shake jiggles the point it LOOKS AT instead: a small random
// offset every frame that fades out over the shake. `amount` = metres the aim point jumps at the start.
let activeLook: Entity | undefined
let lookBase = Vector3.Zero()
let shakeLeft = 0
let shakeTotal = 0
let shakeAmount = 0
function shake(seconds: number, amount: number) {
  shakeLeft = shakeTotal = seconds
  shakeAmount = amount
}
engine.addSystem((dt: number) => {
  if (shakeLeft <= 0 || !activeLook) return
  shakeLeft -= dt
  const t = Transform.getMutable(activeLook)
  if (shakeLeft <= 0 || !running) {
    shakeLeft = 0
    t.position = lookBase // settle exactly where the shot aims
    return
  }
  const k = shakeAmount * (0.35 + 0.65 * (shakeLeft / shakeTotal)) // strong, then fading
  const r = () => (Math.random() * 2 - 1) * k
  t.position = Vector3.add(lookBase, Vector3.create(r(), r() * 0.7, r()))
})

// Two camera entities, used in turn: switching to the other one is what makes the client blend / cut
// (re-assigning the active camera does nothing).
function cut(shot: Shot) {
  const i = next
  next = 1 - next
  const cam = cams[i]
  const look = looks[i]
  Tween.deleteFrom(cam)
  Transform.createOrReplace(look, { position: shot.look })
  activeLook = look
  lookBase = Vector3.clone(shot.look)
  Transform.createOrReplace(cam, { position: shot.from })
  VirtualCamera.createOrReplace(cam, {
    lookAtEntity: look,
    fov: 55,
    defaultTransition: { transitionMode: VirtualCamera.Transition.Time(shot.blend) }
  })
  if (shot.to) {
    Tween.createOrReplace(cam, {
      mode: Tween.Mode.Move({ start: shot.from, end: shot.to }),
      duration: (shot.length + shot.blend) * 1000,
      easingFunction: EasingFunction.EF_EASESINE // ease in + out
    })
  }
  MainCamera.createOrReplace(engine.CameraEntity, { virtualCameraEntity: cam })
}

// Hands the camera back to the player (the follow camera / Decentraland's camera takes over).
export function stopCinematic() {
  if (!running) return
  running = false
  for (const cam of cams) Tween.deleteFrom(cam)
  const main = MainCamera.getMutableOrNull(engine.CameraEntity)
  if (main && main.virtualCameraEntity !== undefined && cams.some((c) => c === (main.virtualCameraEntity as Entity))) {
    main.virtualCameraEntity = undefined
  }
  setHeroAim(undefined)
}

// `stillOn` = false once the intro was skipped / the game moved on; `onDone` starts the 3-2-1.
export function playCinematic(stillOn: () => boolean, onDone: () => void) {
  ensureEntities()
  running = true
  const p0 = Vector3.create(C.PLAYER_START.x, C.FLOOR_Y, C.PLAYER_START.z) // where the hero is sent
  const b = Vector3.create(C.ARENA_CENTER.x, C.FLOOR_Y, C.ARENA_CENTER.z) // where the Yeti rises
  // "forward" = from the hero toward the Yeti, "right" = the hero's right
  const fwd = Vector3.normalize(Vector3.create(b.x - p0.x, 0, b.z - p0.z))
  const right = Vector3.create(fwd.z, 0, -fwd.x)
  const yetiTall = C.BOSS_SCALE * 0.85 // ~6 m
  const HERO_MID = 1.1 // middle of the hero's body (model ~2 m tall)
  // point helpers: base + f metres forward + r metres right + h metres up
  const at = (base: Vector3, f: number, r: number, h: number) =>
    Vector3.add(base, Vector3.add(Vector3.add(Vector3.scale(fwd, f), Vector3.scale(right, r)), Vector3.create(0, h, 0)))
  // the hero's feet AT THE MOMENT OF THE CUT (owner: subject exactly in the middle of the screen, so shots
  // aim at where he really stands, not where he was sent)
  // The player is teleported to PLAYER_START in the same frame the cinematic starts, and the teleport lands a
  // moment later: until he is within 3 m of the start spot, aim at the start spot (shot 1 used to aim at the
  // menu waiting spot at the arena edge and showed only rocks - owner screenshot).
  const hero = () => {
    const q = playerPos()
    if (Math.hypot(q.x - p0.x, q.z - p0.z) > 3) return Vector3.clone(p0)
    return Vector3.create(q.x, C.FLOOR_Y, q.z)
  }

  // Every shot aims straight at the middle of its subject (owner: hero / Yeti centred on screen, cinematic).
  // The camera stands on the subject's own forward / side line, so nothing is framed off to one side.
  const shots: { at: number; make: () => Shot }[] = [
    // 1. slow drift in from the hero's FRONT (owner ref 1), high, down to him, centred on him
    { at: 0, make: () => { const p = hero()
      // straight side-on to the line between them, so both stand symmetric around the screen centre
      return { at: 0, from: at(p, 16, 0, 8), to: at(p, 8, 0, 3.2), look: at(p, 0, 0, HERO_MID), blend: 0, length: 4 } } },
    // 2. hero close-up straight from the front, chest height, slowly pushing in
    { at: 4, make: () => { const p = hero()
      return { at: 4, from: at(p, 3.4, 0, HERO_MID + 0.3), to: at(p, 2.7, 0, HERO_MID + 0.3), look: at(p, 0, 0, HERO_MID + 0.3), blend: 0, length: 4 } } },
    // 3. the Yeti rises: low camera on his front line, looking up at his middle
    { at: 8, make: () => ({ at: 8, from: at(b, -9.5, 0, 0.9), to: at(b, -8.5, 0, 1.1), look: at(b, 0, 0, yetiTall * 0.55), blend: 0, length: 4 }) },
    // 4. his long line (owner ref 2): straight in front, far enough back for his WHOLE body, camera up near his
    //    face so the face reads clearly; slow push-in
    { at: 12, make: () => ({ at: 12, from: at(b, -9.5, 0, yetiTall * 0.6), to: at(b, -8.2, 0, yetiTall * 0.58), look: at(b, 0, 0, yetiTall * 0.5), blend: 0.7, length: 7 }) },
    // 5. the ground punch as a two-shot (owner ref 3): side-on from the hero's right, aimed at the midpoint,
    //    so the hero is on the LEFT half and the Yeti on the RIGHT half
    { at: 19, make: () => { const mid = Vector3.lerp(hero(), b, 0.5)
      return { at: 19, from: at(mid, 0, 13, 3), look: at(mid, 0, 0, 3), blend: 0, length: 3.5 } } },
    // 6. the hero answers with fire: straight from the front, slowly pushing in
    { at: 22.5, make: () => { const p = hero()
      return { at: 22.5, from: at(p, 4.6, 0, HERO_MID + 0.2), to: at(p, 3.8, 0, HERO_MID + 0.2), look: at(p, 0, 0, HERO_MID), blend: 0, length: 4.5 } } },
    // 7. wide two-shot from the side, centred between them
    { at: 27, make: () => { const mid = Vector3.lerp(hero(), b, 0.5)
      // same side as shot 5: hero left, Yeti right
      return { at: 27, from: at(mid, 0, 18, 4), to: at(mid, 0, 16, 3.6), look: at(mid, 0, 0, 3), blend: 1, length: 2.5 } } },
    // 8. swing round behind the hero, centred on him, like the game camera
    { at: 29.5, make: () => { const p = hero()
      return { at: 29.5, from: at(p, -6.5, 0, 3), look: at(p, 0, 0, HERO_MID + 0.5), blend: 1.5, length: 2 } } }
  ]
  const beat = (t: number, fn: () => void) => after(t, () => running && stillOn() && fn())
  for (const s of shots) beat(s.at, () => cut(s.make()))

  // the hero faces the Yeti the whole time
  setHeroAim((Math.atan2(fwd.x, fwd.z) * 180) / Math.PI)

  // ---- 0-4: establishing, Ember sets the scene ----
  beat(0.3, () => showBanner("NEW YEAR'S EVE - 11:55 PM", 3.5))
  beat(0.4, () => {
    playVoice('voEmber1', 4.1)
    showTip('Ember: Five minutes to midnight... the New Year is almost here! (Space: skip)', 4.2)
  })
  // ---- 4-8: the hero, then the ice cracks ----
  beat(5.0, () => {
    const front = at(hero(), 1.6, 0, 0) // between the hero and the camera: in the shot
    playSfx('iceCrack')
    playVfx('ground_crack', front, { scale: 5, yaw: Math.random() * 360, duration: 3 })
    playVfx('snow_burst', front, { scale: 3, duration: 1 })
    heroAction('Surprised', 1.33)
  })
  beat(5.6, () => {
    playVoice('voEmber2', 1.7)
    showTip("Ember: Wait... what's that?!", 2)
  })
  // ---- 8-12: the ground shakes, then he rises and roars ----
  // (owner: shake the screen a bit first, then he comes out - so it feels natural)
  beat(8.2, () => {
    shake(1.0, 0.35) // rumble before he appears
    playSfx('yetiSlam', 0.7, 0.6) // deep thud under the shake
    playSfx('iceCrack', 1, 0.8)
    playVfx('ground_crack', b, { scale: 20, yaw: Math.random() * 360, duration: 3 })
  })
  beat(8.9, () => {
    playVfx('snow_burst', b, { scale: 9, duration: 1.2 })
    shake(0.7, 0.25) // the ice bursts as he comes up
    riseFromGround(3.05)
  })
  beat(8.9 + C.ROAR_AT_RISE, () => {
    shake(0.5, 0.2) // a last jolt on the roar
    playSfx('yetiRoar')
    const chest = Vector3.add(bossPosition(), Vector3.create(0, C.BOSS_SCALE * 0.5, 0))
    playVfx('roar_wave', chest, { scale: 15, grow: { from: 1, ms: 800 }, duration: 0.85 })
  })
  // ---- 12-19: taunt + his line (7.1 s) ----
  beat(12.0, () => playAnim('taunt', 1.55, 'idle_angry'))
  beat(12.3, () => {
    playVoice('voYeti1', 7.1)
    showTip('Frostfang: No more years. 2026 stays. FOREVER.', 7.2)
  })
  // ---- 19-22.5: the ground punch, Ember ----
  beat(19.2, () => cinematicGroundPunch())
  beat(19.2 + C.PUNCH_IMPACT, () => shake(0.5, 0.3)) // the fists hit the ice
  beat(19.9, () => {
    playVoice('voEmber3', 2.7)
    showTip('Ember: He wants to freeze time forever!', 2.8)
  })
  // ---- 22.5-27: the hero answers with fire ----
  beat(22.8, () => heroAction('Flame_Burst', 1.53))
  beat(23.4, () => {
    playSfx('explosion', 0.8, 1.1)
    const hp = playerPos()
    ringBlast(hp, 6, 'flame')
    playVfx('flame_burst', Vector3.add(hp, Vector3.create(0, 1, 0)), { scale: 2.5, duration: 1 })
    shatter(Vector3.add(hp, Vector3.create(0, 1.2, 0)), WHITE, 6)
  })
  beat(23.6, () => {
    playVoice('voHero1', 3.4)
    showTip("Hero: Not on my watch. Let's bring in the New Year!", 3.5)
  })
  // ---- 27-29.5: title ----
  beat(27.2, () => {
    showBanner('FROSTFANG: THE YETI KING', 1.4)
    playSfx('countFight', 0.8) // whoosh-boom title hit
  })
  beat(29.5, () => playSfx('yetiWhoosh', 0.7)) // camera swings back behind the hero
  beat(28.6, () => showBanner('BEAT HIM BEFORE MIDNIGHT!', 2.2))
  // ---- 31.5: hand over to the 3-2-1 ----
  beat(CINEMATIC_TIME, () => {
    stopCinematic()
    onDone()
  })
}
