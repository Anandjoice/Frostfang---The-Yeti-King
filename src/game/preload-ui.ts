import ReactEcs, { ReactEcsRenderer, UiEntity } from '@dcl/sdk/react-ecs'
import { engine } from '@dcl/sdk/ecs'
import { UI_IMAGES } from './ui-images'

// UI image preloader (owner 2026-11-30: "after publishing, the UI PNGs didn't load; opening again they did").
// The Explorer downloads a UI image the first time something on screen uses it. On a first visit nothing is
// cached, so the start menu / HUD / panels could appear before their art arrived; a second visit had it cached.
// This draws EVERY UI image once, as a 1 x 1 px, almost fully transparent box in the top-left corner, from the
// moment the scene starts - so all of them download during the black load screen (LOAD_BLACK_TIME).
// Its own renderer (addUiRenderer, no size option) so the UI Designer's src/ui/index.tsx is untouched.
// When a UI image is added, regenerate src/game/ui-images.ts (every 'assets/Images/...png' used in src).

export function setupUiPreload() {
  const owner = engine.addEntity()
  ReactEcsRenderer.addUiRenderer(owner, () =>
    ReactEcs.createElement(
      UiEntity,
      { uiTransform: { width: 1, height: 1, positionType: 'absolute', position: { top: 0, left: 0 } } },
      ...UI_IMAGES.map((src) =>
        ReactEcs.createElement(UiEntity, {
          key: src,
          uiTransform: { width: 1, height: 1, positionType: 'absolute', position: { top: 0, left: 0 } },
          uiBackground: { texture: { src }, textureMode: 'stretch', color: { r: 1, g: 1, b: 1, a: 0.01 } }
        })
      )
    )
  )
}
