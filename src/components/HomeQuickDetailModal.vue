<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { MessageSquareQuote } from 'lucide-vue-next'
import PixelIcon from './PixelIcon.vue'
import { playPopupClose, playStampArm } from '../services/soundEffects'
import type { Movie } from '../types'

const props = withDefaults(defineProps<{
  movie: Movie | null
  imageBase?: string
}>(), {
  imageBase: 'https://image.tmdb.org/t/p',
})

const emit = defineEmits<{
  close: []
  'open-detail': [movie: Movie]
  'mark-watched': [movie: Movie]
  'watch-warning': [movie: Movie]
}>()

const armed = ref(false)
const stamped = ref(false)
let armTimer: number | undefined
let stampTimer: number | undefined

watch(() => props.movie?.id, () => {
  armed.value = false
  stamped.value = false
  window.clearTimeout(armTimer)
  window.clearTimeout(stampTimer)
})

onBeforeUnmount(() => {
  window.clearTimeout(armTimer)
  window.clearTimeout(stampTimer)
})

const posterSrc = computed(() => {
  const movie = props.movie
  if (!movie) return ''
  if (movie.posterUrl) return movie.posterUrl
  if (!movie.poster_path) return ''
  return `${props.imageBase.trim().replace(/\/$/, '')}/w342${movie.poster_path}`
})

const displayScore = computed(() => {
  const movie = props.movie
  if (!movie) return ''
  const value = movie.personalRating ?? movie.rating ?? movie.tmdbRating
  const num = Number(value)
  if (value == null || !Number.isFinite(num) || num <= 0) return ''
  return num.toFixed(1).replace(/\.0$/, '')
})

const genreTags = computed(() => {
  const movie = props.movie
  if (!movie) return []
  return String(movie.meta || '')
    .split('·')
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 3)
})

const hasCustomFeeling = computed(() => {
  const text = String(props.movie?.feeling || '').trim()
  if (!text) return false
  return !text.includes('暂时没有写下评价') && !text.includes('刚刚加入待看清单') && !text.includes('等待补充评价')
})

function handleStampWatch() {
  const movie = props.movie
  if (!movie || movie.watched || stamped.value) return
  if (!armed.value) {
    armed.value = true
    playStampArm()
    emit('watch-warning', movie)
    window.clearTimeout(armTimer)
    armTimer = window.setTimeout(() => {
      armed.value = false
    }, 2600)
    return
  }
  window.clearTimeout(armTimer)
  armed.value = false
  stamped.value = true
  window.clearTimeout(stampTimer)
  stampTimer = window.setTimeout(() => {
    stamped.value = false
    emit('close')
    emit('mark-watched', movie)
  }, 340)
}

function closeModal() {
  playPopupClose()
  emit('close')
}

function openFullDetail() {
  if (!props.movie) return
  const target = props.movie
  emit('close')
  emit('open-detail', target)
}
</script>

<template>
  <Transition name="htb-quick-modal">
    <div
      v-if="movie"
      class="htb-quick-backdrop"
      role="dialog"
      aria-modal="true"
      :aria-label="`${movie.title} 小详情`"
      @click.self="closeModal"
    >
      <article class="htb-quick-card" :class="movie.watched ? 'is-watched' : 'is-unwatched'">
        <header class="htb-quick-chrome">
          <span class="htb-quick-chrome__title">
            <PixelIcon name="ticket" :size="14" />
            <em>QUICK VIEW · 影片小详情</em>
          </span>
          <button type="button" class="htb-quick-close" aria-label="关闭小详情" @click="closeModal">
            <PixelIcon name="close" :size="13" />
          </button>
        </header>

        <div class="htb-quick-body">
          <div class="htb-quick-hero">
            <div class="htb-quick-poster" :class="`library-poster--${movie.poster}`">
              <img v-if="posterSrc" :src="posterSrc" :alt="movie.title" decoding="async" />
              <span v-else>{{ movie.title.slice(0, 6) }}</span>
            </div>

            <div class="htb-quick-meta">
              <div class="htb-quick-pills">
                <span class="htb-quick-status" :class="movie.watched ? 'is-watched' : 'is-unwatched'">
                  {{ movie.watched ? '✓ 已观看' : '待看清单' }}
                </span>
                <span v-if="displayScore" class="htb-badge is-rating">
                  <PixelIcon name="star" :size="11" />{{ displayScore }}
                </span>
                <span class="htb-badge is-year">{{ movie.year || '待定' }}</span>
              </div>

              <h3>{{ movie.title }}</h3>
              <p v-if="movie.originalTitle && movie.originalTitle !== movie.title" class="htb-quick-original">
                {{ movie.originalTitle }}
              </p>

              <div v-if="genreTags.length" class="htb-quick-genres">
                <span v-for="tag in genreTags" :key="tag">{{ tag }}</span>
              </div>
            </div>
          </div>

          <div class="htb-quick-divider" aria-hidden="true"></div>

          <div class="htb-quick-overview">
            <small>剧情速览</small>
            <p>{{ movie.overview || '暂无剧情简介，可进入明细页同步或补充。' }}</p>
          </div>

          <div v-if="movie.watched && hasCustomFeeling" class="htb-quick-feeling">
            <span><MessageSquareQuote :size="11" />我的短评</span>
            <p>“{{ movie.feeling }}”</p>
          </div>

          <footer class="htb-quick-footer">
            <button
              v-if="!movie.watched"
              type="button"
              class="px-watch-stamp htb-quick-stamp"
              :class="{ 'is-armed': armed, 'is-stamped': stamped }"
              @click="handleStampWatch"
            >
              <PixelIcon name="check" :size="12" class="px-watch-stamp__icon" />
              <span>{{ stamped ? '已看!' : armed ? '再点确认' : '打卡看完' }}</span>
              <i v-if="armed" class="px-watch-stamp__timer" aria-hidden="true"></i>
              <em v-if="stamped" class="px-watch-stamp__sparks" aria-hidden="true"><i></i><i></i><i></i><i></i></em>
            </button>
            <span v-else class="htb-quick-date">
              <PixelIcon name="calendar" :size="12" />
              {{ movie.watchedDate || movie.recordDate || '已记录' }}
            </span>

            <button type="button" class="htb-quick-detail-cta" @click="openFullDetail">
              <span>查看明细</span>
              <PixelIcon name="arrow-ne" :size="13" />
            </button>
          </footer>
        </div>
      </article>
    </div>
  </Transition>
</template>
