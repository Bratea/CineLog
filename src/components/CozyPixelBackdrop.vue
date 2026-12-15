<script setup lang="ts">
defineProps<{
  subtle?: boolean
}>()
</script>

<template>
  <div class="px-bg-decor" :class="{ 'is-subtle': subtle }" aria-hidden="true">
    <!-- Top-left fluffy pixel cloud -->
    <svg class="px-bg-item px-bg-cloud-1" viewBox="0 0 24 14" shape-rendering="crispEdges">
      <rect x="6" y="2" width="6" height="2" fill="var(--px-bg-cloud)" />
      <rect x="4" y="4" width="12" height="2" fill="var(--px-bg-cloud)" />
      <rect x="2" y="6" width="18" height="4" fill="var(--px-bg-cloud)" />
      <rect x="4" y="10" width="14" height="2" fill="var(--px-bg-cloud-shade)" />
    </svg>

    <!-- Mid-right fluffy pixel cloud -->
    <svg class="px-bg-item px-bg-cloud-2" viewBox="0 0 20 12" shape-rendering="crispEdges">
      <rect x="5" y="2" width="6" height="2" fill="var(--px-bg-cloud)" />
      <rect x="3" y="4" width="12" height="2" fill="var(--px-bg-cloud)" />
      <rect x="1" y="6" width="16" height="3" fill="var(--px-bg-cloud)" />
      <rect x="3" y="9" width="12" height="1" fill="var(--px-bg-cloud-shade)" />
    </svg>

    <!-- Twinkling pixel stars & sparkles -->
    <svg class="px-bg-item px-bg-star-1" viewBox="0 0 10 10" shape-rendering="crispEdges">
      <rect x="4" y="0" width="2" height="10" fill="var(--px-butter)" />
      <rect x="0" y="4" width="10" height="2" fill="var(--px-butter)" />
      <rect x="4" y="4" width="2" height="2" fill="#fffdf7" />
    </svg>

    <svg class="px-bg-item px-bg-star-2" viewBox="0 0 10 10" shape-rendering="crispEdges">
      <rect x="4" y="1" width="2" height="8" fill="var(--px-coral)" />
      <rect x="1" y="4" width="8" height="2" fill="var(--px-coral)" />
      <rect x="4" y="4" width="2" height="2" fill="#fffdf7" />
    </svg>

    <svg class="px-bg-item px-bg-star-3" viewBox="0 0 10 10" shape-rendering="crispEdges">
      <rect x="4" y="1" width="2" height="8" fill="var(--px-sky)" />
      <rect x="1" y="4" width="8" height="2" fill="var(--px-sky)" />
      <rect x="4" y="4" width="2" height="2" fill="#fffdf7" />
    </svg>

    <!-- Cute pixel heart floating gently -->
    <svg class="px-bg-item px-bg-heart" viewBox="0 0 12 10" shape-rendering="crispEdges">
      <rect x="2" y="1" width="3" height="2" fill="var(--px-coral)" />
      <rect x="7" y="1" width="3" height="2" fill="var(--px-coral)" />
      <rect x="1" y="3" width="10" height="2" fill="var(--px-coral)" />
      <rect x="2" y="5" width="8" height="2" fill="var(--px-coral)" />
      <rect x="4" y="7" width="4" height="2" fill="var(--px-coral)" />
      <rect x="5" y="9" width="2" height="1" fill="var(--px-coral)" />
    </svg>

    <!-- Bottom-left tiny pixel cinema ticket ornament -->
    <svg class="px-bg-item px-bg-ticket" viewBox="0 0 18 12" shape-rendering="crispEdges">
      <rect x="1" y="1" width="16" height="10" fill="var(--px-lilac)" />
      <rect x="2" y="2" width="14" height="8" fill="var(--px-card)" opacity="0.6" />
      <rect x="0" y="5" width="2" height="2" fill="var(--px-bg)" />
      <rect x="16" y="5" width="2" height="2" fill="var(--px-bg)" />
      <rect x="6" y="2" width="1" height="2" fill="var(--px-lilac)" />
      <rect x="6" y="6" width="1" height="2" fill="var(--px-lilac)" />
      <rect x="9" y="4" width="5" height="2" fill="var(--px-butter)" />
    </svg>

    <!-- Bottom-right tiny pixel film reel -->
    <svg class="px-bg-item px-bg-reel" viewBox="0 0 16 16" shape-rendering="crispEdges">
      <rect x="4" y="1" width="8" height="14" fill="var(--px-mint)" />
      <rect x="1" y="4" width="14" height="8" fill="var(--px-mint)" />
      <rect x="2" y="2" width="12" height="12" fill="var(--px-mint)" />
      <rect x="7" y="3" width="2" height="2" fill="var(--px-bg)" />
      <rect x="7" y="11" width="2" height="2" fill="var(--px-bg)" />
      <rect x="3" y="7" width="2" height="2" fill="var(--px-bg)" />
      <rect x="11" y="7" width="2" height="2" fill="var(--px-bg)" />
      <rect x="7" y="7" width="2" height="2" fill="var(--px-card)" />
    </svg>
  </div>
</template>
