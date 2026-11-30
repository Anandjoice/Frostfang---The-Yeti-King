/** @jsx ReactEcs.createElement */
import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { AbilitySlot } from './AbilitySlot'
import { useInteraction } from './interaction'

/** @ui-action */
function onMouseDown({ state, props, value }: UiAction) {}

type UiAction = { state: State; props: Parameters<typeof BossHud>[0]; value?: unknown }

// In-fight HUD, editable in the Creator Hub UI Designer.
// Game code changes the values in `state` at runtime.
// Bar fills are px widths: boss bar full = 700, player HP full = 360, stamina full = 360.
// Ability cooldown overlays are px heights: 0 = ready, 110 = fully on cooldown.
// Layout: boss panel (top), banner (middle, hidden), player panel + ability bar (bottom),
// timer / damage / combo box (right side).
export interface State {
  visible: boolean // false on VICTORY / GAME OVER (set by src/game/game.ts)
  mobile: boolean // true on phones (src/game/mobile.ts): the key bar is PC-only, phones get icons on the touch buttons
  bossName: string
  bossPhase: string
  bossFillPx: number
  bossHpText: string
  playerName: string
  playerFillPx: number
  playerHpText: string
  staminaFillPx: number
  timerText: string
  damageText: string
  comboText: string
  bannerText: string
  bannerVisible: boolean
  ability1CooldownPx: number
  ability2CooldownPx: number
  ability3CooldownPx: number
  ability4CooldownPx: number
}
export const state: State = {
  visible: true,
  mobile: false,
  bossName: 'THE BOSS',
  bossPhase: 'PHASE 1',
  bossFillPx: 700,
  bossHpText: '5000 / 5000',
  playerName: 'YOU',
  playerFillPx: 360,
  playerHpText: '100 / 100',
  staminaFillPx: 360,
  timerText: '00:00',
  damageText: '0',
  comboText: 'x0',
  bannerText: 'PHASE 2!',
  bannerVisible: false,
  ability1CooldownPx: 0,
  ability2CooldownPx: 0,
  ability3CooldownPx: 0,
  ability4CooldownPx: 0,
}

export function BossHud(props: {}) {
  const banner = useInteraction(
    {
      base: {
        uiTransform: {
          width: 600,
          height: 90,
          justifyContent: 'center',
          alignItems: 'center',
          borderRadius: 14,
          borderWidth: 3,
          borderColor: { r: 1, g: 0.85, b: 0.4, a: 1 },
        },
        uiBackground: { color: { r: 0.25, g: 0.02, b: 0.05, a: 0.85 } },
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
        justifyContent: 'flex-end',
        alignItems: 'center',
        display: state.visible === true && state.mobile !== true ? 'flex' : 'none',
      }}
    >
      <UiEntity
        uiTransform={{
          width: 220,
          height: 78,
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1,
          positionType: 'absolute',
          position: { top: 700, left: 1710 },
        }}
      >
        <UiEntity
          uiTransform={{
            width: 200,
            height: 75,
            opacity: 1,
            borderRadius: 20,
            flexDirection: 'row',
            positionType: 'absolute',
            position: { top: 115, left: 10 },
          }}
          uiBackground={{
            color: { r: 1, g: 1, b: 1, a: 1 },
            texture: { src: 'assets/Images/Smash.png' },
            textureMode: 'stretch',
          }}
          /* @ui-name Container3 */
        />
        <UiEntity
          uiTransform={{
            width: 200,
            height: 76,
            opacity: 1,
            borderRadius: 20,
            flexDirection: 'row',
            positionType: 'absolute',
            position: { top: 195, left: 10 },
          }}
          uiBackground={{
            color: { r: 1, g: 1, b: 1, a: 1 },
            texture: { src: 'assets/Images/Shield.png' },
            textureMode: 'stretch',
          }}
          /* @ui-name Container4 */
        />
        <UiEntity
          uiTransform={{
            width: 200,
            height: 78,
            opacity: 1,
            borderRadius: 20,
            flexDirection: 'row',
            positionType: 'absolute',
            position: { top: 275, left: 10 },
          }}
          uiBackground={{
            color: { r: 1, g: 1, b: 1, a: 1 },
            texture: { src: 'assets/Images/Jump.png' },
            textureMode: 'stretch',
          }}
          /* @ui-name Container5 */
        />
        <UiEntity
          uiTransform={{
            width: 200,
            height: 80,
            opacity: 1,
            borderRadius: 20,
            flexDirection: 'row',
            positionType: 'absolute',
            position: { top: 30, left: 10 },
          }}
          uiBackground={{
            color: { r: 1, g: 1, b: 1, a: 1 },
            texture: { src: 'assets/Images/Fireball.png' },
            textureMode: 'stretch',
          }}
          /* @ui-name Container2 */
        />
      </UiEntity>
    </UiEntity>
  )
}
