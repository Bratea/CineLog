<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { Check, ChevronRight, ChevronUp, Star } from 'lucide-vue-next'
import cinematicAnimeCollage from '../assets/cinematic-anime-collage.webp'
import { designPx } from '../utils/responsive'
import type { Movie } from '../types'

const props = withDefaults(defineProps<{
  movies: Movie[]
  active?: boolean
  motionIntensity?: 'low' | 'medium' | 'high'
  databaseEmpty?: boolean
  imageBase?: string
}>(), { active: true, motionIntensity: 'high', databaseEmpty: false, imageBase: 'https://image.tmdb.org/t/p' })
const emit = defineEmits(['mark-watched', 'open-detail'])

const activeIndex = ref(0)
const deck = ref<HTMLElement | null>(null)
const dragStart = ref<{ x: number; y: number } | null>(null)
const dragAxis = ref<'horizontal' | 'vertical' | null>(null)
const isDragging = ref(false)
const isOpeningDetail = ref(false)
const isReturning = ref(false)
const swipeStartX = ref<number | null>(null)
const swipeX = ref(0)
const swipeMax = ref(0)
const isSwiping = ref(false)
const swipeSettled = ref(false)
const swipeArmed = ref(false)

let openTimer: number | undefined
let returnTimer: number | undefined
let swipeArmTimer: number | undefined
let swipeSettleTimer: number | undefined
let swipeResetTimer: number | undefined
let lastDragY = 0
let lastDragTime = 0
let dragVelocityY = 0
let dragFrame = 0
let swipeFrame = 0
let latestDragX = 0
let latestDragY = 0
let latestSwipeX = 0
let settleFrame = 0

const activeMovie = computed(() => props.movies[activeIndex.value])
const cardMovies = computed(() => {
  const count = props.movies.length
  if (!count) return []
  const half = Math.floor(count / 2)
  const items: Array<{ movie: Movie; offset: number; posterBg: string }> = []
  const base = props.imageBase.replace(/\/$/, '')
  for (let index = 0; index < count; index++) {
    const offset = (index - activeIndex.value + count + half) % count - half
    if (Math.abs(offset) <= 1) {
      const movie = props.movies[index]
      const path = movie.posterUrl || movie.poster_path || movie.backdropUrl || movie.backdrop_path
      let posterBg = ''
      if (path) {
        const src = path.startsWith('http') ? path : `${base}/w500${path}`
        posterBg = `url(${src})`
      } else if (movie.poster === 'demon') {
        posterBg = `url(${cinematicAnimeCollage})`
      }
      items.push({ movie, offset, posterBg })
    }
  }
  return items
})

const detailMotion = computed(() => ({
  low: { distance: 72, duration: 140 },
  medium: { distance: 86, duration: 190 },
  high: { distance: 96, duration: 220 },
}[props.motionIntensity]))

const glowStyle = computed(() => {
  const palette = activeMovie.value?.poster === 'demon'
    ? 'rgba(242, 120, 26, .34)'
    : activeMovie.value?.poster === 'coco'
      ? 'rgba(125, 79, 212, .34)'
      : 'rgba(46, 143, 209, .3)'
  return { '--glow-color': palette }
})

function applyDeckVars(x: number, y: number) {
  const el = deck.value
  if (!el) return
  const dragRatio = x / 300
  const progress = Math.min(1, Math.max(0, -y / detailMotion.value.distance))
  el.style.setProperty('--drag-ratio', String(dragRatio))
  el.style.setProperty('--open-progress', String(progress))
}

function commitDragPosition() {
  dragFrame = 0
  applyDeckVars(latestDragX, latestDragY)
}

function scheduleDragPosition() {
  if (!dragFrame) dragFrame = window.requestAnimationFrame(commitDragPosition)
}

function move(direction: number) {
  const count = props.movies.length
  if (!count) return
  activeIndex.value = (activeIndex.value + direction + count) % count
}

function pointerDown(event: PointerEvent) {
  const target = event.target as HTMLElement | null
  if (isOpeningDetail.value || target?.closest('.watch-slider')) return
  window.clearTimeout(returnTimer)
  window.cancelAnimationFrame(settleFrame)
  isReturning.value = false
  dragStart.value = { x: event.clientX, y: event.clientY }
  latestDragX = 0
  latestDragY = 0
  applyDeckVars(0, 0)
  dragVelocityY = 0
  dragAxis.value = null
  isDragging.value = true
  lastDragY = event.clientY
  lastDragTime = event.timeStamp || performance.now()
  ;(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId)
}

function pointerMove(event: PointerEvent) {
  if (dragStart.value === null) return
  const deltaX = event.clientX - dragStart.value.x
  const deltaY = event.clientY - dragStart.value.y
  const now = event.timeStamp || performance.now()
  const elapsed = Math.max(8, now - lastDragTime)
  const instantVelocityY = (event.clientY - lastDragY) / elapsed
  dragVelocityY = dragVelocityY * .68 + instantVelocityY * .32
  lastDragY = event.clientY
  lastDragTime = now
  if (!dragAxis.value && Math.hypot(deltaX, deltaY) > 7) {
    if (deltaY < -5 && Math.abs(deltaY) > Math.abs(deltaX) * .7) dragAxis.value = 'vertical'
    else if (Math.abs(deltaX) > Math.abs(deltaY) * 1.15) dragAxis.value = 'horizontal'
  }
  if (dragAxis.value === 'vertical') {
    const upwardDistance = Math.max(0, -deltaY)
    const resistedUpward = upwardDistance <= 92 ? upwardDistance : 92 + (upwardDistance - 92) * .34
    latestDragY = deltaY < 0 ? -Math.min(132, resistedUpward) : Math.min(20, deltaY * .38)
    scheduleDragPosition()
  } else if (dragAxis.value === 'horizontal') {
    latestDragX = Math.max(-110, Math.min(110, deltaX))
    scheduleDragPosition()
  }
}

function pointerUp() {
  if (dragStart.value === null) return
  if (dragFrame) {
    window.cancelAnimationFrame(dragFrame)
    commitDragPosition()
  }
  const shouldOpenDetail = dragAxis.value === 'vertical' && (latestDragY < -58 || (latestDragY < -40 && dragVelocityY < -.72))
  let horizontalSettle: number | null = null
  if (shouldOpenDetail) {
    beginDetailOpen(activeMovie.value)
  } else if (dragAxis.value === 'horizontal' && Math.abs(latestDragX) > 46) {
    const direction = latestDragX > 0 ? -1 : 1
    horizontalSettle = latestDragX + direction * 300
    move(direction)
    applyDeckVars(horizontalSettle, 0)
  } else if (dragAxis.value === 'vertical' && latestDragY !== 0) {
    isReturning.value = true
    window.clearTimeout(returnTimer)
    returnTimer = window.setTimeout(() => { isReturning.value = false }, 520)
  }

  dragStart.value = null
  dragVelocityY = 0
  dragAxis.value = null
  isDragging.value = false
  if (horizontalSettle !== null) {
    latestDragX = 0
    latestDragY = 0
    nextTick(() => {
      settleFrame = window.requestAnimationFrame(() => applyDeckVars(0, 0))
    })
  } else if (!isOpeningDetail.value) {
    latestDragX = 0
    latestDragY = 0
    applyDeckVars(0, 0)
  }
}

function beginDetailOpen(movie: Movie | undefined) {
  if (!movie || isOpeningDetail.value) return
  if (props.motionIntensity === 'low') {
    emit('open-detail', movie)
    return
  }
  isOpeningDetail.value = true
  latestDragY = -detailMotion.value.distance
  applyDeckVars(0, latestDragY)
  openTimer = window.setTimeout(() => emit('open-detail', movie), detailMotion.value.duration)
}

function resetOpenState() {
  window.clearTimeout(openTimer)
  window.clearTimeout(returnTimer)
  window.cancelAnimationFrame(dragFrame)
  window.cancelAnimationFrame(settleFrame)
  dragFrame = 0
  settleFrame = 0
  isOpeningDetail.value = false
  isReturning.value = false
  dragStart.value = null
  latestDragX = 0
  latestDragY = 0
  applyDeckVars(0, 0)
  dragVelocityY = 0
  dragAxis.value = null
  isDragging.value = false
}

function cardStyle(offset: number) {
  const isActive = Math.abs(offset) < 0.1
  return {
    '--offset': offset,
    '--z': isActive ? 3 : offset < 0 ? 1 : 2,
  }
}

function resetSwipe() {
  swipeStartX.value = null
  swipeX.value = 0
  latestSwipeX = 0
  swipeMax.value = 0
  isSwiping.value = false
  swipeSettled.value = false
  swipeArmed.value = false
  window.clearTimeout(swipeArmTimer)
  window.clearTimeout(swipeSettleTimer)
  window.clearTimeout(swipeResetTimer)
  window.cancelAnimationFrame(swipeFrame)
  swipeFrame = 0
}

function watchSwipeDown(event: PointerEvent) {
  if (swipeSettled.value) return
  const target = event.currentTarget as HTMLElement | null
  swipeStartX.value = event.clientX
  swipeMax.value = Math.max(1, (target?.clientWidth || 0) - designPx(44))
  isSwiping.value = true
  target?.setPointerCapture?.(event.pointerId)
}

function watchSwipeMove(event: PointerEvent) {
  if (!isSwiping.value || swipeStartX.value === null) return
  latestSwipeX = Math.max(0, Math.min(swipeMax.value, event.clientX - swipeStartX.value))
  if (!swipeFrame) {
    swipeFrame = window.requestAnimationFrame(() => {
      swipeFrame = 0
      swipeX.value = latestSwipeX
    })
  }
}

function completeWatchSwipe() {
  if (!activeMovie.value || swipeSettled.value) return
  if (!swipeArmed.value) {
    armWatchSwipe()
    return
  }
  swipeArmed.value = false
  window.clearTimeout(swipeArmTimer)
  swipeX.value = swipeMax.value
  swipeSettled.value = true
  isSwiping.value = false
  const movie = activeMovie.value
  swipeSettleTimer = window.setTimeout(() => emit('mark-watched', { id: movie.id, title: movie.title, source: 'carousel-swipe' }), 1050)
}

function armWatchSwipe() {
  swipeArmed.value = true
  isSwiping.value = false
  swipeX.value = swipeMax.value
  swipeResetTimer = window.setTimeout(() => { swipeX.value = 0 }, 180)
  window.clearTimeout(swipeArmTimer)
  swipeArmTimer = window.setTimeout(() => { swipeArmed.value = false }, 2600)
}

function watchSwipeUp() {
  if (!isSwiping.value) return
  if (swipeFrame) {
    window.cancelAnimationFrame(swipeFrame)
    swipeFrame = 0
    swipeX.value = latestSwipeX
  }
  if (swipeX.value >= swipeMax.value * .82) completeWatchSwipe()
  else {
    swipeX.value = 0
    isSwiping.value = false
  }
  swipeStartX.value = null
}

const swipeProgress = computed(() => {
  if (swipeSettled.value) return 1
  if (!swipeMax.value) return 0
  return Math.min(1, Math.max(0, (swipeX.value + 42) / (swipeMax.value + 44)))
})

watch(() => props.movies, () => { activeIndex.value = 0; resetSwipe() })
watch(() => props.active, (active) => {
  if (!active) resetOpenState()
})

onBeforeUnmount(() => {
  window.clearTimeout(openTimer)
  window.clearTimeout(returnTimer)
  window.clearTimeout(swipeArmTimer)
  window.clearTimeout(swipeSettleTimer)
  window.clearTimeout(swipeResetTimer)
  window.cancelAnimationFrame(dragFrame)
  window.cancelAnimationFrame(settleFrame)
  window.cancelAnimationFrame(swipeFrame)
})
</script>

<template>
  <section class="album" aria-label="电影相册">
    <div
      ref="deck"
      class="deck"
      :class="[`motion-${motionIntensity}`, { dragging: isDragging, returning: isReturning, inactive: !active, 'pulling-detail': isDragging && dragAxis === 'vertical', 'opening-detail': isOpeningDetail }]"
      style="--drag-ratio: 0; --open-progress: 0"
      @pointerdown="pointerDown"
      @pointermove="pointerMove"
      @pointerup="pointerUp"
      @pointercancel="pointerUp"
      @dragstart.prevent
    >
      <div class="three-glow" :style="glowStyle" aria-hidden="true"></div>

      <div v-if="!movies.length" class="empty-deck">
        <Check :size="21" stroke-width="2.5" />
        <h3>{{ databaseEmpty ? '还没有观影记录' : '当前筛选没有影片' }}</h3>
        <p>{{ databaseEmpty ? '点按下方加号，记录你的第一部电影。' : '换个时间或观看状态看看。' }}</p>
      </div>

      <article
        v-for="item in cardMovies"
        :key="item.movie.id"
        class="album-card"
        :class="[`album-card--${item.movie.poster}`, { 'active-card': item.offset === 0 }]"
        :style="cardStyle(item.offset)"
        :aria-label="item.offset === 0 ? `向上推动 ${item.movie.title} 查看详情` : undefined"
      >
        <div class="poster-image" :style="item.posterBg ? { backgroundImage: item.posterBg } : undefined"></div>
        <div v-if="item.offset === 0" class="album-info">
          <p>{{ item.movie.meta }} · {{ item.movie.year }}</p>
          <h2>{{ item.movie.title }}</h2>
          <div v-if="item.movie.watched" class="watched-card-footer">
            <span class="card-stars" :aria-label="`评分 ${item.movie.rating ?? 0} 分`">
              <Star v-for="star in 5" :key="star" :size="13" :class="{ filled: star <= Math.round((item.movie.rating || 0) / 2) }" :fill="star <= Math.round((item.movie.rating || 0) / 2) ? 'currentColor' : 'none'" />
            </span>
            <time>{{ item.movie.watched ? (item.movie.watchedDate || item.movie.recordDate || '未记录日期') : (item.movie.releaseDate || item.movie.release_date || item.movie.year) }}</time>
          </div>
          <div v-else class="album-bottom">
            <div
              class="watch-slider"
              :class="{ swiping: isSwiping, armed: swipeArmed, settled: swipeSettled }"
              :style="{ '--swipe-x': `${swipeX}px`, '--swipe-scale': swipeProgress }"
              role="slider"
              tabindex="0"
              aria-label="向右滑动标记为已观看"
              @pointerdown.stop="watchSwipeDown"
              @pointermove.stop="watchSwipeMove"
              @pointerup.stop="watchSwipeUp"
              @pointercancel.stop="watchSwipeUp"
              @keydown.right.prevent="completeWatchSwipe"
            >
              <span>{{ swipeSettled ? '已加入观看记录' : swipeArmed ? '再次向右滑动确认' : '滑动完成观看' }}</span>
              <i class="watch-slider__handle">
                <svg v-if="swipeSettled" class="watch-success-svg" viewBox="0 0 32 32" aria-hidden="true">
                  <circle cx="16" cy="16" r="12"></circle>
                  <path d="M10.5 16.4 14.3 20 22 12.4"></path>
                </svg>
                <ChevronRight v-else :size="20" />
              </i>
            </div>
          </div>
        </div>
        <div v-if="item.offset === 0" class="pull-detail-hint" aria-hidden="true">
          <ChevronUp :size="13" stroke-width="2.4" />
          <span>向上拖动展开</span>
        </div>
      </article>
    </div>

    <div class="deck-footer">
      <div class="dots" aria-label="当前电影位置"><i v-for="(_, index) in movies" :key="index" :class="{ active: index === activeIndex }"></i></div>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.album { position: relative; top: 12px; margin: 0; }
.deck { position: relative; height: 384px; margin: 0 15px; overflow: hidden; border-radius: 30px; background: transparent; touch-action: none; user-select: none; perspective: 1250px; contain: layout style; }
.deck.pulling-detail,
.deck.opening-detail { overflow: visible; }
.three-glow { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; opacity: 0; background: radial-gradient(circle at 14% 52%, var(--glow-color, rgba(46, 143, 209, .3)), transparent 54%), radial-gradient(circle at 86% 40%, var(--glow-color, rgba(46, 143, 209, .3)), transparent 50%); }
.album-card { --v: calc(var(--offset, 0) + var(--drag-ratio, 0)); position: absolute; z-index: var(--z); bottom: 6px; left: 50%; width: min(59vw, 258px); height: 372px; overflow: hidden; color: #fffaf0; border: 2.5px solid var(--px-border, #231c38); border-radius: 16px; box-shadow: 5px 5px 0 var(--px-shadow, #231c38); opacity: .78; transform-origin: center bottom; transform: translate3d(calc(-50% + var(--v) * 58%), 12px, 0) rotateZ(calc(var(--v) * -5deg)) scale(.9); transition: transform 280ms cubic-bezier(.22, 1, .36, 1), opacity 200ms ease; will-change: transform; backface-visibility: hidden; contain: layout style paint; }
.album-card.active-card { opacity: 1; cursor: ns-resize; border-color: var(--px-border, #231c38); box-shadow: 6px 6px 0 var(--px-shadow, #231c38); transform: translate3d(calc(-50% + var(--v) * 58%), calc(var(--open-progress, 0) * -50px), 0) rotateZ(calc(var(--v) * -5deg)) scale(calc(1 + var(--open-progress, 0) * .065)); }
.dragging .album-card { transition: none; }
.returning .album-card.active-card { transition: transform .26s cubic-bezier(.22,1,.36,1); }
.opening-detail .album-card.active-card { z-index: 6; }
.motion-high.opening-detail .album-card:not(.active-card) { opacity:0 !important; transform:translate3d(calc(-50% + var(--v) * 58%), 32px, 0) scale(.84); transition:transform .24s cubic-bezier(.22,1,.36,1),opacity .18s ease; }
.motion-high.opening-detail .album-card.active-card { animation:card-open-lift-high .26s cubic-bezier(.22,1,.36,1) both; }
.motion-high.opening-detail .active-card .poster-image { animation:poster-open-lift-high .26s cubic-bezier(.22,1,.36,1) both; }
.motion-high.opening-detail .active-card .album-info { animation:card-info-release-high .2s ease-out both; }
.motion-high.opening-detail .three-glow { opacity:.36; transform:scale(1.04); transition:opacity .2s ease,transform .24s cubic-bezier(.22,1,.36,1); }
.motion-medium.opening-detail .album-card:not(.active-card) { opacity:0 !important; transform:translate3d(calc(-50% + var(--v) * 58%), 32px, 0) scale(.84); transition:transform .38s cubic-bezier(.2,.8,.2,1),opacity .26s ease; }
.motion-medium.opening-detail .album-card.active-card { animation:card-open-lift-medium .38s cubic-bezier(.2,.8,.2,1) both; }
.motion-medium.opening-detail .active-card .poster-image { animation:poster-open-lift-medium .38s cubic-bezier(.2,.8,.2,1) both; }
.motion-medium.opening-detail .active-card .album-info { animation:card-info-release-medium .28s ease-out both; }
.motion-medium.opening-detail .three-glow { opacity:.3; transform:scale(1.03); transition:opacity .28s ease,transform .38s ease; }
.motion-low.opening-detail .album-card:not(.active-card) { opacity:0 !important; transform:translate3d(calc(-50% + var(--v) * 58%), 16px, 0) scale(.92); transition:transform .2s ease-out,opacity .16s ease; }
.motion-low.opening-detail .album-card.active-card { animation:card-open-lift-low .22s ease-out both; }
.motion-low.opening-detail .active-card .poster-image { animation:poster-open-lift-low .22s ease-out both; }
.motion-low.opening-detail .active-card .album-info { animation:card-info-release-low .18s ease-out both; }
.motion-low.opening-detail .three-glow { opacity:.18; transition:opacity .18s ease; }
.poster-image { position: absolute; inset: 0; overflow: hidden; background-color: #1f1b38; background-image: radial-gradient(circle at 68% 24%, rgba(255, 212, 77, .34) 0%, rgba(255, 122, 110, .14) 24%, transparent 52%), radial-gradient(circle at 22% 72%, rgba(107, 232, 168, .22) 0%, transparent 48%), linear-gradient(160deg, #27224a 0%, #1c1836 52%, #141126 100%); background-size: cover; background-position: center; background-repeat: no-repeat; }
.poster-image::after { content: ''; position: absolute; z-index: 1; inset: 40% 0 0; background: linear-gradient(180deg, transparent 0%, rgba(7, 9, 12, .04) 28%, rgba(7, 9, 12, .42) 72%, rgba(7, 9, 12, .68) 100%); }
.album-card--pop .poster-image { background-image: radial-gradient(circle at 60% 20%, #ffcc74 0 7%, transparent 8%), linear-gradient(155deg, #4bb5cd, #1c4e80 50%, #061425); }
.album-card--crayon .poster-image { background-image: radial-gradient(circle at 25% 20%, #ffde68 0 11%, transparent 12%), linear-gradient(155deg, #61c1de, #eca55c 51%, #b33730); }
.album-card--coco .poster-image { background-image: radial-gradient(circle at 63% 19%, #ffda6b 0 10%, transparent 11%), linear-gradient(150deg, #3a61ad, #8b4074 56%, #f29b53); }
.album-info { position: absolute; z-index: 2; right: 0; bottom: 0; left: 0; padding: 72px 14px 14px; background: transparent; text-shadow: 0 2px 10px rgba(0,0,0,.72); }
.album-info p { margin: 0; color: rgba(255,255,255,.82); font-size: 10px; font-weight: 600; }
.album-info h2 { max-width: 94%; margin: 4px 0 0; font-size: 19px; line-height: 1.16; letter-spacing: -.055em; }
.pull-detail-hint { position: absolute; z-index: 4; top: 10px; left: 50%; display: flex; align-items: center; gap: 4px; padding: 4px 10px; color: #1b152d; border: 2px solid #231c38; border-radius: 8px; background: #ffd44d; box-shadow: 2px 2px 0 #231c38; font-size: 9px; font-weight: 850; transform: translate3d(-50%, calc(var(--open-progress, 0) * -12px), 0); opacity: calc(.92 - var(--open-progress, 0) * .92); transition: opacity .18s ease, transform .18s ease; pointer-events: none; }
.pull-detail-hint svg { animation: pull-hint 1.4s ease-in-out infinite; }
.deck.inactive .pull-detail-hint svg,
.deck.dragging .pull-detail-hint svg { animation-play-state: paused; }
.album-bottom { margin-top: 6px; font-size: 10px; font-weight: 700; }
.watched-card-footer { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-top:9px; }
.card-stars { display:flex; align-items:center; gap:3px; color:rgba(255,255,255,.3); }
.card-stars svg { stroke-width:1.8; }
.card-stars svg.filled { color:#ffd451; }
.watched-card-footer time { color:rgba(255,255,255,.66); font-size:9px; font-weight:700; }
.watch-slider { --swipe-x: 0px; --swipe-scale: 0; position: relative; height: 42px; margin-top: 8px; overflow: hidden; color: #fffaf0; border: 2px solid #f0e3c3; border-radius: 10px; background: rgba(24, 21, 38, .88); box-shadow: 3px 3px 0 #0a0814; touch-action: none; cursor: ew-resize; }
.watch-slider::before { content: ''; position: absolute; inset: 0; background: rgba(114, 242, 181, .34); transform-origin: left center; transform: scaleX(var(--swipe-scale, 0)); transition: transform .3s cubic-bezier(.22, 1.2, .36, 1); }
.watch-slider.swiping::before { transition: none; }
.watch-slider > span { position: absolute; inset: 0; display: grid; place-items: center; padding-left: 36px; font-size: 9px; font-weight: 850; letter-spacing:.04em; transition: color .2s ease; }
.watch-slider__handle { position: absolute; top: 3px; left: 3px; display: grid; place-items: center; width: 32px; height: 32px; color: #1b152d; border: 2px solid #231c38; border-radius: 7px; background: #ffd44d; box-shadow: inset 0 2px 0 rgba(255,255,255,.55), 2px 2px 0 #141022; font-style: normal; transform: translate3d(var(--swipe-x), 0, 0); transition: transform .34s cubic-bezier(.22, 1.22, .36, 1), background .2s ease; }
.watch-slider.swiping .watch-slider__handle { transition: none; }
.watch-slider.settled { color: #fff; border-color: rgba(131,221,176,.4); background: rgba(25,76,53,.92); box-shadow: 0 0 0 1px rgba(131,221,176,.12), 0 0 18px rgba(104,212,156,.24); }
.watch-slider.settled::before { transform: scaleX(1); background: rgba(104,212,156,.22); }
.watch-slider.settled .watch-slider__handle { color: #0f3a28; background: #83ddb0; animation: success-handle .72s cubic-bezier(.16,1,.3,1) both; }
.watch-success-svg { width: 28px; height: 28px; overflow: visible; }
.watch-success-svg circle, .watch-success-svg path { fill: none; stroke: #123e2b; stroke-linecap: round; stroke-linejoin: round; stroke-width: 2.4; }
.watch-success-svg circle { stroke-dasharray: 76; stroke-dashoffset: 76; animation: success-ring .5s ease-out .08s forwards; }
.watch-success-svg path { stroke-dasharray: 18; stroke-dashoffset: 18; animation: success-check .36s ease-out .42s forwards; }
.empty-deck { position: absolute; z-index: 2; inset: 18px; display: grid; place-content: center; justify-items: center; gap: 6px; color: var(--px-ink, #1b152d); border: 2px dashed var(--px-border, #231c38); border-radius: 16px; background: var(--px-card, #fffdf6); box-shadow: 4px 4px 0 var(--px-shadow, #231c38); text-align: center; }
.empty-deck svg { box-sizing: content-box; padding: 9px; color: #12291e; border: 2px solid var(--px-border, #231c38); border-radius: 9px; background: var(--px-mint, #6be8a8); box-shadow: 2px 2px 0 var(--px-shadow, #231c38); }
.empty-deck h3 { margin: 4px 0 0; font-size: 15px; color: var(--px-ink-strong, #120d21); }
.empty-deck p { margin: 0; color: var(--px-muted, #5d5370); font-size: 10px; }
.deck-footer { display: flex; align-items: center; justify-content: center; min-height: 31px; }
.dots { display: flex; gap: 7px; align-items: center; }
.dots i { display: block; width: 8px; height: 8px; border: 1.5px solid var(--px-border, #231c38); border-radius: 3px; background: var(--px-card-alt, #f1e8d4); transition: transform 180ms cubic-bezier(.22, 1, .36, 1), background-color 160ms ease; }
.dots i.active { transform: scaleX(2.2); background: var(--px-butter, #ffd44d); box-shadow: 1px 2px 0 var(--px-shadow, #231c38); }
@keyframes card-rise { from { opacity: 0; transform: translate3d(calc(-50% + var(--v) * 58%), 18px, 0) rotateZ(calc(var(--v) * -6deg)) rotateY(calc(var(--v) * -2.25deg)) scale(.96); } }
@keyframes card-open-lift-high { 0% { transform:translate3d(calc(-50% + var(--v) * 58%), calc(var(--open-progress, 0) * -50px), 0) rotateZ(calc(var(--v) * -6deg)) rotateX(calc(var(--open-progress, 0) * -1.6deg)) scale(calc(1 + var(--open-progress, 0) * .075)); } 58% { transform:translate3d(-50%, -92px, 0) rotateZ(0) rotateX(-.55deg) scale(1.15); } 80% { transform:translate3d(-50%, -72px, 0) rotateZ(0) rotateX(.12deg) scale(1.115); } 100% { transform:translate3d(-50%, -76px, 0) rotateZ(0) rotateX(0) scale(1.13); } }
@keyframes card-open-lift-medium { 0% { transform:translate3d(calc(-50% + var(--v) * 58%), calc(var(--open-progress, 0) * -50px), 0) scale(calc(1 + var(--open-progress, 0) * .075)); } 72% { transform:translate3d(-50%, -74px, 0) scale(1.12); } 100% { transform:translate3d(-50%, -68px, 0) scale(1.11); } }
@keyframes card-open-lift-low { from { transform:translate3d(calc(-50% + var(--v) * 58%), calc(var(--open-progress, 0) * -50px), 0) scale(calc(1 + var(--open-progress, 0) * .075)); } to { transform:translate3d(-50%, -40px, 0) scale(1.05); } }
@keyframes poster-open-lift-high { 0% { transform:scale(1); } 62% { transform:scale(1.055); } 100% { transform:scale(1.045); } }
@keyframes poster-open-lift-medium { from { transform:scale(1); } to { transform:scale(1.035); } }
@keyframes poster-open-lift-low { from { transform:scale(1); } to { transform:scale(1.015); } }
@keyframes card-info-release-high { 0% { opacity:1; transform:none; } 65% { opacity:.5; transform:translate3d(0, 7px, 0); } 100% { opacity:.2; transform:translate3d(0, 16px, 0); } }
@keyframes card-info-release-medium { from { opacity:1; transform:none; } to { opacity:.3; transform:translate3d(0, 11px, 0); } }
@keyframes card-info-release-low { from { opacity:1; } to { opacity:.45; transform:translate3d(0, 5px, 0); } }
@keyframes success-handle { 0% { transform: translate3d(var(--swipe-x), 0, 0) scale(.84); } 55% { transform: translate3d(var(--swipe-x), 0, 0) scale(1.14); } 100% { transform: translate3d(var(--swipe-x), 0, 0) scale(1); } }
@keyframes success-ring { to { stroke-dashoffset: 0; } }
@keyframes success-check { to { stroke-dashoffset: 0; } }
@keyframes pull-hint { 0%,100% { transform: translate3d(0, 2px, 0); } 50% { transform: translate3d(0, -2px, 0); } }
.watch-slider.armed { color:#ffe8a7; border-color:rgba(255,210,105,.36); background:rgba(66,51,23,.78); box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 0 16px rgba(255,195,67,.12); }
.watch-slider.armed::before { background:linear-gradient(90deg,rgba(255,198,73,.3),rgba(255,198,73,.06)); }
.watch-slider.armed .watch-slider__handle { color:#4b3510; background:linear-gradient(145deg,#ffe9a8,#edbd50); }
@media (prefers-reduced-motion: reduce) { .album-card, .dots i, .pull-detail-hint svg { transition: none; animation: none; } }
@media (max-height: 760px) {
  .album { top: 8px; }
  .deck { height: 334px; }
  .album-card { height: 326px; }
  .album-info { padding-top: 44px; }
  .deck-footer { min-height: 30px; }
}
@media (orientation: landscape) and (max-height: 600px) {
  .album { top: 0; }
  .deck {
    height: min(274px, calc(100svh - 102px));
    margin: 0 8px;
    border-radius: 24px;
  }
  .album-card {
    width: min(29vw, 196px);
    height: min(268px, calc(100svh - 108px));
    border-radius: 22px;
  }
  .album-info { padding: 52px 12px 11px; }
  .album-info h2 { font-size: 16px; }
  .album-info p { font-size: 8px; }
  .watched-card-footer { margin-top: 6px; }
  .watch-slider {
    height: 38px;
    margin-top: 5px;
  }
  .watch-slider__handle {
    width: 30px;
    height: 30px;
  }
  .deck-footer { min-height: 20px; }
}
</style>
