import { FilmCamera } from '../frontend/src/phaser/snap/camera/FilmCamera';
import { apertureDiameter, blurDiameter, exposureValue, lensPoint, LENSES, meteredAperture, SHUTTER_SPEEDS, verticalFov } from '../frontend/src/phaser/snap/camera/optics';

describe('the optics of snap', () => {
  test('what is in focus is sharp, and blur grows on both sides of it', () => {
    const blur = (distance: number) => blurDiameter(135, 2, 1 / 5, distance);
    expect(blur(5)).toBeCloseTo(0);
    expect(blur(4)).toBeGreaterThan(blur(4.5));
    expect(blur(50)).toBeGreaterThan(blur(8));
  });

  test('blur matches the thin lens formula', () => {
    // f² / (N (s - f)) for a background at infinity: 50mm f/1.4, focused at 2 m
    expect(blurDiameter(50, 1.4, 1 / 2, 1e9)).toBeCloseTo(2500 / (1.4 * 1950), 5);
  });

  test('it matches what comes out of looking through the edges of the lens, which is how photos are made', () => {
    // two rays from opposite edges of the lens to a point 3 m away cross the focused plane this far apart
    const opening = apertureDiameter(50, 1.4), focused = 6, distance = 3;
    const onPlane = opening * Math.abs(focused - distance) / distance;
    // the simulated film is one focal length behind the lens. Real film is a bit further away when it's focused up close
    const onFilm = onPlane / focused * 50;
    expect(onFilm / blurDiameter(50, 1.4, 1 / focused, distance)).toBeCloseTo(1, 1);
  });

  test('focusing at infinity works', () => {
    expect(blurDiameter(50, 2, 0, 1e9)).toBeCloseTo(0);
    expect(blurDiameter(50, 2, 0, 5)).toBeCloseTo(0.25);
  });

  test('a stop of shutter speed is worth a stop of aperture', () => {
    expect(exposureValue(1 / 125, 5.6)).toBeCloseTo(exposureValue(1 / 60, 8), 0);
    expect(meteredAperture(exposureValue(1 / 125, 8), 1 / 125)).toBeCloseTo(8);
  });

  test('a 50mm lens sees 27 degrees from top to bottom', () => {
    expect(verticalFov(50)).toBeCloseTo(27, 0);
  });

  test('the points of the lens fill it evenly', () => {
    const points = Array.from({ length: 128 }, (_, i) => lensPoint(i, false));
    const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
    expect(Math.max(...points.map(([x, y]) => Math.hypot(x, y)))).toBeLessThanOrEqual(1);
    expect(Math.abs(mean(points.map(([x]) => x)))).toBeLessThan(0.05);
    expect(Math.abs(mean(points.map(([, y]) => y)))).toBeLessThan(0.05);
  });

  test('the camera has the shutter speeds of a Canon A-1, and stays within them', () => {
    const camera = new FilmCamera();
    camera.changeShutter(-99);
    expect(camera.seconds).toBe(1 / 1000);
    camera.changeShutter(99);
    expect(camera.seconds).toBe(30);
    expect(SHUTTER_SPEEDS).toHaveLength(16);
  });

  test('switching lenses keeps the settings possible', () => {
    const camera = new FilmCamera();
    camera.changeAperture(-99);
    camera.setFocus(1 / 0.5);
    camera.switchLens();
    expect(camera.fNumber).toBe(LENSES[1].widest);
    expect(1 / camera.focus).toBeCloseTo(LENSES[1].closest);
  });

  test('only manual exposure can get the brightness wrong', () => {
    const camera = new FilmCamera();
    camera.changeShutter(99);
    expect(camera.overexposure(13)).toBe(0);
    camera.manualExposure = true;
    expect(camera.overexposure(13)).toBeGreaterThan(5);
  });
});
