<template>
  <div class="album">
    <header>
      <span v-if="found.length">Photographed: {{ found.join(", ") }}</span>
      <span v-else>Photos of wildlife that are sharp get noted down here.</span>
      <button @click="open ? open = undefined : $emit('close')">Back</button>
    </header>
    <figure v-if="open" class="large">
      <img :src="open.image" :alt="open.caption" />
      <figcaption>
        <span>Day {{ open.day }}. {{ open.caption }}. {{ open.settings }}</span>
        <a :href="open.image" :download="`snap-${open.id}.png`"><button>Save</button></a>
        <button @click="remove(open.id)">Throw away</button>
      </figcaption>
    </figure>
    <p v-else-if="!photos.length">No photos yet.</p>
    <div v-else class="photos">
      <img v-for="photo in photos" :key="photo.id" :src="photo.image" :alt="photo.caption" :title="photo.caption" @click="open = photo" />
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, PropType } from "vue";
import type { Photo } from "@/phaser/snap/state";

export default defineComponent({
  name: "PhotoAlbum",
  props: {
    photos: { type: Array as PropType<Photo[]>, required: true },
  },
  emits: ["close", "remove"],
  data() {
    return { open: undefined as Photo | undefined };
  },
  computed: {
    found(): string[] {
      return [...new Set(this.photos.flatMap(photo => photo.subjects))].sort();
    },
  },
  methods: {
    remove(id: number) {
      this.open = undefined;
      this.$emit("remove", id);
    },
  },
});
</script>

<style lang="scss" scoped>
.album {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  height: 100%;
  padding: 2.5%;
}
header, figcaption {
  display: flex;
  align-items: center;
  gap: 12px;

  span {
    flex-grow: 1;
  }
}
.photos {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(22%, 1fr));
  gap: 10px;
  overflow: auto;

  img {
    width: 100%;
    cursor: pointer;
  }
}
img {
  image-rendering: pixelated;
}
.large {
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex-grow: 1;
  min-height: 0;
  margin: 0;

  img {
    flex-grow: 1;
    min-height: 0;
    object-fit: contain;
  }
}
</style>
