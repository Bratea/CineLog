<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { Check, ChevronRight, Star } from 'lucide-vue-next'
import cinematicAnimeCollage from '../assets/cinematic-anime-collage.webp'
import type { Movie } from '../types'

const props = withDefaults(defineProps<{ movies: Movie[]; databaseEmpty?: boolean; imageBase?: string }>(), { databaseEmpty: false, imageBase: 'https://image.tmdb.org/t/p' })
const emit = defineEmits(['open-detail', 'mark-watched', 'watch-warning'])
const armedId = ref<Movie['id'] | null>(null)
const completingId = ref<Movie['id'] | null>(null)
let confirmTimer: number | undefined
let completeTimer: number | undefined

function openRow(movie: Movie, event: Event) {
  emit('open-detail', { movie, source: event.currentTarget })
}

function posterSrc(movie: Movie): string {
  const path = movie.backdropUrl || movie.posterUrl || movie.backdrop_path || movie.poster_path
  if (path) {
    return path.startsWith('http') ? path : `${props.imageBase.replace(/\/$/, '')}/w185${path}`
  }
  return movie.poster === 'demon' ? cinematicAnimeCollage : ''
}

function confirmWatched(movie: Movie) {
  if (completingId.value === movie.id) return
  if (armedId.value !== movie.id) {
    armedId.value = movie.id
    window.clearTimeout(confirmTimer)
    confirmTimer = window.setTimeout(() => { armedId.value = null }, 2600)
    return
  }
  window.clearTimeout(confirmTimer)
  armedId.value = null
  completingId.value = movie.id
  window.clearTimeout(completeTimer)
  completeTimer = window.setTimeout(() => {
    emit('mark-watched', movie.id)
    completingId.value = null
  }, 340)
}

onBeforeUnmount(() => {
  window.clearTimeout(confirmTimer)
  window.clearTimeout(completeTimer)
})
</script>

<template>
  <div class="movie-list" aria-label="电影列表视图">
    <article v-for="(movie, index) in movies" :key="movie.id" class="movie-list-item" :style="{ '--row-order': Math.min(index, 6) }" role="button" tabindex="0" :aria-label="`查看${movie.title}详情`" @click="openRow(movie, $event)" @keydown.enter.prevent="openRow(movie, $event)">
      <div class="movie-list-poster" :class="`movie-list-poster--${movie.poster}`">
        <img v-if="posterSrc(movie)" :src="posterSrc(movie)" alt="" loading="lazy" decoding="async" />
      </div>
      <div class="movie-list-copy">
        <p>{{ movie.meta }} · {{ movie.year }}</p>
        <h3>{{ movie.title }}</h3>
        <div>
          <span :class="{ unrated: movie.rating === null }"><Star :size="12" :fill="movie.rating === null ? 'none' : 'currentColor'" />{{ movie.rating ?? '未评分' }}</span>
        </div>
      </div>
      <span v-if="movie.watched" class="movie-list-arrow" aria-hidden="true"><ChevronRight :size="18" /></span>
      <button
        v-else
        type="button"
        class="px-watch-stamp"
        :class="{ 'is-armed': armedId === movie.id, 'is-stamped': completingId === movie.id }"
        :aria-label="armedId === movie.id ? `再次点击确认将${movie.title}标记为已观看` : `将${movie.title}打卡为已观看`"
        @click.stop="confirmWatched(movie)"
      >
        <Check :size="12" class="px-watch-stamp__icon" />
        <span>{{ completingId === movie.id ? '已看' : armedId === movie.id ? '确认' : '打卡' }}</span>
        <i v-if="armedId === movie.id" class="px-watch-stamp__timer" aria-hidden="true"></i>
        <em v-if="completingId === movie.id" class="px-watch-stamp__sparks" aria-hidden="true"><i></i><i></i><i></i><i></i></em>
      </button>
    </article>
    <div v-if="!movies.length" class="movie-list-empty"><strong>{{ databaseEmpty ? '还没有观影记录' : '当前筛选没有影片' }}</strong><span>{{ databaseEmpty ? '点按下方加号添加第一部电影。' : '换个筛选条件看看。' }}</span></div>
  </div>
</template>

<style lang="scss" scoped>
.movie-list { display: grid; gap: 8px; max-height: 342px; padding: 0 22px 8px; overflow-y: auto; scrollbar-width: none; contain: layout style; }
.movie-list::-webkit-scrollbar { display: none; }
.movie-list-item { display: grid; grid-template-columns: 58px minmax(0, 1fr) auto; align-items: center; gap: 11px; min-height: 76px; padding: 8px 10px; border: 2px solid var(--px-border, #231c38); border-radius: 14px; outline:0; background: var(--px-card, #fffdf6); color: var(--px-ink-strong, #120d21); box-shadow: 3px 3px 0 var(--px-shadow, #231c38); cursor:pointer; content-visibility: auto; contain-intrinsic-size: auto 76px; contain: layout style paint; transition: transform 110ms cubic-bezier(.22, 1, .36, 1); }
.movie-list-item:hover { transform: translate3d(-1px, -1px, 0); }
.movie-list-item:active { transform: translate3d(2px, 2px, 0); }
.movie-list-poster { position: relative; width: 58px; height: 58px; overflow: hidden; border: 2px solid var(--px-border, #231c38); border-radius: 8px; background-color: #1c1d22; }
.movie-list-poster img { display: block; width: 100%; height: 100%; object-fit: cover; }
.movie-list-poster--pop { background: radial-gradient(circle at 60% 20%, #ffcc74 0 9%, transparent 10%), linear-gradient(155deg, #4bb5cd, #1c4e80 50%, #061425); }
.movie-list-poster--crayon { background: radial-gradient(circle at 25% 20%, #ffde68 0 14%, transparent 15%), linear-gradient(155deg, #61c1de, #eca55c 51%, #b33730); }
.movie-list-poster--coco { background: radial-gradient(circle at 63% 19%, #ffda6b 0 12%, transparent 13%), linear-gradient(150deg, #3a61ad, #8b4074 56%, #f29b53); }
.movie-list-copy { min-width: 0; }
.movie-list-copy p { color: var(--px-muted, #5d5370); font-size: 8px; font-weight: 700; }
.movie-list-copy h3 { margin: 3px 0 5px; overflow: hidden; color: var(--px-ink-strong, #120d21); font-size: 13px; font-weight: 850; line-height: 1.25; letter-spacing: -.03em; text-overflow: ellipsis; white-space: nowrap; }
.movie-list-copy > div { display: flex; gap: 10px; }
.movie-list-copy span { display: inline-flex; align-items: center; gap: 3px; color: var(--px-ink, #1b152d); font-size: 9px; font-weight: 800; }
.movie-list-copy span:first-child svg { color: #f2b900; }
.movie-list-copy span.pending { color: #b58000; }
.movie-list-arrow { display: grid; place-items: center; width: 32px; height: 32px; color: var(--px-butter-ink, #1b152d); border: 2px solid var(--px-border, #231c38); border-radius: 8px; background: var(--px-butter, #ffd44d); box-shadow: 2px 2px 0 var(--px-shadow, #231c38); transition: transform 140ms cubic-bezier(.22, 1, .36, 1); }
.movie-list-item:hover .movie-list-arrow, .movie-list-item:focus-visible .movie-list-arrow { transform: translateX(2px); }
.movie-list-empty { display:grid;gap:5px;padding:40px 14px;color:var(--px-muted, #5d5370);border:2px dashed var(--px-border, #231c38);border-radius:14px;background:var(--px-card, #fffdf6);text-align:center;font-size:10px}.movie-list-empty strong{color:var(--px-ink-strong, #120d21);font-size:13px}.movie-list-empty span{font-size:9px}
@keyframes row-in { from { opacity: 0; transform: translate3d(0, 16px, 0) scale(.98); } to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); } }
@media (orientation: landscape) and (max-height: 600px) {
  .movie-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    max-height: min(270px, calc(100svh - 108px));
    padding: 0 12px 6px;
  }
  .movie-list-item {
    grid-template-columns: 48px minmax(0, 1fr) auto;
    min-height: 60px;
    gap: 8px;
    padding: 6px 8px;
    border-radius: 15px;
    contain-intrinsic-size: auto 60px;
  }
  .movie-list-poster {
    width: 48px;
    height: 48px;
    border-radius: 11px;
  }
}
@media (prefers-reduced-motion: reduce) { .movie-list-item { animation: none; } }
</style>
