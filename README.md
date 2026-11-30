# FROSTFANG: The Yeti King

Beat the Yeti King before midnight to bring in the New Year!

FROSTFANG is a 5-minute boss fight on a frozen mountain peak, made in [Decentraland](https://decentraland.org).
Frostfang the Yeti King rises from the ice to stop the New Year. Break his crystals across four phases, chase
down a sneaky rat named Squeak, and dodge stomps, icicle rain and belly slides. Parry, throw fireballs, and
unleash a Power Hit when your meter is full. Beat him before the clock strikes midnight!

**Play in Decentraland:** _link coming soon_

## The goal of the fight

Break Frostfang before the clock strikes midnight. You have **5:00**.

1. **Phase 1: the fists.** Smash the two ice crystals on his fists.
2. **Squeak!** His suit bursts open and out tumbles a rat. Chase Squeak and hit him 3 times before he escapes
   (you get 25% health back), then the Yeti rebuilds himself bigger.
3. **Phase 2: Mega Frostfang.** Get behind him and break the three crystals on his back.
4. **Squeak again!** Faster this time: 4 hits, 20 seconds, two snowballs at a time.
5. **Phase 3: the heart.** The even bigger Yeti guards his heart crystal. Parry his Belly Slide to crack it open
   for full damage.
6. **Phase 4: the last stand.** His chest is cracked and glowing. Hit it while he throws every attack at you,
   faster than ever.

**Win:** break his chest. Midnight strikes, fireworks, Happy New Year!
**Lose:** your health runs out (every hit takes 25%) or the clock reaches midnight first.

Tips: red on the ice means an attack is coming, so move. Tap shield just before a hit to parry, jump over
shockwave rings, and save your Power Hit for when he is open.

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
- Character voices / dialogue (Ember, Frostfang, the hero, Squeak): generated with [ElevenLabs](https://elevenlabs.io)
- Sound effects (not the voices): built from CC0 recordings on [Freesound.org](https://freesound.org) (see `design/audio-sources.md`)
- Fonts: Luckiest Guy, Fredoka One, Bungee, Nunito (Google Fonts, SIL Open Font License)
- Code written with the help of an AI assistant (Claude)

Made for the GAME OVER 2026 game jam.

## License

Code released under the [MIT License](LICENSE).
