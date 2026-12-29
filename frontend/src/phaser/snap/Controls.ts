import { Movement } from "./Player";

/**
 * The keyboard and the mouse, which is captured while playing. These are the browser's own events, as the game needs movements
 * of the mouse without a pointer.
 */
export class Controls {
  readonly movement: Movement = { forward: 0, right: 0, run: false, crouch: false };
  /** Whether the camera is held up to the eye. */
  aiming = false;
  onKey: (code: string) => void = () => {};
  onShutter = () => {};
  onWheel: (steps: number) => void = () => {};
  onCapture: (captured: boolean) => void = () => {};
  private readonly keys = new Set<string>();
  private dx = 0;
  private dy = 0;
  private readonly listeners = new AbortController();

  constructor(private canvas: HTMLCanvasElement) {
    const options = { signal: this.listeners.signal };
    document.addEventListener("pointerlockchange", () => {
      if (!this.captured) {
        this.keys.clear();
        this.aiming = false;
        this.updateMovement();
      }
      this.onCapture(this.captured);
    }, options);
    document.addEventListener("mousemove", event => {
      if (this.captured) {
        this.dx += event.movementX;
        this.dy += event.movementY;
      }
    }, options);
    document.addEventListener("mousedown", event => {
      if (this.captured) {
        event.preventDefault();
        if (event.button == 0) {
          this.aiming = true;
        } else if (event.button == 2) {
          this.onShutter();
        }
      }
    }, options);
    document.addEventListener("mouseup", event => {
      if (event.button == 0) {
        this.aiming = false;
      }
    }, options);
    document.addEventListener("contextmenu", event => {
      if (this.captured) {
        event.preventDefault();
      }
    }, options);
    document.addEventListener("wheel", event => {
      if (this.captured) {
        event.preventDefault();
        // trackpads send many small steps, and a mouse sends a few large ones
        const delta = event.deltaMode == WheelEvent.DOM_DELTA_LINE ? event.deltaY * 33 : event.deltaY;
        this.onWheel(Math.max(-2, Math.min(2, delta / 100)));
      }
    }, { ...options, passive: false });
    document.addEventListener("keydown", event => {
      if (!this.captured || event.metaKey) {
        return;
      }
      event.preventDefault();
      if (event.code == "Space") {
        if (!event.repeat) {
          this.onShutter();
        }
      } else if (!event.repeat || event.code == "KeyE") {
        this.keys.add(event.code);
        this.updateMovement();
        if (!event.repeat) {
          this.onKey(event.code);
        }
      }
    }, options);
    document.addEventListener("keyup", event => {
      this.keys.delete(event.code);
      this.updateMovement();
    }, options);
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.updateMovement();
    }, options);
  }

  private get captured(): boolean {
    return document.pointerLockElement == this.canvas;
  }

  private updateMovement() {
    const pressed = (...codes: string[]) => codes.some(code => this.keys.has(code)) ? 1 : 0;
    this.movement.forward = pressed("KeyW", "ArrowUp") - pressed("KeyS", "ArrowDown");
    this.movement.right = pressed("KeyD", "ArrowRight") - pressed("KeyA", "ArrowLeft");
    this.movement.run = !!pressed("ShiftLeft", "ShiftRight");
    this.movement.crouch = !!pressed("KeyC");
  }

  holds(code: string): boolean {
    return this.keys.has(code);
  }

  /** How far the mouse moved since the last call, in pixels. */
  takeMouse(): [number, number] {
    const moved: [number, number] = [this.dx, this.dy];
    this.dx = this.dy = 0;
    return moved;
  }

  /** Returns false if the browser refuses, which it also does for a moment after the mouse was let go. */
  async capture(): Promise<boolean> {
    try {
      await this.canvas.requestPointerLock();
      return true;
    } catch {
      return false;
    }
  }

  release() {
    document.exitPointerLock();
  }

  destroy() {
    this.listeners.abort();
    if (this.captured) {
      this.release();
    }
  }
}
