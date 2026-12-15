<script setup lang="ts">
import { ref } from 'vue'
import { Check, ChevronDown, Star, Upload } from 'lucide-vue-next'
import DatePickerDialog from './DatePickerDialog.vue'
import type { Movie } from '../types'

const props = defineProps<{
  mediaTypes: string[]
}>()

const emit = defineEmits<{
  close: []
  save: [movie: Movie]
  notice: [payload: { title: string; message: string; type?: 'success' | 'warning' }]
}>()

function todayKey() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

const manualTitle = ref('')
const manualOriginalTitle = ref('')
const manualYear = ref(String(new Date().getFullYear()))
const manualMediaType = ref(props.mediaTypes[0] || '电影')
const manualGenres = ref('')
const manualPosterUrl = ref('')
const manualOverview = ref('')
const manualWatched = ref(false)
const manualWatchedDate = ref(todayKey())
const manualDatePickerOpen = ref(false)
const manualRating = ref(0)
const manualReview = ref('')
const manualPosterInput = ref<HTMLInputElement | null>(null)

function resetForm() {
  manualTitle.value = ''
  manualOriginalTitle.value = ''
  manualYear.value = String(new Date().getFullYear())
  manualMediaType.value = props.mediaTypes[0] || '电影'
  manualGenres.value = ''
  manualPosterUrl.value = ''
  manualOverview.value = ''
  manualWatched.value = false
  manualWatchedDate.value = todayKey()
  manualDatePickerOpen.value = false
  manualRating.value = 0
  manualReview.value = ''
}

function handlePosterUpload(event: Event) {
  const input = event.currentTarget as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    emit('notice', { title: '格式不支持', message: '请选择 JPG、PNG 或 WebP 图片作为封面。', type: 'warning' })
    input.value = ''
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    const img = new Image()
    img.onload = () => {
      const maxW = 360
      const scale = Math.min(1, maxW / Math.max(1, img.width))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(img.width * scale))
      canvas.height = Math.max(1, Math.round(img.height * scale))
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        manualPosterUrl.value = canvas.toDataURL('image/webp', 0.84)
      }
    }
    img.src = String(reader.result || '')
  }
  reader.readAsDataURL(file)
  input.value = ''
}

function saveMovie() {
  const title = manualTitle.value.trim()
  if (!title) {
    emit('notice', { title: '请填写片名', message: '手动录入至少需要填写电影名称。', type: 'warning' })
    return
  }
  const genreList = manualGenres.value
    .split(/[\s,，、/·]+/)
    .map((item) => item.trim())
    .filter(Boolean)
  const today = todayKey()
  const movie: Movie = {
    id: `manual-${Date.now()}`,
    source: 'manual',
    title,
    originalTitle: manualOriginalTitle.value.trim() || title,
    meta: genreList.length ? genreList.join(' · ') : `手动记录 · ${manualMediaType.value}`,
    genres: genreList.map((name) => ({ name })),
    year: manualYear.value.trim().slice(0, 4) || '待定',
    rating: manualWatched.value && manualRating.value ? manualRating.value : null,
    personalRating: manualWatched.value && manualRating.value ? manualRating.value : null,
    tmdbRating: null,
    tmdbVoteCount: 0,
    releaseDate: manualYear.value.trim().length === 4 ? `${manualYear.value.trim()}-01-01` : '',
    watched: manualWatched.value,
    watchedDate: manualWatched.value ? manualWatchedDate.value : '',
    recordDate: today,
    poster: 'manual',
    posterText: title,
    posterUrl: manualPosterUrl.value.trim(),
    backdropUrl: manualPosterUrl.value.trim(),
    poster_path: null,
    backdrop_path: null,
    overview: manualOverview.value.trim() || '手动创建的观影记录，随时可在详情页编辑补充。',
    feeling: manualWatched.value ? (manualReview.value.trim() || '已观看，暂时没有写下评价。') : '已加入待看清单。',
    detailState: 'success',
  }
  emit('save', movie)
  resetForm()
}
</script>

<template>
  <div class="manual-record-scroll">
    <div class="manual-poster-picker">
      <div class="manual-poster-preview">
        <img v-if="manualPosterUrl" :src="manualPosterUrl" alt="封面预览" />
        <span v-else>封面预览</span>
      </div>
      <div class="manual-poster-controls">
        <input ref="manualPosterInput" class="import-file-input" type="file" accept="image/*" @change="handlePosterUpload" />
        <button type="button" @click="manualPosterInput?.click()"><Upload :size="14" />选择本地封面</button>
        <input v-model.trim="manualPosterUrl" type="url" placeholder="或粘贴封面图片链接 (选填)" aria-label="封面图片链接" />
      </div>
    </div>
    <div class="manual-form-grid">
      <label class="manual-field"><span>片名 *</span><input v-model.trim="manualTitle" placeholder="例如：花样年华" /></label>
      <label class="manual-field"><span>原名 / 译名</span><input v-model.trim="manualOriginalTitle" placeholder="In the Mood for Love" /></label>
      <div class="manual-field-row">
        <label class="manual-field"><span>年份</span><input v-model.trim="manualYear" maxlength="4" inputmode="numeric" placeholder="2026" /></label>
        <label class="manual-field">
          <span>分类</span>
          <select v-model="manualMediaType">
            <option v-for="type in mediaTypes" :key="type" :value="type">{{ type }}</option>
          </select>
        </label>
      </div>
      <label class="manual-field"><span>类型标签</span><input v-model.trim="manualGenres" placeholder="例如：剧情 科幻 动画（空格或逗号分隔）" /></label>
      <div class="tmdb-watch-row" :class="{ watched: manualWatched }">
        <label class="tmdb-watch-toggle"><span><strong>是否已观看</strong><small>{{ manualWatched ? '记录评分与观后感' : '加入待看清单' }}</small></span><input v-model="manualWatched" type="checkbox" /><i aria-hidden="true"></i></label>
        <div v-if="manualWatched" class="tmdb-watch-date-wrap"><button type="button" class="tmdb-watch-date" @click="manualDatePickerOpen = true"><span><small>观看日期</small><strong>{{ manualWatchedDate.replaceAll('-', ' / ') }}</strong></span><ChevronDown :size="13" /></button></div>
      </div>
      <div v-if="manualWatched" class="tmdb-watched-fields">
        <div class="tmdb-rating"><span>个人评分</span><div><button v-for="score in 5" :key="score" type="button" :class="{ selected: manualRating >= score * 2 }" :aria-label="`${score * 2} 分`" @click="manualRating = score * 2"><Star :size="18" /></button><strong>{{ manualRating || '—' }}<small>/ 10</small></strong></div></div>
        <label class="tmdb-review"><span>个人评价</span><textarea v-model="manualReview" rows="2" placeholder="写下观后感……"></textarea></label>
      </div>
      <label class="tmdb-review"><span>剧情简介</span><textarea v-model="manualOverview" rows="3" placeholder="可选填写影片故事简介……"></textarea></label>
    </div>
    <button type="button" class="tmdb-confirm-add" @click="saveMovie"><Check :size="15" />保存到片库</button>
    <DatePickerDialog v-if="manualDatePickerOpen" v-model="manualWatchedDate" v-model:open="manualDatePickerOpen" title="选择观看日期" />
  </div>
</template>
