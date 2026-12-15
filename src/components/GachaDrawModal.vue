<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import PixelIcon from './PixelIcon.vue'
import { playGachaTick, playGachaWin } from '../services/soundEffects'
import type { Movie } from '../types'

const props = withDefaults(defineProps<{
  open: boolean
  movies: Movie[]
  imageBase?: string
}>(), {
  imageBase: 'https://image.tmdb.org/t/p',
})

const emit = defineEmits<{
  close: []
  'open-detail': [movie: Movie]
}>()

const phase = ref<'spinning' | 'revealed'>('spinning')
const currentMovie = ref<Movie | null>(null)
const tickIndex = ref(0)
const revealKey = ref(0)
const lastWinnerId = ref<Movie['id'] | null>(null)
let spinTimer: number | undefined

const pool = computed(() => {
  const unwatched = props.movies.filter((movie) => !movie.watched)
  return unwatched.length ? unwatched : props.movies
})

const poolLabel = computed(() => {
  const unwatchedCount = props.movies.filter((movie) => !movie.watched).length
  return unwatchedCount ? `待看池 · ${unwatchedCount} 部` : `全片库 · ${props.movies.length} 部`
})

const statusText = computed(() => {
  if (phase.value === 'revealed') return '✨ 已锁定今晚天选影片！'
  return tickIndex.value < 8 ? '胶片高速飞转中…' : '即将定格幸运票根…'
})

function posterSrc(movie: Movie | null, size = 'w342') {
  if (!movie) return ''
  if (movie.posterUrl) return movie.posterUrl
  if (!movie.poster_path) return ''
  return `${props.imageBase.trim().replace(/\/$/, '')}/${size}${movie.poster_path}`
}

function displayScore(movie: Movie | null) {
  if (!movie) return ''
  const value = movie.personalRating ?? movie.rating ?? movie.tmdbRating
  const num = Number(value)
  if (value == null || !Number.isFinite(num) || num <= 0) return ''
  return num.toFixed(1).replace(/\.0$/, '')
}

function primaryGenre(movie: Movie | null) {
  if (!movie) return '电影'
  const first = String(movie.meta || '').split('·').map((s) => s.trim()).filter(Boolean)[0]
  return first || '电影'
}

function pickWinner(): Movie | null {
  const list = pool.value
  if (!list.length) return null
  if (list.length === 1) return list[0]
  const candidates = list.filter((item) => item.id !== lastWinnerId.value)
  const source = candidates.length ? candidates : list
  return source[Math.floor(Math.random() * source.length)]
}

function startSpin() {
  window.clearTimeout(spinTimer)
  const list = pool.value
  const winner = pickWinner()
  if (!winner) {
    emit('close')
    return
  }

  phase.value = 'spinning'
  tickIndex.value = 0
  const delays = [55, 60, 65, 72, 82, 95, 112, 135, 165, 205, 250]
  let step = 0

  const nextTick = () => {
    tickIndex.value = step + 1
    if (step < delays.length - 1) {
      let pick = list[Math.floor(Math.random() * list.length)]
      if (list.length > 1 && currentMovie.value && pick.id === currentMovie.value.id) {
        const idx = list.findIndex((item) => item.id === currentMovie.value?.id)
        pick = list[(idx + 1) % list.length]
      }
      currentMovie.value = pick
      playGachaTick(step)
      const delay = delays[step]
      step += 1
      spinTimer = window.setTimeout(nextTick, delay)
    } else {
      currentMovie.value = winner
      lastWinnerId.value = winner.id
      phase.value = 'revealed'
      revealKey.value += 1
      playGachaWin()
    }
  }

  nextTick()
}

watch(() => props.open, (isOpen) => {
  if (isOpen) {
    startSpin()
  } else {
    window.clearTimeout(spinTimer)
  }
})

onBeforeUnmount(() => {
  window.clearTimeout(spinTimer)
})

function openWinnerDetail() {
  if (!currentMovie.value) return
  const movie = currentMovie.value
  emit('close')
  emit('open-detail', movie)
}
</script>

<template>
  <Transition name="gacha-modal">
    <div
      v-if="open"
      class="gacha-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="今晚看哪部 幸运抽片机"
      @click.self="emit('close')"
    >
      <section class="gacha-machine" :class="`is-${phase}`">
        <!-- Retro Cinema Marquee Header -->
        <header class="gacha-chrome">
          <span class="gacha-chrome__badge"><PixelIcon name="ticket" :size="14" />GACHA REEL · 幸运抽片机</span>
          <span class="gacha-chrome__pool">{{ poolLabel }}</span>
          <button type="button" class="gacha-close" aria-label="关闭抽片机" @click="emit('close')">
            <PixelIcon name="close" :size="13" />
          </button>
        </header>

        <!-- Flashing Theater Marquee Bulbs -->
        <div class="gacha-marquee" aria-hidden="true">
          <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
        </div>

        <div class="gacha-stage">
          <!-- Reveal Explosions (Sunburst + Rings + 14 Confetti) -->
          <template v-if="phase === 'revealed'">
            <div :key="`rays-${revealKey}`" class="gacha-rays" aria-hidden="true"></div>
            <div :key="`ring1-${revealKey}`" class="gacha-ring" aria-hidden="true"></div>
            <div :key="`ring2-${revealKey}`" class="gacha-ring gacha-ring--second" aria-hidden="true"></div>
            <div :key="`cf-${revealKey}`" class="gacha-confetti" aria-hidden="true">
              <i></i><i></i><i></i><i></i><i></i><i></i><i></i>
              <i></i><i></i><i></i><i></i><i></i><i></i><i></i>
            </div>
          </template>

          <!-- Status Banner -->
          <div class="gacha-status-pill" :class="{ 'is-win': phase === 'revealed' }">
            <PixelIcon v-if="phase === 'revealed'" name="sparkle" :size="13" />
            <PixelIcon v-else name="dice" :size="13" class="gacha-spin-icon" />
            <span>{{ statusText }}</span>
          </div>

          <!-- Slot Reel Window -->
          <div class="gacha-reel-frame" :class="`is-${phase}`">
            <span class="gacha-reel-pointer gacha-reel-pointer--left" aria-hidden="true">▶</span>
            <span class="gacha-reel-pointer gacha-reel-pointer--right" aria-hidden="true">◀</span>

            <div
              v-if="currentMovie"
              :key="phase === 'revealed' ? `win-${revealKey}` : `tick-${tickIndex}`"
              class="gacha-reel-card"
              :class="phase === 'revealed' ? 'is-win-card' : 'is-tick-card'"
              @click="phase === 'revealed' && openWinnerDetail()"
            >
              <div class="gacha-poster" :class="`library-poster--${currentMovie.poster}`">
                <img v-if="posterSrc(currentMovie)" :src="posterSrc(currentMovie)" :alt="currentMovie.title" decoding="async" />
                <span v-else>{{ currentMovie.title.slice(0, 6) }}</span>
                <span v-if="phase === 'revealed'" class="gacha-sheen" aria-hidden="true"></span>
              </div>
              <div class="gacha-card-meta">
                <div class="gacha-card-badges">
                  <span class="htb-badge is-genre">{{ primaryGenre(currentMovie) }}</span>
                  <span v-if="displayScore(currentMovie)" class="htb-badge is-rating">
                    <PixelIcon name="star" :size="11" />{{ displayScore(currentMovie) }}
                  </span>
                  <span class="htb-badge is-year">{{ currentMovie.year || '待定' }}</span>
                </div>
                <h3>{{ currentMovie.title }}</h3>
                <p>{{ currentMovie.overview || currentMovie.feeling || '点开查看完整剧情与观影记录。' }}</p>
              </div>
            </div>
          </div>

          <!-- Bottom Actions -->
          <footer class="gacha-actions">
            <button
              type="button"
              class="gacha-reroll-btn"
              :disabled="phase === 'spinning'"
              @click="startSpin"
            >
              <PixelIcon name="dice" :size="15" :class="{ 'gacha-spin-icon': phase === 'spinning' }" />
              <span>{{ phase === 'spinning' ? '抽取中…' : '再抽一次' }}</span>
            </button>
            <button
              type="button"
              class="gacha-detail-btn"
              :disabled="phase === 'spinning' || !currentMovie"
              @click="openWinnerDetail"
            >
              <span>查看明细</span>
              <PixelIcon name="arrow-ne" :size="13" />
            </button>
          </footer>
        </div>
      </section>
    </div>
  </Transition>
</template>
