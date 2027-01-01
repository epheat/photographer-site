# snap (code name)

A first person photography game, inspired by Outer Wilds and Pokémon Snap. The player camps in an alpine forest in the Pacific Northwest, with a film camera as their main item, and lives the same day over and over.

It's at `/games/snap`, only on dev.evanheaton.com and local dev servers. See "Dev only" below.

**Evan** marks what Evan asked for. **Choice** marks what was filled in while building the first version, and can change freely.

## Vision (Evan)

- First person, with the camera as the main item. Holding right click looks through the viewfinder, which looks like a Canon A-1's, and left click takes the photo. The mouse wheel focuses, and out of focus areas get real bokeh. Autofocus is optional, and focuses on the middle of the frame.
- Shutter speed does what it does on a real camera: moving things blur and mix, like a waterfall, or wildlife crossing the frame. Aperture is configurable for now. Whether it stays in the game is undecided.
- The camera can also capture things that aren't visible under normal circumstances. How that fits the story is undecided.
- A time loop: the player returns to camp every night and wakes up again the same morning. Major events unfold each day, like a tree falling down, which block paths or open new ones. The player may be able to cause events, through the environment or the wildlife.
- The goal is to take photos of rare species and phenomena, to uncover the story. See "Story".
- A simple, mountainous, forested alpine area with some lakes and exposed trails, and a chairlift to a higher area, a bit like Big Walk.
- Looks: somewhat like Queen's Domain. Simple models and textures, with a pixel art filter on top for a retro look.
- Made in Phaser 4.

After playing the first version (2026-12-29), Evan asked for:
- Photos keep the pixelated look, also where they're out of focus.
- Following a moving subject keeps it sharp, while the background blurs.
- Leaving the camera behind on the tripod, and taking photos remotely, selfies included.
- A bike, which hooks onto the side of the chairlift.
- A slightly faster day, a longer night, and shadows that move smoothly.
- A cave with a bear's nest. The bear wanders and fishes in the creek during the day, and sleeps in the cave.
- Livelier clouds, and a plane with a contrail once or twice a day.
- More that only shows through the lens, more lights, the aurora, and more structures to explore.
- A totem pole that always turns to face the camera. To see its back, you have to leave the camera on the tripod and walk around it, so no photo can show what's there: a note from one of the missing people.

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

## What's in the game

- **Camera.** 50mm f/1.4 and 135mm f/2 lenses. All 16 shutter speeds of the A-1 from 1/1000 to 30 s, and apertures up to f/22. The viewfinder has the split image and microprism ring, which line up when in focus, and the red LED display under the picture.
- **Exposure (choice).** Automatic by default: whatever the settings, the photo gets the right brightness, so that long exposures work in daylight. A real camera would need filters for that. `G` switches to manual, where a wrong setting gives a photo that's too dark or too bright. The display then shows the aperture that the meter suggests, as on the A-1.
- **Hands.** Handheld, the view sways a little, so slow shutter speeds blur. Crouching helps.
- **Following a subject.** Nobody can match the speed of an animal exactly with a mouse. So if the camera already turns along with something that moves, it's held onto that during the exposure, and the caption says so. The faster the camera and the subject slide apart, the less it helps, and a camera held still doesn't get any help.
- **Tripod.** `T` puts the camera on it. Next to it, right click looks through it. From anywhere else, left click takes a photo with it. With autofocus on, it focuses on the middle of its own view. The player's body shows in those photos. It comes back to the player every morning.
- **Bike.** At camp in the morning. `W` pedals, `S` brakes, `A` and `D` steer, and the mouse looks around freely. It's faster on trails, and slower uphill and in water. A flat trail goes around through the east.
- **World.** Camp with a tent and a fire, a lake with a pier, a creek, a waterfall over a cliff that can't be climbed, and an alpine bench with a tarn above it, which only the chairlift reaches. An abandoned lookout stands on the far side of the creek, for the story. Other places to find: the bear's cave, a boathouse, a burned down house, the carved pole, a camp of the search party in the west, and a weather station and a stone circle up on the bench. Lamps come on at dusk.
- **Day (choice).** A minute takes 5/6 of a second. It's light for 12 minutes, and then dark for almost 6, until 3:30. The tent ends the day early, and holding `E` at the fire makes time pass faster.
- **Events.** A dead tree next to the creek falls at 9:00 and becomes a bridge to the west side, which can't be reached any other way. The player can also push it over earlier. A plane crosses the sky at 10:24 and at 17:36.
- **Wildlife.** Black-tailed deer, snowshoe hares, hoary marmots above the cliff, a bald eagle over the lake, a Cascade red fox (rare in real life) on the west side, and a black bear with a daily routine, who stands up to look at the player. Animals notice running from further away than walking or crouching.
- **Only the camera sees (choice, placeholders for the story).** `world/unseen.ts` has most of these:
  - A pale elk near the tarn after 19:00.
  - Lights over the lake after dark, and between the standing stones from 21:00. They're only dots in the viewfinder, but draw a symbol in an exposure of 2 seconds or more.
  - Someone on the pier from 21:12, someone in the lookout from 20:12, whose lamp also only burns through the lens, and someone with antlers in the stone circle after midnight. They're gone when you come close.
  - Footprints after 19:00, from a tent in the search camp towards the creek. They start out as boots and end as hooves.
  - Glowing mushrooms around the carved pole and the cave at night.
  - The aurora, from about 22:30. The eye sees it faintly, and the camera a lot better, as in real life.
- **Texts (choice).** The note behind the carved pole is signed by "Wren", and the search camp has a board with missing people. Both were made up to fit Evan's story, and can change.
- **The carved pole** has animals that were made up for this game. Real totem poles belong to First Nations of the Pacific Northwest coast, and their figures belong to families, so it doesn't copy any of them.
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
- **Patches to World3D** are in `camera/WorldView.ts`: distances are kept in the alpha channel, the view can be shifted within the lens, shadows have softer edges, and fog doesn't hide what isn't lit. They change private parts of Phaser, so check them when upgrading it. If the shader changed, the game stops with an error that says so.
- **Nothing can be half transparent**, because of those distances. Use holes in textures, or a pattern of dots.
- **The retro look** is a picture of 480 x 270 pixels, with 24 shades per color and dots in between, scaled up without smoothing. Blurred parts of photos and of the viewfinder get pixels twice as large in 14 shades, as they would look smooth otherwise.
- **The sky** is a panorama that a shader paints about 15 times a second (`world/skyShader.ts`): sun, moon, stars, clouds, aurora, contrail and far mountains. Exposures of 1/2 second and more repaint it all the time, so clouds and stars leave trails.
- **Short exposures** (up to 1/8 s) are done within one frame, and go on in the way that the camera was moving. The time that takes doesn't count as time that the mouse moved in.
- `TRAIL_COLOR` marks lights which are bright enough to leave trails in long exposures.

## Dev only

`frontend/src/utils/stage.ts` has `isDevSite`. The website stack passes the stage to the build as `VUE_APP_STAGE`. In the Prod build, the route and the link on the Games page don't exist, and the code of the game isn't in the bundle. To launch, remove the checks for `isDevSite` in `router.ts` and `GamesPage.vue`.
