import { engine, Entity, Transform, AudioSource } from '@dcl/sdk/ecs'
import { Vector3 } from '@dcl/sdk/math'

// FROSTFANG audio. Everything plays `global` (same volume everywhere): it is a single-player
// arena and the clips are cues for the player, not positional ambience.
// - assets/Audio/*.mp3: free clips from the official Decentraland Creator Hub library.
// - assets/Audio/sfx/*.ogg: built by sound-design/build-sfx.js from CC0 Freesound recordings
//   (credits: sound-design/src/freesound/sources.json and design/audio-sources.md).
// - assets/Audio/voice/vo_*.mp3: character voices / dialogue, generated with ElevenLabs (not Freesound).

// ---------- one-shot sound effects ----------
// voices = how many can overlap; gap = minimum seconds between two plays (stops spam when an
// attack spawns many spikes in one go); spread = random pitch +- so repeats don't sound robotic.
// src can list variants: each play picks one at random (never the same twice in a row).
type Sfx = { src: string | string[]; volume: number; voices: number; gap: number; spread: number }
const SFX: Record<string, Sfx> = {
  click: { src: 'assets/Audio/button-sound.mp3', volume: 0.8, voices: 2, gap: 0.05, spread: 0 },
  explosion: { src: 'assets/Audio/explosion.mp3', volume: 0.9, voices: 2, gap: 0.1, spread: 0.06 },
  spikes: { src: 'assets/Audio/spikes.mp3', volume: 0.7, voices: 3, gap: 0.25, spread: 0.07 },
  portal: { src: 'assets/Audio/spawn.mp3', volume: 0.8, voices: 2, gap: 0.3, spread: 0 },
  heal: { src: 'assets/Audio/heal.mp3', volume: 0.9, voices: 1, gap: 0.5, spread: 0 },
  fireworkLaunch: { src: 'assets/Audio/fireworklaunch.mp3', volume: 0.55, voices: 3, gap: 0.3, spread: 0.08 },
  fireworkExplode: { src: 'assets/Audio/fireworkexplode.mp3', volume: 0.65, voices: 3, gap: 0.3, spread: 0.08 },
  bell: { src: 'assets/Audio/bell.mp3', volume: 0.9, voices: 1, gap: 1, spread: 0 },
  win: { src: 'assets/Audio/wingame.mp3', volume: 0.9, voices: 1, gap: 1, spread: 0 },
  gameOver: { src: 'assets/Audio/gameover.mp3', volume: 0.9, voices: 1, gap: 1, spread: 0 },
  // ---- CC0 kit (assets/Audio/sfx) ----
  yetiRoar: { src: X('yeti_roar'), volume: 1, voices: 1, gap: 1, spread: 0.05 },
  yetiStep: { src: X('yeti_step'), volume: 0.45, voices: 2, gap: 0.2, spread: 0.08 },
  yetiSlam: { src: X('yeti_slam'), volume: 1, voices: 2, gap: 0.15, spread: 0.05 },
  yetiWhoosh: { src: X('yeti_whoosh'), volume: 0.8, voices: 2, gap: 0.15, spread: 0.06 },
  iceCrack: { src: X('ice_crack'), volume: 0.9, voices: 2, gap: 0.2, spread: 0.08 },
  icicle: { src: X('icicle_shatter'), volume: 0.7, voices: 3, gap: 0.12, spread: 0.1 },
  crystalHit: { src: X('crystal_hit'), volume: 0.8, voices: 3, gap: 0.05, spread: 0.08 },
  crystalBreak: { src: X('crystal_break'), volume: 1, voices: 2, gap: 0.2, spread: 0.05 },
  frostBreath: { src: X('frost_breath'), volume: 0.9, voices: 1, gap: 0.5, spread: 0.05 },
  iceShield: { src: X('ice_shield'), volume: 0.9, voices: 1, gap: 0.5, spread: 0 },
  bellySlide: { src: X('belly_slide'), volume: 0.9, voices: 1, gap: 0.5, spread: 0.05 },
  squeak: { src: [X('squeak'), X('squeak2')], volume: 0.9, voices: 2, gap: 0.12, spread: 0.08 },
  squeakLaugh: { src: X('squeak_laugh'), volume: 1, voices: 1, gap: 0.5, spread: 0.04 },
  squeakPanic: { src: X('squeak_panic'), volume: 0.9, voices: 1, gap: 0.6, spread: 0.06 },
  squeakStep: { src: X('squeak_step'), volume: 0.5, voices: 2, gap: 0.1, spread: 0.12 },
  snowThrow: { src: X('snowball_throw'), volume: 0.7, voices: 2, gap: 0.1, spread: 0.08 },
  snowSplat: { src: X('snowball_splat'), volume: 0.8, voices: 3, gap: 0.08, spread: 0.08 },
  swing: { src: [X('swing_1'), X('swing_2'), X('swing_3')], volume: 0.8, voices: 3, gap: 0.08, spread: 0.06 },
  parry: { src: X('parry'), volume: 1, voices: 2, gap: 0.1, spread: 0.04 },
  shieldUp: { src: X('shield_up'), volume: 0.8, voices: 1, gap: 0.3, spread: 0.04 },
  hurt: { src: [X('hurt_1'), X('hurt_2')], volume: 0.9, voices: 2, gap: 0.2, spread: 0.05 },
  fireballCast: { src: X('fireball_cast'), volume: 0.9, voices: 1, gap: 0.3, spread: 0.04 },
  fireballFly: { src: X('fireball_fly'), volume: 0.9, voices: 1, gap: 0.3, spread: 0.04 },
  // 3-2-1-FIGHT! deep voice + drum / cinematic impact (sound-design recipes cd_3 / cd_2 / cd_1 / cd_fight)
  count3: { src: X('cd_3'), volume: 1, voices: 1, gap: 0.3, spread: 0 },
  count2: { src: X('cd_2'), volume: 1, voices: 1, gap: 0.3, spread: 0 },
  count1: { src: X('cd_1'), volume: 1, voices: 1, gap: 0.3, spread: 0 },
  countFight: { src: X('cd_fight'), volume: 1, voices: 1, gap: 1, spread: 0 },
  heartbeat: { src: X('heartbeat'), volume: 0.8, voices: 1, gap: 0.5, spread: 0 },
  tick: { src: X('clock_tick'), volume: 0.9, voices: 1, gap: 0.5, spread: 0 },
  // voice lines (owner, 2026-11-30: generated, assets/Audio/voice). Play them with playVoice() so the music dips.
  voEmber1: { src: V('vo_ember_1'), volume: 1, voices: 1, gap: 0.5, spread: 0 }, // 5 minutes to midnight... (4.1 s)
  voEmber2: { src: V('vo_ember_2'), volume: 1, voices: 1, gap: 0.5, spread: 0 }, // Wait... what's that?! (1.7 s)
  voEmber3: { src: V('vo_ember_3'), volume: 1, voices: 1, gap: 0.5, spread: 0 }, // He wants to freeze time forever! (2.7 s)
  voYeti1: { src: V('vo_yeti_1'), volume: 1, voices: 1, gap: 0.5, spread: 0 }, // No more years... FOREVER. (7.1 s)
  voYeti2: { src: V('vo_yeti_2'), volume: 1, voices: 1, gap: 0.5, spread: 0 }, // Now I am even bigger! (2.4 s)
  voYeti3: { src: V('vo_yeti_3'), volume: 1, voices: 1, gap: 0.5, spread: 0 }, // Stay... frozen. (2.1 s)
  voHero1: { src: V('vo_hero_1'), volume: 1, voices: 1, gap: 0.5, spread: 0 }, // Not on my watch... (3.4 s)
  voHero2: { src: V('vo_hero_2'), volume: 1, voices: 1, gap: 0.5, spread: 0 }, // Happy New Year! (1.7 s)
  voSqueak1: { src: V('vo_squeak_1'), volume: 1, voices: 1, gap: 0.5, spread: 0 } // Nyeh-heh! You'll never catch me! (2.6 s)
}
function V(name: string): string {
  return `assets/Audio/voice/${name}.mp3`
}
function X(name: string): string {
  return `assets/Audio/sfx/${name}.ogg`
}
export type SfxKey = keyof typeof SFX

// ---------- music (looping, crossfaded) ----------
const MUSIC: Record<string, { src: string; volume: number }> = {
  menu: { src: 'assets/Audio/ambient_1.mp3', volume: 0.45 }, // start menu: calm
  fight: { src: 'assets/Audio/sci-fi_adventure_1.mp3', volume: 0.4 }, // phase 1 + 2
  chase: { src: 'assets/Audio/upbeat_1.mp3', volume: 0.45 }, // Squeak #1 and #2 chases
  final: { src: 'assets/Audio/sci-fi_adventure_2.mp3', volume: 0.45 }, // phase 3 + 4
  party: { src: 'assets/Audio/dance_club_1.mp3', volume: 0.4 } // victory party after the jingle
}
export type MusicKey = keyof typeof MUSIC
const FADE_SECONDS = 1.2

const voices: Record<string, { items: Entity[]; next: number; lastAt: number; lastSrc: string }> = {}
const tracks: Record<string, { e: Entity; vol: number; target: number; playing: boolean }> = {}
let clock = 0
let wind: Entity
const WIND_VOLUME = 0.3 // calm gentle-wind bed (697217): ~6 dB under the old blizzard loop, much softer tone

function audioEntity(): Entity {
  const e = engine.addEntity()
  Transform.create(e, { position: Vector3.create(80, 2, 80) }) // AudioSource needs a Transform to play
  return e
}

export function setupAudio() {
  for (const key in SFX) {
    const s = SFX[key]
    const items: Entity[] = []
    const first = Array.isArray(s.src) ? s.src[0] : s.src
    for (let i = 0; i < s.voices; i++) {
      const e = audioEntity()
      // starts once SILENTLY at load (volume 0): the client loads the clip now, so its first real play
      // (e.g. a cinematic line) starts on time instead of after a loading delay
      AudioSource.create(e, { audioClipUrl: first, playing: true, loop: false, volume: 0, global: true })
      items.push(e)
    }
    voices[key] = { items, next: 0, lastAt: -10, lastSrc: '' }
  }
  // calm wind bed under everything (assets/Audio/sfx/wind_loop.ogg, a 24 s seamless loop)
  wind = audioEntity()
  AudioSource.create(wind, { audioClipUrl: X('wind_loop'), playing: true, loop: true, volume: WIND_VOLUME, global: true })
  for (const key in MUSIC) {
    const e = audioEntity()
    AudioSource.create(e, { audioClipUrl: MUSIC[key].src, playing: false, loop: true, volume: 0, global: true })
    tracks[key] = { e, vol: 0, target: 0, playing: false }
  }
}

export function playSfx(key: SfxKey, volumeScale = 1, pitch = 1) {
  const v = voices[key]
  if (!v) return
  const s = SFX[key]
  if (clock - v.lastAt < s.gap) return
  v.lastAt = clock
  const e = v.items[v.next]
  v.next = (v.next + 1) % v.items.length
  let src = s.src as string
  if (Array.isArray(s.src)) {
    const options = s.src.filter((x) => x !== v.lastSrc)
    src = options[Math.floor(Math.random() * options.length)]
  }
  v.lastSrc = src
  const a = AudioSource.getMutable(e)
  a.volume = s.volume * volumeScale
  a.pitch = pitch * (1 + (Math.random() * 2 - 1) * s.spread)
  AudioSource.playSound(e, src) // restarts from 0 every call
}

// A voice line: plays it and dips the music to MUSIC_DUCK for `seconds` (the line's length) so it's heard.
const MUSIC_DUCK = 0.35
let duckUntil = 0
export function playVoice(key: SfxKey, seconds: number) {
  playSfx(key)
  duckUntil = Math.max(duckUntil, clock + seconds)
}

// Stops every voice line that is still playing (skipping the cinematic).
export function stopVoices() {
  for (const key in voices) if (key.startsWith('vo')) for (const e of voices[key].items) AudioSource.stopSound(e)
  duckUntil = 0
}

// Switch the music: the current track fades out while the new one fades in. undefined = silence.
let currentMusic: string | undefined
export function setMusic(key: MusicKey | undefined) {
  if (key === currentMusic) return
  currentMusic = key
  for (const k in tracks) tracks[k].target = k === key ? MUSIC[k].volume : 0
  if (key) {
    const t = tracks[key]
    if (!t.playing) {
      t.playing = true
      t.vol = 0
      AudioSource.getMutable(t.e).volume = 0
      AudioSource.playSound(t.e, MUSIC[key].src) // each new track starts from the beginning
    }
  }
}

engine.addSystem((dt: number) => {
  clock += dt
  for (const k in tracks) {
    const t = tracks[k]
    const want = t.target * (clock < duckUntil ? MUSIC_DUCK : 1) // dipped under a voice line
    if (!t.playing || t.vol === want) continue
    const step = (MUSIC[k].volume / FADE_SECONDS) * dt * (clock < duckUntil ? 2 : 1) // dip a bit faster
    t.vol = t.vol < want ? Math.min(want, t.vol + step) : Math.max(want, t.vol - step)
    AudioSource.getMutable(t.e).volume = t.vol
    if (t.vol <= 0 && t.target === 0) {
      t.playing = false
      AudioSource.stopSound(t.e)
    }
  }
})
