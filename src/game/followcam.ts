import {
  engine,
  Entity,
  Transform,
  VirtualCamera,
  MainCamera,
  PointerLock,
  PrimaryPointerInfo,
  inputSystem,
  InputAction,
  PointerEventType
} from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import { getPlatform } from '@dcl/sdk/platform'
import * as C from './config'
import { bossPosition } from './boss'
import { Phase, game, playerPos } from './state'
import { shakeOffset } from './shake'

// Follow camera: a farther-back 3rd-person camera than Decentraland's own (a scene can't change the
// distance of the built-in camera). It is a VirtualCamera orbiting the player's head; the mouse turns it
// while the cursor is locked (PrimaryPointerInfo.screenDelta). Desktop / web only: phones report no mouse
// movement and show the real avatar under a VirtualCamera, so they keep Decentraland's camera.
// It is only active while the player is playing (story, 3-2-1, every phase, chases, rebuilds); the menu,
// game-over and victory shots use their own cameras and simply take over.

let cam: Entity | undefined
let yaw = 0
let pitch = C.CAM_PITCH_DEFAULT
let pivot = Vector3.Zero()
let active = false
let enabled: boolean | undefined // undefined until the platform is known

const PLAYING = [Phase.Intro, Phase.Countdown, Phase.P1, Phase.RatChase, Phase.Rebuild, Phase.P2, Phase.P3, Phase.P4]

// Forward direction of the follow camera on the ground (attacks aim this way), or undefined when it's off.
export function followCamForward(): Vector3 | undefined {
  if (!active) return undefined
  return Vector3.rotate(Vector3.Forward(), Quaternion.fromEulerDegrees(0, yaw, 0))
}

function place() {
  if (!cam) return
  const rot = Quaternion.fromEulerDegrees(pitch, yaw, 0)
  let p = Vector3.subtract(pivot, Vector3.scale(Vector3.rotate(Vector3.Forward(), rot), C.CAM_DISTANCE))
  // never under the ice, never outside the scene (VirtualCameras outside the parcels stop working)
  p = Vector3.create(Math.min(159, Math.max(1, p.x)), Math.max(C.FLOOR_Y + 0.4, Math.min(80, p.y)), Math.min(159, Math.max(1, p.z)))
  const t = Transform.getMutable(cam)
  t.position = p
  t.rotation = rot
}

function activate() {
  if (!cam) {
    cam = engine.addEntity()
    Transform.create(cam, { position: playerPos() })
    VirtualCamera.create(cam, { fov: 60, defaultTransition: { transitionMode: VirtualCamera.Transition.Time(0.4) } })
  }
  // start looking from behind the player toward the yeti
  const p = playerPos()
  const b = bossPosition()
  if (Math.hypot(b.x - p.x, b.z - p.z) > 0.5) yaw = (Math.atan2(b.x - p.x, b.z - p.z) * 180) / Math.PI
  pitch = C.CAM_PITCH_DEFAULT
  pivot = Vector3.add(p, Vector3.create(0, C.CAM_PIVOT_HEIGHT, 0))
  place()
  MainCamera.createOrReplace(engine.CameraEntity, { virtualCameraEntity: cam })
  lockPointer()
  active = true
}

function deactivate() {
  const main = MainCamera.getMutableOrNull(engine.CameraEntity)
  if (main && main.virtualCameraEntity === cam) main.virtualCameraEntity = undefined
  active = false
}

function lockPointer() {
  const lock = PointerLock.getMutableOrNull(engine.CameraEntity)
  if (lock) lock.isPointerLocked = true
  else PointerLock.createOrReplace(engine.CameraEntity, { isPointerLocked: true })
}

engine.addSystem((dt: number) => {
  if (enabled === undefined) {
    const platform = getPlatform()
    if (platform === null) return
    enabled = C.FOLLOW_CAM && platform !== 'mobile'
  }
  if (!enabled) return

  const main = MainCamera.getOrNull(engine.CameraEntity)
  const current = main?.virtualCameraEntity
  const free = current === undefined || current === cam // no menu / game-over / victory shot running
  const want = PLAYING.includes(game.phase) && free
  if (want && (!active || current !== cam)) activate()
  else if (!want && active) {
    if (current === cam) deactivate()
    else active = false // another shot took over
  }
  if (!active) return

  // mouse look (only while the cursor is locked; a click locks it again after Esc / right-click)
  const locked = PointerLock.getOrNull(engine.CameraEntity)?.isPointerLocked ?? false
  if (!locked && inputSystem.isTriggered(InputAction.IA_POINTER, PointerEventType.PET_DOWN)) lockPointer()
  const delta = locked ? PrimaryPointerInfo.getOrNull(engine.RootEntity)?.screenDelta : undefined
  if (delta) {
    yaw += delta.x * C.CAM_SENSITIVITY
    pitch = Math.max(C.CAM_PITCH_MIN, Math.min(C.CAM_PITCH_MAX, pitch + delta.y * C.CAM_SENSITIVITY))
  }

  // follow the player's head smoothly (snap after a teleport)
  const target = Vector3.add(playerPos(), Vector3.create(0, C.CAM_PIVOT_HEIGHT, 0))
  if (Vector3.distance(target, pivot) > 6) pivot = target
  else pivot = Vector3.lerp(pivot, target, Math.min(1, dt * 14))
  place()
  // ground-punch screen shake (shake.ts): a small jolt on top of the follow position
  const jolt = shakeOffset(dt)
  if (cam && (jolt.x !== 0 || jolt.y !== 0 || jolt.z !== 0)) {
    const t = Transform.getMutable(cam)
    t.position = Vector3.add(t.position, jolt)
  }
})
