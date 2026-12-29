<template>
  <div class="snap-page">
    <div ref="stage" class="stage" :class="{ playing: state.playing }">
      <div :id="containerId" class="game" />

      <div class="night" :class="{ asleep: state.asleep }" />

      <template v-if="state.playing">
        <div v-if="!state.viewfinder" class="clock">Day {{ state.day }}, {{ state.clock }}<div v-if="state.tripod">{{ state.tripod }}</div></div>
        <div v-if="state.viewfinder" class="barrel">
          <span>{{ state.lens }}</span><span>{{ state.focus }}</span><span v-if="state.tripod">{{ state.tripod }}</span>
        </div>
        <div v-if="state.note" class="note">
          <p v-for="paragraph in state.note.split('\n\n')" :key="paragraph">{{ paragraph }}</p>
          <small>E: Put it back</small>
        </div>
        <div v-if="state.prompt && !state.viewfinder" class="prompt">{{ state.prompt }}</div>
      </template>
      <div v-if="state.message" class="message">{{ state.message }}</div>
      <Transition name="print">
        <div v-if="showPrint && state.playing && state.lastPhoto" :key="state.lastPhoto.id" class="print">
          <img :src="state.lastPhoto.image" alt="the photo you just took" />
          <div>{{ state.lastPhoto.caption }}</div>
          <small>{{ state.lastPhoto.settings }}</small>
        </div>
      </Transition>

      <div v-if="!state.playing" class="menu">
        <p v-if="!state.supported">This game needs WebGL, which this browser doesn't have.</p>
        <p v-else-if="!state.ready">Growing the forest…</p>
        <PhotoAlbum v-else-if="albumOpen" :photos="state.photos" @close="albumOpen = false" @remove="removePhoto" />
        <template v-else>
          <h1>snap</h1>
          <div class="buttons">
            <button class="primary" @click="play">{{ started ? "Continue" : "Wake up" }}</button>
            <button @click="albumOpen = true">Photos ({{ state.photos.length }})</button>
            <button @click="toggleFullscreen">Full screen</button>
          </div>
          <p v-if="refused">The browser didn't let the game use the mouse. Wait a second, and then click again.</p>
          <p v-if="noMouse">You need a keyboard and a mouse to play this for now.</p>
          <dl class="controls">
            <template v-for="[keys, action] in controls" :key="keys">
              <dt>{{ keys }}</dt><dd>{{ action }}</dd>
            </template>
          </dl>
        </template>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, markRaw } from "vue";
import PhotoAlbum from "@/components/snap/PhotoAlbum.vue";
import { SnapGame } from "@/phaser/snap/Snap";
import { loadPhotos, SnapState, storePhotos } from "@/phaser/snap/state";

export default defineComponent({
  name: "SnapPage",
  components: { PhotoAlbum },
  data() {
    return {
      containerId: "snap-game",
      state: Object.assign(new SnapState(), { photos: loadPhotos() }) as SnapState,
      game: undefined as SnapGame | undefined,
      started: false,
      albumOpen: false,
      showPrint: false,
      refused: false,
      printTimer: undefined as number | undefined,
      noMouse: !window.matchMedia("(any-pointer: fine)").matches,
      controls: [
        ["W A S D", "Walk, or ride the bike (Shift to go faster, C to crouch)"],
        ["Space", "Jump"],
        ["Hold right click", "Look through the camera"],
        ["Left click", "Take the photo"],
        ["Mouse wheel", "Focus"],
        ["F", "Autofocus on or off"],
        ["Q / E", "Slower or faster shutter, with the camera up"],
        ["Z / X", "Wider or narrower aperture"],
        ["V", "Switch between the 50mm and 135mm lens"],
        ["T", "Leave the camera on the tripod, or pick it up. Left click works from anywhere"],
        ["G", "Automatic or manual exposure"],
        ["E", "Use what's in front of you"],
        ["Tab", "Look at your photos"],
      ],
    };
  },
  watch: {
    "state.lastPhoto"() {
      this.showPrint = true;
      window.clearTimeout(this.printTimer);
      this.printTimer = window.setTimeout(() => this.showPrint = false, 4500);
    },
    "state.playing"(playing: boolean) {
      if (playing) {
        this.started = true;
        this.albumOpen = false;
      }
    },
  },
  mounted() {
    // lets the page show that it's loading first
    window.setTimeout(() => {
      if (this.$el.isConnected) {
        this.game = markRaw(new SnapGame(this.containerId, this.state as SnapState));
        this.game.events.on("album", () => this.albumOpen = true);
      }
    }, 50);
  },
  beforeUnmount() {
    window.clearTimeout(this.printTimer);
    this.game?.destroy(true);
  },
  methods: {
    async play() {
      this.refused = await this.game?.play() === false;
    },
    removePhoto(id: number) {
      this.state.photos = this.state.photos.filter(photo => photo.id != id);
      storePhotos(this.state.photos);
    },
    toggleFullscreen() {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        (this.$refs.stage as HTMLElement).requestFullscreen?.();
      }
    },
  },
});
</script>

<style lang="scss" scoped>
.snap-page {
  display: flex;
  justify-content: center;
  align-items: center;
  min-width: 0;
  background-color: #10140f;
}
.stage {
  position: relative;
  container-type: inline-size;
  width: min(100%, calc((100vh - 70px) * 16 / 9));
  aspect-ratio: 16 / 9;
  overflow: hidden;
  background-color: black;
  color: #f1ecdc;
  font-family: ui-monospace, Menlo, Consolas, monospace;
  font-size: max(11px, 1.45cqw);

  &:fullscreen {
    width: 100vw;
    height: 100vh;
    aspect-ratio: auto;
  }
}
.game {
  position: absolute;
  inset: 0;

  :deep(canvas) {
    display: block;
    width: 100% !important;
    height: 100% !important;
    object-fit: contain;
    image-rendering: pixelated;
  }
}
.night {
  position: absolute;
  inset: 0;
  background-color: black;
  opacity: 0;
  transition: opacity 1s;
  pointer-events: none;

  &.asleep {
    opacity: 1;
    transition-duration: 2s;
  }
}
.clock, .prompt, .message, .barrel {
  position: absolute;
  pointer-events: none;
  text-shadow: 0 1px 2px black, 0 0 4px black;
}
.clock {
  top: 2%;
  left: 2%;
  opacity: 0.8;
}
.prompt, .message {
  left: 0;
  right: 0;
  text-align: center;
}
.prompt {
  bottom: 22%;
}
.message {
  bottom: 12%;
  z-index: 1;
}
.barrel {
  left: 13%;
  bottom: 2.2%;
  display: flex;
  gap: 1.2em;
  color: #a39c88;
  font-size: max(9px, 1.1cqw);
  // the numbers change width while focusing, and nothing else should move then
  font-variant-numeric: tabular-nums;
}
.note {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 1;
  width: 38%;
  padding: 1.8em 2em 1.2em;
  translate: -50% -50%;
  rotate: -0.8deg;
  background-color: #efe7d0;
  color: #2f2a24;
  line-height: 1.5;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.6);
  pointer-events: none;

  p {
    margin: 0 0 1em;
  }
  small {
    color: #8b7f69;
  }
}
.print {
  position: absolute;
  right: 2%;
  bottom: 4%;
  width: 25%;
  padding: 0.7% 0.7% 0.9%;
  background-color: #f6f2e6;
  color: #33302a;
  font-size: max(9px, 1.05cqw);
  rotate: 1.5deg;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.6);
  pointer-events: none;

  img {
    display: block;
    width: 100%;
    margin-bottom: 4px;
    image-rendering: pixelated;
  }
}
.print-enter-active, .print-leave-active {
  transition: transform 0.45s ease-out, opacity 0.45s;
}
.print-enter-from, .print-leave-to {
  transform: translateY(60%);
  opacity: 0;
}
.menu {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: safe center;
  overflow: auto;
  background-color: rgba(12, 18, 14, 0.72);

  h1 {
    margin: 0 0 0.3em;
    font-size: 3.4em;
    letter-spacing: 0.08em;
  }
}
.buttons {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
}
.menu :deep(button) {
  padding: 0.5em 1.1em;
  border: 1px solid #f1ecdc;
  background-color: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;

  &:hover, &.primary {
    background-color: #f1ecdc;
    color: #1c211a;
  }
}
.controls {
  display: grid;
  grid-template-columns: auto auto;
  gap: 0.15em 1.4em;
  margin: 1.4em 0 0;
  font-size: 0.88em;

  dt {
    text-align: right;
    color: #e6b866;
  }
  dd {
    margin: 0;
  }
}
</style>
