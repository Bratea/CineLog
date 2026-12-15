<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import PixelIcon from './PixelIcon.vue'
import { playAchievementFanfare, playSpinWhoosh } from '../services/soundEffects'
import type { Movie } from '../types'

const props = defineProps<{
  movie: Movie | null
  burstKey: number
  watchedCount: number
  posterSrc: string
  fallbackDate: string
}>()

defineEmits<{
  close: []
  rate: []
}>()

const spinY = ref(0)
const tiltZ = ref(0)
const dragging = ref(false)
const sheenKey = ref(0)
let pointerId: number | null = null
let startX = 0
let startY = 0
let startSpinY = 0
let startTime = 0
let locked = false
let snapTimer: number | undefined

watch(() => props.burstKey, () => {
  spinY.value = 0
  tiltZ.value = 0
  dragging.value = false
  sheenKey.value += 1
  if (props.movie) playAchievementFanfare()
})

onBeforeUnmount(() => {
  window.clearTimeout(snapTimer)
})

const posterSpinStyle = computed(() => ({
  transform: `rotateY(${spinY.value.toFixed(1)}deg) rotateZ(${tiltZ.value.toFixed(1)}deg)`,
}))

function onBodyPointerDown(event: PointerEvent) {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  if ((event.target as HTMLElement | null)?.closest('button')) return
  pointerId = event.pointerId
  startX = event.clientX
  startY = event.clientY
  startSpinY = spinY.value
  startTime = performance.now()
  locked = false
}

function onBodyPointerMove(event: PointerEvent) {
  if (pointerId === null || event.pointerId !== pointerId) return
  const dx = event.clientX - startX
  const dy = event.clientY - startY
  if (!locked) {
    if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
    if (Math.abs(dy) > Math.abs(dx) * 1.2) {
      pointerId = null
      return
    }
    locked = true
    dragging.value = true
    ;(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId)
  }
  spinY.value = startSpinY + dx * 1.55
  tiltZ.value = Math.max(-14, Math.min(14, dx * 0.085))
}

function finishSpin(event: PointerEvent) {
  if (pointerId === null || event.pointerId !== pointerId) return
  const wasLocked = locked
  const dx = event.clientX - startX
  const elapsed = Math.max(16, performance.now() - startTime)
  const velocity = dx / elapsed
  ;(event.currentTarget as HTMLElement | null)?.releasePointerCapture?.(event.pointerId)

  pointerId = null
  locked = false
  dragging.value = false
  tiltZ.value = 0

  if (!wasLocked) return
  let target = Math.round(spinY.value / 360) * 360
  if (Math.abs(velocity) >= 0.45 && Math.abs(dx) >= 24) {
    const step = velocity > 0 ? 360 : -360
    const base = Math.round(startSpinY / 360) * 360
    target = base + step
  }
  spinY.value = target
  sheenKey.value += 1
  playSpinWhoosh()
}

function quickSpinPoster() {
  spinY.value += 360
  sheenKey.value += 1
  playSpinWhoosh()
}
</script>

<template>
  <Transition name="celebration-modal">
    <div v-if="movie" class="watched-celebration-backdrop" role="dialog" aria-modal="true" aria-label="恭喜完成观影" @click.self="$emit('close')">
      <section :key="burstKey" class="watched-celebration-modal">
        <div class="celebration-chrome">
          <span class="celebration-dots" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="celebration-chrome__title">ACHIEVEMENT · 观影达成</span>
          <button type="button" class="celebration-close" aria-label="关闭恭喜弹窗" @click="$emit('close')"><PixelIcon name="close" :size="13" /></button>
        </div>
        <div
          class="celebration-body"
          :class="{ 'is-spinning': dragging }"
          @pointerdown="onBodyPointerDown"
          @pointermove="onBodyPointerMove"
          @pointerup="finishSpin"
          @pointercancel="finishSpin"
        >
          <div class="celebration-rays" aria-hidden="true"></div>
          <div class="celebration-ring" aria-hidden="true"></div>
          <div class="celebration-ring celebration-ring--second" aria-hidden="true"></div>
          <div class="celebration-confetti" aria-hidden="true">
            <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
            <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
          </div>
          <div class="celebration-hero">
            <div
              class="celebration-poster-stage"
              :class="{ 'is-dragging': dragging }"
              :style="posterSpinStyle"
              @click="quickSpinPoster"
            >
              <div class="celebration-poster">
                <img v-if="posterSrc" :src="posterSrc" :alt="movie.title" decoding="async" draggable="false" />
                <span v-else>{{ movie.title.slice(0, 6) }}</span>
                <span :key="sheenKey" class="celebration-sheen" aria-hidden="true"></span>
                <b class="celebration-trophy" aria-hidden="true"><PixelIcon name="trophy" :size="18" /></b>
              </div>
            </div>
          </div>
          <div class="celebration-copy">
            <span class="celebration-pill"><PixelIcon name="sparkle" :size="12" />累计已观看 第 {{ watchedCount }} 部</span>
            <h2>恭喜看完！</h2>
            <strong>《{{ movie.title }}》</strong>
            <p>已为你珍藏进观影足迹 · {{ movie.watchedDate || fallbackDate }}</p>
            <em class="celebration-spin-hint">← 左右滑动或点击海报 360° 旋转 →</em>
          </div>
          <div class="celebration-actions">
            <button type="button" class="celebration-rate-btn" @click="$emit('rate')"><PixelIcon name="pencil" :size="14" />去写评分/评价</button>
            <button type="button" class="celebration-ok-btn" @click="$emit('close')"><PixelIcon name="check" :size="14" />太棒了！</button>
          </div>
        </div>
      </section>
    </div>
  </Transition>
</template>
