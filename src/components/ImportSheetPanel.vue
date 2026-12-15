<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowDownUp, Check, ClipboardList, Download, FileText, Sparkles, Trash2, Upload } from 'lucide-vue-next'
import type { Movie } from '../types'

type ImportDraftItem = { id: string; title: string; year?: string; rating?: number | null; feeling?: string }

const props = defineProps<{
  mediaTypes: string[]
  existingTitleKeys: Set<string>
}>()

const emit = defineEmits<{
  close: []
  confirm: [payload: { records: Movie[]; skipped: number; categoryLabel: string }]
  notice: [payload: { title: string; message: string; type?: 'success' | 'warning' }]
}>()

const importFileInput = ref<HTMLInputElement | null>(null)
const importDraftWatched = ref<ImportDraftItem[]>([])
const importDraftUnwatched = ref<ImportDraftItem[]>([])
const importCardsReversed = ref(false)
const importInputTab = ref<'file' | 'paste'>('file')
const importPasteText = ref('')
const importPasteDefaultWatched = ref(false)
const importMediaType = ref(props.mediaTypes[0] || '电影')

function todayKey() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function normalizeImportTitle(rawTitle: string) {
  return rawTitle
    .replace(/^\s*(?:\[[xX✓√ ]\]|[✅☑✔⬜☐•●·\-—*]+|\d+\s*[.、)）])\s*/u, '')
    .replace(/[⭐★☆]+/g, '')
    .replace(/[（(]\s*\d+\s*集(?:剧)?\s*[）)]/g, '')
    .replace(/^[《「『【"](.+)[》」』】"]$/, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

function isValidImportTitle(value: string) {
  const cleaned = value.replace(/[\s·:：!！?？,，.。'"“”‘’《》()（）\-—_]/g, '')
  return cleaned.length >= 1 && !/^\d{1,4}$/.test(cleaned)
}

function titleKey(value: string) {
  return value.toLocaleLowerCase('zh-CN').replace(/[\s·:：!！?？,，.。'"“”‘’《》()（）\-—_]/g, '')
}

const totalImportDraftCount = computed(() => importDraftWatched.value.length + importDraftUnwatched.value.length)
const newImportDraftCount = computed(() => {
  return [...importDraftWatched.value, ...importDraftUnwatched.value]
    .filter((item) => !props.existingTitleKeys.has(titleKey(item.title)))
    .length
})

function isDraftDuplicate(title: string) {
  return props.existingTitleKeys.has(titleKey(title))
}

function addImportDraft(
  title: string,
  watched: boolean,
  extras: { year?: string; rating?: number | null; feeling?: string } = {},
) {
  const normalizedTitle = normalizeImportTitle(title)
  if (!isValidImportTitle(normalizedTitle)) return false
  const key = titleKey(normalizedTitle)
  const allDrafts = [...importDraftWatched.value, ...importDraftUnwatched.value]
  if (allDrafts.some((item) => titleKey(item.title) === key)) return false
  const item: ImportDraftItem = {
    id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: normalizedTitle,
    year: extras.year && /^\d{4}$/.test(extras.year) ? extras.year : undefined,
    rating: typeof extras.rating === 'number' && Number.isFinite(extras.rating) && extras.rating > 0
      ? Math.min(10, Math.max(1, Number(extras.rating.toFixed(1))))
      : null,
    feeling: extras.feeling?.trim() || undefined,
  }
  ;(watched ? importDraftWatched : importDraftUnwatched).value.push(item)
  return true
}

function parseImportText(text: string, defaultWatched = false) {
  let addedCount = 0
  let sectionWatched = defaultWatched
  text.split(/\r?\n/).forEach((rawLine) => {
    const line = rawLine.trim()
    if (!line || /^#+$/.test(line)) return
    const cleanHeading = line.replace(/^[#\s【\[]+|[：:\s】\]]+$/g, '')
    if (/^(已观看|已看|看过|watched)$/i.test(cleanHeading)) {
      sectionWatched = true
      return
    }
    if (/^(未观看|未看|待看|想看|unwatched|wishlist)$/i.test(cleanHeading)) {
      sectionWatched = false
      return
    }

    let watched = sectionWatched
    let body = line
    const checkMatch = body.match(/^\s*\[([xX✓√ ])\]\s*(.+)$/)
    if (checkMatch) {
      watched = checkMatch[1].trim() !== ''
      body = checkMatch[2]
    } else if (/^\s*[✅☑✔]/.test(body)) {
      watched = true
    } else if (/^\s*[⬜☐]/.test(body)) {
      watched = false
    }

    const inlineWatchedMatch = body.match(/[\s\-—|/,（(]+(已观看|已看|看过|未观看|未看|待看|想看)[）)]?\s*$/)
    if (inlineWatchedMatch) {
      watched = /已观看|已看|看过/.test(inlineWatchedMatch[1])
      body = body.slice(0, inlineWatchedMatch.index).trim()
    }

    let rating: number | null = null
    const ratingMatch = body.match(/(?:[\s\-—|/,]+|^)(\d(?:\.\d)?|10)\s*(?:分|\/10)\s*$/)
    if (ratingMatch) {
      rating = Number(ratingMatch[1])
      body = body.slice(0, ratingMatch.index).trim()
    }

    let year: string | undefined
    const yearMatch = body.match(/[\s（(]+((?:19|20)\d{2})[）)]?\s*$/)
    if (yearMatch) {
      year = yearMatch[1]
      body = body.slice(0, yearMatch.index).trim()
    }

    if (addImportDraft(body, watched, { year, rating })) addedCount += 1
  })
  return addedCount
}

function importWatchedValue(value: unknown) {
  const normalized = String(value ?? '').trim().toLowerCase()
  if (['x', '1', 'true', 'yes', 'y', '是', '已观看', '看过', '已看', 'watched'].includes(normalized)) return true
  if (['0', 'false', 'no', 'n', '否', '未观看', '未看', '待看', '想看', 'unwatched'].includes(normalized)) return false
  return null
}

async function parseImportWorkbook(buffer: ArrayBuffer) {
  const XLSX = await import('xlsx')
  const workbook = XLSX.read(buffer, { type: 'array' })
  let addedCount = 0
  workbook.SheetNames.forEach((sheetName) => {
    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, defval: '' }) as unknown[][]
    if (!rows.length) return
    const header = rows[0].map((cell) => String(cell).trim())
    const titleColumn = header.findIndex((cell) => /片名|电影|影片|标题|名称|title|name/i.test(cell))
    const watchedColumn = header.findIndex((cell) => /观看|状态|是否看过|已看|watched|status/i.test(cell))
    const yearColumn = header.findIndex((cell) => /年份|上映|年代|year/i.test(cell))
    const ratingColumn = header.findIndex((cell) => /评分|打分|分数|rating|score/i.test(cell))
    const reviewColumn = header.findIndex((cell) => /评价|短评|备注|感受|review|comment|note/i.test(cell))
    const hasHeader = titleColumn >= 0 || watchedColumn >= 0 || yearColumn >= 0
    rows.slice(hasHeader ? 1 : 0).forEach((row) => {
      const cells = row.map((cell) => String(cell).trim()).filter(Boolean)
      if (!cells.length) return
      const checklistCell = cells.find((cell) => /^\s*\[[xX✓√ ]\]\s*/.test(cell))
      if (checklistCell) {
        const match = checklistCell.match(/^\s*\[([xX✓√ ])\]\s*(.+)$/)
        if (match && addImportDraft(match[2], match[1].trim() !== '')) addedCount += 1
        return
      }
      const title = titleColumn >= 0
        ? String(row[titleColumn] ?? '')
        : cells.find((cell) => isValidImportTitle(cell) && importWatchedValue(cell) === null && !/^\d{4}$/.test(cell))
      if (!title) return
      const watched = watchedColumn >= 0
        ? importWatchedValue(row[watchedColumn]) ?? false
        : importWatchedValue(sheetName) ?? cells.map(importWatchedValue).find((value) => value !== null) ?? false
      const rawYear = yearColumn >= 0 ? String(row[yearColumn] ?? '').trim().slice(0, 4) : ''
      const rawRating = ratingColumn >= 0 ? Number(String(row[ratingColumn] ?? '').replace(/[^\d.]/g, '')) : NaN
      const rawFeeling = reviewColumn >= 0 ? String(row[reviewColumn] ?? '').trim() : ''
      if (addImportDraft(title, watched, {
        year: /^\d{4}$/.test(rawYear) ? rawYear : undefined,
        rating: Number.isFinite(rawRating) && rawRating > 0 ? rawRating : null,
        feeling: rawFeeling || undefined,
      })) addedCount += 1
    })
  })
  return addedCount
}

function parseImportJson(text: string) {
  const parsed = JSON.parse(text)
  const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.movies) ? parsed.movies : Array.isArray(parsed?.records) ? parsed.records : []
  let addedCount = 0
  list.forEach((item: any) => {
    const title = String(item?.title || item?.name || '').trim()
    if (!title) return
    const watched = typeof item?.watched === 'boolean' ? item.watched : (importWatchedValue(item?.status) ?? false)
    const year = String(item?.year || item?.releaseDate || '').slice(0, 4)
    const rating = Number(item?.personalRating ?? item?.rating)
    const feeling = String(item?.feeling || item?.review || '').trim()
    if (addImportDraft(title, watched, {
      year: /^\d{4}$/.test(year) ? year : undefined,
      rating: Number.isFinite(rating) && rating > 0 ? rating : null,
      feeling: feeling || undefined,
    })) addedCount += 1
  })
  return addedCount
}

async function handleImportFile(event: Event) {
  const input = event.currentTarget as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const extension = file.name.split('.').pop()?.toLowerCase()
    const addedCount = extension === 'xlsx' || extension === 'xls' || extension === 'csv'
      ? await parseImportWorkbook(await file.arrayBuffer())
      : extension === 'json'
        ? parseImportJson(await file.text())
        : parseImportText(await file.text(), importPasteDefaultWatched.value)
    emit('notice', {
      title: addedCount ? '文件解析完成' : '没有可导入条目',
      message: addedCount ? `已识别 ${addedCount} 部影片，核对分类与状态后点击确认导入。` : '未识别到有效片名，支持每行一部片名、[x]/[ ] 清单或表格文件。',
      type: addedCount ? 'success' : 'warning',
    })
  } catch {
    emit('notice', { title: '读取失败', message: '无法读取文件，请检查 TXT、Excel、CSV 或 JSON 格式。', type: 'warning' })
  } finally {
    input.value = ''
  }
}

function parsePastedImport() {
  const raw = importPasteText.value.trim()
  if (!raw) {
    emit('notice', { title: '请先粘贴片单', message: '每行一部电影名称，支持中英文、[x]/[ ] 标记或「已看/待看」分组。', type: 'warning' })
    return
  }
  const addedCount = parseImportText(raw, importPasteDefaultWatched.value)
  if (addedCount > 0) importPasteText.value = ''
  emit('notice', {
    title: addedCount ? `已解析 ${addedCount} 部影片` : '没有新增条目',
    message: addedCount ? '已在下方待导入列表中分类，确认无误后点击导入。' : '可能均已在待导入列表中或内容为空。',
    type: addedCount ? 'success' : 'warning',
  })
}

function downloadImportTemplate() {
  const sample = [
    '已观看：',
    '[x] 千与千寻 (2001) 9.5分',
    '[x] 星际穿越 (2014) 9分',
    '[x] 花样年华 (2000)',
    '',
    '未观看：',
    '[ ] 沙丘2 (2024)',
    '[ ] 机器人之梦 (2023)',
  ].join('\n')
  const blob = new Blob([sample], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'CineLog导入片单示例.txt'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  emit('notice', { title: '模板已下载', message: '可参考 CineLog导入片单示例.txt 编辑后导入。', type: 'success' })
}

function moveAllImportDrafts(toWatched: boolean) {
  if (toWatched) {
    if (!importDraftUnwatched.value.length) return
    importDraftWatched.value = [...importDraftWatched.value, ...importDraftUnwatched.value]
    importDraftUnwatched.value = []
  } else {
    if (!importDraftWatched.value.length) return
    importDraftUnwatched.value = [...importDraftUnwatched.value, ...importDraftWatched.value]
    importDraftWatched.value = []
  }
}

function moveImportDraft(item: ImportDraftItem, fromWatched: boolean) {
  const source = fromWatched ? importDraftWatched : importDraftUnwatched
  const target = fromWatched ? importDraftUnwatched : importDraftWatched
  source.value = source.value.filter((draft) => draft.id !== item.id)
  target.value.push(item)
}

function removeImportDraft(item: ImportDraftItem, watched: boolean) {
  const source = watched ? importDraftWatched : importDraftUnwatched
  source.value = source.value.filter((draft) => draft.id !== item.id)
}

function clearImportDrafts() {
  importDraftWatched.value = []
  importDraftUnwatched.value = []
}

function confirmImportDrafts() {
  const drafts = [
    ...importDraftWatched.value.map((item) => ({ ...item, watched: true })),
    ...importDraftUnwatched.value.map((item) => ({ ...item, watched: false })),
  ]
  if (!drafts.length) return
  const today = todayKey()
  const importable = drafts.filter((item) => !props.existingTitleKeys.has(titleKey(item.title)))
  const skipped = drafts.length - importable.length
  const categoryLabel = importMediaType.value || '电影'
  const records: Movie[] = importable.map((item, index) => ({
    id: `import-${Date.now()}-${index}`,
    source: 'import',
    title: item.title,
    originalTitle: item.title,
    meta: `片单导入 · ${categoryLabel}`,
    year: item.year || '待定',
    rating: item.watched && item.rating ? item.rating : null,
    personalRating: item.watched && item.rating ? item.rating : null,
    tmdbRating: null,
    tmdbVoteCount: 0,
    releaseDate: item.year ? `${item.year}-01-01` : '',
    originalLanguage: 'zh',
    genreIds: [],
    watched: item.watched,
    watchedDate: item.watched ? today : '',
    recordDate: today,
    poster: 'import',
    posterText: item.title,
    poster_path: '',
    backdrop_path: '',
    overview: '通过片单批量导入，可随时在详情页编辑或补充影片资料。',
    feeling: item.feeling || (item.watched ? '已观看，等待补充评价。' : '已加入待看清单。'),
  }))
  clearImportDrafts()
  emit('confirm', { records, skipped, categoryLabel })
}
</script>

<template>
  <div class="import-scroll-area">
    <div class="import-mode-tabs" role="tablist" aria-label="导入方式">
      <button type="button" role="tab" :aria-selected="importInputTab === 'file'" :class="{ selected: importInputTab === 'file' }" @click="importInputTab = 'file'"><Upload :size="13" />文件导入</button>
      <button type="button" role="tab" :aria-selected="importInputTab === 'paste'" :class="{ selected: importInputTab === 'paste' }" @click="importInputTab = 'paste'"><ClipboardList :size="13" />粘贴片单</button>
    </div>

    <div v-if="importInputTab === 'file'" class="import-batch-tool import-batch-tool--pro">
      <input ref="importFileInput" class="import-file-input" type="file" accept=".txt,.csv,.xlsx,.xls,.json,text/plain,text/csv,application/json,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" @change="handleImportFile" />
      <button type="button" class="import-file-trigger" @click="importFileInput?.click()">
        <FileText :size="18" />
        <span><strong>选择文件导入片单</strong><small>支持 TXT · Excel · CSV · JSON（中英文均可）</small></span>
        <Upload :size="15" />
      </button>
      <button type="button" class="import-template-btn" @click="downloadImportTemplate"><Download :size="12" />下载 TXT 导入示例模板</button>
    </div>

    <div v-else class="import-paste-box">
      <textarea v-model="importPasteText" rows="4" placeholder="每行粘贴一部片名（支持中英文、年份、评分）：&#10;已观看：&#10;千与千寻 (2001) 9.5分&#10;未观看：&#10;星际穿越 (2014)"></textarea>
      <div class="import-paste-controls">
        <div class="import-paste-default" role="group" aria-label="普通片名默认状态">
          <span>默认归入</span>
          <button type="button" :class="{ selected: !importPasteDefaultWatched }" @click="importPasteDefaultWatched = false">未观看</button>
          <button type="button" :class="{ selected: importPasteDefaultWatched }" @click="importPasteDefaultWatched = true">已观看</button>
        </div>
        <button type="button" class="import-parse-btn" @click="parsePastedImport"><Sparkles :size="13" />解析加入列表</button>
      </div>
    </div>

    <div class="import-category-bar">
      <span>导入分类</span>
      <div class="import-category-pills" role="group" aria-label="选择导入分类">
        <button v-for="type in mediaTypes" :key="type" type="button" :class="{ selected: importMediaType === type }" @click="importMediaType = type">{{ type }}</button>
      </div>
    </div>

    <section class="import-review">
      <header>
        <div>
          <strong>待导入列表</strong>
          <small>共 {{ totalImportDraftCount }} 部<template v-if="totalImportDraftCount > newImportDraftCount"> · 可新增 {{ newImportDraftCount }} 部</template></small>
        </div>
        <div class="import-batch-ops">
          <button type="button" :disabled="!importDraftUnwatched.length" @click="moveAllImportDrafts(true)">全已看</button>
          <button type="button" :disabled="!importDraftWatched.length" @click="moveAllImportDrafts(false)">全待看</button>
          <button type="button" :disabled="!totalImportDraftCount" aria-label="交换上下列表" @click="importCardsReversed = !importCardsReversed"><ArrowDownUp :size="12" /></button>
        </div>
      </header>
      <div class="import-card-stack" :class="{ reversed: importCardsReversed }">
        <section class="import-draft-card watched-card">
          <header><div><span></span><strong>已观看</strong></div><small>{{ importDraftWatched.length }} 部</small></header>
          <div class="import-draft-list">
            <article v-for="item in importDraftWatched" :key="item.id">
              <div>
                <Check :size="12" />
                <strong>{{ item.title }}</strong>
                <em v-if="item.year" class="import-meta-tag">{{ item.year }}</em>
                <em v-if="item.rating" class="import-meta-tag is-rating">{{ item.rating }}分</em>
                <em v-if="isDraftDuplicate(item.title)" class="import-dup-badge">已存在</em>
              </div>
              <span>
                <button type="button" aria-label="移动到未观看" @click="moveImportDraft(item, true)"><ArrowDownUp :size="12" /></button>
                <button type="button" aria-label="移除待导入条目" @click="removeImportDraft(item, true)"><Trash2 :size="12" /></button>
              </span>
            </article>
            <p v-if="!importDraftWatched.length">已观看片名会显示在这里</p>
          </div>
        </section>
        <section class="import-draft-card unwatched-card">
          <header><div><span></span><strong>未观看</strong></div><small>{{ importDraftUnwatched.length }} 部</small></header>
          <div class="import-draft-list">
            <article v-for="item in importDraftUnwatched" :key="item.id">
              <div>
                <span class="pending-dot"></span>
                <strong>{{ item.title }}</strong>
                <em v-if="item.year" class="import-meta-tag">{{ item.year }}</em>
                <em v-if="isDraftDuplicate(item.title)" class="import-dup-badge">已存在</em>
              </div>
              <span>
                <button type="button" aria-label="移动到已观看" @click="moveImportDraft(item, false)"><ArrowDownUp :size="12" /></button>
                <button type="button" aria-label="移除待导入条目" @click="removeImportDraft(item, false)"><Trash2 :size="12" /></button>
              </span>
            </article>
            <p v-if="!importDraftUnwatched.length">未观看片名会显示在这里</p>
          </div>
        </section>
      </div>
    </section>
  </div>
  <footer class="import-actions">
    <button type="button" :disabled="!totalImportDraftCount" @click="clearImportDrafts">清空</button>
    <button type="button" :disabled="!newImportDraftCount" @click="confirmImportDrafts"><Check :size="15" />确认导入 {{ newImportDraftCount ? `${newImportDraftCount} 部` : '' }}</button>
  </footer>
</template>
