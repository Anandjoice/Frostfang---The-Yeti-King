import { engine, Transform } from '@dcl/sdk/ecs'
import { Vector3 } from '@dcl/sdk/math'
import { FLOOR_Y, MAX_HP } from './config'

export enum Phase {
  Menu,
  Intro,
  Countdown,
  P1,
  RatChase,
  Rebuild,
  P2,
  P3,
  P4, // Squeak pilots the broken suit (after the heart breaks)
  Victory,
  Defeat,
  Timeout
}

export const game = {
  phase: Phase.Menu,
  ratRound: 1, // 1 = first Squeak chase (after phase 1), 2 = second (after phase 2)
  time: 0, // fight time in seconds (counts toward the 5:00 limit)
  phaseTime: 0, // seconds since the current phase started
  hp: MAX_HP, // player health 0..100
  invuln: 0,
  hitsTaken: 0,
  parries: 0,
  combos: 0,
  meter: 0, // Flame Burst 0..1
  introSeen: false,
  firstFight: true, // onboarding (slow stomps + tips) only on the first fight of the session
  // onboarding steps: 0 grab fire, 1 throw, 2 smash, 3 parry, 4 done
  tutorialStep: 0
}

export function isFighting(): boolean {
  return game.phase === Phase.P1 || game.phase === Phase.RatChase || game.phase === Phase.P2 || game.phase === Phase.P3 || game.phase === Phase.P4
}

// ---------- tiny timer scheduler (cancelled all at once on retry) ----------
type Timer = { at: number; fn: () => void }
let clock = 0
let timers: Timer[] = []

export function after(seconds: number, fn: () => void) {
  timers.push({ at: clock + seconds, fn })
}
export function cancelAllTimers() {
  timers = []
}
export function now(): number {
  return clock
}

engine.addSystem((dt: number) => {
  clock += dt
  if (timers.length === 0) return
  const due = timers.filter((t) => t.at <= clock)
  if (due.length === 0) return
  timers = timers.filter((t) => t.at > clock)
  for (const t of due) t.fn()
}, 100)

// ---------- player helpers ----------
let groundY = FLOOR_Y

export function playerPos(): Vector3 {
  const t = Transform.getOrNull(engine.PlayerEntity)
  return t ? t.position : Vector3.create(0, 0, 0)
}

// Ground estimate that follows the floor but lags behind a jump, so a jump reads as "in the air".
engine.addSystem((dt: number) => {
  const y = playerPos().y
  groundY = Math.min(groundY + dt * 0.5, y)
}, 99)

export function playerAirborne(clearance: number): boolean {
  return playerPos().y - groundY > clearance
}

export function flatDistance(a: Vector3, b: Vector3): number {
  const dx = a.x - b.x
  const dz = a.z - b.z
  return Math.sqrt(dx * dx + dz * dz)
}

export function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min)
}
