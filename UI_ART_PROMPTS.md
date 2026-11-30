# FROSTFANG - UI screens and art prompts

Every screen and HUD piece the game shows today, and an image prompt for each one. All prompts
share one theme (style block below), so the pieces match each other and the scene.

## Theme (paste in front of every prompt)

> Stylized cartoon game UI for "FROSTFANG: The Yeti King", a New Year's Eve boss fight on a frozen
> mountain at night. Chunky, rounded, playful shapes like a mobile action game. Palette: deep night
> purple and indigo panels (#381A61, #26124A), icy cyan and pale blue crystal accents (#8CE6FF),
> warm ember orange buttons and flames (#FF8019), gold trim and gold text (#FFE08C), white snow.
> Frosted ice edges, small icicles and snow caps on frames, faint ember glow where fire is
> involved. Clean flat shading with soft highlights, thick dark-purple outlines (3 px), no
> realistic textures, no real logos or brand marks, no text unless quoted. Transparent background,
> front view, centred, high resolution.

## The list (13 pieces in use)

| # | Piece | Where | What it shows |
|---|---|---|---|
| 1 | Start menu | GameMenu.tsx | FROSTFANG title, "THE YETI KING", tagline, PLAY + HOW TO PLAY buttons |
| 2 | How to Play card | GameMenu.tsx | 6 control lines (click combo, E parry/shield, 1 Power Hit, Space jump, red ice) |
| 3 | Countdown | GameMenu.tsx | big 3 - 2 - 1 before RETRY / second fight |
| 4 | Game Over card | GameMenu.tsx | "GAME OVER" or "MIDNIGHT NEVER CAME", a tip, time / hits / parries / combos, RETRY |
| 5 | Victory card | GameMenu.tsx (same card as 4) | "VICTORY", "Midnight comes...", stats, SCORE, RANK, RETRY |
| 6 | Boss health bar | GameHud.tsx, top centre | "FROSTFANG - THE YETI KING", PHASE 1/2/3, long bar |
| 7 | Player health bar | GameHud.tsx, under boss bar | HP %, red bar, combo counter |
| 8 | Midnight timer | GameHud.tsx, top right | "MIDNIGHT IN", 5:00 countdown, small fire text |
| 9 | Power Hit meter | GameHud.tsx, bottom centre | "POWER HIT" label + orange fill bar |
| 10 | Banner | GameHud.tsx, centre | big words: FIGHT!, STAY FROZEN., HAPPY 2027! ... (frameless) |
| 11 | Tip line | GameHud.tsx, lower centre | Ember / Squeak lines, gold text with 3 px stroke (frameless) |
| 12 | Hit flash | GameHud.tsx, full screen | red flash when you are hit |
| 13 | Action bar | BossHud.tsx (owner's) | 5 ability icons DCL_Icon_1..5 |

Not used any more: `StartScreen.tsx`, `ResultScreen.tsx` (old versions).

## Prompts

**1. Start menu panel**
> [Theme] A large vertical title panel: night-purple frosted glass card with a gold rim and snow
> piled on the top edge, icicles hanging underneath. Top: big empty title plate shaped like a
> cracked ice slab with a snarling yeti silhouette and two cyan crystals behind it. Below: one big
> ember-orange rounded button and one smaller purple rounded button, both empty (no text).
> Tiny New Year sparkles and a faint clock face showing almost midnight in the background.

**2. How to Play card**
> [Theme] A wide rounded instruction card, dark night-purple with a thin gold border and frosty
> corners. Six empty rows, each starting with a small round icon socket: a hammer swing, a shield
> with a spark (parry), a number-1 key with a flame, a jump arrow over a shockwave ring, a red
> warning circle on ice, a running yeti footprint. Icons in cyan and orange, rows left empty for text.

**3. Countdown numbers**
> [Theme] Three separate giant countdown numerals "3", "2", "1" carved from glowing ice, each with a
> warm ember-orange inner glow, thick dark-purple outline, a few snowflakes bursting around them.

**4. Game Over card**
> [Theme] A rounded result card in cold night purple, slightly cracked and frosted over as if it
> froze solid, with a pale gold border, icicles along the bottom edge and a small grinning yeti
> head peeking over the top corner. Empty title area in icy cyan, three empty stat rows, and one
> big ember-orange rounded RETRY button (no text).

**5. Victory card**
> [Theme] The same rounded result card shape, but melting and warm: gold border glowing, ember
> sparks and New Year fireworks bursting behind it, the ice on its edges dripping. A tiny
> mouse-sized rat peeking from the bottom corner. Empty gold title area, empty stat rows, an
> empty score ribbon and a rank badge (flame emblem), and a big ember-orange button (no text).

**6. Boss health bar**
> [Theme] A long horizontal boss health bar frame made of carved ice with a snarling yeti head
> emblem on the left end and three cyan crystal notches dividing the bar into thirds (fists, back,
> heart). Empty frame plus a separate cyan-to-white fill strip. Small plate on the right for a
> phase label.

**7. Player health bar**
> [Theme] A short horizontal health bar frame with a small hero hammer-and-flame emblem on the left,
> warm wooden-and-gold frame with frost on top. Empty frame plus a separate red-to-orange fill strip
> and a tiny round badge on the right for a combo counter.

**8. Midnight timer**
> [Theme] A compact square timer badge: a frosty clock face at five to midnight, night-purple
> backing, gold rim, a small ember flame on top, empty space under the clock for the digits.

**9. Power Hit meter**
> [Theme] A horizontal power meter bar shaped like a hammer handle wrapped in gold bands, ember
> flames licking the right end. Empty frame plus a separate glowing orange fill strip.

**10. Banner background (optional, banner is frameless now)**
> [Theme] A wide torn-ice ribbon banner with snow on top and ember sparks at both ends, empty in
> the middle for big shouted words.

**11. Ember tip icon (optional, for the tip line)**
> [Theme] A tiny friendly fire spirit "Ember" face icon, round orange flame with big eyes and a
> cheeky smile, gold outline, for a speaker portrait next to subtitle text.

**12. Hit flash vignette**
> [Theme] A full-screen vignette overlay: transparent centre, red-to-crimson frost cracks creeping
> in from the four edges, soft glow, for a "you got hit" flash.

**13. Action bar icons (5)** (the five actions below are a guess: swap in what your DCL_Icon_1..5 stand for)
> [Theme] A set of five square ability icons, same frame for all (rounded ice-blue square, gold
> rim): 1) hammer swing, 2) parry spark on a shield, 3) shield bubble held up, 4) flame Power Hit
> burst, 5) jump over a shockwave ring. Bold readable symbols, no letters.
