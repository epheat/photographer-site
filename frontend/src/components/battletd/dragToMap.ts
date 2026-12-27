import { eventBus, events } from "@/phaser/battletd/events/EventBus";

// moving less than this is a tap
const DRAG_THRESHOLD = 8;
// what is being dragged stays this far above a finger, or it would be hidden underneath
const TOUCH_LIFT = 48;

/**
 * To be called when something is pressed that can be dragged onto the map. That needs `touch-action: none`, or the
 * browser takes the gesture for scrolling. A press without a drag still ends in a normal click.
 */
export function dragToMap(down: PointerEvent, onStart: () => void, onEnd: () => void) {
  if (down.button != 0) {
    return;
  }
  const lift = down.pointerType == "mouse" ? 0 : TOUCH_LIFT;
  const pointOf = ({ clientX, clientY }: PointerEvent) => ({ clientX, clientY: clientY - lift });
  let dragging = false;

  const move = (event: PointerEvent) => {
    if (event.pointerId != down.pointerId) {
      return;
    }
    if (!dragging && Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) >= DRAG_THRESHOLD) {
      dragging = true;
      onStart();
    }
    if (dragging) {
      eventBus.emit(events.dragOverMap, pointOf(event));
    }
  };
  const stop = (event: PointerEvent) => {
    if (event.pointerId != down.pointerId) {
      return;
    }
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
    if (!dragging) {
      return;
    }
    if (event.type == "pointerup") {
      eventBus.emit(events.dropOnMap, pointOf(event));
      ignoreNextClick();
    } else {
      eventBus.emit(events.cancelDrag);
    }
    onEnd();
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", stop);
  window.addEventListener("pointercancel", stop);
}

/** Letting go over the place where the drag started counts as a click, which would select it again. */
function ignoreNextClick() {
  const ignore = (event: Event) => event.stopPropagation();
  window.addEventListener("click", ignore, { capture: true, once: true });
  setTimeout(() => window.removeEventListener("click", ignore, { capture: true }), 50);
}
