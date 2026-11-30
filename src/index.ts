import {} from '@dcl/sdk/math'
import { engine, SkyboxTime } from '@dcl/sdk/ecs'
import { setupUi } from './ui'
import { setupSnow } from './snow'
import { setupLightBudget } from './light-budget'
import { hideLightBoxes, hideWalls } from './hide-light-boxes'
import { setupGame } from './game/game'

// Time of day, in seconds since midnight. 82800 = 23:00 (night).
// Also set in scene.json (skyboxConfig.fixedTime); this copy makes it work on mobile too.
const NIGHT_TIME = 82800

export function main() {
    // uncomment the line below to initialize UI from src/ui/index.tsx
    setupUi()

    // permanent night on the mountain peak
    SkyboxTime.createOrReplace(engine.RootEntity, { fixedTime: NIGHT_TIME })

    // light snowfall around the player (settings in src/snow.ts)
    setupSnow()

    // keep Light_9 always lit (settings in src/light-budget.ts)
    setupLightBudget()

    // hide the Light_ boxes in play mode (they stay visible in the editor)
    hideLightBoxes()

    // the Walls_ boundary boxes are invisible in play mode but still block the player
    hideWalls()

    // FROSTFANG: the boss fight (all tuning values in src/game/config.ts)
    setupGame()
}
