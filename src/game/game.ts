import {
  engine,
  Entity,
  Transform,
  ParticleSystem,
  PBParticleSystem_BlendMode,
  PBParticleSystem_PlaybackState,
  inputSystem,
  InputAction,
  PointerEventType,
  VirtualCamera,
  MainCamera,
  InputModifier,
  PointerLock
} from '@dcl/sdk/ecs'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { state as menu } from '../ui/GameMenu'
import { state as startUi } from '../ui/GameStart'
import { state as overUi } from '../ui/GameOver'
import { state as victoryUi } from '../ui/Victory'
import { state as bossHudUi } from '../ui/BossHud'
import * as C from './config'
import { clearIceWalls, setupArena } from './arena'
import {
  bossEvents,
  bossPosition,
  bossRoot,
  bossScale,
  celebrate,
  holdAttacks,
  isBossVisible,
  lowerIceShield,
  playAnim,
  refreshCrystals,
  resetBoss,
  placeBoss,
  riseFromGround,
  setBossScale,
  setBossVisible,
  setGloatTarget,
  setupBoss
} from './boss'
import { CYAN, ORANGE, WHITE, clearAllFx, popText, setupFx, shatter } from './fx'
import { hideAllVfx, hideVfx, playVfx, setupVfx } from './vfx'
import { playSfx, playVoice, setMusic, setupAudio, stopVoices } from './audio'
import { heroAction, heroHold, heroReset, refreshAvatarHiding, setHeroAim, setHeroVisible, setupHero } from './hero'
import { clearHudMessages, showBanner, showTip } from './hud'
import { movePlayerToMenuSpot, movePlayerToStart, playerEvents, resetPlayer, setupPlayer } from './player'
import { hideRat, ratDiveAway, ratPosition, setupRat, startRatChase } from './rat'
import { Phase, after, cancelAllTimers, game, isFighting, now, playerPos } from './state'
import { playCinematic, stopCinematic } from './cinematic'
import { groundShake } from './shake'
import './mobile' // phone setup: UI scale, touch-button icons, How To Play texts
import { setupUiPreload } from './preload-ui'
import { addCharacterShadow, addHeroShadow } from './shadows'
import { bossBodyEntity } from './boss'
import { ratEntity } from './rat'
import { heroEntity } from './hero'

// FROSTFANG game director: menu -> intro -> phase 1 -> Squeak #1 -> rebuild (Mega) -> phase 2 ->
// Squeak #2 -> rebuild -> phase 3 (heart) -> phase 4 (the Yeti's last stand: cracked chest) -> victory /
// defeat / timeout -> retry.

let fireworks: Entity[] = []
let introStartedAt = 0

export function setupGame() {
  setupUiPreload() // start downloading every UI image now, during the black load screen
  setupAudio()
  setupVfx()
  setupFx()
  setupArena()
  setupBoss()
  setupRat()
  setupPlayer()
  setupHero()
  setupFireworks()
  // soft shadows under the hero, the Yeti and Squeak only (shadows.ts). Sizes are in each model's own units:
  // the Yeti model is ~0.85 units tall (x7 / x9.1 / x11.2), Squeak's x1.4.
  addCharacterShadow(bossBodyEntity(), 0.6, 0.004)
  addCharacterShadow(ratEntity(), 0.75, 0.02)
  addHeroShadow(heroEntity())

  bossEvents.onPhaseCleared = onPhaseCleared
  playerEvents.onDefeat = () => endFight('defeat')

  // Menu: nobody on stage - the yeti and the hero appear when START GAME fades back in.
  resetBoss()
  setBossVisible(false)
  setHeroVisible(false)
  game.phase = Phase.Menu
  menu.startVisible = true

  // Scene load: black screen for LOAD_BLACK_TIME, then fade in to the start menu, seen through a
  // fixed camera (no moving / rotating) with the player frozen until START GAME.
  startMenuCamera()
  setMusic('menu')
  startUi.fadeAlpha = 1
  fade = { stage: 'hold', t: 0, atBlack: () => {} }
  // the spawn point is in the menu shot: move the player out of it while the screen is still black
  // (tried a few times: it only works once the player has arrived in the scene)
  for (const at of [0.5, 1.5, 2.5]) after(at, () => game.phase === Phase.Menu && movePlayerToMenuSpot())
}

// ---------- start menu camera: fixed shot over the arena, player can't move or turn it ----------
let menuCam: Entity | undefined
let menuLook: Entity | undefined

function startMenuCamera() {
  if (!menuLook) menuLook = engine.addEntity()
  Transform.createOrReplace(menuLook, { position: C.MENU_CAM_LOOK })
  if (!menuCam) menuCam = engine.addEntity()
  Transform.createOrReplace(menuCam, { position: C.MENU_CAM_POS })
  VirtualCamera.createOrReplace(menuCam, {
    lookAtEntity: menuLook,
    fov: 60,
    defaultTransition: { transitionMode: VirtualCamera.Transition.Time(0.1) }
  })
  MainCamera.createOrReplace(engine.CameraEntity, { virtualCameraEntity: menuCam })
  // no walking, jumping or emotes while the menu is up (UI clicks still work)
  InputModifier.createOrReplace(engine.PlayerEntity, { mode: InputModifier.Mode.Standard({ disableAll: true }) })
}

function endMenuCamera() {
  const main = MainCamera.getMutableOrNull(engine.CameraEntity)
  if (main && main.virtualCameraEntity === menuCam) main.virtualCameraEntity = undefined
  InputModifier.deleteFrom(engine.PlayerEntity)
}

// ---------- screen fade ----------
// START GAME: black in FADE_TIME, swap, back in FADE_TIME. Scene load: 'hold' black, then fade in.
let fade: { stage: 'hold' | 'out' | 'in'; t: number; atBlack: () => void } | undefined

function fadeThrough(atBlack: () => void) {
  if (fade) return
  fade = { stage: 'out', t: 0, atBlack }
}

engine.addSystem((dt: number) => {
  if (!fade) return
  fade.t += dt
  const k = Math.min(1, fade.t / C.FADE_TIME)
  // smooth ease so it doesn't start or stop abruptly
  const e = k * k * (3 - 2 * k)
  if (fade.stage === 'hold') {
    startUi.fadeAlpha = 1
    if (fade.t >= C.LOAD_BLACK_TIME) {
      fade.stage = 'in'
      fade.t = 0
    }
  } else if (fade.stage === 'out') {
    startUi.fadeAlpha = e
    if (k >= 1) {
      fade.atBlack()
      fade.stage = 'in'
      fade.t = 0
    }
  } else {
    startUi.fadeAlpha = 1 - e
    if (k >= 1) {
      startUi.fadeAlpha = 0
      fade = undefined
    }
  }
})

// ---------- flow ----------
// Story intro (first play only, ~25 s, skippable with E / F / Space), then the 3-2-1 countdown.
// Ember tells it in the tip line; big lines use the banner. The yeti rises out of the ground mid-story.
function startIntro() {
  game.phase = Phase.Intro
  introStartedAt = now()
  game.introSeen = true
  movePlayerToStart()
  freezePlayer(true) // no moving while the story text plays (owner)
  setBossVisible(false) // he is still under the ice
  if (C.CINEMATIC_INTRO) {
    // TEST: 30 s camera cinematic instead of the text story (cinematic.ts)
    bossHudUi.visible = false // owner: no action-bar icons over the cinematic
    playCinematic(
      () => game.phase === Phase.Intro,
      () => {
        bossHudUi.visible = true
        startCountdown()
      }
    )
    return
  }
  const story = (at: number, fn: () => void) => after(at, () => game.phase === Phase.Intro && fn())
  story(0.5, () => {
    showBanner("NEW YEAR'S EVE - 11:55 PM", 3.5)
    showTip('Ember: 5 minutes to midnight... the world waits for the New Year!', 5)
  })
  story(5.5, () => showTip('Ember: But deep under the ice, someone does NOT want it to come...', 3.5))
  story(9, () => riseFromGround(3.05)) // he comes up out of the ice
  story(9 + C.ROAR_AT_RISE, () => playSfx('yetiRoar'))
  story(9.8, () => showBanner('NO MORE YEARS. 2026 STAYS. FOREVER.', 3.4))
  story(13.5, () => showTip('Ember: Frostfang, the Yeti King! He wants to freeze time forever!', 4.5))
  story(18, () => showTip('Ember: Smash his ice crystals with your fire blade. F throws a fireball, E blocks!', 4.5))
  story(22.5, () => {
    showBanner('BEAT HIM BEFORE MIDNIGHT!', 2.5)
    showTip('Ember: Bring in the New Year, hero!', 2.5)
  })
  story(C.STORY_TIME, () => startCountdown())
}

// skipping the story: yeti straight up, then the normal countdown
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function skipStory() {
  stopCinematic()
  stopVoices() // a skipped cinematic line stops at once
  bossHudUi.visible = true // the action bar comes back (hidden during the cinematic)
  cancelAllTimers()
  // effects hide themselves with timers, and those were just cancelled: without this, a ground crack, snow burst,
  // roar wave, ice chips or a pop-up text that was on screen at the skip stayed frozen in the arena all game
  clearAllFx()
  hideAllVfx()
  clearHudMessages()
  setBossScale(C.BOSS_SCALE) // a skip mid-rise would leave him shrunk (riseFromGround's timer is cancelled)
  setHeroAim(undefined)
  setBossVisible(true)
  playAnim('idle')
  startCountdown()
}

// The player can't move during the story text and the 3-2-1 (owner): controls come back at FIGHT!
function freezePlayer(frozen: boolean) {
  if (frozen) InputModifier.createOrReplace(engine.PlayerEntity, { mode: InputModifier.Mode.Standard({ disableAll: true }) })
  else InputModifier.deleteFrom(engine.PlayerEntity)
}

function startCountdown() {
  freezePlayer(true)
  game.phase = Phase.Countdown
  // (no clock reset here - owner: the 5:00 starts at START GAME, so the first play reaches the 3-2-1 at ~4:30
  // after the trailer; RETRY / REPLAY reset it in resetAll and start at 5:00)
  setMusic('fight')
  movePlayerToStart()
  menu.countdownVisible = true
  menu.countdownText = '3'
  playSfx('count3')
  after(1, () => {
    menu.countdownText = '2'
    playSfx('count2')
  })
  after(2, () => {
    menu.countdownText = '1'
    playSfx('count1')
  })
  after(3, () => {
    menu.countdownVisible = false
    startFight()
  })
}

function startFight() {
  freezePlayer(false) // controls back + the 5:00 starts now
  game.phase = Phase.P1
  game.ratRound = 1
  game.phaseTime = 0 // (the 5:00 clock already runs: it starts at START GAME / RETRY - owner)
  refreshCrystals()
  playAnim('idle')
  holdAttacks(game.firstFight ? 2 : 1)
  showBanner('FIGHT!', 1.2)
  playSfx('countFight')
}

function onPhaseCleared(kind: string) {
  lowerIceShield(false)
  if (kind === 'fist') {
    // The twist: the suit bursts and a tiny rat tumbles out.
    burstIntoRat(1, C.BOSS_SCALE, '...squeak?', "IT'S A RAT?! GET HIM!", `Ember: Catch him and hit him ${C.RAT_HITS} times!`)
  } else if (kind === 'back') {
    // Squeak #2: the Mega suit bursts too - shorter, faster chase, two snowballs per throw
    burstIntoRat(2, bossScale(), 'Nyeh-heh! Miss me?', 'SQUEAK AGAIN?!', `Ember: Him again! Faster this time - hit him ${C.RAT2_HITS} times!`)
  } else if (kind === 'heart') {
    startPhase4()
  } else if (kind === 'core') {
    endFight('victory')
  }
}

// The suit bursts open and Squeak tumbles out for a chase (round 1 after phase 1, round 2 after phase 2).
function burstIntoRat(round: number, suitScale: number, squeakLine: string, banner: string, tip: string) {
  game.phase = Phase.RatChase
  game.ratRound = round
  game.phaseTime = 0
  clearAllFx()
  clearIceWalls()
  playAnim('suit_burst', 0)
  showTip(`Squeak: ${squeakLine}`, 2)
  after(1.5, () => {
    if (game.phase !== Phase.RatChase) return // lost in the meantime: no Squeak on the GAME OVER screen
    const at = bossPosition()
    shatter(Vector3.add(at, Vector3.create(0, 3, 0)), WHITE, 12)
    // vfx_suit_explode: snow and fur chunks fly out as the suit bursts
    playVfx('suit_explode', at, { scale: suitScale, duration: 1.3 })
    playSfx('explosion', 0.8, 1.15) // the suit pops open
    setMusic('chase')
    heroAction('Surprised', 1.33, 0.6)
    setBossVisible(false)
    startRatChase(at, onRatEscaped, round)
    if (round === 1) {
      // Squeak's spoken line first, then Ember's instruction
      after(0.7, () => {
        if (game.phase !== Phase.RatChase) return
        playVoice('voSqueak1', 2.6) // "You'll never catch me!"
        showTip("Squeak: Nyeh-heh! You'll never catch me!", 2.7)
      })
      after(3.4, () => game.phase === Phase.RatChase && showTip(tip, 5))
    }
    showBanner(banner, 2)
    if (round !== 1) showTip(tip, 6)
  })
}

function onRatEscaped() {
  if (game.phase !== Phase.RatChase) return
  const round = game.ratRound
  game.phase = Phase.Rebuild
  game.hp = Math.min(C.MAX_HP, game.hp + C.RAT_ESCAPE_HEAL)
  popText(Vector3.add(playerPos(), Vector3.create(0, 2.4, 0)), `+${C.RAT_ESCAPE_HEAL}% HEALTH`, ORANGE) // over the hero (was the start spot)
  playSfx('heal')
  showTip(round === 1 ? 'Squeak: Nyeh-heh! You will never catch me!' : 'Squeak: Too slow! Back to my suit!', 2.5)
  after(2.5, () => {
    if (game.phase !== Phase.Rebuild) return
    resetBossForMega(round === 1 ? C.MEGA_SCALE : C.FINAL_SCALE) // phase 3 + 4: even bigger
    setMusic(round === 1 ? 'fight' : 'final') // phase 3 + 4 get the bigger track
    if (round === 2) showBanner('I... WILL NOT... THAW!', 3)
  })
  // round 1: "Now I am even BIGGER!" right after the rise + roar (voice line)
  after(5.6, () => {
    if (round !== 1 || (game.phase !== Phase.Rebuild && game.phase !== Phase.P2)) return
    playVoice('voYeti2', 2.4)
    showTip('Frostfang: Now I am even BIGGER!', 2.6)
  })
  after(6, () => {
    if (game.phase !== Phase.Rebuild) return
    if (round === 1) {
      game.phase = Phase.P2
      game.phaseTime = 0
      refreshCrystals()
      holdAttacks(1)
      showTip('Ember: His back crystals! Get behind him.', 5)
    } else startPhase3()
  })
}

function startPhase3() {
  game.phase = Phase.P3
  game.phaseTime = 0
  clearAllFx()
  clearIceWalls()
  refreshCrystals()
  playAnim('taunt', 1.55, 'idle_angry')
  holdAttacks(2)
  after(C.ROAR_AT_TAUNT, () => roar())
  showTip('Ember: Hit his heart! Parry his Belly Slide (tap E) to open it for full damage!', 6)
}

// Phase 4: the heart breaks, he staggers... and comes back for a last stand. His chest is cracked open
// (melt_flame burns on it as the target); every attack, faster. Breaking the core wins.
let coreFlame: Entity | undefined
function startPhase4() {
  game.phase = Phase.P4
  game.phaseTime = 0
  clearAllFx()
  clearIceWalls()
  refreshCrystals()
  holdAttacks(3)
  playAnim('crystal_break', 1.25, 'idle_angry')
  showBanner('THE HEART IS BROKEN... AND HE IS STILL STANDING!', 2.5)
  after(1.3, () => {
    if (game.phase !== Phase.P4) return
    playAnim('taunt', 1.55, 'idle_angry')
    after(C.ROAR_AT_TAUNT, () => game.phase === Phase.P4 && roar())
    // the cracked chest glows: that's the target
    coreFlame = playVfx('melt_flame', Vector3.scale(C.CORE_OFFSET, bossScale()), { parent: bossRoot, scale: 5 * (bossScale() / C.MEGA_SCALE) })
  })
  after(3.6, () => game.phase === Phase.P4 && showTip('Ember: His chest is cracked open! Hit it - or fireball him (F)!', 6))
}

function hideCoreFlame() {
  if (coreFlame) hideVfx(coreFlame)
  coreFlame = undefined
}

function resetBossForMega(newScale: number) {
  playSfx('portal') // magic swirl as the suit rebuilds
  setBossScale(newScale)
  riseFromGround(3.05)
  shatter(Vector3.add(bossPosition(), Vector3.create(0, 2, 0)), CYAN, 12)
  // vfx_snow_swirl: a snow tornado spins up as the bigger suit rebuilds
  // bigger, centred on the middle of his body
  const at = Vector3.add(bossPosition(), Vector3.create(0, bossScale() * 0.42, 0))
  playVfx('snow_swirl', at, { scale: 9, duration: 1.6 })
  after(1.6, () => playVfx('snow_swirl', at, { scale: 9, duration: 1.6 }))
  after(C.ROAR_AT_RISE, () => roar())
}

// vfx_roar_wave: a cyan shell bursts out from his chest on phase-change roars
function roar() {
  playSfx('yetiRoar')
  groundShake(bossPosition(), 0.25, 0.5) // a jolt on the roar (rebuilds, phase 3 / 4 starts)
  const chest = Vector3.add(bossPosition(), Vector3.create(0, bossScale() * 0.5, 0))
  playVfx('roar_wave', chest, { scale: 15, grow: { from: 1, ms: 800 }, duration: 0.85 })
}

type Ending = 'victory' | 'defeat' | 'timeout'

function endFight(ending: Ending) {
  if (!isFighting() && game.phase !== Phase.Rebuild) return
  bossHudUi.visible = false // the 5-icon action bar hides on VICTORY / GAME OVER
  lowerIceShield(false)
  clearAllFx()
  clearIceWalls()
  if (ending === 'victory') {
    game.phase = Phase.Victory
    setMusic(undefined) // silence for the big moment
    playAnim('death', 0)
    showBanner('CRACK!', 1.5)
    after(2.5, () => {
      const at = bossPosition()
      shatter(Vector3.add(at, Vector3.create(0, 3, 0)), CYAN, 12)
      playVfx('suit_explode', at, { scale: bossScale(), duration: 1.3 })
      playSfx('explosion')
      setBossVisible(false)
      hideCoreFlame()
      // owner: no Squeak after the final victory (the suit just bursts, fireworks start)
      startFireworks()
      heroHold('Victory') // loops; owner: Victory only, no Victory_Wave
      startVictoryShot()
    })
    after(4.5, () => {
      showBanner('HAPPY 2027!', 3.5)
      after(0.6, () => {
        if (game.phase !== Phase.Victory) return
        playVoice('voHero2', 1.7) // "Happy New Year!"
        showTip('Hero: Happy New Year!', 2)
      })
      playSfx('bell') // midnight
    })
    after(7, () => showTip('Ember: Midnight at last! Happy New Year!', 3))
    after(10, () => showResults('victory'))
    after(10, () => game.phase === Phase.Victory && playSfx('win')) // jingle with the VICTORY panel
    after(16, () => game.phase === Phase.Victory && setMusic('party')) // then the party starts
  } else {
    // game over: the hero goes down and vanishes, the yeti gloats on a loop
    game.phase = ending === 'defeat' ? Phase.Defeat : Phase.Timeout
    // owner screenshot: fire still burning on the gloating yeti. The phase 4 chest flame (and a phase 3 open-heart
    // flame, stun stars, fist charges...) are VFX parented to him: clear every effect before the end shot
    hideCoreFlame()
    hideAllVfx()
    setMusic(undefined)
    playSfx('gameOver')
    const stillLost = () => game.phase === Phase.Defeat || game.phase === Phase.Timeout
    // GAME OVER panel on the right, the yeti beside it on the left - also when Squeak won (see below)
    overUi.panelAlign = 'flex-end'
    overUi.panelPadRight = 120
    const lostToRat = ratDiveAway()
    if (lostToRat) {
      // owner 2026-11-30: lost during a Squeak chase -> Squeak dives into the ground, then the Yeti rises out of
      // that same spot (no screen shake) and gloats like any other game over. The camera is already on the spot,
      // so the dive is seen first.
      setBossVisible(false)
      placeBoss(ratPosition())
      const s = bossScale()
      setGloatTarget(startEndShot(bossPosition(), s * C.END_CAM_DISTANCE, s * C.END_CAM_HEIGHT, s * C.END_CAM_LOOK_HEIGHT, s * C.END_CAM_SIDE))
      const RISE_AT = 1.0 // after Squeak has gone under
      after(RISE_AT, () => stillLost() && riseFromGround(3.05, false))
      after(RISE_AT + C.ROAR_AT_RISE, () => stillLost() && playSfx('yetiRoar'))
      after(RISE_AT + 3.05, () => {
        if (!stillLost()) return
        celebrate()
        playVoice('voYeti3', 2.1) // "Stay... frozen."
        showTip('Frostfang: Stay... frozen.', 2.2)
      })
    } else {
      // lost during a rebuild before the suit is back: bring him up so there is someone to gloat
      if (!isBossVisible()) setBossVisible(true)
      const s = bossScale() // framed by his size: very near, whole body, on the left
      setGloatTarget(startEndShot(bossPosition(), s * C.END_CAM_DISTANCE, s * C.END_CAM_HEIGHT, s * C.END_CAM_LOOK_HEIGHT, s * C.END_CAM_SIDE))
      celebrate()
      after(0.9, () => {
        if (game.phase !== Phase.Defeat && game.phase !== Phase.Timeout) return
        playVoice('voYeti3', 2.1) // "Stay... frozen."
        showTip('Frostfang: Stay... frozen.', 1.6) // (GAME OVER clears the line at 2.5 s)
      })
    }
    if (ending === 'defeat') showBanner('STAY FROZEN.', 2.5)
    else {
      showBanner('BLIZZARD WIPE', 2.5)
      heroHold('Defeat') // owner: Frozen_Shiver is not used
    }
    after(1.6, () => (game.phase === Phase.Defeat || game.phase === Phase.Timeout) && setHeroVisible(false))
    // the panel waits for the Yeti to finish rising when Squeak won (dive 1 s + rise 3 s + his line)
    after(lostToRat ? 6.5 : 2.5, () => showResults(ending))
  }
}

// Short how-to-win tips for the GAME OVER panel (two different ones are shown each time)
const TIPS = [
  'Tap E just before a hit to PARRY.',
  'Hold E to raise your shield.',
  'Jump over the red shockwave rings.',
  'Full meter? Press 1 for a POWER HIT.',
  '3 quick hits = COMBO. The 3rd hits double!',
  'Parry his Belly Slide to open the heart.',
  'Parry a snowball - it flies back at him.',
  'Hold Shift to sprint out of danger.',
  'Red on the ice means MOVE!',
  'Keep clicking: Slash, Thrust, Cleave, Leap Strike.',
  'Press F for a FIREBALL - it never misses.',
  'Phase 4: hit his cracked, glowing chest!'
]

function twoTips(): [string, string] {
  const a = Math.floor(Math.random() * TIPS.length)
  let b = Math.floor(Math.random() * (TIPS.length - 1))
  if (b >= a) b++
  return [TIPS[a], TIPS[b]]
}

function score(): number {
  const s =
    C.SCORE_BASE -
    Math.floor(game.time) * C.SCORE_PER_SECOND -
    game.hitsTaken * C.SCORE_PER_HIT_TAKEN +
    game.parries * C.SCORE_PER_PARRY +
    game.combos * C.SCORE_PER_COMBO
  return Math.max(0, s)
}

function rank(): string {
  if (game.time < 210 && game.hitsTaken <= 1) return 'FIRESTARTER'
  if (game.time < 255) return 'BURNING'
  return 'THAWED'
}

function showResults(ending: Ending) {
  clearHudMessages()
  const mins = Math.floor(game.time / 60)
  const secs = String(Math.floor(game.time % 60)).padStart(2, '0')
  menu.statsLine1 = `Time ${mins}:${secs}   Hits taken ${game.hitsTaken}`
  menu.statsLine2 = `Parries ${game.parries}   Combos ${game.combos}`
  if (ending === 'victory') {
    // VICTORY panel (Victory.tsx): message, two stat rows, SCORE + RANK on the ribbon, REPLAY
    victoryUi.message = 'Midnight comes. The New Year begins!'
    victoryUi.stats1 = `TIME ${mins}:${secs}    HITS TAKEN ${game.hitsTaken}`
    victoryUi.stats2 = `PARRIES ${game.parries}    COMBOS ${game.combos}`
    victoryUi.score = `SCORE ${score()}`
    victoryUi.rank = rank()
    victoryUi.replayHover = false
    victoryUi.replayPress = false
    victoryUi.visible = true
  } else {
    // losses use the GAME OVER panel (GameOver.tsx): title, two tips, the fight stats, RETRY
    const [tip1, tip2] = twoTips()
    overUi.title = ending === 'defeat' ? 'GAME OVER' : 'MIDNIGHT NEVER CAME'
    overUi.tip1 = tip1
    overUi.tip2 = tip2
    overUi.stats = `TIME ${mins}:${secs}    HITS ${game.hitsTaken}    PARRIES ${game.parries}    COMBOS ${game.combos}`
    overUi.retryHover = false
    overUi.retryPress = false
    overUi.visible = true
  }
}

// ---------- game-over camera: a wide shot of the gloating yeti (or Squeak) ----------
// A VirtualCamera `distance` m in front of the winner, `height` m up, looking at a point `lookHeight` m
// above the floor and `side` m to his screen-right, so he stands on the LEFT of the screen and the GAME OVER
// panel (GameOver.tsx, right side) doesn't cover him (owner). Returns the camera position (he faces it).
let endCam: Entity | undefined
let endLook: Entity | undefined

function startEndShot(b: Vector3, distance: number, height: number, lookHeight: number, side: number): Vector3 {
  const cam = Transform.getOrNull(engine.CameraEntity)
  let dir = cam ? Vector3.create(cam.position.x - b.x, 0, cam.position.z - b.z) : Vector3.create(0, 0, -1)
  dir = Vector3.length(dir) > 0.1 ? Vector3.normalize(dir) : Vector3.create(0, 0, -1)
  const inArena = (p: Vector3) => Math.hypot(p.x - C.ARENA_CENTER.x, p.z - C.ARENA_CENTER.z) <= C.ARENA_RADIUS
  let at = Vector3.add(b, Vector3.scale(dir, distance))
  if (!inArena(at)) {
    // he is near the edge on that side: film him from the middle of the platform instead
    const toMid = Vector3.create(C.ARENA_CENTER.x - b.x, 0, C.ARENA_CENTER.z - b.z)
    dir = Vector3.length(toMid) > 0.1 ? Vector3.normalize(toMid) : Vector3.create(0, 0, -1)
    at = Vector3.add(b, Vector3.scale(dir, distance))
  }
  const camPos = Vector3.create(at.x, C.FLOOR_Y + height, at.z)
  const toWinner = Vector3.normalize(Vector3.create(b.x - camPos.x, 0, b.z - camPos.z))
  const screenRight = Vector3.create(toWinner.z, 0, -toWinner.x)
  const lookPos = Vector3.add(Vector3.create(b.x, C.FLOOR_Y + lookHeight, b.z), Vector3.scale(screenRight, side))
  if (!endLook) endLook = engine.addEntity()
  Transform.createOrReplace(endLook, { position: lookPos })
  if (!endCam) endCam = engine.addEntity()
  Transform.createOrReplace(endCam, { position: camPos })
  VirtualCamera.createOrReplace(endCam, {
    lookAtEntity: endLook,
    fov: 60,
    defaultTransition: { transitionMode: VirtualCamera.Transition.Time(1.2) }
  })
  MainCamera.createOrReplace(engine.CameraEntity, { virtualCameraEntity: endCam })
  return camPos
}

function endEndShot() {
  const main = MainCamera.getMutableOrNull(engine.CameraEntity)
  if (main) main.virtualCameraEntity = undefined
  setGloatTarget(undefined)
  freezePlayer(false)
}

// Victory: a wide shot of the player (owner). The camera stands on the far side of the player from the
// yeti (so the bursting suit + fireworks are behind the hero), inside the platform; the hero turns to face
// it and the player is held still until RETRY / REPLAY (resetAll -> endEndShot, heroReset).
function startVictoryShot() {
  const p = playerPos()
  const b = bossPosition()
  const inArena = (q: Vector3) => Math.hypot(q.x - C.ARENA_CENTER.x, q.z - C.ARENA_CENTER.z) <= C.ARENA_RADIUS - 2
  let dir = Vector3.create(p.x - b.x, 0, p.z - b.z)
  dir = Vector3.length(dir) > 0.1 ? Vector3.normalize(dir) : Vector3.create(0, 0, -1)
  let at = Vector3.add(p, Vector3.scale(dir, C.VICTORY_CAM_DISTANCE))
  if (!inArena(at)) {
    // too close to the edge on that side: film from the middle of the platform instead
    const toMid = Vector3.create(C.ARENA_CENTER.x - p.x, 0, C.ARENA_CENTER.z - p.z)
    dir = Vector3.length(toMid) > 0.1 ? Vector3.normalize(toMid) : Vector3.create(0, 0, -1)
    at = Vector3.add(p, Vector3.scale(dir, C.VICTORY_CAM_DISTANCE))
  }
  const camPos = Vector3.create(at.x, C.FLOOR_Y + C.VICTORY_CAM_HEIGHT, at.z)
  if (!endLook) endLook = engine.addEntity()
  // owner: the hero stands on the LEFT of the screen, the VICTORY panel sits on the right (Victory.tsx):
  // the camera looks at a point VICTORY_CAM_SIDE m to the hero's screen-right
  const toHero = Vector3.normalize(Vector3.create(p.x - camPos.x, 0, p.z - camPos.z))
  const screenRight = Vector3.create(toHero.z, 0, -toHero.x)
  Transform.createOrReplace(endLook, { position: Vector3.add(Vector3.create(p.x, p.y + 1.2, p.z), Vector3.scale(screenRight, C.VICTORY_CAM_SIDE)) })
  if (!endCam) endCam = engine.addEntity()
  Transform.createOrReplace(endCam, { position: camPos })
  VirtualCamera.createOrReplace(endCam, {
    lookAtEntity: endLook,
    fov: 55,
    defaultTransition: { transitionMode: VirtualCamera.Transition.Time(1.2) }
  })
  MainCamera.createOrReplace(engine.CameraEntity, { virtualCameraEntity: endCam })
  freezePlayer(true)
  setHeroAim((Math.atan2(camPos.x - p.x, camPos.z - p.z) * 180) / Math.PI) // the hero cheers at the camera
}

function resetAll() {
  bossHudUi.visible = true
  endEndShot()
  cancelAllTimers()
  clearAllFx()
  clearIceWalls()
  clearHudMessages()
  stopFireworks()
  hideAllVfx()
  coreFlame = undefined
  heroReset()
  hideRat()
  resetBoss()
  setBossVisible(true)
  resetPlayer()
  game.time = 0
  game.phaseTime = 0
  game.ratRound = 1
  game.firstFight = false
  game.tutorialStep = 4
}

// ---------- fireworks (victory): vfx_firework bursts above the platform ----------
let fireworksOn = false

function setupFireworks() {}

function startFireworks() {
  fireworksOn = true
  const burst = () => {
    if (!fireworksOn) return
    const at = Vector3.add(bossPosition(), Vector3.create(Math.random() * 16 - 8, 4 + Math.random() * 6, Math.random() * 16 - 8))
    playVfx('firework', at, { scale: 3 + Math.random() * 2, duration: 1.45 })
    // the sounds have a 0.3 s gap each, so not every burst is heard (it would be a wall of noise)
    playSfx('fireworkLaunch')
    after(0.35, () => fireworksOn && playSfx('fireworkExplode'))
    after(0.45, burst)
  }
  burst()
}

function stopFireworks() {
  fireworksOn = false
}

// ---------- cursor: free whenever a panel with buttons is open (owner) ----------
// Start menu (+ How To Play), GAME OVER and VICTORY: the cursor is released so the buttons can be clicked.
// During the fight the game leaves the cursor alone (Decentraland locks it on click as usual).
engine.addSystem(() => {
  const panelOpen = menu.startVisible || overUi.visible || victoryUi.visible
  if (!panelOpen) return
  const lock = PointerLock.getOrNull(engine.CameraEntity)
  if (!lock) PointerLock.createOrReplace(engine.CameraEntity, { isPointerLocked: false })
  else if (lock.isPointerLocked) PointerLock.getMutable(engine.CameraEntity).isPointerLocked = false
})

// ---------- main loop ----------
let howToWas = false
let heartIn = 0
let lastTick = 0
engine.addSystem((dt: number) => {
  // menu buttons (click sounds: the UI files stay Designer-editable, so they are played here)
  if (menu.howToVisible !== howToWas) {
    howToWas = menu.howToVisible
    playSfx('click')
  }
  if (menu.playRequested) {
    playSfx('click')
    menu.playRequested = false
    if (game.phase === Phase.Menu) {
      // fade to black, swap the menu for the arena (yeti + hero appear), fade back in
      fadeThrough(() => {
        if (game.phase !== Phase.Menu) return
        endMenuCamera() // camera and controls back to the player
        refreshAvatarHiding() // re-apply the avatar hide while the screen is black
        menu.startVisible = false
        menu.howToVisible = false
        resetPlayer()
        game.time = 0 // owner: the 5:00 clock starts right after START GAME and runs through the trailer
        setHeroVisible(true)
        setBossVisible(true)
        game.introSeen ? startCountdown() : startIntro()
      })
    }
  }
  if (menu.retryRequested) {
    playSfx('click')
    menu.retryRequested = false
    if (game.phase === Phase.Victory || game.phase === Phase.Defeat || game.phase === Phase.Timeout) {
      menu.resultVisible = false
      overUi.visible = false
      victoryUi.visible = false
      resetAll()
      startCountdown()
    }
  }

  // (owner 2026-11-30: the intro can no longer be skipped - the skip keys were removed. skipStory() is kept,
  // unused, in case it comes back.)

  // tension cues: heartbeat at low health, clock ticks in the last 30 s
  if (isFighting()) {
    if (game.hp > 0 && game.hp <= C.MAX_HP * 0.25) {
      heartIn -= dt
      if (heartIn <= 0) {
        heartIn = 0.95
        playSfx('heartbeat')
      }
    } else heartIn = 0
    const left = Math.ceil(C.TIME_LIMIT - game.time)
    if (left <= 30 && left > 0 && left !== lastTick) {
      lastTick = left
      playSfx('tick', left <= 10 ? 1 : 0.7)
    }
  }
  // the clock to midnight runs from START GAME / RETRY (owner): story, 3-2-1, every fight phase, the rat
  // chase and the rebuild
  // the clock runs during the trailer / story too (owner): first play reaches the 3-2-1 at ~4:30
  const introClock = game.phase === Phase.Intro
  if (isFighting() || game.phase === Phase.Rebuild || introClock || game.phase === Phase.Countdown) {
    game.time += dt
    game.phaseTime += dt
    if (game.time >= C.TIME_LIMIT && (isFighting() || game.phase === Phase.Rebuild)) endFight('timeout')
  }
})
