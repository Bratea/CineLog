<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { App as CapacitorApp } from '@capacitor/app'
import { Capacitor, CapacitorHttp } from '@capacitor/core'
import type { HttpResponse } from '@capacitor/core'
import { ArrowUpRight, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Database, FolderTree, GripVertical, HardDrive, Heart, House, LayoutPanelTop, MoonStar, Pencil, Play, Plus, RotateCcw, Search, SlidersHorizontal, Snowflake, Star, Upload, X } from 'lucide-vue-next'
import MovieCarousel from './components/MovieCarousel.vue'
import MovieList from './components/MovieList.vue'
import HomeTicketBoard from './components/HomeTicketBoard.vue'
import HomeQuickDetailModal from './components/HomeQuickDetailModal.vue'
import GachaDrawModal from './components/GachaDrawModal.vue'
import PixelIcon from './components/PixelIcon.vue'
import CozyPixelBackdrop from './components/CozyPixelBackdrop.vue'
import MovieDetail from './components/MovieDetail.vue'
import NoticeStack from './components/NoticeStack.vue'
import DatePickerDialog from './components/DatePickerDialog.vue'
import CategorySettings from './components/CategorySettings.vue'
import DetailLayoutSettings from './components/DetailLayoutSettings.vue'
import DatabaseSettings from './components/DatabaseSettings.vue'
import RotatingText from './components/RotatingText.vue'
import WatchedCelebrationModal from './components/WatchedCelebrationModal.vue'
import ManualRecordPanel from './components/ManualRecordPanel.vue'
import ImportSheetPanel from './components/ImportSheetPanel.vue'
import ChristmasDecor from './components/ChristmasDecor.vue'
import AppUpdateModal from './components/AppUpdateModal.vue'
import { getLocalValue, setLocalMovieCount, setLocalValue } from './services/localDatabase'
import { isSoundEnabled, playPopupClose, playPopupOpen, playStampArm, playSuccessChime, playTap, setSoundEnabled } from './services/soundEffects'
import { checkForAppUpdate, getCurrentAppVersion, loadCachedUpdateInfo, type AppUpdateInfo } from './services/appUpdater'
import {
  AUTO_SOURCE_ORDER,
  DEFAULT_TMDB_API_BASE,
  DEFAULT_TMDB_IMAGE_BASE,
  MEDIA_SOURCES,
  enrichMovieByTitle,
  fetchBangumiDetails,
  fetchDoubanDetails,
  fetchMaoyanDetails,
  fetchOmdbDetails,
  normalizeSourceOrder,
  searchMediaAuto,
  searchMediaBySource,
  testMediaSourceConnection,
  type MediaSourceConfig,
  type MediaSourceId,
  type SearchSourceMode,
  type UnifiedSearchResult,
} from './services/mediaSources'
import cinematicAnimeCollage from './assets/cinematic-anime-collage.webp'
import cinelogAppIcon from './assets/branding/cinelog-app-icon.webp'
import pixelPlus from './assets/pixel-plus.webp'
import pixelHome from './assets/pixel-home.webp'
import pixelMovieList from './assets/pixel-movie-list.webp'
import pixelCards from './assets/pixel-cards.webp'
import pixelRows from './assets/pixel-rows.webp'
import type { Movie } from './types'

const currentPage = ref('home')
const isNativeApp = Capacitor.isNativePlatform()
const STARTUP_ANIMATION_ENABLED_KEY = 'cinelog-startup-animation-enabled'
const CHRISTMAS_MODE_KEY = 'cinelog-christmas-mode'
const MOTION_INTENSITY_KEY = 'cinelog-motion-intensity'
const THEME_MODE_KEY = 'cinelog-theme-mode'
const HOME_VIEW_MODE_KEY = 'cinelog-home-view-mode'
const MOVIE_RECORDS_STORAGE_KEY = 'movie-records'
const NOTICE_DURATION = 1700
const RECORD_NOTICE_DURATION = 2000
const LEGACY_SAMPLE_POSTERS = new Set(['pop', 'demon', 'crayon', 'coco'])
type ThemeMode = 'system' | 'light' | 'dark'
type MotionIntensity = 'high' | 'medium' | 'low'
const storedThemeMode = localStorage.getItem(THEME_MODE_KEY)
const storedMotionIntensity = localStorage.getItem(MOTION_INTENSITY_KEY)
const themeMode = ref<ThemeMode>(storedThemeMode === 'light' || storedThemeMode === 'dark' ? storedThemeMode : 'system')
const motionIntensity = ref<MotionIntensity>(
  storedMotionIntensity === 'high' || storedMotionIntensity === 'medium' || storedMotionIntensity === 'low'
    ? storedMotionIntensity
    : 'high',
)
const systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)')
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
const systemDark = ref(systemThemeQuery.matches)
const prefersReducedMotion = ref(reducedMotionQuery.matches)
const resolvedTheme = computed(() => themeMode.value === 'system' ? (systemDark.value ? 'dark' : 'light') : themeMode.value)
const themeModeLabel = computed(() => ({ system: '跟随系统', light: '浅色', dark: '深色' })[themeMode.value])
const themeSwitching = ref(false)
const startupAnimationEnabled = ref(localStorage.getItem(STARTUP_ANIMATION_ENABLED_KEY) !== 'false')
const christmasMode = ref(localStorage.getItem(CHRISTMAS_MODE_KEY) !== 'false')
const soundEffectsEnabled = ref(isSoundEnabled())
const showStartupAnimation = ref(startupAnimationEnabled.value)
const viewModeSwitching = ref(false)
const statusSwitching = ref(false)
let startupAnimationTimer
let viewModeSwitchTimer
let statusSwitchTimer
const zhCollator = new Intl.Collator('zh-CN')

function handleReducedMotionChange(event: MediaQueryListEvent) {
  prefersReducedMotion.value = event.matches
}
reducedMotionQuery.addEventListener('change', handleReducedMotionChange)

function completeStartupAnimation() {
  if (!showStartupAnimation.value) return
  window.clearTimeout(startupAnimationTimer)
  showStartupAnimation.value = false
}

function scheduleStartupAnimation() {
  window.clearTimeout(startupAnimationTimer)
  if (!showStartupAnimation.value) return
  const introDuration = prefersReducedMotion.value ? 360 : 1880
  startupAnimationTimer = window.setTimeout(completeStartupAnimation, introDuration)
}

function previewStartupAnimation() {
  showStartupAnimation.value = false
  nextTick(() => {
    showStartupAnimation.value = true
    scheduleStartupAnimation()
  })
}

let themeSwitchTimer
function cycleThemeMode() {
  if (themeSwitching.value) return
  const modes: ThemeMode[] = ['system', 'light', 'dark']
  const nextMode = modes[(modes.indexOf(themeMode.value) + 1) % modes.length]
  themeSwitching.value = true
  themeMode.value = nextMode
  window.clearTimeout(themeSwitchTimer)
  themeSwitchTimer = window.setTimeout(() => {
    themeSwitching.value = false
  }, 240)
}

function handleSystemThemeChange(event: MediaQueryListEvent) {
  systemDark.value = event.matches
}

scheduleStartupAnimation()

const movieRecords = ref([])
const movieRecordsReady = ref(false)
let persistMovieRecordsTimer: number | undefined
let persistMovieRecordsIdle: number | undefined
let persistCategoriesTimer: number | undefined
let persistLayoutTimer: number | undefined

function isLegacySampleRecord(movie) {
  return Number.isInteger(movie?.id)
    && movie.id >= 1
    && movie.id <= 4
    && LEGACY_SAMPLE_POSTERS.has(movie.poster)
}

async function hydrateMovieRecords() {
  try {
    let saved = await getLocalValue(MOVIE_RECORDS_STORAGE_KEY)

    // Migrate records created by the earlier browser-storage implementation.
    if (!Array.isArray(saved)) {
      const legacy = JSON.parse(localStorage.getItem('movie-records-v1'))
      if (Array.isArray(legacy)) saved = legacy
    }

    if (Array.isArray(saved)) {
      const records = saved.filter((movie) => !isLegacySampleRecord(movie))
      movieRecords.value = records
      setLocalMovieCount(records.length)
      if (records.length !== saved.length) {
        await setLocalValue(MOVIE_RECORDS_STORAGE_KEY, records)
        localStorage.removeItem('movie-records-v1')
      }
    }
  } catch (error) {
    console.error('读取本地电影数据库失败：', error)
  } finally {
    movieRecordsReady.value = true
    syncMovieCategoriesFromRecords(movieRecords.value)
  }
}

hydrateMovieRecords()
const activeTab = ref('home')
const addOpen = ref(false)
const username = ref(localStorage.getItem('movie-username') || '通通')
const savedHomeWatchPriority = localStorage.getItem('movie-home-watch-priority')
const homeWatchPriority = ref<'watched' | 'unwatched'>(savedHomeWatchPriority === 'unwatched' ? 'unwatched' : 'watched')
const activeWatchStat = ref(homeWatchPriority.value)
const storedHomeViewMode = localStorage.getItem(HOME_VIEW_MODE_KEY)
const viewMode = ref<'cards' | 'list'>(storedHomeViewMode === 'list' ? 'list' : 'cards')
const homeSwapTransition = ref('card-swap')
const savedStatPeriod = localStorage.getItem('movie-stat-period')
const statPeriod = ref(['year', 'month', 'day'].includes(savedStatPeriod || '') ? savedStatPeriod : 'year')
const savedHomeDisplayLimit = Number(localStorage.getItem('movie-home-limit'))
const homeDisplayLimit = ref(Number.isFinite(savedHomeDisplayLimit) && savedHomeDisplayLimit > 0 ? Math.min(99, Math.round(savedHomeDisplayLimit)) : 10)
const homeCustomLimitOpen = ref(false)
const homeCustomLimitInput = ref(String(homeDisplayLimit.value))
const selectedYear = ref('2026')
const selectedMovie = ref<Movie | null>(null)
const detailOrigin = ref('home')
const detailEntry = ref('home')
const detailPreviewStack = ref<Array<{ movie: Movie; entry: string }>>([])
const previewSaveOpen = ref(false)
const transitionDirection = ref('forward')
const libraryQuery = ref('')
const libraryYear = ref('all')
const libraryGenre = ref('all')
const categoryOpen = ref(false)
const markingWatched = ref([])
const armedWatched = ref(null)
const posterFlight = ref(null)
const phoneShell = ref(null)
const movieDetail = ref(null)
const yearMenuOpen = ref(false)
const settingsSection = ref('hub')
const settingsDirection = ref('forward')
const avatarUrl = ref(localStorage.getItem('movie-avatar-url') || '')
const profileBackgroundColor = ref(localStorage.getItem('movie-profile-background') || '#ffffff')
const avatarRingColor = ref(localStorage.getItem('movie-avatar-ring') || '#cba777')
const activeProfileColor = ref(null)
const pendingProfileColor = ref('#ffffff')
const profileColorPresets = ['#ffffff', '#e9f1ff', '#eee5f7', '#dff2e7', '#1d1e21', '#6b3fd4', '#b56576', '#2d6b50']
const TMDB_API_BASE = DEFAULT_TMDB_API_BASE
const TMDB_IMAGE_BASE = DEFAULT_TMDB_IMAGE_BASE
const tmdbToken = ref(localStorage.getItem('movie-tmdb-token') || '')
const tmdbApiBase = ref(localStorage.getItem('movie-tmdb-api-base') || TMDB_API_BASE)
const tmdbImageBase = ref(localStorage.getItem('movie-tmdb-image-base') || TMDB_IMAGE_BASE)
const omdbApiKey = ref(localStorage.getItem('movie-omdb-key') || '')
const doubanProxyBase = ref(localStorage.getItem('movie-douban-proxy-base') || '')
const SOURCE_ORDER_STORAGE_KEY = 'cinelog-source-order-v2'
function loadSourceOrder(): MediaSourceId[] {
  try {
    const raw = localStorage.getItem(SOURCE_ORDER_STORAGE_KEY)
    return raw ? normalizeSourceOrder(JSON.parse(raw)) : [...AUTO_SOURCE_ORDER]
  } catch {
    return [...AUTO_SOURCE_ORDER]
  }
}
const sourceOrder = ref<MediaSourceId[]>(loadSourceOrder())
const orderedMediaSources = computed(() => sourceOrder.value
  .map((id) => MEDIA_SOURCES.find((item) => item.id === id))
  .filter((item): item is (typeof MEDIA_SOURCES)[number] => Boolean(item)))
const isCustomSourceOrder = computed(() => sourceOrder.value.some((id, idx) => id !== AUTO_SOURCE_ORDER[idx]))
const sourceOrderSummary = computed(() => orderedMediaSources.value.map((item) => item.shortLabel).join(' → '))
const storedSearchSource = localStorage.getItem('cinelog-search-source') as SearchSourceMode | null
const defaultSearchSource = ref<SearchSourceMode>(
  storedSearchSource && ['auto', 'douban', 'maoyan', 'bangumi', 'tmdb', 'omdb'].includes(storedSearchSource)
    ? storedSearchSource
    : 'auto',
)
const activeSearchSource = ref<SearchSourceMode>(defaultSearchSource.value)
const resolvedSearchSource = ref<MediaSourceId>(sourceOrder.value[0] || 'douban')
const SEARCH_SOURCE_OPTIONS = computed<Array<{ id: SearchSourceMode; shortLabel: string; label: string; badge: string; description: string }>>(() => [
  { id: 'auto', label: '自动选择', shortLabel: '自动', badge: '依次尝试', description: `按「数据源设置」从上到下自动检索（${sourceOrderSummary.value}）` },
  ...orderedMediaSources.value,
])
const mediaSourceConfig = computed<MediaSourceConfig>(() => ({
  tmdbToken: tmdbToken.value,
  tmdbApiBase: tmdbApiBase.value,
  tmdbImageBase: tmdbImageBase.value,
  omdbApiKey: omdbApiKey.value,
  doubanProxyBase: doubanProxyBase.value,
}))
const activeSourceMeta = computed(() => SEARCH_SOURCE_OPTIONS.value.find((item) => item.id === activeSearchSource.value) || SEARCH_SOURCE_OPTIONS.value[0])
const resolvedSourceMeta = computed(() => MEDIA_SOURCES.find((item) => item.id === resolvedSearchSource.value) || MEDIA_SOURCES[0])
const activeSourceNeedsKey = computed(() => {
  if (activeSearchSource.value === 'auto') return false
  if (activeSearchSource.value === 'tmdb') return !tmdbToken.value.trim()
  if (activeSearchSource.value === 'omdb') return !omdbApiKey.value.trim()
  return false
})
const searchPlaceholder = computed(() => ({
  auto: `免 VPN 自动搜索（${sourceOrderSummary.value}）`,
  douban: '免 VPN 搜片名或贴豆瓣链接，例如：流浪地球',
  maoyan: '免 VPN 极速搜院线大片，例如：沙丘2',
  bangumi: '免 Key 直连搜索动漫/电影，例如：千与千寻',
  tmdb: '输入电影名称（需密钥/代理），例如：花样年华',
  omdb: '输入英文片名，例如：Interstellar',
})[activeSearchSource.value])
const tmdbTestState = ref('idle')
const tmdbTestMessage = ref('')
const sourceTestTarget = ref<MediaSourceId>('bangumi')
const expandedLibraryId = ref(null)
const recordExpanded = ref(false)
const recordContentReady = ref(false)
const recordMode = ref<'search' | 'manual' | 'import'>('search')
const addModeMenuOpen = ref(false)
const sourcePickerOpen = ref(false)
const recordModeLabel = computed(() => ({ search: '多源搜索', manual: '手动录入', import: '导入片单' })[recordMode.value])
const watchedCelebrationMovie = ref<Movie | null>(null)
const watchedCelebrationKey = ref(0)
const quickViewMovie = ref<Movie | null>(null)
const gachaDrawOpen = ref(false)
const cachedUpdate = loadCachedUpdateInfo()
const appCurrentVersion = ref(cachedUpdate?.currentVersion || '2.3.0')
const appUpdateInfo = ref<AppUpdateInfo | null>(cachedUpdate)
const appUpdateOpen = ref(false)
const appUpdateChecking = ref(false)
const appUpdateError = ref('')

getCurrentAppVersion().then(({ version }) => {
  if (version) appCurrentVersion.value = version
})

async function runAppUpdateCheck() {
  if (appUpdateChecking.value) return
  appUpdateChecking.value = true
  appUpdateError.value = ''
  try {
    const info = await checkForAppUpdate()
    appCurrentVersion.value = info.currentVersion
    appUpdateInfo.value = info
    if (info.hasUpdate) {
      playSuccessChime()
    }
  } catch (err: any) {
    appUpdateError.value = err instanceof Error ? err.message : '检查更新失败，请稍后重试。'
  } finally {
    appUpdateChecking.value = false
  }
}

function openAppUpdateModal() {
  playPopupOpen()
  appUpdateOpen.value = true
  void runAppUpdateCheck()
}
const tmdbQuery = ref('')
const tmdbResults = ref([])
const tmdbSearchState = ref('idle')
const tmdbSearchMessage = ref('')
const tmdbSearchLastQuery = ref('')
const tmdbPage = ref(0)
const tmdbTotalPages = ref(0)
const tmdbTotalResults = ref(0)
const tmdbLoadingMore = ref(false)
const tmdbVisibleCount = ref(10)
const tmdbLoadArmed = ref(false)
const tmdbRefreshing = ref(false)
const tmdbRefreshPull = ref(0)
const tmdbPullStart = ref(null)
const selectedTmdbResult = ref(null)
const addMediaType = ref('电影')
const addMediaMenuOpen = ref(false)
const addWatched = ref(false)
const addWatchedDate = ref(new Date().toISOString().slice(0, 10))
const addDatePickerOpen = ref(false)
const addRating = ref(0)
const addReview = ref('')
const overviewExpanded = ref(false)
const isPreviewDetail = computed(() => currentPage.value === 'detail' && detailPreviewStack.value.length > 0)
const previewAddResult = computed(() => {
  const movie = selectedMovie.value
  if (!movie || !isPreviewDetail.value) return null
  return {
    id: movie.tmdbId ?? movie.id,
    title: movie.title,
    original_title: movie.original_title || movie.originalTitle || movie.title,
    release_date: movie.release_date || movie.releaseDate || (movie.year ? `${movie.year}-01-01` : ''),
    vote_average: movie.vote_average ?? movie.tmdbRating ?? 0,
    vote_count: movie.vote_count ?? movie.tmdbVoteCount ?? 0,
    original_language: movie.original_language || movie.filmInfo?.originalLanguage || '',
    genre_ids: movie.genre_ids || (movie.genres || []).map((genre) => typeof genre === 'object' ? genre.id : null).filter(Boolean),
    poster_path: movie.poster_path,
    backdrop_path: movie.backdrop_path,
    overview: movie.overview || '',
  }
})
type NoticeItem = { id: number; title: string; message?: string; tone?: string; type?: string }
const recordNotices = ref<NoticeItem[]>([])
const libraryNotices = ref<NoticeItem[]>([])
const homeNotices = ref<NoticeItem[]>([])
const settingsNotices = ref<NoticeItem[]>([])
let noticeSequence = 0

function dismissNotice(queue: NoticeItem[], id: number) {
  const index = queue.findIndex((notice) => notice.id === id)
  if (index >= 0) queue.splice(index, 1)
}

function pushNotice(queue: Ref<NoticeItem[]>, notice: Omit<NoticeItem, 'id'>, duration: number) {
  const item = { ...notice, id: ++noticeSequence }
  const limit = motionIntensity.value === 'high' ? 5 : 3
  queue.value = [item, ...queue.value].slice(0, limit)
  window.setTimeout(() => dismissNotice(queue.value, item.id), duration)
  return item.id
}
const recordClosing = ref(false)
const libraryWatchFilter = ref('all')
const librarySortBy = ref(localStorage.getItem('movie-library-sort') || 'release')
const libraryUnwatchedFirst = ref(true)
const libraryDateBasis = ref(localStorage.getItem('movie-library-date-basis') || 'record')
const libraryMediaType = ref('电影')
const libraryTagLimit = ref(Number(localStorage.getItem('movie-library-tag-limit')) || 5)
const libraryControlsSide = ref(localStorage.getItem('movie-library-controls-side') === 'right' ? 'right' : 'left')
const libraryDateExpanded = ref(false)
const libraryDateFilterActive = ref(false)
const libraryMediaMenuOpen = ref(false)
const librarySearchOpen = ref(false)
const initialLibraryDate = new Date()
const libraryYearValue = ref(Number(localStorage.getItem('movie-library-year')) || initialLibraryDate.getFullYear())
const libraryMonthValue = ref(Number(localStorage.getItem('movie-library-month')) || initialLibraryDate.getMonth() + 1)
const selectedLibraryDay = ref(Number(localStorage.getItem('movie-library-day')) || initialLibraryDate.getDate())
const avatarUploadMessage = ref('')
const librarySearchInput = ref(null)
const libraryTagDragId = ref('')
const libraryTagSuppressClick = ref(false)
let libraryTagHoldTimer
let pendingLibraryTagHold
let edgeBackGesture = null
let nativeBackListener = null

const EDGE_BACK_MAX_DURATION = 700

function mobileEdgeWidth(rect) {
  return Math.max(22, Math.min(32, rect.width * .07))
}

function edgeBackPointerDown(event) {
  if (event.pointerType === 'mouse' || event.button != null && event.button !== 0) return
  const rect = phoneShell.value?.getBoundingClientRect()
  if (!rect || rect.width > 520) return

  const edgeWidth = mobileEdgeWidth(rect)
  const distanceFromLeft = event.clientX - rect.left
  const distanceFromRight = rect.right - event.clientX
  const side = distanceFromLeft <= edgeWidth ? 'left' : distanceFromRight <= edgeWidth ? 'right' : null
  if (!side) return

  edgeBackGesture = {
    pointerId: event.pointerId,
    side,
    startX: event.clientX,
    startY: event.clientY,
    startedAt: performance.now(),
    horizontal: false,
  }
}

function edgeBackPointerMove(event) {
  if (!edgeBackGesture || edgeBackGesture.pointerId !== event.pointerId) return
  const deltaX = event.clientX - edgeBackGesture.startX
  const deltaY = event.clientY - edgeBackGesture.startY
  const inwardDistance = edgeBackGesture.side === 'left' ? deltaX : -deltaX

  if (!edgeBackGesture.horizontal && Math.hypot(deltaX, deltaY) > 9) {
    if (Math.abs(deltaX) <= Math.abs(deltaY) * 1.2 || inwardDistance <= 0) {
      edgeBackGesture = null
      return
    }
    edgeBackGesture.horizontal = true
  }

  if (edgeBackGesture.horizontal) {
    event.preventDefault()
    event.stopPropagation()
  }
}

function edgeBackPointerUp(event) {
  if (!edgeBackGesture || edgeBackGesture.pointerId !== event.pointerId) return
  const gesture = edgeBackGesture
  edgeBackGesture = null
  const deltaX = event.clientX - gesture.startX
  const deltaY = event.clientY - gesture.startY
  const inwardDistance = gesture.side === 'left' ? deltaX : -deltaX
  const elapsed = performance.now() - gesture.startedAt

  if (gesture.horizontal && inwardDistance >= 64 && Math.abs(deltaY) <= 48 && elapsed <= EDGE_BACK_MAX_DURATION) {
    event.preventDefault()
    event.stopPropagation()
    navigateBackOneLevel()
  }
}

function cancelEdgeBackGesture(event) {
  if (!edgeBackGesture || edgeBackGesture.pointerId !== event.pointerId) return
  edgeBackGesture = null
}

const defaultDetailLayout = [
  { id: 'tagline', label: '影片金句', description: '影片标语与氛围文案', tone: 'violet' },
  { id: 'score', label: 'TMDB 评分', description: '外部评分与评分人数', tone: 'gold' },
  { id: 'trailer', label: '预告片', description: '官方预告片快捷入口', tone: 'coral' },
  { id: 'facts', label: '基础资料', description: '上映日期、片长和分级', tone: 'blue' },
  { id: 'synopsis', label: '剧情简介', description: '影片故事与内容概览', tone: 'green' },
  { id: 'people', label: '主要演职员', description: '导演与主要演员阵容', tone: 'purple' },
  { id: 'record', label: '我的记录', description: '个人评分、日期和短评', tone: 'rose' },
  { id: 'info', label: '影片资料', description: '语言、国家、状态与关键词', tone: 'blue' },
  { id: 'production', label: '幕后制作', description: '主创人员与制作公司', tone: 'coral' },
  { id: 'releases', label: '地区上映', description: '不同地区的上映时间与分级', tone: 'green' },
  { id: 'videos', label: '影片视频', description: 'TMDB 返回的网络视频链接', tone: 'gold' },
  { id: 'posters', label: '海报画廊', description: '多语言电影海报横滑画廊', tone: 'violet' },
  { id: 'collection', label: '系列电影', description: '所属电影系列与关联作品', tone: 'purple' },
  { id: 'stills', label: '电影剧照', description: '电影场景剧照横滑画廊', tone: 'rose' },
]

function loadDetailLayout() {
  const fallback = {
    visible: defaultDetailLayout.map((item) => ({ ...item })),
    hidden: [],
  }
  try {
    const saved = JSON.parse(localStorage.getItem('movie-detail-layout'))
    const validIds = new Set(defaultDetailLayout.map((item) => item.id))
    const readIds = (value) => [...new Set((Array.isArray(value) ? value : []).map((item) => typeof item === 'string' ? item : item?.id).filter((id) => validIds.has(id)))]
    const visibleIds = readIds(Array.isArray(saved) ? saved : saved?.visible)
    const hiddenIds = readIds(Array.isArray(saved) ? [] : saved?.hidden).filter((id) => !visibleIds.includes(id))
    if (!visibleIds.length && !hiddenIds.length) return fallback
    const missingIds = defaultDetailLayout.map((item) => item.id).filter((id) => !visibleIds.includes(id) && !hiddenIds.includes(id))
    const toModules = (ids) => ids.map((id) => ({ ...defaultDetailLayout.find((item) => item.id === id) }))
    return { visible: toModules([...visibleIds, ...missingIds]), hidden: toModules(hiddenIds) }
  } catch {
    return fallback
  }
}

const initialDetailLayout = loadDetailLayout()
const detailLayout = ref(initialDetailLayout.visible)
const hiddenDetailLayout = ref(initialDetailLayout.hidden)
const detailLayoutIds = computed(() => detailLayout.value.map((item) => item.id))

const movieTestGenres = ['剧情', '喜剧', '动作', '爱情', '悬疑', '科幻']
const tmdbMovieGenreLabels = {
  12: '冒险',
  14: '奇幻',
  16: '动画',
  18: '剧情',
  27: '恐怖',
  28: '动作',
  35: '喜剧',
  36: '历史',
  37: '西部',
  53: '惊悚',
  80: '犯罪',
  99: '纪录片',
  878: '科幻',
  9648: '悬疑',
  10402: '音乐',
  10749: '爱情',
  10751: '家庭',
  10752: '战争',
}

function makeMovieTestGenres() {
  return movieTestGenres.map((label, index) => ({ id: `movie-test-${index}`, label, source: 'default' }))
}

const defaultCategorySettings = [
  { id: 'movie', label: '电影', children: makeMovieTestGenres() },
  { id: 'tv', label: '电视剧', children: ['剧情', '喜剧', '爱情', '悬疑', '科幻', '动作'].map((label) => ({ id: `tv-${label}`, label, source: 'default' })) },
  { id: 'anime', label: '动漫', children: ['热血', '奇幻', '冒险', '治愈', '喜剧', '科幻'].map((label) => ({ id: `anime-${label}`, label, source: 'default' })) },
  { id: 'novel', label: '小说', children: ['科幻', '悬疑', '奇幻', '言情', '历史', '文学'].map((label) => ({ id: `novel-${label}`, label, source: 'default' })) },
]

function loadCategorySettings() {
  try {
    const saved = JSON.parse(localStorage.getItem('movie-category-settings'))
    if (!Array.isArray(saved) || !saved.length) return defaultCategorySettings
    return saved.map((category) => category.id === 'movie' && !category.children?.length
      ? { ...category, children: makeMovieTestGenres() }
      : category)
  } catch {
    return defaultCategorySettings
  }
}

const categorySettings = ref(loadCategorySettings())

function movieGenreLabels(records = movieRecords.value) {
  const labels = new Set()
  records.forEach((movie) => {
    movie.genres?.forEach((genre) => {
      const label = typeof genre === 'string' ? genre : genre?.name
      if (label?.trim()) labels.add(label.trim())
    })
    movie.genreIds?.forEach((id) => {
      const label = tmdbMovieGenreLabels[id]
      if (label) labels.add(label)
    })
  })
  return [...labels]
}

function syncMovieCategoriesFromRecords(records = movieRecords.value) {
  const labels = movieGenreLabels(records)
  if (!labels.length) return
  const movieCategory = categorySettings.value.find((category) => category.id === 'movie')
  if (!movieCategory) return
  const onlyTestData = !movieCategory.children.length || movieCategory.children.every((child) => child.id.startsWith('movie-test-'))
  if (!onlyTestData) return
  categorySettings.value = categorySettings.value.map((category) => category.id === 'movie'
    ? {
        ...category,
        children: labels.map((label, index) => ({ id: `movie-data-${index}-${label}`, label, source: 'data' })),
      }
    : category)
}

let watchConfirmTimer
let settingsAutoInputTimer

const movieStats = computed(() => {
  let watched = 0
  let favourite = 0
  const yearSet = new Set<string>()
  for (const movie of movieRecords.value) {
    if (movie.watched) {
      watched += 1
      const y = watchedDateKey(movie).slice(0, 4)
      if (y) yearSet.add(y)
    }
    if (movie.favourite) favourite += 1
  }
  return {
    watched,
    unwatched: movieRecords.value.length - watched,
    favourite,
    watchedYears: [...yearSet].sort().reverse(),
  }
})
const watchedCount = computed(() => movieStats.value.watched)
const favouriteCount = computed(() => movieStats.value.favourite)
const unwatchedCount = computed(() => movieStats.value.unwatched)
const watchedYears = computed(() => movieStats.value.watchedYears)
const existingImportTitleKeys = computed(() => {
  const keys = new Set<string>()
  for (const movie of movieRecords.value) {
    const title = String(movie?.title || '').toLocaleLowerCase('zh-CN').replace(/[\s·:：!！?？,，.。'"“”‘’《》()（）\-—_]/g, '')
    if (title) keys.add(title)
  }
  return keys
})
const displayedTmdbResults = computed(() => tmdbResults.value.slice(0, tmdbVisibleCount.value))
const addWatchedDateLabel = computed(() => addWatchedDate.value ? addWatchedDate.value.replaceAll('-', ' / ') : '选择日期')
const avatarUrlInput = computed({
  get: () => avatarUrl.value.startsWith('data:') ? '' : avatarUrl.value,
  set: (value) => { avatarUrl.value = value },
})
const profileTextColor = computed(() => {
  const hex = profileBackgroundColor.value.replace('#', '')
  const value = Number.parseInt(hex.length === 3 ? hex.split('').map((char) => char + char).join('') : hex, 16)
  const red = (value >> 16) & 255
  const green = (value >> 8) & 255
  const blue = value & 255
  return red * .299 + green * .587 + blue * .114 < 150 ? '#ffffff' : '#202126'
})

function localDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function watchedDateKey(movie) {
  const watchedDate = String(movie?.watchedDate || '')
  if (/^\d{4}-\d{2}-\d{2}$/.test(watchedDate)) return watchedDate

  // Older records did not always store watchedDate. Their record date is the
  // only user-related date we can safely migrate from; never use release date.
  const recordDate = String(movie?.recordDate || '')
  return /^\d{4}-\d{2}-\d{2}$/.test(recordDate) ? recordDate : ''
}

function watchedDateMatchesPeriod(movie, todayKey: string) {
  const dateKey = watchedDateKey(movie)
  if (!dateKey) return false
  if (statPeriod.value === 'year') return dateKey.slice(0, 4) === selectedYear.value
  if (statPeriod.value === 'month') return dateKey.slice(0, 7) === todayKey.slice(0, 7)
  return dateKey === todayKey
}

const filteredMovies = computed(() => {
  const todayKey = localDateKey()
  return movieRecords.value.filter((movie) => {
    if (activeWatchStat.value === 'unwatched') return !movie.watched
    if (!movie.watched) return false
    return watchedDateMatchesPeriod(movie, todayKey)
  })
})
const periodLabel = computed(() => ({ year: `${selectedYear.value} 年`, month: '本月', week: '本周', day: '今天' })[statPeriod.value])
const watchedSubtitle = computed(() => `按${({ year: '年', month: '月', day: '日' })[statPeriod.value]}整理 · 共 ${filteredMovies.value.length} 部`)
const displayedMovies = computed(() => filteredMovies.value.slice(0, homeDisplayLimit.value))
const homePeriodWatchedCount = computed(() => {
  const todayKey = localDateKey()
  let count = 0
  for (const movie of movieRecords.value) {
    if (movie.watched && watchedDateMatchesPeriod(movie, todayKey)) count += 1
  }
  return count
})
const homeAverageRating = computed(() => {
  const scores: number[] = []
  for (const movie of movieRecords.value) {
    const raw = movie.personalRating ?? movie.rating ?? movie.tmdbRating
    const num = Number(raw)
    if (raw != null && raw !== '' && Number.isFinite(num) && num > 0) scores.push(num)
  }
  if (!scores.length) return '--'
  const avg = scores.reduce((sum, val) => sum + val, 0) / scores.length
  return `${avg.toFixed(1)}★`
})
const recentWatchedMovies = computed(() => movieRecords.value.filter((movie) => movie.watched).slice(0, 8))
const recentUnwatchedMovies = computed(() => movieRecords.value.filter((movie) => !movie.watched).slice(0, 8))
const homeTopGenres = computed(() => {
  const ignore = new Set(['电影', '片单导入', '中文清单导入', '手动录入', 'TMDB', 'Bangumi', 'OMDb', '豆瓣'])
  const counts = new Map<string, number>()
  for (const movie of movieRecords.value) {
    const parts = String(movie.meta || '').split('·').map((part) => part.trim()).filter((part) => part && !ignore.has(part))
    for (const part of parts) {
      counts.set(part, (counts.get(part) || 0) + 1)
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([label, count]) => ({ label, count }))
})
const surfaceTransitionName = computed(() => transitionDirection.value === 'forward' ? 'surface-forward' : 'surface-back')
const surfaceTransitionDuration = computed(() => ({ high: 400, medium: 300, low: 200 })[motionIntensity.value])
const settingsTransitionName = computed(() => settingsDirection.value === 'forward' ? 'settings-forward' : 'settings-back')
const surfacePage = computed(() => {
  if (currentPage.value === 'detail') return detailOrigin.value
  // Keep the home surface mounted behind settings. Rebuilding it while the
  // settings shell exits can leave Android WebView showing a transparent frame.
  if (currentPage.value === 'settings') return 'home'
  return currentPage.value
})
const libraryYears = computed(() => [...new Set(movieRecords.value.map((movie) => movie.year))].sort().reverse())
const libraryYearOptions = computed(() => {
  const currentYear = new Date().getFullYear()
  return Array.from({ length: 5 }, (_, index) => currentYear - 2 + index)
})
const libraryMediaTypes = computed(() => categorySettings.value.map((category) => category.label))
const libraryGenres = computed(() => categorySettings.value.find((category) => category.label === libraryMediaType.value)?.children?.map((child) => child.label) || [])
const visibleLibraryGenres = computed(() => ['all', ...libraryGenres.value].slice(0, Math.max(1, libraryTagLimit.value)))
const libraryDateItems = computed(() => Array.from({ length: 31 }, (_, index) => ({ day: index + 1 })))
const activeCategoryLabel = computed(() => {
  if (libraryGenre.value !== 'all') return libraryGenre.value
  if (libraryYear.value !== 'all') return `${libraryYear.value} 年`
  return '全部电影'
})
const libraryStatusTitle = computed(() => ({ all: '全部', watched: '已观看', unwatched: '未观看', favourite: '收藏' })[libraryWatchFilter.value])
const libraryStatusFrames = computed(() => [libraryStatusTitle.value])
const libraryMediaFrames = computed(() => [libraryMediaType.value])
const libraryWatchStates = computed<Array<{ value: 'watched' | 'unwatched'; label: string; count: number }>>(() => [
  { value: 'watched', label: '已看', count: watchedCount.value },
  { value: 'unwatched', label: '未看', count: unwatchedCount.value },
])
const libraryWatchResetVisible = computed(() => libraryWatchFilter.value !== 'all')
const selectedLibraryDate = computed(() => statPeriod.value === 'year' ? String(libraryYearValue.value) : statPeriod.value === 'month' ? `${libraryYearValue.value}-${String(libraryMonthValue.value).padStart(2, '0')}` : `${libraryYearValue.value}-${String(libraryMonthValue.value).padStart(2, '0')}-${String(selectedLibraryDay.value).padStart(2, '0')}`)
const libraryMovies = computed(() => {
  const keyword = libraryQuery.value.trim().toLocaleLowerCase('zh-CN')
  const filtered = movieRecords.value.filter((movie) => {
    const matchesQuery = !keyword || `${movie.title} ${movie.originalTitle} ${movie.meta}`.toLocaleLowerCase('zh-CN').includes(keyword)
    const matchesYear = libraryYear.value === 'all' || movie.year === libraryYear.value
    const matchesGenre = libraryGenre.value === 'all' || movie.meta.split('·').map((genre) => genre.trim()).includes(libraryGenre.value)
    const matchesWatch = libraryWatchFilter.value === 'all' || (libraryWatchFilter.value === 'watched' ? movie.watched : libraryWatchFilter.value === 'unwatched' ? !movie.watched : movie.favourite)
    const matchesMedia = libraryMediaType.value === '电影' || (['动画', '动漫'].includes(libraryMediaType.value) && movie.meta.includes('动画')) || movie.meta.includes(libraryMediaType.value)
    const movieDate = libraryDateBasis.value === 'release' ? (movie.releaseDate || movie.release_date) : (movie.recordDate || movie.watchedDate)
    const matchesDate = !libraryDateFilterActive.value || String(movieDate || '').startsWith(selectedLibraryDate.value)
    return matchesQuery && matchesYear && matchesGenre && matchesWatch && matchesMedia && matchesDate
  })
  return filtered.sort((a, b) => {
    if (libraryWatchFilter.value === 'all' && libraryUnwatchedFirst.value && a.watched !== b.watched) return Number(a.watched) - Number(b.watched)
    if (librarySortBy.value === 'name') return zhCollator.compare(a.title, b.title)
    if (librarySortBy.value === 'rating') return (b.rating ?? -1) - (a.rating ?? -1)
    if (librarySortBy.value === 'personal') return (b.personalRating ?? -1) - (a.personalRating ?? -1)
    const dateA = String(a.releaseDate || a.release_date || a.year || '')
    const dateB = String(b.releaseDate || b.release_date || b.year || '')
    if (dateA !== dateB) return dateB > dateA ? 1 : -1
    return Number(b.id) - Number(a.id)
  })
})

watch(username, (value) => localStorage.setItem('movie-username', value || '用户'))
watch(statPeriod, (value) => localStorage.setItem('movie-stat-period', value))
watch(homeDisplayLimit, (value) => localStorage.setItem('movie-home-limit', String(value)))
watch(viewMode, (value) => localStorage.setItem(HOME_VIEW_MODE_KEY, value))
watch(homeWatchPriority, (value) => localStorage.setItem('movie-home-watch-priority', value))
watch(avatarUrl, (value) => localStorage.setItem('movie-avatar-url', value.trim()))
watch(profileBackgroundColor, (value) => localStorage.setItem('movie-profile-background', value))
watch(avatarRingColor, (value) => localStorage.setItem('movie-avatar-ring', value))
watch(tmdbToken, (value) => localStorage.setItem('movie-tmdb-token', value.trim()))
watch(tmdbApiBase, (value) => localStorage.setItem('movie-tmdb-api-base', value.trim() || TMDB_API_BASE))
watch(tmdbImageBase, (value) => localStorage.setItem('movie-tmdb-image-base', value.trim() || TMDB_IMAGE_BASE))
watch(omdbApiKey, (value) => localStorage.setItem('movie-omdb-key', value.trim()))
watch(doubanProxyBase, (value) => localStorage.setItem('movie-douban-proxy-base', value.trim()))
watch(defaultSearchSource, (value) => {
  localStorage.setItem('cinelog-search-source', value)
  activeSearchSource.value = value
})
watch(sourceOrder, (value) => {
  localStorage.setItem(SOURCE_ORDER_STORAGE_KEY, JSON.stringify(normalizeSourceOrder(value)))
}, { deep: true })
watch(libraryTagLimit, (value) => localStorage.setItem('movie-library-tag-limit', String(value)))
watch(libraryControlsSide, (value) => localStorage.setItem('movie-library-controls-side', value))
watch(librarySortBy, (value) => localStorage.setItem('movie-library-sort', value))
watch(libraryUnwatchedFirst, (value) => localStorage.setItem('movie-library-unwatched-first', String(value)))
watch(libraryDateBasis, (value) => localStorage.setItem('movie-library-date-basis', value))
watch(libraryYearValue, (value) => localStorage.setItem('movie-library-year', String(value)))
watch(libraryMonthValue, (value) => localStorage.setItem('movie-library-month', String(value)))
watch(selectedLibraryDay, (value) => localStorage.setItem('movie-library-day', String(value)))
watch(startupAnimationEnabled, (value) => {
  localStorage.setItem(STARTUP_ANIMATION_ENABLED_KEY, String(value))
})
watch(christmasMode, (value) => {
  localStorage.setItem(CHRISTMAS_MODE_KEY, String(value))
  document.documentElement.classList.toggle('is-christmas', value)
}, { immediate: true })
watch(soundEffectsEnabled, (value) => {
  setSoundEnabled(value)
})
watch(motionIntensity, (value) => localStorage.setItem(MOTION_INTENSITY_KEY, value))
watch(themeMode, (value) => localStorage.setItem(THEME_MODE_KEY, value))
watch(resolvedTheme, (value) => {
  document.documentElement.dataset.theme = value
  document.documentElement.style.colorScheme = value
}, { immediate: true })
systemThemeQuery.addEventListener('change', handleSystemThemeChange)
watch(movieRecords, (value) => {
  if (!movieRecordsReady.value) return
  syncMovieCategoriesFromRecords(value)
  setLocalMovieCount(value.length)
  window.clearTimeout(persistMovieRecordsTimer)
  if (persistMovieRecordsIdle && 'cancelIdleCallback' in window) {
    ;(window as any).cancelIdleCallback(persistMovieRecordsIdle)
    persistMovieRecordsIdle = undefined
  }
  const flushPersist = () => {
    persistMovieRecordsIdle = undefined
    const serialized = JSON.stringify(movieRecords.value)
    setLocalValue(MOVIE_RECORDS_STORAGE_KEY, movieRecords.value, serialized).catch((error) => {
      console.error('电影记录保存到本地数据库失败：', error)
    })
  }
  persistMovieRecordsTimer = window.setTimeout(() => {
    if ('requestIdleCallback' in window) {
      persistMovieRecordsIdle = (window as any).requestIdleCallback(flushPersist, { timeout: 1200 })
    } else {
      flushPersist()
    }
  }, 420)
}, { deep: true })
watch(watchedYears, (years) => {
  if (years.length && !years.includes(selectedYear.value)) selectedYear.value = years[0]
}, { immediate: true })
watch(categorySettings, (value) => {
  window.clearTimeout(persistCategoriesTimer)
  persistCategoriesTimer = window.setTimeout(() => {
    localStorage.setItem('movie-category-settings', JSON.stringify(value))
  }, 240)
}, { deep: true })
watch([detailLayout, hiddenDetailLayout], ([visible, hidden]) => {
  window.clearTimeout(persistLayoutTimer)
  persistLayoutTimer = window.setTimeout(() => {
    localStorage.setItem('movie-detail-layout', JSON.stringify({
      visible: visible.map((item) => item.id),
      hidden: hidden.map((item) => item.id),
    }))
  }, 240)
}, { deep: true })
watch(libraryMediaTypes, (types) => {
  if (!types.includes(libraryMediaType.value)) libraryMediaType.value = types[0] || '电影'
})
watch(libraryMediaType, () => {
  libraryGenre.value = 'all'
})

function setWatchStat(value) {
  if (activeWatchStat.value === value || statusSwitching.value) return
  statusSwitching.value = true
  homeSwapTransition.value = 'card-swap'
  activeWatchStat.value = value
  const switchDuration = ({ high: 220, medium: 170, low: 110 })[motionIntensity.value]
  window.clearTimeout(statusSwitchTimer)
  statusSwitchTimer = window.setTimeout(() => {
    statusSwitching.value = false
  }, switchDuration)
}

function setHomeWatchPriority(value: 'watched' | 'unwatched') {
  homeWatchPriority.value = value
  setWatchStat(value)
}

function toggleViewMode() {
  if (viewModeSwitching.value) return
  viewModeSwitching.value = true
  homeSwapTransition.value = 'drop-swap'
  viewMode.value = viewMode.value === 'cards' ? 'list' : 'cards'
  const switchDuration = ({ high: 240, medium: 180, low: 110 })[motionIntensity.value]
  window.clearTimeout(viewModeSwitchTimer)
  viewModeSwitchTimer = window.setTimeout(() => {
    viewModeSwitching.value = false
    homeSwapTransition.value = 'card-swap'
  }, switchDuration)
}

function openHomeCustomLimit() {
  homeCustomLimitInput.value = String(homeDisplayLimit.value)
  homeCustomLimitOpen.value = true
}

function cancelHomeCustomLimit() {
  homeCustomLimitInput.value = String(homeDisplayLimit.value)
  homeCustomLimitOpen.value = false
}

function saveHomeCustomLimit() {
  const value = Math.min(99, Math.max(1, Math.round(Number(homeCustomLimitInput.value) || homeDisplayLimit.value)))
  homeDisplayLimit.value = value
  homeCustomLimitInput.value = String(value)
  homeCustomLimitOpen.value = false
}

function selectLibraryQuickGenre(genre) {
  if (!libraryTagSuppressClick.value) libraryGenre.value = genre
}

function startLibraryTagHold(event, genre) {
  if (event.button != null && event.button !== 0) return
  const element = event.currentTarget as HTMLElement
  window.clearTimeout(libraryTagHoldTimer)
  pendingLibraryTagHold = { x: event.clientX, y: event.clientY, pointerType: event.pointerType, element }
  element.setPointerCapture?.(event.pointerId)
  libraryTagHoldTimer = window.setTimeout(() => {
    if (!pendingLibraryTagHold) return
    libraryTagDragId.value = genre
    libraryTagSuppressClick.value = true
    navigator.vibrate?.(18)
  }, event.pointerType === 'touch' ? 300 : 350)
}

function cancelLibraryTagHold(event) {
  if (!libraryTagDragId.value && pendingLibraryTagHold) {
    const tolerance = pendingLibraryTagHold.pointerType === 'touch' ? 18 : 8
    if (Math.hypot(event.clientX - pendingLibraryTagHold.x, event.clientY - pendingLibraryTagHold.y) <= tolerance) return
    window.clearTimeout(libraryTagHoldTimer)
    pendingLibraryTagHold = null
  }
}

function moveLibraryTagHold(event) {
  const draggedGenre = libraryTagDragId.value
  if (!draggedGenre) return
  event.preventDefault()
  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest?.('[data-library-tag]') as HTMLElement | null
  const targetGenre = target?.dataset.libraryTag
  if (!targetGenre || targetGenre === draggedGenre) return
  const categories = categorySettings.value.map((category) => ({
    ...category,
    children: category.children.map((child) => ({ ...child })),
  }))
  const category = categories.find((item) => item.label === libraryMediaType.value)
  const from = category?.children.findIndex((child) => child.label === draggedGenre) ?? -1
  const to = category?.children.findIndex((child) => child.label === targetGenre) ?? -1
  if (from < 0 || to < 0) return
  const [moved] = category.children.splice(from, 1)
  category.children.splice(to, 0, moved)
  categorySettings.value = categories
}

function endLibraryTagHold() {
  window.clearTimeout(libraryTagHoldTimer)
  pendingLibraryTagHold = null
  libraryTagDragId.value = ''
  window.setTimeout(() => { libraryTagSuppressClick.value = false }, 80)
}

function resetDetailLayout() {
  detailLayout.value = defaultDetailLayout.map((item) => ({ ...item }))
  hiddenDetailLayout.value = []
}

onBeforeUnmount(() => {
  window.clearTimeout(libraryTagHoldTimer)
  window.clearTimeout(startupAnimationTimer)
  window.clearTimeout(themeSwitchTimer)
  window.clearTimeout(viewModeSwitchTimer)
  window.clearTimeout(statusSwitchTimer)
  window.clearTimeout(settingsAutoInputTimer)
  window.clearTimeout(persistMovieRecordsTimer)
  window.clearTimeout(persistCategoriesTimer)
  window.clearTimeout(persistLayoutTimer)
  if (persistMovieRecordsIdle && 'cancelIdleCallback' in window) {
    ;(window as any).cancelIdleCallback(persistMovieRecordsIdle)
  }
  document.documentElement.classList.remove('theme-transitioning')
  systemThemeQuery.removeEventListener('change', handleSystemThemeChange)
  reducedMotionQuery.removeEventListener('change', handleReducedMotionChange)
  nativeBackListener?.remove()
})

onMounted(async () => {
  if (!Capacitor.isNativePlatform()) return
  nativeBackListener = await CapacitorApp.addListener('backButton', () => {
    if (!navigateBackOneLevel()) CapacitorApp.exitApp()
  })
})

function celebrateWatchedMovie(movie: Movie | null | undefined) {
  if (!movie) return
  watchedCelebrationKey.value += 1
  watchedCelebrationMovie.value = movie
}

function closeWatchedCelebration() {
  watchedCelebrationMovie.value = null
}

function rateCelebratedMovie() {
  const movie = watchedCelebrationMovie.value
  watchedCelebrationMovie.value = null
  if (!movie) return
  if (currentPage.value !== 'detail' || selectedMovie.value?.id !== movie.id) {
    openDetail(movie)
  }
  nextTick(() => {
    window.setTimeout(() => {
      movieDetail.value?.openRecordEditor?.()
    }, 120)
  })
}

function markWatched(payload) {
  const id = typeof payload === 'object' ? payload.id : payload
  const movie = movieRecords.value.find((item) => item.id === id)
  const wasWatched = Boolean(movie?.watched)
  if (movie) {
    movie.watched = true
    if (!movie.watchedDate) movie.watchedDate = localDateKey()
    if (!wasWatched) celebrateWatchedMovie(movie)
  }
}

function showHomeWatchNotice(movie) {
  pushNotice(homeNotices, { title: '再点一次确认', message: `将《${movie.title}》设为已观看`, tone: 'warning' }, NOTICE_DURATION)
}

function openDetail(movie) {
  detailPreviewStack.value = []
  previewSaveOpen.value = false
  selectedMovie.value = movie
  detailOrigin.value = currentPage.value
  detailEntry.value = 'home'
  currentPage.value = 'detail'
  ensureTmdbDetails(movie)
}

function setLibraryWatchFilter(value: 'watched' | 'unwatched' | 'favourite') {
  libraryWatchFilter.value = value
  expandedLibraryId.value = null
}

function resetLibraryWatchFilter() {
  libraryWatchFilter.value = 'all'
  expandedLibraryId.value = null
}

function resetLibraryDate() {
  const today = new Date()
  libraryYearValue.value = today.getFullYear()
  libraryMonthValue.value = today.getMonth() + 1
  selectedLibraryDay.value = today.getDate()
  libraryDateFilterActive.value = false
  libraryDateExpanded.value = false
  expandedLibraryId.value = null
}

function syncLibraryDateToRecord(record) {
  const preferredDate = libraryDateBasis.value === 'release'
    ? (record.releaseDate || record.release_date || record.recordDate)
    : (record.recordDate || record.watchedDate)
  const match = String(preferredDate || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return
  libraryYearValue.value = Number(match[1])
  libraryMonthValue.value = Number(match[2])
  selectedLibraryDay.value = Number(match[3])
}

function prependMovieRecords(records) {
  if (!records.length) return
  movieRecords.value = [...records, ...movieRecords.value]
  syncLibraryDateToRecord(records[0])
  if (records[0].watched) selectedYear.value = watchedDateKey(records[0]).slice(0, 4) || selectedYear.value
}

function openDetailFromPoster(movie: Movie, source: Element | null) {
  detailPreviewStack.value = []
  previewSaveOpen.value = false
  const poster = source?.querySelector?.('.library-poster, .movie-list-poster')
  const posterRect = poster?.getBoundingClientRect()
  const phoneRect = phoneShell.value?.getBoundingClientRect()
  detailOrigin.value = currentPage.value
  detailEntry.value = 'list'

  if (!posterRect || !phoneRect) {
    selectedMovie.value = movie
    currentPage.value = 'detail'
    ensureTmdbDetails(movie)
    return
  }

  posterFlight.value = {
    movie,
    left: posterRect.left - phoneRect.left,
    top: posterRect.top - phoneRect.top,
    width: posterRect.width,
    height: posterRect.height,
  }
  selectedMovie.value = movie
  currentPage.value = 'detail'
  ensureTmdbDetails(movie)
  window.setTimeout(() => { posterFlight.value = null }, motionIntensity.value === 'high' ? 380 : 420)
}

function openLibraryDetail(movie: Movie) {
  detailPreviewStack.value = []
  previewSaveOpen.value = false
  posterFlight.value = null
  detailOrigin.value = 'library'
  detailEntry.value = 'library'
  selectedMovie.value = movie
  currentPage.value = 'detail'
  ensureTmdbDetails(movie)
}

function openHomeListDetail(payload) {
  if (motionIntensity.value === 'low') {
    posterFlight.value = null
    openDetail(payload.movie)
    return
  }
  openDetailFromPoster(payload.movie, payload.source)
}

function closeDetail() {
  if (previewSaveOpen.value) {
    previewSaveOpen.value = false
    addDatePickerOpen.value = false
    return
  }
  const previousPreview = detailPreviewStack.value.pop()
  if (previousPreview) {
    selectedMovie.value = previousPreview.movie
    detailEntry.value = previousPreview.entry
    return
  }
  transitionDirection.value = detailOrigin.value === 'home' ? 'back' : 'forward'
  currentPage.value = detailOrigin.value
  selectedMovie.value = null
}

function navigateBackOneLevel() {
  if (showStartupAnimation.value) {
    completeStartupAnimation()
    return true
  }
  if (watchedCelebrationMovie.value) {
    watchedCelebrationMovie.value = null
    return true
  }
  if (quickViewMovie.value) {
    quickViewMovie.value = null
    return true
  }
  if (gachaDrawOpen.value) {
    gachaDrawOpen.value = false
    return true
  }
  if (appUpdateOpen.value) {
    appUpdateOpen.value = false
    return true
  }
  if (addDatePickerOpen.value) {
    addDatePickerOpen.value = false
    return true
  }
  if (selectedTmdbResult.value) {
    selectedTmdbResult.value = null
    return true
  }
  if (addOpen.value) {
    closeRecordSheet()
    return true
  }
  if (categoryOpen.value) {
    categoryOpen.value = false
    return true
  }
  if (currentPage.value === 'detail') {
    movieDetail.value?.handleBackNavigation?.()
    return true
  }
  if (currentPage.value === 'settings') {
    backFromSettings()
    return true
  }
  if (libraryDateExpanded.value || libraryMediaMenuOpen.value) {
    libraryDateExpanded.value = false
    libraryMediaMenuOpen.value = false
    return true
  }
  if (currentPage.value === 'library') {
    showHome()
    return true
  }
  return false
}

function openSettings(section = 'hub') {
  settingsDirection.value = 'forward'
  settingsSection.value = section
  currentPage.value = 'settings'
}

function openSettingsSection(section) {
  settingsDirection.value = 'forward'
  settingsSection.value = section
}

function backFromSettings() {
  if (settingsSection.value !== 'hub') {
    settingsDirection.value = 'back'
    settingsSection.value = 'hub'
    return
  }
  transitionDirection.value = 'back'
  currentPage.value = 'home'
}

function handlePhoneClick(event: MouseEvent) {
  if (currentPage.value !== 'settings' || ['hub', 'profile', 'categories', 'detail-layout'].includes(settingsSection.value)) return
  const target = (event.target as HTMLElement | null)?.closest?.('button') as HTMLButtonElement | null
  if (!target || target.disabled || target.classList.contains('selected')) return
  if (target.closest('.period-options,.tag-limit-options,.library-side-options,.library-sort-options,.library-priority-options,.category-options,.category-parent-list,.network-options,.motion-intensity-options,.profile-color-palette')) {
    window.setTimeout(() => showSettingsAutoSaved(), 90)
  }
}

function showSettingsAutoSaved(message = '更改已写入当前设备') {
  pushNotice(settingsNotices, { title: '设置已自动保存', message, tone: 'success' }, NOTICE_DURATION)
}

function handleSettingsAutoInput(event: Event) {
  const target = event.target as HTMLInputElement | null
  if (!target?.matches?.('[data-auto-save]')) return
  const label = target.closest('.settings-group')?.querySelector('label')?.textContent?.trim()
  window.clearTimeout(settingsAutoInputTimer)
  settingsAutoInputTimer = window.setTimeout(() => {
    showSettingsAutoSaved(label ? `${label}已自动保存` : '输入内容已自动保存')
  }, 720)
}

function resetDetailLayoutWithNotice() {
  resetDetailLayout()
  showSettingsAutoSaved('详情布局已恢复默认顺序')
}

function chooseYear(year) {
  selectedYear.value = year
  yearMenuOpen.value = false
}

function selectLibraryMediaType(type: string) {
  if (libraryMediaType.value === type) {
    libraryMediaMenuOpen.value = false
    return
  }
  if (previewSaveOpen.value) {
    previewSaveOpen.value = false
    return true
  }
  libraryMediaType.value = type
  const closeDelay = ({ high: 300, medium: 220, low: 110 })[motionIntensity.value]
  window.setTimeout(() => {
    libraryMediaMenuOpen.value = false
  }, closeDelay)
}

async function testTmdbConnection(source: MediaSourceId = 'tmdb') {
  sourceTestTarget.value = source
  tmdbTestState.value = 'testing'
  tmdbTestMessage.value = `正在测试 ${MEDIA_SOURCES.find((item) => item.id === source)?.label || source} 连接…`
  const result = await testMediaSourceConnection(source, mediaSourceConfig.value)
  tmdbTestState.value = result.ok ? 'success' : 'error'
  tmdbTestMessage.value = result.message
}

function resetTmdbEndpoints() {
  tmdbApiBase.value = TMDB_API_BASE
  tmdbImageBase.value = TMDB_IMAGE_BASE
  showSettingsAutoSaved('已恢复 TMDB 官方服务地址')
}

function moveSourceOrder(sourceId: MediaSourceId, delta: -1 | 1) {
  const list = [...sourceOrder.value]
  const index = list.indexOf(sourceId)
  const target = index + delta
  if (index < 0 || target < 0 || target >= list.length) return
  const [moved] = list.splice(index, 1)
  list.splice(target, 0, moved)
  sourceOrder.value = list
  showSettingsAutoSaved(`检索顺序已更新：${list.map((id) => MEDIA_SOURCES.find((item) => item.id === id)?.shortLabel || id).join(' → ')}`)
}

function resetSourceOrder() {
  sourceOrder.value = [...AUTO_SOURCE_ORDER]
  showSettingsAutoSaved('已恢复系统默认检索顺序')
}

function selectSearchSource(source: SearchSourceMode) {
  sourcePickerOpen.value = false
  if (activeSearchSource.value === source) return
  activeSearchSource.value = source
  tmdbResults.value = []
  tmdbSearchState.value = 'idle'
  tmdbSearchMessage.value = ''
  tmdbSearchLastQuery.value = ''
  selectedTmdbResult.value = null
  if (tmdbQuery.value.trim()) searchTmdb()
}

function tmdbRequest(url, params = {}) {
  const credential = tmdbToken.value.trim().replace(/^Bearer\s+/i, '').replace(/^['"]|['"]$/g, '').trim()
  const search = new URLSearchParams(params)
  const headers: Record<string, string> = { accept: 'application/json' }
  if (credential.startsWith('eyJ')) headers.Authorization = `Bearer ${credential}`
  else search.set('api_key', credential)
  const separator = url.includes('?') ? '&' : '?'
  return { url: search.toString() ? `${url}${separator}${search}` : url, options: { headers } }
}

async function executeTmdbRequest(request) {
  if (Capacitor.isNativePlatform()) {
    try {
      const response = await Promise.race<HttpResponse>([
        CapacitorHttp.get({
          url: request.url,
          headers: request.options.headers,
          connectTimeout: 10000,
          readTimeout: 15000,
          responseType: 'json',
        }),
        new Promise<HttpResponse>((_, reject) => window.setTimeout(() => reject(new Error('连接超时')), 18000)),
      ])
      return {
        ok: response.status >= 200 && response.status < 300,
        status: response.status,
        json: async () => response.data,
      }
    } catch (error) {
      const message = String(error?.message || error || '')
      if (/timeout|timed out/i.test(message)) throw new Error('连接超时')
      if (/unable to resolve host|unknown host|dns/i.test(message)) throw new Error('手机无法解析 TMDB 域名')
      if (/cleartext/i.test(message)) throw new Error('TMDB 官方服务必须使用 HTTPS')
      throw new Error(message || '手机网络请求失败')
    }
  }

  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 15000)
  try {
    return await fetch(request.url, { ...request.options, signal: controller.signal })
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('连接超时')
    throw error
  } finally {
    window.clearTimeout(timeout)
  }
}

function handleAvatarUpload(event) {
  const file = event.target.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    avatarUploadMessage.value = '请选择图片文件。'
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      const size = 256
      const side = Math.min(image.width, image.height)
      const offsetX = (image.width - side) / 2
      const offsetY = (image.height - side) / 2
      canvas.width = size
      canvas.height = size
      canvas.getContext('2d').drawImage(image, offsetX, offsetY, side, side, 0, 0, size, size)
      avatarUrl.value = canvas.toDataURL('image/jpeg', .86)
      avatarUploadMessage.value = `${file.name} · 已保存到当前浏览器`
      showSettingsAutoSaved('本地头像已自动保存')
    }
    if (typeof reader.result === 'string') image.src = reader.result
  }
  reader.readAsDataURL(file)
}

function openProfileColorPicker(type) {
  if (activeProfileColor.value === type) {
    activeProfileColor.value = null
    return
  }
  activeProfileColor.value = type
  pendingProfileColor.value = type === 'background' ? profileBackgroundColor.value : avatarRingColor.value
}

function confirmProfileColor() {
  if (activeProfileColor.value === 'background') profileBackgroundColor.value = pendingProfileColor.value
  if (activeProfileColor.value === 'ring') avatarRingColor.value = pendingProfileColor.value
  activeProfileColor.value = null
  showSettingsAutoSaved('个人资料颜色已自动保存')
}

function showHome() {
  if (currentPage.value === 'home') return
  playTap()
  libraryDateExpanded.value = false
  libraryMediaMenuOpen.value = false
  transitionDirection.value = 'back'
  activeTab.value = 'home'
  currentPage.value = 'home'
}

function showLibrary() {
  if (currentPage.value === 'library') return
  playTap()
  transitionDirection.value = 'forward'
  activeTab.value = 'list'
  currentPage.value = 'library'
}

function openLibraryWithFilter(payload: { filter?: 'all' | 'watched' | 'unwatched' | 'favourite'; genre?: string } = {}) {
  libraryWatchFilter.value = payload.filter || 'all'
  libraryGenre.value = payload.genre || 'all'
  expandedLibraryId.value = null
  showLibrary()
}

function dismissLibraryPopovers(event) {
  if (libraryDateExpanded.value && !event.target.closest('.date-dock')) libraryDateExpanded.value = false
  if (libraryMediaMenuOpen.value && !event.target.closest('.library-media-switch')) libraryMediaMenuOpen.value = false
}

function libraryPosterSrc(movie) {
  const path = movie.posterUrl || movie.poster_path || movie.backdropUrl || movie.backdrop_path
  if (path) {
    return path.startsWith('http') ? path : `${tmdbImageBase.value.trim().replace(/\/$/, '')}/w185${path}`
  }
  return movie.poster === 'demon' ? cinematicAnimeCollage : ''
}

function libraryMovieScore(movie) {
  const val = movie.personalRating ?? movie.rating ?? movie.tmdbRating
  if (val == null || val === '' || Number(val) <= 0) return null
  return Number(val).toFixed(1).replace(/\.0$/, '')
}

function posterFlightStyle(movie) {
  const path = movie.backdropUrl || movie.posterUrl || movie.backdrop_path || movie.poster_path
  if (path) {
    if (path.startsWith('http')) return { backgroundImage: `url(${path})` }
    const base = tmdbImageBase.value.trim().replace(/\/$/, '')
    return { backgroundImage: `url(${base}/w500${path})` }
  }
  return movie.poster === 'demon' ? { backgroundImage: `url(${cinematicAnimeCollage})` } : undefined
}

function movieTone(movie) {
  return ({ pop: '#5c9fb3', demon: '#b66632', crayon: '#d0ae64', coco: '#8e659d' })[movie.poster] || '#7c8796'
}

function markLibraryWatched(movie) {
  if (movie.watched || markingWatched.value.includes(movie.id)) return
  if (armedWatched.value !== movie.id) {
    armedWatched.value = movie.id
    playStampArm()
    window.clearTimeout(watchConfirmTimer)
    watchConfirmTimer = window.setTimeout(() => {
      armedWatched.value = null
    }, 2600)
    return
  }
  window.clearTimeout(watchConfirmTimer)
  armedWatched.value = null
  markingWatched.value = [...markingWatched.value, movie.id]
  window.setTimeout(() => {
    const wasWatched = Boolean(movie.watched)
    movie.watched = true
    if (!movie.watchedDate) movie.watchedDate = localDateKey()
    markingWatched.value = markingWatched.value.filter((id) => id !== movie.id)
    if (!wasWatched) celebrateWatchedMovie(movie)
  }, 340)
}

function toggleLibraryWatchStatus(movie) {
  const wasWatched = Boolean(movie.watched)
  movie.watched = !movie.watched
  if (movie.watched && !movie.watchedDate) movie.watchedDate = localDateKey()
  armedWatched.value = null
  if (!wasWatched && movie.watched) {
    celebrateWatchedMovie(movie)
  } else {
    pushNotice(libraryNotices, {
      title: '已设为未观看',
      message: `《${movie.title}》的观看状态已更新`,
      tone: 'success',
    }, NOTICE_DURATION)
  }
}

function toggleLibraryMovie(id) {
  expandedLibraryId.value = expandedLibraryId.value === id ? null : id
}

async function toggleLibrarySearch() {
  librarySearchOpen.value = !librarySearchOpen.value
  if (librarySearchOpen.value) {
    await nextTick()
    librarySearchInput.value?.focus()
  } else {
    libraryQuery.value = ''
  }
}

function closeRecordSheet() {
  if (recordClosing.value) return
  playPopupClose()
  recordClosing.value = true
  addModeMenuOpen.value = false
  sourcePickerOpen.value = false
  window.setTimeout(() => {
    addOpen.value = false
    recordExpanded.value = false
    recordContentReady.value = false
    selectedTmdbResult.value = null
    recordNotices.value = []
    recordMode.value = 'search'
    recordClosing.value = false
  }, 200)
}

function openTmdbSettingsFromRecord() {
  closeRecordSheet()
  window.setTimeout(() => openSettings('tmdb'), 220)
}

function openAddSheet(mode: 'search' | 'manual' | 'import' = 'search') {
  playPopupOpen()
  recordMode.value = mode
  activeSearchSource.value = defaultSearchSource.value
  addModeMenuOpen.value = false
  sourcePickerOpen.value = false
  recordExpanded.value = true
  recordContentReady.value = true
  addOpen.value = true
}

function startRecord() {
  recordMode.value = 'search'
  activeSearchSource.value = defaultSearchSource.value
  addModeMenuOpen.value = false
  sourcePickerOpen.value = false
  recordExpanded.value = true
  recordContentReady.value = true
}

function startManualRecord() {
  recordMode.value = 'manual'
  addModeMenuOpen.value = false
  sourcePickerOpen.value = false
  recordExpanded.value = true
  recordContentReady.value = true
}

function startImport() {
  recordMode.value = 'import'
  addModeMenuOpen.value = false
  sourcePickerOpen.value = false
  recordExpanded.value = true
  recordContentReady.value = true
}

function handleManualMovieSave(movie: Movie) {
  prependMovieRecords([movie])
  activeWatchStat.value = movie.watched ? 'watched' : 'unwatched'
  playSuccessChime()
  showRecordNotice('添加成功', `《${movie.title}》已保存到本地片库。`)
}

function handleImportConfirm(payload: { records: Movie[]; skipped: number; categoryLabel: string }) {
  const { records, skipped, categoryLabel } = payload
  if (records.length) {
    prependMovieRecords(records)
    playSuccessChime()
    const watchedAdded = records.filter((r) => r.watched).length
    activeWatchStat.value = watchedAdded >= records.length - watchedAdded ? 'watched' : 'unwatched'
    closeRecordSheet()
    pushNotice(
      currentPage.value === 'library' ? libraryNotices : homeNotices,
      {
        title: `成功导入 ${records.length} 部影片`,
        message: skipped ? `已跳过 ${skipped} 部重复片名，归入「${categoryLabel}」。` : `已全部写入本地片库（${categoryLabel}）。`,
        tone: 'success',
      },
      RECORD_NOTICE_DURATION,
    )
  } else {
    showRecordNotice('无需重复导入', '待导入片名均已在片库中。', 'warning')
  }
}

function tmdbPoster(result, size = 'w185') {
  if (result?.posterUrl) return result.posterUrl
  if (!result?.poster_path) return ''
  return `${tmdbImageBase.value.trim().replace(/\/$/, '')}/${size}${result.poster_path}`
}

async function searchTmdb({ refresh = false } = {}) {
  const query = (refresh ? tmdbSearchLastQuery.value : tmdbQuery.value).trim()
  if (!query) return
  if (activeSourceNeedsKey.value) {
    tmdbSearchState.value = 'error'
    tmdbSearchMessage.value = activeSearchSource.value === 'omdb'
      ? '请先在数据源设置中填写 OMDb API Key，或直接切换免 Key 直连的 Bangumi。'
      : '请先在数据源设置中填写 TMDB API 密钥，或直接切换免 Key 直连的 Bangumi。'
    return
  }
  tmdbSearchState.value = refresh ? 'success' : 'loading'
  tmdbRefreshing.value = refresh
  tmdbSearchMessage.value = ''
  selectedTmdbResult.value = null
  tmdbSearchLastQuery.value = query
  try {
    if (activeSearchSource.value === 'auto') {
      const data = await searchMediaAuto(query, mediaSourceConfig.value, 1, sourceOrder.value)
      resolvedSearchSource.value = data.resolvedSource
      tmdbResults.value = data.results || []
      tmdbVisibleCount.value = 10
      tmdbLoadArmed.value = false
      tmdbPage.value = data.page || 1
      tmdbTotalPages.value = data.totalPages || 1
      tmdbTotalResults.value = data.totalResults ?? tmdbResults.value.length
      tmdbSearchState.value = 'success'
    } else {
      const data = await searchMediaBySource(activeSearchSource.value, query, mediaSourceConfig.value, 1)
      resolvedSearchSource.value = activeSearchSource.value
      tmdbResults.value = data.results || []
      tmdbVisibleCount.value = 10
      tmdbLoadArmed.value = false
      tmdbPage.value = data.page || 1
      tmdbTotalPages.value = data.totalPages || 1
      tmdbTotalResults.value = data.totalResults ?? tmdbResults.value.length
      tmdbSearchState.value = 'success'
    }
  } catch (error: any) {
    tmdbResults.value = []
    tmdbSearchState.value = 'error'
    tmdbSearchMessage.value = `搜索失败（${error?.message || error}）`
  } finally {
    tmdbRefreshing.value = false
    tmdbRefreshPull.value = 0
  }
}

async function loadMoreTmdb() {
  if (tmdbLoadingMore.value || tmdbSearchState.value !== 'success' || tmdbVisibleCount.value >= tmdbTotalResults.value) return
  tmdbLoadingMore.value = true
  try {
    if (tmdbVisibleCount.value < tmdbResults.value.length) {
      tmdbVisibleCount.value = Math.min(tmdbVisibleCount.value + 10, tmdbResults.value.length, tmdbTotalResults.value)
      return
    }
    if (tmdbPage.value >= tmdbTotalPages.value) return
    const nextPage = tmdbPage.value + 1
    const sourceForPage = activeSearchSource.value === 'auto' ? resolvedSearchSource.value : activeSearchSource.value
    const data = await searchMediaBySource(sourceForPage, tmdbSearchLastQuery.value, mediaSourceConfig.value, nextPage)
    const existingIds = new Set(tmdbResults.value.map((item) => item.id))
    tmdbResults.value = [...tmdbResults.value, ...(data.results || []).filter((item) => !existingIds.has(item.id))]
    tmdbPage.value = nextPage
    tmdbVisibleCount.value = Math.min(tmdbVisibleCount.value + 10, tmdbResults.value.length, tmdbTotalResults.value)
  } catch (error: any) {
    tmdbSearchMessage.value = `加载更多失败（${error?.message || error}），请稍后重试。`
  } finally {
    tmdbLoadingMore.value = false
  }
}

function handleTmdbScroll(event) {
  const target = event.currentTarget
  if (tmdbLoadArmed.value && target.scrollHeight - target.scrollTop - target.clientHeight < 70) {
    tmdbLoadArmed.value = false
    loadMoreTmdb()
  }
}

function armTmdbLoad(event) {
  if (event.deltaY === undefined || event.deltaY > 0) tmdbLoadArmed.value = true
}

function startTmdbPull(event) {
  if (event.currentTarget.scrollTop > 0 || tmdbRefreshing.value) return
  tmdbPullStart.value = event.touches?.[0]?.clientY ?? event.clientY
}

function moveTmdbPull(event) {
  if (event.currentTarget.scrollTop > 0) {
    tmdbLoadArmed.value = true
    return
  }
  if (tmdbPullStart.value === null) return
  const clientY = event.touches?.[0]?.clientY ?? event.clientY
  tmdbRefreshPull.value = Math.min(72, Math.max(0, (clientY - tmdbPullStart.value) * .42))
}

function endTmdbPull() {
  const shouldRefresh = tmdbRefreshPull.value >= 48
  tmdbPullStart.value = null
  if (shouldRefresh) searchTmdb({ refresh: true })
  else tmdbRefreshPull.value = 0
}

function resetTmdbSearch() {
  tmdbQuery.value = ''
  tmdbResults.value = []
  tmdbSearchState.value = 'idle'
  tmdbSearchMessage.value = ''
  tmdbSearchLastQuery.value = ''
  tmdbPage.value = 0
  tmdbTotalPages.value = 0
  tmdbTotalResults.value = 0
  tmdbVisibleCount.value = 10
  tmdbLoadArmed.value = false
  selectedTmdbResult.value = null
}

function showRecordNotice(title, message, type = 'success') {
  pushNotice(recordNotices, { title, message, type }, RECORD_NOTICE_DURATION)
}

function resetAddForm() {
  addMediaType.value = '电影'
  addMediaMenuOpen.value = false
  addWatched.value = false
  addWatchedDate.value = new Date().toISOString().slice(0, 10)
  addDatePickerOpen.value = false
  addRating.value = 0
  addReview.value = ''
  overviewExpanded.value = false
}

function viewTmdbResult(result) {
  if (selectedTmdbResult.value?.id === result.id) {
    selectedTmdbResult.value = null
    return
  }
  selectedTmdbResult.value = result
  resetAddForm()
}

function openTmdbPreview(source) {
  const tmdbId = Number(source?.tmdbId ?? source?.id)
  if (!selectedMovie.value || !Number.isFinite(tmdbId) || tmdbId <= 0 || Number(selectedMovie.value.tmdbId) === tmdbId) return
  detailPreviewStack.value.push({ movie: selectedMovie.value, entry: detailEntry.value })
  const releaseDate = source.release_date || source.releaseDate || ''
  const preview: Movie = {
    id: `preview-tmdb-${tmdbId}-${Date.now()}`,
    tmdbId,
    title: source.title || source.original_title || '未命名影片',
    originalTitle: source.original_title || source.originalTitle || source.title || '',
    original_title: source.original_title || source.originalTitle || source.title || '',
    year: source.year || releaseDate.slice(0, 4) || '待定',
    releaseDate,
    release_date: releaseDate,
    watched: false,
    poster: 'tmdb',
    poster_path: source.poster_path || null,
    backdrop_path: source.backdrop_path || null,
    overview: source.overview || '',
    tmdbRating: source.vote_average ?? source.tmdbRating ?? null,
    tmdbVoteCount: source.vote_count ?? source.tmdbVoteCount ?? 0,
    vote_average: source.vote_average ?? source.tmdbRating ?? null,
    vote_count: source.vote_count ?? source.tmdbVoteCount ?? 0,
    genre_ids: source.genre_ids || [],
    original_language: source.original_language || '',
    previewOnly: true,
    detailState: 'idle',
  }
  selectedMovie.value = preview
  detailEntry.value = 'preview'
  currentPage.value = 'detail'
  ensureTmdbDetails(preview, { compact: true })
}

function openPreviewSaveDialog() {
  if (!previewAddResult.value) return
  resetAddForm()
  previewSaveOpen.value = true
}

function closePreviewSaveDialog() {
  previewSaveOpen.value = false
  addDatePickerOpen.value = false
}

function savePreviewMovie() {
  if (!previewAddResult.value) return
  const savedMovie = addTmdbMovie(previewAddResult.value)
  if (!savedMovie) return
  const firstEntry = detailPreviewStack.value[0]?.entry || 'home'
  detailPreviewStack.value = []
  previewSaveOpen.value = false
  addDatePickerOpen.value = false
  selectedMovie.value = savedMovie
  detailEntry.value = firstEntry
  ensureTmdbDetails(savedMovie)
}

function chooseAddMediaType(type) {
  addMediaType.value = type
  addMediaMenuOpen.value = false
}

function toggleWatchedDatePicker() {
  addDatePickerOpen.value = !addDatePickerOpen.value
  if (addDatePickerOpen.value) addMediaMenuOpen.value = false
}

function handleAddWatchedChange() {
  if (!addWatched.value) addDatePickerOpen.value = false
}

function isSearchResultSaved(result: any) {
  const source: MediaSourceId = result?.source || 'tmdb'
  const externalId = String(result?.externalId ?? result?.id ?? '')
  const recordId = String(result?.id || '').includes('-') ? String(result.id) : `${source}-${externalId}`
  return movieRecords.value.some((movie) => String(movie.id) === recordId)
}

function quickAddSearchResult(result: any) {
  resetAddForm()
  addTmdbMovie(result)
}

function addTmdbMovie(result: UnifiedSearchResult | any) {
  const source: MediaSourceId = result?.source || 'tmdb'
  const externalId = String(result?.externalId ?? result?.id ?? '')
  const recordId = String(result?.id || '').includes('-') ? String(result.id) : `${source}-${externalId}`
  const existingMovie = movieRecords.value.find((movie) => String(movie.id) === recordId)
  if (existingMovie) {
    showRecordNotice('无需重复添加', '这部影片已经在你的记录中了。', 'warning')
    return existingMovie
  }
  const sourceTag = result?.sourceLabel || ({ tmdb: 'TMDB', bangumi: 'Bangumi', douban: '豆瓣', maoyan: '猫眼', omdb: 'OMDb' })[source]
  const genreNames = Array.isArray(result?.genres) && result.genres.length ? result.genres : []
  const movie: Movie = {
    id: recordId,
    source,
    externalId,
    tmdbId: source === 'tmdb' ? Number(externalId) || result.id : undefined,
    title: result.title || result.original_title,
    originalTitle: result.original_title || result.title,
    meta: genreNames.length ? genreNames.slice(0, 3).join(' · ') : `${sourceTag} · ${addMediaType.value}`,
    genres: genreNames.map((name: string) => ({ name })),
    year: result.year || result.release_date?.slice(0, 4) || '待定',
    rating: addWatched.value && addRating.value ? addRating.value : null,
    personalRating: addWatched.value && addRating.value ? addRating.value : null,
    tmdbRating: result.vote_average ? Number(Number(result.vote_average).toFixed(1)) : null,
    tmdbVoteCount: result.vote_count || 0,
    releaseDate: result.release_date || '',
    originalLanguage: result.original_language || '',
    genreIds: result.genre_ids || [],
    watched: addWatched.value,
    watchedDate: addWatched.value ? addWatchedDate.value : '',
    recordDate: new Date().toISOString().slice(0, 10),
    poster: source,
    posterText: result.title || result.original_title,
    poster_path: result.poster_path || null,
    backdrop_path: result.backdrop_path || null,
    posterUrl: result.posterUrl || '',
    backdropUrl: result.backdropUrl || result.posterUrl || '',
    overview: result.overview || '暂无剧情简介。',
    feeling: addWatched.value ? (addReview.value.trim() || '已观看，暂时没有写下评价。') : '刚刚加入待看清单。',
  }
  prependMovieRecords([movie])
  activeWatchStat.value = addWatched.value ? 'watched' : 'unwatched'
  selectedTmdbResult.value = null
  playSuccessChime()
  showRecordNotice('添加成功', `《${result.title || result.original_title}》已加入${addWatched.value ? '已观看' : '未观看'}。`)
  return movie
}

async function ensureTmdbDetails(movie, options: { compact?: boolean; force?: boolean } = {}) {
  if (!movie || movie.detailState === 'loading') return
  const force = options.force === true
  const movieIdStr = String(movie.id || '')
  const detectedSource: MediaSourceId | 'manual' | 'import' = movie.source
    || (movieIdStr.startsWith('bgm-') ? 'bangumi'
      : movieIdStr.startsWith('omdb-') ? 'omdb'
        : movieIdStr.startsWith('douban-') ? 'douban'
          : movieIdStr.startsWith('maoyan-') ? 'maoyan'
            : (movie.tmdbId || movieIdStr.startsWith('tmdb-')) ? 'tmdb' : 'manual')

  const mergeRichDetail = (detail: Record<string, any>) => {
    // Preserve user's personal fields & title while enriching missing metadata
    const safeDetail = { ...detail }
    if (!safeDetail.posterUrl && movie.posterUrl) delete safeDetail.posterUrl
    if (!safeDetail.backdropUrl && movie.backdropUrl) delete safeDetail.backdropUrl
    if (!safeDetail.overview && movie.overview) delete safeDetail.overview
    Object.assign(movie, safeDetail, {
      detailVersion: 3,
      detailState: 'success',
      detailError: '',
    })
    if (movie.genres?.length) {
      movie.meta = movie.genres.slice(0, 3).map((g) => (typeof g === 'string' ? g : g.name)).join(' · ')
    }
  }

  // Non-TMDB external sources (Douban / Maoyan / Bangumi / OMDb)
  if (detectedSource === 'bangumi' || detectedSource === 'omdb' || detectedSource === 'douban' || detectedSource === 'maoyan') {
    if (!force && movie.detailState === 'success' && movie.detailVersion >= 3) return
    const externalId = String(movie.externalId || movieIdStr.replace(/^(bgm|omdb|douban|maoyan)-/, ''))
    if (!externalId) return
    movie.detailState = 'loading'
    movie.detailError = ''
    try {
      const detail = detectedSource === 'bangumi'
        ? await fetchBangumiDetails(externalId)
        : detectedSource === 'maoyan'
          ? await fetchMaoyanDetails(externalId, doubanProxyBase.value)
          : detectedSource === 'omdb'
            ? await fetchOmdbDetails(externalId, omdbApiKey.value)
            : await fetchDoubanDetails(externalId, doubanProxyBase.value)
      mergeRichDetail(detail)
    } catch (error: any) {
      // Fallback: if original source failed (e.g. CORS/offline), try domestic enrichment by title when forced
      if (force && movie.title) {
        try {
          const fallback = await enrichMovieByTitle(movie.title, movie.year, mediaSourceConfig.value, sourceOrder.value)
          if (fallback) {
            mergeRichDetail(fallback)
            return
          }
        } catch {}
      }
      movie.detailState = 'error'
      movie.detailError = `详细资料加载失败（${error?.message || error}）`
    }
    return
  }

  // Imported / manual / sparse movies without external ID: auto-enrich from domestic sources (Douban -> Maoyan -> Bangumi)
  const rawId = movie?.tmdbId ?? (movieIdStr.startsWith('tmdb-') ? movieIdStr.slice(5) : null)
  if (!rawId) {
    const looksSparse = !movie.cast?.length || !movie.stills?.length || !movie.posterUrl
    if (!force && movie.detailVersion >= 3 && !looksSparse) return
    if (!force && movie.detailState === 'success' && movie.detailVersion >= 3) return
    if (!movie.title) return
    movie.detailState = 'loading'
    movie.detailError = ''
    try {
      const enriched = await enrichMovieByTitle(movie.title, movie.year, mediaSourceConfig.value, sourceOrder.value)
      if (enriched) {
        mergeRichDetail(enriched)
      } else {
        movie.detailVersion = 3
        movie.detailState = 'success'
      }
    } catch (error: any) {
      movie.detailState = 'error'
      movie.detailError = `自动补全失败（${error?.message || error}），可点击重试`
    }
    return
  }

  const compact = options.compact ?? movie?.previewOnly === true
  const expectedDetailVersion = compact ? 1 : 3
  if (!force && movie.detailState === 'success' && movie.detailVersion >= expectedDetailVersion) return
  if (!tmdbToken.value.trim()) {
    // No TMDB key configured -> seamlessly enrich using domestic VPN-free sources!
    movie.detailState = 'loading'
    movie.detailError = ''
    try {
      const enriched = await enrichMovieByTitle(movie.title, movie.year, mediaSourceConfig.value, sourceOrder.value)
      if (enriched) {
        mergeRichDetail(enriched)
        return
      }
    } catch {}
    movie.detailState = 'error'
    movie.detailError = '未配置 TMDB 密钥，已尝试国内源补全；也可在设置切换豆瓣/猫眼/Bangumi。'
    return
  }

  movie.detailState = 'loading'
  movie.detailError = ''
  try {
    const base = tmdbApiBase.value.trim().replace(/\/$/, '')
    const request = tmdbRequest(`${base}/movie/${rawId}`, compact ? {
      language: 'zh-CN',
      append_to_response: 'credits',
    } : {
      language: 'zh-CN',
      append_to_response: 'credits,videos,release_dates,images,keywords',
      include_video_language: 'zh,en,null',
      include_image_language: 'zh,en,null',
    })
    const response = await executeTmdbRequest(request)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const detail = await response.json()
    let collectionDetail = null
    if (!compact && detail.belongs_to_collection?.id) {
      const collectionRequest = tmdbRequest(`${base}/collection/${detail.belongs_to_collection.id}`, { language: 'zh-CN' })
      const collectionResponse = await executeTmdbRequest(collectionRequest)
      if (collectionResponse.ok) collectionDetail = await collectionResponse.json()
    }
    const director = detail.credits?.crew?.find((person) => person.job === 'Director')
    const trailer = detail.videos?.results?.find((video) => video.site === 'YouTube' && video.type === 'Trailer' && video.official)
      || detail.videos?.results?.find((video) => video.site === 'YouTube' && ['Trailer', 'Teaser'].includes(video.type))
    const regionRelease = detail.release_dates?.results?.find((item) => item.iso_3166_1 === 'CN')
      || detail.release_dates?.results?.find((item) => item.iso_3166_1 === 'US')
    const certification = regionRelease?.release_dates?.find((item) => item.certification)?.certification || ''

    Object.assign(movie, {
      tmdbId: detail.id,
      title: detail.title || movie.title,
      originalTitle: detail.original_title || movie.originalTitle,
      original_title: detail.original_title || movie.original_title || movie.originalTitle,
      overview: detail.overview || movie.overview,
      backdrop_path: detail.backdrop_path || movie.backdrop_path,
      poster_path: detail.poster_path || movie.poster_path,
      releaseDate: detail.release_date || movie.releaseDate,
      release_date: detail.release_date || movie.release_date || movie.releaseDate,
      year: detail.release_date?.slice(0, 4) || movie.year,
      runtime: detail.runtime || null,
      genres: detail.genres || [],
      tagline: detail.tagline || '',
      tmdbRating: detail.vote_average ? Number(detail.vote_average.toFixed(1)) : movie.tmdbRating,
      tmdbVoteCount: detail.vote_count || movie.tmdbVoteCount || 0,
      vote_average: detail.vote_average ?? movie.vote_average ?? movie.tmdbRating,
      vote_count: detail.vote_count || movie.vote_count || movie.tmdbVoteCount || 0,
      genre_ids: (detail.genres || []).map((genre) => genre.id).filter(Boolean),
      original_language: detail.original_language || movie.original_language || '',
      popularity: detail.popularity || movie.popularity || 0,
      certification,
      detailVersion: expectedDetailVersion,
      filmInfo: compact ? null : {
        countries: (detail.production_countries || []).map((item) => item.name).filter(Boolean),
        languages: (detail.spoken_languages || []).map((item) => item.name || item.english_name).filter(Boolean),
        originalLanguage: detail.original_language || '',
        status: detail.status || '',
      },
      productionCompanies: compact ? [] : (detail.production_companies || []).slice(0, 6).map((company) => ({ id: company.id, name: company.name, logo_path: company.logo_path, country: company.origin_country })),
      crew: compact ? [] : (detail.credits?.crew || []).filter((person) => ['Director', 'Screenplay', 'Writer', 'Producer', 'Director of Photography', 'Original Music Composer', 'Editor'].includes(person.job)).filter((person, index, list) => list.findIndex((item) => item.id === person.id && item.job === person.job) === index).slice(0, 10).map((person) => ({ id: person.id, name: person.name, role: person.job, profile_path: person.profile_path })),
      keywords: (detail.keywords?.keywords || detail.keywords?.results || []).slice(0, 14).map((keyword) => keyword.name),
      releases: (detail.release_dates?.results || []).filter((region) => region.release_dates?.length).slice(0, 8).map((region) => {
        const release = region.release_dates[0]
        return { country: region.iso_3166_1, date: release.release_date?.slice(0, 10) || '', certification: release.certification || '', type: release.type || 0 }
      }),
      videos: (detail.videos?.results || []).filter((video) => (video.site === 'YouTube' || video.site === 'Vimeo') && video.key).slice(0, 8).map((video) => ({ id: video.id, name: video.name, type: video.type, official: video.official, url: video.site === 'YouTube' ? `https://www.youtube.com/watch?v=${video.key}` : `https://vimeo.com/${video.key}` })),
      posters: (detail.images?.posters || []).slice(0, 10).map((image) => ({ file_path: image.file_path, width: image.width, height: image.height, language: image.iso_639_1 })),
      collection: collectionDetail ? {
        id: collectionDetail.id,
        name: collectionDetail.name,
        overview: collectionDetail.overview,
        poster_path: collectionDetail.poster_path,
        backdrop_path: collectionDetail.backdrop_path,
        parts: (collectionDetail.parts || []).sort((a, b) => String(a.release_date || '').localeCompare(String(b.release_date || ''))).map((part) => ({ id: part.id, title: part.title, original_title: part.original_title, year: part.release_date?.slice(0, 4) || '', release_date: part.release_date || '', poster_path: part.poster_path, backdrop_path: part.backdrop_path, overview: part.overview || '', vote_average: part.vote_average || 0, vote_count: part.vote_count || 0, genre_ids: part.genre_ids || [], original_language: part.original_language || '' })),
      } : null,
      director: director ? { id: director.id, name: director.name, role: '导演', profile_path: director.profile_path } : null,
      cast: (detail.credits?.cast || []).slice(0, compact ? 4 : 8).map((person) => ({
        id: person.id,
        name: person.name,
        role: person.character || '演员',
        profile_path: person.profile_path,
      })),
      trailer: trailer ? { key: trailer.key, name: trailer.name, site: trailer.site } : null,
      stills: (detail.images?.backdrops || []).slice(0, 8).map((image) => ({
        file_path: image.file_path,
        width: image.width,
        height: image.height,
      })),
      detailState: 'success',
    })
    movie.meta = movie.genres.length ? movie.genres.map((genre) => genre.name).join(' · ') : movie.meta
  } catch (error) {
    movie.detailState = 'error'
    movie.detailError = `详细资料加载失败（${error.message}）`
  }
}

function updateWatched(value) {
  if (!selectedMovie.value || isPreviewDetail.value) return
  const wasWatched = Boolean(selectedMovie.value.watched)
  selectedMovie.value.watched = value
  if (value && !selectedMovie.value.watchedDate) selectedMovie.value.watchedDate = localDateKey()
  if (!wasWatched && value) celebrateWatchedMovie(selectedMovie.value)
}

function updateMovieRecord(record) {
  if (!selectedMovie.value || isPreviewDetail.value) return
  Object.assign(selectedMovie.value, {
    personalRating: record.rating || null,
    rating: record.rating || null,
    watchedDate: record.date || '',
    feeling: record.review?.trim() || '',
    rewatchTag: record.rewatchTag || '',
  })
}

async function requestPersonDetails(person) {
  if (!person?.id || !/^\d+$/.test(String(person.id)) || !tmdbToken.value.trim() || person.detailState === 'loading' || person.detailState === 'success') return
  person.detailState = 'loading'
  try {
    const base = tmdbApiBase.value.trim().replace(/\/$/, '')
    const request = tmdbRequest(`${base}/person/${person.id}`, { language: 'zh-CN', append_to_response: 'movie_credits' })
    const response = await executeTmdbRequest(request)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const detail = await response.json()
    const imageBase = tmdbImageBase.value.trim().replace(/\/$/, '')
    Object.assign(person, {
      biography: detail.biography || '',
      birthday: detail.birthday || '',
      placeOfBirth: detail.place_of_birth || '',
      knownFor: (detail.movie_credits?.cast || []).filter((work) => work.poster_path).sort((a, b) => (b.popularity || 0) - (a.popularity || 0)).slice(0, 8).map((work) => ({ id: work.id, title: work.title, original_title: work.original_title, year: work.release_date?.slice(0, 4) || '', release_date: work.release_date || '', poster: `${imageBase}/w185${work.poster_path}`, poster_path: work.poster_path, backdrop_path: work.backdrop_path, overview: work.overview || '', vote_average: work.vote_average || 0, vote_count: work.vote_count || 0, genre_ids: work.genre_ids || [], original_language: work.original_language || '' })),
      detailState: 'success',
    })
  } catch (error) {
    person.detailState = 'error'
  }
}

function navigateDetail(direction) {
  if (isPreviewDetail.value) return
  const currentIndex = movieRecords.value.findIndex((movie) => movie.id === selectedMovie.value?.id)
  if (currentIndex < 0 || movieRecords.value.length < 2) return
  const nextIndex = (currentIndex + direction + movieRecords.value.length) % movieRecords.value.length
  selectedMovie.value = movieRecords.value[nextIndex]
  ensureTmdbDetails(selectedMovie.value)
}
</script>

<template>
  <main class="app-shell">
    <Transition name="first-launch-dismiss">
      <section
        v-if="showStartupAnimation"
        class="first-launch-intro"
        role="dialog"
        aria-modal="true"
        aria-label="CineLog 启动动画"
        @click="completeStartupAnimation"
      >
        <div class="first-launch-intro__pixel-grid" aria-hidden="true"></div>
        <div class="first-launch-intro__pixel-cloud" aria-hidden="true">
          <i></i><i></i><i></i><i></i><i></i><i></i>
        </div>
        <div class="first-launch-intro__content">
          <div class="first-launch-intro__mark">
            <span class="first-launch-intro__mark-shadow" aria-hidden="true"></span>
            <span class="first-launch-intro__ticket" aria-hidden="true">
              <span class="first-launch-intro__dots"><i></i><i></i><i></i></span>
              <span class="first-launch-intro__play"></span>
            </span>
            <span class="first-launch-intro__check" aria-hidden="true"><i></i></span>
            <span class="first-launch-intro__burst" aria-hidden="true">
              <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
            </span>
          </div>
          <div class="first-launch-intro__copy">
            <h1>CineLog</h1>
            <p>让每一次观影，都有迹可循</p>
          </div>
          <div class="first-launch-intro__progress" aria-hidden="true"><i></i></div>
        </div>
      </section>
    </Transition>

    <section
      ref="phoneShell"
      class="phone"
      :class="[{ 'phone--detail': currentPage === 'detail', 'is-christmas': christmasMode }, `motion-${motionIntensity}`]"
      :aria-label="currentPage === 'home' ? `${username}的观影记录首页` : currentPage === 'library' ? '电影列表页面' : currentPage === 'detail' ? '电影详情页面' : '个人设置页面'"
      @pointerdown.capture="edgeBackPointerDown"
      @pointermove.capture="edgeBackPointerMove"
      @pointerup.capture="edgeBackPointerUp"
      @pointercancel.capture="cancelEdgeBackGesture"
      @click.capture="handlePhoneClick"
    >
      <ChristmasDecor v-if="christmasMode && (currentPage === 'home' || currentPage === 'library') && !addOpen" :show-snow="currentPage === 'home' && !categoryOpen && !watchedCelebrationMovie && !quickViewMovie && !gachaDrawOpen && !appUpdateOpen" />
      <div class="ambient-orb ambient-orb--one" aria-hidden="true"></div>
      <div class="ambient-orb ambient-orb--two" aria-hidden="true"></div>

      <NoticeStack v-if="addOpen && (currentPage === 'home' || currentPage === 'library')" :notices="recordNotices" placement="record" :motion="motionIntensity" :duration="RECORD_NOTICE_DURATION" closable @dismiss="dismissNotice(recordNotices, $event)" />
      <NoticeStack v-else-if="currentPage === 'home'" :notices="homeNotices" placement="home" :motion="motionIntensity" :duration="NOTICE_DURATION" @dismiss="dismissNotice(homeNotices, $event)" />
      <NoticeStack v-else-if="currentPage === 'library'" :notices="libraryNotices" placement="library" :motion="motionIntensity" :duration="NOTICE_DURATION" @dismiss="dismissNotice(libraryNotices, $event)" />
      <NoticeStack v-else-if="currentPage === 'settings'" :notices="settingsNotices" placement="settings" :motion="motionIntensity" :duration="NOTICE_DURATION" @dismiss="dismissNotice(settingsNotices, $event)" />

      <Transition :name="surfaceTransitionName" :duration="surfaceTransitionDuration">
        <section v-if="surfacePage === 'home'" key="home" class="surface-view home-surface home-surface--board">
        <CozyPixelBackdrop />
        <header class="topbar topbar--board surface-piece" style="--piece-order: 0">
          <div class="welcome-row">
            <div>
              <h1>{{ username }}的观影记录</h1>
              <p class="welcome-subline">
                <span>把看过的故事，留在这里。</span>
                <em v-if="christmasMode" class="xmas-chip"><PixelIcon name="snowflake" :size="11" />圣诞特辑</em>
              </p>
            </div>
            <button class="avatar-button" :style="{ '--avatar-ring': avatarRingColor }" aria-label="打开个人设置" @click="openSettings()">
              <img v-if="avatarUrl" :src="avatarUrl" alt="" />
              <span v-else>{{ username.slice(0, 1) }}</span>
              <svg v-if="christmasMode" class="xmas-santa-hat" viewBox="0 0 16 14" shape-rendering="crispEdges" aria-hidden="true">
                <rect x="6" y="1" width="4" height="2" fill="#e5394d" />
                <rect x="4" y="3" width="7" height="2" fill="#e5394d" />
                <rect x="3" y="5" width="9" height="2" fill="#e5394d" />
                <rect x="2" y="7" width="10" height="2" fill="#ff5a6b" />
                <rect x="11" y="2" width="2" height="2" fill="#e5394d" />
                <rect x="12" y="4" width="3" height="3" fill="#fffdf6" stroke="#231c38" stroke-width="1" />
                <rect x="1" y="9" width="12" height="3" rx="1" fill="#fffdf6" stroke="#231c38" stroke-width="1.2" />
              </svg>
              <svg v-else class="cinema-camera-badge" viewBox="0 0 18 15" shape-rendering="crispEdges" aria-hidden="true">
                <!-- Twin vintage film reels -->
                <rect x="2" y="1" width="5" height="5" fill="#231c38" />
                <rect x="3" y="2" width="3" height="3" fill="#ffd859" />
                <rect x="4" y="3" width="1" height="1" fill="#231c38" />
                <rect x="8" y="1" width="5" height="5" fill="#231c38" />
                <rect x="9" y="2" width="3" height="3" fill="#7bd0ff" />
                <rect x="10" y="3" width="1" height="1" fill="#231c38" />
                <!-- Camera body -->
                <rect x="1" y="6" width="12" height="8" fill="#231c38" />
                <rect x="2" y="7" width="10" height="6" fill="#fffdf6" />
                <rect x="3" y="8" width="5" height="4" fill="#32274a" />
                <rect x="9" y="8" width="2" height="2" fill="#ff5a6b" />
                <rect x="9" y="11" width="2" height="1" fill="#76ebb3" />
                <!-- Projection lens cone -->
                <rect x="13" y="8" width="2" height="4" fill="#231c38" />
                <rect x="15" y="7" width="2" height="6" fill="#231c38" />
                <rect x="14" y="9" width="2" height="2" fill="#ffd859" />
              </svg>
            </button>
          </div>
        </header>

        <HomeTicketBoard
          :movies="displayedMovies"
          :all-movies="movieRecords"
          :recent-watched="recentWatchedMovies"
          :recent-unwatched="recentUnwatchedMovies"
          :active-watch-stat="activeWatchStat"
          :view-mode="viewMode"
          :watched-count="watchedCount"
          :period-watched-count="homePeriodWatchedCount"
          :unwatched-count="unwatchedCount"
          :favourite-count="favouriteCount"
          :top-genres="homeTopGenres"
          :average-rating="homeAverageRating"
          :period-label="periodLabel"
          :stat-period="statPeriod"
          :selected-year="selectedYear"
          :watched-years="watchedYears"
          :database-empty="movieRecordsReady && !movieRecords.length"
          :image-base="tmdbImageBase"
          @set-watch-stat="setWatchStat"
          @toggle-view-mode="toggleViewMode"
          @choose-year="chooseYear"
          @open-quick-view="quickViewMovie = $event"
          @open-detail="openDetail"
          @mark-watched="markWatched"
          @watch-warning="showHomeWatchNotice"
          @open-library="openLibraryWithFilter"
          @open-add="openAddSheet('search')"
          @open-gacha="gachaDrawOpen = true"
        />

        <section v-if="viewMode === 'list'" class="home-board-list surface-piece" style="--piece-order: 2" aria-label="首页影片列表">
          <MovieList
            :key="`list-${activeWatchStat}-${statPeriod}-${selectedYear}`"
            :movies="displayedMovies"
            :database-empty="movieRecordsReady && !movieRecords.length"
            :image-base="tmdbImageBase"
            @open-detail="openHomeListDetail"
            @watch-warning="showHomeWatchNotice"
            @mark-watched="markWatched"
          />
        </section>
        </section>

        <section v-else-if="surfacePage === 'library'" key="library" class="surface-view library-surface" :class="`tools-${libraryControlsSide}`" aria-label="电影列表页面" @click="dismissLibraryPopovers">
          <CozyPixelBackdrop subtle />
          <header class="library-header surface-piece" style="--piece-order: 0">
            <div>
              <h1>
                <RotatingText
                  :texts="libraryMediaFrames"
                  :auto="false"
                  stagger-from="last"
                  :stagger-duration="0.018"
                  split-level-class-name="rotating-title__clip"
                />
                <span class="library-title-separator">·</span>
                <span class="library-title-status" :class="`is-${libraryWatchFilter}`">
                  <RotatingText
                    :texts="libraryStatusFrames"
                    :auto="false"
                    stagger-from="last"
                    :stagger-duration="0.018"
                    split-level-class-name="rotating-title__clip"
                  />
                </span>
              </h1>
            </div>
            <div class="library-header-right">
              <span class="library-count-pill">{{ libraryMovies.length }} 部</span>
              <div class="library-media-switch">
                <button aria-label="切换内容显示" :aria-expanded="libraryMediaMenuOpen" @click="libraryMediaMenuOpen = !libraryMediaMenuOpen"><span>{{ libraryMediaType }}</span><ChevronDown :size="13" /></button>
                <Transition name="media-menu">
                  <div v-if="libraryMediaMenuOpen" class="library-media-menu"><button v-for="type in libraryMediaTypes" :key="type" :class="{ selected: libraryMediaType === type }" @click="selectLibraryMediaType(type)">{{ type }}</button></div>
                </Transition>
              </div>
            </div>
          </header>

          <Transition name="search-reveal">
            <label v-if="librarySearchOpen" class="search-box library-search-reveal surface-piece" style="--piece-order: 1">
              <Search :size="18" stroke-width="2.2" />
              <input ref="librarySearchInput" v-model="libraryQuery" type="text" placeholder="搜索观影记录" aria-label="搜索观影记录" />
              <button v-if="libraryQuery" type="button" class="library-search-clear" aria-label="清空搜索内容" @click.prevent="libraryQuery = ''"><X :size="13" /></button>
              <button type="button" class="library-search-collapse" aria-label="收起搜索" @click.prevent="toggleLibrarySearch">收起</button>
            </label>
          </Transition>

          <div class="library-filter-bar surface-piece" style="--piece-order: 2" role="group" aria-label="片库快捷筛选">
            <div class="library-edge-tools">
              <button class="library-search-chip" :class="{ selected: librarySearchOpen }" aria-label="打开搜索" @click="toggleLibrarySearch"><PixelIcon name="search" :size="14" /></button>
            </div>
            <div class="library-chip-scroll">
              <button v-for="genre in visibleLibraryGenres" :key="genre" :class="{ selected: libraryGenre === genre }" @click="libraryGenre = genre">{{ genre === 'all' ? '全部类型' : genre }}</button>
            </div>
            <button class="category-chip" aria-label="打开更多分类" @click="categoryOpen = true"><small>更多</small><strong>分类</strong><ChevronRight :size="13" /></button>
          </div>

          <div class="library-timeline surface-piece" :class="{ searching: librarySearchOpen }" style="--piece-order: 3">
            <aside class="date-dock" :class="{ expanded: libraryDateExpanded, active: libraryDateFilterActive, 'year-only': statPeriod === 'year' }" aria-label="日期选择">
              <button class="date-dock__toggle" :aria-expanded="libraryDateExpanded" @click="libraryDateExpanded = !libraryDateExpanded"><small>{{ libraryDateFilterActive ? libraryYearValue : '日期' }}</small><strong>{{ libraryDateFilterActive ? (statPeriod === 'year' ? '全年' : statPeriod === 'month' ? `${libraryMonthValue}月` : `${libraryMonthValue}/${selectedLibraryDay}`) : '全部' }}</strong><ChevronRight :size="13" /></button>
              <div class="date-dock__options">
                <div class="date-option-row"><span>年份</span><div><button v-for="year in libraryYearOptions" :key="year" :class="{ selected: libraryYearValue === year }" @click="libraryYearValue = year; libraryDateFilterActive = true">{{ year }}</button></div></div>
                <div v-if="statPeriod !== 'year'" class="date-option-row"><span>月份</span><div><button v-for="month in 12" :key="month" :class="{ selected: libraryMonthValue === month }" @click="libraryMonthValue = month; libraryDateFilterActive = true">{{ month }}月</button></div></div>
                <div v-if="statPeriod === 'day'" class="date-option-row"><span>日期</span><div><button v-for="date in libraryDateItems" :key="date.day" :class="{ selected: selectedLibraryDay === date.day }" @click="selectedLibraryDay = date.day; libraryDateFilterActive = true; libraryDateExpanded = false">{{ date.day }}</button></div></div>
              </div>
              <button type="button" class="date-dock__reset" aria-label="显示全部日期" @click.stop="resetLibraryDate">全部</button>
            </aside>
            <div class="library-status-stack" role="group" aria-label="观看状态筛选">
              <button v-for="state in libraryWatchStates" :key="state.value" class="status-cycle-button status-filter-button" :class="[`is-${state.value}`, { selected: libraryWatchFilter === state.value }]" :aria-label="`只看${state.label}`" :aria-pressed="libraryWatchFilter === state.value" @click="setLibraryWatchFilter(state.value)">
                <span class="status-cycle-content"><small>{{ state.label }}</small><strong>{{ state.count }}</strong></span>
              </button>
              <button class="status-cycle-button library-favourite-button" :class="{ selected: libraryWatchFilter === 'favourite' }" aria-label="只看我的喜欢" :aria-pressed="libraryWatchFilter === 'favourite'" @click="setLibraryWatchFilter('favourite')">
                <span class="status-cycle-content"><small>喜欢</small><strong>{{ favouriteCount }}</strong></span>
                <PixelIcon name="heart" :size="12" />
              </button>
              <Transition name="status-cycle">
                <button v-if="libraryWatchResetVisible" class="library-status-reset" aria-label="重置观看状态筛选" @click="resetLibraryWatchFilter"><RotateCcw :size="13" /><small>重置</small></button>
              </Transition>
            </div>
            <div class="library-list" aria-live="polite">
            <article
              v-for="(movie, index) in libraryMovies"
              :key="movie.id"
              class="library-row"
              :class="[
                movie.favourite ? 'is-favourite' : movie.watched ? 'is-watched' : 'is-unwatched',
                { expanded: expandedLibraryId === movie.id },
              ]"
              :style="{ '--row-order': Math.min(index, 8), '--row-tint': movieTone(movie) }"
            >
              <div class="library-row-main" role="button" tabindex="0" :aria-expanded="expandedLibraryId === movie.id" @click="toggleLibraryMovie(movie.id)" @keydown.enter.prevent="toggleLibraryMovie(movie.id)">
                <div class="library-poster" :class="`library-poster--${movie.poster}`">
                  <img v-if="libraryPosterSrc(movie)" :src="libraryPosterSrc(movie)" alt="" loading="lazy" decoding="async" />
                  <span v-else>{{ movie.posterText }}</span>
                </div>
                <div class="library-copy">
                  <p class="library-copy__kicker">
                    <em class="library-status-tag" :class="movie.watched ? 'is-watched' : 'is-unwatched'">{{ movie.watched ? movie.year : '待看' }}</em>
                    <span>{{ movie.meta }}</span>
                    <PixelIcon v-if="movie.favourite" name="heart" :size="11" class="library-fav-heart" />
                  </p>
                  <h2>{{ movie.title }}</h2>
                  <div class="library-meta">
                    <span class="score" :class="{ muted: libraryMovieScore(movie) === null }">
                      <PixelIcon :name="libraryMovieScore(movie) === null ? 'star-empty' : 'star'" :size="12" />
                      {{ libraryMovieScore(movie) ?? '暂无评分' }}
                    </span>
                    <span v-if="movie.watched && movie.watchedDate" class="library-watched-date">{{ movie.watchedDate.slice(5).replace('-', '/') }} 已看</span>
                  </div>
                </div>
                <button v-if="movie.watched" class="row-action" :class="{ expanded: expandedLibraryId === movie.id }" :aria-label="expandedLibraryId === movie.id ? `收起${movie.title}` : `展开${movie.title}`" @click.stop="toggleLibraryMovie(movie.id)"><ChevronDown :size="16" /></button>
                <button
                  v-else
                  type="button"
                  class="px-watch-stamp"
                  :class="{ 'is-armed': armedWatched === movie.id, 'is-stamped': markingWatched.includes(movie.id) }"
                  :aria-label="armedWatched === movie.id ? `再次点击确认将${movie.title}标记为已观看` : `将${movie.title}打卡为已观看`"
                  @click.stop="markLibraryWatched(movie)"
                >
                  <PixelIcon name="check" :size="12" class="px-watch-stamp__icon" />
                  <span>{{ markingWatched.includes(movie.id) ? '已看' : armedWatched === movie.id ? '确认' : '打卡' }}</span>
                  <i v-if="armedWatched === movie.id" class="px-watch-stamp__timer" aria-hidden="true"></i>
                  <em v-if="markingWatched.includes(movie.id)" class="px-watch-stamp__sparks" aria-hidden="true"><i></i><i></i><i></i><i></i></em>
                </button>
              </div>
              <Transition name="library-expand">
                <div v-if="expandedLibraryId === movie.id" class="library-preview">
                  <div class="library-preview__facts"><span>{{ movie.originalTitle }}</span><span>{{ movie.watched ? '已观看' : '未观看' }}</span></div>
                  <p>{{ movie.overview || movie.feeling || '暂无剧情简介。' }}</p>
                  <div class="library-preview__footer"><button class="library-preview__watch" :class="{ watched: movie.watched }" :aria-label="`将${movie.title}切换为${movie.watched ? '未观看' : '已观看'}`" @click.stop="toggleLibraryWatchStatus(movie)"><Check v-if="movie.watched" :size="12" /><span v-else></span>{{ movie.watched ? '已观看' : '标记已看' }}</button><button class="library-preview__visit" :aria-label="`访问${movie.title}详情`" @click="openLibraryDetail(movie)">访问 <ArrowUpRight :size="14" /></button></div>
                </div>
              </Transition>
            </article>

            <div v-if="!libraryMovies.length" class="empty-state"><Search :size="24" /><strong>{{ movieRecordsReady && !movieRecords.length ? '片库还是空的' : '没有找到相关电影' }}</strong><span>{{ movieRecordsReady && !movieRecords.length ? '点按下方加号添加第一部电影。' : '试试换一个关键词或筛选条件' }}</span></div>
            </div>
          </div>
        </section>
      </Transition>

      <nav v-if="currentPage === 'home' || currentPage === 'library'" class="bottom-nav" aria-label="主要导航">
        <button class="add-dock" aria-label="添加电影记录" @click="openAddSheet('search')"><PixelIcon name="plus" :size="24" /></button>
        <div class="nav-island">
          <button :class="{ selected: activeTab === 'home' }" aria-label="首页" @click="showHome"><PixelIcon name="home" :size="24" /></button>
          <button :class="{ selected: activeTab === 'list' }" aria-label="电影列表" @click="showLibrary"><PixelIcon name="list" :size="24" /></button>
        </div>
      </nav>

      <Transition name="category-modal">
        <div v-if="categoryOpen" class="category-backdrop" @click.self="categoryOpen = false">
          <aside class="category-sheet" aria-label="电影分类面板">
            <div class="sheet-handle"></div>
            <header><div><small>{{ libraryMediaType }}分类</small><h2>选择影片类型</h2></div><button aria-label="关闭分类" @click="categoryOpen = false"><X :size="18" /></button></header>
            <section class="genre-only-section"><h3>常用类型</h3><div class="category-options"><button :class="{ selected: libraryGenre === 'all' }" @click="libraryGenre = 'all'">全部类型</button><button v-for="genre in libraryGenres" :key="genre" :class="{ selected: libraryGenre === genre }" @click="libraryGenre = genre">{{ genre }}</button></div></section>
            <section class="library-sort-section"><h3>排列方式</h3><div class="library-sort-options"><button :class="{ selected: librarySortBy === 'name' }" @click="librarySortBy = 'name'">名字</button><button :class="{ selected: librarySortBy === 'release' }" @click="librarySortBy = 'release'">发布日期</button><button :class="{ selected: librarySortBy === 'rating' }" @click="librarySortBy = 'rating'">评分</button><button :class="{ selected: librarySortBy === 'personal' }" @click="librarySortBy = 'personal'">个人评分</button></div></section>
            <section class="library-date-basis"><h3>日期依据</h3><div class="library-sort-options"><button :class="{ selected: libraryDateBasis === 'record' }" @click="libraryDateBasis = 'record'">记录日期</button><button :class="{ selected: libraryDateBasis === 'release' }" @click="libraryDateBasis = 'release'">发布日期</button></div></section>
            <section class="library-priority-section"><h3>状态优先</h3><div class="library-priority-options"><button class="selected" aria-pressed="true" @click="libraryUnwatchedFirst = true">未观看</button></div></section>
            <button class="category-done" @click="categoryOpen = false">完成</button>
          </aside>
        </div>
      </Transition>

      <div v-if="addOpen && (currentPage === 'home' || currentPage === 'library')" class="sheet-backdrop" :class="{ 'is-recording': recordExpanded, 'is-closing': recordClosing }" @click.self="closeRecordSheet">
        <div class="add-sheet expanded" :class="{ closing: recordClosing }" role="dialog" aria-modal="true" aria-label="添加电影记录" @click="($event.target as HTMLElement | null)?.closest('.add-sheet-head-anchor') ? null : (addModeMenuOpen = false, sourcePickerOpen = false)">
          <div class="sheet-handle"></div>
          <div class="add-sheet-head-anchor">
            <div class="add-sheet-topbar add-sheet-topbar--compact">
              <button type="button" class="add-mode-pill" :class="{ open: addModeMenuOpen }" :aria-expanded="addModeMenuOpen" @click="playTap(); addModeMenuOpen = !addModeMenuOpen; sourcePickerOpen = false">
                <Search v-if="recordMode === 'search'" :size="13" />
                <Pencil v-else-if="recordMode === 'manual'" :size="13" />
                <Upload v-else :size="13" />
                <span>{{ recordModeLabel }}</span>
                <ChevronDown :size="13" />
              </button>
              <button
                v-if="recordMode === 'search'"
                type="button"
                class="add-source-pill"
                :class="{ open: sourcePickerOpen }"
                :aria-expanded="sourcePickerOpen"
                @click="playTap(); sourcePickerOpen = !sourcePickerOpen; addModeMenuOpen = false"
              >
                <Database :size="12" />
                <span>{{ activeSearchSource === 'auto' && tmdbSearchState === 'success' && tmdbResults.length ? `自动·${resolvedSourceMeta.shortLabel}` : activeSourceMeta.shortLabel }}</span>
                <ChevronDown :size="12" />
              </button>
              <button type="button" class="add-sheet-close" aria-label="关闭添加电影" @click="closeRecordSheet"><X :size="18" /></button>
            </div>

            <Transition name="type-tray">
              <div v-if="addModeMenuOpen" class="add-fold-drawer" role="tablist" aria-label="切换添加方式">
                <button type="button" role="tab" :aria-selected="recordMode === 'search'" :class="{ selected: recordMode === 'search' }" @click="startRecord"><Search :size="13" />多源搜索</button>
                <button type="button" role="tab" :aria-selected="recordMode === 'manual'" :class="{ selected: recordMode === 'manual' }" @click="startManualRecord"><Pencil :size="13" />手动录入</button>
                <button type="button" role="tab" :aria-selected="recordMode === 'import'" :class="{ selected: recordMode === 'import' }" @click="startImport"><Upload :size="13" />导入片单</button>
              </div>
            </Transition>

            <Transition name="type-tray">
              <div v-if="recordMode === 'search' && sourcePickerOpen" class="add-source-drawer">
                <div class="source-switcher" role="tablist" aria-label="选择数据源">
                  <button v-for="src in SEARCH_SOURCE_OPTIONS" :key="src.id" type="button" role="tab" :aria-selected="activeSearchSource === src.id" :class="{ selected: activeSearchSource === src.id }" @click="selectSearchSource(src.id)">
                    <span>{{ src.shortLabel }}</span>
                  </button>
                </div>
                <button type="button" class="add-source-settings-jump" @click="openTmdbSettingsFromRecord">
                  <span>数据源设置与排序（{{ sourceOrderSummary }}）</span>
                  <ArrowUpRight :size="13" />
                </button>
              </div>
            </Transition>
          </div>

          <template v-if="recordMode === 'search'">
            <div v-if="tmdbSearchState === 'success' && tmdbResults.length" class="record-query-hero">
              <div>
                <small>{{ activeSearchSource === 'auto' ? `自动命中 · ${resolvedSourceMeta.label}` : activeSourceMeta.label }} · 共 {{ tmdbTotalResults }} 部</small>
                <h2>“{{ tmdbSearchLastQuery }}”</h2>
              </div>
              <button type="button" class="record-re-search-btn" @click="resetTmdbSearch"><Search :size="12" />重新搜索</button>
            </div>
            <form v-else class="tmdb-search" @submit.prevent="searchTmdb()"><Search :size="18" /><input v-model="tmdbQuery" autofocus type="search" :placeholder="searchPlaceholder" aria-label="搜索影片名称" /><button type="submit" :disabled="tmdbSearchState === 'loading'">{{ tmdbSearchState === 'loading' ? '搜索中' : '搜索' }}</button></form>
            <div v-if="activeSourceNeedsKey" class="record-api-note">
              <Database :size="18" />
              <div><strong>还没有配置 {{ activeSourceMeta.shortLabel }} 密钥</strong><span>可前往设置填写，或直接切换「自动 / Bangumi」。</span></div>
              <div class="record-api-note__actions">
                <button type="button" @click="selectSearchSource('auto')">切换自动</button>
                <button type="button" @click="openTmdbSettingsFromRecord">去设置</button>
              </div>
            </div>
            <div v-else-if="tmdbSearchState === 'idle'" class="record-empty"><Search :size="24" /><strong>当前数据源：{{ activeSourceMeta.label }}</strong><span>{{ activeSourceMeta.description }}</span></div>
            <div v-if="tmdbSearchMessage" class="record-message" :class="`is-${tmdbSearchState}`">{{ tmdbSearchMessage }}</div>
            <div v-if="tmdbSearchState === 'success' && tmdbResults.length" class="tmdb-results-status"><span>已显示 {{ displayedTmdbResults.length }} / {{ tmdbTotalResults }} 部</span><button type="button" class="tmdb-source-jump-link" @click="openTmdbSettingsFromRecord">管理数据源 <ArrowUpRight :size="11" /></button></div>
            <div v-if="tmdbSearchState === 'success' && !tmdbResults.length" class="record-no-results"><Search :size="24" /><strong>没有找到“{{ tmdbSearchLastQuery }}”</strong><span>可尝试切换顶部其他数据源，或使用原名、英文名搜索。</span></div>
            <div v-if="tmdbResults.length" class="tmdb-results" :style="{ '--refresh-pull': `${tmdbRefreshPull}px` }" @scroll="handleTmdbScroll" @wheel.passive="armTmdbLoad" @touchstart="startTmdbPull" @touchmove="moveTmdbPull" @touchend="endTmdbPull" @touchcancel="endTmdbPull">
              <div class="tmdb-refresh-indicator" :class="{ ready: tmdbRefreshPull >= 48, refreshing: tmdbRefreshing }"><i></i><span>{{ tmdbRefreshing ? '正在刷新…' : tmdbRefreshPull >= 48 ? '松开刷新' : '下拉刷新' }}</span></div>
              <article v-for="(result, index) in displayedTmdbResults" :key="result.id" class="tmdb-result-item" :class="{ 'is-open': selectedTmdbResult?.id === result.id }" :style="{ '--result-delay': `${(index % 10) * 32}ms` }">
                <div class="tmdb-result-summary">
                  <div class="tmdb-result-poster">
                    <img v-if="tmdbPoster(result, 'w185')" :src="tmdbPoster(result, 'w185')" :alt="result.title || result.original_title" loading="lazy" decoding="async" />
                    <span v-else>暂无封面</span>
                  </div>
                  <div class="tmdb-result-copy"><small>{{ result.year || result.release_date?.slice(0, 4) || '待定' }} · {{ result.sourceLabel || 'TMDB' }} {{ result.vote_average ? Number(result.vote_average).toFixed(1) : '暂无评分' }}</small><strong>{{ result.title || result.original_title }}</strong><p>{{ result.original_title || '暂无原名' }}</p></div>
                  <div class="tmdb-result-actions">
                    <button type="button" class="tmdb-quick-add" :class="{ saved: isSearchResultSaved(result) }" :disabled="isSearchResultSaved(result)" :aria-label="isSearchResultSaved(result) ? `${result.title} 已在片库` : `一键加入待看：${result.title}`" @click="quickAddSearchResult(result)">
                      <Check v-if="isSearchResultSaved(result)" :size="13" />
                      <Plus v-else :size="14" />
                    </button>
                    <button type="button" class="tmdb-view-button" :aria-expanded="selectedTmdbResult?.id === result.id" @click="viewTmdbResult(result)">查看</button>
                  </div>
                </div>
              </article>
              <button v-if="displayedTmdbResults.length < tmdbTotalResults" class="tmdb-load-more" :disabled="tmdbLoadingMore" @click="loadMoreTmdb"><i></i>{{ tmdbLoadingMore ? '正在加载下一批…' : '加载下一批 10 部' }}</button>
              <div v-else class="tmdb-results-end">已经到底了 · 共 {{ tmdbTotalResults }} 部</div>
            </div>

            <Transition name="tmdb-modal">
              <div v-if="selectedTmdbResult" class="tmdb-detail-backdrop" @click.self="selectedTmdbResult = null">
                <section class="tmdb-detail-modal" role="dialog" aria-modal="true" :aria-label="`${selectedTmdbResult.title || selectedTmdbResult.original_title} 添加详情`">
                  <div class="tmdb-modal-chrome">
                    <span class="tmdb-modal-dots" aria-hidden="true"><i></i><i></i><i></i></span>
                    <span class="tmdb-modal-chrome__title">CINELOG · 影片入库票根</span>
                    <button type="button" class="tmdb-modal-close" aria-label="收起详情" @click="selectedTmdbResult = null"><X :size="15" /></button>
                  </div>
                  <header class="tmdb-modal-header">
                    <div class="tmdb-result-poster">
                      <img v-if="tmdbPoster(selectedTmdbResult, 'w342')" :src="tmdbPoster(selectedTmdbResult, 'w342')" alt="" decoding="async" />
                      <span v-else>NO POSTER</span>
                    </div>
                    <div class="tmdb-modal-hero-copy">
                      <div class="tmdb-modal-badges">
                        <span class="tmdb-badge tmdb-badge--source">{{ selectedTmdbResult.sourceLabel || 'TMDB' }}</span>
                        <span class="tmdb-badge tmdb-badge--year">{{ selectedTmdbResult.year || selectedTmdbResult.release_date?.slice(0, 4) || '待定' }}</span>
                        <span class="tmdb-badge tmdb-badge--rating" :class="{ muted: !selectedTmdbResult.vote_average }"><Star :size="10" :fill="selectedTmdbResult.vote_average ? 'currentColor' : 'none'" />{{ selectedTmdbResult.vote_average ? Number(selectedTmdbResult.vote_average).toFixed(1) : '暂无评分' }}</span>
                      </div>
                      <h3>{{ selectedTmdbResult.title || selectedTmdbResult.original_title }}</h3>
                      <p>{{ selectedTmdbResult.original_title || '暂无原名' }}</p>
                    </div>
                  </header>
                  <div class="tmdb-modal-scroll">
                    <section class="tmdb-info-card" :class="{ expanded: overviewExpanded }">
                      <div class="tmdb-card-title"><span><i class="tmdb-card-dot tmdb-card-dot--sky" aria-hidden="true"></i>影片介绍</span><small>{{ selectedTmdbResult.year || selectedTmdbResult.release_date?.slice(0, 4) || '年份待定' }}</small></div>
                      <p>{{ selectedTmdbResult.overview || '暂无剧情简介。' }}</p>
                      <button v-if="(selectedTmdbResult.overview || '').length > 36" type="button" class="tmdb-overview-toggle" :aria-expanded="overviewExpanded" @click="overviewExpanded = !overviewExpanded"><span>{{ overviewExpanded ? '收起简介' : '展开全文' }}</span><ChevronDown :size="12" /></button>
                    </section>
                    <section class="tmdb-add-card">
                      <div class="tmdb-card-title"><span><i class="tmdb-card-dot tmdb-card-dot--mint" aria-hidden="true"></i>添加设置</span><small>完善你的记录</small></div>
                      <div class="tmdb-field tmdb-field--compact">
                        <span>类型</span>
                        <button type="button" class="tmdb-type-trigger" :class="{ open: addMediaMenuOpen }" aria-haspopup="listbox" :aria-expanded="addMediaMenuOpen" @click="addMediaMenuOpen = !addMediaMenuOpen">
                          <i class="tmdb-type-trigger__dot" aria-hidden="true"></i>
                          <span>{{ addMediaType }}</span>
                          <ChevronDown :size="13" />
                        </button>
                      </div>
                      <Transition name="type-tray">
                        <div v-if="addMediaMenuOpen" class="tmdb-type-tray" role="listbox" aria-label="选择内容类型">
                          <div class="tmdb-type-tray__grid">
                            <button v-for="type in libraryMediaTypes" :key="type" type="button" role="option" :aria-selected="addMediaType === type" :class="{ selected: addMediaType === type }" @click="chooseAddMediaType(type)">
                              <span>{{ type }}</span>
                              <Check v-if="addMediaType === type" :size="11" />
                            </button>
                          </div>
                        </div>
                      </Transition>
                      <div class="tmdb-watch-row" :class="{ watched: addWatched }"><label class="tmdb-watch-toggle"><span><strong>是否已观看</strong><small>{{ addWatched ? '记录评分与观后感' : '加入待看清单' }}</small></span><input v-model="addWatched" type="checkbox" @change="handleAddWatchedChange" /><i aria-hidden="true"></i></label><Transition name="watch-date"><div v-if="addWatched" class="tmdb-watch-date-wrap"><button type="button" class="tmdb-watch-date" :class="{ open: addDatePickerOpen }" aria-haspopup="dialog" :aria-expanded="addDatePickerOpen" @click="toggleWatchedDatePicker"><span><small>观看日期</small><strong>{{ addWatchedDateLabel }}</strong></span><ChevronDown :size="13" /></button></div></Transition></div>
                      <Transition name="watched-fields"><div v-if="addWatched" class="tmdb-watched-fields"><div class="tmdb-rating"><span>个人评分</span><div><button v-for="score in 5" :key="score" type="button" :class="{ selected: addRating >= score * 2 }" :aria-label="`${score * 2} 分`" @click="addRating = score * 2"><Star :size="18" /></button><strong>{{ addRating || '—' }}<small>/ 10</small></strong></div></div><label class="tmdb-review"><span>个人评价</span><textarea v-model="addReview" rows="3" placeholder="写下看完后的感受……"></textarea></label></div></Transition>
                      <button type="button" class="tmdb-confirm-add" @click="addTmdbMovie(selectedTmdbResult)"><Check :size="15" />确认添加</button>
                    </section>
                    <div class="tmdb-modal-stub" aria-hidden="true">
                      <span class="tmdb-modal-stub__barcode"></span>
                      <code>ADMIT ONE · CINELOG ARCHIVE</code>
                    </div>
                  </div>
                  <DatePickerDialog v-if="addDatePickerOpen" v-model="addWatchedDate" v-model:open="addDatePickerOpen" title="选择观看日期" />
                </section>
              </div>
            </Transition>
          </template>
          <template v-else-if="recordContentReady && recordMode === 'manual'">
            <ManualRecordPanel :media-types="libraryMediaTypes" @close="closeRecordSheet" @save="handleManualMovieSave" @notice="showRecordNotice($event.title, $event.message, $event.type)" />
          </template>
          <template v-else-if="recordContentReady">
            <ImportSheetPanel :media-types="libraryMediaTypes" :existing-title-keys="existingImportTitleKeys" @close="closeRecordSheet" @confirm="handleImportConfirm" @notice="showRecordNotice($event.title, $event.message, $event.type)" />
          </template>
        </div>
      </div>

      <div v-if="posterFlight" class="poster-flight" :class="`poster-flight--${posterFlight.movie.poster}`" :style="{ '--flight-left': `${posterFlight.left}px`, '--flight-top': `${posterFlight.top}px`, '--flight-width': `${posterFlight.width}px`, '--flight-height': `${posterFlight.height}px`, ...posterFlightStyle(posterFlight.movie) }" aria-hidden="true"></div>

      <MovieDetail ref="movieDetail" v-if="currentPage === 'detail' && selectedMovie" :movie="selectedMovie" :entry-mode="detailEntry" :motion-intensity="motionIntensity" :image-base="tmdbImageBase" :layout-order="detailLayoutIds" :preview-mode="isPreviewDetail" @back="closeDetail" @navigate="navigateDetail" @update-watched="updateWatched" @update-record="updateMovieRecord" @request-person="requestPersonDetails" @preview-movie="openTmdbPreview" @request-save="openPreviewSaveDialog" @refresh-detail="(m) => ensureTmdbDetails(m, { force: true })" />

      <Transition name="tmdb-modal">
        <div v-if="previewSaveOpen && previewAddResult" class="tmdb-detail-backdrop preview-save-backdrop" @click.self="closePreviewSaveDialog">
          <section class="tmdb-detail-modal" role="dialog" aria-modal="true" :aria-label="`${previewAddResult.title} 添加详情`">
            <div class="tmdb-modal-chrome">
              <span class="tmdb-modal-dots" aria-hidden="true"><i></i><i></i><i></i></span>
              <span class="tmdb-modal-chrome__title">CINELOG · 影片入库票根</span>
              <button type="button" class="tmdb-modal-close" aria-label="关闭添加" @click="closePreviewSaveDialog"><X :size="15" /></button>
            </div>
            <header class="tmdb-modal-header">
              <div class="tmdb-result-poster">
                <img v-if="previewAddResult.poster_path" :src="tmdbPoster(previewAddResult, 'w342')" alt="" decoding="async" />
                <span v-else>NO POSTER</span>
              </div>
              <div class="tmdb-modal-hero-copy">
                <div class="tmdb-modal-badges">
                  <span class="tmdb-badge tmdb-badge--source">TMDB</span>
                  <span class="tmdb-badge tmdb-badge--year">{{ previewAddResult.release_date?.slice(0, 4) || '待定' }}</span>
                  <span class="tmdb-badge tmdb-badge--rating" :class="{ muted: !previewAddResult.vote_average }"><Star :size="10" :fill="previewAddResult.vote_average ? 'currentColor' : 'none'" />{{ previewAddResult.vote_average?.toFixed(1) || '暂无评分' }}</span>
                </div>
                <h3>{{ previewAddResult.title }}</h3>
                <p>{{ previewAddResult.original_title || '暂无原名' }}</p>
              </div>
            </header>
            <div class="tmdb-modal-scroll">
              <section class="tmdb-info-card" :class="{ expanded: overviewExpanded }">
                <div class="tmdb-card-title"><span><i class="tmdb-card-dot tmdb-card-dot--sky" aria-hidden="true"></i>影片介绍</span><small>{{ previewAddResult.release_date?.slice(0, 4) || '年份待定' }}</small></div>
                <p>{{ previewAddResult.overview || '暂无剧情简介。' }}</p>
                <button v-if="(previewAddResult.overview || '').length > 36" type="button" class="tmdb-overview-toggle" :aria-expanded="overviewExpanded" @click="overviewExpanded = !overviewExpanded"><span>{{ overviewExpanded ? '收起简介' : '展开全文' }}</span><ChevronDown :size="12" /></button>
              </section>
              <section class="tmdb-add-card">
                <div class="tmdb-card-title"><span><i class="tmdb-card-dot tmdb-card-dot--mint" aria-hidden="true"></i>添加设置</span><small>完善你的记录</small></div>
                <div class="tmdb-field tmdb-field--compact">
                        <span>类型</span>
                        <button type="button" class="tmdb-type-trigger" :class="{ open: addMediaMenuOpen }" aria-haspopup="listbox" :aria-expanded="addMediaMenuOpen" @click="addMediaMenuOpen = !addMediaMenuOpen">
                          <i class="tmdb-type-trigger__dot" aria-hidden="true"></i>
                          <span>{{ addMediaType }}</span>
                          <ChevronDown :size="13" />
                        </button>
                      </div>
                      <Transition name="type-tray">
                        <div v-if="addMediaMenuOpen" class="tmdb-type-tray" role="listbox" aria-label="选择内容类型">
                          <div class="tmdb-type-tray__grid">
                            <button v-for="type in libraryMediaTypes" :key="type" type="button" role="option" :aria-selected="addMediaType === type" :class="{ selected: addMediaType === type }" @click="chooseAddMediaType(type)">
                              <span>{{ type }}</span>
                              <Check v-if="addMediaType === type" :size="11" />
                            </button>
                          </div>
                        </div>
                      </Transition>
                <div class="tmdb-watch-row" :class="{ watched: addWatched }"><label class="tmdb-watch-toggle"><span><strong>是否已观看</strong><small>{{ addWatched ? '记录评分与观后感' : '加入待看清单' }}</small></span><input v-model="addWatched" type="checkbox" @change="handleAddWatchedChange" /><i aria-hidden="true"></i></label><Transition name="watch-date"><div v-if="addWatched" class="tmdb-watch-date-wrap"><button type="button" class="tmdb-watch-date" :class="{ open: addDatePickerOpen }" aria-haspopup="dialog" :aria-expanded="addDatePickerOpen" @click="toggleWatchedDatePicker"><span><small>观看日期</small><strong>{{ addWatchedDateLabel }}</strong></span><ChevronDown :size="13" /></button></div></Transition></div>
                <Transition name="watched-fields"><div v-if="addWatched" class="tmdb-watched-fields"><div class="tmdb-rating"><span>个人评分</span><div><button v-for="score in 5" :key="score" type="button" :class="{ selected: addRating >= score * 2 }" :aria-label="`${score * 2} 分`" @click="addRating = score * 2"><Star :size="18" /></button><strong>{{ addRating || '—' }}<small>/ 10</small></strong></div></div><label class="tmdb-review"><span>个人评价</span><textarea v-model="addReview" rows="3" placeholder="写下看完后的感受……"></textarea></label></div></Transition>
                <button type="button" class="tmdb-confirm-add" @click="savePreviewMovie"><Check :size="15" />确认添加</button>
              </section>
              <div class="tmdb-modal-stub" aria-hidden="true">
                <span class="tmdb-modal-stub__barcode"></span>
                <code>ADMIT ONE · CINELOG ARCHIVE</code>
              </div>
            </div>
            <DatePickerDialog v-if="addDatePickerOpen" v-model="addWatchedDate" v-model:open="addDatePickerOpen" title="选择观看日期" />
          </section>
        </div>
      </Transition>

      <Transition name="settings-shell">
        <section v-if="currentPage === 'settings'" class="personal-settings" @input.capture="handleSettingsAutoInput">
          <Transition :name="settingsTransitionName" :mode="motionIntensity === 'medium' ? undefined : 'out-in'">
            <div :key="settingsSection" class="settings-page">
              <header class="settings-header settings-piece" style="--settings-order: 0">
                <button :aria-label="settingsSection === 'hub' ? '返回首页' : '返回设置'" @click="backFromSettings"><ChevronLeft :size="22" /></button>
                <div>
                  <h1>{{ settingsSection === 'hub' ? '设置' : settingsSection === 'profile' ? '个人信息' : settingsSection === 'home' ? '首页编辑' : settingsSection === 'library' ? '列表设置' : settingsSection === 'categories' ? '分类设置' : settingsSection === 'detail-layout' ? '电影详情布局' : settingsSection === 'animation' ? '动画强度设置' : settingsSection === 'database' ? '数据库设置' : '数据源设置' }}</h1>
                  <p>{{ settingsSection === 'hub' ? '把常用设置收进清晰的分类里。' : settingsSection === 'profile' ? '头像和名称会显示在首页。' : settingsSection === 'home' ? '控制首页优先状态、统计单位与展示数量。' : settingsSection === 'library' ? '统一管理标签、排序与工具位置。' : settingsSection === 'categories' ? '管理两层分类、自定义内容与显示顺序。' : settingsSection === 'detail-layout' ? '调整详情模块的优先展示顺序。' : settingsSection === 'animation' ? '统一控制所有页面的动态幅度与启动动画。' : settingsSection === 'database' ? '查看当前设备的本地数据库状态。' : '默认优先豆瓣、猫眼与 Bangumi 国内免 VPN 源，支持自由排序。' }}</p>
                </div>
              </header>

              <template v-if="settingsSection === 'hub'">
                <button class="profile-card profile-card--link settings-piece" :style="{ '--settings-order': 1, '--profile-background': profileBackgroundColor, '--profile-ink': profileTextColor, '--avatar-ring': avatarRingColor }" @click="openSettingsSection('profile')">
                  <div class="profile-avatar" :style="{ '--avatar-ring': avatarRingColor }">
                    <img v-if="avatarUrl" :src="avatarUrl" alt="" />
                    <span v-else>{{ username.slice(0, 1) }}</span>
                  </div>
                  <div><strong>{{ username || '未命名用户' }}</strong><span>头像与名称 · {{ watchedCount }} 部已观看</span></div>
                  <ChevronRight :size="19" />
                </button>

                <div class="settings-category settings-piece" style="--settings-order: 2">
                  <button type="button" class="theme-mode-row" :class="{ switching: themeSwitching }" :disabled="themeSwitching" :aria-label="`模式选择，当前${themeModeLabel}，点击切换`" @click="cycleThemeMode">
                    <i class="settings-icon settings-icon--theme"><PixelIcon name="moon" :size="20" /></i>
                    <span><strong>模式选择</strong><small>背景与手机显示模式同步</small></span>
                    <Transition name="theme-label" mode="out-in"><b :key="themeMode">{{ themeModeLabel }}</b></Transition>
                  </button>
                  <button type="button" class="theme-mode-row xmas-mode-row" :class="{ active: christmasMode }" :aria-pressed="christmasMode" @click="christmasMode = !christmasMode; playTap(); showSettingsAutoSaved(christmasMode ? '已开启圣诞节像素氛围' : '已关闭圣诞节像素氛围')">
                    <i class="settings-icon settings-icon--xmas"><PixelIcon name="snowflake" :size="20" /></i>
                    <span><strong>圣诞节氛围</strong><small>像素飘雪、彩灯挂饰与节日徽章</small></span>
                    <b>{{ christmasMode ? '开启' : '关闭' }}</b>
                  </button>
                  <button type="button" class="theme-mode-row sound-mode-row" :class="{ active: soundEffectsEnabled }" :aria-pressed="soundEffectsEnabled" @click="soundEffectsEnabled = !soundEffectsEnabled; if (soundEffectsEnabled) playSuccessChime(); showSettingsAutoSaved(soundEffectsEnabled ? '已开启 8-bit 像素音效' : '已关闭音效')">
                    <i class="settings-icon settings-icon--sound"><PixelIcon name="sound" :size="20" /></i>
                    <span><strong>像素音效</strong><small>切票、打卡、抽奖与观影达成音效</small></span>
                    <b>{{ soundEffectsEnabled ? '开启' : '关闭' }}</b>
                  </button>
                  <button @click="openSettingsSection('home')"><i class="settings-icon settings-icon--home"><PixelIcon name="home" :size="20" /></i><span><strong>首页编辑</strong><small>优先状态、统计单位与展示数量</small></span><ChevronRight :size="18" /></button>
                  <button @click="openSettingsSection('library')"><i class="settings-icon settings-icon--library"><PixelIcon name="sliders" :size="20" /></i><span><strong>列表设置</strong><small>标签、排序与工具位置</small></span><ChevronRight :size="18" /></button>
                  <button @click="openSettingsSection('categories')"><i class="settings-icon settings-icon--categories"><PixelIcon name="folder" :size="20" /></i><span><strong>分类设置</strong><small>两层分类、自定义与拖动排序</small></span><ChevronRight :size="18" /></button>
                  <button @click="openSettingsSection('detail-layout')"><i class="settings-icon settings-icon--detail"><PixelIcon name="layout" :size="20" /></i><span><strong>电影详情布局</strong><small>{{ detailLayout.length }} 个显示 · {{ hiddenDetailLayout.length }} 个隐藏</small></span><ChevronRight :size="18" /></button>
                  <button @click="openSettingsSection('animation')"><i class="settings-icon settings-icon--animation"><PixelIcon name="sparkle" :size="20" /></i><span><strong>动画强度设置</strong><small>当前强度：{{ motionIntensity === 'high' ? '高' : motionIntensity === 'medium' ? '中' : '低' }}</small></span><ChevronRight :size="18" /></button>
                  <button @click="openSettingsSection('database')"><i class="settings-icon settings-icon--database"><PixelIcon name="database" :size="20" /></i><span><strong>数据库设置</strong><small>本地引擎、连接状态与数据概况</small></span><ChevronRight :size="18" /></button>
                  <button @click="openSettingsSection('tmdb')"><i class="settings-icon settings-icon--tmdb"><PixelIcon name="ticket" :size="20" /></i><span><strong>数据源设置</strong><small>豆瓣 · 猫眼 · Bangumi（国内免 VPN）</small></span><ChevronRight :size="18" /></button>
                  <button type="button" class="update-check-row" :class="{ 'has-update': appUpdateInfo?.hasUpdate }" @click="openAppUpdateModal">
                    <i class="settings-icon settings-icon--update"><PixelIcon name="update" :size="20" /></i>
                    <span>
                      <strong>检查更新</strong>
                      <small>{{ appUpdateInfo?.hasUpdate ? `发现新版本 v${appUpdateInfo.latestVersion} · 点击下载 APK` : `当前 v${appCurrentVersion} · 检测 GitHub 最新版本` }}</small>
                    </span>
                    <em class="update-version-badge" :class="{ 'is-new': appUpdateInfo?.hasUpdate }">{{ appUpdateInfo?.hasUpdate ? `NEW v${appUpdateInfo.latestVersion}` : `v${appCurrentVersion}` }}</em>
                  </button>
                </div>
                <p class="settings-footnote settings-piece" style="--settings-order: 3">CineLog v{{ appCurrentVersion }} · 所有设置只保存在当前设备中。</p>
              </template>

              <template v-else-if="settingsSection === 'profile'">
                <div class="profile-editor settings-piece" :style="{ '--settings-order': 1, '--profile-background': profileBackgroundColor, '--profile-ink': profileTextColor, '--avatar-ring': avatarRingColor }">
                  <div class="profile-avatar profile-avatar--large"><img v-if="avatarUrl" :src="avatarUrl" alt="" /><span v-else>{{ username.slice(0, 1) }}</span></div>
                  <div class="profile-preview-copy"><strong>{{ username || '未命名用户' }}</strong><span>个人资料预览</span></div>
                  <div class="profile-color-controls" aria-label="个人资料颜色">
                    <button type="button" :aria-expanded="activeProfileColor === 'background'" aria-label="选择资料卡背景色" @click="openProfileColorPicker('background')"><span>背景</span><i :style="{ background: profileBackgroundColor }"></i></button>
                    <button type="button" :aria-expanded="activeProfileColor === 'ring'" aria-label="选择头像圆圈颜色" @click="openProfileColorPicker('ring')"><span>头像圈</span><i :style="{ background: avatarRingColor }"></i></button>
                  </div>
                </div>
                <Transition name="profile-color-panel">
                  <section v-if="activeProfileColor" class="profile-color-panel settings-piece" style="--settings-order: 1">
                    <header><div><strong>{{ activeProfileColor === 'background' ? '资料卡背景色' : '头像圆圈颜色' }}</strong><span>选择预设色，或使用自定义颜色</span></div><button type="button" aria-label="关闭颜色选择" @click="activeProfileColor = null"><X :size="15" /></button></header>
                    <div class="profile-color-palette">
                      <button v-for="color in profileColorPresets" :key="color" type="button" :class="{ selected: pendingProfileColor === color }" :style="{ '--swatch': color }" :aria-label="`选择颜色 ${color}`" @click="pendingProfileColor = color"><i></i></button>
                    </div>
                    <label class="profile-custom-color"><span>自定义</span><input v-model="pendingProfileColor" type="color" aria-label="自定义资料颜色" /><code>{{ pendingProfileColor.toUpperCase() }}</code></label>
                    <footer><button type="button" @click="activeProfileColor = null">取消</button><button type="button" @click="confirmProfileColor"><Check :size="14" />确认颜色</button></footer>
                  </section>
                </Transition>
                <div class="settings-group settings-piece" style="--settings-order: 2"><label for="username">名称</label><input id="username" v-model.trim="username" data-auto-save maxlength="10" placeholder="输入你的名字" /><small>首页将显示“{{ username || '用户' }}的观影记录”，更改会自动保存。</small></div>
                <div class="settings-group settings-piece" style="--settings-order: 3"><label>本地头像</label><label class="avatar-upload"><i><Upload :size="18" /></i><span><strong>选择本地图片</strong><em>支持 JPG、PNG，自动居中裁剪</em></span><b>浏览</b><input type="file" accept="image/*" aria-label="选择本地头像图片" @change="handleAvatarUpload" /></label><small class="avatar-upload-status">{{ avatarUploadMessage || '图片会压缩为 256 × 256，并只保存在当前浏览器。' }}</small></div>
                <div class="settings-group settings-piece" style="--settings-order: 4"><label for="avatar-url">或使用图片地址</label><input id="avatar-url" v-model.trim="avatarUrlInput" data-auto-save inputmode="url" :placeholder="avatarUrl.startsWith('data:') ? '正在使用本地头像，输入网址可替换' : 'https://example.com/avatar.jpg'" /><small>{{ avatarUrl.startsWith('data:') ? '当前使用本地头像，图片数据已隐藏。' : '留空时显示名称首字，更改会自动保存。' }}</small></div>
              </template>

              <template v-else-if="settingsSection === 'home'">
                <div class="settings-group settings-piece" style="--settings-order: 1"><label>首页优先显示</label><div class="period-options home-watch-priority-options" role="group" aria-label="首页优先显示状态"><button :class="{ selected: homeWatchPriority === 'unwatched' }" @click="setHomeWatchPriority('unwatched')">未观看</button><button :class="{ selected: homeWatchPriority === 'watched' }" @click="setHomeWatchPriority('watched')">已观看</button></div><small>决定每次打开 App 时首页先显示哪个观看状态。</small></div>
                <div class="settings-group settings-piece" style="--settings-order: 2"><label>默认统计单位</label><div class="period-options" role="group" aria-label="时间单位"><button v-for="option in [{ value: 'year', label: '年' }, { value: 'month', label: '月' }, { value: 'day', label: '日' }]" :key="option.value" :class="{ selected: statPeriod === option.value }" @click="statPeriod = option.value">{{ option.label }}</button></div></div>
                <div class="settings-group settings-piece" style="--settings-order: 3"><label>首页最多展示</label><div class="home-limit-control" :class="{ editing: homeCustomLimitOpen }"><div class="period-options home-limit-options" role="group" aria-label="首页电影展示数量"><button v-for="limit in [5, 10]" :key="limit" :class="{ selected: homeDisplayLimit === limit && !homeCustomLimitOpen }" @click="homeDisplayLimit = limit; homeCustomLimitOpen = false">{{ limit }} 部</button><button v-if="!homeCustomLimitOpen" :class="{ selected: ![5, 10].includes(homeDisplayLimit) }" @click="openHomeCustomLimit">自定义</button></div><Transition name="home-custom-limit"><div v-if="homeCustomLimitOpen" class="home-custom-limit-editor"><label><input v-model="homeCustomLimitInput" type="number" inputmode="numeric" min="1" max="99" aria-label="自定义首页展示数量" /><span>部</span></label><div><button type="button" @click="cancelHomeCustomLimit">取消</button><button type="button" @click="saveHomeCustomLimit"><Check :size="13" />保存</button></div></div></Transition></div><small>卡片和列表共同使用这个展示数量；默认 10 部，也可快速选择 5 部。</small></div>
                <div class="settings-group settings-piece" style="--settings-order: 4"><label>默认首页视图</label><div class="period-options home-view-options" role="group" aria-label="默认首页视图"><button :class="{ selected: viewMode === 'cards' }" @click="viewMode = 'cards'"><img :src="pixelCards" alt="" />卡片</button><button :class="{ selected: viewMode === 'list' }" @click="viewMode = 'list'"><img :src="pixelRows" alt="" />列表</button></div><small>选择后立即应用，下次打开 App 也会保持。</small></div>
              </template>

              <template v-else-if="settingsSection === 'library'">
                <div class="settings-group settings-piece" style="--settings-order: 1"><label>快捷标签数量</label><div class="tag-limit-options"><button v-for="limit in [5, 7, 9]" :key="limit" :class="{ selected: libraryTagLimit === limit }" @click="libraryTagLimit = limit"><strong>{{ limit }}</strong><span>个标签</span></button></div><small>片库默认显示 5 个；更多标签可以横向滑动查看。</small></div>
                <div class="settings-group settings-piece" style="--settings-order: 2"><label>工具位置</label><div class="library-side-options" role="group" aria-label="列表工具位置"><button :class="{ selected: libraryControlsSide === 'left' }" @click="libraryControlsSide = 'left'"><i></i><span><strong>左侧</strong><small>搜索、分类与侧栏靠左</small></span></button><button :class="{ selected: libraryControlsSide === 'right' }" @click="libraryControlsSide = 'right'"><span><strong>右侧</strong><small>全部工具镜像到右边</small></span><i></i></button></div><small>同一个选项控制上方搜索、更多分类，以及下方日期和状态按钮。</small></div>
                <div class="library-settings-card settings-piece" style="--settings-order: 3">
                  <section><h3>快捷标签</h3><div class="category-options library-reorder-tags" @pointermove="moveLibraryTagHold" @pointerup="endLibraryTagHold" @pointercancel="endLibraryTagHold"><button :class="{ selected: libraryGenre === 'all' }" @click="selectLibraryQuickGenre('all')">全部类型</button><button v-for="genre in libraryGenres" :key="genre" :data-library-tag="genre" :class="{ selected: libraryGenre === genre, dragging: libraryTagDragId === genre }" @click="selectLibraryQuickGenre(genre)" @pointerdown="startLibraryTagHold($event, genre)" @pointermove="cancelLibraryTagHold" @pointerleave="!libraryTagDragId && endLibraryTagHold()"><GripVertical :size="12" />{{ genre }}</button><button class="library-tag-edit" @pointerdown.stop @click="openSettingsSection('categories')"><Pencil :size="12" />编辑</button></div><p class="library-tag-order-hint">长按标签拖动调整顺序，列表页会同步更新。</p></section>
                  <section><h3>排列方式</h3><div class="library-sort-options"><button :class="{ selected: librarySortBy === 'name' }" @click="librarySortBy = 'name'">名字</button><button :class="{ selected: librarySortBy === 'release' }" @click="librarySortBy = 'release'">发布日期</button><button :class="{ selected: librarySortBy === 'rating' }" @click="librarySortBy = 'rating'">评分</button><button :class="{ selected: librarySortBy === 'personal' }" @click="librarySortBy = 'personal'">个人评分</button></div></section>
                  <section><h3>日期依据</h3><div class="library-sort-options"><button :class="{ selected: libraryDateBasis === 'record' }" @click="libraryDateBasis = 'record'">记录日期</button><button :class="{ selected: libraryDateBasis === 'release' }" @click="libraryDateBasis = 'release'">发布日期</button></div></section>
                  <section><h3>状态优先</h3><div class="library-priority-options"><button class="selected" aria-pressed="true" @click="libraryUnwatchedFirst = true">未观看</button></div></section>
                  <small>这些设置与列表页面“更多分类”面板同步，两个入口都会保留。</small>
                </div>
              </template>

              <template v-else-if="settingsSection === 'categories'">
                <CategorySettings v-model:categories="categorySettings" :motion-intensity="motionIntensity" @saved="showSettingsAutoSaved" />
              </template>

              <template v-else-if="settingsSection === 'detail-layout'">
                <DetailLayoutSettings v-model:modules="detailLayout" v-model:hidden-modules="hiddenDetailLayout" :motion-intensity="motionIntensity" @saved="showSettingsAutoSaved" @reset="resetDetailLayoutWithNotice" />
              </template>

              <template v-else-if="settingsSection === 'animation'">
                <section class="motion-intensity-settings settings-piece" style="--settings-order: 1">
                  <header>
                    <div><strong>动画强度</strong><span>首页、列表、详情、设置和添加页面统一生效</span></div>
                    <b>{{ motionIntensity === 'high' ? '高' : motionIntensity === 'medium' ? '中' : '低' }}</b>
                  </header>
                  <div class="motion-intensity-options" role="group" aria-label="动画强度">
                    <button type="button" :class="{ selected: motionIntensity === 'high' }" @click="motionIntensity = 'high'">
                      <i class="motion-demo motion-demo--high"><span></span><span></span><span></span></i>
                      <span><strong>高</strong><small>倾斜滑切、错峰弹跳与炫酷 3D 特效</small></span>
                    </button>
                    <button type="button" :class="{ selected: motionIntensity === 'medium' }" @click="motionIntensity = 'medium'">
                      <i class="motion-demo motion-demo--medium"><span></span><span></span><span></span></i>
                      <span><strong>中</strong><small>灵动均衡的左右滑切与轻弹反馈</small></span>
                    </button>
                    <button type="button" :class="{ selected: motionIntensity === 'low' }" @click="motionIntensity = 'low'">
                      <i class="motion-demo motion-demo--low"><span></span><span></span><span></span></i>
                      <span><strong>低</strong><small>极简丝滑切页，无多余弹跳与旋转</small></span>
                    </button>
                  </div>
                  <p>App 默认使用高强度；设置会立即应用并保存在当前设备。</p>
                </section>

                <section class="startup-animation-settings settings-piece" style="--settings-order: 2">
                  <div class="startup-animation-card">
                    <div class="startup-animation-card__mark"><img :src="cinelogAppIcon" alt="" /></div>
                    <div>
                      <strong>开机动画显示</strong>
                      <span>App 从后台进程被彻底关闭后，再次打开时播放 CineLog 启动动画。</span>
                    </div>
                    <button
                      type="button"
                      class="settings-toggle"
                      :class="{ enabled: startupAnimationEnabled }"
                      :aria-pressed="startupAnimationEnabled"
                      :aria-label="startupAnimationEnabled ? '关闭启动动画' : '开启启动动画'"
                      @click="startupAnimationEnabled = !startupAnimationEnabled; showSettingsAutoSaved('开机动画设置已自动保存')"
                    ><i></i></button>
                  </div>
                  <button type="button" class="startup-animation-preview" @click="previewStartupAnimation"><Play :size="15" />预览启动动画</button>
                  <p>普通返回首页、横竖屏切换和短暂进入后台不会重复播放。</p>
                </section>
              </template>

              <template v-else-if="settingsSection === 'database'">
                <DatabaseSettings />
              </template>

              <template v-else>
                <div class="settings-group settings-piece" style="--settings-order: 1">
                  <label>默认搜索数据源</label>
                  <div class="period-options source-default-options" role="group" aria-label="默认搜索数据源">
                    <button v-for="src in SEARCH_SOURCE_OPTIONS" :key="src.id" type="button" :class="{ selected: defaultSearchSource === src.id }" @click="defaultSearchSource = src.id">{{ src.shortLabel }}</button>
                  </div>
                  <small>选择「自动」时，将严格按下方从上到下顺序依次尝试（{{ sourceOrderSummary }}），自动跳过未配置密钥的源。</small>
                </div>

                <div class="source-order-toolbar settings-piece" style="--settings-order: 2">
                  <span>自动检索顺序 · 点右侧箭头上下调整</span>
                  <button v-if="isCustomSourceOrder" type="button" class="source-order-reset" @click="resetSourceOrder"><RotateCcw :size="12" />恢复默认</button>
                </div>

                <TransitionGroup name="source-card-order" tag="div" class="source-config-list">
                  <section v-for="(src, index) in orderedMediaSources" :key="src.id" class="source-config-card settings-piece" :style="{ '--settings-order': index + 2 }">
                    <header>
                      <div>
                        <strong><em class="source-priority-badge">0{{ index + 1 }}</em> {{ src.id === 'douban' ? '豆瓣电影（国内直连）' : src.id === 'maoyan' ? '猫眼电影（国内极速）' : src.id === 'bangumi' ? 'Bangumi 番组计划' : src.id === 'tmdb' ? 'TMDB 电影库' : 'OMDb (IMDb / 烂番茄)' }}</strong>
                        <span>{{ src.id === 'douban' ? '免 VPN 免 Key · 手机直连，评分、剧照、演员头像与预告片最全' : src.id === 'maoyan' ? '免 VPN 免 Key · 国内美团极速图片 CDN，院线新片与剧照秒开' : src.id === 'bangumi' ? '免 VPN 免 Key · 动画电影、番剧、声优角色与关联系列最全' : src.id === 'tmdb' ? '海外电影资料库 · 支持自定义反代地址与 API 密钥' : '英文片名搜索 · 附带 IMDb、烂番茄与 Metascore 评分' }}</span>
                      </div>
                      <div class="source-card-actions">
                        <div class="source-move-group" role="group" :aria-label="`调整 ${src.shortLabel} 顺序`">
                          <button type="button" class="source-move-btn" :disabled="index === 0" :aria-label="`将 ${src.shortLabel} 上移一位`" @click="moveSourceOrder(src.id, -1)"><ChevronUp :size="14" /></button>
                          <button type="button" class="source-move-btn" :disabled="index === orderedMediaSources.length - 1" :aria-label="`将 ${src.shortLabel} 下移一位`" @click="moveSourceOrder(src.id, 1)"><ChevronDown :size="14" /></button>
                        </div>
                        <button type="button" class="source-test-btn" :disabled="tmdbTestState === 'testing'" @click="testTmdbConnection(src.id)">测试</button>
                      </div>
                    </header>

                    <template v-if="src.id === 'tmdb'">
                      <div class="settings-group"><label for="tmdb-token">API 密钥</label><input id="tmdb-token" v-model.trim="tmdbToken" data-auto-save type="password" autocomplete="off" placeholder="输入 TMDB v3 API Key 或 v4 Token" /><a class="tmdb-api-key-link" href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer">获取 TMDB 密钥 <ArrowUpRight :size="14" /></a></div>
                      <div class="settings-group"><label for="tmdb-api">API 地址（可填反代）</label><input id="tmdb-api" v-model.trim="tmdbApiBase" data-auto-save placeholder="https://api.themoviedb.org/3" /></div>
                      <div class="settings-group"><label for="tmdb-image">图片地址（可填反代）</label><input id="tmdb-image" v-model.trim="tmdbImageBase" data-auto-save placeholder="https://image.tmdb.org/t/p" /></div>
                      <button type="button" class="source-reset-btn" @click="resetTmdbEndpoints"><RotateCcw :size="13" />恢复 TMDB 官方地址</button>
                    </template>

                    <template v-else-if="src.id === 'omdb'">
                      <div class="settings-group"><label for="omdb-key">OMDb API Key</label><input id="omdb-key" v-model.trim="omdbApiKey" data-auto-save type="password" autocomplete="off" placeholder="输入 OMDb API Key" /><a class="tmdb-api-key-link" href="https://www.omdbapi.com/apikey.aspx" target="_blank" rel="noreferrer">免费申请 OMDb Key <ArrowUpRight :size="14" /></a></div>
                    </template>

                    <template v-else-if="src.id === 'douban'">
                      <div class="settings-group"><label for="douban-proxy">网页端代理前缀（手机端留空即可）</label><input id="douban-proxy" v-model.trim="doubanProxyBase" data-auto-save placeholder="例如：https://your-worker.workers.dev/?url={url}" /><small>仅用于解除浏览器跨域限制，Android 端始终直连豆瓣。</small></div>
                    </template>
                  </section>
                </TransitionGroup>

                <p v-if="tmdbTestMessage" class="tmdb-result" :class="`is-${tmdbTestState}`">[{{ sourceTestTarget.toUpperCase() }}] {{ tmdbTestMessage }}</p>
              </template>
            </div>
          </Transition>
        </section>
      </Transition>
      <GachaDrawModal
        :open="gachaDrawOpen"
        :movies="movieRecords"
        :image-base="tmdbImageBase"
        @close="gachaDrawOpen = false"
        @open-detail="openDetail"
      />
      <HomeQuickDetailModal
        :movie="quickViewMovie"
        :image-base="tmdbImageBase"
        @close="quickViewMovie = null"
        @open-detail="openDetail"
        @mark-watched="markWatched"
        @watch-warning="showHomeWatchNotice"
      />
      <WatchedCelebrationModal
        :movie="watchedCelebrationMovie"
        :burst-key="watchedCelebrationKey"
        :watched-count="watchedCount"
        :poster-src="watchedCelebrationMovie ? libraryPosterSrc(watchedCelebrationMovie) : ''"
        :fallback-date="localDateKey()"
        @close="closeWatchedCelebration"
        @rate="rateCelebratedMovie"
      />
      <AppUpdateModal
        :open="appUpdateOpen"
        :checking="appUpdateChecking"
        :current-version="appCurrentVersion"
        :update-info="appUpdateInfo"
        :error-message="appUpdateError"
        @close="appUpdateOpen = false"
        @recheck="runAppUpdateCheck"
      />
    </section>
  </main>
</template>
