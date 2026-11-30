/** @jsx ReactEcs.createElement */
import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { engine } from '@dcl/sdk/ecs'
import { state as menu } from './GameMenu'

// FROSTFANG start menu panel (owner's art in assets/Images/ui):
//   menu_frame.png  gold frame with snow + crystal, over a night-purple fill
//   title_yeti.png  the yeti gripping the ice title plate (FROSTFANG on the ice; THE YETI KING below the plate)
//   btn_orange.png  START GAME          btn_purple.png  HOW TO PLAY
// Shown while GameMenu's state.startVisible is true. START GAME sets menu.playRequested
// (src/game/game.ts fades to black, swaps to the arena and fades back in); HOW TO PLAY toggles
// GameMenu's how-to card, which opens to the right of this panel.
// Buttons: START GAME breathes gently while idle; both grow on hover, squash on press and
// spring back on release (eased every frame by the system below). Text: Luckiest Guy titles,
// Fredoka One buttons, 2.5 px dark stroke on the title.
// fadeAlpha is drawn by ScreenFade.tsx (the black START GAME fade).
export interface State {
  fadeAlpha: number // 0 = clear, 1 = black (driven by game.ts)
  startScale: number // current animated scale of START GAME
  howScale: number // current animated scale of HOW TO PLAY
  startHover: boolean
  startPress: boolean
  howHover: boolean
  howPress: boolean
  // button boxes, recomputed every frame from the scales (plain numbers so the UI Designer can draw them)
  startW: number
  startH: number
  startTop: number
  startLeft: number
  startFont: number
  startTint: { r: number; g: number; b: number; a: number }
  howW: number
  howH: number
  howTop: number
  howLeft: number
  howFont: number
  howTint: { r: number; g: number; b: number; a: number }
}
export const state: State = {
  fadeAlpha: 0,
  startScale: 1,
  howScale: 1,
  startHover: false,
  startPress: false,
  howHover: false,
  howPress: false,
  startW: 380,
  startH: 120,
  startTop: 360,
  startLeft: 110,
  startFont: 38,
  startTint: { r: 0.93, g: 0.93, b: 0.93, a: 1 },
  howW: 290,
  howH: 89,
  howTop: 494,
  howLeft: 155,
  howFont: 26,
  howTint: { r: 0.93, g: 0.93, b: 0.93, a: 1 },
}

type UiAction = { state: State; props: Parameters<typeof GameStart>[0]; value?: unknown }

/** @ui-action */
function pressStart({ state }: UiAction) {
  state.startPress = true
  menu.playRequested = true
}

/** @ui-action */
function pressHowTo({ state }: UiAction) {
  state.howPress = true
  menu.howToVisible = !menu.howToVisible
}

const IDLE = { r: 0.93, g: 0.93, b: 0.93, a: 1 } // tint: brighter on hover, darker when pressed
const HOVER = { r: 1, g: 1, b: 1, a: 1 }
const PRESS = { r: 0.78, g: 0.78, b: 0.78, a: 1 }

// ---- button animation: ease each scale toward its target every frame ----
const HOVER_SCALE = 1.07
const PRESS_SCALE = 0.92
let clock = 0
engine.addSystem((dt: number) => {
  clock += dt
  const ease = Math.min(1, dt * 14)
  // idle START GAME breathes a little so it reads as "press me"
  const breathe = 1 + 0.025 * Math.sin(clock * 3.2)
  const startTarget = state.startPress ? PRESS_SCALE : state.startHover ? HOVER_SCALE : breathe
  const howTarget = state.howPress ? PRESS_SCALE : state.howHover ? HOVER_SCALE : 1
  state.startScale += (startTarget - state.startScale) * ease
  state.howScale += (howTarget - state.howScale) * ease
  const ss = state.startScale
  state.startW = 380 * ss
  state.startH = 120 * ss
  state.startTop = 360 - (120 * (ss - 1)) / 2
  state.startLeft = 110 - (380 * (ss - 1)) / 2
  state.startFont = 38 * ss
  state.startTint = state.startPress ? PRESS : state.startHover ? HOVER : IDLE
  const hs = state.howScale
  state.howW = 290 * hs
  state.howH = 89 * hs
  state.howTop = 494 - (89 * (hs - 1)) / 2
  state.howLeft = 155 - (290 * (hs - 1)) / 2
  state.howFont = 26 * hs
  state.howTint = state.howPress ? PRESS : state.howHover ? HOVER : IDLE
})

export function GameStart(props: {}) {
  return (
    <UiEntity uiTransform={{ width: '100%', height: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }}>
      <UiEntity uiTransform={{ width: 600, height: 790, positionType: 'relative', display: menu.startVisible === true ? 'flex' : 'none' }}>
        {/* night-purple fill: covers the whole open area of the frame (checked against the PNG alpha), hidden under its edges */}
        <UiEntity
          uiTransform={{ width: 426, height: 510, positionType: 'absolute', position: { top: 198, left: 88 } }}
          uiBackground={{ color: { r: 0.2, g: 0.09, b: 0.4, a: 0.96 } }}
        />
        {/* gold frame with snow and crystal */}
        <UiEntity
          uiTransform={{ width: 520, height: 640, positionType: 'absolute', position: { top: 150, left: 40 } }}
          uiBackground={{ texture: { src: 'assets/Images/ui/menu_frame.png' }, textureMode: 'stretch' }}
        />
        {/* yeti on the ice title plate */}
        <UiEntity
          uiTransform={{ width: 440, height: 297, positionType: 'absolute', position: { top: 10, left: 80 } }}
          uiBackground={{ texture: { src: 'assets/Images/ui/title_yeti.png' }, textureMode: 'stretch' }}
        />
        {/* title on the ice, subtitle in the purple space below the plate */}
        <Label
          value="FROSTFANG"
          fontSize={56}
          font="serif"
          fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 340, height: 66, positionType: 'absolute', position: { top: 183, left: 133 } }}
        />
        <Label
          value="FROSTFANG"
          fontSize={56}
          font="serif"
          fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 340, height: 66, positionType: 'absolute', position: { top: 175.5, left: 127.5 } }}
        />
        <Label
          value="FROSTFANG"
          fontSize={56}
          font="serif"
          fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 340, height: 66, positionType: 'absolute', position: { top: 175.5, left: 130 } }}
        />
        <Label
          value="FROSTFANG"
          fontSize={56}
          font="serif"
          fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 340, height: 66, positionType: 'absolute', position: { top: 175.5, left: 132.5 } }}
        />
        <Label
          value="FROSTFANG"
          fontSize={56}
          font="serif"
          fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 340, height: 66, positionType: 'absolute', position: { top: 178, left: 127.5 } }}
        />
        <Label
          value="FROSTFANG"
          fontSize={56}
          font="serif"
          fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 340, height: 66, positionType: 'absolute', position: { top: 178, left: 132.5 } }}
        />
        <Label
          value="FROSTFANG"
          fontSize={56}
          font="serif"
          fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 340, height: 66, positionType: 'absolute', position: { top: 180.5, left: 127.5 } }}
        />
        <Label
          value="FROSTFANG"
          fontSize={56}
          font="serif"
          fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 340, height: 66, positionType: 'absolute', position: { top: 180.5, left: 130 } }}
        />
        <Label
          value="FROSTFANG"
          fontSize={56}
          font="serif"
          fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 340, height: 66, positionType: 'absolute', position: { top: 180.5, left: 132.5 } }}
        />
        <Label
          value="FROSTFANG"
          fontSize={56}
          font="serif"
          fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 1, g: 1, b: 1, a: 1 }}
          uiTransform={{ width: 340, height: 66, positionType: 'absolute', position: { top: 178, left: 130 } }}
        />
        <Label
          value="THE YETI KING"
          fontSize={32}
          font="sans-serif"
          fontSrc="assets/fonts/FredokaOne-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 380, height: 44, positionType: 'absolute', position: { top: 294, left: 108 } }}
        />
        <Label
          value="THE YETI KING"
          fontSize={32}
          font="sans-serif"
          fontSrc="assets/fonts/FredokaOne-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 380, height: 44, positionType: 'absolute', position: { top: 294, left: 110 } }}
        />
        <Label
          value="THE YETI KING"
          fontSize={32}
          font="sans-serif"
          fontSrc="assets/fonts/FredokaOne-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 380, height: 44, positionType: 'absolute', position: { top: 294, left: 112 } }}
        />
        <Label
          value="THE YETI KING"
          fontSize={32}
          font="sans-serif"
          fontSrc="assets/fonts/FredokaOne-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 380, height: 44, positionType: 'absolute', position: { top: 296, left: 108 } }}
        />
        <Label
          value="THE YETI KING"
          fontSize={32}
          font="sans-serif"
          fontSrc="assets/fonts/FredokaOne-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 380, height: 44, positionType: 'absolute', position: { top: 296, left: 112 } }}
        />
        <Label
          value="THE YETI KING"
          fontSize={32}
          font="sans-serif"
          fontSrc="assets/fonts/FredokaOne-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 380, height: 44, positionType: 'absolute', position: { top: 298, left: 108 } }}
        />
        <Label
          value="THE YETI KING"
          fontSize={32}
          font="sans-serif"
          fontSrc="assets/fonts/FredokaOne-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 380, height: 44, positionType: 'absolute', position: { top: 298, left: 110 } }}
        />
        <Label
          value="THE YETI KING"
          fontSize={32}
          font="sans-serif"
          fontSrc="assets/fonts/FredokaOne-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 380, height: 44, positionType: 'absolute', position: { top: 298, left: 112 } }}
        />
        <Label
          value="THE YETI KING"
          fontSize={32}
          font="sans-serif"
          fontSrc="assets/fonts/FredokaOne-Regular.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 1, g: 0.82, b: 0.32, a: 1 }}
          uiTransform={{ width: 380, height: 44, positionType: 'absolute', position: { top: 296, left: 110 } }}
        />

        {/* START GAME: 380 x 120 at (110, 360); the system animates these state values around its centre */}
        <UiEntity
          uiTransform={{ width: state.startW, height: state.startH, positionType: 'absolute', position: { top: state.startTop, left: state.startLeft } }}
          uiBackground={{ texture: { src: 'assets/Images/ui/btn_orange.png' }, textureMode: 'stretch', color: state.startTint }}
          onMouseEnter={() => (state.startHover = true)}
          onMouseLeave={() => {
            state.startHover = false
            state.startPress = false
          }}
          onMouseDown={() => pressStart({ state, props })}
          onMouseUp={() => (state.startPress = false)}
        >
            <Label
              value="START GAME"
              fontSize={state.startFont}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.5, g: 0.18, b: 0.02, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: -2.5, left: -2.5 } }}
            />
            <Label
              value="START GAME"
              fontSize={state.startFont}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.5, g: 0.18, b: 0.02, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: -2.5, left: 0 } }}
            />
            <Label
              value="START GAME"
              fontSize={state.startFont}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.5, g: 0.18, b: 0.02, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: -2.5, left: 2.5 } }}
            />
            <Label
              value="START GAME"
              fontSize={state.startFont}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.5, g: 0.18, b: 0.02, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 0, left: -2.5 } }}
            />
            <Label
              value="START GAME"
              fontSize={state.startFont}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.5, g: 0.18, b: 0.02, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 0, left: 2.5 } }}
            />
            <Label
              value="START GAME"
              fontSize={state.startFont}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.5, g: 0.18, b: 0.02, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 2.5, left: -2.5 } }}
            />
            <Label
              value="START GAME"
              fontSize={state.startFont}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.5, g: 0.18, b: 0.02, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 2.5, left: 0 } }}
            />
            <Label
              value="START GAME"
              fontSize={state.startFont}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.5, g: 0.18, b: 0.02, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 2.5, left: 2.5 } }}
            />
            <Label
              value="START GAME"
              fontSize={state.startFont}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 1, g: 1, b: 1, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 0, left: 0 } }}
            />
        </UiEntity>
        {/* HOW TO PLAY: 290 x 89 at (155, 494); the system animates these state values around its centre */}
        <UiEntity
          uiTransform={{ width: state.howW, height: state.howH, positionType: 'absolute', position: { top: state.howTop, left: state.howLeft } }}
          uiBackground={{ texture: { src: 'assets/Images/ui/btn_purple.png' }, textureMode: 'stretch', color: state.howTint }}
          onMouseEnter={() => (state.howHover = true)}
          onMouseLeave={() => {
            state.howHover = false
            state.howPress = false
          }}
          onMouseDown={() => pressHowTo({ state, props })}
          onMouseUp={() => (state.howPress = false)}
        >
            <Label
              value="HOW TO PLAY"
              fontSize={state.howFont}
              font="sans-serif"
              fontSrc="assets/fonts/FredokaOne-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: -2, left: -2 } }}
            />
            <Label
              value="HOW TO PLAY"
              fontSize={state.howFont}
              font="sans-serif"
              fontSrc="assets/fonts/FredokaOne-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: -2, left: 0 } }}
            />
            <Label
              value="HOW TO PLAY"
              fontSize={state.howFont}
              font="sans-serif"
              fontSrc="assets/fonts/FredokaOne-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: -2, left: 2 } }}
            />
            <Label
              value="HOW TO PLAY"
              fontSize={state.howFont}
              font="sans-serif"
              fontSrc="assets/fonts/FredokaOne-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 0, left: -2 } }}
            />
            <Label
              value="HOW TO PLAY"
              fontSize={state.howFont}
              font="sans-serif"
              fontSrc="assets/fonts/FredokaOne-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 0, left: 2 } }}
            />
            <Label
              value="HOW TO PLAY"
              fontSize={state.howFont}
              font="sans-serif"
              fontSrc="assets/fonts/FredokaOne-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 2, left: -2 } }}
            />
            <Label
              value="HOW TO PLAY"
              fontSize={state.howFont}
              font="sans-serif"
              fontSrc="assets/fonts/FredokaOne-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 2, left: 0 } }}
            />
            <Label
              value="HOW TO PLAY"
              fontSize={state.howFont}
              font="sans-serif"
              fontSrc="assets/fonts/FredokaOne-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 2, left: 2 } }}
            />
            <Label
              value="HOW TO PLAY"
              fontSize={state.howFont}
              font="sans-serif"
              fontSrc="assets/fonts/FredokaOne-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 1, g: 1, b: 1, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 0, left: 0 } }}
            />
        </UiEntity>
        <Label
          value="Break his crystals before midnight."
          fontSize={19}
          font="sans-serif"
          fontSrc="assets/fonts/Nunito-Bold.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 400, height: 30, positionType: 'absolute', position: { top: 590, left: 98 } }}
        />
        <Label
          value="Break his crystals before midnight."
          fontSize={19}
          font="sans-serif"
          fontSrc="assets/fonts/Nunito-Bold.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 400, height: 30, positionType: 'absolute', position: { top: 590, left: 100 } }}
        />
        <Label
          value="Break his crystals before midnight."
          fontSize={19}
          font="sans-serif"
          fontSrc="assets/fonts/Nunito-Bold.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 400, height: 30, positionType: 'absolute', position: { top: 590, left: 102 } }}
        />
        <Label
          value="Break his crystals before midnight."
          fontSize={19}
          font="sans-serif"
          fontSrc="assets/fonts/Nunito-Bold.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 400, height: 30, positionType: 'absolute', position: { top: 592, left: 98 } }}
        />
        <Label
          value="Break his crystals before midnight."
          fontSize={19}
          font="sans-serif"
          fontSrc="assets/fonts/Nunito-Bold.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 400, height: 30, positionType: 'absolute', position: { top: 592, left: 102 } }}
        />
        <Label
          value="Break his crystals before midnight."
          fontSize={19}
          font="sans-serif"
          fontSrc="assets/fonts/Nunito-Bold.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 400, height: 30, positionType: 'absolute', position: { top: 594, left: 98 } }}
        />
        <Label
          value="Break his crystals before midnight."
          fontSize={19}
          font="sans-serif"
          fontSrc="assets/fonts/Nunito-Bold.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 400, height: 30, positionType: 'absolute', position: { top: 594, left: 100 } }}
        />
        <Label
          value="Break his crystals before midnight."
          fontSize={19}
          font="sans-serif"
          fontSrc="assets/fonts/Nunito-Bold.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.13, g: 0.06, b: 0.32, a: 1 }}
          uiTransform={{ width: 400, height: 30, positionType: 'absolute', position: { top: 594, left: 102 } }}
        />
        <Label
          value="Break his crystals before midnight."
          fontSize={19}
          font="sans-serif"
          fontSrc="assets/fonts/Nunito-Bold.ttf"
          textAlign="middle-center"
          textWrap="nowrap"
          color={{ r: 0.75, g: 0.92, b: 1, a: 1 }}
          uiTransform={{ width: 400, height: 30, positionType: 'absolute', position: { top: 592, left: 100 } }}
        />
      </UiEntity>
      {/* keeps the panel left of the How to Play card (same widths as GameMenu's row) */}
      <UiEntity uiTransform={{ width: 824, height: 10, display: menu.startVisible === true && menu.howToVisible === true ? 'flex' : 'none' }} />
    </UiEntity>
  )
}

