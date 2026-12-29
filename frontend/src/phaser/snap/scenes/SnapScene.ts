import Phaser from "phaser";
import { Exposure } from "../camera/Exposure";
import { FilmCamera } from "../camera/FilmCamera";
import { caption, judge, Place } from "../camera/judge";
import { blurPerDioptre, FILM_WIDTH } from "../camera/optics";
import { Viewfinder } from "../camera/Viewfinder";
import { viewShader } from "../camera/viewShader";
import { FRAME, HEIGHT, Pose, WIDTH, WorldView } from "../camera/WorldView";
import { Controls } from "../Controls";
import { Player } from "../Player";
import { Sound } from "../sound";
import { Photo, SnapState, storePhotos } from "../state";
import { Subject } from "../world/Subject";
import { createTextures } from "../world/textures";
import { Simulation, SLEEP_HOUR } from "../world/Simulation";
import { CAMP, FALLS } from "../world/terrain";

const EYE_FOV = 68;
const PIXELS_PER_MM = FRAME.width / FILM_WIDTH;
/** How much faster the day goes by while sitting at the fire. */
const FIRE_CLOCK = 40;

interface Shot { exposure: Exposure, pose: Pose, places: Map<Subject, Place>, stops: number, settings: string }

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
        if (this.player.chair == undefined && !this.player.waiting) {
          camera.tripod = !camera.tripod;
          this.say(camera.tripod ? "The camera is on the tripod. Press T to pick it up again." : "You pick up the tripod.");
        }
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

  /** Opens the shutter. */
  private release() {
    if (!this.looksThroughCamera || this.shot || this.night) {
      return;
    }
    const { filmCamera: camera, simulation } = this;
    const { shutter, aperture } = camera.display(simulation.sky.ev);
    const stops = camera.overexposure(simulation.sky.ev);
    this.shot = {
      exposure: new Exposure(this.view, simulation, camera),
      pose: this.pose,
      places: new Map(simulation.wildlife.animals.map(animal => [animal, { x: animal.x, y: animal.y, z: animal.z }])),
      stops,
      settings: `${camera.lens.focalLength}mm  ${camera.seconds < 1 ? `1/${shutter}` : shutter.replace('"', " s")}  f/${camera.manualExposure ? camera.fNumber : aperture}`,
    };
    this.sound3d.open();
  }

  private finish({ exposure, pose, places, stops, settings }: Shot) {
    const { filmCamera: camera, simulation, state } = this;
    this.sound3d.close();
    const seen = judge(this.view, camera, simulation.wildlife.animals, simulation.landscape.obstacles, { pose, places }, this.pose, stops);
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
  }

  update(_time: number, delta: number) {
    if (!this.state.supported) {
      return;
    }
    const dt = Math.min(delta / 1000, 0.05);
    const { controls, filmCamera: camera, player, simulation, view, state } = this;
    if (!state.playing) {
      controls.takeMouse();
      if (this.shot) {
        // letting go of the mouse closes the shutter early
        this.shot = undefined;
      }
      view.setPose(this.pose);
      view.render();
      return;
    }

    const aiming = controls.aiming && !this.night;
    this.raised = Phaser.Math.Clamp(this.raised + (aiming || this.shot ? dt : -dt) * 6, 0, 1);
    // the longer the lens, the slower the view turns, as it would otherwise be impossible to aim
    const sensitivity = 0.0021 * (this.looksThroughCamera ? camera.fov / EYE_FOV : 1);
    const [dx, dy] = controls.takeMouse();
    if (!this.night) {
      player.look(dx * sensitivity, dy * sensitivity);
    }

    const before = this.pose;
    const still = camera.tripod || !!this.night;
    player.update(dt, controls.movement, still);
    this.pose = player.pose(simulation.time, camera.tripod ? 1 : this.looksThroughCamera ? 0.35 : 0.8, controls.movement.crouch);

    view.world.camera.fov = EYE_FOV;
    if (this.looksThroughCamera) {
      view.setFilmFov(camera.fov);
    } else if (this.raised > 0) {
      view.world.camera.fov = EYE_FOV - this.raised * 14;
    }
    simulation.wildlife.showThroughCamera(this.looksThroughCamera);

    let left = dt;
    if (this.shot) {
      left -= this.shot.exposure.advance(before, this.pose, dt);
      if (this.shot.exposure.done) {
        this.finish(this.shot);
      }
    }
    const atFire = !aiming && !this.shot && controls.holds("KeyE") && this.nearFire;
    simulation.step(left, atFire ? FIRE_CLOCK : 1);
    simulation.updateSky();
    this.passNight(dt);

    view.setPose(this.pose);
    view.render();
    if (this.looksThroughCamera && camera.autofocus && !this.shot) {
      camera.focusTowards(view.distanceAhead(), dt);
    }

    if (this.looksThroughCamera) {
      this.viewfinder.show(camera.display(simulation.sky.ev), !!this.shot);
    } else {
      this.viewfinder.hide();
    }
    this.findAction();
    this.showStatus();
    this.sound3d.surroundings(Math.hypot(player.x - FALLS.x, player.z - FALLS.bottom), player.y);
    this.messageLeft -= dt;
    if (this.messageLeft < 0 && state.message) {
      state.message = "";
    }
  }

  private get nearFire(): boolean {
    return this.player.chair == undefined && Math.hypot(this.player.x - CAMP.x, this.player.z - CAMP.z) < 2.6;
  }

  private findAction() {
    const { player, simulation, state, filmCamera: camera } = this;
    const near = (place: { x: number, z: number }, reach: number) => Math.hypot(player.x - place.x, player.z - place.z) < reach;
    let prompt = "";
    this.action = undefined;
    if (player.waiting) {
      prompt = "Waiting for the next chair";
    } else if (player.chair == undefined && !camera.tripod && !this.night) {
      const end = (["bottom", "top"] as const).find(end => near(simulation.lift.boardingPoint(end), 4));
      if (end) {
        prompt = `E: Take the chairlift ${end == "bottom" ? "up" : "down"}`;
        this.action = () => player.waiting = end;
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
      this.filmCamera.tripod = false;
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
    const minutes = Math.floor(simulation.hour * 12) * 5;
    const status: Partial<SnapState> = {
      clock: `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`,
      viewfinder: this.looksThroughCamera,
      lens: camera.lens.name,
      focus: `${camera.autofocus ? "AF" : "MF"} ${camera.focusLabel}`,
      tripod: camera.tripod,
    };
    // Vue only needs to know when something changes
    for (const [key, value] of Object.entries(status) as [keyof SnapState, never][]) {
      if (state[key] !== value) {
        state[key] = value;
      }
    }
  }
}
