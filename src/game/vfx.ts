import { engine, Entity, Transform, GltfContainer, Animator, Billboard, Tween, EasingFunction, VisibilityComponent } from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import { after, now } from './state'

// The FROSTFANG VFX pack (assets/vfx/*.glb, the owner's new set from 26 Nov 2026), pooled: every
// effect instance is created once at load and reused. Every effect in the new set has a Blender
// `play` clip, restarted each time it is shown; some also get a code scale tween (grow).
// Sizes: the new set was compared side by side with the old one and matches it, so the scales the
// game passes are unchanged. The old files are not in the scene any more.

type VfxDef = { count: number; loop?: boolean; billboard?: boolean }

const DEFS: Record<string, VfxDef> = {
  // yeti attacks
  warning_disc: { count: 14, loop: true },
  warning_line: { count: 2, loop: true },
  warning_cone: { count: 2, loop: true },
  impact_star: { count: 5, billboard: true },
  ground_crack: { count: 4 },
  snow_burst: { count: 12 },
  frost_breath: { count: 1, loop: true },
  roar_wave: { count: 1 },
  energy_charge: { count: 4, loop: true },
  suit_explode: { count: 1 },
  snow_swirl: { count: 1 },
  // player + shared
  hit_spark: { count: 6, billboard: true },
  melt_flame: { count: 2, loop: true }, // open heart (P3) + cracked chest core (P4)
  shield_bubble: { count: 1, loop: true },
  parry_ring: { count: 3, billboard: true },
  flame_burst: { count: 3 },
  stun_stars: { count: 3, loop: true },
  firework: { count: 6 },
  fire_arrow_trail: { count: 1, loop: true } // flame trail behind the F fireball
}

const HIDDEN = Vector3.create(0, -60, 0)
const pools: Record<string, { items: Entity[]; busyUntil: number[] }> = {}

export function setupVfx() {
  for (const key in DEFS) {
    const def = DEFS[key]
    const items: Entity[] = []
    for (let i = 0; i < def.count; i++) {
      const e = engine.addEntity()
      Transform.create(e, { position: HIDDEN })
      VisibilityComponent.create(e, { visible: false })
      GltfContainer.create(e, { src: `assets/vfx/vfx_${key}.glb`, visibleMeshesCollisionMask: 0, invisibleMeshesCollisionMask: 0 })
      Animator.create(e, { states: [{ clip: 'play', playing: false, loop: !!def.loop, shouldReset: true }] })
      if (def.billboard) Billboard.create(e)
      items.push(e)
    }
    pools[key] = { items, busyUntil: items.map(() => 0) }
  }
}

export type VfxOpts = {
  scale?: number | Vector3
  yaw?: number // degrees
  duration?: number // seconds before it is put away (omit = keep until hideVfx)
  grow?: { from: number | Vector3; ms: number } // code animation: scale from -> scale
  parent?: Entity
}

function vec(s: number | Vector3): Vector3 {
  return typeof s === 'number' ? Vector3.create(s, s, s) : s
}

// Show one instance of an effect. Returns the entity so callers can move or stretch it.
export function playVfx(key: string, pos: Vector3, opts: VfxOpts = {}): Entity {
  const pool = pools[key]
  // use a free instance; if all are busy, take the one that frees up soonest
  let idx = pool.busyUntil.findIndex((t) => t <= now())
  if (idx < 0) idx = pool.busyUntil.indexOf(Math.min(...pool.busyUntil))
  const e = pool.items[idx]
  pool.busyUntil[idx] = now() + (opts.duration ?? 1e6)
  const def = DEFS[key]
  const end = vec(opts.scale ?? 1)
  Tween.deleteFrom(e)
  Transform.createOrReplace(e, {
    position: pos,
    rotation: Quaternion.fromEulerDegrees(0, opts.yaw ?? 0, 0),
    scale: opts.grow ? vec(opts.grow.from) : end,
    parent: opts.parent
  })
  if (def.billboard) Billboard.createOrReplace(e)
  VisibilityComponent.createOrReplace(e, { visible: true })
  if (opts.grow) {
    Tween.createOrReplace(e, {
      mode: Tween.Mode.Scale({ start: vec(opts.grow.from), end }),
      duration: opts.grow.ms,
      easingFunction: EasingFunction.EF_EASEOUTQUAD
    })
  }
  // restart the Blender clip from frame 0 every time the effect is shown
  Animator.createOrReplace(e, { states: [{ clip: 'play', playing: true, loop: !!def.loop, shouldReset: true }] })
  // a reused instance cancels the hide timer of its previous use
  const token = (tokens.get(e) ?? 0) + 1
  tokens.set(e, token)
  if (opts.duration !== undefined) after(opts.duration, () => tokens.get(e) === token && hideVfx(e))
  return e
}
const tokens = new Map<Entity, number>()

export function hideVfx(e: Entity) {
  tokens.set(e, (tokens.get(e) ?? 0) + 1)
  Tween.deleteFrom(e)
  VisibilityComponent.createOrReplace(e, { visible: false })
  Transform.createOrReplace(e, { position: HIDDEN })
  for (const key in pools) {
    const i = pools[key].items.indexOf(e)
    if (i >= 0) pools[key].busyUntil[i] = 0
  }
}

export function hideAllVfx() {
  for (const key in pools) for (const e of pools[key].items) hideVfx(e)
}
