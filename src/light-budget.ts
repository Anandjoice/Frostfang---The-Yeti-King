import { engine, Entity, LightSource, Name, Transform } from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'

// Keeps Light_9 lit no matter where the player is.
//
// The Explorer only draws a limited number of scene lights (6 on Medium graphics,
// 10 on High) and picks the ones nearest the player, so Light_9 used to drop out
// near the edges of the platform. This script keeps Light_9 always switched on and
// only switches on the other lights closest to the player, so the total never goes
// over the limit and Light_9 is never the one dropped.
// The far lights it switches off would not have been drawn anyway.
// In the editor nothing changes: all lights stay on there.

const ALWAYS_ON = 'Light_9' // the light that must never turn off
const MAX_LIGHTS = 1 // only Light_9; raise to 3 or 6 to also light the nearest fires/boxes
const CHECK_EVERY = 0.5 // seconds between checks

// World position of an entity, following its parent chain (fire flames sit inside
// scaled and rotated fire holders, so their own Transform is local to the holder).
function worldPosition(entity: Entity): Vector3 {
  let t = Transform.getOrNull(entity)
  if (!t) return Vector3.Zero()
  let pos = Vector3.clone(t.position)
  let parent = t.parent
  while (parent !== undefined) {
    const p = Transform.getOrNull(parent)
    if (!p) break
    pos = Vector3.add(p.position, Vector3.rotate(Vector3.multiply(pos, p.scale), p.rotation ?? Quaternion.Identity()))
    parent = p.parent
  }
  return pos
}

export function setupLightBudget() {
  let timer = 0
  engine.addSystem((dt: number) => {
    timer += dt
    if (timer < CHECK_EVERY) return
    timer = 0

    const player = Transform.getOrNull(engine.PlayerEntity)
    if (!player) return

    const others: { entity: Entity; dist: number }[] = []
    for (const [entity] of engine.getEntitiesWith(LightSource)) {
      const name = Name.getOrNull(entity)?.value
      if (name === ALWAYS_ON) {
        if (!LightSource.get(entity).active) LightSource.getMutable(entity).active = true
        continue
      }
      others.push({ entity, dist: Vector3.distance(player.position, worldPosition(entity)) })
    }

    others.sort((a, b) => a.dist - b.dist)
    let changed = false
    others.forEach((light, i) => {
      const shouldBeOn = i < MAX_LIGHTS - 1
      if (LightSource.get(light.entity).active !== shouldBeOn) {
        LightSource.getMutable(light.entity).active = shouldBeOn
        changed = true
      }
    })
    if (changed) {
      const on = others.slice(0, MAX_LIGHTS - 1).map((l) => `${Name.getOrNull(l.entity)?.value}(${Math.round(l.dist)}m)`)
      console.log(`[light-budget] player at ${Math.round(player.position.x)},${Math.round(player.position.z)} | on: ${ALWAYS_ON} + ${on.join(', ')} | total lights: ${others.length + 1}`)
    }
  })
}
