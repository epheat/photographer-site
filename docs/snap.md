# snap (code name)

A first person photography game, inspired by Outer Wilds and Pokémon Snap. The player camps in an alpine forest in the Pacific Northwest, with a film camera as their main item, and lives the same day over and over.

It's at `/games/snap`, only on dev.evanheaton.com and local dev servers. See "Dev only" below.

**Evan** marks what Evan asked for. **Choice** marks what was filled in while building the first version, and can change freely.

## Vision (Evan)

- First person, with the camera as the main item. Holding left click looks through the viewfinder, which looks like a Canon A-1's. The mouse wheel focuses, and out of focus areas get real bokeh. Autofocus is optional, and focuses on the middle of the frame.
- Shutter speed does what it does on a real camera: moving things blur and mix, like a waterfall, or wildlife crossing the frame. Aperture is configurable for now. Whether it stays in the game is undecided.
- The camera can also capture things that aren't visible under normal circumstances. How that fits the story is undecided.
- A time loop: the player returns to camp every night and wakes up again the same morning. Major events unfold each day, like a tree falling down, which block paths or open new ones. The player may be able to cause events, through the environment or the wildlife.
- The goal is to take photos of rare species and phenomena, to uncover the story. See "Story".
- A simple, mountainous, forested alpine area with some lakes and exposed trails, and a chairlift to a higher area, a bit like Big Walk.
- Looks: somewhat like Queen's Domain. Simple models and textures, with a pixel art filter on top for a retro look.
- Made in Phaser 4.

## Story

**Evan's direction (2026-12-29)**
- Slight horror vibes, from the atmosphere only. No jump scares.
- People have been disappearing in this area lately. The main character is there to look for an explanation. A cryptid, maybe?
- Later, it turns out that the people have been turning into the animals that live there.
- So some animals are really main characters, and need more personality and uniqueness than the rest.

**Suggestions, for Evan to pick from or throw out.** None of this is decided or built.

How the camera tells it: an ordinary photo shows an animal. The right photo shows who it was, such as a person's shadow behind a deer at dusk, or a standing figure in a long exposure of an animal that holds still. The player finds missing person posters at camp, and matches photos to them.

Each character has a habit that no animal would have, so that the player notices something is off before knowing why:

| Animal | Was | What gives them away |
| --- | --- | --- |
| Marmot at the top of the lift | The lift operator | Whistles just before each chair arrives. The lift still runs, and nobody else is there to run it. |
| Fox at the lookout | The fire lookout | Walks the same round every hour, and stops to face each compass direction. |
| Buck in the forest | A volunteer from the search party | Walks in straight lines, back and forth, as if searching a grid. Never grazes. |
| Hare near the camp | A child who was camping here | Isn't afraid. Comes to the tent at night, and sits on the empty side of the fire. |
| Eagle over the lake | The first to disappear | Always circles the same spot. Something lies at the bottom there. |
| Pale elk | The cryptid that everyone blames | Only the camera sees it. It may be the cause, or the only one trying to warn people. |

The other animals stay ordinary, which makes these stand out.

How the horror could grow: the forest gets quieter with each loop, the animals start looking at the player rather than running, and a small thing about the player's own shadow or hands changes each morning. The loop could be how long the change takes, starting over each time.

## What's in the first version

- **Camera.** 50mm f/1.4 and 135mm f/2 lenses. All 16 shutter speeds of the A-1 from 1/1000 to 30 s, and apertures up to f/22. The viewfinder has the split image and microprism ring, which line up when in focus, and the red LED display under the picture.
- **Exposure (choice).** Automatic by default: whatever the settings, the photo gets the right brightness, so that long exposures work in daylight. A real camera would need filters for that. `G` switches to manual, where a wrong setting gives a photo that's too dark or too bright. The display then shows the aperture that the meter suggests, as on the A-1.
- **Hands and tripod (choice).** Handheld, the view sways a little, so slow shutter speeds blur. The tripod (`T`) holds it still. Crouching helps too.
- **World.** Camp with a tent and a fire, a lake with a pier, a creek, a waterfall over a cliff that can't be climbed, and an alpine bench with a tarn above it, which only the chairlift reaches. An abandoned lookout stands on the far side of the creek, for the story.
- **Day (choice).** A second is a minute. The day runs from 6:12 to 23:00, about 17 minutes. The tent ends the day early, and holding `E` at the fire makes time pass faster.
- **Events.** A dead tree next to the creek falls at 9:00 and becomes a bridge to the west side, which can't be reached any other way. The player can also push it over earlier.
- **Wildlife.** Black-tailed deer, snowshoe hares, hoary marmots above the cliff, a bald eagle over the lake, and a Cascade red fox (rare in real life) on the west side. Animals notice running from further away than walking or crouching.
- **Only the camera sees (placeholders for the story).** A pale elk near the tarn after 19:00, visible in the viewfinder and in photos. And lights over the lake after dark, which are only dots in the viewfinder, but draw a symbol in an exposure of 2 seconds or more.
- **Photos.** Each gets a caption with what's in it, and whether it came out sharp. The newest 24 are kept in the browser, so they survive the loop and a reload.

## Open questions

- The story: what turns people into animals, and can it be undone? Is the player changing too? Why does the day repeat? Who is the player to the people who are missing?
- Do photos survive the loop within the story? Now they do.
- Does aperture stay? And is manual exposure fun, or only for camera people?
- Is film limited, such as 36 photos a day?
- What else can the player cause? Ideas: scaring a deer onto a path, stopping the chairlift, a rockfall that closes a trail in the afternoon.
- Saves are only in the browser. Should photos go to the account?
- Phones: it needs a mouse and a keyboard for now.

## How it works

Code is in `frontend/src/phaser/snap`, the page is `frontend/src/pages/SnapPage.vue`. Everything is made in code, there are no model, texture or sound files.

- **3D** is Phaser's `World3D` game object (4.3.0 and up). It has no physics, so `Player.ts` does walking and collisions. `world/terrain.ts` has the shape of the land as a function, and the same heights are drawn and walked on.
- **Photos** add up at least 128 renders of the world (`camera/Exposure.ts`). Each is a slightly later moment within the exposure, seen through another point of the lens opening. Motion blur, camera shake, panning and bokeh all follow from that, as they do on film. `Simulation.step` has to keep working with tiny steps for this: anything that moves must move there, and not in a tween or a timer.
- **The viewfinder** has to be drawn in a single pass, so it guesses the blur from the distance of each pixel (`camera/viewShader.ts`). It uses the same formula as the photos, so they match closely.
- **Patches to World3D** are in `camera/WorldView.ts`: distances are kept in the alpha channel, and the view can be shifted within the lens. They change private parts of Phaser, so check them when upgrading it. If the shader changed, the game stops with an error that says so.
- **Nothing can be half transparent**, because of those distances. Use holes in textures, or a pattern of dots.
- **The retro look** is a picture of 480 x 270 pixels, with 24 shades per color and dots in between, scaled up without smoothing.
- `TRAIL_COLOR` marks lights which are bright enough to leave trails in long exposures.

## Dev only

`frontend/src/utils/stage.ts` has `isDevSite`. The website stack passes the stage to the build as `VUE_APP_STAGE`. In the Prod build, the route and the link on the Games page don't exist, and the code of the game isn't in the bundle. To launch, remove the checks for `isDevSite` in `router.ts` and `GamesPage.vue`.
