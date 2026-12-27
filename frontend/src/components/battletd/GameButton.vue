<template>
  <button type="button" class="battletd-button" :class="variant">
    <slot />
  </button>
</template>
<script lang="ts">
import { defineComponent, PropType } from "vue";

export default defineComponent({
  props: {
    variant: {
      type: String as PropType<"default" | "primary" | "danger">,
      default: "default",
    },
  },
})
</script>

<style lang="scss" scoped>
.battletd-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 12px;
  border: 1px solid var(--td-border);
  border-radius: 8px;
  background-color: var(--td-raised);
  color: var(--td-text);
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.15s, border-color 0.15s;

  &:hover:not(:disabled) {
    background-color: var(--td-hover);
  }
  &:active:not(:disabled) {
    transform: translateY(1px);
  }
  &:focus-visible {
    outline: 2px solid var(--td-accent);
    outline-offset: 1px;
  }
  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  &.primary {
    border-color: transparent;
    background-color: var(--td-accent);
    color: #1b1d2a;

    &:hover:not(:disabled) {
      background-color: #ffe07a;
    }
  }
  &.danger {
    border-color: transparent;
    background-color: #b83a45;

    &:hover:not(:disabled) {
      background-color: #d04a55;
    }
  }
}
</style>
