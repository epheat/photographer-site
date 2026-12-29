import { clamp } from "../world/random";
import { APERTURES, exposureValue, focusDistance, Lens, LENSES, meteredAperture, SHUTTER_SPEEDS, verticalFov } from "./optics";

/** The camera in the player's hands: a Canon A-1, and how it's set. */
export class FilmCamera {
  lens: Lens = LENSES[0];
  shutter = SHUTTER_SPEEDS.findIndex(speed => speed.label == "125");
  aperture = 2;
  /** 1 / distance in metres, so 0 is infinity. */
  focus = 1 / 8;
  autofocus = false;
  /** If it's off, the photo always comes out as bright as the scene, whatever the settings. */
  manualExposure = false;
  tripod = false;

  get seconds(): number {
    return SHUTTER_SPEEDS[this.shutter].seconds;
  }

  get fNumber(): number {
    return Math.max(APERTURES[this.aperture], this.lens.widest);
  }

  get fov(): number {
    return verticalFov(this.lens.focalLength);
  }

  changeShutter(steps: number) {
    this.shutter = clamp(this.shutter + steps, 0, SHUTTER_SPEEDS.length - 1);
  }

  changeAperture(steps: number) {
    const widest = APERTURES.indexOf(this.lens.widest);
    this.aperture = clamp(Math.max(this.aperture, widest) + steps, widest, APERTURES.length - 1);
  }

  turnFocus(amount: number) {
    this.autofocus = false;
    // finer steps when it's far away, where a small turn already moves the focus by metres
    this.setFocus(this.focus + amount * (0.012 + this.focus * 0.09));
  }

  setFocus(focus: number) {
    this.focus = clamp(focus, 0, 1 / this.lens.closest);
    if (this.focus < 0.002) {
      this.focus = 0;
    }
  }

  focusTowards(distance: number, dt: number) {
    const target = clamp(1 / distance, 0, 1 / this.lens.closest);
    this.setFocus(this.focus + (target - this.focus) * Math.min(1, dt * 9));
  }

  switchLens() {
    this.lens = LENSES[(LENSES.indexOf(this.lens) + 1) % LENSES.length];
    this.changeAperture(0);
    this.setFocus(this.focus);
  }

  /** How much too bright the photo will be, in stops. Negative is too dark. */
  overexposure(sceneEv: number): number {
    return this.manualExposure ? sceneEv + 2 - exposureValue(this.seconds, this.fNumber) : 0;
  }

  /** The six characters of the display under the viewfinder: the shutter speed, and then the aperture. */
  display(sceneEv: number): { shutter: string, aperture: string, manual: boolean } {
    // in manual, the A-1 shows the aperture that its meter would choose, for the player to compare or to ignore
    const metered = clamp(meteredAperture(sceneEv + 2, this.seconds), this.lens.widest, 22);
    const aperture = this.manualExposure
      ? APERTURES.reduce((best, stop) => Math.abs(Math.log(stop / metered)) < Math.abs(Math.log(best / metered)) ? stop : best)
      : this.fNumber;
    return { shutter: SHUTTER_SPEEDS[this.shutter].label, aperture: `${aperture}`, manual: this.manualExposure };
  }

  get focusLabel(): string {
    const distance = focusDistance(this.focus);
    return distance > 200 ? "∞" : `${distance.toFixed(distance < 10 ? 1 : 0)} m`;
  }
}
