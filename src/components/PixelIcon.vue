<script setup lang="ts">
export type PixelIconName =
  | 'home'
  | 'list'
  | 'plus'
  | 'ticket'
  | 'star'
  | 'star-empty'
  | 'heart'
  | 'check'
  | 'search'
  | 'dice'
  | 'popcorn'
  | 'trophy'
  | 'sparkle'
  | 'snowflake'
  | 'calendar'
  | 'grid'
  | 'rows'
  | 'moon'
  | 'folder'
  | 'layout'
  | 'database'
  | 'sliders'
  | 'pencil'
  | 'upload'
  | 'close'
  | 'arrow-ne'
  | 'sound'
  | 'update'

withDefaults(defineProps<{
  name: PixelIconName
  size?: number
}>(), {
  size: 16,
})
</script>

<template>
  <svg
    class="px-icon"
    :width="size"
    :height="size"
    viewBox="0 0 16 16"
    fill="none"
    shape-rendering="crispEdges"
    aria-hidden="true"
  >
    <!-- Cozy Pixel Cinema House -->
    <template v-if="name === 'home'">
      <rect x="7" y="1" width="2" height="2" fill="#ff7a8a" />
      <rect x="5" y="3" width="6" height="2" fill="#ff7a8a" />
      <rect x="3" y="5" width="10" height="2" fill="#ff5d73" />
      <rect x="1" y="7" width="14" height="2" fill="#2e2444" />
      <rect x="3" y="8" width="10" height="6" fill="#fffdf7" />
      <rect x="2" y="8" width="1" height="7" fill="#2e2444" />
      <rect x="13" y="8" width="1" height="7" fill="#2e2444" />
      <rect x="2" y="14" width="12" height="1" fill="#2e2444" />
      <rect x="6" y="10" width="4" height="4" fill="#ffd452" />
      <rect x="7" y="11" width="1" height="1" fill="#2e2444" />
      <rect x="11" y="2" width="2" height="3" fill="#2e2444" />
    </template>

    <!-- Cute Pixel Filmstrip / Movie List -->
    <template v-else-if="name === 'list'">
      <rect x="2" y="2" width="12" height="12" fill="#2e2444" />
      <rect x="3" y="3" width="10" height="10" fill="#fffdf7" />
      <rect x="3" y="3" width="2" height="10" fill="#6dc8ff" />
      <rect x="4" y="4" width="1" height="1" fill="#2e2444" />
      <rect x="4" y="7" width="1" height="1" fill="#2e2444" />
      <rect x="4" y="10" width="1" height="1" fill="#2e2444" />
      <rect x="6" y="4" width="6" height="2" fill="#ffd452" />
      <rect x="6" y="7" width="5" height="2" fill="#7be8b5" />
      <rect x="6" y="10" width="6" height="2" fill="#ff8f9e" />
    </template>

    <!-- Chunky Pixel Sparkle Plus -->
    <template v-else-if="name === 'plus'">
      <rect x="6" y="2" width="4" height="12" fill="#2e2444" />
      <rect x="2" y="6" width="12" height="4" fill="#2e2444" />
      <rect x="7" y="3" width="2" height="10" fill="#fffdf7" />
      <rect x="3" y="7" width="10" height="2" fill="#fffdf7" />
      <rect x="12" y="2" width="2" height="2" fill="#ff7a8a" />
      <rect x="2" y="12" width="2" height="2" fill="#7be8b5" />
    </template>

    <!-- Cute Pixel Cinema Ticket -->
    <template v-else-if="name === 'ticket'">
      <rect x="1" y="4" width="14" height="8" fill="currentColor" />
      <rect x="2" y="5" width="12" height="6" fill="#fffdf7" />
      <rect x="1" y="7" width="2" height="2" fill="currentColor" />
      <rect x="13" y="7" width="2" height="2" fill="currentColor" />
      <rect x="5" y="5" width="1" height="2" fill="currentColor" />
      <rect x="5" y="9" width="1" height="2" fill="currentColor" />
      <rect x="8" y="6" width="4" height="2" fill="#ff7a8a" />
      <rect x="8" y="9" width="3" height="1" fill="#ffd452" />
    </template>

    <!-- Plump Golden Pixel Star -->
    <template v-else-if="name === 'star'">
      <rect x="7" y="1" width="2" height="2" fill="#f5a600" />
      <rect x="6" y="3" width="4" height="2" fill="#ffd452" />
      <rect x="1" y="5" width="14" height="2" fill="#ffd452" />
      <rect x="2" y="7" width="12" height="2" fill="#ffc42e" />
      <rect x="4" y="9" width="8" height="2" fill="#ffc42e" />
      <rect x="3" y="11" width="4" height="2" fill="#f5a600" />
      <rect x="9" y="11" width="4" height="2" fill="#f5a600" />
      <rect x="2" y="13" width="3" height="2" fill="#e08c00" />
      <rect x="11" y="13" width="3" height="2" fill="#e08c00" />
      <rect x="7" y="4" width="2" height="2" fill="#fff8d6" />
    </template>

    <!-- Outline Pixel Star -->
    <template v-else-if="name === 'star-empty'">
      <rect x="7" y="2" width="2" height="2" fill="currentColor" opacity="0.55" />
      <rect x="6" y="4" width="1" height="2" fill="currentColor" opacity="0.55" />
      <rect x="9" y="4" width="1" height="2" fill="currentColor" opacity="0.55" />
      <rect x="2" y="6" width="4" height="1" fill="currentColor" opacity="0.55" />
      <rect x="10" y="6" width="4" height="1" fill="currentColor" opacity="0.55" />
      <rect x="3" y="7" width="2" height="2" fill="currentColor" opacity="0.55" />
      <rect x="11" y="7" width="2" height="2" fill="currentColor" opacity="0.55" />
      <rect x="4" y="9" width="2" height="2" fill="currentColor" opacity="0.55" />
      <rect x="10" y="9" width="2" height="2" fill="currentColor" opacity="0.55" />
      <rect x="3" y="11" width="3" height="2" fill="currentColor" opacity="0.55" />
      <rect x="10" y="11" width="3" height="2" fill="currentColor" opacity="0.55" />
      <rect x="6" y="10" width="4" height="1" fill="currentColor" opacity="0.55" />
    </template>

    <!-- Plump Kawaii Pixel Heart -->
    <template v-else-if="name === 'heart'">
      <rect x="3" y="3" width="4" height="2" fill="#ff5d73" />
      <rect x="9" y="3" width="4" height="2" fill="#ff5d73" />
      <rect x="2" y="5" width="12" height="3" fill="#ff5d73" />
      <rect x="3" y="8" width="10" height="2" fill="#ff5d73" />
      <rect x="5" y="10" width="6" height="2" fill="#e8435a" />
      <rect x="7" y="12" width="2" height="2" fill="#e8435a" />
      <rect x="4" y="5" width="2" height="2" fill="#ffc4cc" />
    </template>

    <!-- Crisp Pixel Checkmark -->
    <template v-else-if="name === 'check'">
      <rect x="12" y="4" width="2" height="2" fill="currentColor" />
      <rect x="10" y="6" width="2" height="2" fill="currentColor" />
      <rect x="8" y="8" width="2" height="2" fill="currentColor" />
      <rect x="6" y="10" width="2" height="2" fill="currentColor" />
      <rect x="4" y="8" width="2" height="2" fill="currentColor" />
      <rect x="2" y="6" width="2" height="2" fill="currentColor" />
    </template>

    <!-- Pixel Magnifying Glass -->
    <template v-else-if="name === 'search'">
      <rect x="4" y="2" width="5" height="2" fill="currentColor" />
      <rect x="2" y="4" width="2" height="5" fill="currentColor" />
      <rect x="9" y="4" width="2" height="5" fill="currentColor" />
      <rect x="4" y="9" width="5" height="2" fill="currentColor" />
      <rect x="4" y="4" width="5" height="5" fill="#94daff" opacity="0.6" />
      <rect x="5" y="5" width="2" height="1" fill="#ffffff" />
      <rect x="10" y="10" width="2" height="2" fill="currentColor" />
      <rect x="12" y="12" width="2" height="2" fill="currentColor" />
    </template>

    <!-- Cute Pixel Lucky Gacha Dice -->
    <template v-else-if="name === 'dice'">
      <rect x="2" y="2" width="12" height="12" fill="#2e2444" />
      <rect x="3" y="3" width="10" height="10" fill="#fffdf7" />
      <rect x="4" y="4" width="2" height="2" fill="#ff5d73" />
      <rect x="10" y="4" width="2" height="2" fill="#2e2444" />
      <rect x="7" y="7" width="2" height="2" fill="#7c5ce6" />
      <rect x="4" y="10" width="2" height="2" fill="#2e2444" />
      <rect x="10" y="10" width="2" height="2" fill="#ff5d73" />
    </template>

    <!-- Cute Pixel Cinema Popcorn -->
    <template v-else-if="name === 'popcorn'">
      <rect x="4" y="2" width="3" height="3" fill="#fff6cf" />
      <rect x="7" y="1" width="3" height="3" fill="#ffe178" />
      <rect x="10" y="2" width="3" height="3" fill="#fff6cf" />
      <rect x="3" y="4" width="10" height="2" fill="#ffd452" />
      <rect x="3" y="6" width="10" height="8" fill="#2e2444" />
      <rect x="4" y="7" width="2" height="6" fill="#ff6678" />
      <rect x="6" y="7" width="2" height="6" fill="#fffdf7" />
      <rect x="8" y="7" width="2" height="6" fill="#ff6678" />
      <rect x="10" y="7" width="2" height="6" fill="#fffdf7" />
    </template>

    <!-- Golden Pixel Trophy -->
    <template v-else-if="name === 'trophy'">
      <rect x="4" y="2" width="8" height="6" fill="#ffd452" />
      <rect x="2" y="3" width="2" height="3" fill="#f5a600" />
      <rect x="12" y="3" width="2" height="3" fill="#f5a600" />
      <rect x="5" y="3" width="2" height="3" fill="#fff6cf" />
      <rect x="5" y="8" width="6" height="2" fill="#f5a600" />
      <rect x="7" y="10" width="2" height="2" fill="#d98a00" />
      <rect x="4" y="12" width="8" height="2" fill="#2e2444" />
    </template>

    <!-- Pixel Sparkle -->
    <template v-else-if="name === 'sparkle'">
      <rect x="7" y="1" width="2" height="14" fill="currentColor" />
      <rect x="1" y="7" width="14" height="2" fill="currentColor" />
      <rect x="5" y="5" width="6" height="6" fill="#ffd452" />
      <rect x="7" y="7" width="2" height="2" fill="#fffdf7" />
    </template>

    <!-- Pixel Snowflake -->
    <template v-else-if="name === 'snowflake'">
      <rect x="7" y="1" width="2" height="14" fill="currentColor" />
      <rect x="1" y="7" width="14" height="2" fill="currentColor" />
      <rect x="3" y="3" width="2" height="2" fill="currentColor" />
      <rect x="11" y="3" width="2" height="2" fill="currentColor" />
      <rect x="3" y="11" width="2" height="2" fill="currentColor" />
      <rect x="11" y="11" width="2" height="2" fill="currentColor" />
      <rect x="6" y="6" width="4" height="4" fill="#d8f4ff" />
    </template>

    <!-- Pixel Calendar -->
    <template v-else-if="name === 'calendar'">
      <rect x="2" y="3" width="12" height="11" fill="currentColor" />
      <rect x="4" y="1" width="2" height="3" fill="currentColor" />
      <rect x="10" y="1" width="2" height="3" fill="currentColor" />
      <rect x="3" y="4" width="10" height="2" fill="#ff7a8a" />
      <rect x="3" y="7" width="10" height="6" fill="#fffdf7" />
      <rect x="5" y="8" width="2" height="2" fill="#2e2444" />
      <rect x="9" y="8" width="2" height="2" fill="#ffd452" />
      <rect x="5" y="11" width="2" height="1" fill="#7be8b5" />
    </template>

    <!-- Pixel Cards Grid Toggle -->
    <template v-else-if="name === 'grid'">
      <rect x="2" y="2" width="5" height="5" fill="currentColor" />
      <rect x="9" y="2" width="5" height="5" fill="currentColor" />
      <rect x="2" y="9" width="5" height="5" fill="currentColor" />
      <rect x="9" y="9" width="5" height="5" fill="currentColor" />
      <rect x="3" y="3" width="3" height="3" fill="#ffd452" />
      <rect x="10" y="10" width="3" height="3" fill="#7be8b5" />
    </template>

    <!-- Pixel Rows List Toggle -->
    <template v-else-if="name === 'rows'">
      <rect x="2" y="3" width="3" height="2" fill="#ff7a8a" />
      <rect x="6" y="3" width="8" height="2" fill="currentColor" />
      <rect x="2" y="7" width="3" height="2" fill="#ffd452" />
      <rect x="6" y="7" width="8" height="2" fill="currentColor" />
      <rect x="2" y="11" width="3" height="2" fill="#7be8b5" />
      <rect x="6" y="11" width="8" height="2" fill="currentColor" />
    </template>

    <!-- Pixel Crescent Moon -->
    <template v-else-if="name === 'moon'">
      <rect x="6" y="2" width="4" height="2" fill="#ffd452" />
      <rect x="4" y="4" width="4" height="2" fill="#ffd452" />
      <rect x="3" y="6" width="4" height="4" fill="#ffd452" />
      <rect x="4" y="10" width="5" height="2" fill="#ffd452" />
      <rect x="6" y="12" width="5" height="2" fill="#f5a600" />
      <rect x="11" y="4" width="2" height="2" fill="#fffdf7" />
      <rect x="10" y="8" width="1" height="1" fill="#fffdf7" />
    </template>

    <!-- Pixel Folder -->
    <template v-else-if="name === 'folder'">
      <rect x="2" y="3" width="5" height="2" fill="#ffd452" />
      <rect x="1" y="5" width="14" height="9" fill="#2e2444" />
      <rect x="2" y="6" width="12" height="7" fill="#ffd452" />
      <rect x="2" y="6" width="12" height="2" fill="#fff2b2" />
    </template>

    <!-- Pixel Layout -->
    <template v-else-if="name === 'layout'">
      <rect x="2" y="2" width="12" height="12" fill="#2e2444" />
      <rect x="3" y="3" width="10" height="3" fill="#8ad4ff" />
      <rect x="3" y="7" width="4" height="6" fill="#ffd452" />
      <rect x="8" y="7" width="5" height="6" fill="#7be8b5" />
    </template>

    <!-- Pixel Database / Disk -->
    <template v-else-if="name === 'database'">
      <rect x="3" y="2" width="10" height="3" fill="#7be8b5" />
      <rect x="2" y="5" width="12" height="3" fill="#2e2444" />
      <rect x="3" y="6" width="10" height="2" fill="#8ad4ff" />
      <rect x="2" y="8" width="12" height="3" fill="#2e2444" />
      <rect x="3" y="9" width="10" height="2" fill="#ffd452" />
      <rect x="2" y="11" width="12" height="3" fill="#2e2444" />
      <rect x="3" y="12" width="10" height="1" fill="#fffdf7" />
    </template>

    <!-- Pixel Sliders -->
    <template v-else-if="name === 'sliders'">
      <rect x="2" y="4" width="12" height="2" fill="currentColor" opacity="0.4" />
      <rect x="4" y="2" width="3" height="6" fill="#ff7a8a" />
      <rect x="2" y="10" width="12" height="2" fill="currentColor" opacity="0.4" />
      <rect x="9" y="8" width="3" height="6" fill="#7be8b5" />
    </template>

    <!-- Pixel Pencil -->
    <template v-else-if="name === 'pencil'">
      <rect x="10" y="2" width="4" height="4" fill="#ff7a8a" />
      <rect x="8" y="4" width="4" height="4" fill="#ffd452" />
      <rect x="6" y="6" width="4" height="4" fill="#ffd452" />
      <rect x="4" y="8" width="4" height="4" fill="#f5a600" />
      <rect x="2" y="11" width="3" height="3" fill="#2e2444" />
    </template>

    <!-- Pixel Upload -->
    <template v-else-if="name === 'upload'">
      <rect x="7" y="2" width="2" height="8" fill="currentColor" />
      <rect x="5" y="4" width="2" height="2" fill="currentColor" />
      <rect x="9" y="4" width="2" height="2" fill="currentColor" />
      <rect x="2" y="11" width="12" height="3" fill="#7be8b5" />
      <rect x="2" y="13" width="12" height="1" fill="currentColor" />
    </template>

    <!-- Pixel Close X -->
    <template v-else-if="name === 'close'">
      <rect x="3" y="3" width="2" height="2" fill="currentColor" />
      <rect x="5" y="5" width="2" height="2" fill="currentColor" />
      <rect x="7" y="7" width="2" height="2" fill="currentColor" />
      <rect x="9" y="9" width="2" height="2" fill="currentColor" />
      <rect x="11" y="11" width="2" height="2" fill="currentColor" />
      <rect x="11" y="3" width="2" height="2" fill="currentColor" />
      <rect x="9" y="5" width="2" height="2" fill="currentColor" />
      <rect x="5" y="9" width="2" height="2" fill="currentColor" />
      <rect x="3" y="11" width="2" height="2" fill="currentColor" />
    </template>

    <!-- Pixel Arrow Top-Right -->
    <template v-else-if="name === 'arrow-ne'">
      <rect x="5" y="3" width="8" height="2" fill="currentColor" />
      <rect x="11" y="5" width="2" height="6" fill="currentColor" />
      <rect x="9" y="5" width="2" height="2" fill="currentColor" />
      <rect x="7" y="7" width="2" height="2" fill="currentColor" />
      <rect x="5" y="9" width="2" height="2" fill="currentColor" />
      <rect x="3" y="11" width="2" height="2" fill="currentColor" />
    </template>

    <!-- Cute Pixel Retro Speaker -->
    <template v-else-if="name === 'sound'">
      <rect x="2" y="6" width="3" height="4" fill="#2e2444" />
      <rect x="5" y="4" width="2" height="8" fill="#ffd452" />
      <rect x="7" y="2" width="2" height="12" fill="#2e2444" />
      <rect x="6" y="4" width="2" height="8" fill="#ffd452" />
      <rect x="10" y="6" width="2" height="4" fill="#7be8b5" />
      <rect x="12" y="4" width="2" height="2" fill="#ff7a8a" />
      <rect x="13" y="6" width="2" height="4" fill="#ff7a8a" />
      <rect x="12" y="10" width="2" height="2" fill="#ff7a8a" />
    </template>

    <!-- Cute Pixel Rocket / Update Arrow -->
    <template v-else-if="name === 'update'">
      <rect x="7" y="1" width="2" height="2" fill="#2e2444" />
      <rect x="5" y="3" width="6" height="2" fill="#2e2444" />
      <rect x="6" y="3" width="4" height="2" fill="#ff7a8a" />
      <rect x="4" y="5" width="8" height="6" fill="#2e2444" />
      <rect x="5" y="5" width="6" height="5" fill="#fffdf7" />
      <rect x="7" y="6" width="2" height="2" fill="#6dc8ff" />
      <rect x="2" y="8" width="2" height="3" fill="#ffd452" />
      <rect x="12" y="8" width="2" height="3" fill="#ffd452" />
      <rect x="6" y="11" width="4" height="2" fill="#ffd452" />
      <rect x="7" y="13" width="2" height="2" fill="#ff7a8a" />
      <rect x="12" y="2" width="2" height="2" fill="#7be8b5" />
    </template>
  </svg>
</template>

<style scoped>
.px-icon {
  display: inline-block;
  flex: none;
  vertical-align: middle;
  image-rendering: pixelated;
}
</style>
