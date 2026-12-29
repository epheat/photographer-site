import Phaser from "phaser";
import { Exposure } from "../camera/Exposure";
import { FilmCamera } from "../camera/FilmCamera";
import { findFollowed, Followed, movement, Place, Sighting, steer } from "../camera/follow";
import { caption, judge } from "../camera/judge";
import { blurPerDioptre, FILM_WIDTH } from "../camera/optics";
import { Viewfinder } from "../camera/Viewfinder";
import { viewShader } from "../camera/viewShader";
import { FRAME, HEIGHT, mixPose, Pose, WIDTH, WorldView } from "../camera/WorldView";
import { Controls } from "../Controls";
import { Player } from "../Player";
import { Sound } from "../sound";
import { Photo, SnapState, storePhotos } from "../state";
import { mixBike } from "../world/Bike";
import { Hiker, mixStance } from "../world/Hiker";
import { Subject } from "../world/Subject";
import { BOARD } from "../world/structures";
import { createTextures } from "../world/textures";
import { Simulation, SLEEP_HOUR } from "../world/Simulation";
import { CAMP, FALLS } from "../world/terrain";

const EYE_FOV = 68;
const PIXELS_PER_MM = FRAME.width / FILM_WIDTH;
/** How much faster the day goes by while sitting at the fire. */
const FIRE_CLOCK = 40;

/** Exposures up to this long are done at once. The camera goes on moving in the way it was moving before. */
const AT_ONCE = 1 / 8;
/** How long ago the way that the camera moves is measured from, in seconds. */
const LOOKS_BACK = 0.16;

interface Shot {
  exposure: Exposure,
  /** Whether it's taken from the tripod, while the player is somewhere else. */
  remote: boolean,
  places: Map<Subject, Place>,
  followed?: Followed<Subject>,
  drift: Pose,
  stops: number,
  settings: string,
}

export class SnapScene extends Phaser.Scene {
  controls!: Controls;
  simulation!: Simulation;
  player!: Player;
  readonly filmCamera = new FilmCamera();
  private view!: WorldView;
  private viewfinder!: Viewfinder;
  private readonly sound3d = new Sound();
  private pose!: Pose;
  private shot: Shot | undefined;
  private night: { left: number, slept: boolean } | undefined;
  private action: (() => void) | undefined;
  /** From 0, with the camera down, to 1, with the camera at the eye. */
  private raised = 0;
  private messageLeft = 0;
  private hiker!: Hiker;
  private sightings: Sighting<Subject>[] = [];
  private lastTime = 0;
  /** Counts down after a photo, as the time that it took to make shouldn't count as time that the mouse moved in. */
  private catchingUp = 0;
  private hinted = false;

  constructor(private state: SnapState) {
    super("snap");
  }

  create() {
    if (this.renderer.type != Phaser.WEBGL) {
      this.state.supported = false;
      return;
    }
    const { state, filmCamera } = this;
    createTextures(this);
    this.view = new WorldView(this);
    this.simulation = new Simulation(this, this.view.world);
    this.player = new Player(this.simulation);
    this.hiker = new Hiker(this.view.world);
    this.viewfinder = new Viewfinder(this);
    this.pose = this.player.pose(0, 0, false);

    const picture = this.add.shader({
      name: "SnapView",
      fragmentSource: viewShader,
      setupUniforms: (setUniform: (name: string, value: unknown) => void) => {
        const { lens, fNumber, focus } = filmCamera;
        setUniform("uMainSampler", 0);
        setUniform("uCamera", this.looksThroughCamera ? 1 : 0);
        setUniform("uFocus", focus);
        setUniform("uBlur", blurPerDioptre(lens.focalLength, fNumber, focus) * PIXELS_PER_MM / 2);
        // these work the same at every aperture
        setUniform("uPrism", blurPerDioptre(lens.focalLength, lens.widest, focus) * PIXELS_PER_MM * 1.5);
      },
    }, WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, [this.view.world.texture.key]);
    picture.setDepth(1);

    this.controls = new Controls(this.game.canvas);
    this.controls.onCapture = captured => {
      state.playing = captured;
      if (captured) {
        this.sound3d.start();
      } else {
        this.sound3d.pause();
      }
    };
    this.controls.onShutter = () => this.release();
    this.controls.onWheel = steps => {
      if (this.looksThroughCamera) {
        filmCamera.turnFocus(steps);
      }
    };
    this.controls.onKey = code => this.pressed(code);
    this.player.onStep = quiet => this.sound3d.step(quiet);
    this.player.onLand = speed => this.sound3d.land(speed);
    this.player.onFreewheel = () => this.sound3d.tick();
    this.simulation.onTreeFalling = () => {
      this.sound3d.creak(this.loudness(this.simulation.tree));
      this.say("Somewhere near the creek, wood starts to creak.");
    };
    this.simulation.onTreeDown = () => this.sound3d.thud(this.loudness(this.simulation.tree));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.leave());
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.leave());

    this.simulation.step(0);
    this.showStatus();
    state.ready = true;
  }

  private leave() {
    this.controls.destroy();
    this.sound3d.destroy();
  }

  private loudness(place: { x: number, z: number }): number {
    return 1 / (1 + Math.pow(Math.hypot(place.x - this.player.x, place.z - this.player.z) / 35, 2));
  }

  private get looksThroughCamera(): boolean {
    return this.raised > 0.75;
  }

  /** Whether the player can look through the camera: it's in their hands, or they stand at the tripod. */
  private get hasCamera(): boolean {
    const { player, simulation: { bike, tripod } } = this;
    return !tripod.placed || (!bike.ridden && player.chair == undefined && Math.hypot(player.x - tripod.x, player.z - tripod.z) < 1.9);
  }

  /** Points the 3D view, and what moves along with it. */
  private point(pose: Pose) {
    this.view.setPose(pose);
    this.simulation.plane.follow(pose);
  }

  private say(message: string) {
    this.state.message = message;
    this.messageLeft = 5;
  }

  private pressed(code: string) {
    const { filmCamera: camera, state } = this;
    const aiming = this.controls.aiming;
    if (this.shot || this.night) {
      return;
    }
    if (state.note) {
      state.note = "";
      return;
    }
    switch (code) {
      case "KeyE":
        if (aiming) {
          camera.changeShutter(1);
        } else {
          this.action?.();
        }
        break;
      case "KeyQ":
        if (aiming) {
          camera.changeShutter(-1);
        }
        break;
      case "KeyZ": camera.changeAperture(-1); break;
      case "KeyX": camera.changeAperture(1); break;
      case "KeyF":
        camera.autofocus = !camera.autofocus;
        break;
      case "KeyV": camera.switchLens(); break;
      case "KeyG":
        camera.manualExposure = !camera.manualExposure;
        this.say(camera.manualExposure ? "Manual exposure: the settings decide how bright the photo gets." : "Automatic exposure: every photo gets the right brightness.");
        break;
      case "KeyT":
        this.useTripod();
        break;
      case "Tab":
        // the page opens the album when the game lets go of the mouse with this
        state.playing = false;
        this.controls.release();
        this.game.events.emit("album");
        return;
      default: return;
    }
    if (aiming) {
      this.sound3d.click();
    }
  }

  private useTripod() {
    const { player, simulation: { bike, tripod } } = this;
    if (tripod.placed) {
      if (this.hasCamera) {
        tripod.pickUp();
        this.say("You pick up the tripod.");
      } else {
        this.say("The camera is still on the tripod. Go back there to pick it up.");
      }
    } else if (player.chair != undefined || player.waiting) {
      this.say("There is no room for the tripod here.");
    } else if (bike.ridden) {
      this.say("Get off the bike first.");
    } else {
      tripod.put({ ...player.pose(0, 1, this.controls.movement.crouch), roll: 0 });
      this.sightings = [];
      this.say("The camera is on the tripod. Walk away, and left click to take a photo from there.");
    }
  }

  /** Opens the shutter. */
  private release() {
    const { filmCamera: camera, simulation } = this;
    const remote = simulation.tripod.placed && !this.looksThroughCamera;
    if (!this.looksThroughCamera && !remote || this.shot || this.night || this.state.note) {
      return;
    }
    if (remote && camera.autofocus) {
      this.fromTripod(() => {
        this.view.render();
        camera.setFocus(1 / this.view.distanceAhead());
      });
    }
    if (remote) {
      this.hiker.place(this.player.stance);
    }
    const { shutter, aperture } = camera.display(simulation.sky.ev);
    const still: Pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };
    const [first, last] = [this.sightings[0], this.sightings[this.sightings.length - 1]];
    const follows = !remote && first && last && last.time - first.time > 0.03;
    this.shot = {
      exposure: new Exposure(this.view, simulation, camera),
      remote,
      places: this.whereEverythingIs(),
      followed: follows ? findFollowed(first, last, this.reach) : undefined,
      drift: follows ? movement(first, last) : still,
      stops: camera.overexposure(simulation.sky.ev),
      settings: `${camera.lens.focalLength}mm  ${camera.seconds < 1 ? `1/${shutter}` : shutter.replace('"', " s")}  f/${camera.manualExposure ? camera.fNumber : aperture}`,
    };
    this.sound3d.open();
  }

  /** How far from the middle a subject can be to be followed, as an angle. */
  private get reach(): number {
    return this.filmCamera.fov * Math.PI / 180 * 0.6;
  }

  private whereEverythingIs(): Map<Subject, Place> {
    return new Map([...this.simulation.subjects.filter(({ present }) => present), this.hiker].map(subject => [subject, { x: subject.x, y: subject.y, z: subject.z }]));
  }

  /** Does something with the view of the camera on the tripod, instead of the view of the player. */
  private fromTripod(action: () => void) {
    const { hiker, player, simulation, view } = this;
    const { fov } = view.world.camera;
    view.setFilmFov(this.filmCamera.fov);
    simulation.showThroughCamera(true);
    simulation.tripod.show(false);
    hiker.show(true);
    hiker.place(player.stance);
    this.point(simulation.tripod.pose);
    action();
    hiker.show(false);
    simulation.tripod.show(true);
    simulation.showThroughCamera(false);
    view.world.camera.fov = fov;
    this.point(this.pose);
  }

  /** Lets light onto the film for the time that has passed since the last frame. Returns how much of it was needed. */
  private expose(shot: Shot, dt: number, before: { pose: Pose, stance: ReturnType<SnapScene["bodies"]> }): number {
    const { player, simulation } = this;
    const { exposure, drift, followed } = shot;
    if (shot.remote) {
      let used = 0;
      const after = this.bodies();
      this.fromTripod(() => used = exposure.advance(dt, t => {
        // the lift moves with the world, and everything else about the player was already worked out for the whole frame
        const stance = mixStance(before.stance.body, after.body, t);
        this.hiker.place(player.chair == undefined ? stance : { ...stance, ...simulation.lift.seat(player.chair) });
        if (simulation.bike.ridden) {
          simulation.bike.draw(mixBike(before.stance.bike, after.bike, t));
        }
        return simulation.tripod.pose;
      }));
      if (simulation.bike.ridden) {
        simulation.bike.draw(after.bike);
      }
      return used;
    }
    const steady = (pose: Pose) => followed ? steer(pose, followed, this.reach) : pose;
    if (exposure.seconds > AT_ONCE) {
      return exposure.advance(dt, t => steady(mixPose(before.pose, this.pose, t)));
    }
    const { seconds } = exposure, start = this.pose;
    exposure.advance(seconds, t => steady({
      x: start.x + drift.x * t * seconds, y: start.y + drift.y * t * seconds, z: start.z + drift.z * t * seconds,
      yaw: start.yaw + drift.yaw * t * seconds, pitch: start.pitch + drift.pitch * t * seconds, roll: start.roll,
    }));
    this.turn(-drift.yaw * seconds, -drift.pitch * seconds);
    return Math.min(dt, seconds);
  }

  private bodies() {
    return { body: this.player.stance, bike: this.simulation.bike.place };
  }

  /** Turns the head of the player, or the camera on the tripod. */
  private turn(dx: number, dy: number) {
    const { tripod } = this.simulation;
    if (tripod.placed && this.looksThroughCamera) {
      tripod.look(dx, dy);
    } else {
      this.player.look(dx, dy);
    }
  }

  private finish({ exposure, remote, places, followed, stops, settings }: Shot) {
    const { filmCamera: camera, simulation, state } = this;
    this.sound3d.close();
    let seen: ReturnType<typeof judge> = [];
    const look = () => {
      seen = judge(this.view, camera, [...simulation.subjects, this.hiker], simulation.landscape.obstacles, { pose: exposure.first!, places }, exposure.last!, stops, followed);
    };
    if (remote) {
      this.fromTripod(look);
    } else {
      look();
    }
    const photo: Photo = {
      id: Date.now(),
      image: exposure.develop(stops),
      caption: caption(seen),
      settings,
      subjects: seen.filter(({ notes }) => notes[0] == "sharp").map(({ subject }) => subject.name),
      day: state.day,
    };
    state.photos.unshift(photo);
    state.lastPhoto = photo;
    storePhotos(state.photos);
    this.shot = undefined;
    this.catchingUp = 3;
  }

  update(time: number, delta: number) {
    if (!this.state.supported) {
      return;
    }
    const dt = Math.min(delta / 1000, 0.05);
    const { controls, filmCamera: camera, player, simulation, view, state } = this;
    const { lens, tripod } = simulation;
    const passed = (time - this.lastTime) / 1000;
    this.lastTime = time;
    if (!state.playing) {
      controls.takeMouse();
      if (this.shot) {
        // letting go of the mouse closes the shutter early
        this.shot = undefined;
      }
      this.point(this.pose);
      view.render();
      return;
    }

    const aiming = controls.aiming && !this.night && !state.note && this.hasCamera;
    if (controls.aiming && !this.hasCamera && !this.hinted) {
      this.say("You left the camera on the tripod. Left click takes a photo from there.");
    }
    this.hinted = controls.aiming;
    const byHand = this.shot && !this.shot.remote;
    this.raised = Phaser.Math.Clamp(this.raised + (aiming || byHand ? dt : -dt) * 6, 0, 1);
    // the longer the lens, the slower the view turns, as it would otherwise be impossible to aim
    let sensitivity = 0.0021 * (this.looksThroughCamera ? camera.fov / EYE_FOV : 1);
    if ((this.shot || this.catchingUp-- > 0) && passed > dt) {
      // making a photo can take longer than a frame. The world waits for that, so the mouse has to as well
      sensitivity *= dt / passed;
    }
    const [dx, dy] = controls.takeMouse();
    if (!this.night) {
      this.turn(dx * sensitivity, dy * sensitivity);
    }

    const before = { pose: this.pose, stance: this.bodies() };
    const atTripod = tripod.placed && this.looksThroughCamera;
    player.update(dt, controls.movement, atTripod || !!this.night || !!state.note);
    this.pose = atTripod ? tripod.pose : player.pose(simulation.time, this.looksThroughCamera ? 0.35 : 0.8, controls.movement.crouch);
    [lens.x, lens.z] = tripod.placed ? [tripod.x, tripod.z] : [this.pose.x, this.pose.z];

    view.world.camera.fov = EYE_FOV;
    if (this.looksThroughCamera) {
      view.setFilmFov(camera.fov);
    } else if (this.raised > 0) {
      view.world.camera.fov = EYE_FOV - this.raised * 14;
    }
    simulation.showThroughCamera(this.looksThroughCamera);
    tripod.show(!atTripod);

    let left = dt;
    if (this.shot) {
      left -= this.expose(this.shot, dt, before);
      if (this.shot.exposure.done) {
        this.finish(this.shot);
      }
    }
    const atFire = !aiming && !this.shot && controls.holds("KeyE") && this.nearFire && !state.prompt.startsWith("E:");
    simulation.step(left, atFire ? FIRE_CLOCK : 1);
    simulation.updateSky();
    if (simulation.bike.ridden) {
      simulation.bike.draw(simulation.bike.place);
    }
    this.passNight(dt);
    this.remember(dt);

    this.point(this.pose);
    view.render();
    if (this.looksThroughCamera && camera.autofocus && !this.shot) {
      camera.focusTowards(view.distanceAhead(), dt);
    }

    if (this.looksThroughCamera) {
      this.viewfinder.show(camera.display(simulation.sky.ev), !!this.shot || this.catchingUp > 0);
    } else {
      this.viewfinder.hide();
    }
    this.findAction();
    this.showStatus();
    this.sound3d.surroundings(Math.hypot(player.x - FALLS.x, player.z - FALLS.bottom), player.y, simulation.plane.loudness);
    this.messageLeft -= dt;
    if (this.messageLeft < 0 && state.message) {
      state.message = "";
    }
  }

  /** Keeps track of how the camera moved in the last moments, and everything that it can see. */
  private remember(dt: number) {
    if (!this.looksThroughCamera) {
      this.sightings = [];
      return;
    }
    const time = (this.sightings[this.sightings.length - 1]?.time ?? 0) + dt;
    this.sightings.push({ time, pose: this.pose, places: this.whereEverythingIs() });
    while (this.sightings.length > 2 && time - this.sightings[1].time > LOOKS_BACK) {
      this.sightings.shift();
    }
  }

  private get nearFire(): boolean {
    return this.player.chair == undefined && !this.simulation.bike.ridden && Math.hypot(this.player.x - CAMP.x, this.player.z - CAMP.z) < 2.6;
  }

  private findAction() {
    const { player, simulation, state } = this;
    const { bike, totem } = simulation;
    const near = (place: { x: number, z: number }, reach: number) => Math.hypot(player.x - place.x, player.z - place.z) < reach;
    let prompt = "";
    this.action = undefined;
    if (player.waiting) {
      prompt = "Waiting for the next chair";
    } else if (player.chair == undefined && !this.night) {
      const end = (["bottom", "top"] as const).find(end => near(simulation.lift.boardingPoint(end), 4));
      if (end) {
        prompt = `E: Take the chairlift ${end == "bottom" ? "up" : "down"}${bike.ridden ? ", with your bike on the side" : ""}`;
        this.action = () => player.waiting = end;
      } else if (bike.ridden) {
        prompt = Math.abs(bike.speed) < 0.6 ? "E: Get off the bike" : "";
        this.action = () => player.switchBike();
      } else if (totem.isBehind(player)) {
        prompt = "E: Read the note";
        this.action = () => state.note = totem.note;
      } else if (near(BOARD, 1.9) && player.z > BOARD.z) {
        prompt = `E: ${BOARD.prompt}`;
        this.action = () => state.note = BOARD.text;
      } else if (near(bike, 1.8)) {
        prompt = "E: Get on the bike";
        this.action = () => player.switchBike();
      } else if (near({ x: CAMP.x - 3.4, z: CAMP.z - 2.6 }, 2.9)) {
        prompt = "E: Sleep until the morning";
        this.action = () => this.night = { left: 3, slept: true };
      } else if (this.nearFire) {
        prompt = "Hold E: Sit by the fire and let time pass";
      } else if (simulation.tree.standing && near(simulation.tree, 2.2)) {
        prompt = "E: Lean on the dead tree";
        this.action = () => simulation.dropTree();
      }
    }
    if (state.note) {
      prompt = "";
      this.action = undefined;
    }
    if (state.prompt != prompt) {
      state.prompt = prompt;
    }
  }

  /** The day starts over after the night, however it ended. */
  private passNight(dt: number) {
    const { simulation, state } = this;
    if (!this.night && simulation.hour >= SLEEP_HOUR && !this.shot) {
      this.night = { left: 3, slept: false };
      this.say("You can't keep your eyes open any longer.");
    }
    if (!this.night) {
      return;
    }
    state.asleep = true;
    this.night.left -= dt;
    if (this.night.left < 0) {
      this.night = undefined;
      state.day++;
      state.asleep = false;
      simulation.startDay();
      this.player.goToCamp();
      this.pose = this.player.pose(simulation.time, 0, false);
      this.say("Morning. The same birds are singing the same song.");
    }
  }

  private showStatus() {
    const { state, simulation, filmCamera: camera } = this;
    const { tripod } = simulation;
    const minutes = Math.floor(simulation.hour % 24 * 12) * 5;
    const away = Math.hypot(this.player.x - tripod.x, this.player.z - tripod.z);
    const status: Partial<SnapState> = {
      clock: `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`,
      viewfinder: this.looksThroughCamera,
      lens: camera.lens.name,
      focus: `${camera.autofocus ? "AF" : "MF"} ${camera.focusLabel}`,
      tripod: tripod.placed ? (this.hasCamera ? "Tripod" : `Camera on the tripod, ${away.toFixed(0)} m away`) : "",
    };
    // Vue only needs to know when something changes
    for (const [key, value] of Object.entries(status) as [keyof SnapState, never][]) {
      if (state[key] !== value) {
        state[key] = value;
      }
    }
  }
}
