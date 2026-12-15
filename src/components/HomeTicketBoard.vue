<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ArrowUpRight, Check, ChevronDown, ChevronLeft, ChevronRight, Dices, Film, Flame, Heart, LayoutGrid, List, Plus, Sparkles, Star } from 'lucide-vue-next'
import type { Movie } from '../types'

const props = withDefaults(defineProps<{
  movies: Movie[]
  allMovies: Movie[]
  recentWatched: Movie[]
  recentUnwatched: Movie[]
  activeWatchStat: 'watched' | 'unwatched'
  viewMode: 'cards' | 'list'
  watchedCount: number
  periodWatchedCount: number
  unwatchedCount: number
  favouriteCount: number
  topGenres: Array<{ label: string; count: number }>
  averageRating: string
  periodLabel: string
  statPeriod: string
  selectedYear: string
  watchedYears: string[]
  databaseEmpty?: boolean
  imageBase?: string
}>(), {
  databaseEmpty: false,
  imageBase: 'https://image.tmdb.org/t/p',
})

const emit = defineEmits<{
  'set-watch-stat': [value: 'watched' | 'unwatched']
  'toggle-view-mode': []
  'choose-year': [year: string]
  'open-quick-view': [movie: Movie]
  'open-detail': [movie: Movie]
  'mark-watched': [movie: Movie]
  'watch-warning': [movie: Movie]
  'open-library': [payload: { filter?: 'all' | 'watched' | 'unwatched' | 'favourite'; genre?: string }]
  'open-add': []
}>()

const yearMenuOpen = ref(false)
const activeIndex = ref(0)
const slideDirection = ref<'next' | 'prev'>('next')
const armedId = ref<Movie['id'] | null>(null)
const stampedId = ref<Movie['id'] | null>(null)
const ticketDragX = ref(0)
const ticketDragging = ref(false)
const filmstripEl = ref<HTMLElement | null>(null)
const gachaSpinning = ref(false)
const gachaRollingTitle = ref('')
let armTimer: number | undefined
let stampTimer: number | undefined
let gachaTimer: number | undefined
let suppressTicketClick = false
let suppressTimer: number | undefined

let swipeStartX = 0
let swipeStartY = 0
let swipeStartTime = 0
let swipePointerId: number | null = null
let swipeState: 'idle' | 'pending' | 'horizontal' | 'vertical' = 'idle'

let progressSwipeStartX = 0
let progressSwipeStartY = 0
let progressSwiping = false
let suppressProgressClick = false

let stripMouseDown = false
let stripStartX = 0
let stripStartScroll = 0
let suppressStripClick = false

watch(
  () => [props.activeWatchStat, props.selectedYear, props.statPeriod, props.movies.length],
  () => {
    if (activeIndex.value >= props.movies.length) {
      activeIndex.value = 0
    }
    armedId.value = null
    window.clearTimeout(armTimer)
  },
)

onBeforeUnmount(() => {
  window.clearTimeout(armTimer)
  window.clearTimeout(stampTimer)
  window.clearTimeout(gachaTimer)
  window.clearTimeout(suppressTimer)
})

const totalMoviesCount = computed(() => props.watchedCount + props.unwatchedCount)
const watchedPercent = computed(() => {
  if (!totalMoviesCount.value) return 0
  return Math.round((props.watchedCount / totalMoviesCount.value) * 100)
})

const periodTitle = computed(() => {
  if (props.statPeriod === 'month') return '本月'
  if (props.statPeriod === 'day') return '今日'
  return props.watchedYears.length ? '年度' : `${props.selectedYear} `
})

const periodShortLabel = computed(() => {
  if (props.statPeriod === 'month') return '本月已看'
  if (props.statPeriod === 'day') return '今日已看'
  return '本年已看'
})

const spotlightMovie = computed<Movie | null>(() => {
  if (!props.movies.length) return null
  return props.movies[activeIndex.value] || props.movies[0] || null
})

const filmstripMode = computed<'watched' | 'unwatched'>(() => {
  if (props.recentWatched.length) return 'watched'
  return 'unwatched'
})

const filmstripMovies = computed(() => {
  const source = filmstripMode.value === 'watched' ? props.recentWatched : props.recentUnwatched
  return source.slice(0, 8)
})

const filmstripTitle = computed(() => filmstripMode.value === 'watched' ? '最近看过' : '待看片单')
const filmstripCount = computed(() => filmstripMode.value === 'watched' ? props.watchedCount : props.unwatchedCount)

function posterUrl(movie: Movie | null, size = 'w342') {
  if (!movie) return ''
  if (movie.posterUrl) return movie.posterUrl
  if (!movie.poster_path) return ''
  return `${props.imageBase.trim().replace(/\/$/, '')}/${size}${movie.poster_path}`
}

function primaryGenre(movie: Movie) {
  const firstMeta = String(movie.meta || '').split('·').map((part) => part.trim()).filter(Boolean)[0]
  return firstMeta || '电影'
}

function displayScore(movie: Movie) {
  const value = movie.personalRating ?? movie.rating ?? movie.tmdbRating
  const num = Number(value)
  if (value == null || !Number.isFinite(num) || num <= 0) return ''
  return num.toFixed(1).replace(/\.0$/, '')
}

function spotlightSnippet(movie: Movie) {
  if (movie.watched && movie.feeling && !movie.feeling.includes('暂时没有写下评价')) {
    return movie.feeling
  }
  if (movie.overview && movie.overview !== '暂无剧情简介。') {
    return movie.overview
  }
  return movie.feeling || '点击卡片查看详细剧情、演职员与我的观影记录。'
}

function watchedDateShort(movie: Movie) {
  const raw = String(movie.watchedDate || movie.recordDate || '')
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return match ? `${match[2]}/${match[3]} 已看` : '已观看'
}

const ticketDots = computed(() => {
  const total = props.movies.length
  if (total <= 1) return []
  const maxDots = 7
  if (total <= maxDots) {
    return Array.from({ length: total }, (_, idx) => ({ index: idx, active: idx === activeIndex.value }))
  }
  const half = Math.floor(maxDots / 2)
  let start = Math.max(0, activeIndex.value - half)
  if (start + maxDots > total) start = total - maxDots
  return Array.from({ length: maxDots }, (_, offset) => {
    const idx = start + offset
    return { index: idx, active: idx === activeIndex.value }
  })
})

const ticketTrackStyle = computed(() => {
  if (!ticketDragging.value && ticketDragX.value === 0) return undefined
  const dx = ticketDragX.value
  const liftY = Math.abs(dx) * 0.075
  const rotZ = dx * 0.085
  const rotY = dx * 0.13
  const opacity = Math.max(0.55, 1 - Math.abs(dx) / 260)
  return {
    transform: `translate3d(${dx.toFixed(1)}px, ${liftY.toFixed(1)}px, 0) rotateZ(${rotZ.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`,
    opacity: opacity.toFixed(3),
  }
})

function stepTicket(delta: number) {
  if (props.movies.length <= 1) return
  slideDirection.value = delta >= 0 ? 'next' : 'prev'
  activeIndex.value = (activeIndex.value + delta + props.movies.length) % props.movies.length
  armedId.value = null
  window.clearTimeout(armTimer)
}

function jumpTicket(index: number) {
  if (index === activeIndex.value || index < 0 || index >= props.movies.length) return
  slideDirection.value = index > activeIndex.value ? 'next' : 'prev'
  activeIndex.value = index
  armedId.value = null
  window.clearTimeout(armTimer)
}

function armSuppressTicketClick() {
  suppressTicketClick = true
  window.clearTimeout(suppressTimer)
  suppressTimer = window.setTimeout(() => {
    suppressTicketClick = false
  }, 160)
}

function openSpotlightQuickView(movie: Movie) {
  if (suppressTicketClick) return
  emit('open-quick-view', movie)
}

function openSpotlightDetail(movie: Movie) {
  if (suppressTicketClick) return
  emit('open-detail', movie)
}

function onTicketPointerDown(event: PointerEvent) {
  if (props.movies.length <= 1) return
  if (event.pointerType === 'mouse' && event.button !== 0) return
  const target = event.target as HTMLElement | null
  if (target?.closest('.htb-ticket__actions button, .htb-ticket__pager button, .htb-ticket__dots button')) return
  swipeStartX = event.clientX
  swipeStartY = event.clientY
  swipeStartTime = performance.now()
  swipePointerId = event.pointerId
  swipeState = 'pending'
  ticketDragX.value = 0
  ticketDragging.value = false
}

function onTicketPointerMove(event: PointerEvent) {
  if (swipeState === 'idle' || swipeState === 'vertical' || event.pointerId !== swipePointerId) return
  const dx = event.clientX - swipeStartX
  const dy = event.clientY - swipeStartY
  if (swipeState === 'pending') {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
    if (Math.abs(dy) > Math.abs(dx) * 1.1) {
      swipeState = 'vertical'
      return
    }
    swipeState = 'horizontal'
    ticketDragging.value = true
    ;(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId)
  }
  if (swipeState === 'horizontal') {
    const clamped = Math.max(-110, Math.min(110, dx * 0.85))
    ticketDragX.value = clamped
  }
}

function finishTicketSwipe(event: PointerEvent, cancelled = false) {
  if (swipeState === 'idle' || event.pointerId !== swipePointerId) return
  const wasHorizontal = swipeState === 'horizontal'
  const dx = event.clientX - swipeStartX
  const elapsed = Math.max(16, performance.now() - swipeStartTime)
  const velocity = Math.abs(dx) / elapsed
  ;(event.currentTarget as HTMLElement | null)?.releasePointerCapture?.(event.pointerId)

  swipeState = 'idle'
  swipePointerId = null
  ticketDragging.value = false
  ticketDragX.value = 0

  if (wasHorizontal) {
    armSuppressTicketClick()
    if (!cancelled && (Math.abs(dx) >= 34 || (velocity >= 0.35 && Math.abs(dx) >= 16))) {
      stepTicket(dx < 0 ? 1 : -1)
    }
  }
}

function onProgressPointerDown(event: PointerEvent) {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  if ((event.target as HTMLElement | null)?.closest('.htb-year-wrap, .htb-view-toggle')) return
  progressSwipeStartX = event.clientX
  progressSwipeStartY = event.clientY
  progressSwiping = true
}

function onProgressPointerUp(event: PointerEvent) {
  if (!progressSwiping) return
  progressSwiping = false
  const dx = event.clientX - progressSwipeStartX
  const dy = event.clientY - progressSwipeStartY
  if (Math.abs(dx) >= 34 && Math.abs(dx) > Math.abs(dy) * 1.25) {
    suppressProgressClick = true
    window.setTimeout(() => { suppressProgressClick = false }, 140)
    emit('set-watch-stat', dx < 0 ? 'unwatched' : 'watched')
  }
}

function handleStatTileClick(target: 'watched' | 'unwatched') {
  if (suppressProgressClick) return
  emit('set-watch-stat', target)
}

function onFilmstripPointerDown(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || event.button !== 0 || !filmstripEl.value) return
  stripMouseDown = true
  stripStartX = event.clientX
  stripStartScroll = filmstripEl.value.scrollLeft
  suppressStripClick = false
}

function onFilmstripPointerMove(event: PointerEvent) {
  if (!stripMouseDown || !filmstripEl.value) return
  const dx = event.clientX - stripStartX
  if (Math.abs(dx) > 6) suppressStripClick = true
  filmstripEl.value.scrollLeft = stripStartScroll - dx
}

function onFilmstripPointerUp() {
  if (!stripMouseDown) return
  stripMouseDown = false
  if (suppressStripClick) {
    window.setTimeout(() => { suppressStripClick = false }, 120)
  }
}

function openFilmstripDetail(movie: Movie) {
  if (suppressStripClick) return
  emit('open-quick-view', movie)
}

function handleStampWatch(movie: Movie) {
  if (stampedId.value === movie.id) return
  if (armedId.value !== movie.id) {
    armedId.value = movie.id
    emit('watch-warning', movie)
    window.clearTimeout(armTimer)
    armTimer = window.setTimeout(() => {
      if (armedId.value === movie.id) armedId.value = null
    }, 2600)
    return
  }
  window.clearTimeout(armTimer)
  armedId.value = null
  stampedId.value = movie.id
  window.clearTimeout(stampTimer)
  stampTimer = window.setTimeout(() => {
    stampedId.value = null
    emit('mark-watched', movie)
  }, 340)
}

function pickYear(year: string) {
  yearMenuOpen.value = false
  emit('choose-year', year)
}

const gachaPool = computed(() => {
  const unwatched = props.allMovies.filter((movie) => !movie.watched)
  return unwatched.length ? unwatched : props.allMovies
})

const gachaSubtitle = computed(() => {
  if (!gachaPool.value.length) return '先加几部影片再来抽吧'
  const unwatchedLen = props.allMovies.filter((movie) => !movie.watched).length
  return unwatchedLen ? `从 ${unwatchedLen} 部待看中随机抽选` : `从 ${props.allMovies.length} 部片库重温经典`
})

function spinRandomMovie() {
  const pool = gachaPool.value
  if (!pool.length) {
    emit('open-add')
    return
  }
  if (gachaSpinning.value) return
  if (pool.length === 1) {
    emit('open-quick-view', pool[0])
    return
  }
  gachaSpinning.value = true
  const chosen = pool[Math.floor(Math.random() * pool.length)]
  let ticks = 0
  const maxTicks = 6
  const runTick = () => {
    ticks += 1
    const sample = pool[Math.floor(Math.random() * pool.length)]
    gachaRollingTitle.value = sample.title
    if (ticks < maxTicks) {
      gachaTimer = window.setTimeout(runTick, 55)
    } else {
      gachaRollingTitle.value = chosen.title
      gachaTimer = window.setTimeout(() => {
        gachaSpinning.value = false
        gachaRollingTitle.value = ''
        emit('open-quick-view', chosen)
      }, 110)
    }
  }
  runTick()
}
</script>

<template>
  <div class="htb-root">
    <!-- 1. Compact Progress Board -->
    <section
      class="htb-progress surface-piece"
      style="--piece-order: 1"
      aria-label="观影进度看板"
      @pointerdown="onProgressPointerDown"
      @pointerup="onProgressPointerUp"
      @pointercancel="progressSwiping = false"
    >
      <div class="htb-progress__head">
        <div class="htb-progress__title">
          <strong>{{ periodTitle }}观影进度</strong>
          <div v-if="statPeriod === 'year' && watchedYears.length" class="htb-year-wrap">
            <button
              type="button"
              class="htb-year-btn"
              aria-label="切换统计年份"
              :aria-expanded="yearMenuOpen"
              @click.stop="yearMenuOpen = !yearMenuOpen"
            >
              <span>{{ selectedYear }}</span>
              <ChevronDown :size="11" />
            </button>
            <Transition name="year-menu">
              <div v-if="yearMenuOpen" class="year-menu htb-year-menu" role="listbox" aria-label="年份选择">
                <button
                  v-for="year in watchedYears"
                  :key="year"
                  type="button"
                  :class="{ selected: selectedYear === year }"
                  @click.stop="pickYear(year)"
                >
                  <span>{{ year }} 年</span>
                  <Check v-if="selectedYear === year" :size="12" />
                </button>
              </div>
            </Transition>
          </div>
          <span v-else-if="statPeriod !== 'year'" class="htb-period-pill">{{ periodLabel }}</span>
        </div>

        <div class="htb-progress__right">
          <span class="htb-progress__ratio">{{ watchedCount }} 已看 · {{ unwatchedCount }} 待看</span>
          <button
            type="button"
            class="htb-view-toggle"
            :class="{ 'is-list': viewMode === 'list' }"
            :aria-label="viewMode === 'cards' ? '切换为列表模式' : '切换为票根看板模式'"
            @click="emit('toggle-view-mode')"
          >
            <List v-if="viewMode === 'cards'" :size="13" />
            <LayoutGrid v-else :size="13" />
          </button>
        </div>
      </div>

      <div class="htb-bar" role="progressbar" :aria-valuenow="watchedPercent" aria-valuemin="0" aria-valuemax="100">
        <div class="htb-bar__fill" :style="{ width: `${watchedPercent}%` }"></div>
        <span class="htb-bar__pct">{{ watchedPercent }}%</span>
      </div>

      <div class="htb-stats" role="tablist" aria-label="切换待看或已看票根">
        <button
          type="button"
          role="tab"
          class="htb-stat-tile is-watched"
          :class="{ active: activeWatchStat === 'watched' }"
          :aria-selected="activeWatchStat === 'watched'"
          @click="handleStatTileClick('watched')"
        >
          <strong>{{ periodWatchedCount }}</strong>
          <span>{{ periodShortLabel }}</span>
        </button>
        <button
          type="button"
          role="tab"
          class="htb-stat-tile is-unwatched"
          :class="{ active: activeWatchStat === 'unwatched' }"
          :aria-selected="activeWatchStat === 'unwatched'"
          @click="handleStatTileClick('unwatched')"
        >
          <strong>{{ unwatchedCount }}</strong>
          <span>待看清单</span>
        </button>
        <button
          type="button"
          class="htb-stat-tile is-score"
          aria-label="前往全部片库"
          @click="emit('open-library', { filter: 'all' })"
        >
          <strong>{{ averageRating }}</strong>
          <span>平均评分</span>
        </button>
      </div>
    </section>

    <!-- 2. Horizontal Cinema Ticket Spotlight (Cards Mode) -->
    <template v-if="viewMode === 'cards'">
      <section
        class="htb-ticket surface-piece"
        :class="[`is-${activeWatchStat}`, { 'is-dragging': ticketDragging, 'is-swipeable': movies.length > 1 }]"
        style="--piece-order: 2"
        aria-label="复古影院票根推荐"
        @pointerdown="onTicketPointerDown"
        @pointermove="onTicketPointerMove"
        @pointerup="finishTicketSwipe($event, false)"
        @pointercancel="finishTicketSwipe($event, true)"
      >
        <header class="htb-ticket__chrome">
          <span class="htb-ticket__tag">
            <Film :size="12" />
            <em>{{ activeWatchStat === 'unwatched' ? 'NEXT TICKET · 下一部待看' : 'WATCHED LOG · 观影留念' }}</em>
          </span>
          <div v-if="movies.length > 1" class="htb-ticket__pager">
            <button type="button" aria-label="上一部影片" @click="stepTicket(-1)"><ChevronLeft :size="12" /></button>
            <span>{{ activeIndex + 1 }} / {{ movies.length }}</span>
            <button type="button" aria-label="下一部影片" @click="stepTicket(1)"><ChevronRight :size="12" /></button>
          </div>
          <span v-else-if="movies.length === 1" class="htb-ticket__count">1 / 1</span>
        </header>

        <div v-if="spotlightMovie" class="htb-ticket__viewport" :style="ticketTrackStyle">
          <Transition :name="slideDirection === 'next' ? 'htb-slide-next' : 'htb-slide-prev'" mode="out-in">
            <div :key="`${activeWatchStat}-${spotlightMovie.id}`" class="htb-ticket__body">
              <button
                type="button"
                class="htb-ticket__poster"
                :class="`library-poster--${spotlightMovie.poster}`"
                :aria-label="`速览《${spotlightMovie.title}》小详情`"
                @click="openSpotlightQuickView(spotlightMovie)"
              >
                <img v-if="posterUrl(spotlightMovie)" :src="posterUrl(spotlightMovie)" alt="" decoding="async" draggable="false" />
                <div v-else class="htb-ticket__poster-fallback">
                  <small>{{ spotlightMovie.year }}</small>
                  <strong>{{ spotlightMovie.title }}</strong>
                </div>
              </button>

              <div class="htb-ticket__info">
                <div class="htb-ticket__badges">
                  <span class="htb-badge is-genre">{{ primaryGenre(spotlightMovie) }}</span>
                  <span v-if="displayScore(spotlightMovie)" class="htb-badge is-rating">
                    <Star :size="9" fill="currentColor" />{{ displayScore(spotlightMovie) }}
                  </span>
                  <span class="htb-badge is-year">{{ spotlightMovie.year || '待定' }}</span>
                </div>

                <h2 class="htb-ticket__title" @click="openSpotlightQuickView(spotlightMovie)">{{ spotlightMovie.title }}</h2>
                <p class="htb-ticket__desc" @click="openSpotlightQuickView(spotlightMovie)">{{ spotlightSnippet(spotlightMovie) }}</p>

                <div class="htb-ticket__actions">
                  <button
                    v-if="!spotlightMovie.watched"
                    type="button"
                    class="px-watch-stamp htb-ticket__stamp"
                    :class="{ 'is-armed': armedId === spotlightMovie.id, 'is-stamped': stampedId === spotlightMovie.id }"
                    @click="handleStampWatch(spotlightMovie)"
                  >
                    <Check :size="12" class="px-watch-stamp__icon" />
                    <span>{{ stampedId === spotlightMovie.id ? '已看!' : armedId === spotlightMovie.id ? '再点确认' : '打卡看完' }}</span>
                    <i v-if="armedId === spotlightMovie.id" class="px-watch-stamp__timer" aria-hidden="true"></i>
                    <em v-if="stampedId === spotlightMovie.id" class="px-watch-stamp__sparks" aria-hidden="true"><i></i><i></i><i></i><i></i></em>
                  </button>
                  <span v-else class="htb-watched-pill">
                    <Check :size="11" />{{ watchedDateShort(spotlightMovie) }}
                  </span>

                  <button
                    type="button"
                    class="htb-ticket__detail-btn"
                    @click="openSpotlightDetail(spotlightMovie)"
                  >
                    <span>详情</span>
                    <ArrowUpRight :size="12" />
                  </button>
                </div>
              </div>
            </div>
          </Transition>
        </div>

        <div v-else class="htb-ticket__empty">
          <div class="htb-ticket__empty-icon"><Sparkles :size="18" /></div>
          <div class="htb-ticket__empty-copy">
            <strong>{{ databaseEmpty ? '影院放映机已就绪' : activeWatchStat === 'unwatched' ? '待看清单已全部打卡！' : `${periodLabel}暂无已看记录` }}</strong>
            <span>{{ databaseEmpty ? '点击下方添加第一张属于你的电影票根。' : activeWatchStat === 'unwatched' ? '太棒了，要不要再挑几部新片加入待看？' : '试试切换年份，或者去待看清单打卡吧。' }}</span>
          </div>
          <div class="htb-ticket__empty-actions">
            <button v-if="databaseEmpty || activeWatchStat === 'unwatched'" type="button" class="htb-empty-cta is-primary" @click="emit('open-add')">
              <Plus :size="12" />添加影片
            </button>
            <button
              v-if="!databaseEmpty"
              type="button"
              class="htb-empty-cta"
              @click="emit('set-watch-stat', activeWatchStat === 'unwatched' ? 'watched' : 'unwatched')"
            >
              {{ activeWatchStat === 'unwatched' ? '看已看留念' : '看待看清单' }}
            </button>
          </div>
        </div>

        <div class="htb-ticket__stub">
          <span class="htb-ticket__barcode" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
          <div v-if="ticketDots.length" class="htb-ticket__dots" role="tablist" aria-label="票根切换进度">
            <button
              v-for="dot in ticketDots"
              :key="dot.index"
              type="button"
              :class="{ active: dot.active }"
              :aria-label="`切换到第 ${dot.index + 1} 部影片`"
              :aria-selected="dot.active"
              @click="jumpTicket(dot.index)"
            ></button>
          </div>
          <small>{{ movies.length > 1 ? '左右旋转滑动切票' : 'CINELOG · ADMIT ONE' }}</small>
        </div>
      </section>

      <!-- 3. Mini Recent Filmstrip -->
      <section v-if="filmstripMovies.length" class="htb-filmstrip surface-piece" style="--piece-order: 3" aria-label="近期影片胶片带">
        <header class="htb-filmstrip__head">
          <div class="htb-filmstrip__title">
            <i class="htb-filmstrip__dot" aria-hidden="true"></i>
            <h3>{{ filmstripTitle }}</h3>
          </div>
          <button type="button" class="htb-filmstrip__more" @click="emit('open-library', { filter: filmstripMode })">
            <span>全部 {{ filmstripCount }} 部</span>
            <ChevronRight :size="12" />
          </button>
        </header>

        <div
          ref="filmstripEl"
          class="htb-filmstrip__track"
          @pointerdown="onFilmstripPointerDown"
          @pointermove="onFilmstripPointerMove"
          @pointerup="onFilmstripPointerUp"
          @pointerleave="onFilmstripPointerUp"
        >
          <button
            v-for="movie in filmstripMovies"
            :key="movie.id"
            type="button"
            class="htb-mini-poster"
            :class="`library-poster--${movie.poster}`"
            :aria-label="`速览《${movie.title}》小详情`"
            @click="openFilmstripDetail(movie)"
          >
            <img v-if="posterUrl(movie, 'w185')" :src="posterUrl(movie, 'w185')" alt="" loading="lazy" decoding="async" draggable="false" />
            <span v-if="displayScore(movie)" class="htb-mini-poster__score">{{ displayScore(movie) }}</span>
            <span class="htb-mini-poster__name">{{ movie.title }}</span>
          </button>
        </div>
      </section>

      <!-- 4. Bottom Interactive Bento Strip (随机抽片机 + 观影口味/收藏速达) -->
      <section class="htb-bento surface-piece" style="--piece-order: 4" aria-label="影院快捷工具栏">
        <button
          type="button"
          class="htb-bento-card htb-gacha-card"
          :class="{ 'is-rolling': gachaSpinning }"
          @click="spinRandomMovie"
        >
          <div class="htb-bento-card__top">
            <span class="htb-bento-icon is-lilac"><Dices :size="14" /></span>
            <span class="htb-bento-pill">扭蛋抽片</span>
          </div>
          <strong class="htb-bento-card__title">{{ gachaSpinning && gachaRollingTitle ? `《${gachaRollingTitle}》` : '今晚看哪部？' }}</strong>
          <small class="htb-bento-card__sub">{{ gachaSpinning ? '正在摇出幸运票根…' : gachaSubtitle }}</small>
        </button>

        <div class="htb-bento-card htb-taste-card">
          <div class="htb-bento-card__top">
            <span class="htb-bento-icon is-coral"><Flame :size="14" /></span>
            <button
              type="button"
              class="htb-fav-jump"
              aria-label="查看我的喜欢片单"
              @click="emit('open-library', { filter: 'favourite' })"
            >
              <Heart :size="10" fill="currentColor" />
              <span>喜欢 {{ favouriteCount }}</span>
            </button>
          </div>
          <strong class="htb-bento-card__title">常看口味</strong>
          <div v-if="topGenres.length" class="htb-taste-chips">
            <button
              v-for="item in topGenres.slice(0, 3)"
              :key="item.label"
              type="button"
              @click="emit('open-library', { filter: 'all', genre: item.label })"
            >
              <span>{{ item.label }}</span>
              <b>{{ item.count }}</b>
            </button>
          </div>
          <small v-else class="htb-bento-card__sub">记录更多影片自动统计</small>
        </div>
      </section>
    </template>
  </div>
</template>
