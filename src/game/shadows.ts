import { engine, Entity, Transform, GltfContainer, VisibilityComponent } from '@dcl/sdk/ecs'
import { Vector3 } from '@dcl/sdk/math'
import { FLOOR_Y } from './config'
import { playerPos } from './state'

// Soft "blob" shadows under the hero, the Yeti and Squeak only (owner 2026-11-30). Real shadows in Decentraland
// come only from spot lights (max 3, gone past ~20 m), so each character gets a dark soft disc on the ice
// (assets/Models/BlobShadow/blob_shadow.glb, built by sound-design/make-blob-shadow.js: 1 x 1 m, facing up).
// - Yeti / Squeak: a child of their model entity, so it moves, turns and grows with them (Mega / Final sizes),
//   and shows / hides with them.
// - Hero: follows the player on the floor (not a child, or it would rise with every jump) and shrinks while
//   the player is in the air.

const SRC = 'assets/Models/BlobShadow/blob_shadow.glb'
const HERO_SHADOW = 1.4 // m across while standing
const LIFT = 0.03 // m above the ice so it never flickers into the floor

type Follow = { shadow: Entity; owner: Entity; shown: boolean }
const followers: Follow[] = []
let heroShadow: Entity | undefined
let heroOwner: Entity | undefined

function make(parent?: Entity): Entity {
  const e = engine.addEntity()
  Transform.create(e, { parent, position: Vector3.create(0, -50, 0) })
  GltfContainer.create(e, { src: SRC, visibleMeshesCollisionMask: 0, invisibleMeshesCollisionMask: 0 })
  return e
}

// `owner` = the entity whose VisibilityComponent decides whether the character is shown.
// `size` = shadow width in the owner's local units (owner scale applies); `lift` likewise.
export function addCharacterShadow(owner: Entity, size: number, lift: number) {
  const shadow = make(owner)
  Transform.getMutable(shadow).position = Vector3.create(0, lift, 0)
  Transform.getMutable(shadow).scale = Vector3.create(size, 1, size)
  followers.push({ shadow, owner, shown: true })
}

export function addHeroShadow(hero: Entity) {
  heroOwner = hero
  heroShadow = make()
}

function ownerVisible(owner: Entity): boolean {
  return VisibilityComponent.getOrNull(owner)?.visible ?? true
}

engine.addSystem(() => {
  for (const f of followers) {
    const v = ownerVisible(f.owner)
    if (v !== f.shown) {
      f.shown = v
      VisibilityComponent.createOrReplace(f.shadow, { visible: v })
    }
  }
  if (heroShadow && heroOwner) {
    const p = playerPos()
    const height = Math.max(0, p.y - FLOOR_Y)
    const k = Math.max(0.4, 1 - height / 4) // smaller (and it reads lighter) the higher the jump
    const t = Transform.getMutable(heroShadow)
    t.position = Vector3.create(p.x, FLOOR_Y + LIFT, p.z)
    t.scale = Vector3.create(HERO_SHADOW * k, 1, HERO_SHADOW * k)
    const v = ownerVisible(heroOwner)
    const cur = VisibilityComponent.getOrNull(heroShadow)?.visible ?? true
    if (v !== cur) VisibilityComponent.createOrReplace(heroShadow, { visible: v })
  }
})
