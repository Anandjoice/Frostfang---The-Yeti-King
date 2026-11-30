/** @jsx ReactEcs.createElement */
import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { useInteraction } from './interaction'

// FROSTFANG fight HUD (GDD "UI: menus and HUD"), editable in the Creator Hub UI Designer.
// The game (src/game/hud.ts) writes the values in `state` every frame.
// Boss bar fill: 0-640 px. Power Hit meter fill: 0-300 px.
// Player health bar (0-300 px) sits under the boss bar instead of top-left: the Explorer's minimap and chat cover that corner.
export interface State {
  hudVisible: boolean // timer + tips (from START GAME)
  barsVisible: boolean // yeti bar, player bar, Power Hit bar (from FIGHT!)
  bossName: string
  bossPhase: string
  bossFillPx: number
  hpText: string
  hpFillPx: number
  hpColor: { r: number; g: number; b: number; a: number }
  comboText: string
  timerText: string
  timerColor: { r: number; g: number; b: number; a: number }
  meterFillPx: number
  meterLabel: string
  meterColor: { r: number; g: number; b: number; a: number }
  fireText: string
  tipText: string
  tipVisible: boolean
  tipBottom: number // px from the bottom of the screen (hud.ts: above the bars in the fight, low otherwise)
  bannerText: string
  bannerVisible: boolean
  bannerTop: number // px from the top (hud.ts: under the yeti bar in the fight, higher when it is hidden)
  flashColor: { r: number; g: number; b: number; a: number }
}
export const state: State = {
  hudVisible: false,
  barsVisible: false,
  bossName: 'FROSTFANG - THE YETI KING',
  bossPhase: 'PHASE 1',
  bossFillPx: 747,
  hpText: '100%',
  hpFillPx: 756,
  hpColor: { r: 1, g: 0.72, b: 0.1, a: 1 },
  comboText: '',
  timerText: '5:30',
  timerColor: { r: 1, g: 1, b: 1, a: 1 },
  meterFillPx: 0,
  meterLabel: 'POWER HIT  0%',
  meterColor: { r: 1, g: 0.55, b: 0.1, a: 1 },
  fireText: '',
  tipText: 'Get close and click to strike!',
  tipVisible: false,
  tipBottom: 177,
  bannerText: 'FIGHT!',
  bannerVisible: false,
  bannerTop: 150,
  flashColor: { r: 1, g: 0, b: 0, a: 0 },
}

export function GameHud(props: {}) {
  const bossPanel = useInteraction(
    {
      base: {
        uiTransform: {
          width: 860,
          height: 119, // yeti bar only (player bar is at the bottom)
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-start',
          margin: { top: 20 },
        },
      },
      active: { uiTransform: { display: 'none' } },
    },
    state.barsVisible !== true,
  )
  const timerBox = useInteraction(
    {
      base: {
        uiTransform: { width: 210, height: 112, positionType: 'relative' },
      },
      active: { uiTransform: { display: 'none' } },
    },
    state.hudVisible !== true,
  )
  const playerBar = useInteraction(
    {
      base: {
        // just above the Power Hit bar (owner 2026-11-26: moved down; was bottom 130)
        uiTransform: { width: '100%', height: 104, positionType: 'absolute', position: { bottom: 57, left: 0 }, justifyContent: 'center', alignItems: 'center' },
      },
      active: { uiTransform: { display: 'none' } },
    },
    state.barsVisible !== true,
  )
  const meterPanel = useInteraction(
    {
      base: {
        // at the very bottom of the screen (owner 2026-11-26; was bottom 83). The player bar sits 4 px above it:
        // power bar bottom 10 + 43 height + 4 gap = player bar bottom 57
        uiTransform: { width: '100%', height: 43, positionType: 'absolute', position: { bottom: 10, left: 0 }, justifyContent: 'center', alignItems: 'center' },
      },
      active: { uiTransform: { display: 'none' } },
    },
    state.barsVisible !== true,
  )
  const tipPanel = useInteraction(
    {
      base: {
        uiTransform: {
          width: 1300,
          height: 64,
          alignItems: 'center',
          justifyContent: 'center',
        },
      },
      active: { uiTransform: { display: 'none' } },
    },
    state.tipVisible !== true,
  )
  const banner = useInteraction(
    {
      base: {
        uiTransform: {
          width: 900,
          height: 110,
          alignItems: 'center',
          justifyContent: 'center',
        },
      },
      active: { uiTransform: { display: 'none' } },
    },
    state.bannerVisible !== true,
  )
  return (
    <UiEntity
      uiTransform={{
        width: '100%',
        height: '100%',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
      }}
    >
      <UiEntity {...bossPanel}>
        {/* YETI health bar (owner art assets/Images/ui/hud/boss_frame2.png, 860x119): yeti emblem left,
            thin purple trough x 81-830 / y 69-91, crystal plate on top (x 407-499, y 24-48) with the phase.
            fill = UI color boxes on top of the trough, width state.bossFillPx 0-747 (src/game/hud.ts) */}
        <UiEntity uiTransform={{ width: 860, height: 119, positionType: 'relative' }}>
          <UiEntity
            uiTransform={{ width: 860, height: 119, positionType: 'absolute', position: { top: 0, left: 0 } }}
            uiBackground={{ texture: { src: 'assets/Images/ui/hud/boss_frame2.png' }, textureMode: 'stretch' }}
          />
          {/* fill: plain UI boxes (icy cyan + a light gloss strip on top), no PNG */}
          <UiEntity
            uiTransform={{ width: state.bossFillPx, height: 21, positionType: 'absolute', position: { top: 70, left: 82 }, borderRadius: 4 }}
            uiBackground={{ color: { r: 0.22, g: 0.78, b: 1, a: 1 } }}
          />
          <UiEntity
            uiTransform={{ width: state.bossFillPx, height: 7, positionType: 'absolute', position: { top: 71, left: 82 }, borderRadius: 4 }}
            uiBackground={{ color: { r: 1, g: 1, b: 1, a: 0.35 } }}
          />
          <Label
            value={state.bossPhase}
            fontSize={17}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.04, g: 0.1, b: 0.32, a: 1 }}
            uiTransform={{ width: 92, height: 24, positionType: 'absolute', position: { top: 23, left: 405 } }}
          />
          <Label
            value={state.bossPhase}
            fontSize={17}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.04, g: 0.1, b: 0.32, a: 1 }}
            uiTransform={{ width: 92, height: 24, positionType: 'absolute', position: { top: 23, left: 407 } }}
          />
          <Label
            value={state.bossPhase}
            fontSize={17}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.04, g: 0.1, b: 0.32, a: 1 }}
            uiTransform={{ width: 92, height: 24, positionType: 'absolute', position: { top: 23, left: 409 } }}
          />
          <Label
            value={state.bossPhase}
            fontSize={17}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.04, g: 0.1, b: 0.32, a: 1 }}
            uiTransform={{ width: 92, height: 24, positionType: 'absolute', position: { top: 25, left: 405 } }}
          />
          <Label
            value={state.bossPhase}
            fontSize={17}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.04, g: 0.1, b: 0.32, a: 1 }}
            uiTransform={{ width: 92, height: 24, positionType: 'absolute', position: { top: 25, left: 409 } }}
          />
          <Label
            value={state.bossPhase}
            fontSize={17}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.04, g: 0.1, b: 0.32, a: 1 }}
            uiTransform={{ width: 92, height: 24, positionType: 'absolute', position: { top: 27, left: 405 } }}
          />
          <Label
            value={state.bossPhase}
            fontSize={17}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.04, g: 0.1, b: 0.32, a: 1 }}
            uiTransform={{ width: 92, height: 24, positionType: 'absolute', position: { top: 27, left: 407 } }}
          />
          <Label
            value={state.bossPhase}
            fontSize={17}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.04, g: 0.1, b: 0.32, a: 1 }}
            uiTransform={{ width: 92, height: 24, positionType: 'absolute', position: { top: 27, left: 409 } }}
          />
          <Label
            value={state.bossPhase}
            fontSize={17}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 1, g: 1, b: 1, a: 1 }}
            uiTransform={{ width: 92, height: 24, positionType: 'absolute', position: { top: 25, left: 407 } }}
          />
        </UiEntity>
      </UiEntity>

      {/* midnight timer, top right (owner art assets/Images/ui/hud/timer_frame.png at 70%: 210x95, snowflake
          stopwatch + purple plate x 82-197, y 27-69). MIDNIGHT IN above the plate, time inside it,
          fireText (SHIELD UP / COMBO n/4) under the frame */}
      <UiEntity uiTransform={{ width: 210, height: 112, positionType: 'absolute', position: { top: 20, right: 24 } }}>
        <UiEntity {...timerBox}>
          <UiEntity
            uiTransform={{ width: 210, height: 95, positionType: 'absolute', position: { top: 0, left: 0 } }}
            uiBackground={{ texture: { src: 'assets/Images/ui/hud/timer_frame.png' }, textureMode: 'stretch' }}
          />
          <Label
            value="MIDNIGHT IN"
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
            uiTransform={{ width: 115, height: 16, positionType: 'absolute', position: { top: 4, left: 81 } }}
          />
          <Label
            value="MIDNIGHT IN"
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
            uiTransform={{ width: 115, height: 16, positionType: 'absolute', position: { top: 4, left: 82 } }}
          />
          <Label
            value="MIDNIGHT IN"
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
            uiTransform={{ width: 115, height: 16, positionType: 'absolute', position: { top: 4, left: 83 } }}
          />
          <Label
            value="MIDNIGHT IN"
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
            uiTransform={{ width: 115, height: 16, positionType: 'absolute', position: { top: 6, left: 81 } }}
          />
          <Label
            value="MIDNIGHT IN"
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
            uiTransform={{ width: 115, height: 16, positionType: 'absolute', position: { top: 6, left: 83 } }}
          />
          <Label
            value="MIDNIGHT IN"
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
            uiTransform={{ width: 115, height: 16, positionType: 'absolute', position: { top: 7, left: 81 } }}
          />
          <Label
            value="MIDNIGHT IN"
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
            uiTransform={{ width: 115, height: 16, positionType: 'absolute', position: { top: 7, left: 82 } }}
          />
          <Label
            value="MIDNIGHT IN"
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
            uiTransform={{ width: 115, height: 16, positionType: 'absolute', position: { top: 7, left: 83 } }}
          />
          <Label
            value="MIDNIGHT IN"
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.85, g: 0.8, b: 1, a: 1 }}
            uiTransform={{ width: 115, height: 16, positionType: 'absolute', position: { top: 6, left: 82 } }}
          />
          <Label
            value={state.timerText}
            fontSize={25}
            font="monospace"
            fontSrc="assets/fonts/Bungee-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
            uiTransform={{ width: 115, height: 41, positionType: 'absolute', position: { top: 29, left: 83 } }}
          />
          <Label
            value={state.timerText}
            fontSize={25}
            font="monospace"
            fontSrc="assets/fonts/Bungee-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={state.timerColor}
            uiTransform={{ width: 115, height: 41, positionType: 'absolute', position: { top: 27, left: 82 } }}
          />
          <Label
            value={state.fireText}
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
            uiTransform={{ width: 210, height: 16, positionType: 'absolute', position: { top: 94, left: -1 } }}
          />
          <Label
            value={state.fireText}
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
            uiTransform={{ width: 210, height: 16, positionType: 'absolute', position: { top: 94, left: 0 } }}
          />
          <Label
            value={state.fireText}
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
            uiTransform={{ width: 210, height: 16, positionType: 'absolute', position: { top: 94, left: 1 } }}
          />
          <Label
            value={state.fireText}
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
            uiTransform={{ width: 210, height: 16, positionType: 'absolute', position: { top: 95, left: -1 } }}
          />
          <Label
            value={state.fireText}
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
            uiTransform={{ width: 210, height: 16, positionType: 'absolute', position: { top: 95, left: 1 } }}
          />
          <Label
            value={state.fireText}
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
            uiTransform={{ width: 210, height: 16, positionType: 'absolute', position: { top: 97, left: -1 } }}
          />
          <Label
            value={state.fireText}
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
            uiTransform={{ width: 210, height: 16, positionType: 'absolute', position: { top: 97, left: 0 } }}
          />
          <Label
            value={state.fireText}
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
            uiTransform={{ width: 210, height: 16, positionType: 'absolute', position: { top: 97, left: 1 } }}
          />
          <Label
            value={state.fireText}
            fontSize={12}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 1, g: 0.6, b: 0.15, a: 1 }}
            uiTransform={{ width: 210, height: 16, positionType: 'absolute', position: { top: 95, left: 0 } }}
          />
        </UiEntity>
      </UiEntity>

      <UiEntity uiTransform={{ width: '100%', height: 110, positionType: 'absolute', position: { top: state.bannerTop, left: 0 }, justifyContent: 'center', alignItems: 'center' }}>
        <UiEntity {...banner}>
          <Label
            value={state.bannerText}
            fontSize={46}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.12, g: 0.04, b: 0.22, a: 0.85 }}
            uiTransform={{ width: 860, height: 80, positionType: 'absolute', position: { top: 19, left: 23 } }}
          />
          <Label
            value={state.bannerText}
            fontSize={46}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 1, g: 1, b: 1, a: 1 }}
            uiTransform={{ width: 860, height: 80, positionType: 'absolute', position: { top: 15, left: 20 } }}
          />
        </UiEntity>
      </UiEntity>

      <UiEntity uiTransform={{ width: '100%', height: 64, positionType: 'absolute', position: { bottom: state.tipBottom, left: 0 }, justifyContent: 'center', alignItems: 'center' }}>
        <UiEntity {...tipPanel}>
          {/* drop shadow, then a 2.5 px dark stroke (8 offset copies), then the gold text on top */}
          <Label
            value={state.tipText}
            fontSize={30}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.12, g: 0.04, b: 0.22, a: 0.6 }}
            uiTransform={{ width: 1260, height: 56, positionType: 'absolute', position: { top: 10, left: 23 } }}
          />
          <Label
            value={state.tipText}
            fontSize={30}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.12, g: 0.04, b: 0.22, a: 1 }}
            uiTransform={{ width: 1260, height: 56, positionType: 'absolute', position: { top: 1.5, left: 17.5 } }}
          />
          <Label
            value={state.tipText}
            fontSize={30}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.12, g: 0.04, b: 0.22, a: 1 }}
            uiTransform={{ width: 1260, height: 56, positionType: 'absolute', position: { top: 1.5, left: 20 } }}
          />
          <Label
            value={state.tipText}
            fontSize={30}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.12, g: 0.04, b: 0.22, a: 1 }}
            uiTransform={{ width: 1260, height: 56, positionType: 'absolute', position: { top: 1.5, left: 22.5 } }}
          />
          <Label
            value={state.tipText}
            fontSize={30}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.12, g: 0.04, b: 0.22, a: 1 }}
            uiTransform={{ width: 1260, height: 56, positionType: 'absolute', position: { top: 4, left: 17.5 } }}
          />
          <Label
            value={state.tipText}
            fontSize={30}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.12, g: 0.04, b: 0.22, a: 1 }}
            uiTransform={{ width: 1260, height: 56, positionType: 'absolute', position: { top: 4, left: 22.5 } }}
          />
          <Label
            value={state.tipText}
            fontSize={30}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.12, g: 0.04, b: 0.22, a: 1 }}
            uiTransform={{ width: 1260, height: 56, positionType: 'absolute', position: { top: 6.5, left: 17.5 } }}
          />
          <Label
            value={state.tipText}
            fontSize={30}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.12, g: 0.04, b: 0.22, a: 1 }}
            uiTransform={{ width: 1260, height: 56, positionType: 'absolute', position: { top: 6.5, left: 20 } }}
          />
          <Label
            value={state.tipText}
            fontSize={30}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.12, g: 0.04, b: 0.22, a: 1 }}
            uiTransform={{ width: 1260, height: 56, positionType: 'absolute', position: { top: 6.5, left: 22.5 } }}
          />
          <Label
            value={state.tipText}
            fontSize={30}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 1, g: 1, b: 1, a: 1 }}
            uiTransform={{ width: 1260, height: 56, positionType: 'absolute', position: { top: 4, left: 20 } }}
          />
        </UiEntity>
      </UiEntity>

      {/* PLAYER health bar, bottom centre (owner art assets/Images/ui/hud/hp_frame3.png, 800x104): fire
          plate on top (x 342-455, y 30-54) says PLAYER; thin black trough x 20-778 / y 75-90 with
          UI color-box fill on top, width state.hpFillPx 0-756 (src/game/hud.ts), HP % (state.hpText) over it */}
      <UiEntity {...playerBar}>
        <UiEntity uiTransform={{ width: 800, height: 104, positionType: 'relative' }}>
          <UiEntity
            uiTransform={{ width: 800, height: 104, positionType: 'absolute', position: { top: 0, left: 0 } }}
            uiBackground={{ texture: { src: 'assets/Images/ui/hud/hp_frame3.png' }, textureMode: 'stretch' }}
          />
          {/* fill: plain UI boxes (state.hpColor: gold > 50%, orange > 25%, red below + a gloss strip), no PNG */}
          <UiEntity
            uiTransform={{ width: state.hpFillPx, height: 14, positionType: 'absolute', position: { top: 76, left: 21 }, borderRadius: 3 }}
            uiBackground={{ color: state.hpColor }}
          />
          <UiEntity
            uiTransform={{ width: state.hpFillPx, height: 5, positionType: 'absolute', position: { top: 77, left: 21 }, borderRadius: 3 }}
            uiBackground={{ color: { r: 1, g: 1, b: 1, a: 0.35 } }}
          />
          <Label
            value="PLAYER"
            fontSize={18}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.35, g: 0.05, b: 0.02, a: 1 }}
            uiTransform={{ width: 113, height: 24, positionType: 'absolute', position: { top: 28, left: 340 } }}
          />
          <Label
            value="PLAYER"
            fontSize={18}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.35, g: 0.05, b: 0.02, a: 1 }}
            uiTransform={{ width: 113, height: 24, positionType: 'absolute', position: { top: 28, left: 342 } }}
          />
          <Label
            value="PLAYER"
            fontSize={18}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.35, g: 0.05, b: 0.02, a: 1 }}
            uiTransform={{ width: 113, height: 24, positionType: 'absolute', position: { top: 28, left: 344 } }}
          />
          <Label
            value="PLAYER"
            fontSize={18}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.35, g: 0.05, b: 0.02, a: 1 }}
            uiTransform={{ width: 113, height: 24, positionType: 'absolute', position: { top: 30, left: 340 } }}
          />
          <Label
            value="PLAYER"
            fontSize={18}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.35, g: 0.05, b: 0.02, a: 1 }}
            uiTransform={{ width: 113, height: 24, positionType: 'absolute', position: { top: 30, left: 344 } }}
          />
          <Label
            value="PLAYER"
            fontSize={18}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.35, g: 0.05, b: 0.02, a: 1 }}
            uiTransform={{ width: 113, height: 24, positionType: 'absolute', position: { top: 32, left: 340 } }}
          />
          <Label
            value="PLAYER"
            fontSize={18}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.35, g: 0.05, b: 0.02, a: 1 }}
            uiTransform={{ width: 113, height: 24, positionType: 'absolute', position: { top: 32, left: 342 } }}
          />
          <Label
            value="PLAYER"
            fontSize={18}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.35, g: 0.05, b: 0.02, a: 1 }}
            uiTransform={{ width: 113, height: 24, positionType: 'absolute', position: { top: 32, left: 344 } }}
          />
          <Label
            value="PLAYER"
            fontSize={18}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 1, g: 1, b: 1, a: 1 }}
            uiTransform={{ width: 113, height: 24, positionType: 'absolute', position: { top: 30, left: 342 } }}
          />
          <Label
            value={state.hpText}
            fontSize={12}
            font="monospace"
            fontSrc="assets/fonts/Bungee-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.35, g: 0.05, b: 0.02, a: 1 }}
            uiTransform={{ width: 120, height: 16, positionType: 'absolute', position: { top: 74, left: 339 } }}
          />
          <Label
            value={state.hpText}
            fontSize={12}
            font="monospace"
            fontSrc="assets/fonts/Bungee-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.35, g: 0.05, b: 0.02, a: 1 }}
            uiTransform={{ width: 120, height: 16, positionType: 'absolute', position: { top: 74, left: 340 } }}
          />
          <Label
            value={state.hpText}
            fontSize={12}
            font="monospace"
            fontSrc="assets/fonts/Bungee-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.35, g: 0.05, b: 0.02, a: 1 }}
            uiTransform={{ width: 120, height: 16, positionType: 'absolute', position: { top: 74, left: 341 } }}
          />
          <Label
            value={state.hpText}
            fontSize={12}
            font="monospace"
            fontSrc="assets/fonts/Bungee-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.35, g: 0.05, b: 0.02, a: 1 }}
            uiTransform={{ width: 120, height: 16, positionType: 'absolute', position: { top: 75, left: 339 } }}
          />
          <Label
            value={state.hpText}
            fontSize={12}
            font="monospace"
            fontSrc="assets/fonts/Bungee-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.35, g: 0.05, b: 0.02, a: 1 }}
            uiTransform={{ width: 120, height: 16, positionType: 'absolute', position: { top: 75, left: 341 } }}
          />
          <Label
            value={state.hpText}
            fontSize={12}
            font="monospace"
            fontSrc="assets/fonts/Bungee-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.35, g: 0.05, b: 0.02, a: 1 }}
            uiTransform={{ width: 120, height: 16, positionType: 'absolute', position: { top: 76, left: 339 } }}
          />
          <Label
            value={state.hpText}
            fontSize={12}
            font="monospace"
            fontSrc="assets/fonts/Bungee-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.35, g: 0.05, b: 0.02, a: 1 }}
            uiTransform={{ width: 120, height: 16, positionType: 'absolute', position: { top: 76, left: 340 } }}
          />
          <Label
            value={state.hpText}
            fontSize={12}
            font="monospace"
            fontSrc="assets/fonts/Bungee-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.35, g: 0.05, b: 0.02, a: 1 }}
            uiTransform={{ width: 120, height: 16, positionType: 'absolute', position: { top: 76, left: 341 } }}
          />
          <Label
            value={state.hpText}
            fontSize={12}
            font="monospace"
            fontSrc="assets/fonts/Bungee-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 1, g: 1, b: 1, a: 1 }}
            uiTransform={{ width: 120, height: 16, positionType: 'absolute', position: { top: 75, left: 340 } }}
          />
          <Label
            value={state.comboText}
            fontSize={22}
            font="monospace"
            fontSrc="assets/fonts/Bungee-Regular.ttf"
            textAlign="middle-left"
            textWrap="nowrap"
            color={{ r: 1, g: 0.6, b: 0.15, a: 1 }}
            uiTransform={{ width: 160, height: 36, positionType: 'absolute', position: { top: 62, left: 812 } }}
          />
        </UiEntity>
      </UiEntity>

      {/* POWER HIT bar (owner art assets/Images/ui/hud/power_frame.png, 800x43: gold frame, black trough
          x 17-782 / y 13-28), 2% under the player bar. Fill = UI box, width state.meterFillPx 0-763,
          color state.meterColor (pulses when full); state.meterLabel written inside the bar (src/game/hud.ts) */}
      <UiEntity {...meterPanel}>
        <UiEntity uiTransform={{ width: 800, height: 43, positionType: 'relative' }}>
          <UiEntity
            uiTransform={{ width: 800, height: 43, positionType: 'absolute', position: { top: 0, left: 0 } }}
            uiBackground={{ texture: { src: 'assets/Images/ui/hud/power_frame.png' }, textureMode: 'stretch' }}
          />
          <UiEntity
            uiTransform={{ width: state.meterFillPx, height: 15, positionType: 'absolute', position: { top: 13, left: 18 }, borderRadius: 3 }}
            uiBackground={{ color: state.meterColor }}
          />
          <UiEntity
            uiTransform={{ width: state.meterFillPx, height: 5, positionType: 'absolute', position: { top: 14, left: 18 }, borderRadius: 3 }}
            uiBackground={{ color: { r: 1, g: 1, b: 1, a: 0.35 } }}
          />
          <Label
            value={state.meterLabel}
            fontSize={14}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.25, g: 0.08, b: 0.02, a: 1 }}
            uiTransform={{ width: 765, height: 17, positionType: 'absolute', position: { top: 10.5, left: 15.5 } }}
          />
          <Label
            value={state.meterLabel}
            fontSize={14}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.25, g: 0.08, b: 0.02, a: 1 }}
            uiTransform={{ width: 765, height: 17, positionType: 'absolute', position: { top: 10.5, left: 17 } }}
          />
          <Label
            value={state.meterLabel}
            fontSize={14}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.25, g: 0.08, b: 0.02, a: 1 }}
            uiTransform={{ width: 765, height: 17, positionType: 'absolute', position: { top: 10.5, left: 18.5 } }}
          />
          <Label
            value={state.meterLabel}
            fontSize={14}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.25, g: 0.08, b: 0.02, a: 1 }}
            uiTransform={{ width: 765, height: 17, positionType: 'absolute', position: { top: 12, left: 15.5 } }}
          />
          <Label
            value={state.meterLabel}
            fontSize={14}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.25, g: 0.08, b: 0.02, a: 1 }}
            uiTransform={{ width: 765, height: 17, positionType: 'absolute', position: { top: 12, left: 18.5 } }}
          />
          <Label
            value={state.meterLabel}
            fontSize={14}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.25, g: 0.08, b: 0.02, a: 1 }}
            uiTransform={{ width: 765, height: 17, positionType: 'absolute', position: { top: 13.5, left: 15.5 } }}
          />
          <Label
            value={state.meterLabel}
            fontSize={14}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.25, g: 0.08, b: 0.02, a: 1 }}
            uiTransform={{ width: 765, height: 17, positionType: 'absolute', position: { top: 13.5, left: 17 } }}
          />
          <Label
            value={state.meterLabel}
            fontSize={14}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.25, g: 0.08, b: 0.02, a: 1 }}
            uiTransform={{ width: 765, height: 17, positionType: 'absolute', position: { top: 13.5, left: 18.5 } }}
          />
          <Label
            value={state.meterLabel}
            fontSize={14}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 1, g: 1, b: 1, a: 1 }}
            uiTransform={{ width: 765, height: 17, positionType: 'absolute', position: { top: 12, left: 17 } }}
          />
        </UiEntity>
      </UiEntity>

      <UiEntity
        uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 0, left: 0 } }}
        uiBackground={{ color: state.flashColor }}
      />
    </UiEntity>
  )
}
