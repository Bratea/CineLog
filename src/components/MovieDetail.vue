<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { Capacitor } from '@capacitor/core'
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Heart,
  LoaderCircle,
  Pencil,
  Play,
  RefreshCw,
  Star,
  Tag,
  UserRound,
  X,
} from 'lucide-vue-next'
import cinematicAnimeCollage from '../assets/cinematic-anime-collage.webp'
import NoticeStack from './NoticeStack.vue'
import ImageViewer from './ImageViewer.vue'
import DatePickerDialog from './DatePickerDialog.vue'
import PersonDetailModal from './PersonDetailModal.vue'

const props = defineProps({
  movie: { type: Object, required: true },
  entryMode: { type: String, default: 'home' },
  motionIntensity: { type: String, default: 'high' },
  imageBase: { type: String, default: 'https://image.tmdb.org/t/p' },
  previewMode: { type: Boolean, default: false },
  layoutOrder: { type: Array, default: () => ['tagline', 'score', 'trailer', 'facts', 'synopsis', 'people', 'record', 'info', 'production', 'releases', 'videos', 'posters', 'collection', 'stills'] },
})
const emit = defineEmits(['back', 'navigate', 'update-watched', 'update-record', 'request-person', 'preview-movie', 'request-save', 'refresh-detail'])
const allowPageSwipe = computed(() => !props.previewMode && !Capacitor.isNativePlatform())

const liked = ref(false)
const overviewExpanded = ref(false)
const filmInfoExpanded = ref(false)
const releasesExpanded = ref(false)
const productionExpanded = ref(false)
const videosExpanded = ref(false)
const swipeStart = ref(null)
const swipeAxis = ref(null)
const isSwipeDragging = ref(false)
const swipeTransition = ref(true)
const isSwitching = ref(false)
const switchDirection = ref(0)
const isReturning = ref(false)
const editOpen = ref(false)
const draftRating = ref(0)
const draftDate = ref('')
const draftReview = ref('')
const draftRewatchTag = ref('')
const recordDatePickerOpen = ref(false)
const ratingBurst = ref(false)
const ratingBurstKey = ref(0)
const detailScroll = ref<HTMLElement | null>(null)
const detailRoot = ref<HTMLElement | null>(null)
const detailBackdrop = ref<HTMLElement | null>(null)
const viewerImage = ref(null)
type DetailNotice = { id: number; title: string; message?: string; tone?: string }
const detailNotices = ref<DetailNotice[]>([])
const selectedPerson = ref(null)

let switchTimer: number | undefined
let backTimer: number | undefined
let burstTimer: number | undefined
let burstFrame = 0
let entryFrame = 0
let revealObserver: IntersectionObserver | undefined
let detailNoticeSequence = 0
const detailNoticeTimers = new Map<number, number>()
let scrollFrame = 0
let swipeFrame = 0
let pendingScrollProgress = 0
let pendingSwipeOffset = 0
let suppressClickUntil = 0

const imageUrl = (path: string | null | undefined, size = 'w1280') => {
  if (!path) return ''
  const raw = String(path).trim()
  if (!raw) return ''
  if (raw.startsWith('data:')) return raw
  if (raw.startsWith('//')) return `https:${raw}`
  if (raw.startsWith('http://')) return `https://${raw.slice(7)}`
  if (raw.startsWith('https://')) return raw
  return `${props.imageBase.replace(/\/$/, '')}/${size}${raw}`
}

const sourceMeta = computed(() => {
  const src = String(props.movie.source || '')
  const id = String(props.movie.id || '')
  if (src === 'douban' || id.startsWith('douban-')) return { name: '豆瓣电影', scoreLabel: '豆瓣评分', fileTag: 'DOUBAN FILE' }
  if (src === 'maoyan' || id.startsWith('maoyan-')) return { name: '猫眼电影', scoreLabel: '猫眼评分', fileTag: 'MAOYAN FILE' }
  if (src === 'bangumi' || id.startsWith('bgm-')) return { name: 'Bangumi 番组', scoreLabel: 'Bangumi 评分', fileTag: 'BANGUMI FILE' }
  if (src === 'omdb' || id.startsWith('omdb-')) return { name: 'OMDb · IMDb', scoreLabel: 'IMDb 评分', fileTag: 'IMDB FILE' }
  if (src === 'tmdb' || id.startsWith('tmdb-') || props.movie.tmdbId) return { name: 'TMDB', scoreLabel: 'TMDB 评分', fileTag: 'TMDB FILE' }
  return { name: '本地记录', scoreLabel: '综合评分', fileTag: 'CINELOG FILE' }
})

const posterStyle = computed(() => {
  const path = props.movie.backdropUrl || props.movie.posterUrl || props.movie.backdrop_path || props.movie.poster_path
  if (path) return { backgroundImage: `url(${imageUrl(path, 'w780')})` }
  if (props.movie.poster === 'demon') return { backgroundImage: `url(${cinematicAnimeCollage})` }
  return {}
})

const genres = computed(() => {
  if (props.movie.genres?.length) return props.movie.genres.map((genre) => typeof genre === 'string' ? genre : genre.name).filter(Boolean)
  return String(props.movie.meta || '')
    .split('·')
    .map((item) => item.trim())
    .filter((item) => item && !['TMDB', '电影', '电视剧'].includes(item) && item !== props.movie.year)
})

const tmdbScore = computed(() => props.movie.tmdbRating ?? props.movie.vote_average ?? null)
const personalScore = computed(() => props.movie.personalRating ?? (props.movie.watched ? props.movie.rating : null))
const runtimeLabel = computed(() => {
  const minutes = Number(props.movie.runtime)
  if (!minutes) return '片长待补充'
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return hours ? `${hours}小时${rest ? `${rest}分钟` : ''}` : `${rest}分钟`
})
const releaseLabel = computed(() => props.movie.releaseDate || props.movie.release_date || props.movie.year || '上映日期待定')
const voteLabel = computed(() => {
  const count = Number(props.movie.tmdbVoteCount || props.movie.vote_count || 0)
  if (!count) return '暂无评分人数'
  if (count >= 10000) return `${(count / 10000).toFixed(count >= 100000 ? 0 : 1)} 万人评分`
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k 人评分`
  return `${count} 人评分`
})
const people = computed(() => [props.movie.director, ...(props.movie.cast || [])].filter(Boolean).slice(0, props.previewMode ? 4 : 8))
const canExpandOverview = computed(() => String(props.movie.overview || '').length > 48)
const trailerUrl = computed(() => {
  const directUrl = props.movie.trailerUrl || props.movie.videoUrl || props.movie.trailer?.url
  if (directUrl) return directUrl
  if (props.movie.trailer?.site === 'YouTube' && props.movie.trailer.key) return `https://www.youtube.com/watch?v=${props.movie.trailer.key}`
  if (props.movie.trailer?.site === 'Vimeo' && props.movie.trailer.key) return `https://vimeo.com/${props.movie.trailer.key}`
  return ''
})
const movieStills = computed(() => {
  const supplied = props.movie.stills || props.movie.backdrops || []
  const paths = supplied.map((item) => typeof item === 'string' ? item : item?.file_path || item?.path).filter(Boolean)
  const fallback = [props.movie.backdrop_path, props.movie.backdropUrl, props.movie.poster_path, props.movie.posterUrl].filter(Boolean)
  return [...new Set([...paths, ...fallback])].slice(0, 8)
})
const heroPosterUrl = computed(() => imageUrl(props.movie.posterUrl || props.movie.poster_path, 'w342'))
const visiblePosters = computed(() => (props.movie.posters || []).slice(0, 12))
const visibleReleases = computed(() => releasesExpanded.value ? (props.movie.releases || []) : (props.movie.releases || []).slice(0, 2))
const visibleCrew = computed(() => productionExpanded.value ? (props.movie.crew || []) : (props.movie.crew || []).slice(0, 2))
const visibleCompanies = computed(() => productionExpanded.value ? (props.movie.productionCompanies || []) : (props.movie.productionCompanies || []).slice(0, 2))
const visibleVideos = computed(() => videosExpanded.value ? (props.movie.videos || []) : (props.movie.videos || []).slice(0, 2))
const canExpandProduction = computed(() => (props.movie.crew?.length || 0) > 2 || (props.movie.productionCompanies?.length || 0) > 2)
const visibleKeywords = computed(() => filmInfoExpanded.value ? (props.movie.keywords || []) : (props.movie.keywords || []).slice(0, 4))
const canExpandFilmInfo = computed(() => Boolean(
  props.movie.filmInfo?.languages?.length
  || props.movie.filmInfo?.status
  || (props.movie.keywords?.length || 0) > 4,
))
const releaseTypeLabel = (type: number) => ({ 1: '首映', 2: '院线（有限）', 3: '院线上映', 4: '数字发行', 5: '实体发行', 6: '电视播出' })[type] || '上映'
const layoutOrderMap = computed(() => {
  const map = new Map<string, number>()
  ;(props.layoutOrder as string[]).forEach((id, index) => map.set(id, index + 1))
  return map
})
const moduleOrder = (id: string) => layoutOrderMap.value.get(id) ?? 50
const isModuleVisible = (id: string) => layoutOrderMap.value.has(id)
const compactPreviewModules = new Set(['score', 'facts', 'synopsis', 'people'])
const isModuleShown = (id: string) => isModuleVisible(id) && (!props.previewMode || compactPreviewModules.has(id))

function setScrollProgress(value: number, immediate = false) {
  pendingScrollProgress = value
  const write = () => {
    scrollFrame = 0
    detailBackdrop.value?.style.setProperty('--scroll', String(pendingScrollProgress))
  }
  if (immediate) {
    window.cancelAnimationFrame(scrollFrame)
    scrollFrame = 0
    write()
  } else if (!scrollFrame) scrollFrame = window.requestAnimationFrame(write)
}

function setSwipeOffset(value: number, immediate = false) {
  pendingSwipeOffset = value
  const write = () => {
    swipeFrame = 0
    detailRoot.value?.style.setProperty('--swipe-x', `${pendingSwipeOffset}px`)
  }
  if (immediate) {
    window.cancelAnimationFrame(swipeFrame)
    swipeFrame = 0
    write()
  } else if (!swipeFrame) swipeFrame = window.requestAnimationFrame(write)
}

function handleScroll(event: Event) {
  const scrollTop = (event.currentTarget as HTMLElement).scrollTop
  const rawProgress = Math.min(1, scrollTop / 360)
  const nextProgress = rawProgress * rawProgress * (3 - 2 * rawProgress)
  if (Math.abs(nextProgress - pendingScrollProgress) < 0.004) return
  setScrollProgress(nextProgress)
}

function observeRevealSections({ reset = false } = {}) {
  revealObserver?.disconnect()
  const root = detailScroll.value
  if (!root || typeof IntersectionObserver === 'undefined') return

  if (reset) root.querySelectorAll('.reveal-section').forEach((section) => section.classList.remove('is-visible'))
  const targets = Array.from(root.querySelectorAll('.reveal-section:not(.is-visible)'))
  if (!targets.length) return
  revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return
      entry.target.classList.add('is-visible')
      revealObserver?.unobserve(entry.target)
    })
  }, { root, threshold: 0.04, rootMargin: '0px 0px 14% 0px' })

  // Batch all layout reads before any DOM class writes to prevent layout thrashing.
  const rootRect = root.getBoundingClientRect()
  const rects = targets.map((section) => section.getBoundingClientRect())
  targets.forEach((section, index) => {
    const rect = rects[index]
    if (rect.top < rootRect.bottom + 72 && rect.bottom > rootRect.top - 24) section.classList.add('is-visible')
    else revealObserver?.observe(section)
  })
}

function setWatched(value) {
  emit('update-watched', value)
}

function dismissDetailNotice(id: number) {
  const index = detailNotices.value.findIndex((notice) => notice.id === id)
  if (index >= 0) detailNotices.value.splice(index, 1)
  const timer = detailNoticeTimers.get(id)
  if (timer) window.clearTimeout(timer)
  detailNoticeTimers.delete(id)
}

function clearDetailNotices() {
  detailNoticeTimers.forEach((timer) => window.clearTimeout(timer))
  detailNoticeTimers.clear()
  detailNotices.value = []
}

function pushDetailNotice(notice: Omit<DetailNotice, 'id'>, duration = 1800) {
  const item = { ...notice, id: ++detailNoticeSequence }
  const limit = props.motionIntensity === 'high' ? 5 : 3
  const nextNotices = [item, ...detailNotices.value]
  if (nextNotices.length > limit) {
    for (const evicted of nextNotices.slice(limit)) {
      const evictedTimer = detailNoticeTimers.get(evicted.id)
      if (evictedTimer) window.clearTimeout(evictedTimer)
      detailNoticeTimers.delete(evicted.id)
    }
  }
  detailNotices.value = nextNotices.slice(0, limit)
  const timer = window.setTimeout(() => dismissDetailNotice(item.id), duration)
  detailNoticeTimers.set(item.id, timer)
}

function toggleWatched() {
  const watched = !props.movie.watched
  setWatched(watched)
  pushDetailNotice({
    title: watched ? '已设为已观看' : '已设为未观看',
    message: `《${props.movie.title}》的观看状态已更新`,
    tone: 'success',
  }, 1800)
}

function toggleLiked() {
  liked.value = !liked.value
  props.movie.favourite = liked.value
  pushDetailNotice({ title: liked.value ? '已加入我的喜欢' : '已取消喜欢', message: `《${props.movie.title}》已更新`, tone: 'success' }, 1700)
}

function openImage(src, title, fit = 'contain', images = [], initialIndex = 0) {
  if (!src) return
  clearDetailNotices()
  viewerImage.value = { src, title, alt: title, fit, images, initialIndex }
}

const posterViewerPaths = computed(() => {
  const hero = props.movie.posterUrl || props.movie.poster_path
  const supplied = (props.movie.posters || []).map((poster) => typeof poster === 'string' ? poster : poster?.file_path).filter(Boolean)
  return [...new Set([hero, ...supplied].filter(Boolean))]
})
const posterViewerImages = computed(() => posterViewerPaths.value.map((path, index) => ({ src: imageUrl(path), title: `${props.movie.title} · 海报 ${String(index + 1).padStart(2, '0')}`, alt: `${props.movie.title}海报${index + 1}`, fit: 'contain' })))
const stillViewerImages = computed(() => movieStills.value.map((still, index) => ({ src: imageUrl(still), title: `${props.movie.title} · 剧照 ${String(index + 1).padStart(2, '0')}`, alt: `${props.movie.title}剧照${index + 1}`, fit: 'contain' })))
const posterViewerIndex = (path) => Math.max(0, posterViewerPaths.value.indexOf(path))

function openRecordEditor() {
  draftRating.value = personalScore.value || 0
  draftDate.value = props.movie.watchedDate || ''
  draftReview.value = props.movie.feeling || ''
  draftRewatchTag.value = props.movie.rewatchTag || ''
  recordDatePickerOpen.value = false
  editOpen.value = true
}

function openPerson(person) {
  selectedPerson.value = person
  emit('request-person', person)
}

function previewMovie(movie) {
  selectedPerson.value = null
  emit('preview-movie', movie)
}

function selectRating(score: number) {
  draftRating.value = score * 2
  ratingBurstKey.value += 1
  ratingBurst.value = false
  window.clearTimeout(burstTimer)
  window.cancelAnimationFrame(burstFrame)
  burstFrame = window.requestAnimationFrame(() => {
    burstFrame = 0
    ratingBurst.value = true
    burstTimer = window.setTimeout(() => { ratingBurst.value = false }, 760)
  })
}

function saveRecord() {
  emit('update-record', {
    rating: draftRating.value,
    date: draftDate.value,
    review: draftReview.value,
    rewatchTag: draftRewatchTag.value,
  })
  editOpen.value = false
}

function openTrailer() {
  if (trailerUrl.value) window.open(trailerUrl.value, '_blank', 'noopener,noreferrer')
}

function openExternal(url) {
  if (url) window.open(url, '_blank', 'noopener,noreferrer')
}

function detailPointerDown(event) {
  if (!allowPageSwipe.value) return
  if (isSwitching.value || isReturning.value || event.target.closest('button, [role="button"], input, textarea, select, .detail-topbar, .detail-dock, .people-rail, .stills-rail, .poster-rail, .company-rail, .collection-parts, .record-panel')) return
  swipeStart.value = { x: event.clientX, y: event.clientY }
  swipeAxis.value = null
  swipeTransition.value = false
  event.currentTarget.setPointerCapture?.(event.pointerId)
}

function detailPointerMove(event) {
  if (!allowPageSwipe.value) return
  if (!swipeStart.value) return
  const deltaX = event.clientX - swipeStart.value.x
  const deltaY = event.clientY - swipeStart.value.y
  if (!swipeAxis.value && Math.hypot(deltaX, deltaY) > 8) {
    swipeAxis.value = Math.abs(deltaX) > Math.abs(deltaY) * 1.12 ? 'horizontal' : 'vertical'
    isSwipeDragging.value = swipeAxis.value === 'horizontal'
  }
  if (swipeAxis.value === 'horizontal') {
    event.preventDefault()
    setSwipeOffset(Math.max(-150, Math.min(150, deltaX * .82)))
  }
}

function detailPointerUp(event) {
  if (!allowPageSwipe.value) return
  if (!swipeStart.value) return
  const deltaX = event.clientX - swipeStart.value.x
  if (swipeAxis.value === 'horizontal') suppressClickUntil = Date.now() + 420
  if (swipeAxis.value === 'horizontal' && Math.abs(deltaX) > 46) switchMovie(deltaX < 0 ? 1 : -1)
  else {
    swipeTransition.value = true
    setSwipeOffset(0)
  }
  swipeStart.value = null
  swipeAxis.value = null
  isSwipeDragging.value = false
}

function cancelDetailSwipe() {
  swipeStart.value = null
  swipeAxis.value = null
  isSwipeDragging.value = false
  swipeTransition.value = true
  setSwipeOffset(0)
}

function switchMovie(direction) {
  if (props.previewMode || isSwitching.value) return
  switchDirection.value = direction
  isSwitching.value = true
  swipeTransition.value = true
  const distance = props.motionIntensity === 'high' ? 460 : props.motionIntensity === 'medium' ? 330 : 190
  const duration = props.motionIntensity === 'high' ? 270 : props.motionIntensity === 'medium' ? 220 : 140
  setSwipeOffset(direction > 0 ? -distance : distance)
  switchTimer = window.setTimeout(() => emit('navigate', direction), duration)
}

function requestBack() {
  if (isReturning.value) return
  isReturning.value = true
  const duration = props.motionIntensity === 'high' ? 230 : props.motionIntensity === 'medium' ? 200 : 140
  backTimer = window.setTimeout(() => emit('back'), duration)
}

function suppressSwipeClick(event) {
  if (Date.now() >= suppressClickUntil) return
  event.preventDefault()
  event.stopPropagation()
}

function handleBackNavigation() {
  cancelDetailSwipe()
  if (recordDatePickerOpen.value) {
    recordDatePickerOpen.value = false
    return
  }
  if (viewerImage.value) {
    viewerImage.value = null
    return
  }
  if (selectedPerson.value) {
    selectedPerson.value = null
    return
  }
  if (editOpen.value) {
    editOpen.value = false
    return
  }
  requestBack()
}

defineExpose({ handleBackNavigation, openRecordEditor })

watch(() => props.movie.id, async () => {
  window.clearTimeout(switchTimer)
  overviewExpanded.value = false
  filmInfoExpanded.value = false
  releasesExpanded.value = false
  productionExpanded.value = false
  videosExpanded.value = false
  viewerImage.value = null
  selectedPerson.value = null
  recordDatePickerOpen.value = false
  clearDetailNotices()
  editOpen.value = false
  isReturning.value = false
  liked.value = Boolean(props.movie.favourite)
  setScrollProgress(0, true)
  swipeTransition.value = false
  const entryDistance = props.motionIntensity === 'high' ? 96 : props.motionIntensity === 'medium' ? 56 : 20
  setSwipeOffset(switchDirection.value > 0 ? entryDistance : -entryDistance, true)
  await nextTick()
  observeRevealSections({ reset: true })
  window.cancelAnimationFrame(entryFrame)
  entryFrame = window.requestAnimationFrame(() => {
    entryFrame = 0
    swipeTransition.value = true
    setSwipeOffset(0)
    isSwitching.value = false
  })
}, { immediate: true })

watch([() => props.movie.detailState, () => people.value.length], async () => {
  await nextTick()
  observeRevealSections()
})

onBeforeUnmount(() => {
  window.clearTimeout(switchTimer)
  window.clearTimeout(backTimer)
  window.clearTimeout(burstTimer)
  clearDetailNotices()
  window.cancelAnimationFrame(scrollFrame)
  window.cancelAnimationFrame(swipeFrame)
  window.cancelAnimationFrame(burstFrame)
  window.cancelAnimationFrame(entryFrame)
  revealObserver?.disconnect()
})
</script>

<template>
  <article
    ref="detailRoot"
    class="movie-detail"
    :class="[`movie-detail--${movie.poster}`, `entry-${entryMode}`, `motion-${motionIntensity}`, { 'is-preview': previewMode, 'is-swipe-dragging': isSwipeDragging, 'has-swipe-transition': swipeTransition, 'is-switching': isSwitching, 'is-returning': isReturning }]"
    @pointerdown.stop="detailPointerDown"
    @pointermove.stop="detailPointerMove"
    @pointerup.stop="detailPointerUp"
    @pointercancel.stop="cancelDetailSwipe"
    @click.capture="suppressSwipeClick"
  >
    <div ref="detailBackdrop" class="detail-backdrop" style="--scroll: 0" :style="posterStyle"></div>
    <header class="detail-topbar">
      <button aria-label="返回" @click="requestBack"><ArrowLeft :size="21" /></button>
      <div v-if="!previewMode" class="detail-fixed-title"><strong>{{ movie.title }}</strong><small v-if="allowPageSwipe">网页端可左右滑动切换</small></div>
      <button v-if="!previewMode" :class="{ active: liked }" aria-label="收藏" @click="toggleLiked"><Heart :size="20" :fill="liked ? 'currentColor' : 'none'" /></button>
    </header>
    <NoticeStack :notices="detailNotices" placement="detail" :motion="motionIntensity" :duration="1800" closable @dismiss="dismissDetailNotice" />

    <div ref="detailScroll" class="detail-scroll" @scroll.passive="handleScroll">
      <section :key="`hero-${movie.id}`" class="detail-hero-copy">
        <button v-if="heroPosterUrl" class="detail-cover-card" :aria-label="`放大查看${movie.title}电影封面`" @click="openImage(imageUrl(movie.posterUrl || movie.poster_path), `${movie.title}电影封面`, 'contain', posterViewerImages, posterViewerIndex(movie.posterUrl || movie.poster_path))">
          <img :src="heroPosterUrl" :alt="`${movie.title}电影封面`" decoding="async" />
        </button>
        <p class="detail-original">{{ movie.originalTitle }}</p>
        <div class="detail-title-row">
          <h1>{{ movie.title }}</h1>
          <span class="release-chip"><CalendarDays :size="11" />{{ releaseLabel }}</span>
        </div>
        <div class="detail-meta">
          <span>{{ movie.year }}</span><i></i>
          <span>{{ genres.slice(0, 3).join('、') || '类型待补充' }}</span><i></i>
          <span>{{ previewMode ? '未保存' : movie.watched ? '已观看' : '未观看' }}</span>
        </div>
      </section>

      <div :key="`content-${movie.id}`" class="detail-content">
        <p v-if="!previewMode && movie.tagline && isModuleVisible('tagline')" class="detail-tagline detail-module" :style="{ order: moduleOrder('tagline') }">“{{ movie.tagline }}”</p>

        <div v-if="movie.detailState === 'loading'" class="detail-load-state">
          <LoaderCircle :size="15" /><span>{{ previewMode ? '正在加载轻量预览…' : '正在从国内数据源补全完整影片资料…' }}</span>
        </div>
        <div v-else-if="movie.detailState === 'error'" class="detail-load-state is-error">
          <span>{{ movie.detailError }}</span>
          <button v-if="!previewMode" type="button" class="detail-retry-btn" @click="emit('refresh-detail', movie)"><RefreshCw :size="11" />重试</button>
        </div>

        <section v-if="isModuleShown('score') || isModuleShown('trailer')" class="score-actions detail-module reveal-section" :class="{ 'is-single': !isModuleShown('score') || !isModuleShown('trailer') }" :style="{ order: Math.min(moduleOrder('score'), moduleOrder('trailer')) }" aria-label="评分与预告片">
          <div v-if="isModuleShown('score')" class="tmdb-score-card">
            <span>{{ sourceMeta.scoreLabel }}</span>
            <div><strong>{{ tmdbScore ?? '—' }}</strong><small>/10</small></div>
            <p><Star :size="13" fill="currentColor" />{{ voteLabel }}</p>
          </div>
          <button v-if="isModuleShown('trailer')" class="trailer-card" :disabled="!trailerUrl" @click="openTrailer">
            <i><Play :size="17" fill="currentColor" /></i>
            <span><strong>{{ trailerUrl ? '预告片' : '预告片链接' }}</strong><small>{{ trailerUrl ? '播放网络视频' : '暂未提供 URL' }}</small></span>
          </button>
        </section>

        <section v-if="isModuleShown('facts')" class="quick-facts detail-module reveal-section" :style="{ order: moduleOrder('facts') }" aria-label="影片基础资料">
          <span><Clock3 :size="14" />{{ runtimeLabel }}</span>
          <span><Tag :size="14" />{{ movie.certification || genres[0] || '分级待定' }}</span>
        </section>

        <section v-if="isModuleShown('synopsis')" class="detail-panel synopsis-panel detail-module reveal-section" :style="{ order: moduleOrder('synopsis') }">
          <h2>剧情简介</h2>
          <p :class="{ expanded: overviewExpanded }">{{ movie.overview || '暂无剧情简介，可点击下方「补全资料」自动匹配完整介绍。' }}</p>
          <button v-if="canExpandOverview" class="text-action" @click="overviewExpanded = !overviewExpanded">
            {{ overviewExpanded ? '收起' : '展开' }}<ChevronDown :size="14" :class="{ rotated: overviewExpanded }" />
          </button>
        </section>

        <section v-if="people.length && isModuleShown('people')" class="detail-panel people-panel detail-module reveal-section" :style="{ order: moduleOrder('people') }">
          <div class="section-heading"><h2>主要演职员</h2><small>导演与主演</small></div>
          <div class="people-rail">
            <article v-for="person in people" :key="`${person.id}-${person.role}`" class="person-card">
              <button v-if="person.profile_path" class="person-photo" :aria-label="`查看${person.name}演员资料`" @click="openPerson(person)">
                <img :src="imageUrl(person.profile_path, 'w185')" :alt="person.name" loading="lazy" decoding="async" />
              </button>
              <button v-else class="person-photo" :aria-label="`查看${person.name}演员资料`" @click="openPerson(person)"><UserRound :size="20" /></button>
              <strong>{{ person.name }}</strong>
              <span>{{ person.role }}</span>
            </article>
          </div>
        </section>

        <section v-if="!previewMode && isModuleVisible('record')" class="detail-panel record-panel detail-module reveal-section" role="button" tabindex="0" aria-label="点击编辑我的记录" :style="{ order: moduleOrder('record') }" @click="openRecordEditor" @keydown.enter.prevent="openRecordEditor">
          <div class="section-heading"><h2>我的记录</h2><small>{{ movie.watched ? '观影已完成 · 点按编辑' : '待看清单 · 点按编辑' }}</small></div>
          <div class="record-grid">
            <div><span>我的评分</span><strong>{{ personalScore ?? '—' }}<small v-if="personalScore">/10</small></strong></div>
            <div><span>观看日期</span><strong>{{ movie.watchedDate || (movie.watched ? movie.year : '尚未观看') }}</strong></div>
          </div>
          <blockquote>“{{ movie.feeling || (movie.watched ? '还没有写下短评。' : '加入待看清单，留给下一次观影。') }}”</blockquote>
        </section>

        <section v-if="isModuleShown('info') && (movie.filmInfo || movie.keywords?.length)" class="detail-panel extra-panel detail-module reveal-section" :style="{ order: moduleOrder('info') }">
          <div class="section-heading"><h2>影片资料</h2><small>{{ sourceMeta.fileTag }}</small></div>
          <div class="film-info-grid">
            <div><span>原始语言</span><strong>{{ movie.filmInfo?.originalLanguage?.toUpperCase() || '—' }}</strong></div>
            <div><span>制作国家</span><strong>{{ movie.filmInfo?.countries?.join('、') || '—' }}</strong></div>
            <div v-if="filmInfoExpanded"><span>语言</span><strong>{{ movie.filmInfo?.languages?.join('、') || '—' }}</strong></div>
            <div v-if="filmInfoExpanded"><span>发行状态</span><strong>{{ movie.filmInfo?.status || '—' }}</strong></div>
          </div>
          <div v-if="visibleKeywords.length" class="keyword-cloud"><button v-for="keyword in visibleKeywords" :key="keyword"># {{ keyword }}</button></div>
          <button v-if="canExpandFilmInfo" class="text-action panel-expand" @click="filmInfoExpanded = !filmInfoExpanded">
            {{ filmInfoExpanded ? '收起资料' : '展开资料' }}<ChevronDown :size="14" :class="{ rotated: filmInfoExpanded }" />
          </button>
        </section>

        <section v-if="isModuleShown('production') && (movie.crew?.length || movie.productionCompanies?.length)" class="detail-panel production-panel detail-module reveal-section" :style="{ order: moduleOrder('production') }">
          <div class="section-heading"><h2>幕后制作</h2><small>CREW</small></div>
          <div v-if="visibleCrew.length" class="crew-list">
            <button v-for="person in visibleCrew" :key="`${person.id}-${person.role}`" @click="openPerson(person)"><span>{{ person.role }}</span><strong>{{ person.name }}</strong></button>
          </div>
          <div v-if="visibleCompanies.length" class="company-rail">
            <article v-for="company in visibleCompanies" :key="company.id"><img v-if="company.logo_path" :src="imageUrl(company.logo_path, 'w185')" :alt="company.name" loading="lazy" decoding="async" /><div v-else>{{ company.name.slice(0, 1) }}</div><strong>{{ company.name }}</strong><span>{{ company.country }}</span></article>
          </div>
          <button v-if="canExpandProduction" class="text-action panel-expand" @click="productionExpanded = !productionExpanded">
            {{ productionExpanded ? '收起幕后制作' : '展开全部幕后制作' }}<ChevronDown :size="14" :class="{ rotated: productionExpanded }" />
          </button>
        </section>

        <section v-if="isModuleShown('releases') && movie.releases?.length" class="detail-panel releases-panel detail-module reveal-section" :style="{ order: moduleOrder('releases') }">
          <div class="section-heading"><h2>地区上映</h2><small>{{ movie.releases.length }} 个地区</small></div>
          <div class="release-list"><article v-for="release in visibleReleases" :key="`${release.country}-${release.date}`"><strong>{{ release.country }}</strong><div><span>{{ release.date || '日期待定' }}</span><small>{{ releaseTypeLabel(release.type) }}<template v-if="release.certification"> · {{ release.certification }}</template></small></div></article></div>
          <button v-if="movie.releases.length > 2" class="text-action panel-expand" @click="releasesExpanded = !releasesExpanded">
            {{ releasesExpanded ? '收起地区' : `展开其余 ${movie.releases.length - 2} 个地区` }}<ChevronDown :size="14" :class="{ rotated: releasesExpanded }" />
          </button>
        </section>

        <section v-if="isModuleShown('videos') && movie.videos?.length" class="detail-panel videos-panel detail-module reveal-section" :style="{ order: moduleOrder('videos') }">
          <div class="section-heading"><h2>影片视频</h2><small>链接播放</small></div>
          <div class="video-list"><button v-for="video in visibleVideos" :key="video.id" @click="openExternal(video.url)"><i><Play :size="15" fill="currentColor" /></i><span><strong>{{ video.name }}</strong><small>{{ video.type }}<template v-if="video.official"> · 官方</template></small></span></button></div>
          <button v-if="movie.videos.length > 2" class="text-action panel-expand" @click="videosExpanded = !videosExpanded">
            {{ videosExpanded ? '收起影片视频' : `展开其余 ${movie.videos.length - 2} 个视频` }}<ChevronDown :size="14" :class="{ rotated: videosExpanded }" />
          </button>
        </section>

        <section v-if="isModuleShown('posters') && visiblePosters.length" class="detail-panel posters-panel detail-module reveal-section" :style="{ order: moduleOrder('posters') }">
          <div class="section-heading"><h2>海报画廊</h2><small>点击放大</small></div>
          <div class="poster-rail"><button v-for="(poster, index) in visiblePosters" :key="poster.file_path" :aria-label="`放大查看第 ${Number(index) + 1} 张电影海报`" @click="openImage(imageUrl(poster.file_path), `${movie.title} · 海报 ${String(Number(index) + 1).padStart(2, '0')}`, 'contain', posterViewerImages, posterViewerIndex(poster.file_path))"><img :src="imageUrl(poster.file_path, 'w342')" :alt="`${movie.title}海报${Number(index) + 1}`" loading="lazy" decoding="async" /><span>{{ poster.language?.toUpperCase() || 'ART' }}</span></button></div>
        </section>

        <section v-if="isModuleShown('collection') && movie.collection?.parts?.length" class="detail-panel collection-panel detail-module reveal-section" :style="{ order: moduleOrder('collection') }">
          <div class="collection-heading" :style="movie.collection.backdrop_path ? { backgroundImage: `url(${imageUrl(movie.collection.backdrop_path, 'w500')})` } : {}"><div><small>COLLECTION</small><h2>{{ movie.collection.name }}</h2></div></div>
          <p v-if="movie.collection.overview">{{ movie.collection.overview }}</p>
          <div class="collection-parts"><button v-for="part in movie.collection.parts" :key="part.id" type="button" :aria-label="`预览${part.title}`" @click="previewMovie(part)"><img v-if="part.poster_path" :src="imageUrl(part.poster_path, 'w185')" :alt="part.title" loading="lazy" decoding="async" /><div v-else></div><strong>{{ part.title }}</strong><span>{{ part.year }}</span></button></div>
        </section>

        <section v-if="isModuleShown('stills') && movieStills.length" class="detail-panel stills-panel detail-module reveal-section" :style="{ order: moduleOrder('stills') }">
          <div class="section-heading"><h2>电影剧照</h2><small>左右滑动 · 点击放大</small></div>
          <div class="stills-rail" aria-label="电影剧照画廊">
            <button v-for="(still, index) in movieStills" :key="still" :aria-label="`放大查看第 ${index + 1} 张电影剧照`" @click="openImage(imageUrl(still), `${movie.title} · 剧照 ${String(index + 1).padStart(2, '0')}`, 'contain', stillViewerImages, index)">
              <img :src="imageUrl(still, 'w500')" :alt="`${movie.title}剧照${index + 1}`" loading="lazy" decoding="async" />
              <span>{{ String(index + 1).padStart(2, '0') }}</span>
            </button>
          </div>
        </section>

        <div class="detail-end-bar" style="order: 99">
          <span class="detail-end">{{ previewMode ? '轻量预览 · 保存后查看完整资料' : `影片资料由 ${sourceMeta.name} 提供` }}</span>
          <button
            v-if="!previewMode"
            type="button"
            class="detail-refresh-btn"
            :disabled="movie.detailState === 'loading'"
            @click="emit('refresh-detail', movie)"
          >
            <RefreshCw :size="11" :class="{ 'is-spinning': movie.detailState === 'loading' }" />
            <span>{{ movie.detailState === 'loading' ? '补全中…' : '补全 / 刷新资料' }}</span>
          </button>
        </div>
      </div>
    </div>

    <Transition name="record-editor">
      <div v-if="editOpen" class="record-editor-backdrop" @click.self="editOpen = false">
        <section class="record-editor-sheet" role="dialog" aria-modal="true" aria-label="编辑我的记录">
          <div class="record-editor-chrome">
            <span class="record-editor-dots" aria-hidden="true"><i></i><i></i><i></i></span>
            <span class="record-editor-chrome__title">MY MOVIE LOG · 编辑我的记录</span>
            <button type="button" class="record-editor-close" aria-label="关闭编辑" @click="editOpen = false"><X :size="15" /></button>
          </div>
          <div class="record-editor-body">
          <section class="rating-editor">
            <div class="editor-label"><span>我的评分</span><strong>{{ draftRating || '—' }}<small>/10</small></strong></div>
            <div class="rating-stars" role="group" aria-label="个人评分">
              <button v-for="score in 5" :key="score" type="button" :class="{ selected: draftRating >= score * 2 }" :aria-label="`${score * 2} 分`" @click="selectRating(score)">
                <Star :size="26" :fill="draftRating >= score * 2 ? 'currentColor' : 'none'" />
              </button>
              <div v-if="ratingBurst" :key="ratingBurstKey" class="star-burst" aria-hidden="true">
                <Star v-for="particle in 12" :key="particle" :style="{ '--particle': particle }" :size="10" fill="currentColor" />
              </div>
            </div>
          </section>

          <div class="record-meta-fields">
            <div class="record-field record-date-field">
              <span>观看日期</span>
              <button type="button" @click="recordDatePickerOpen = true"><CalendarDays :size="14" /><strong>{{ draftDate || '选择日期' }}</strong></button>
            </div>
            <div class="record-field record-tag-field">
              <span>标签</span>
              <div role="group" aria-label="重看标签"><button v-for="tag in ['二刷','三刷']" :key="tag" type="button" :class="{ selected: draftRewatchTag === tag }" @click="draftRewatchTag = draftRewatchTag === tag ? '' : tag">{{ tag }}</button></div>
            </div>
          </div>
          <label class="record-field record-review-field">
            <span>个人评论</span>
            <textarea v-model="draftReview" rows="4" placeholder="写下这次观影留下的感受……"></textarea>
          </label>
          <button class="record-save" @click="saveRecord"><Check :size="16" />保存记录</button>
          </div>
        </section>
      </div>
    </Transition>
    <DatePickerDialog v-if="editOpen || recordDatePickerOpen" v-model="draftDate" v-model:open="recordDatePickerOpen" title="选择观看日期" />

    <footer class="detail-dock">
      <button v-if="!previewMode" class="edit-dock" aria-label="编辑我的记录" @click="openRecordEditor"><Pencil :size="20" /></button>
      <div v-if="!previewMode" class="detail-pager" role="group" aria-label="切换影片">
        <button type="button" class="detail-neighbour detail-neighbour--previous" aria-label="上一部" @click="switchMovie(-1)"><ChevronLeft :size="15" /><span>上一部</span></button>
        <button type="button" class="detail-neighbour detail-neighbour--next" aria-label="下一部" @click="switchMovie(1)"><span>下一部</span><ChevronRight :size="15" /></button>
      </div>
      <button class="watch-toggle" :class="{ watched: movie.watched && !previewMode, preview: previewMode }" :aria-label="previewMode ? '当前未保存，点击添加' : `当前${movie.watched ? '已观看' : '未观看'}，点击切换`" @click="previewMode ? emit('request-save') : toggleWatched()">
        <Check v-if="movie.watched && !previewMode" :size="14" /><span>{{ previewMode ? '未保存' : movie.watched ? '已观看' : '未观看' }}</span>
      </button>
    </footer>
    <ImageViewer v-if="viewerImage" v-bind="viewerImage" @close="viewerImage = null" />
    <PersonDetailModal v-if="selectedPerson" :person="selectedPerson" :image-src="imageUrl(selectedPerson.profile_path, 'w342')" @close="selectedPerson = null" @preview="previewMovie" />
  </article>
</template>

<style scoped lang="scss">
.movie-detail { --accent:#ffd44d; --screen:#121122; --swipe-x:0px; position:absolute; z-index:12; inset:0; overflow:hidden; color:#faf2df; background:var(--screen); touch-action:pan-y; transform-origin:50% 72%; contain:layout style paint; }
.movie-detail.motion-high { animation:detail-gravity-home .26s cubic-bezier(.22,1,.36,1) both; }
.movie-detail.motion-high.entry-list { transform-origin:14% 72%; animation-name:detail-gravity-list; animation-duration:.24s; }
.movie-detail.motion-high.entry-library { transform-origin:100% 50%; animation:detail-library-cover-high .26s cubic-bezier(.22,1,.36,1) both; }
.movie-detail.motion-high.entry-preview { animation:detail-side-in .22s cubic-bezier(.22,1,.36,1) both; }
.movie-detail.motion-medium { animation:detail-side-in .22s cubic-bezier(.22,1,.36,1) both; }
.movie-detail.motion-medium.entry-preview { animation-duration:.2s; }
.movie-detail.motion-medium.entry-list { animation-name:detail-side-in-list; }
.movie-detail.motion-medium.entry-library { animation:detail-library-cover-medium .22s cubic-bezier(.22,1,.36,1) both; }
.movie-detail.motion-low { animation:detail-low-in .15s ease-out both; }
.movie-detail.motion-low.entry-library { animation:detail-library-cover-low .15s ease-out both; }
.movie-detail.is-returning { pointer-events:none; }
.movie-detail.motion-high.is-returning { animation:detail-gravity-return-home .22s ease-in both !important; }
.movie-detail.motion-high.entry-list.is-returning { animation-name:detail-gravity-return-list !important; }
.movie-detail.motion-high.entry-library.is-returning { animation:detail-library-return-high .22s ease-in both !important; }
.movie-detail.motion-medium.is-returning { animation:detail-side-return .2s ease-in both !important; }
.movie-detail.motion-medium.entry-list.is-returning { animation-name:detail-side-return-list !important; }
.movie-detail.motion-medium.entry-library.is-returning { animation:detail-library-return-medium .2s ease-in both !important; }
.movie-detail.motion-low.is-returning { animation:detail-low-return .18s ease-in both !important; }
.movie-detail.motion-low.entry-library.is-returning { animation:detail-library-return-low .16s ease-in both !important; }

.movie-detail.motion-high .detail-topbar { animation:detail-topbar-high-in .38s cubic-bezier(.16,1.16,.3,1) .04s both; }
.movie-detail.motion-high .detail-dock { animation:detail-dock-high-in .42s cubic-bezier(.16,1.18,.3,1) .08s both; }
.movie-detail.motion-medium .detail-backdrop { animation:backdrop-medium-open .4s cubic-bezier(.16,1,.3,1) both; }
.movie-detail.motion-medium .detail-hero-copy { animation:detail-copy-medium-in .36s cubic-bezier(.16,1,.3,1) .03s both; }
.movie-detail.motion-medium .detail-cover-card { animation:title-rise-medium .34s cubic-bezier(.16,1,.3,1) .03s both; }
.movie-detail.motion-medium :is(.detail-original,.detail-hero-copy h1) { animation:title-rise-medium .32s cubic-bezier(.16,1,.3,1) .06s both; }
.movie-detail.motion-medium .release-chip { animation:title-rise-medium .32s cubic-bezier(.16,1,.3,1) .09s both; }
.movie-detail.motion-medium .detail-meta { animation:title-rise-medium .32s cubic-bezier(.16,1,.3,1) .12s both; }
.movie-detail.motion-medium .detail-topbar { animation:detail-topbar-medium-in .34s cubic-bezier(.16,1,.3,1) .03s both; }
.movie-detail.motion-medium .detail-dock { animation:detail-dock-medium-in .36s cubic-bezier(.16,1,.3,1) .08s both; }
.movie-detail.motion-medium .reveal-section { transform:translate3d(0,18px,0) scale(.99); transition:opacity .32s ease var(--reveal-delay),transform .42s cubic-bezier(.16,1,.3,1) var(--reveal-delay); }
.movie-detail.motion-medium .reveal-section.is-visible { transform:none; }
.movie-detail.motion-low :is(.detail-backdrop,.detail-hero-copy,.detail-cover-card,.detail-hero-copy h1,.release-chip,.detail-original,.detail-meta,.detail-topbar,.detail-dock) { animation:none; }
.movie-detail.motion-low .reveal-section { opacity:1; transform:none; transition:none; }
.movie-detail--pop { --accent:#efaa74; }
.movie-detail--crayon { --accent:#ffd06c; }
.movie-detail--coco { --accent:#df9e72; }

.detail-backdrop { --scroll:0; position:absolute; inset:0 auto auto 0; width:100%; height:100%; contain:strict; background-size:cover; background-position:center 20%; opacity:1; transform:scale(calc(1.045 + var(--scroll) * .055)) translate3d(0,calc(var(--scroll) * -10px),0); transform-origin:50% 0; will-change:transform; backface-visibility:hidden; animation:backdrop-open .42s cubic-bezier(.16,1,.3,1) both; }
.detail-backdrop::before { content:''; position:absolute; z-index:1; inset:54% 0 0; background:var(--screen); transform:scaleY(calc(1 - var(--scroll))); transform-origin:50% 100%; pointer-events:none; }
.detail-backdrop::after { content:''; position:absolute; z-index:2; inset:0; background:linear-gradient(180deg,rgba(14,13,28,.42) 0%,transparent 18%,rgba(14,13,28,.34) 48%,rgba(14,13,28,.86) 78%,var(--screen) 100%); opacity:calc(1 - var(--scroll) * .35); pointer-events:none; }

.detail-backdrop,.detail-topbar,.detail-scroll { translate:var(--swipe-x) 0; }
.movie-detail.is-swipe-dragging :is(.detail-backdrop,.detail-topbar,.detail-scroll) { transition:none; will-change:translate; }
.movie-detail.has-swipe-transition :is(.detail-topbar,.detail-scroll) { transition:translate .34s cubic-bezier(.18,.86,.2,1),opacity .22s ease; }
.movie-detail.has-swipe-transition .detail-backdrop { transition:translate .34s cubic-bezier(.18,.86,.2,1),opacity .22s ease; }
.movie-detail.motion-medium.has-swipe-transition :is(.detail-topbar,.detail-scroll,.detail-backdrop) { transition:translate .26s cubic-bezier(.2,.8,.2,1),opacity .18s ease; }
.movie-detail.motion-low.has-swipe-transition :is(.detail-topbar,.detail-scroll,.detail-backdrop) { transition:translate .16s ease-out,opacity .12s ease; }
.movie-detail.is-switching :is(.detail-backdrop,.detail-topbar,.detail-scroll) { opacity:.82; }
.movie-detail.motion-high.is-switching :is(.detail-backdrop,.detail-topbar,.detail-scroll) { opacity:.78; }
.movie-detail.motion-medium.is-switching :is(.detail-backdrop,.detail-topbar,.detail-scroll) { opacity:.86; }
.movie-detail.motion-low.is-switching :is(.detail-backdrop,.detail-topbar,.detail-scroll) { opacity:.94; }

.detail-topbar { position:absolute; z-index:8; top:max(22px,calc(var(--px-safe-top, env(safe-area-inset-top, 0px)) + 12px)); right:16px; left:16px; display:flex; align-items:center; justify-content:space-between; isolation:isolate; }
.detail-topbar::before { content:''; position:absolute; z-index:-1; inset:-60px -16px -18px; background:linear-gradient(180deg,rgba(14,13,28,.72) 0%,rgba(14,13,28,.26) 62%,transparent 100%); pointer-events:none; transition:background .2s ease; }
.detail-topbar:has(.detail-fixed-title)::before { inset:-60px -16px -26px; background:linear-gradient(180deg,#100f1d 0%,rgba(16,15,29,.98) 60%,rgba(16,15,29,.78) 82%,transparent 100%); }
.detail-topbar button { display:grid; place-items:center; width:42px; height:42px; padding:0; color:#1b152d; border:2px solid #f0e3c3; border-radius:10px; background:#ffd44d; box-shadow:inset 0 2px 0 rgba(255,255,255,.5),3px 3px 0 #07060f; }
.detail-topbar button.active { color:#260d12; border-color:#f0e3c3; background:#ff7a6e; }
.detail-topbar button:active { transform:translate3d(2px,2px,0) !important; box-shadow:1px 1px 0 #07060f; }
.detail-fixed-title { display:grid; min-width:0; max-width:210px; padding:6px 10px; border:2px solid rgba(240,227,195,.9); border-radius:10px; background:rgba(24,22,42,.74); box-shadow:inset 0 1px 0 rgba(255,249,236,.16),3px 3px 0 rgba(7,6,15,.78); text-align:center; }
.detail-fixed-title strong { overflow:hidden; color:#faf2df; font-size:10px; font-weight:900; text-overflow:ellipsis; white-space:nowrap; }
.detail-fixed-title small { margin-top:2px; color:#c2b9d6; font-size:6px; }

.detail-scroll { position:absolute; inset:0; padding:0 16px max(108px,calc(var(--px-safe-bottom, env(safe-area-inset-bottom, 0px)) + 98px)); overflow-y:auto; scrollbar-width:none; overscroll-behavior:contain; contain:layout style; }
.detail-scroll::-webkit-scrollbar { display:none; }
.detail-hero-copy { display:flex; min-height:min(460px, 60vh); flex-direction:column; justify-content:end; padding:92px 3px 24px; animation:detail-copy-in .58s cubic-bezier(.16,1,.3,1) .14s both; }
.detail-cover-card { width:106px; aspect-ratio:2/3; margin:0 0 14px; padding:0; overflow:hidden; cursor:zoom-in; border:2.5px solid #f0e3c3; border-radius:10px; background:#1c1b33; box-shadow:4px 4px 0 #07060f; animation:title-rise .42s cubic-bezier(.22,1.22,.36,1) .04s both; }
.detail-cover-card img { display:block; width:100%; height:100%; object-fit:contain; }
.detail-original { margin:0 0 7px; color:#d2c8e6; font:700 11px ui-monospace,'Cascadia Mono',monospace; letter-spacing:.04em; animation:title-rise .42s cubic-bezier(.22,1.22,.36,1) .03s both; }
.detail-title-row { display:flex; align-items:end; justify-content:space-between; gap:12px; }
.detail-title-row h1 { min-width:0; max-width:350px; margin:0; color:#fff9ec; font-size:28px; font-weight:900; line-height:1.16; letter-spacing:-.035em; text-shadow:3px 3px 0 #07060f; animation:title-rise .46s cubic-bezier(.22,1.22,.36,1) .08s both; }
.release-chip { display:flex; align-items:center; flex:0 0 auto; gap:4px; max-width:118px; padding:5px 9px; color:#1b152d; border:2px solid #f0e3c3; border-radius:8px; background:#72f2b5; box-shadow:2px 2px 0 #07060f; font-size:8px; font-weight:900; white-space:nowrap; animation:title-rise .46s cubic-bezier(.22,1.22,.36,1) .14s both; }
.detail-meta { display:flex; align-items:center; flex-wrap:wrap; gap:7px; margin-top:12px; color:rgba(255,249,236,.92); font-size:9.5px; font-weight:700; text-shadow:0 1px 4px rgba(7,6,15,.95); animation:title-rise .54s cubic-bezier(.16,1,.3,1) .18s both; }
.detail-meta i { width:3px; height:3px; border-radius:50%; background:rgba(255,249,236,.65); }

.detail-content { display:grid; gap:16px; padding-bottom:18px; }
.detail-end-bar { display:flex; align-items:center; justify-content:center; flex-wrap:wrap; gap:8px; }
.detail-end { justify-self:center; padding:5px 13px; border:1.5px solid rgba(240,227,195,.36); border-radius:999px; background:rgba(18,16,34,.82); color:rgba(250,242,223,.9); font-size:9px; font-weight:800; letter-spacing:.04em; }
.detail-refresh-btn,.detail-retry-btn { display:inline-flex; align-items:center; gap:4px; padding:5px 11px; border:1.5px solid rgba(255,212,77,.78); border-radius:999px; background:rgba(34,30,58,.9); color:#ffd859; font-size:9px; font-weight:900; cursor:pointer; }
.detail-refresh-btn:disabled { opacity:.6; }
.detail-refresh-btn svg.is-spinning { animation:loading-spin .9s linear infinite; }
.detail-retry-btn { margin-left:auto; flex:none; }
.detail-tagline { margin:0 4px 2px; color:var(--accent); font:700 13px/1.6 Georgia,'Songti SC',serif; text-shadow:0 1px 5px rgba(7,6,15,.96); }
.detail-load-state { display:flex; align-items:center; gap:7px; padding:10px 12px; color:rgba(247,241,232,.66); border:1px solid rgba(255,255,255,.08); border-radius:13px; background:rgba(255,255,255,.04); font-size:9px; }
.detail-load-state svg { color:var(--accent); animation:loading-spin .9s linear infinite; }
.detail-load-state.is-error { color:#e7a69a; border-color:rgba(231,166,154,.16); }

.reveal-section { --reveal-delay:0ms; opacity:0; transform:translate3d(0,26px,0) scale(.97); transition:opacity .28s ease var(--reveal-delay),transform .38s cubic-bezier(.16,1.14,.3,1) var(--reveal-delay); }
.reveal-section.is-visible { opacity:1; transform:translate3d(0,0,0) scale(1); }
.score-actions { --reveal-delay:15ms; display:grid; grid-template-columns:1.15fr .85fr; gap:10px; }
.score-actions.is-single { grid-template-columns:1fr; }
.quick-facts { --reveal-delay:40ms; }
.synopsis-panel { --reveal-delay:65ms; }
.people-panel { --reveal-delay:85ms; }
.record-panel { --reveal-delay:105ms; }
.extra-panel,.production-panel,.releases-panel,.videos-panel,.posters-panel,.collection-panel { --reveal-delay:120ms; }

.tmdb-score-card,.trailer-card { min-width:0; min-height:108px; padding:15px; border:2px solid rgba(240,227,195,.88); border-radius:14px; background:rgba(24,22,42,.64); box-shadow:inset 0 1px 0 rgba(255,249,236,.14),4px 4px 0 rgba(7,6,15,.76); }
.tmdb-score-card { position:relative; overflow:hidden; border-color:rgba(255,212,77,.92); background:rgba(30,27,52,.68); box-shadow:inset 0 1px 0 rgba(255,249,236,.16),4px 4px 0 rgba(7,6,15,.76); }
.tmdb-score-card::before { content:''; position:absolute; top:0; right:0; left:0; height:4px; background:#ffd44d; }
.tmdb-score-card>span { color:#d2c8e6; font-size:9px; font-weight:800; letter-spacing:.02em; }
.tmdb-score-card>div { display:flex; align-items:baseline; margin-top:5px; }
.tmdb-score-card strong { color:#ffd44d; font:900 31px ui-monospace,'Cascadia Mono',monospace; text-shadow:2px 2px 0 #07060f; }
.tmdb-score-card small { margin-left:3px; color:#c2b9d6; font-size:9px; }
.tmdb-score-card p { display:flex; align-items:center; gap:5px; margin:7px 0 0; color:#faf2df; font-size:8px; }
.tmdb-score-card p svg { color:#ffd44d; }
.trailer-card { display:flex; align-items:center; gap:8px; padding:13px; color:#faf2df; text-align:left; }
.trailer-card:disabled { color:#9c94b5; opacity:.82; }
.trailer-card i { display:grid; place-items:center; flex:0 0 38px; width:38px; height:38px; color:#1b152d; border:2px solid #f0e3c3; border-radius:9px; background:#ffd44d; box-shadow:2px 2px 0 #07060f; }
.trailer-card span,.trailer-card strong,.trailer-card small { display:block; }
.trailer-card strong { font-size:11px; font-weight:900; }
.trailer-card small { margin-top:5px; color:#c2b9d6; font-size:8px; line-height:1.35; }

.quick-facts { position:relative; display:flex; align-items:center; gap:0; overflow-x:auto; padding:12px 5px; color:#faf2df; border:2px solid rgba(114,242,181,.88); border-radius:12px; background:rgba(22,32,46,.64); box-shadow:inset 0 1px 0 rgba(255,249,236,.14),4px 4px 0 rgba(7,6,15,.76); scrollbar-width:none; }
.quick-facts::before { display:none; }
.quick-facts span { display:flex; align-items:center; flex:1 0 auto; justify-content:center; gap:5px; padding:0 11px; font-size:8px; font-weight:800; white-space:nowrap; }
.quick-facts span+span { border-left:2px dashed rgba(240,227,195,.28); }
.quick-facts svg { color:#72f2b5; }

.detail-panel { position:relative; overflow:hidden; padding:18px; border:2px solid rgba(240,227,195,.88); border-radius:14px; background:rgba(24,22,42,.64); box-shadow:inset 0 1px 0 rgba(255,249,236,.14),4px 4px 0 rgba(7,6,15,.76); content-visibility:auto; contain-intrinsic-size:auto 180px; contain:layout style paint; }
.detail-panel h2 { margin:0; color:#fff9ec; font-size:16px; font-weight:900; }
.section-heading { display:flex; align-items:center; justify-content:space-between; }
.section-heading small { color:rgba(247,241,232,.56); font-size:8px; }
.synopsis-panel p { display:-webkit-box; overflow:hidden; margin:13px 0 0; color:rgba(255,249,236,.88); font-size:10px; line-height:1.85; -webkit-box-orient:vertical; -webkit-line-clamp:4; }
.synopsis-panel p.expanded { display:block; }
.text-action { display:flex; align-items:center; gap:2px; margin:10px 0 0 auto; padding:0; color:var(--accent); border:0; background:transparent; font-size:9px; font-weight:750; }
.text-action svg { transition:transform .25s; }
.text-action svg.rotated { transform:rotate(180deg); }
.panel-expand { margin-top:13px; }

.people-panel { padding-right:0; }
.people-panel .section-heading { padding-right:18px; }
.people-rail { display:flex; gap:9px; overflow-x:auto; margin-top:13px; padding:0 18px 8px 0; scrollbar-width:none; scroll-snap-type:x mandatory; overscroll-behavior-inline:contain; touch-action:pan-x; pointer-events:auto; cursor:grab; }
.people-rail:active { cursor:grabbing; }
.people-rail::-webkit-scrollbar { display:none; }
.person-card { flex:0 0 72px; min-width:0; scroll-snap-align:start; }
.person-photo { display:grid; place-items:center; width:72px; height:84px; padding:0; overflow:hidden; color:rgba(247,241,232,.28); border:0; border-radius:14px; background:rgba(255,255,255,.06); cursor:zoom-in; transition:transform .2s ease; }
.person-photo img { display:block; width:100%; height:100%; object-fit:cover; }
.person-photo:hover { transform:translateY(-2px); }
.person-card strong,.person-card span { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.person-card strong { margin-top:7px; color:rgba(247,241,232,.84); font-size:9px; }
.person-card span { margin-top:3px; color:var(--accent); font-size:7px; }

.record-grid { display:grid; grid-template-columns:repeat(2,1fr); margin-top:15px; }
.record-grid>div { padding:0 12px; }
.record-grid>div:first-child { padding-left:0; }
.record-grid>div+div { border-left:1px solid rgba(255,255,255,.12); }
.record-grid span,.record-grid strong { display:block; }
.record-grid span { color:rgba(247,241,232,.45); font-size:8px; }
.record-grid strong { margin-top:6px; color:var(--accent); font:500 18px Georgia,'Songti SC',serif; }
.record-grid strong small { font-size:8px; }
.record-grid>div+div strong { color:rgba(247,241,232,.82); font-size:12px; }
.record-panel blockquote { margin:15px 0 0; padding-top:13px; color:rgba(255,249,236,.82); border-top:1px solid rgba(240,227,195,.18); font:11px/1.65 Georgia,'Songti SC',serif; }

.stills-rail { display:flex; gap:10px; overflow-x:auto; margin-top:14px; padding-bottom:5px; scrollbar-width:none; scroll-snap-type:x mandatory; overscroll-behavior-inline:contain; touch-action:pan-x; }
.stills-rail::-webkit-scrollbar { display:none; }
.stills-rail button { position:relative; flex:0 0 78%; height:150px; padding:0; overflow:hidden; cursor:zoom-in; border:1px solid rgba(255,255,255,.12); border-radius:16px; background:rgba(255,255,255,.04); box-shadow:0 8px 20px rgba(0,0,0,.22); scroll-snap-align:start; }
.stills-rail img { display:block; width:100%; height:100%; object-fit:cover; }
.stills-rail button::after { content:''; position:absolute; inset:45% 0 0; background:linear-gradient(transparent,rgba(4,10,10,.58)); }
.stills-rail span { position:absolute; z-index:1; right:10px; bottom:8px; color:rgba(255,255,255,.78); font:8px Georgia,serif; letter-spacing:.12em; }

.film-info-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:1px; margin-top:14px; overflow:hidden; border:1px solid rgba(255,255,255,.08); border-radius:15px; background:rgba(255,255,255,.08); }
.film-info-grid>div { min-width:0; padding:12px; background:rgba(16,15,30,.54); }
.film-info-grid span,.film-info-grid strong { display:block; }
.film-info-grid span { color:rgba(255,255,255,.38); font-size:7px; }
.film-info-grid strong { overflow:hidden; margin-top:6px; color:rgba(255,255,255,.8); font-size:9px; text-overflow:ellipsis; white-space:nowrap; }
.keyword-cloud { display:flex; flex-wrap:wrap; gap:6px; margin-top:13px; }
.keyword-cloud button { padding:6px 8px; color:var(--accent); border:1px solid color-mix(in srgb,var(--accent) 22%,transparent); border-radius:999px; background:color-mix(in srgb,var(--accent) 7%,transparent); font-size:7px; }
.crew-list { display:grid; grid-template-columns:repeat(2,1fr); gap:7px; margin-top:14px; }
.crew-list button { min-width:0; padding:10px; text-align:left; border:1px solid rgba(255,255,255,.08); border-radius:13px; background:rgba(255,255,255,.035); }
.crew-list span,.crew-list strong { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.crew-list span { color:var(--accent); font-size:7px; }
.crew-list strong { margin-top:5px; color:rgba(255,255,255,.8); font-size:9px; }
.company-rail,.poster-rail,.collection-parts { display:flex; gap:9px; overflow-x:auto; margin-top:14px; padding-bottom:5px; scrollbar-width:none; overscroll-behavior-inline:contain; touch-action:pan-x; }
.company-rail::-webkit-scrollbar,.poster-rail::-webkit-scrollbar,.collection-parts::-webkit-scrollbar { display:none; }
.company-rail article { flex:0 0 82px; min-width:0; }
.company-rail img,.company-rail article>div { display:grid; place-items:center; width:82px; height:48px; object-fit:contain; padding:7px; box-sizing:border-box; color:#1b152d; border:1.5px solid rgba(240,227,195,.75); border-radius:11px; background:rgba(255,252,240,.92); font-size:15px; font-weight:900; }
.company-rail strong,.company-rail span { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.company-rail strong { margin-top:6px; color:rgba(255,255,255,.78); font-size:7px; }
.company-rail span { margin-top:2px; color:rgba(255,255,255,.34); font-size:6px; }
.release-list { display:grid; gap:7px; margin-top:14px; }
.release-list article { display:flex; align-items:center; gap:10px; padding:9px 10px; border:1px solid rgba(255,255,255,.075); border-radius:13px; background:rgba(255,255,255,.025); }
.release-list article>strong { display:grid; place-items:center; width:34px; height:26px; color:var(--accent); border-radius:8px; background:color-mix(in srgb,var(--accent) 10%,transparent); font-size:8px; }
.release-list article>div { min-width:0; }
.release-list span,.release-list small { display:block; }
.release-list span { color:rgba(255,255,255,.78); font-size:9px; }
.release-list small { margin-top:3px; color:rgba(255,255,255,.38); font-size:7px; }
.video-list { display:grid; gap:8px; margin-top:14px; }
.video-list button { display:flex; align-items:center; gap:10px; width:100%; padding:10px; color:#fff; text-align:left; border:1px solid rgba(255,255,255,.08); border-radius:14px; background:rgba(255,255,255,.03); }
.video-list i { display:grid; place-items:center; flex:0 0 34px; height:34px; color:var(--accent); border:1px solid var(--accent); border-radius:50%; }
.video-list span { min-width:0; }
.video-list strong,.video-list small { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.video-list strong { font-size:9px; }
.video-list small { margin-top:4px; color:rgba(255,255,255,.42); font-size:7px; }
.poster-rail button { position:relative; flex:0 0 92px; padding:0; overflow:hidden; border:0; border-radius:14px; background:rgba(255,255,255,.04); }
.poster-rail img { display:block; width:92px; height:138px; object-fit:cover; }
.poster-rail span { position:absolute; right:6px; bottom:6px; padding:3px 5px; color:#fff; border-radius:999px; background:rgba(3,8,9,.68); font-size:6px; }
.collection-heading { position:relative; height:116px; margin:-18px -18px 0; padding:18px; box-sizing:border-box; background:rgba(255,255,255,.04) center/cover no-repeat; }
.collection-heading::after { content:''; position:absolute; inset:0; background:linear-gradient(90deg,rgba(5,12,12,.86),rgba(5,12,12,.22)); }
.collection-heading>div { position:relative; z-index:1; max-width:70%; }
.collection-heading small { color:var(--accent); font-size:7px; font-weight:850; letter-spacing:.14em; }
.collection-heading h2 { margin-top:6px; }
.collection-panel>p { margin:13px 0 0; color:rgba(255,255,255,.57); font-size:8px; line-height:1.7; }
.collection-parts button { flex:0 0 72px; min-width:0; padding:0; text-align:left; border:0; background:transparent; }
.collection-parts button:active { transform:scale(.94); }
.collection-parts img,.collection-parts button>div { display:block; width:72px; height:104px; object-fit:cover; border-radius:11px; background:rgba(255,255,255,.05); }
.collection-parts strong,.collection-parts span { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.collection-parts strong { margin-top:6px; color:rgba(255,255,255,.78); font-size:7px; }
.collection-parts span { margin-top:2px; color:var(--accent); font-size:6px; }

.detail-dock { position:absolute; z-index:8; right:0; bottom:max(18px,calc(var(--px-safe-bottom, env(safe-area-inset-bottom, 0px)) + 12px)); left:0; display:flex; align-items:center; justify-content:space-between; gap:8px; height:52px; padding:0 16px; pointer-events:none; isolation:isolate; }
.detail-dock::before { content:''; position:absolute; z-index:-1; inset:-28px 0 -32px; background:linear-gradient(0deg,#100f1d 0%,rgba(16,15,29,.92) 48%,rgba(16,15,29,.52) 76%,transparent 100%); pointer-events:none; }
.detail-dock button { pointer-events:auto; }
.edit-dock { flex:0 0 auto; display:grid; place-items:center; width:48px; height:48px; padding:0; overflow:hidden; color:#1b152d; border:2px solid #f0e3c3; border-radius:12px; background:#ffd44d; box-shadow:inset 0 2px 0 rgba(255,255,255,.55),3px 3px 0 #07060f; transition:transform 110ms cubic-bezier(.22,1,.36,1); }
.edit-dock::before { display:none; }
.edit-dock:hover { transform:translate3d(-1px,-1px,0); }
.edit-dock:active { transform:translate3d(2px,2px,0) !important; }
.detail-pager { display:inline-flex; align-items:center; gap:6px; pointer-events:auto; }
.detail-neighbour { display:inline-flex; align-items:center; justify-content:center; gap:2px; height:40px; padding:0 9px; color:#faf2df; border:2px solid rgba(240,227,195,.85); border-radius:10px; background:rgba(28,26,48,.92); box-shadow:inset 0 1.5px 0 rgba(255,249,236,.12),3px 3px 0 #07060f; font-size:8.5px; font-weight:900; white-space:nowrap; pointer-events:auto; }
.detail-neighbour:active { transform:translate3d(2px,2px,0) !important; }
.watch-toggle { flex:0 0 auto; display:inline-flex; align-items:center; justify-content:center; gap:5px; min-width:108px; height:48px; padding:0 14px; color:#faf2df; border:2px solid #f0e3c3; border-radius:12px; background:#2b2949; box-shadow:inset 0 2px 0 rgba(255,255,255,.5),3px 3px 0 #07060f; font-size:10px; font-weight:900; white-space:nowrap; transition:transform 110ms cubic-bezier(.22,1,.36,1),background-color .16s ease; }
.watch-toggle:not(.watched) { color:#1b152d; border-color:#f0e3c3; background:#ffd44d; }
.watch-toggle:not(.watched)::before { content:''; width:6px; height:6px; border:2px solid #1b152d; border-radius:2px; }
.watch-toggle.watched { color:#12291e; border-color:#f0e3c3; background:#72f2b5; }
.watch-toggle:active { transform:translate3d(2px,2px,0) !important; }
.movie-detail.is-preview .detail-topbar { justify-content:flex-start; }
.movie-detail.is-preview .detail-dock { justify-content:flex-end; }
.movie-detail.is-preview .watch-toggle.preview { color:#171a19; border-color:var(--accent); background:var(--accent); }
.movie-detail.is-preview .watch-toggle.preview::before { border-color:#171a19; box-shadow:none; }

.record-panel { cursor:pointer; }
.record-editor-backdrop { position:absolute; z-index:30; inset:0; display:grid; place-items:center; padding:20px 18px; background:rgba(10,9,20,.74); }
.record-editor-sheet { display:flex; flex-direction:column; width:100%; max-height:84%; overflow:hidden; border:2.5px solid #f0e3c3; border-radius:16px; background-color:#18172c; background-image:radial-gradient(rgba(250,240,214,.055) 1.2px,transparent 1.2px); background-size:12px 12px; box-shadow:6px 6px 0 #07060f; }
.record-editor-chrome { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 10px 8px 12px; border-bottom:2px solid #f0e3c3; background:#ffd44d; color:#1b152d; box-shadow:inset 0 2px 0 rgba(255,255,255,.45); }
.record-editor-dots { display:inline-flex; align-items:center; gap:5px; }
.record-editor-dots i { display:block; width:9px; height:9px; border:1.5px solid #1b152d; border-radius:2px; }
.record-editor-dots i:nth-child(1) { background:#ff7a6e; }
.record-editor-dots i:nth-child(2) { background:#fffdf6; }
.record-editor-dots i:nth-child(3) { background:#72f2b5; }
.record-editor-chrome__title { flex:1; text-align:center; font-family:ui-monospace,'Cascadia Mono','PingFang SC',monospace; font-size:9px; font-weight:900; letter-spacing:.08em; color:#1b152d; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.record-editor-close { display:grid; place-items:center; width:26px; height:26px; padding:0; color:#210d12; border:2px solid #1b152d; border-radius:6px; background:#ff7a6e; box-shadow:2px 2px 0 #1b152d; }
.record-editor-close:active { transform:translate3d(1px,1px,0); box-shadow:0 0 0 #1b152d; }
.record-editor-body { padding:14px 15px 16px; overflow-y:auto; overscroll-behavior:contain; scrollbar-width:none; }
.record-editor-body::-webkit-scrollbar { display:none; }
.rating-editor { margin-top:0; padding:14px; border:2px solid rgba(240,227,195,.75); border-left:5px solid #ffd44d; border-radius:12px; background:rgba(37,35,64,.9); box-shadow:3px 3px 0 #07060f; }
.editor-label { display:flex; align-items:center; justify-content:space-between; }
.editor-label span,.record-field>span { color:rgba(247,241,232,.55); font-size:9px; font-weight:700; }
.editor-label strong { color:var(--accent); font:500 20px Georgia,serif; }
.editor-label strong small { font-size:8px; }
.rating-stars { position:relative; display:flex; justify-content:space-between; margin-top:12px; }
.rating-stars>button { display:grid; place-items:center; width:42px; height:42px; padding:0; color:rgba(255,255,255,.17); border:0; background:transparent; transition:color .2s,transform .22s cubic-bezier(.16,1,.3,1); }
.rating-stars>button.selected { color:var(--accent); }
.rating-stars>button:active { transform:scale(.74) rotate(-8deg); }
.star-burst { position:absolute; top:50%; left:50%; width:1px; height:1px; color:var(--accent); pointer-events:none; }
.star-burst svg { position:absolute; top:-5px; left:-5px; animation:star-particle .68s cubic-bezier(.12,.78,.24,1) both; }
.star-burst svg:nth-child(1){--x:0px;--y:-64px}.star-burst svg:nth-child(2){--x:34px;--y:-53px}.star-burst svg:nth-child(3){--x:59px;--y:-27px}.star-burst svg:nth-child(4){--x:68px;--y:5px}.star-burst svg:nth-child(5){--x:52px;--y:38px}.star-burst svg:nth-child(6){--x:26px;--y:57px}.star-burst svg:nth-child(7){--x:-8px;--y:64px}.star-burst svg:nth-child(8){--x:-40px;--y:50px}.star-burst svg:nth-child(9){--x:-62px;--y:24px}.star-burst svg:nth-child(10){--x:-68px;--y:-8px}.star-burst svg:nth-child(11){--x:-48px;--y:-42px}.star-burst svg:nth-child(12){--x:-22px;--y:-59px}
.record-meta-fields { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.record-meta-fields .record-field { min-width:0; }
.record-date-field>button { display:flex; align-items:center; gap:7px; width:100%; height:43px; padding:0 10px; color:rgba(255,255,255,.66); border:1px solid rgba(255,255,255,.11); border-radius:14px; background:rgba(255,255,255,.045); }
.record-date-field strong { overflow:hidden; font-size:8px; text-overflow:ellipsis; white-space:nowrap; }
.record-tag-field>div { display:grid; grid-template-columns:repeat(2,1fr); gap:5px; }
.record-tag-field button { height:43px; padding:0; color:rgba(255,255,255,.48); border:1px solid rgba(255,255,255,.1); border-radius:12px; background:rgba(255,255,255,.04); font-size:8px; }
.record-tag-field button.selected { color:#171a19; border-color:var(--accent); background:var(--accent); }
.record-field { display:grid; gap:8px; margin-top:15px; }
.record-field input,.record-field textarea { width:100%; box-sizing:border-box; padding:12px 13px; color:#f8f1e8; border:1px solid rgba(255,255,255,.11); border-radius:14px; outline:0; background:rgba(255,255,255,.045); font:10px/1.55 inherit; transition:border-color .2s,background .2s; }
.record-field input { height:43px; color-scheme:dark; }
.record-field textarea { resize:none; }
.record-field input:focus,.record-field textarea:focus { border-color:color-mix(in srgb,var(--accent) 58%,transparent); background:rgba(255,255,255,.065); }
.record-save { display:flex; align-items:center; justify-content:center; gap:7px; width:100%; height:48px; margin-top:18px; color:#12291e; border:2px solid #f0e3c3; border-radius:12px; background:#72f2b5; font-size:10px; font-weight:900; box-shadow:inset 0 2px 0 rgba(255,255,255,.5),4px 4px 0 #07060f; }

.record-editor-enter-active,.record-editor-leave-active { transition:opacity .24s ease; }
.record-editor-enter-active .record-editor-sheet { animation:record-sheet-up .36s cubic-bezier(.16,1,.3,1) both; }
.record-editor-leave-active .record-editor-sheet { animation:record-sheet-down .26s ease-in both; }
.record-editor-enter-from,.record-editor-leave-to { opacity:0; }
.movie-detail.motion-medium .record-editor-enter-active,.movie-detail.motion-medium .record-editor-leave-active { transition-duration:.2s; }
.movie-detail.motion-medium .record-editor-enter-active .record-editor-sheet { animation:record-sheet-medium-up .32s cubic-bezier(.16,1,.3,1) both; }
.movie-detail.motion-medium .record-editor-leave-active .record-editor-sheet { animation:record-sheet-medium-down .2s ease-in both; }
.movie-detail.motion-low .record-editor-enter-active,.movie-detail.motion-low .record-editor-leave-active { transition-duration:.14s; }
.movie-detail.motion-low .record-editor-enter-active .record-editor-sheet { animation:record-sheet-low-up .16s ease-out both; }
.movie-detail.motion-low .record-editor-leave-active .record-editor-sheet { animation:record-sheet-low-down .13s ease-in both; }
.movie-detail.motion-medium .star-burst svg { animation-duration:.46s; }
.movie-detail.motion-low .star-burst { display:none; }

.movie-detail button { touch-action:pan-y; }
.people-rail button,.stills-rail button,.poster-rail button,.company-rail button,.collection-parts button { touch-action:pan-x; }
.movie-detail.motion-high :is(.detail-topbar button,.watch-toggle,.edit-dock):active { transform:scale(.92) rotate(-1.5deg); }
.movie-detail.motion-medium :is(.detail-topbar button,.watch-toggle,.edit-dock):active { transform:scale(.95); }
.movie-detail.motion-low :is(.detail-topbar button,.watch-toggle,.edit-dock):active { transform:scale(.985); }

@keyframes star-particle{0%{opacity:1;transform:translate3d(0,0,0) rotate(0) scale(.45)}68%{opacity:1}100%{opacity:0;transform:translate3d(var(--x),var(--y),0) rotate(240deg) scale(1)}}
@keyframes record-sheet-up{from{opacity:0;transform:translate3d(0,16px,0) scale(.92)}to{opacity:1;transform:translate3d(0,0,0) scale(1)}}
@keyframes record-sheet-down{to{opacity:0;transform:translate3d(0,12px,0) scale(.94)}}
@keyframes record-sheet-medium-up{from{opacity:0;transform:translate3d(0,12px,0) scale(.95)}to{opacity:1;transform:none}}
@keyframes record-sheet-medium-down{to{opacity:0;transform:translate3d(0,8px,0) scale(.96)}}
@keyframes record-sheet-low-up{from{opacity:.7;transform:translate3d(0,10px,0)}to{opacity:1;transform:none}}
@keyframes record-sheet-low-down{to{opacity:0;transform:translate3d(0,8px,0)}}
@keyframes loading-spin{to{transform:rotate(360deg)}}
@keyframes detail-gravity-home{0%{opacity:.78;transform:translate3d(34px,10px,0) scale(.986)}62%{opacity:1;transform:translate3d(-4px,-1px,0) scale(1.002)}100%{opacity:1;transform:translate3d(0,0,0) scale(1)}}
@keyframes detail-gravity-list{0%{opacity:.78;transform:translate3d(-34px,10px,0) scale(.986)}62%{opacity:1;transform:translate3d(4px,-1px,0) scale(1.002)}100%{opacity:1;transform:translate3d(0,0,0) scale(1)}}
@keyframes detail-gravity-return-home{0%{opacity:1;transform:none}100%{opacity:0;transform:translate3d(52px,20px,0) scale(.965)}}
@keyframes detail-gravity-return-list{0%{opacity:1;transform:none}100%{opacity:0;transform:translate3d(-52px,20px,0) scale(.965)}}
@keyframes detail-side-in{from{opacity:.3;transform:translate3d(48px,0,0)}to{opacity:1;transform:none}}
@keyframes detail-side-in-list{from{opacity:.3;transform:translate3d(-48px,0,0)}to{opacity:1;transform:none}}
@keyframes detail-side-return{to{opacity:0;transform:translate3d(42px,0,0)}}
@keyframes detail-side-return-list{to{opacity:0;transform:translate3d(-42px,0,0)}}
@keyframes detail-low-in{from{opacity:.65;transform:translate3d(12px,0,0)}to{opacity:1;transform:none}}
@keyframes detail-low-return{to{opacity:0;transform:translate3d(9px,0,0)}}
@keyframes detail-library-cover-high{0%{opacity:.72;transform:translate3d(100%,0,0) rotate(.8deg)}64%{opacity:1;transform:translate3d(-2%,0,0)}100%{opacity:1;transform:none}}
@keyframes detail-library-cover-medium{from{opacity:.82;transform:translate3d(70%,0,0)}to{opacity:1;transform:none}}
@keyframes detail-library-cover-low{from{opacity:.72;transform:translate3d(16px,0,0)}to{opacity:1;transform:none}}
@keyframes detail-library-return-high{from{opacity:1;transform:none}to{opacity:.25;transform:translate3d(100%,0,0) rotate(.8deg)}}
@keyframes detail-library-return-medium{to{opacity:.2;transform:translate3d(68%,0,0)}}
@keyframes detail-library-return-low{to{opacity:0;transform:translate3d(14px,0,0)}}
@keyframes detail-topbar-high-in{from{opacity:0;transform:translate3d(0,-16px,0)}70%{opacity:1;transform:translate3d(0,2px,0)}to{opacity:1;transform:none}}
@keyframes detail-dock-high-in{from{opacity:0;transform:translate3d(0,22px,0) scale(.95)}70%{opacity:1;transform:translate3d(0,-2px,0) scale(1.01)}to{opacity:1;transform:none}}
@keyframes detail-topbar-medium-in{from{opacity:0;transform:translate3d(0,-9px,0)}to{opacity:1;transform:none}}
@keyframes detail-dock-medium-in{from{opacity:0;transform:translate3d(0,12px,0) scale(.98)}to{opacity:1;transform:none}}
@keyframes backdrop-open{from{transform:scale(1.14) translate3d(0,-14px,0)}to{transform:scale(1.045) translate3d(0,0,0)}}
@keyframes backdrop-medium-open{from{opacity:.74;transform:scale(1.075) translate3d(0,-6px,0)}to{opacity:1;transform:scale(1.045) translate3d(0,0,0)}}
@keyframes detail-copy-in{from{opacity:0;transform:translate3d(0,-18px,0)}to{opacity:1;transform:translate3d(0,0,0)}}
@keyframes detail-copy-medium-in{from{opacity:0;transform:translate3d(0,12px,0)}to{opacity:1;transform:none}}
@keyframes title-rise{from{opacity:0;transform:translate3d(0,16px,0)}to{opacity:1;transform:translate3d(0,0,0)}}
@keyframes title-rise-medium{from{opacity:0;transform:translate3d(0,10px,0) scale(.99)}to{opacity:1;transform:none}}
@keyframes detail-native-high-in{from{opacity:.72;transform:translate3d(18px,8px,0) scale(.992)}to{opacity:1;transform:none}}
@keyframes detail-native-high-out{from{opacity:1;transform:none}to{opacity:0;transform:translate3d(0,20px,0) scale(.985)}}

@media(max-width:390px){.detail-title-row{align-items:start;flex-direction:column;gap:9px}.release-chip{order:-1}.score-actions{grid-template-columns:1fr 1fr}.score-actions .trailer-card{gap:6px}.score-actions .trailer-card i{flex-basis:34px;width:34px;height:34px}}
@media(max-height:760px){.detail-hero-copy{min-height:455px}.detail-cover-card{width:88px}.record-editor-body{padding:12px 14px 14px}.record-field{margin-top:11px}}
@media(orientation:landscape) and (max-height:600px){
  .detail-backdrop{width:46%;height:100%;background-position:center;animation:none}
  .detail-backdrop::after{background:linear-gradient(90deg,transparent 0 42%,rgba(7,16,15,.28) 66%,var(--screen) 100%)}
  .detail-topbar{top:max(14px,env(safe-area-inset-top));right:max(16px,env(safe-area-inset-right));left:max(16px,env(safe-area-inset-left))}
  .detail-topbar button{width:38px;height:38px}
  .detail-scroll{padding:0 max(18px,calc(env(safe-area-inset-right) + 10px)) 76px calc(46% + 18px)}
  .detail-hero-copy{min-height:100svh;padding:56px 0 20px}
  .detail-cover-card{width:70px;margin-bottom:9px;border-radius:12px}
  .detail-original{margin-bottom:4px;font-size:9px}
  .detail-hero-copy h1{font-size:24px}
  .detail-meta{margin-top:9px}
  .detail-content{gap:12px}
  .detail-panel{padding:14px;border-radius:17px}
  .detail-dock{right:max(0px,env(safe-area-inset-right));bottom:max(10px,env(safe-area-inset-bottom));left:max(0px,env(safe-area-inset-left));height:48px}
  .edit-dock{width:44px;height:44px}
  .detail-neighbour{height:36px;padding:0 8px}
  .watch-toggle{height:44px;min-width:96px}
}
@media(prefers-reduced-motion:reduce){.movie-detail,.detail-backdrop,.detail-hero-copy,.detail-cover-card,.detail-load-state svg,.star-burst svg,.record-editor-sheet{animation:none}.detail-backdrop{transition:none}.reveal-section{opacity:1;transform:none;transition:none}}
</style>
