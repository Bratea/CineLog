<script setup lang="ts">
defineProps<{
  showSnow?: boolean
}>()
</script>

<template>
  <div class="xmas-overlay" aria-hidden="true">
    <div class="xmas-garland"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <div v-if="showSnow" class="xmas-snow"><i></i><i></i><i></i><i></i><i></i><i></i></div>
  </div>
</template>
