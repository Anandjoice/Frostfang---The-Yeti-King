/** @jsx ReactEcs.createElement */
import ReactEcs, { UiEntity, ReactEcsRenderer, ScreenInsetArea } from '@dcl/sdk/react-ecs'
import { BossHud } from './BossHud'
import { GameHud } from './GameHud'
import { GameMenu } from './GameMenu'
import { GameOver } from './GameOver'
import { GameStart } from './GameStart'
import { HowToPlay } from './HowToPlay'
import { ScreenFade } from './ScreenFade'
import { Victory } from './Victory'

export function setupUi() {
  ReactEcsRenderer.setUiRenderer(() => (
    <UiEntity uiTransform={{ width: '100%', height: '100%' }}>
      <ScreenInsetArea>
        <BossHud />
      </ScreenInsetArea>
      <ScreenInsetArea>
        <GameHud />
      </ScreenInsetArea>
      <ScreenInsetArea>
        <GameMenu />
      </ScreenInsetArea>
      <ScreenInsetArea>
        <GameOver />
      </ScreenInsetArea>
      <ScreenInsetArea>
        <GameStart />
      </ScreenInsetArea>
      <ScreenInsetArea>
        <HowToPlay />
      </ScreenInsetArea>
      <ScreenInsetArea>
        <ScreenFade />
      </ScreenInsetArea>
      <ScreenInsetArea>
        <Victory />
      </ScreenInsetArea>
    </UiEntity>
  ))
}
