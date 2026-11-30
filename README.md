# FROSTFANG: The Yeti King

Beat the Yeti King before midnight to bring in the New Year!

FROSTFANG is a 5-minute boss fight on a frozen mountain peak, made in [Decentraland](https://decentraland.org).
Frostfang the Yeti King rises from the ice to stop the New Year. Break his crystals across four phases, chase
down a sneaky rat named Squeak, and dodge stomps, icicle rain and belly slides. Parry, throw fireballs, and
unleash a Power Hit when your meter is full. Beat him before the clock strikes midnight!

**Play in Decentraland:** _link coming soon_

## Controls

**PC**

| Key | Action |
|---|---|
| Left click | 4-hit combo |
| E | Tap to parry, hold to shield |
| F | Fireball |
| 1 | Power Hit (full meter) |
| Space | Jump |
| Shift | Sprint |

**Mobile:** joystick to move; big sword button to attack; shield button to parry / block; fireball button;
fist button for the Power Hit (lights up when the meter is full); jump button.

## Run it yourself

**With the Creator Hub (recommended):** install the [Creator Hub](https://decentraland.org/download/creator-hub),
import this folder in the **Scenes** tab and press **Preview**.

**With the command line:**

```
npm install
npm run start
```

## Project layout

| Path | What it is |
|---|---|
| `src/game/` | The game: `game.ts` (flow / phases), `boss.ts` (the Yeti AI and attacks), `player.ts`, `hero.ts`, `rat.ts` (Squeak), `cinematic.ts` (intro), `config.ts` (every tunable value) |
| `src/ui/` | Screen UI (React-ECS, editable in the Creator Hub UI Designer) |
| `assets/` | Models, VFX, images, fonts, music, sound effects and voices |
| `sound-design/` | Small Node scripts that built the sound effects and edited some assets (not shipped with the scene) |
| `PROJECT_STATUS.md` | Development log: every feature and fix, and why |

## Credits

- Game design, 3D models & UI art: Anandjoice
- Built with the Decentraland SDK 7 and the Creator Hub
- Music & some sound effects: Decentraland Creator Hub audio library
- Sound effects: built from CC0 recordings on [Freesound.org](https://freesound.org) (see `design/audio-sources.md`)
- Fonts: Luckiest Guy, Fredoka One, Bungee, Nunito (Google Fonts, SIL Open Font License)
- Code written with the help of an AI assistant (Claude)

Made for the GAME OVER 2026 game jam.

## License

Code released under the [MIT License](LICENSE).
