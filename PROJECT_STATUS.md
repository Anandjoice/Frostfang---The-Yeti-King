# FROSTFANG (BOSSFIGHT scene) - project status and handoff

Read this first in any new AI session. It records what has been built, why, and the owner's
decisions so far. Last updated: 2026-11-29.

## What the game is

**FROSTFANG: The Yeti King** - a ~5-minute single-player boss fight, Decentraland SDK7, built for the
GAME OVER 2026 jam (build phase Nov 24-30, last deploy before Nov 30). Target: World `anandjoice.dcl.eth`
(NOT yet set in scene.json - add `worldConfiguration.name` before publishing).

The owner's design doc is `C:\Users\ANAND\Downloads\FROSTFANG The Yeti King — Game Design Doc.pdf`
(20 pages). The build follows it, with the owner's later changes listed under "Owner decisions" below
(those changes win over the PDF).

Flow (owner-approved 2026-11-26): black 3 s -> fade in -> start menu (fixed camera, no yeti / hero visible) -> START GAME fade -> ~25 s STORY
intro (first play, skippable with E/F/Space) -> 3-2-1 countdown -> Phase 1 (2 fist crystals) -> suit bursts, Squeak #1 chase (hit him 3x, 30 s) -> Mega
Frostfang rebuild (1.3x) -> Phase 2 (3 back crystals) -> Mega suit bursts, Squeak #2 chase (4 hits, 20 s, 20%
faster, two snowballs per throw) -> rebuild -> Phase 3 (heart crystal: reduced damage while locked, full after a
parried Belly Slide) -> Phase 4 (the Yeti ALONE, last stand: cracked glowing chest core, CORE_HP 10; every
attack, 30% faster; NO Squeak in Phase 4 - owner) -> victory / defeat (0 HP) / timeout (5:00) -> RETRY (3-2-1 countdown, skips intro).

## Scene setup

- SDK `@dcl/sdk` 7.33.0. 10x10 parcels (0,0 to 9,9 = 160x160 m). Creator Hub project.
- Arena: `Circle_Platform_DCL.glb` at (80.25, -1, 79.5) scale 100 -> flat disc, radius ~50 m, floor y = 0.42.
  The whole platform is the arena (the yeti chases the player everywhere).
- `scene.json`: `landscapeTerrain: false` (no generated trees/grass), `skyboxConfig.fixedTime: 82800` (23:00 night).
- `src/index.ts` main(): setupUi, SkyboxTime night (mobile copy), setupSnow, setupLightBudget,
  hideLightBoxes, setupGame.
- All static models in the editor have collision (visible mesh collider mask 3).
- Lights: only `Light_9` (white, 25 m above platform centre, range 200) is kept on in play mode by
  `src/light-budget.ts` (MAX_LIGHTS = 1) because the Explorer drops far lights. Fire bowls / Light_ boxes
  are switched off at runtime; `src/hide-light-boxes.ts` hides every entity named `Light_*` in play mode.
- Snow: `src/snow.ts`, emitter follows the player (55 flakes/s, max 400 particles).

## Code map (src/game/)

| File | What it does |
|---|---|
| `config.ts` | EVERY tunable value (damage, timings, sizes, speeds, sword/hero settings). Balance here. |
| `state.ts` | Game state (`game`), Phase enum, `after()` timer scheduler, player helpers (playerPos, airborne). |
| `game.ts` | Director: menu, intro, phases, rat twist, rebuild, endings, score/rank, retry, fireworks. |
| `boss.ts` | Frostfang: model, animations, invisible weak-point crystals, AI (detect -> turn -> walk/run -> attack -> recover), all attacks, Ice Shield. |
| `player.ts` | HP, left-click 4-hit combo, Power Hit (1), F Fireball special, parry/shield (E), damage handling. |
| `hero.ts` | Player costume: hides the avatar (scene-wide AvatarModifierArea, re-applied at load/PLAY/RETRY), parents `DCL_Player_FireBlade.glb` to engine.PlayerEntity, drives its clips; forces 3rd-person camera. |
| `rat.ts` | Squeak: chase AI, snowball (grows smoothly, then thrown), victory payoff. |
| `fx.ts` | Pooled effects: warning discs/lines/cones, stomp wave, popText (TextShape), shatter chips, projectiles, physics falling spikes + ice pieces, eruption spikes. |
| `vfx.ts` | Pooled GLB VFX from `assets/vfx/` (`playVfx(key, pos, opts)`), plays each file's `play` clip. |
| `audio.ts` | Sound: `playSfx(key, volumeScale?, pitch?)` (pooled voices, min gap, random pitch) and `setMusic(key)` (looping tracks, 1.2 s crossfade; undefined = silence). All `global`. |
| `hud.ts` | Writes `src/ui/GameHud.tsx` state every frame; Ember tutorial tips; banner/tip helpers. |
| `arena.ts` | Only leftover ice-wall code (old box walls no longer used). |

UI (`src/ui/`, editable in the Creator Hub UI Designer): `GameStart.tsx` (START MENU panel, owner's art),
`GameHud.tsx` (boss bar, HP bar, timer box, Power Hit meter, frameless banner + tip text, hit flash),
`GameMenu.tsx` (3-2-1 countdown; old result card now unused; owns the menu `state` that game.ts reads),
`Victory.tsx` (VICTORY panel),
`GameOver.tsx` (GAME OVER panel for defeat / timeout),
`BossHud.tsx` (owner's 5-icon action bar, bottom centre row; state.visible flag). `index.tsx` must render BossHud, GameHud,
GameMenu, GameOver, GameStart, HowToPlay and ScreenFade (last) - the Designer regenerates it, so re-check it after Designer edits.

## Assets in use

- Boss `assets/Models/frostfangV2/frostfangV2.glb` (scale 7, Mega 9.1; 18 clips incl. walk, run).
- Rat `assets/Models/squeakV2/squeakV2.glb` (scale 1.4).
- Player costume `assets/Models/DCL_Player_FireBlade/DCL_Player_FireBlade.glb` (owner's final model, from
  Desktop\DCL Boss Fight\New folder; mixamo rig, ~1 m tall -> HERO_SCALE 2, faces +Z, carries a fire-blade
  staff; 20 clips; has its OWN fire shield shown in Shield_Hold / Parry, so vfx_shield_bubble is no longer
  shown while E is held). Used: Idle_Combat, Run, Chase_Run (sprint), Jump, Swing_1/Swing_2/Swing_3_Slam/
  Low_Swing (random per click), Parry, Shield_Hold, Shield_Impact, Hit_Light, Hit_Knockback, Flame_Burst (Power
  Hit), Special animation (F fireball), Surprised, Defeat (death AND timeout), Victory (loops).
  Owner: do NOT use Frozen_Shiver or Victory_Wave. The old hero player_heroV2.glb is no longer used.
- Fireball `assets/Models/Fireball/Fireball_VFX.glb` (0.7 m ball; clips Fireball_Charge, Fireball_Loop,
  Fireball_Impact), one entity in player.ts.
- `DCL_Boss_Fight_Spike.glb` (Icicle Rain drops, Ice Eruption / Cracking Ice spikes rising),
  `DCL_Boss_Fight_Ice_Piece.glb` (physics ice chunks), `DCL_Boss_Shield.glb` (Ice Shield ring, radius 8 m).
- VFX `assets/vfx/vfx_*.glb`: replaced 2026-11-26 by the owner's NEW set (Desktop\DCL Boss Fight\New folder\
  New VFX, same 24 file names; every file now has a `play` clip and all are played). Compared side by side
  with the old set: same visual size, so the game's scales were kept. In use: warning_disc,
  warning_line, warning_cone, impact_star, ground_crack (20x, centred under the yeti), snow_burst,
  frost_breath, roar_wave, energy_charge, suit_explode, snow_swirl (scale 9, at yeti mid-body), hit_spark,
  melt_flame (open heart), parry_ring (shield_bubble no longer shown: the model has its own shield), flame_burst, stun_stars, firework, fire_arrow_trail
  (behind the F fireball).
- Audio `assets/Audio/` (2026-11-26, owner: "use decentraland music and audio clip"): free clips from the official
  Decentraland Creator Hub library (no credit needed), downloaded from builder-items.decentraland.org.
  Music: menu = ambient_1, Phase 1-2 (+ intro / countdown) = sci-fi_adventure_1, both Squeak chases = upbeat_1,
  Phase 3-4 = sci-fi_adventure_2, victory party (6 s after the VICTORY panel) = dance_club_1; silence during the
  victory sequence and after game over. SFX: button-sound (START / HOW TO PLAY / RETRY / REPLAY), explosion (suit
  bursts, Power Hit, fireball impact at pitch 1.2, final suit explode), spikes (eruptSpikes), spawn (portals,
  Mega rebuild, Squeak climbing into the cockpit), heal (+25% after a chase), fireworklaunch/explode (victory),
  bell (HAPPY 2027 = midnight), wingame (VICTORY panel), gameover (defeat / timeout). Music ~15.7 MB total
  (the 5 tracks are 4-6 minutes each); swap or trim them if the scene gets too big.
- Sound kit `assets/Audio/sfx/*.ogg` (32 files, ~0.6 MB, 2026-11-26): built by `sound-design/build-sfx.js` (ffmpeg:
  trim leading silence, layer, varispeed, high-pass, optional compression, peak-normalise, mono Ogg q4) from 38
  CC0 Freesound recordings in `sound-design/src/freesound/` (found via Openverse, licence re-checked on each
  Freesound page; `sound-design` is in .dclignore, so the sources don't ship). Credits: `design/audio-sources.md`
  (CC0: none required). Edit a recipe in build-sfx.js and run `node sound-design/build-sfx.js [names...]`.
  Wired (audio.ts keys): yetiRoar (intro, phase roars, icicle rain, game-over gloat), yetiStep (walk/run timer),
  yetiSlam (every ground impact, punch, eruption punch), yetiWhoosh (punch), iceCrack (Cracking Ice), icicle
  (each falling icicle), crystalHit / crystalBreak, frostBreath, iceShield, bellySlide, squeak (2 variants) /
  squeakLaugh / squeakPanic / squeakStep, snowThrow / snowSplat, swing (3 variants), parry (and a softer one on
  shield block), shieldUp, hurt (2 variants), fireballCast / fireballFly, beep (3-2-1), fightGong (FIGHT!),
  heartbeat (HP <= 25%), tick (last 30 s, louder in the last 10), wind_loop (always on).
  Wind bed replaced 2026-11-26 (owner: "atmosphere sound is weird, make it calm"): the blizzard loop (679941, harsh
  2-6 kHz whistling, -15 LUFS) -> gentle open-plain wind 697217 (CC0), low-pass 2.5 kHz, 24 s seamless loop
  (equal-power crossfade, buildCrossfadeLoop in build-sfx.js), -24 LUFS; WIND_VOLUME 0.3 (~6 dB under the old bed).
  All built clips were checked by waveform/peak measurement only, not by listening.
- Fonts `assets/fonts/` via `fontSrc` (works on SDK 7.31+; mobile shows fallback): Luckiest Guy = titles
  and banners, Fredoka One = buttons/headings/pop-up words, Bungee = numbers, Nunito Bold = small text.
  TODO: add the OFL/Apache licence files next to the fonts.
- Not used any more: `Sword/Blade4.glb` (replaced by the hero's hammer), frostfang/frostfanV1,
  squeak/squeakV1, Fire_Holder braziers.

## Owner decisions (these override the PDF GDD)

- No braziers / fire orbs / melting. Crystals take weapon damage directly.
- CONTROLS (owner 2026-11-26, for mobile): Left click = 4-move combo (SLASH, THRUST, CLEAVE, LEAP STRIKE with a
  2 m lunge). E = Fireball special (below). F tap = parry, F hold = shield. 1 = Power Hit (full meter).
  The owner asked for shield on RIGHT CLICK: not possible (Decentraland has no right-click InputAction - it
  unlocks the camera - and phones have none); owner chose F. Keys are FIREBALL_KEY / SHIELD_KEY in player.ts.
  Mobile buttons (TouchScreenControls on RootEntity, setupPlayer): jump, attack, E, F, 1 shown; 2/3/4 hidden.
- Hero fire shield is 2x its original size (owner): DCL_Player_FireBlade.glb was edited by
  `sound-design/scale-glb-node.js` (node FX_Shield: all 20 animation scale tracks copied and x2, rest scale x2;
  other nodes untouched, checked in a three.js render). Original: sound-design/model-originals/. Re-run the
  script on the original if the owner sends a new model.
- BossHud shield icon (assets/Images/DCL_Icon_2.png) now reads "F SHIELD": the E's bottom bar was painted out
  (owner art, original in sound-design/model-originals/DCL_Icon_2.original.png).
- Health is a percentage (100 HP): normal hit 25%, +25% after the rat chase. Ice Shield does NO damage
  and stays up only ICE_SHIELD_TIME = 2 s (owner: 1-3 s); it just blocks sword hits.
- The yeti chases across the whole platform; walks near, runs when > 16 m; attacks only when in range and
  facing the player.
- Ice Wall box walls removed -> Ice Eruption (line of rising spikes).
- Weak-point crystal blocks are invisible (hits land on the model's own crystals).
- Removed VFX (do not use): vfx_slide_trail, vfx_crystal_burst, vfx_ice_shards, vfx_ice_spikes,
  vfx_shockwave_ring. vfx_fire_arrow_trail is now the F fireball's trail.
- F = Fireball special (2026-11-26): the hero turns to the Yeti and plays "Special animation"; the fireball
  launches at 0.7 s and homes in on his chest. On impact the Yeti loses 5% of his WHOLE health bar
  (FIREBALL_DAMAGE_PCT; not reduced by the locked heart; the Ice Shield still blocks it). 5 s cooldown
  (AI choice, FIREBALL_COOLDOWN). During the rat chase it flies at SQUEAK instead and takes 5% of his bar
  (rat.ts damageRatPercent: 0.05 x RAT_HITS of a bonk; reaching the end = he escapes, like the last bonk).
  It fizzles if the target vanishes mid-flight (portal, Squeak escaped). "Nothing to hit!" if no target.
- Hero animations: Victory only (loops); never Victory_Wave or Frozen_Shiver (timeout plays Defeat).
- Spikes fall one after another with physics; ice chunks burst out the moment the yeti punches the floor.
- Banner and tip text are frameless (text + shadow only; tip text also has a 2.5 px stroke). Timer, meter and boss bar still have frames
  (owner was asked whether to remove those too - not answered yet).
- Moonlight (Sun/Skybox override) was tried and reverted - do not re-add unasked.

## Fixes log

- 2026-11-25: Phase 3 yeti slid off the map and never came back. Cause: `bellySlide()` clamped the
  slide end to radius 13 around the centre, off the slide line, so the "reached end" check never fired.
  Now the slide aims straight at the clamped end (platform radius - 4), stops if it passes it, and a
  per-frame safety net in the boss system clamps him back onto the platform.
- 2026-11-25 (owner request): Portal (`assets/Models/Portal/Portal.glb`, copied from Desktop\DCL Boss
  Fight; vertical swirl disc, clip `PortalLoop`, scale 4 = ~9 m wide, x1.3 for Mega; two pooled copies in
  boss.ts). When a Belly Slide would carry him off the platform, a portal opens at the edge (3 m inside)
  on his slide line during the warning; he slides in, vanishes (no AI, can't be hit), it closes; after
  2.5 s a portal opens on the opposite side, he walks 6 m out toward the middle, it closes, he fights on.
  A parry/stun mid-slide closes the portal. Tunables: PORTAL_* in config.ts.
- 2026-11-25 (owner request): Game over (defeat or timeout) no longer freezes both characters. The yeti
  turns to the player spot and gloats on a loop (taunt, taunt, roar_icicles + roar_wave) until RETRY
  (`celebrate()` in boss.ts; no laugh clip exists). The hero plays Defeat (Frozen_Shiver for timeout until 2026-11-26), then is hidden
  after 1.6 s (`setHeroVisible`, shown again by heroReset on RETRY).
- 2026-11-25 (owner request): new Fist Punch melee attack in all 3 phases (`fistPunch()`): 0.8 s wind-up
  with energy_charge on the right fist, red box 8 x 4 m in front, impact_star, 25% hit, parryable.
  frostfangV2.glb has NO punch clip, so it uses the `snowball_throw` arm swing (config PUNCH_CLIP).
- Ice Shield spike pokes removed; ICE_SHIELD_TIME 5 -> 2 s.
- 2026-11-25 (owner request): Yeti always faces the player when he appears: facePlayerNow() snaps him every
  frame during Menu / Intro / Countdown / Rebuild (Mega), and he leaves the exit portal facing and walking
  toward the player (stops early when within melee range).
- 2026-11-25 (owner request): faster player via AvatarLocomotionSettings in setupPlayer(): jog 11 m/s
  (default 8), Shift sprint (client runSpeed) 16 m/s (default 10); config PLAYER_JOG_SPEED / PLAYER_SPRINT_SPEED.
  Hero plays Chase_Run only above the jog/sprint midpoint. Note: the yeti runs 6.5 m/s, so he is now easy
  to outrun - tune BOSS_RUN_SPEED if that feels too easy.
- 2026-11-25 (owner request): Ember tip text in GameHud.tsx is bigger (fontSize 32, panel 1300 wide) with a
  3 px dark stroke faked by 8 offset copies (SDK UiText has no outline) plus a drop shadow.
- 2026-11-25 (owner request): after the yeti wins (defeat / timeout) he turns to face the camera every frame
  while gloating (boss system, Phase.Defeat / Phase.Timeout).
- 2026-11-25 (owner: "Phase 3 is much tough"): Phase 3 eased - PHASE3_SPEED 1.25 -> 1.1, Belly Slide parry
  window 0.25 -> 0.5 s (SLIDE_PARRY_WINDOW, hitPlayer parryWindow option), HEART_OPEN_TIME 8 -> 10 s,
  HEART_HP 8 -> 6, and while the heart is locked the slide is picked at double chance. All in config.ts.
- 2026-11-25 (owner request): game-over wide shot. On defeat / timeout a VirtualCamera (game.ts
  startEndShot) sits END_CAM_DISTANCE 26 m in front of the yeti, END_CAM_HEIGHT 4 m up, looking at a point
  8 m in front of him near the floor (he sits above the result card), fov 60, 1.2 s blend. If that spot is
  off the platform it films from the platform middle instead. The yeti faces that camera (setGloatTarget).
  RETRY hands the camera back (endEndShot in resetAll).
- 2026-11-25 (owner: "Phase 3 hits do not reduce health", "jump + hit should work"): the heart now ALWAYS
  takes damage - half while locked (HEART_LOCKED_DAMAGE 0.5, cyan number), full while open after a parried
  Belly Slide. Heart hits are measured to his body (flat distance - body radius <= reach), so any swing
  that reaches him counts, also mid-jump. For other crystals, airborne swings ignore height. The
  "LOCKED - parry his slide!" popup is gone; P3 tip text updated.
- UI_ART_PROMPTS.md (scene root): list of all 13 UI pieces + themed image prompts for each.
- 2026-11-25: GameHud.tsx and GameMenu.tsx were found DELETED (with StartScreen/ResultScreen) and an empty
  GameStart.tsx added, probably from the UI Designer; index.tsx only rendered BossHud + GameStart and the
  game no longer built. Owner chose: restore both (recovered from the last build's inline source map) and
  build the new start menu in GameStart.tsx. StartScreen.tsx / ResultScreen.tsx stay deleted (unused).
- 2026-11-25 (owner request): new Start Menu panel in GameStart.tsx from owner art in assets/Images/ui/:
  menu_frame.png (gold frame 520x640 over a night-purple fill), title_yeti.png (yeti on the ice plate,
  440x297, FROSTFANG in Luckiest Guy 56 white + 3 px stroke centred on the ice; THE YETI KING Fredoka 32
  gold in the purple space between the plate and START GAME, owner's placement),
  btn_orange.png = START GAME (Luckiest Guy 38), btn_purple.png = HOW TO PLAY (Fredoka 26), tagline in
  Nunito. Buttons tint brighter on hover / darker on press. It reads/writes GameMenu's state
  (startVisible, playRequested, howToVisible); the how-to card opens to its right via matching spacers.
  The old start card was removed from GameMenu.tsx. Layout checked in an HTML mock, not in-world yet.
- 2026-11-25 (owner requests, start menu polish):
  - Violet fill enlarged to 426x510 at (88,198) with square corners: it covers the frame PNG's whole
    transparent interior (measured from the alpha: x 91-512, y 214-704) and never shows outside the frame.
  - On the start menu NOBODY is on stage: setupGame hides the yeti (setBossVisible(false)) and the hero
    (setHeroVisible(false)). Both appear at the black point of the START GAME fade.
  - START GAME: game.ts fadeThrough() fades a full-screen black ScreenFade (GameStart.tsx, rendered last
    in index.tsx outside ScreenInsetArea; alpha = GameStart state.fadeAlpha) in FADE_TIME 1 s (smoothstep),
    then hides the menu, shows yeti + hero, starts intro / countdown, and fades back in 1 s.
  - Button animation (GameStart.tsx system): START GAME breathes +-2.5% while idle; both buttons ease to
    1.07x on hover, 0.92x on press and spring back on release, plus the tint change. Label text scales
    with the button (positions/fontSize multiplied by the scale). Not verified in-world.
  - GameStart.tsx is generated by a script (explicit Labels for the UI Designer); hand edits are fine.
- 2026-11-25 (owner request): new GAME OVER panel src/ui/GameOver.tsx (owner art in
  assets/Images/ui/gameover/: frame.png - converted from the owner's WebP, purple inside is part of the art -
  yeti_peek.png, ice_plate.png, row_1..3.png; RETRY uses assets/Images/ui/btn_replay.png). Layout from owner ref: yeti gripping the
  top rim, ice plate title (GAME OVER, or MIDNIGHT NEVER CAME at a smaller size on timeout), row 1 + 2 = two
  different random how-to-win tips (TIPS + twoTips() in game.ts), row 3 = TIME / HITS / PARRIES / COMBOS,
  RETRY button with the same idle-breathe / hover / press animation as the start menu. The panel sits low
  on screen (bottom padding 30) so the gloating yeti of the wide end shot stays visible above it.
  game.ts showResults: losses fill GameOver state and show it; VICTORY still uses GameMenu's result card.
  RETRY (GameMenu retryRequested) hides it. index.tsx renders GameOver before ScreenFade. Checked in an
  HTML mock, not in-world.
- 2026-11-25 (owner request): owner's orange button art saved as assets/Images/ui/btn_replay.png is THE
  retry / replay button: GAME OVER's RETRY and the VICTORY card's button (GameMenu.tsx, now labelled REPLAY,
  Luckiest Guy 38 white + 3 px dark-orange stroke, 330x89, grows on hover / squashes on press, tint).
- 2026-11-25: UI Designer could not draw the animated buttons (RETRY was missing, title tiny): it only
  resolves literal numbers and `state.x` values, not local variables like `330 * rs`. Rule for ALL UI files:
  every size / position / fontSize / color the Designer must draw is a literal or a `state` field. The
  animation systems in GameStart.tsx / GameOver.tsx now write state.startW/H/Top/Left/Font/Tint,
  how*, retry*, titleSize each frame; button labels fill their button (width/height 100%).
- 2026-11-25 (owner request): new HOW TO PLAY panel src/ui/HowToPlay.tsx (owner art in
  assets/Images/ui/howto/: frame.png converted from WebP, purple inside is part of the art; icon_attack /
  parry / power / jump / danger / sprint .png). 800x680, opens right of the start panel (spacer 624 +
  panel; GameStart gap now 824) while menu.startVisible && menu.howToVisible. 6 rows as in the owner ref:
  oval icon left, outlined pill row (drawn in UI: radius 32, 2 px lavender border), gold key in Luckiest
  Guy (CLICK, E, 1, SPACE, RED ICE, SHIFT) + Nunito description. Old text how-to card removed from
  GameMenu.tsx. All values literal (Designer-safe). Checked in an HTML mock.
- 2026-11-25: the UI Designer REGENERATES src/ui/index.tsx from the component files in src/ui (one
  ScreenInsetArea each, alphabetical) and dropped the inline ScreenFade. The fade now lives in its own
  src/ui/ScreenFade.tsx (oversized 6000x4000 at -2000/-1500 so it covers the window from inside an inset
  area; sorts last = on top). Keep every UI piece as its own component file.
- 2026-11-25 (owner request): player health bar uses owner art assets/Images/ui/hud/hp_frame.png (converted
  from WebP; hammer emblem, brown trough, round badge) 520x126 + hp_fill.png (red->yellow) drawn ON TOP of the
  opaque trough at (121,49), 34 px high, width = state.hpFillPx 0-306 (hud.ts HP_BAR 306, stretched not
  cropped). Badge shows state.hpText = "NN%" (Bungee 15, dark shadow). hpColor no longer drawn. Combo label
  150 wide beside it. Checked in an HTML mock at 100/50/15%.
- 2026-11-25 (owner request): boss health bar uses owner art assets/Images/ui/hud/boss_frame.png (converted
  from WebP; yeti emblem, purple trough split in thirds by crystal studs = fists / back / heart, blue plate)
  680x168 + boss_fill.png (cyan) drawn ON TOP of the trough at (125,100), 42 high, width state.bossFillPx
  0-414 (hud.ts BOSS_BAR 414). Boss name above the frame (Luckiest Guy 24, 2 px navy stroke); phase in the
  plate (Luckiest Guy 17) - labels shortened to PHASE 1 / 2 / 3 and RAT!. HUD column bossPanel now 330 tall.
- 2026-11-25 (owner request): midnight timer moved to the TOP RIGHT (top 20, right 24) and uses owner art
  assets/Images/ui/hud/timer_frame.png (converted from WebP; snowflake stopwatch + purple plate) 300x135.
  "MIDNIGHT IN" (Fredoka 14, 2 px stroke) just above the plate, state.timerText in Bungee 36 inside the plate
  (x 117-282) with a dark drop shadow and state.timerColor, fireText under the frame. Checked in a mock.
  Then shrunk to 70% on owner request: frame 210x95, time Bungee 25, MIDNIGHT IN / fireText Fredoka 12.
- 2026-11-25 (owner request): BOTH health bars replaced again with new owner art (PNG, no conversion):
  - Yeti: assets/Images/ui/hud/boss_frame2.png at 860x119 (yeti emblem, thin purple trough x 81-830 /
    y 69-91, crystal plate on top x 407-499 / y 24-48 shows state.bossPhase, Luckiest Guy 17, navy stroke).
    boss_fill.png on top of the trough, bossFillPx 0-747 (hud.ts BOSS_BAR 747). Boss NAME no longer shown.
  - Player: assets/Images/ui/hud/hp_frame2.png at 520x103 under it (fire plate x 210-310 / y 26-48 says
    PLAYER; black trough x 16-506 / y 67-87), hp_fill.png on top, hpFillPx 0-488 (HP_BAR 488), state.hpText
    (NN%) in Bungee 13 written over the bar. Combo label beside it. bossPanel 860x230.
  - Older boss_frame.png / hp_frame.png stay in assets but are unused.
- 2026-11-25 (owner request): PLAYER bar moved to the BOTTOM CENTRE (the Power Hit meter's old spot, bottom 80)
  with new art assets/Images/ui/hud/hp_frame3.png 800x104 (fire plate x 342-455 says PLAYER, thin trough
  x 20-778 / y 75-90), hp_fill.png on top, hpFillPx 0-756 (HP_BAR 756), % over the bar (Bungee 12), combo
  label right of the bar. Top HUD column is now only the yeti bar (bossPanel 860x119). (Power Hit meter was
  parked bottom-left until its own art arrived - see the POWER HIT bar entry below.)
- 2026-11-25 (owner request): text stroke thickness is now 2.5 px wherever it was 3 px (Ember tip, FROSTFANG,
  START GAME, GAME OVER title, RETRY, REPLAY). 2 px strokes unchanged.
- 2026-11-25 (owner request): the FILLS inside both health bars are plain UI boxes now, not PNGs: yeti =
  cyan (0.22,0.78,1) box + white 35% gloss strip; player = state.hpColor box (gold > 50%, orange > 25%,
  red below; hud.ts) + gloss strip. Frames are still the owner PNGs. boss_fill.png / hp_fill.png unused.
- 2026-11-25 (owner request): player bar raised ~5% of the screen (owner tried 10%, settled on 5%):
  playerBar bottom 80 -> 130; the Ember tip line moved up with it (bottom 190 -> 250) so they do not overlap.
- 2026-11-25 (owner request): POWER HIT bar = owner art assets/Images/ui/hud/power_frame.png 800x43 (gold frame,
  black trough x 17-782 / y 13-28), bottom centre, 4 px under the player bar (meterPanel bottom 83; owner
  moved it closer step by step from a 20 px gap).
- 2026-11-25 (owner request): SCENE LOAD now starts on a black screen (fade stage 'hold', LOAD_BLACK_TIME 3 s),
  then fades in (FADE_TIME 1 s) to the start menu. On the menu the camera is a fixed VirtualCamera
  (MENU_CAM_POS (80.25, floor+9, 36) looking at MENU_CAM_LOOK (80.25, floor+3, 90), fov 60) and the player
  is frozen (InputModifier disableAll), so the view can't move or rotate. START GAME (black point of its fade)
  calls endMenuCamera(): camera back to the player, InputModifier removed. game.ts startMenuCamera/endMenuCamera.
- 2026-11-25 (owner request): BossHud.tsx (owner's 5-icon action bar) got a state.visible flag (root display);
  game.ts endFight sets it false on VICTORY / DEFEAT / TIMEOUT, resetAll (RETRY / REPLAY) sets it true again.
- 2026-11-25 (owner requests):
  - Ember / Squeak tip text fill is WHITE now (dark 2.5 px stroke + shadow unchanged).
    Then (owner request) tip font changed from Nunito Bold 32 to Fredoka One 30 (all 10 tip labels).
  - No Squeak after the final victory: ratVictory() is no longer called; the late tip is now
    "Ember: Midnight at last! Happy New Year!" (fireworks, hero Victory clips, results unchanged).
  - Phase 3 a bit tougher again: PHASE3_SPEED 1.1 -> 1.18, HEART_HP 6 -> 7, HEART_LOCKED_DAMAGE 0.5 -> 0.4
    (slide parry window 0.5 s and heart open 10 s kept).
  - Squeak rat chase ~15% tougher: RAT_MOVE_EVERY 2.2 -> 1.9, RAT_SPEED 4 -> 4.6 (+0.9 per bonk, was 0.8),
    snowball every 4-5.2 s (was 4.5-6), shorter pauses (peek 1.2 -> 1.0 s, after a bonk 0.6 -> 0.5 s).
- 2026-11-25 (owner request): BossHud.tsx icons are now one flex row (5 x 200x80, 10 px gaps = 1040 wide)
  centred at the very bottom of the screen (root column justifyContent flex-end), instead of absolute
  positions (top 990, lefts 420-1260) that only centred on one screen size. Same order (icons 1, 2, 5, 4, 3)
  and @ui-names. The power bar (bottom 83) sits 3 px above it.
  Then (owner request) Container1 (DCL_Icon_1) removed: 4 icons Container2-5 (icons 2, 5, 4, 3), row 830 wide,
  still centred at the bottom.
- 2026-11-26: the owner moved BossHud themselves in the UI Designer (now a vertical column on the right,
  absolute top 690 / left 1700). With the bottom free: POWER HIT bar moved to the very bottom (meterPanel
  bottom 83 -> 10) and the player bar down with it (playerBar bottom 130 -> 57, keeping the owner's 4 px gap).
  Then (owner) the Ember tip line moved down too: bottom 250 -> 177 (same 16 px gap above the player bar).
- 2026-11-25 (owner request): new VICTORY panel src/ui/Victory.tsx (owner art in assets/Images/ui/victory:
  frame.png converted from WebP - fireworks, snow, purple inside in the art - crown.png, title_plate.png,
  row_1..3.png, ribbon.png (fire badge), btn_replay.png). 680x673, centred. Layout from the owner ref:
  crown over gold "VICTORY!" plate on the top rim (Luckiest Guy 46, 2.5 px brown stroke); rows = message /
  TIME + HITS TAKEN / PARRIES + COMBOS; ribbon: SCORE left, RANK right (Luckiest Guy 18, centred on the red
  band: top 445); REPLAY with the
  breathe / hover / press animation (state-driven, Designer-safe). The reference's Squeak was left out
  (no Squeak after the final victory). game.ts showResults(victory) fills victoryUi and shows it; RETRY /
  REPLAY handler hides it. GameMenu's old result card is no longer shown for anything.
- 2026-11-26 (owner: "jump + click does not hit"): two safety nets, not verified in-world (no code path
  blocked airborne hits before, so the cause is unconfirmed):
  - player.ts: a left click also counts from the press edge of inputSystem.isPressed(IA_POINTER), in case the
    PET_DOWN event is dropped while airborne (nextAttackAt prevents a double swing).
  - boss.ts crystalsInReach: while airborne (playerAirborne(JUMP_CLEARANCE)) EVERY active crystal uses the body
    check (flat distance to his centre - body radius <= reach) and the facing arc is skipped, so a jump attack
    that reaches him always lands (in Phase 2 this also lets a jump attack hit the back crystals from the front).
  (Moving it above the player bar was tried and reverted by the owner.)
  Fill is a UI box (state.meterColor, pulses when full) + gloss strip, width meterFillPx 0-763 (METER_BAR 763).
  Text inside the bar (Luckiest Guy 14, 1.5 px dark stroke): "POWER HIT  NN%" while filling, "POWER HIT READY!
  PRESS 1" when full (hud.ts). Replaces the parked bottom-left meter.
- 2026-11-26 (owner request): new player FireBlade model, F fireball special, new VFX set, Victory only (no
  Victory_Wave), Frozen_Shiver dropped (timeout plays Defeat). Clip override lengths in player.ts updated
  for the new model. boss.ts: fireballAim(), damageBossPercent(). hero.ts: setHeroAim() turns the hero model
  (a child of the player) to a world yaw while casting. The old VFX are backed up only in the AI scratchpad.
  Not verified in-world: hero height/facing, staff-tip launch point, fireball and trail size.
- 2026-11-26 (owner approved the new order): Squeak #2 + Phase 4.
  - state.ts: Phase.P4, game.ratRound (1 | 2). isFighting includes P4.
  - game.ts: burstIntoRat(round, ...) used after phase 1 and phase 2. onRatEscaped -> P2 (round 1) or a second
    Mega rebuild ("I... WILL NOT... THAW!") -> startPhase3() (round 2). Heart broken -> startPhase4(): the suit
    staggers, Squeak appears in the chest (showPilot, parented to bossRoot at PILOT_OFFSET x MEGA_SCALE,
    PILOT_SCALE 2.2, clip pilot_idle; pilot_panic on every hit). Pilot broken -> victory (Squeak panics, then is
    hidden when the suit explodes).
  - rat.ts: round settings RAT2_* (4 hits, 20 s, x1.2 speed, move every 1.6 s, throws every 3-4 s, a second
    snowball 0.4 s after the first); ratMaxHits(); showPilot / pilotPanic; hideRat fully resets the transform.
  - boss.ts: crystal kind 'pilot' (PILOT_HP 10, body hit like the heart, full damage, F fireball works);
    Phase 4 attack mix = punch, slide, stomp, smash, crack, breath, icicles (+ toss / icicles when far);
    PHASE4_SPEED 1.3; idle_angry. Belly Slide parry in P4 only stuns.
  - HUD: "SQUEAK AGAIN?!" for round 2; "MEGA FROSTFANG + SQUEAK" / "PHASE 4"; 2nd rebuild shows PHASE 3.
    The boss bar is still the whole fight's crystal HP (now 42 incl. the pilot).
  - TIME_LIMIT 300 -> 330 (5:30); rank limits +30 s (FIRESTARTER < 240 s, BURNING < 285 s). 2 new GAME OVER tips.
  Not verified in-world: P4 difficulty.
- 2026-11-26 (owner: "why is Squeak in the middle of the yeti, remove this"; chose "Yeti alone in Phase 4"):
  the pilot was removed. The lines above about showPilot / pilotPanic / 'pilot' / PILOT_* are history only:
  - Phase 4 weak point is crystal kind 'core' (CORE_HP 10, CORE_OFFSET = heart spot). startPhase4(): crystal_break,
    then taunt + roar, and melt_flame (scale 5) burns on the chest for the whole phase as the target
    (hideCoreFlame() on victory). HUD: "MEGA FROSTFANG" / "PHASE 4". rat.ts no longer has pilot code.
  - vfx.ts: melt_flame count 2; a reused VFX instance now always cancels its old hide timer.
- 2026-11-26 (owner: roar must match the yeti coming up out of the ground): jaw timings measured from
  frostfangV2.glb (rise 1.77-2.80 s, roar_icicles 0.60-1.90 s, taunt 0.27-1.30 s). The roar sound plays at
  ROAR_AT_RISE 1.65 s (intro + both Mega rebuilds), ROAR_AT_ICICLES 0.5 s (icicle rain, game-over gloat),
  ROAR_AT_TAUNT 0.2 s (phase 3 + phase 4 start). yeti_roar.ogg rebuilt shorter: 1.56 s (one grizzly roar).
- 2026-11-26 (owner: Squeak should run, move faster, a bit tougher): RAT_SPEED 4.6 -> 5.8, per hit 0.9 -> 1.1,
  darts every 1.9 -> 1.5 s (round 2: 1.6 -> 1.25), farther darts 6-16 m, peek pause 1.0 -> 0.6 s, daze after a
  bonk 0.5 -> 0.35 s, snowballs every 3.4-4.4 s (round 2: 2.6-3.4). The run clip plays faster to match
  (speed / RAT_RUN_CLIP_SPEED, max 2x). Round 2 keeps x1.2 speed and 4 hits.

- 2026-11-26 (owner: new 3-2-1 FIGHT sound + a short story before the game):
  - Countdown sounds: cd_3 / cd_2 / cd_1 / cd_fight (build-sfx.js) = the CC0 deep-voice 'Countdown To Fight'
    (Freesound 472853, words at 0.1/1.1/2.0/2.9 s) cut per word, each over a big drum hit (139506, pitch rising),
    FIGHT! over a cinematic impact (559387). audio.ts keys count3/count2/count1/countFight; the old beep and
    fight_gong files are no longer used. The words are assumed to be 3-2-1-fight from the title + timing
    (not listened to) - the owner should confirm by ear.
  - Story intro (startIntro, first play only; RETRY still goes straight to the countdown): menu music keeps
    playing; Ember tells the story in the tip line, banners for big lines: 0.5 s "NEW YEAR'S EVE - 11:55 PM" /
    5 minutes to midnight; 5.5 s someone under the ice doesn't want the New Year; 9 s the yeti rises out of the
    ground (roar at the open jaw) + "NO MORE YEARS. 2026 STAYS. FOREVER."; 13.5 s Frostfang wants to freeze time;
    18 s smash his crystals, E fireball, F blocks; 22.5 s "BEAT HIM BEFORE MIDNIGHT!"; 25 s (STORY_TIME) ->
    startCountdown() -> FIGHT at ~28 s. E / F / Space skips (skipStory: yeti up, countdown). INTRO_TIME removed.

- 2026-11-26 (owner): keys back to E = shield/parry, F = fireball (FIREBALL_KEY / SHIELD_KEY in player.ts, all texts,
  How To Play, original E SHIELD icon restored). Countdown voice removed: cd_* are now drum + tom (rising) and a
  whoosh-boom FIGHT (118934, CC0). Victory camera done (below).
- 2026-11-26 (owner): the player is frozen (InputModifier disableAll, freezePlayer() in game.ts) during the story
  text and the 3-2-1; controls come back at FIGHT!, which is also when the timer starts. TIME_LIMIT back to
  300 (5:00, owner said 5 min; ranks back to FIRESTARTER < 210 s, BURNING < 255 s). The HUD shows during 3-2-1
  with the full 5:00 (game.time reset in startCountdown).
- 2026-11-26 (owner): VICTORY wide shot of the player - startVictoryShot() when the hero starts Victory (2.5 s
  after the win): VirtualCamera VICTORY_CAM_DISTANCE 11 m from the player on the far side from the yeti
  (falls back to the platform-centre side near the edge), VICTORY_CAM_HEIGHT 3.5 m, fov 55, looking at the
  player's chest; the hero turns to face it (setHeroAim) and the player is frozen until RETRY/REPLAY
  (resetAll -> endEndShot unfreezes, heroReset clears the aim).

- 2026-11-26 (owner: the hero sometimes drifts without the run animation). Three causes fixed:
  - hero.ts speed: the player position does not update every frame, so the per-frame speed dropped to 0 and the
    hero flickered to Idle while moving. Now measured across position updates (smoothed), stopped only after
    0.2 s with no movement.
  - One-shot actions blocked locomotion for their full clip (swings up to 1.07 s, hits, Flame_Burst, Special).
    heroAction(clip, seconds, keepSeconds): after keepSeconds, moving (> 1.5 m/s) ends the action and the hero
    runs (swings 0.45, parry 0.3, shield impact / hit light 0.25, knockback 0.6, Flame_Burst 0.8, fireball cast
    FIREBALL_RELEASE + 0.2, Surprised 0.6). Standing still, actions play in full as before.
  - Shield_Hold has no leg motion: the player is now rooted while the shield is up (InputModifier walk/jog/run/
    jump disabled in setShield; camera still turns; removed when the shield drops). Small design change - easy
    to revert in player.ts setShield.

- 2026-11-29 (owner: "character glitch on the land before the game starts", check the Yeti / Squeak flow). Code
  review only, NOT verified in-world (Explorer MCP not connected). Backup of src before the change:
  Desktop\DCL Folder\BOSSFIGHT_backups\src-2026-11-29.
  - Start menu glitch, two causes: (1) the scene.json spawn point (x 71-74, z 53-56) is right in the middle of the
    menu camera's shot and its y -0.03 is 0.45 m BELOW the ice (floor 0.42), so the avatar spawned inside the
    platform; (2) hero.ts re-created the avatar-hiding area at 6 s, when the menu is already on screen, and
    deleting that area shows the real avatar for a moment. Now: during the 3 s black load the player is moved to
    MENU_PLAYER_POS (80.25, floor, 40), straight under the menu camera and out of its shot (game.ts setupGame,
    player.ts movePlayerToMenuSpot, at 0.5 / 1.5 / 2.5 s); the hide area is re-applied at 1 s and 2.5 s (still
    black) and at the black point of START GAME only - no longer at the 3-2-1 / RETRY (screen visible then).
    The owner then set the spawn point y to 0.45 in the Creator Hub (checked in scene.json: on the ice now).
  - Yeti attacks that were still winding up when a phase was cleared (smash, punch, icicles, eruption, breath,
    cracking ice, shield) still landed during the Squeak chase / the next phase, and an unfinished Belly Slide or
    stomp ring carried over into the next phase. boss.ts: attack timers now use later(); cancelBossAttacks()
    (called when a phase is cleared and in resetBoss) cancels them and clears waves, slide, portals, ice shield.
  - A fireball that broke the last crystal of a phase played hit_react over suit_burst / crystal_break (the suit
    burst animation was cut). Fixed in damageBossPercent.
  - Losing (0 HP or timeout) during a Squeak chase: Squeak kept running and throwing behind the GAME OVER panel
    while the camera filmed the empty spot of the hidden yeti. Now Squeak stops, laughs, faces a closer camera
    (RAT_END_CAM_DISTANCE 9 m, height 2.5 m) and loops party_cheer until RETRY (rat.ts ratGloat). Losing during the
    1.5 s suit burst no longer spawns Squeak; losing during a rebuild before the suit is back brings the yeti up
    to gloat.
  - Flow checked in code and unchanged: Phase 1 (both fists) -> Squeak #1 -> Mega rebuild -> Phase 2 (3 back
    crystals) -> Squeak #2 -> rebuild -> Phase 3 (heart) -> Phase 4 (core) -> victory. Squeak only appears when
    every crystal of phase 1 / phase 2 is broken.

- 2026-11-29 (owner): Walls_1 ... Walls_22 (box walls 15 x 30 m around the platform edge, collider mask 3) are
  invisible in play mode: src/hide-light-boxes.ts hideWalls() (called in main) removes their MeshRenderer and
  hides them, but KEEPS the MeshCollider so they still stop the player. Still visible in the editor.
  Any entity named "Walls_*" is covered. Not verified in-world.

- 2026-11-29 (owner: "move the player camera back 20%" / "zoom out the player camera"). A scene can't change the
  distance of Decentraland's own 3rd-person camera, so src/game/followcam.ts adds the game's own follow camera:
  a VirtualCamera CAM_DISTANCE 5.5 m behind a pivot CAM_PIVOT_HEIGHT 1.8 m above the player (DCL's default is
  estimated at ~4.5 m, not measured), mouse look from PrimaryPointerInfo.screenDelta while the cursor is locked
  (click re-locks after Esc / right-click), CAM_SENSITIVITY 0.2 deg/px, pitch -20..60. Active in Intro,
  Countdown, P1-P4, RatChase, Rebuild only; the menu / game-over / victory shots take over as before. It starts
  looking toward the yeti. Swings aim along it (player.ts cameraForward). Desktop / web only (phones: no mouse
  delta, and they show the real avatar under a VirtualCamera). Switch off with FOLLOW_CAM = false in config.ts.
  NOT verified in-world. Risks to check in Play: does W walk the way the camera looks? does mouse turning feel
  right? does the camera clip into the Yeti? If any is bad, set FOLLOW_CAM = false.
  Owner then chose to keep Decentraland's normal camera: FOLLOW_CAM = false (code kept, switched off).
  Later the same day (owner: "zoom out, players can't see the yeti") it was switched back ON, farther:
  CAM_DISTANCE 7, CAM_PIVOT_HEIGHT 2.2, CAM_PITCH_DEFAULT 8, CAM_PITCH_MIN -30 (look up at the giant).
- 2026-11-29 (owner): Phase 3 + 4 Yeti bigger: FINAL_SCALE = BOSS_SCALE x 1.6 (11.2; Phase 2 stays MEGA_SCALE
  9.1). game.ts resetBossForMega(newScale): round 1 -> MEGA, round 2 -> FINAL. Effects that used MEGA_SCALE now
  use boss.ts bossScale() (suit burst #2, snow swirl, roar wave, core flame, victory explosion). His reach, melee
  range, collider, attacks and portal grow with his scale automatically. Not verified in-world.

- 2026-11-29 (owner: when the yeti spawns he shows, vanishes, then rises). Showing him and starting 'rise' in
  the same frame drew one frame of his standing pose before the clip put him under the ice. boss.ts
  riseFromGround(seconds): shrinks the body to 0.001, shows him, starts 'rise', restores his size after
  RISE_HIDE 0.2 s. Used for the story rise (game.ts startIntro, 9 s) and both Mega rebuilds (resetBossForMega).
  Not verified in-world; if a flash remains, raise RISE_HIDE (the clip has him under the floor until ~1.7 s).

- 2026-11-29 (owner: "Phase 3 bar hasn't finished and it already says PHASE 4"). The boss bar was the whole
  fight's crystal HP (42 incl. the Phase 4 core), so it still had ~24% left when the heart broke. Now it shows
  the CURRENT phase only (boss.ts phaseHealthFraction, hud.ts barKind): full when a phase starts, empty when it
  is cleared; during a rebuild it already shows the next phase full; after a win / loss it keeps the last phase.
  The crystal studs in boss_frame2.png no longer mark thirds - just decoration now.

- 2026-11-29 (owner: "remove that dot on the screen", assumed = the centre crosshair). player.ts setupPlayer:
  TouchScreenControls hideCrosshair: true. Per the SDK docs this hides it on PHONES; the desktop Explorer's
  crosshair has no documented scene switch, so it may stay on desktop. Not verified.

- 2026-11-29 (owner requests):
  - The 5:00 clock now starts right after START GAME (black point of the fade; RETRY: at the 3-2-1) and runs
    through the story and the 3-2-1 too; the HUD (with the timer) shows during the story. game.ts: game.time
    reset only at START GAME / in resetAll; the clock runs in Intro + Countdown; timeout only fires in a fight.
    NOTE: ranks (FIRESTARTER < 210 s, BURNING < 255 s) and score per second were tuned for a clock that started at
    FIGHT; on the first play the ~28 s story + countdown now count. Not changed - owner to decide.
  - VICTORY: closer shot (VICTORY_CAM_DISTANCE 11 -> 6 m, height 3.5 -> 2.2 m) looking VICTORY_CAM_SIDE 2.6 m to
    the hero's screen-right, so the hero is on the LEFT; Victory.tsx panel moved to the RIGHT (root alignItems
    flex-end, padding right 120).
  - GAME OVER (defeat / timeout): then changed again (owner chose "Yeti left, panel right", like VICTORY):
    GameOver.tsx root alignItems flex-end + padding right 120; game.ts startEndShot(b, distance, height,
    lookHeight, side) looks `side` m to the winner's screen-right so he stands on the LEFT: yeti END_CAM_DISTANCE
    26 -> 18 m, END_CAM_LOOK_HEIGHT 3, END_CAM_SIDE 8; Squeak (loss during a chase) RAT_END_CAM_SIDE 3, look 0.7 m.
    The hero still vanishes 1.6 s after the loss (Defeat clip first).
  - Health bars (owner): the yeti bar, player bar and Power Hit bar appear only at FIGHT! (new GameHud state
    barsVisible, set in hud.ts for P1-P4 / RatChase / Rebuild); the timer box keeps hudVisible (story + 3-2-1 too).
  - Tutorial tips (owner: "once the tutorial is done remove this text"): each Ember tutorial tip (strike / parry /
    Power Hit) used to stay until the player did that move, so "Tap E right before he hits to parry!" could stay all
    of Phase 1. hud.ts: each tip now shows at most TUTORIAL_TIP_TIME 7 s, then the next one; after the 3rd the
    tip line is empty (doing the move still skips ahead early).
  - Cursor (owner: "when any UI is there, the cursor appears"): game.ts system releases PointerLock every frame
    it is locked while the start menu / How To Play, GAME OVER or VICTORY panel is open. In the fight the cursor is
    left to Decentraland (after RETRY one click re-locks it).
  Not verified in-world.

- 2026-11-30 TEST (owner: "cinematic instead of the text intro, 30 s, testing only"): src/game/cinematic.ts,
  switch CINEMATIC_INTRO in config.ts (false = old text story, unchanged). Backup before it:
  Desktop\DCL Folder\BOSSFIGHT_backups\src-2026-11-30-before-cinematic. 8 VirtualCamera shots (two camera entities
  used in turn so the client blends / cuts; drift via Tween Move), positions relative to PLAYER_START and
  ARENA_CENTER: wide arena drift -> hero close-up (ice cracks, Surprised) -> low shot, Yeti rises + roar + roar_wave
  -> face close-up, taunt, "NO MORE YEARS..." -> side shot, boss.ts cinematicGroundPunch() (visual only) ->
  over-the-shoulder, hero Flame_Burst + flame ring -> wide two-shot, title + "BEAT HIM BEFORE MIDNIGHT!" -> swing
  behind the hero -> 3-2-1. Ember's lines are subtitles in the tip line (no voice audio). Hero faces the Yeti
  (setHeroAim) throughout. First play only, skip with Space / E / F (skipStory also restores the Yeti's size and
  the hero's aim). The 5:00 clock and HUD timer wait until the cinematic ends. Not verified in-world: every
  shot's framing needs checking in Play.

- 2026-11-30 voice lines (owner generated 9 clips, originals in Desktop\DCL Boss Fight\Dialogues) copied to
  assets/Audio/voice/vo_*.mp3 (mono 128 kbps MP3, used as-is: ffmpeg is no longer on this PC, so no trimming /
  loudness pass). Lengths: ember_1 4.1, ember_2 1.7, ember_3 2.7, yeti_1 7.1, yeti_2 2.4, yeti_3 2.1, hero_1 3.4,
  hero_2 1.7, squeak_1 2.6 s. audio.ts: SFX keys voEmber1..voSqueak1, playVoice(key, seconds) dips the music to
  35% while a line plays, stopVoices() (skip). Cinematic retimed around them: 31.5 s (yeti_1 is 7.1 s, planned 3.5).
  In the fight: Squeak #1 "You'll never catch me" when the first chase starts; "Now I am even BIGGER" 5.6 s into the
  first rebuild (banner moved with it); "Happy New Year" with HAPPY 2027; "Stay... frozen" 0.9 s into a loss when
  the yeti gloats (not when Squeak wins). Subtitles stay. Not heard in-world. itch.io AI disclosure: "Sounds" now
  applies if the voices are AI-generated.
- 2026-11-30 (owner: "keep the hero / Yeti exactly in the middle of the screen", "victory very near", "Yeti very
  near"): cinematic shots are now built at each cut from the hero's REAL position (playerPos) and aim straight at
  the middle of the subject from his own front / side line (no sideways offsets): hero close-ups from the front
  at chest height, Yeti shots on his front line / side at his mid height, two-shots centred between them.
  VICTORY camera 6 -> 2.8 m, height 1.5, side 1.2 (hero still left, panel right). GAME OVER camera now scales with
  the yeti's size: distance 0.95 x bossScale (6.7 m in phase 1, 10.6 m at FINAL_SCALE), height 0.45x, look 0.5x,
  side 0.44x (yeti left, panel right); Squeak's end shot 9 -> 3.2 m. Not verified in-world.
- 2026-11-30 (owner feedback on the cinematic):
  - Two-shots (shot 1 wide, shot 7) are now straight side-on to the hero-Yeti line, looking at the midpoint at 3 m,
    so both stand symmetric around the screen centre.
  - Victory / game over "a bit back": VICTORY 2.8 -> 4 m (side 1.7); yeti END_CAM_DISTANCE 0.95 -> 1.3 x scale
    (side 0.6x); Squeak 3.2 -> 4.5 m (side 2).
  - All dialogue is a bottom-middle subtitle (tip line): Frostfang's cinematic line, "Now I am even BIGGER",
    "Stay... frozen", "Happy New Year" and Squeak's line moved from banners to the tip line (banners stay for titles:
    NEW YEAR'S EVE, FROSTFANG: THE YETI KING, FIGHT!, HAPPY 2027...). GameHud state.tipBottom: 177 above the bars in
    the fight, 40 (film-subtitle height) when the bars are hidden. Squeak #1: his line first, Ember's tip at 3.4 s.
  - Sound sync: the first ice crack happened at the Yeti spot, behind the close-up camera (heard, not seen) - now
    in front of the hero, in the shot; the second crack moved after the cut to the rise shot (8.3 s; rise 8.6,
    roar 8.6 + ROAR_AT_RISE); the fire boom now plays with the flame ring, not at the start of the clip; title gets
    the whoosh-boom (countFight), the swing back a whoosh. audio.ts: every clip starts once silently (volume 0)
    at load, so its first real play isn't delayed by loading. Voice files may have silence at their start
    (not trimmed: no ffmpeg on this PC). Not verified in-world.
- 2026-11-30 (owner screenshots, cinematic round 2): shot 1 now drifts in from the hero's FRONT (16 m -> 8 m ahead,
  8 -> 3.2 m up) centred on him; shot 4 (his line) pulled back to 9.5 -> 8.2 m in front at 0.6x his height, looking
  at his middle: whole body + face; shots 5 (punch) and 7 (title) are side-on two-shots from the hero's RIGHT,
  aimed at the midpoint: hero on the left half, Yeti on the right half. Banners (titles) moved from the middle of
  the screen to the top: GameHud state.bannerTop = 150 under the yeti bar in the fight, 40 when the bars are hidden.
- 2026-11-30 (owner screenshot: first shot showed only rocks, no hero): shot 1 was built in the same frame as the
  teleport to PLAYER_START, so it aimed at the menu waiting spot (MENU_PLAYER_POS, arena edge). cinematic.ts hero()
  now returns PLAYER_START until the player is within 3 m of it.
- 2026-11-30 (owner: "shield not visible from behind, weapon fire not visible", "shadows for player, yeti, Squeak"):
  - The Explorer culls back faces on every scene GLB whatever `doubleSided` says (add-3d-models / optimize-scene
    skills), so the hero's flat transparent FX (FX_Shield, FX_Fire meshes) vanished from the back.
    sound-design/double-side-glb.js adds a reversed-winding copy of every triangle (same vertices: skinning and
    clips unchanged; +328 triangles). Applied to DCL_Player_FireBlade.glb; input backed up as
    sound-design/model-originals/DCL_Player_FireBlade.before-doublesided.glb. Re-run it if the model is replaced.
  - Blob shadows (real shadows only come from spot lights, max 3, gone past ~20 m): assets/Models/BlobShadow/
    blob_shadow.glb (1 x 1 m up-facing quad, soft black radial alpha, built by sound-design/make-blob-shadow.js).
    src/game/shadows.ts: Yeti = child of the boss body (0.6 model units wide, grows with Mega / Final, hides with
    him), Squeak = child of the rat (0.75 units), hero = follows the player on the floor, 1.4 m, shrinks to 40%
    while jumping, hidden with the hero. Not verified in-world (shadow darkness / size to check).
- 2026-11-30 (owner screenshot: hero at the far left edge on VICTORY): the character now stands just LEFT of the
  panel (aim ~15% left of screen centre, panels cover x 1120-1800 of 1920): VICTORY_CAM_SIDE 1.7 -> 0.55 m,
  END_CAM_SIDE 0.6 -> 0.2 x scale, RAT_END_CAM_SIDE 2 -> 0.7 m. Not verified in-world.
- 2026-11-30 (owner): lost to Squeak -> GAME OVER panel CENTRED (GameOver state panelAlign / panelPadRight set in
  game.ts endFight); Squeak's end shot looks RAT_END_CAM_SIDE 3.2 m to his right so he stands well left of it.
  Lost to the yeti: panel right, yeti beside it (unchanged).
- 2026-11-30 MOBILE (owner: "UI like PC", smaller health bars, How To Play for phones, button indications):
  src/game/mobile.ts runs once getPlatform() is known; on phones:
  - UI scale: the UI is px on a 1920x1080 canvas; Decentraland's phone default canvas is 1600x720, so everything
    was ~1.5x bigger on phones. A non-16:9 size is used as-is, so phones get 1920 x MOBILE_UI_HEIGHT 1250 (PC
    layout, ~14% smaller: smaller bars, room for thumbs). Passed via an empty addUiRenderer (src/ui/index.tsx is
    regenerated by the UI Designer without options; the first addUiRenderer with a size wins when setUiRenderer
    passes none). PC is untouched (default 1920x1080).
  - Touch buttons (owner's round PNGs, assets/Images/mobile/btn_attack / btn_jump / btn_defend / btn_fireball.png,
    cropped tight to the circle with `node sound-design/crop-png.js <in> <out> auto`): ATTACK = mainAction (the
    client's big central button; an exact "20% bigger" size can't be set by a scene), JUMP, E defend, F fireball,
    1 Power Hit; 2/3/4 + crosshair hidden; 5 visible = no "+".
    Then (owner: "fill the buttons, look bigger", new power-hit fist art, "disabled until the meter is full"):
    icons re-cropped zoomed past the black ring (`crop-png.js <in> <out> auto 0.9`, attack 0.94) with a round
    mask; btn_power.png from the owner's WebP (converted with Windows WPF imaging) + btn_power_off.png (same,
    `grey`). mobile.ts setButtons(ready) re-applies TouchScreenControls when game.meter reaches / leaves 1: grey
    fist while charging, coloured when full (the button stays in its slot; a press before full only shows
    "Power NN%"). On-screen button size is the app's choice; scenes can't enlarge it.
    The emote button on the left is the app's own HUD - scenes can't hide it (advanced-input skill).
    icon_fireball.png (cut from assets/Images/Fireball.png by sound-design/crop-png.js) is still used by the
    phone How To Play row 6.
  - How To Play rows are now state (src/ui/HowToPlay.tsx key1..6 / desc1..6 / icon6, PC values by default): phones
    show ATTACK / SHIELD / POWER / JUMP / RED ICE / FIRE (fireball row replaces SHIFT sprint).
  - BossHud key bar ("PRESS F/E" pills) hidden on phones (BossHud state.mobile).
  - Phone lighting (owner: "Light_9 not working on mobile, everything low light"): the arena relies on ONE point
    light (Light_9: 1,200,000 cd, range 200, 20 m up). Phone scene lights need app 1.13+, are off on the Very Low
    profile, and such a strong far-reaching light isn't guaranteed to carry there; at 23:00 the sky adds almost
    no light. mobile.ts sets SkyboxTime to MOBILE_SKY_TIME 66600 (18:30, evening) on phones only - SkyboxTime does
    work on phones. PC stays 23:00. REVERTED the same day (owner: "keep lighting as PC on mobile"): phones use the
    same 23:00 night + Light_9 as PC; MOBILE_SKY_TIME removed.
  Known phone limits (sdk docs): the client may show the real avatar while a VirtualCamera is active (cinematic,
  VICTORY / GAME OVER shots) and ignores `fov`; custom fonts fall back. Not tested on a phone.
- 2026-11-30 (owner, clarified): the 5:00 clock starts at START GAME and RUNS through the trailer (cinematic or
  text story), so the first play reaches the 3-2-1 at ~4:29 (trailer 31.5 s); RETRY / REPLAY have no trailer and
  start at 5:00 (reset in resetAll). game.ts: introClock = phase Intro (no longer paused for the cinematic); no
  reset in startCountdown. The timer box stays hidden during the cinematic. (A first attempt reset the clock at
  every 3-2-1 - reverted.)
- 2026-11-30 (owner: "after publishing the UI PNGs didn't load, opening again they did"): the Explorer downloads
  a UI image the first time it is shown; uncached on a first visit, large images arrived after the panels.
  - Oversized UI images shrunk (sound-design/resize-png.ps1, Windows WPF scaling; originals in
    sound-design/image-originals): Shield / Fireball / Smash / Jump 520 wide (were up to 2115), timer_frame 600,
    power_frame 1600, phone buttons 256. UI images 8.3 MB -> 4.8 MB.
  - src/game/preload-ui.ts (+ generated src/game/ui-images.ts, 41 images): an extra addUiRenderer draws every UI
    image once as a 1 x 1 px, 1% alpha box at the top-left from scene start, so all download during the black
    load screen. LOAD_BLACK_TIME 3 -> 4 s. Regenerate ui-images.ts when UI images are added.
  Not verified on a fresh (uncached) visit.
- 2026-11-30 (owner: "remove skip"): the intro (cinematic and text story) can no longer be skipped - the Space / E /
  F skip check in the game.ts main loop is gone, and "(Space: skip)" removed from the first Ember line in both.
  skipStory() is kept but unused.
- 2026-11-30 (owner): NEW lost-to-Squeak game over (replaces the "panel centred, Squeak laughing" version):
  rat.ts ratDiveAway() - Squeak plays 'dive', snow burst + chips at 0.35 s, gone at 0.9 s; boss.ts placeBoss(p)
  puts the Yeti on Squeak's spot (hidden) and the yeti end shot frames that spot (so the dive is seen first);
  at 1.0 s riseFromGround(3.05, shake = false) - NO screen shake (owner) - roar at the jaw, then celebrate() +
  "Stay... frozen". GAME OVER panel always on the right with the yeti on the left; it appears at 6.5 s for a
  Squeak loss (2.5 s otherwise). ratGloat / ratFace / RAT_END_CAM_* are no longer used.
- 2026-11-30 bug check (owner: "check if any bugs are there"), code review of the flow, cinematic, endings,
  camera, shake, shadows, hero, phone setup and HUD. Fixed:
  - Skipping the intro (cinematic or text story) called cancelAllTimers(), which also killed the timers that hide
    effects (vfx.ts duration, fx.ts pools): a ground crack, snow burst, roar wave, ice chips or pop-up text on screen
    at the skip stayed frozen in the arena. skipStory now also calls clearAllFx() + hideAllVfx() (as resetAll does).
  - "+25% HEALTH" after a Squeak chase popped up at PLAYER_START instead of over the hero.
  Reviewed, no change: victory / game-over cameras, Squeak game over, rebuild timers, BossHud visibility, shadows'
  visibility sync, follow camera hand-offs, phone buttons, tutorial timeout.
- 2026-11-30 (owner: "on mobile the walk / run animations flicker"; "BossHud should show along with the bars"):
  - hero.ts speed: it divided the distance moved by at most 0.2 s, so with slower position updates (phones) a
    normal 11 m/s run read above the 13.5 m/s sprint threshold -> Run / Chase_Run flicker. Now distance / real
    time between updates (a gap > 0.6 s or a jump > 8 m keeps the old reading), stop after 0.3 s still.
    Idle / Run / Chase_Run now have hysteresis (Run in > 1.0, out < 0.35 m/s; sprint in > mid + 1, out < mid - 1.5)
    and a new locomotion clip must be wanted for LOCO_HOLD 0.15 s; out of a jump / shield / action it switches at
    once. Not verified on a phone.
  - BossHud.visible now = GameHud barsVisible every frame (hud.ts): shows from FIGHT! with the health bars,
    hidden on the menu, story, cinematic, 3-2-1 and endings (phones: never).
- 2026-11-30 (owner: "whenever the yeti punches the ground the screen shakes a bit"): src/game/shake.ts
  groundShake(at, strength, seconds) + shakeOffset(dt); followcam.ts adds the offset to its camera each frame.
  Called in boss.ts groundImpact (stomp, double smash; x1..1.4 for the bigger suits), the Ice Eruption punch and the
  Ice Shield punch; strength fades with distance (full next to him, 25% from ~30-40 m). The cinematic's ground
  punch shakes its own camera (cinematic.ts shake). Only the follow camera (desktop / web, FOLLOW_CAM true) can
  shake: phones use Decentraland's built-in camera, which a scene can't move. Not verified in-world.
  Then (owner: shake also when he comes back out of the ground after Squeak): boss.ts riseFromGround() calls
  groundShake(pos, 0.45, 1.3) (both rebuilds, the text-story rise); game.ts roar() adds a 0.5 s jolt (rebuild roars,
  phase 3 / 4 starts).
- 2026-11-30 (owner screenshot: fire still on the yeti on GAME OVER): the phase 4 chest flame (coreFlame, melt_flame
  parented to the boss) was only removed on victory. endFight (defeat / timeout) now calls hideCoreFlame() and
  hideAllVfx() first, so no leftover effect (open-heart flame, stun stars, fist charges) stays on him.
- 2026-11-30 (owner screenshot, "for mobile"): How To Play on phones - row icons are the round button PNGs
  (assets/Images/mobile: attack, defend, power, jump; red-ice icon kept; fireball row instead of SHIFT), the yellow
  key words are removed (key = ''), descriptions moved left into that space (descLeft 182, width 548), round icons
  74 x 74 at left 88. HowToPlay.tsx: icon1..6 / iconW / iconLeft / descLeft / descWidth are state (PC values are the
  defaults, so PC and the UI Designer are unchanged); mobile.ts sets the phone values.
- 2026-11-30 (owner: "shake the screen a bit before the yeti comes out of the ground"): cinematic.ts shake(seconds,
  metres) jiggles the active shot's look-at point (the camera itself glides on a Tween), fading out, then settles
  exactly on the aim. Rise shot: 8.2 s rumble shake 1.0 s / 0.35 m + deep yetiSlam thud + ice crack; 8.9 s snow
  burst + shake 0.7 s / 0.25 m + riseFromGround (was 8.6 s); roar at 8.9 + ROAR_AT_RISE with a last 0.5 s jolt.
  Not verified in-world (tune the amounts if it's too much / too little).
- 2026-11-30 (owner: "sometimes the Decentraland avatar shows"): hero.ts refreshAvatarHiding() used to DELETE the
  scene-wide AvatarModifierArea and create a new one; deleting an area re-shows every avatar inside it (skill
  GOTCHA), so the avatar flashed and stayed visible if the client missed the new area. Now ONE area is created
  once and never deleted; a re-apply changes `area` in place (+/- 1 cm, scale mirrored), which re-applies
  AMT_HIDE_AVATARS without un-hiding; done at 1 s and then every 3 s as a safety net. Area now 60 m tall (was 30).
  Phones may still show the avatar while a VirtualCamera is active (cinematic, VICTORY / GAME OVER shots) - a known
  mobile-app limitation. Not verified in-world.
- 2026-11-30 (owner): BossHud (the action-bar icons) is hidden while the cinematic plays (game.ts startIntro sets
  bossHudUi.visible false; shown again when it ends or is skipped).

## Not done / known gaps

- Not verified in-world by the AI (the Creator Hub preview never connected to the agent); the owner tests
  with Play. Things to confirm: avatar actually hidden (only hero visible), hero height/facing, VFX sizes.
- Audio still missing: player jump / land sounds, and a themed epic winter fight track (the fight uses the
  Decentraland sci-fi tracks). Sound levels/mix not checked by ear yet - the owner should listen in Play.
- No leaderboard (needs a server), no sound menu, no camera-shot cutscenes (banners instead).
- World name not in scene.json; font licence files missing.
- Camera rotation speed (owner asked 2026-11-26 for faster mouse camera turning): a scene cannot change the
  Explorer's mouse/camera sensitivity - each player sets it in Decentraland Settings. The only scene-side
  option is a custom VirtualCamera driven by PrimaryPointerInfo.screenDelta (replaces DCL's own camera,
  desktop-only, risky for movement feel) - not done; owner will decide. Owner will also list the mobile
  mechanics to prepare later.
- Mobile: custom fonts fall back on mobile; mobile buttons have the default glyphs (no custom icons yet);
  not tested on a phone.
- E Fireball is not yet listed in the How To Play panel (6 rows; the F row says parry/shield) or the BossHud
  icon row. How To Play row 2 now shows "F"; "Swing your hammer" -> "Swing your fire blade".

## Working notes for the next AI session

- The scene is usually open in the Creator Hub. Change the scene graph (main.composite / scene.json)
  through the Creator Hub MCP tools, or ask the owner to close the scene first; never hand-edit
  `assets/scene/main.composite` while it is open (the editor overwrites it).
- Game code lives in `src/` and can be edited directly. Check with `npx tsc --noEmit -p .` and
  `npm run build`.
- The owner writes short messages, tests in Creator Hub Play, and sends screenshots. Keep replies plain
  and concrete; ask before big design changes.
- Since 2026-11-30 this folder IS a git repository, pushed to https://github.com/Anandjoice/Frostfang---The-Yeti-King
  (public, MIT license, branch main). .gitignore leaves out node_modules, bin, the AI-assistant folders (agent,
  .agents, .claude, .cursor, dclcontext), sound-design/tmp and *.bak* files. Commit / push only when the owner asks.
