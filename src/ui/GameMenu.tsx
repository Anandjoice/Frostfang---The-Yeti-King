/** @jsx ReactEcs.createElement */
import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { useInteraction } from './interaction'

// FROSTFANG menus (GDD "Menus"): 3-2-1 countdown, VICTORY results card. HOW TO PLAY is HowToPlay.tsx.
// The start menu panel is GameStart.tsx (it sets playRequested / howToVisible here).
// Editable in the Creator Hub UI Designer. The game (src/game/game.ts) reads the
// playRequested / retryRequested flags and fills in the result texts.
export interface State {
  startVisible: boolean
  howToVisible: boolean
  countdownVisible: boolean
  countdownText: string
  resultVisible: boolean
  resultTitle: string
  resultTitleColor: { r: number; g: number; b: number; a: number }
  resultMessage: string
  statsLine1: string
  statsLine2: string
  scoreLine: string
  rankLine: string
  playRequested: boolean
  retryRequested: boolean
}
export const state: State = {
  startVisible: true,
  howToVisible: false,
  countdownVisible: false,
  countdownText: '3',
  resultVisible: false,
  resultTitle: 'VICTORY',
  resultTitleColor: { r: 1, g: 0.8, b: 0.3, a: 1 },
  resultMessage: 'Fine... happy new year... squeak.',
  statsLine1: 'Time 3:12   Hits taken 1',
  statsLine2: 'Parries 4   Combos 6',
  scoreLine: 'SCORE 7340',
  rankLine: 'RANK: FIRESTARTER',
  playRequested: false,
  retryRequested: false,
}

type UiAction = { state: State; props: Parameters<typeof GameMenu>[0]; value?: unknown }

/** @ui-action */
function pressRetry({ state }: UiAction) {
  state.retryRequested = true
}

export function GameMenu(props: {}) {
  const countdownPanel = useInteraction(
    {
      base: {
        uiTransform: { width: 260, height: 200, alignItems: 'center', justifyContent: 'center' },
      },
      active: { uiTransform: { display: 'none' } },
    },
    state.countdownVisible !== true,
  )
  const resultPanel = useInteraction(
    {
      base: {
        uiTransform: {
          width: 640,
          height: 460,
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 18,
          borderWidth: 3,
          borderColor: { r: 1, g: 0.8, b: 0.3, a: 1 },
        },
        uiBackground: { color: { r: 0.22, g: 0.1, b: 0.38, a: 0.94 } },
      },
      active: { uiTransform: { display: 'none' } },
    },
    state.resultVisible !== true,
  )
  // REPLAY button (owner art btn_replay.png, same as GAME OVER's RETRY): grows on hover, squashes on press
  const retryButton = useInteraction({
    base: {
      uiTransform: { width: 330, height: 89, justifyContent: 'center', alignItems: 'center', margin: { top: 20 } },
      uiBackground: { texture: { src: 'assets/Images/ui/btn_replay.png' }, textureMode: 'stretch', color: { r: 0.93, g: 0.93, b: 0.93, a: 1 } },
    },
    hover: { uiTransform: { width: 353, height: 95 }, uiBackground: { color: { r: 1, g: 1, b: 1, a: 1 } } },
    press: { uiTransform: { width: 304, height: 82 }, uiBackground: { color: { r: 0.78, g: 0.78, b: 0.78, a: 1 } } },
  })
  return (
    <UiEntity
      uiTransform={{ width: '100%', height: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }}
    >
      <UiEntity uiTransform={{ width: 260, height: 200, positionType: 'absolute', position: { top: 300, left: 830 } }}>
        <UiEntity {...countdownPanel}>
          <Label
            value={state.countdownText}
            fontSize={120}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 1, g: 0.8, b: 0.3, a: 1 }}
            uiTransform={{ width: 260, height: 180 }}
          />
        </UiEntity>
      </UiEntity>

      <UiEntity uiTransform={{ width: 640, height: 460, positionType: 'absolute', position: { top: 300, left: 640 } }}>
        <UiEntity {...resultPanel}>
          <Label
            value={state.resultTitle}
            fontSize={60}
            font="serif"
            fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={state.resultTitleColor}
            uiTransform={{ width: 600, height: 80 }}
          />
          <Label
            value={state.resultMessage}
            fontSize={21}
            font="sans-serif"
            fontSrc="assets/fonts/Nunito-Bold.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 1, g: 1, b: 1, a: 1 }}
            uiTransform={{ width: 600, height: 32, margin: { bottom: 14 } }}
          />
          <Label
            value={state.statsLine1}
            fontSize={20}
            font="monospace"
            fontSrc="assets/fonts/Bungee-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.85, g: 0.8, b: 1, a: 1 }}
            uiTransform={{ width: 600, height: 30 }}
          />
          <Label
            value={state.statsLine2}
            fontSize={20}
            font="monospace"
            fontSrc="assets/fonts/Bungee-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 0.85, g: 0.8, b: 1, a: 1 }}
            uiTransform={{ width: 600, height: 30 }}
          />
          <Label
            value={state.scoreLine}
            fontSize={30}
            font="sans-serif"
            fontSrc="assets/fonts/Bungee-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 1, g: 1, b: 1, a: 1 }}
            uiTransform={{ width: 600, height: 42, margin: { top: 10 } }}
          />
          <Label
            value={state.rankLine}
            fontSize={26}
            font="sans-serif"
            fontSrc="assets/fonts/FredokaOne-Regular.ttf"
            textAlign="middle-center"
            textWrap="nowrap"
            color={{ r: 1, g: 0.6, b: 0.15, a: 1 }}
            uiTransform={{ width: 600, height: 36 }}
          />
          <UiEntity {...retryButton} onMouseDown={() => pressRetry({ state, props })}>
            {/* 2.5 px dark-orange stroke (8 offset copies), then the white text */}
            <Label
              value="REPLAY"
              fontSize={38}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.5, g: 0.18, b: 0.02, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: -2.5, left: -2.5 } }}
            />
            <Label
              value="REPLAY"
              fontSize={38}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.5, g: 0.18, b: 0.02, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: -2.5, left: 0 } }}
            />
            <Label
              value="REPLAY"
              fontSize={38}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.5, g: 0.18, b: 0.02, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: -2.5, left: 2.5 } }}
            />
            <Label
              value="REPLAY"
              fontSize={38}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.5, g: 0.18, b: 0.02, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 0, left: -2.5 } }}
            />
            <Label
              value="REPLAY"
              fontSize={38}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.5, g: 0.18, b: 0.02, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 0, left: 2.5 } }}
            />
            <Label
              value="REPLAY"
              fontSize={38}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.5, g: 0.18, b: 0.02, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 2.5, left: -2.5 } }}
            />
            <Label
              value="REPLAY"
              fontSize={38}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.5, g: 0.18, b: 0.02, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 2.5, left: 0 } }}
            />
            <Label
              value="REPLAY"
              fontSize={38}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 0.5, g: 0.18, b: 0.02, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 2.5, left: 2.5 } }}
            />
            <Label
              value="REPLAY"
              fontSize={38}
              font="serif"
              fontSrc="assets/fonts/LuckiestGuy-Regular.ttf"
              textAlign="middle-center"
              textWrap="nowrap"
              color={{ r: 1, g: 1, b: 1, a: 1 }}
              uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 0, left: 0 } }}
            />
          </UiEntity>
        </UiEntity>
      </UiEntity>
    </UiEntity>
  )
}
