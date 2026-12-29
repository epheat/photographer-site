<template>
  <div>
    <!-- drawn here, as a picture file would end up in the build of the live site too -->
    <svg class="game-image" viewBox="0 0 48 36" shape-rendering="crispEdges" role="img" aria-label="mountains, seen through a viewfinder">
      <rect width="48" height="36" fill="#0b0b0b" />
      <rect x="3" y="2" width="42" height="28" fill="#e99b69" />
      <rect x="3" y="2" width="42" height="9" fill="#6d6a94" />
      <circle cx="33" cy="12" r="3" fill="#fff3d0" />
      <path d="M3 24 12 11 18 18 25 8 38 25 45 19V30H3Z" fill="#4a5570" />
      <path d="M25 8 21.5 13 24 12 26 14 28.4 12.4ZM12 11 9.5 14.6 12 13.6 14.4 14Z" fill="#eef2f8" />
      <path d="M3 26 6 20 8 25 11 18 14 26 17 21 20 27 34 27 37 20 40 26 42 22 45 27V30H3Z" fill="#22382c" />
      <g fill="none" stroke="#0b0b0b" stroke-width="0.6" shape-rendering="auto"><circle cx="24" cy="16" r="3" /><circle cx="24" cy="16" r="5" /><path d="M21 16h6" /></g>
      <path d="M18 32h2M22 32h2M27 32h2" stroke="#ff3a22" stroke-width="2" />
    </svg>
    <div class="game-text">
      <div class="game-title">snap <span class="tag">dev only</span></div>
      <p class="game-description">You're camping in the mountains with an old film camera, and every day is the same day. Find out what's worth a photo.</p>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue";

export default defineComponent({ name: "SnapLink" });
</script>

<style lang="scss" scoped>
.game-image {
  flex-shrink: 0;
  align-self: center;
  width: 100px;
}
.game-text {
  margin-left: 10px;
}
.game-title {
  font-weight: bold;
}
.tag {
  margin-left: 4px;
  padding: 1px 6px;
  border-radius: 8px;
  background-color: #2f4a3c;
  color: white;
  font-size: 11px;
  font-weight: normal;
}
</style>
