/** @jsx ReactEcs.createElement */
import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { state as start } from './GameStart'

// Black START GAME fade (alpha = GameStart state.fadeAlpha, driven by src/game/game.ts).
// Oversized and offset so it still covers the whole window from inside a ScreenInsetArea,
// and named so it sorts last in index.tsx (drawn on top of every other panel).
export interface State {}
export const state: State = {}

export function ScreenFade(props: {}) {
  return (
    <UiEntity
      uiTransform={{ width: 6000, height: 4000, positionType: 'absolute', position: { top: -1500, left: -2000 }, display: start.fadeAlpha > 0.001 ? 'flex' : 'none' }}
      uiBackground={{ color: { r: 0, g: 0, b: 0, a: start.fadeAlpha } }}
    />
  )
}
