import { Vector3 } from '@dcl/sdk/math'

// FROSTFANG: every timing, damage and size value lives here (GDD: "keep every tunable
// value in config.ts so balancing never touches logic"). Times are in seconds.

// ---------- Arena ----------
export const FLOOR_Y = 0.42 // top of the Circle Platform floor
export const ARENA_CENTER = Vector3.create(80.25, FLOOR_Y, 79.5)
export const ARENA_RADIUS = 44 // the whole Circle Platform: the yeti chases you everywhere
export const PLAYER_START = Vector3.create(80.25, FLOOR_Y + 0.1, 68) // in front of the boss

// ---------- Fight ----------
export const TIME_LIMIT = 300 // 5:00 to midnight (owner); starts right after START GAME / RETRY
// Victory shot: a wide camera on the player (owner), placed on the far side of the player from the yeti
export const VICTORY_CAM_DISTANCE = 4 // m from the player (owner: near, then "a bit back": 2.8 -> 4)
export const VICTORY_CAM_HEIGHT = 1.6 // m above the floor, about the hero's chest
export const VICTORY_CAM_SIDE = 0.55 // (owner: hero right beside the VICTORY panel, not at the screen edge; was 1.7) m the camera looks to the hero's right, so the hero sits on the left of the screen
export const STORY_TIME = 25 // story intro (first play) before the 3-2-1 countdown
// TEST (owner 2026-11-30): the text story is replaced by a 30 s camera cinematic (src/game/cinematic.ts):
// the Yeti rises and roars, punches the ice, the hero answers with fire. Not skippable (owner).
// The 5:00 clock does not run during it. Set to false to go back to the text story.
export const CINEMATIC_INTRO = true
export const FADE_TIME = 1 // START GAME: seconds to fade to black, and again to fade back in
export const LOAD_BLACK_TIME = 4 // scene load: screen stays black this long, then fades in (FADE_TIME) to the menu (3 -> 4 s: UI images get time to download, preload-ui.ts)
// start menu: fixed camera over the empty arena (looking north across the platform)
export const MENU_CAM_POS = Vector3.create(80.25, FLOOR_Y + 9, 36)
export const MENU_CAM_LOOK = Vector3.create(80.25, FLOOR_Y + 3, 90)
// while the menu is up the player waits right under the menu camera, out of its shot (the scene.json
// spawn point is in the middle of the shot and 0.45 m below the ice, so the avatar showed / glitched there)
export const MENU_PLAYER_POS = Vector3.create(80.25, FLOOR_Y + 0.1, 40)
// game-over shot when Squeak is the one laughing (defeat / timeout during a chase): closer, lower
export const RAT_END_CAM_DISTANCE = 4.5 // near (owner; was 9, then 3.2, then "a bit back")
export const RAT_END_CAM_HEIGHT = 1.1
export const RAT_END_CAM_LOOK_HEIGHT = 0.6 // about Squeak's middle
export const RAT_END_CAM_SIDE = 3.2 // (the GAME OVER panel is CENTRED when Squeak wins: he stands well left of it; was 0.7) m to Squeak's screen-right: he stands on the left, the panel is on the right
export const PAUSE_BETWEEN_ATTACKS = 1.5
export const PHASE3_SPEED = 1.18 // attacks 18% faster (1.25 felt too hard, 1.1 too easy)
export const PHASE4_SPEED = 1.3 // Phase 4: the Yeti's last stand - 30% faster than phase 1
// Phase 4 weak point: the cracked chest core where the heart was (model units of the yeti)
export const CORE_HP = 10
export const CORE_OFFSET = Vector3.create(0, 0.5, 0.2)
// Roar sound timing: seconds into each yeti clip when his jaw opens (measured from frostfangV2.glb)
export const ROAR_AT_RISE = 1.65 // 'rise' (coming up out of the ground): jaw open 1.77-2.80 s
export const ROAR_AT_ICICLES = 0.5 // 'roar_icicles': jaw open 0.60-1.90 s
export const ROAR_AT_TAUNT = 0.2 // 'taunt': jaw open 0.27-1.30 s
export const ONBOARDING_TIME = 20 // first 20 s: slow stomps only

// ---------- Player ----------
export const MAX_HP = 100
export const HIT_DAMAGE = 25 // a normal boss hit takes 25% health
export const RAT_ESCAPE_HEAL = 25 // health back after the rat chase
export const INVULN_TIME = 1
export const SHIELD_HOLD_DELAY = 0.25 // hold E longer than this = shield (shorter = parry tap)
export const SHIELD_MAX = 3
export const SHIELD_COOLDOWN = 2
export const PARRY_WINDOW = 0.25
export const PARRY_STUN = 2
export const SLIDE_PARRY_STUN = 3
export const SLIDE_PARRY_WINDOW = 0.5 // Belly Slide parry: E pressed up to 0.5 s before he reaches you
export const HEART_OPEN_TIME = 10 // phase 3 heart stays open after a parried Belly Slide (was 8)
export const COMBO_WINDOW = 2 // 3 hits within 2 s = combo, 3rd hit x2
export const METER_PER_PARRY = 0.35
export const JUMP_CLEARANCE = 0.45 // feet this high above the ground count as "in the air"
// Player movement (AvatarLocomotionSettings). Client defaults: jog 8, run 10.
export const PLAYER_JOG_SPEED = 11 // normal movement, m/s
export const PLAYER_SPRINT_SPEED = 16 // holding Shift, m/s

// ---------- Follow camera (owner: "zoom out the player camera") ----------
// A scene can't change the distance of Decentraland's own 3rd-person camera, so on desktop the game uses
// its own follow camera during the fight (mouse look while the cursor is locked - click to lock).
// Set FOLLOW_CAM to false to go back to Decentraland's normal camera. Phones always use the normal one.
export const FOLLOW_CAM = true // owner 2026-11-29: back on, farther back, so the Yeti stays in view
export const CAM_DISTANCE = 7 // m behind the hero's head (DCL's own camera is roughly 4.5 m; first try was 5.5)
export const CAM_PIVOT_HEIGHT = 2.2 // m above the player's feet the camera orbits around (hero is ~2 m tall)
export const CAM_SENSITIVITY = 0.2 // degrees per pixel of mouse movement (bigger = faster turning)
export const CAM_PITCH_DEFAULT = 8 // degrees looking down at the start (low, so the tall Yeti fits)
export const CAM_PITCH_MIN = -30 // looking up (at the giant Phase 3 / 4 Yeti)
export const CAM_PITCH_MAX = 60 // looking down

// ---------- Hero costume (DCL Player FireBlade, worn instead of the avatar) ----------
export const HERO_SRC = "assets/Models/DCL_Player_FireBlade/DCL_Player_FireBlade.glb"
export const HERO_SCALE = 2 // the model is ~1 m tall -> ~2 m, same as the old hero

// ---------- Fireball special (F) ----------
export const FIREBALL_SRC = "assets/Models/Fireball/Fireball_VFX.glb"
export const FIREBALL_DAMAGE_PCT = 0.05 // 5% of the Yeti's whole health bar per fireball
export const FIREBALL_COOLDOWN = 5 // seconds between fireballs
export const FIREBALL_RELEASE = 0.7 // seconds into "Special animation" when the staff points forward
export const FIREBALL_SPEED = 28 // m/s, homes in on the Yeti
export const FIREBALL_SCALE = 2 // the model is 0.7 m across -> 1.4 m

// ---------- Sword (Blade 4.glb) - no longer attached: the hero carries its own hammer ----------
export const SWORD_SRC = "assets/Models/Sword/Blade4.glb"
export const SWORD_SCALE = 0.21 // model is ~5.7 units long -> ~1.2 m blade
// Grip position / rotation relative to the right-hand anchor. Tune these if the
// sword sits wrong in the hand: rotation is in degrees (x, y, z).
export const SWORD_OFFSET = Vector3.create(0, 0.02, -0.08)
export const SWORD_ROTATION = Vector3.create(90, 0, 0)

// ---------- Player abilities ----------
export const ATTACK_REACH = 5.5 // left-click combo reach (damage per move is in player.ts COMBO)
export const POWER_REACH = 8 // power hit (1): needs a full meter
export const POWER_DAMAGE = 4
export const POWER_STUN = 1.5
export const METER_PER_HIT = 0.06
export const RAT_REACH = 3.5

// ---------- Boss ----------
export const BOSS_SCALE = 7 // frostfang.glb is ~0.85 m tall -> ~6 m
export const MEGA_SCALE = BOSS_SCALE * 1.3 // Phase 2 (after Squeak #1)
export const FINAL_SCALE = BOSS_SCALE * 1.6 // Phase 3 + 4 (after Squeak #2): even bigger (owner)
export const BOSS_TURN_SPEED = 180 // deg/s while chasing (he turns to face you, then charges)
export const BOSS_DETECT_RADIUS = 120 // he notices the player anywhere on the platform
export const BOSS_FACING_TOLERANCE = 25 // deg: only attacks once he is facing you this closely
export const BOSS_RANGED_COOLDOWN = 4 // s between ranged attacks while chasing
export const BOSS_WALK_SPEED = 4.5 // m/s with the walk clip, when the player is fairly close
export const BOSS_RUN_SPEED = 6.5 // m/s with the run clip, when the player is far away
export const BOSS_RUN_DISTANCE = 16 // farther than this he runs
export const BOSS_MELEE_RANGE = 9 // attacks up close; ranged attacks from farther away
export const BOSS_RANGED_CHANCE = 0.45 // chance per decision to throw something while chasing
export const FIST_HP = 5
export const BACK_HP = 5
export const HEART_HP = 7 // 8 too hard, 6 too easy
export const HEART_LOCKED_DAMAGE = 0.4 // locked heart takes 40% damage until a parried Belly Slide opens it

// ---------- Attacks ----------
export const STOMP_WARN = 1.0
export const STOMP_RADIUS = 12
export const STOMP_WAVE_SPEED = 10 // m/s
export const TOSS_FLIGHT = 1.2
export const TOSS_HIT_RADIUS = 1.8
export const SMASH_WARN = 1.0
export const SMASH_LENGTH = 9
export const SMASH_WIDTH = 5
export const ICICLE_WARN = 1.0
export const ICICLE_COUNT = 5
export const ICICLE_RADIUS = 2
export const ICICLE_STAGGER = 0.18 // s between spikes landing (they fall one after another)
export const PUNCH_IMPACT = 0.45 // s into ground_punch when the fists hit the floor (ice chunks burst out)
export const WALL_RISE = 0.8 // (unused) old Ice Wall boxes
export const WALL_LIFE = 6
export const ERUPT_WARN = 0.9 // Ice Eruption: warning time before the first spikes burst
export const ERUPT_COUNT = 4 // spike bursts in a line toward the player
export const ERUPT_SPACING = 3.5 // metres between bursts
export const ERUPT_STEP = 0.2 // seconds between bursts
export const ERUPT_RADIUS = 2 // hit radius of each burst (also its size)
export const SLIDE_WARN = 0.8
export const SLIDE_SPEED = 18 // m/s
export const SLIDE_HIT_RADIUS = 2.2
export const CRACK_WARN = 1.5
export const CRACK_TILE = 4
export const BREATH_WARN = 1.0
export const BREATH_LENGTH = 12
export const BREATH_HALF_ANGLE = 30 // deg
export const SPIKE_SCALE = 2.5 // DCL_Boss_Fight_Spike.glb is 1 m tall
// Ice Shield (DCL_Boss_Shield.glb ring around the yeti): only blocks sword hits, does no damage
export const ICE_SHIELD_RADIUS = 8 // m, ring size around the yeti (was 5)
export const ICE_SHIELD_TIME = 2 // seconds it stays up (owner: 1-3 s)
export const ICE_SHIELD_RISE = 0.6
// Fist Punch: close-range jab straight at the player. frostfangV2.glb has no punch clip, so it
// uses the arm swing of snowball_throw; put a real clip name here if one is added to the model.
export const PUNCH_CLIP = 'snowball_throw'
export const PUNCH_CLIP_TIME = 1.63
export const PUNCH_WARN = 0.8 // wind-up before the fist lands
export const PUNCH_LENGTH = 8 // m in front of him
export const PUNCH_WIDTH = 4
export const ICE_PIECES = 8 // DCL_Boss_Fight_Ice_Piece.glb chunks that fall on big impacts
// Portal (Portal.glb): a Belly Slide that would leave the platform ends in a portal at the edge;
// he vanishes and walks out of a second portal on the opposite side.
export const PORTAL_SRC = 'assets/Models/Portal/Portal.glb'
export const PORTAL_SCALE = 4 // model disc is ~2.3 m wide -> ~9 m (grows with the Mega suit)
export const PORTAL_EDGE_MARGIN = 3 // portal sits this far inside the platform edge
export const PORTAL_OPEN = 0.4 // seconds to open / close
export const PORTAL_TRAVEL = 2.5 // seconds he is gone before coming out the other side
export const PORTAL_EXIT_WALK = 6 // metres he walks out of the exit portal before fighting again

// ---------- Rat chase ----------
export const RAT_SCALE = 1.4
export const RAT_HITS = 3
export const RAT_CHASE_TIME = 30
// 2026-11-26 owner: Squeak runs more, faster, tougher (old values in brackets)
export const RAT_MOVE_EVERY = 1.5 // s between darts (1.9)
export const RAT_SPEED = 5.8 // m/s (4.6)
export const RAT_SPEED_PER_HIT = 1.1 // he speeds up after each bonk (0.9)
export const RAT_FLICK_EVERY = [3.4, 4.4] // s between snowball throws ([4, 5.2])
export const RAT_PEEK_PAUSE = 0.6 // s he stops to peek after reaching a spot (1.0)
export const RAT_BONK_PAUSE = 0.35 // s he is dazed after a bonk (0.5)
export const RAT_DART = [6, 16] // m from his home spot he darts to ([4, 14])
export const RAT_RUN_CLIP_SPEED = 4.6 // m/s the 'run' clip looks right at; faster running plays it faster
// Squeak #2 (after phase 2): shorter, faster, two snowballs per throw, more hits needed
export const RAT2_HITS = 4
export const RAT2_CHASE_TIME = 20
export const RAT2_SPEED_MULT = 1.2 // 20% faster than the first chase
export const RAT2_MOVE_EVERY = 1.25 // (1.6)
export const RAT2_FLICK_EVERY = [2.6, 3.4] // ([3, 4])

// ---------- Game-over camera (wide shot of the gloating yeti) ----------
// all x his current size (bossScale: 7 in phase 1, up to 11.2 in phase 3 / 4), so he is framed the same way
// whatever phase you lose in. Owner: very near (was a fixed 18 m, before that 26 m).
export const END_CAM_DISTANCE = 1.3 // x scale in front of him (owner: a bit back from 0.95): a little room around him
export const END_CAM_HEIGHT = 0.45 // x scale above the floor
export const END_CAM_LOOK_HEIGHT = 0.5 // x scale: the camera looks at his middle
export const END_CAM_SIDE = 0.2 // (owner: yeti right beside the GAME OVER panel; was 0.6) x scale to his screen-right: the yeti stands on the LEFT, GAME OVER panel on the right

// ---------- Score ----------
export const SCORE_BASE = 10000
export const SCORE_PER_SECOND = 20
export const SCORE_PER_HIT_TAKEN = 500
export const SCORE_PER_PARRY = 300
export const SCORE_PER_COMBO = 100
