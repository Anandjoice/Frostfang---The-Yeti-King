import { engine, Entity, Transform, MeshRenderer, MeshCollider, ColliderLayer, Tween, EasingFunction } from '@dcl/sdk/ecs'
import { Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { FLOOR_Y, WALL_LIFE, WALL_RISE } from './config'
import { CYAN, paint } from './fx'
import { after } from './state'

// The fight uses the whole Circle Platform (no braziers, no wall ring): the yeti chases
// the player everywhere. Only the Ice Wall attack's walls live here.

const iceWalls: Entity[] = []

export function setupArena() {
  for (let i = 0; i < 3; i++) {
    const e = engine.addEntity()
    Transform.create(e, { position: Vector3.create(0, -30, 0), scale: Vector3.Zero() })
    MeshRenderer.setBox(e)
    MeshCollider.setBox(e, ColliderLayer.CL_PHYSICS)
    paint(e, Color4.create(CYAN.r, CYAN.g, CYAN.b, 0.7), 0.5, true)
    iceWalls.push(e)
  }
}

// Ice Wall attack: walls rise between the boss and the player and stay 6 s.
export function raiseIceWalls(bossPos: Vector3, target: Vector3) {
  const dir = Vector3.normalize(Vector3.create(target.x - bossPos.x, 0, target.z - bossPos.z))
  const yaw = (Math.atan2(dir.x, dir.z) * 180) / Math.PI
  const mid = Vector3.lerp(bossPos, target, 0.5)
  const side = Vector3.create(dir.z, 0, -dir.x)
  const offsets = [-5, 0, 5]
  iceWalls.forEach((e, i) => {
    const base = Vector3.add(mid, Vector3.scale(side, offsets[i]))
    Transform.createOrReplace(e, {
      position: Vector3.create(base.x, FLOOR_Y + 1.5, base.z),
      rotation: Quaternion.fromEulerDegrees(0, yaw, 0),
      scale: Vector3.create(4, 0.1, 0.8)
    })
    Tween.createOrReplace(e, {
      mode: Tween.Mode.Scale({ start: Vector3.create(4, 0.1, 0.8), end: Vector3.create(4, 3, 0.8) }),
      duration: WALL_RISE * 1000,
      easingFunction: EasingFunction.EF_EASEOUTBACK
    })
    after(WALL_LIFE, () => lowerIceWall(e))
  })
}

function lowerIceWall(e: Entity) {
  Tween.deleteFrom(e)
  const t = Transform.getMutable(e)
  t.position = Vector3.create(0, -30, 0)
  t.scale = Vector3.Zero()
}

export function clearIceWalls() {
  for (const e of iceWalls) lowerIceWall(e)
}
