import { Vector3 } from '@dcl/sdk/math'
import { flatDistance, playerPos } from './state'

// Camera shake for the fight (owner 2026-11-30: "whenever the yeti punches the ground the screen shakes a bit").
// boss.ts calls groundShake() on every ground impact; followcam.ts adds shakeOffset() to its camera each frame.
// Only the game's own follow camera can shake (desktop / web): a scene can't move Decentraland's built-in camera,
// which phones keep, so phones get no shake. The cinematic has its own shake (cinematic.ts).

let left = 0
let total = 0
let amount = 0

// A ground impact at `at`: strongest right next to it, fading out by ~40 m.
export function groundShake(at: Vector3, strength = 0.35, seconds = 0.45) {
  const near = Math.max(0.25, Math.min(1, 1 - flatDistance(playerPos(), at) / 40))
  const a = strength * near
  if (left > 0 && a < amount * (left / total)) return // a stronger shake is still running
  left = total = seconds
  amount = a
}

// Metres to move the camera this frame (zero when no shake is running).
export function shakeOffset(dt: number): Vector3 {
  if (left <= 0) return Vector3.Zero()
  left -= dt
  if (left <= 0) return Vector3.Zero()
  const k = amount * (0.3 + 0.7 * (left / total)) // strong, then fading
  const r = () => (Math.random() * 2 - 1) * k
  return Vector3.create(r(), r() * 0.8, r())
}
