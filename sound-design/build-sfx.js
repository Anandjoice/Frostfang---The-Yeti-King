// FROSTFANG sound kit: builds assets/Audio/sfx/*.ogg from CC0 Freesound recordings in
// sound-design/src/freesound (<freesound id>.mp3, credits in sound-design/src/freesound/sources.json).
// Each sound = layers of trimmed recordings, varispeed (rate: pitch + speed together), mixed,
// rumble-filtered, faded and peak-normalised, then encoded as mono Ogg Vorbis.
// Run from the scene folder:  node sound-design/build-sfx.js
// Needs ffmpeg on PATH. Edit a recipe and re-run to change a sound.
const fs = require('fs')
const path = require('path')
const { execFileSync, spawnSync } = require('child_process')

const SRC = 'sound-design/src/freesound'
const OUT = 'assets/Audio/sfx'
const TMP = 'sound-design/tmp'

// layer: [freesound id, start s, length s, rate, volume]
const R = {
  // one roar, ~1.5 s: matches the open jaw in the rise / roar_icicles / taunt clips
  yeti_roar: { layers: [['519518', 33.0, 1.3, 0.85, 1], ['240311', 0.9, 1.25, 0.8, 0.8]], fadeOut: 0.45, peak: -1 },
  yeti_step: { layers: [['51817', 0.7, 0.7, 0.7, 1], ['682132', 0, 0.6, 0.8, 0.6]], fadeOut: 0.3, peak: -3 },
  yeti_slam: { layers: [['701309', 0, 1.6, 0.9, 1], ['51817', 0.7, 0.9, 0.6, 0.9], ['262634', 0, 1.2, 0.8, 0.5]], fadeOut: 0.6, peak: -1 },
  yeti_whoosh: { layers: [['60027', 0, 0.6, 0.65, 1]], fadeOut: 0.2, peak: -3 },
  ice_crack: { layers: [['262635', 0, 1.1, 0.9, 1], ['262634', 0, 1.2, 1.0, 0.7], ['444134', 0, 1.0, 0.6, 0.35]], fadeOut: 0.3, peak: -2, comp: true },
  icicle_shatter: { layers: [['444134', 0, 1.6, 1.25, 1], ['114253', 0.5, 1.0, 1, 0.8]], fadeOut: 0.4, peak: -3, comp: true },
  crystal_hit: { layers: [['639745', 0, 0.35, 1, 1], ['405537', 0, 0.5, 1.2, 0.5]], fadeOut: 0.1, peak: -2 },
  crystal_break: { layers: [['444134', 0, 1.9, 0.9, 1], ['262635', 0, 1.1, 0.8, 0.7]], fadeOut: 0.5, peak: -1, comp: true },
  frost_breath: { layers: [['398077', 0.55, 1.8, 0.85, 1]], fadeIn: 0.1, fadeOut: 0.6, peak: -3, highpass: 300 },
  ice_shield: { layers: [['437321', 0, 1.3, 0.9, 0.8], ['255665', 0, 0.9, 0.7, 0.6]], fadeOut: 0.4, peak: -3, comp: true },
  belly_slide: { layers: [['612665', 1, 1.6, 1, 1]], fadeIn: 0.15, fadeOut: 0.5, peak: -3 },
  squeak: { layers: [['445958', 0, 0.4, 1, 1]], fadeOut: 0.05, peak: -3 },
  squeak2: { layers: [['288941', 0, 0.8, 1.3, 1]], fadeOut: 0.1, peak: -3 },
  squeak_laugh: { layers: [['463817', 0.35, 1.1, 1.1, 1]], fadeOut: 0.15, peak: -2 },
  squeak_panic: { layers: [['557703', 0.35, 1.8, 1.2, 1]], fadeOut: 0.2, peak: -3 },
  squeak_step: { layers: [['682132', 0, 0.5, 1.9, 1]], fadeOut: 0.05, peak: -8 },
  snowball_throw: { layers: [['60007', 0, 0.4, 1.3, 1]], fadeOut: 0.1, peak: -4 },
  snowball_splat: { layers: [['560962', 0, 0.5, 1, 1]], fadeOut: 0.1, peak: -3 },
  swing_1: { layers: [['60004', 0, 0.4, 1, 1]], fadeOut: 0.08, peak: -4 },
  swing_2: { layers: [['60024', 0, 0.6, 1, 1]], fadeOut: 0.1, peak: -4 },
  swing_3: { layers: [['268225', 0, 0.7, 1, 1]], fadeOut: 0.15, peak: -4 },
  parry: { layers: [['439508', 0, 0.9, 1, 1]], fadeOut: 0.3, peak: -1 },
  shield_up: { layers: [['244926', 0, 1.5, 1, 1]], fadeOut: 0.5, peak: -3 },
  hurt_1: { layers: [['515624', 0, 0.5, 1, 1]], fadeOut: 0.08, peak: -3 },
  hurt_2: { layers: [['413173', 0, 0.5, 1, 1]], fadeOut: 0.08, peak: -3 },
  fireball_cast: { layers: [['386385', 0, 0.8, 0.9, 1], ['539972', 0, 0.8, 1, 0.7]], fadeOut: 0.2, peak: -2 },
  fireball_fly: { layers: [['346917', 0.3, 1.0, 1, 1]], fadeOut: 0.3, peak: -3 },
  beep: { layers: [['258193', 0, 0.18, 1, 1]], fadeOut: 0.03, peak: -6 },
  fight_gong: { layers: [['157432', 0, 2.5, 1, 1]], fadeOut: 1.2, peak: -2 },
  heartbeat: { layers: [['276578', 0, 1.2, 1, 1]], fadeOut: 0.2, peak: -3 },
  clock_tick: { layers: [['534094', 0, 0.5, 1, 1]], fadeOut: 0.1, peak: -6 },
  // countdown (2026-11-26, owner asked for a new 3-2-1 FIGHT sound): the deep voice 'Countdown To Fight'
  // (472853: words at 0.1 / 1.1 / 2.0 / 2.9 s) cut into its words so each plays with its number, each over a
  // big drum hit (139506, rising a little) - and FIGHT! over a cinematic impact (559387)
  // (owner: no voice) 3-2-1 = big drum (139506) + tribal tom (30822), rising pitch; FIGHT = whoosh+boom (118934) + drum
  cd_3: { layers: [['139506', 0.45, 0.9, 1, 1], ['30822', 0, 0.9, 1, 0.6]], fadeOut: 0.3, peak: -1 },
  cd_2: { layers: [['139506', 0.45, 0.9, 1.08, 1], ['30822', 0, 0.9, 1.08, 0.6]], fadeOut: 0.3, peak: -1 },
  cd_1: { layers: [['139506', 0.45, 0.9, 1.16, 1], ['30822', 0, 0.9, 1.16, 0.6]], fadeOut: 0.3, peak: -1 },
  cd_fight: { layers: [['118934', 0.75, 2.0, 1, 1], ['139506', 0.45, 1.2, 0.85, 0.8]], fadeOut: 0.8, peak: -1 },
  // calm ambience bed (2026-11-26, owner: the old blizzard loop 679941 sounded weird - harsh 2-6 kHz whistling).
  // Gentle open-plain wind, softened (low-pass 2.5 kHz), made seamless by crossfading its tail into its head.
  wind_loop: { layers: [['697217', 0, 27, 1, 1]], loop: true, xfade: { length: 24, overlap: 3 }, lowpass: 2500, peak: -10 }
}

// Seamless loop: y = x[0..L] where the first `overlap` seconds are x[0..X] (equal-power fade in) mixed with
// x[L..L+X] (equal-power fade out), so the end of y runs straight into its start.
function buildCrossfadeLoop(name, r) {
  const [id, ss] = r.layers[0]
  const L = r.xfade.length
  const X = r.xfade.overlap
  const tmp = path.join(TMP, `${name}.wav`)
  const pre = `aresample=48000,aformat=channel_layouts=stereo,highpass=f=60,lowpass=f=${r.lowpass ?? 20000},lowpass=f=${r.lowpass ?? 20000}`
  const graph =
    `[0:a]${pre},asplit=3[a][b][c];` +
    `[a]atrim=0:${X},asetpts=PTS-STARTPTS,afade=t=in:d=${X}:curve=qsin[head];` +
    `[b]atrim=${L}:${L + X},asetpts=PTS-STARTPTS,afade=t=out:d=${X}:curve=qsin[tail];` +
    `[head][tail]amix=inputs=2:normalize=0[joint];` +
    `[c]atrim=${X}:${L},asetpts=PTS-STARTPTS[body];` +
    `[joint][body]concat=n=2:v=0:a=1[out]`
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', String(ss), '-t', String(L + X), '-i', path.join(SRC, `${id}.mp3`), '-filter_complex', graph, '-map', '[out]', tmp])
  const log = spawnSync('ffmpeg', ['-nostats', '-i', tmp, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr
  const max = parseFloat((/max_volume: (-?[0-9.]+) dB/.exec(log) || [0, 0])[1])
  const out = path.join(OUT, `${name}.ogg`)
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', tmp, '-af', `volume=${(r.peak - max).toFixed(2)}dB`, '-c:a', 'libvorbis', '-q:a', '3', out])
  console.log(`${name.padEnd(16)} ${L} s seamless loop  peak ${max} dB -> ${r.peak} dB  ${fs.statSync(out).size} bytes`)
}

fs.mkdirSync(OUT, { recursive: true })
fs.mkdirSync(TMP, { recursive: true })
const only = process.argv.slice(2)

for (const [name, r] of Object.entries(R)) {
  if (only.length && !only.includes(name)) continue
  if (r.xfade) {
    buildCrossfadeLoop(name, r)
    continue
  }
  const args = ['-y', '-v', 'error']
  for (const [id, ss, t] of r.layers) args.push('-ss', String(ss), '-t', String(t), '-i', path.join(SRC, `${id}.mp3`))
  const chans = r.loop ? 'stereo' : 'mono'
  // every one-shot layer starts on its first sound (leading silence trimmed), so hits land at once
  const trim = r.loop ? '' : 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.01,'
  const parts = r.layers.map(
    ([, , , rate, vol], i) =>
      `[${i}:a]aresample=48000,aformat=channel_layouts=${chans},${trim}asetrate=48000*${rate},aresample=48000,volume=${vol}[l${i}]`
  )
  let mix = r.layers.length > 1 ? `${r.layers.map((_, i) => `[l${i}]`).join('')}amix=inputs=${r.layers.length}:normalize=0:duration=longest` : `[l0]anull`
  mix += `,highpass=f=${r.highpass ?? 40},highpass=f=${r.highpass ?? 40}`
  // thin, spiky recordings (ice cracks, glass) get compressed so they have some body
  if (r.comp) mix += `,acompressor=threshold=-26dB:ratio=5:attack=3:release=90:makeup=8`
  const tmp = path.join(TMP, `${name}.wav`)
  execFileSync('ffmpeg', [...args, '-filter_complex', `${parts.join(';')};${mix}[out]`, '-map', '[out]', tmp])
  const total = parseFloat(execFileSync('ffprobe', ['-v', 'quiet', '-show_entries', 'format=duration', '-of', 'csv=p=0', tmp], { encoding: 'utf8' }))
  // peak-normalise to the recipe's target
  const log = spawnSync('ffmpeg', ['-nostats', '-i', tmp, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr
  const m = /max_volume: (-?[0-9.]+) dB/.exec(log)
  const max = m ? parseFloat(m[1]) : 0
  const gain = (r.peak - max).toFixed(2)
  const fades = r.loop ? '' : `afade=t=in:d=${r.fadeIn ?? 0.004},afade=t=out:st=${Math.max(0, total - r.fadeOut).toFixed(3)}:d=${r.fadeOut},`
  const out = path.join(OUT, `${name}.ogg`)
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', tmp, '-af', `${fades}volume=${gain}dB`, '-c:a', 'libvorbis', '-q:a', r.loop ? '3' : '4', out])
  console.log(`${name.padEnd(16)} ${total.toFixed(2)} s  peak ${max} dB -> ${r.peak} dB  ${fs.statSync(out).size} bytes`)
}
