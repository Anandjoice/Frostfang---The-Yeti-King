import { engine } from '@dcl/sdk/ecs'
import { state as hud } from '../ui/GameHud'
import { state as bossHudUi } from '../ui/BossHud'
import { CINEMATIC_INTRO, MAX_HP, TIME_LIMIT } from './config'
import { CrystalKind, comboCount, phaseHealthFraction } from './boss'
import { playerState } from './player'
import { ratHits, ratMaxHits } from './rat'
import { Phase, game, now } from './state'

// HUD driver: owns the clock and the formatting; the editable UI in src/ui/GameHud.tsx
// only shows the values written here.

const HP_BAR = 756 // px of the hp_fill strip at full health (trough of hp_frame3.png)
const BOSS_BAR = 747 // px of the boss_fill strip at full health (trough of boss_frame2.png)
const METER_BAR = 763 // px of the power fill at full meter (trough of power_frame.png)

let barKind: CrystalKind = 'fist' // whose health the boss bar shows (kept after a win / loss)
let bannerUntil = 0
let tipOverride = ''
let tipUntil = 0

export function showBanner(text: string, seconds: number) {
  hud.bannerText = text
  hud.bannerVisible = true
  bannerUntil = now() + seconds
}

// Ember / character lines shown in the tip bar.
export function showTip(text: string, seconds: number) {
  tipOverride = text
  tipUntil = now() + seconds
}

export function clearHudMessages() {
  bannerUntil = 0
  tipUntil = 0
  hud.bannerVisible = false
  hud.tipVisible = false
}

const TUTORIAL = [
  'Ember: Get close and click to strike - keep clicking for a 4-hit combo!',
  'Ember: Tap E right before he hits to parry!',
  'Ember: Meter full? Press 1 for a Power Hit!'
]

function fmt(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// Each tutorial tip stays at most TUTORIAL_TIP_TIME seconds (owner: remove it once the tutorial is done),
// then the next one shows - even if the player hasn't done that move yet (e.g. never parried).
const TUTORIAL_TIP_TIME = 7
let tutStepShown = -1
let tutShownFor = 0

engine.addSystem((dt: number) => {
  const p = game.phase
  // also during the story and the 3-2-1: the 5:00 clock starts at START GAME (owner)
  // the health + Power Hit bars only from FIGHT! (owner), the timer already during the story and 3-2-1
  hud.barsVisible = p === Phase.P1 || p === Phase.P2 || p === Phase.P3 || p === Phase.P4 || p === Phase.RatChase || p === Phase.Rebuild
  // every dialogue / tip line sits bottom-middle (owner): just above the player + power bars while they show,
  // right at the bottom (like film subtitles) when they don't - cinematic, story, 3-2-1, endings
  // the BossHud action bar shows only together with the health bars (owner): not on the menu, story,
  // cinematic, 3-2-1 or endings (phones never show it - BossHud state.mobile)
  bossHudUi.visible = hud.barsVisible
  hud.tipBottom = hud.barsVisible ? 177 : 40
  // big title text at the TOP (owner: never in the middle, it covered the hero / Yeti): under the yeti bar in
  // the fight, near the top edge when the bars are hidden
  hud.bannerTop = hud.barsVisible ? 150 : 40
  hud.hudVisible = (p === Phase.Intro && !CINEMATIC_INTRO) || p === Phase.Countdown || p === Phase.P1 || p === Phase.P2 || p === Phase.P3 || p === Phase.P4 || p === Phase.RatChase || p === Phase.Rebuild

  if (p === Phase.RatChase) {
    hud.bossName = game.ratRound === 2 ? 'SQUEAK AGAIN?!' : 'SQUEAK?!'
    hud.bossPhase = 'RAT!' // short: it sits in the small plate
    hud.bossFillPx = Math.round((BOSS_BAR * (ratMaxHits() - ratHits())) / ratMaxHits())
  } else {
    hud.bossName =
      p === Phase.P1 || p === Phase.Intro || p === Phase.Countdown ? 'FROSTFANG - THE YETI KING' : 'MEGA FROSTFANG'
    // short: it sits in the small plate. The 2nd rebuild (after Squeak #2) leads into phase 3.
    hud.bossPhase =
      p === Phase.P4 ? 'PHASE 4' : p === Phase.P3 || (p === Phase.Rebuild && game.ratRound === 2) ? 'PHASE 3' : p === Phase.P2 || p === Phase.Rebuild ? 'PHASE 2' : 'PHASE 1'
    // the bar shows the CURRENT phase only: full when it starts, empty when it is cleared. During a rebuild
    // it already shows the next phase (full); after a win / loss it keeps the last phase.
    if (p === Phase.Menu || p === Phase.Intro || p === Phase.Countdown || p === Phase.P1) barKind = 'fist'
    else if (p === Phase.P2 || (p === Phase.Rebuild && game.ratRound === 1)) barKind = 'back'
    else if (p === Phase.P3 || (p === Phase.Rebuild && game.ratRound === 2)) barKind = 'heart'
    else if (p === Phase.P4) barKind = 'core'
    hud.bossFillPx = Math.round(BOSS_BAR * phaseHealthFraction(barKind))
  }

  const hpPct = Math.round((100 * game.hp) / MAX_HP)
  hud.hpText = `${hpPct}%` // shown in the round badge of the health bar
  hud.hpFillPx = Math.max(0, Math.round((HP_BAR * game.hp) / MAX_HP))
  // warm colors that sit well in the red / gold player frame: gold, then orange, then red
  hud.hpColor = hpPct <= 25 ? { r: 1, g: 0.15, b: 0.12, a: 1 } : hpPct <= 50 ? { r: 1, g: 0.45, b: 0.08, a: 1 } : { r: 1, g: 0.72, b: 0.1, a: 1 }

  const combo = comboCount()
  hud.comboText = combo >= 2 ? `COMBO x${combo}` : ''

  const left = TIME_LIMIT - game.time
  hud.timerText = fmt(left)
  hud.timerColor = left <= 30 ? { r: 1, g: 0.25, b: 0.25, a: 1 } : { r: 1, g: 1, b: 1, a: 1 }

  hud.meterFillPx = Math.round(METER_BAR * game.meter)
  if (game.meter >= 1) {
    const pulse = 0.75 + 0.25 * Math.sin(now() * 6)
    hud.meterLabel = 'POWER HIT READY!   PRESS 1'
    hud.meterColor = { r: 1, g: 0.55 * pulse + 0.3, b: 0.1, a: 1 }
  } else {
    hud.meterLabel = `POWER HIT  ${Math.floor(game.meter * 100)}%`
    hud.meterColor = { r: 1, g: 0.55, b: 0.1, a: 1 }
  }

  hud.fireText = playerState.shieldOn ? 'SHIELD UP' : playerState.comboStep > 0 ? `COMBO ${playerState.comboStep}/4` : ''

  if (hud.bannerVisible && now() > bannerUntil) hud.bannerVisible = false

  if (now() < tipUntil) {
    hud.tipText = tipOverride
    hud.tipVisible = true
  } else if (game.firstFight && p === Phase.P1 && game.tutorialStep < TUTORIAL.length) {
    if (tutStepShown !== game.tutorialStep) {
      tutStepShown = game.tutorialStep
      tutShownFor = 0
    }
    tutShownFor += dt
    if (tutShownFor >= TUTORIAL_TIP_TIME) game.tutorialStep++ // time's up: next tip (or tutorial over)
    hud.tipText = TUTORIAL[Math.min(game.tutorialStep, TUTORIAL.length - 1)]
    hud.tipVisible = game.tutorialStep < TUTORIAL.length
  } else hud.tipVisible = false

  hud.flashColor = playerState.flash > 0 ? { r: 1, g: 0.1, b: 0.1, a: 0.28 } : { r: 1, g: 0, b: 0, a: 0 }
})
