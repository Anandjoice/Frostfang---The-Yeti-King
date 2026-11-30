import {
  engine,
  Transform,
  ParticleSystem,
  PBParticleSystem_BlendMode,
  PBParticleSystem_PlaybackState,
  PBParticleSystem_SimulationSpace
} from '@dcl/sdk/ecs'
import { Color4, Vector3 } from '@dcl/sdk/math'

// Light snowfall for the mountain peak.
// One box-shaped emitter hovers above the player and follows them around, so the
// snow looks the same everywhere in the 160 m scene while staying inside the
// ~1000-particle scene budget. Flakes are simulated in world space, so they keep
// falling where they spawned instead of sliding along with the player.

// Tweak these to change the look:
const AREA = 36 // width/depth of the snowing zone around the player, in metres
const HEIGHT_ABOVE_PLAYER = 12 // where flakes start, in metres above the player
const FLAKES_PER_SECOND = 55 // more = heavier snow (lowered for FROSTFANG: braziers + fireworks share the ~1000-particle budget)
const LIFETIME = 7 // seconds each flake lives

// Scene bounds (parcels 0,0 to 9,9 = 160 x 160 m); keep the emitter inside them.
const SCENE_MIN = AREA / 2
const SCENE_MAX = 160 - AREA / 2

export function setupSnow() {
  const snow = engine.addEntity()
  Transform.create(snow, { position: Vector3.create(80, HEIGHT_ABOVE_PLAYER, 80) })

  ParticleSystem.create(snow, {
    active: true,
    loop: true,
    prewarm: true,
    rate: FLAKES_PER_SECOND,
    lifetime: LIFETIME,
    maxParticles: 400,
    initialSize: { start: 0.05, end: 0.12 },
    sizeOverTime: { start: 1, end: 0.8 },
    initialColor: {
      start: Color4.create(0.92, 0.96, 1, 0.9),
      end: Color4.create(1, 1, 1, 0.9)
    },
    colorOverTime: {
      start: Color4.create(1, 1, 1, 0.9),
      end: Color4.create(1, 1, 1, 0)
    },
    initialVelocitySpeed: { start: 0.1, end: 0.4 },
    gravity: 0.08, // gentle, slow fall
    additionalForce: Vector3.create(0.15, 0, 0.05), // slight mountain wind
    limitVelocity: { speed: 2.5, dampen: 0.5 },
    blendMode: PBParticleSystem_BlendMode.PSB_ALPHA,
    billboard: true,
    simulationSpace: PBParticleSystem_SimulationSpace.PSS_WORLD,
    shape: ParticleSystem.Shape.Box({ size: Vector3.create(AREA, 1, AREA) }),
    playbackState: PBParticleSystem_PlaybackState.PS_PLAYING
  })

  // Keep the snow zone centred above the player.
  engine.addSystem(() => {
    const player = Transform.getOrNull(engine.PlayerEntity)
    if (!player) return
    const p = player.position
    const t = Transform.getMutable(snow)
    t.position = Vector3.create(
      Math.min(SCENE_MAX, Math.max(SCENE_MIN, p.x)),
      p.y + HEIGHT_ABOVE_PLAYER,
      Math.min(SCENE_MAX, Math.max(SCENE_MIN, p.z))
    )
  })
}
