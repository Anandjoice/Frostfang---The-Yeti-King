/** @jsx ReactEcs.createElement */
import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'

// One ability slot. Style it once here and all four slots in BossHud change.
// cooldownPx = height of the dark overlay: 0 = ready, 110 = fully on cooldown.
export interface State {}
export const state: State = {}

/** @ui-component */
export function AbilitySlot(props: {
  keyLabel?: string
  abilityName?: string
  cooldownPx?: number
}) {
  return
}
