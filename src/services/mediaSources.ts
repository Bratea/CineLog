import { Capacitor, CapacitorHttp } from '@capacitor/core'
import type { HttpResponse } from '@capacitor/core'

export type MediaSourceId = 'bangumi' | 'tmdb' | 'omdb' | 'douban'
export type SearchSourceMode = 'auto' | MediaSourceId

export interface AutoSearchResponse extends UnifiedSearchResponse {
  resolvedSource: MediaSourceId
  triedSources: MediaSourceId[]
}

export interface MediaSourceConfig {
  tmdbToken: string
  tmdbApiBase: string
  tmdbImageBase: string
  omdbApiKey: string
  doubanProxyBase: string
}

export interface UnifiedSearchResult {
  id: string
  source: MediaSourceId
  externalId: string
  title: string
  original_title: string
  release_date: string
  year: string
  vote_average: number | null
  vote_count: number
  original_language: string
  genre_ids: number[]
  genres?: string[]
  poster_path: string | null
  backdrop_path: string | null
  posterUrl: string
  backdropUrl: string
  overview: string
  sourceLabel: string
  subtitle?: string
  raw?: Record<string, any>
}

export interface UnifiedSearchResponse {
  results: UnifiedSearchResult[]
  page: number
  totalPages: number
  totalResults: number
}

export interface HttpResult {
  ok: boolean
  status: number
  json: () => Promise<any>
  text: () => Promise<string>
}

export const DEFAULT_TMDB_API_BASE = 'https://api.themoviedb.org/3'
export const DEFAULT_TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p'
export const BANGUMI_API_BASE = 'https://api.bgm.tv'
export const OMDB_API_BASE = 'https://www.omdbapi.com'

export const MEDIA_SOURCES: Array<{
  id: MediaSourceId
  label: string
  shortLabel: string
  badge: string
  description: string
}> = [
  { id: 'bangumi', label: 'Bangumi 番组', shortLabel: 'Bangumi', badge: '免Key直连', description: '动漫、动画电影与日剧中文资料，国内直连无需密钥' },
  { id: 'tmdb', label: 'TMDB', shortLabel: 'TMDB', badge: '资料最全', description: '电影高清海报、剧照、演职员与合集，支持自定义反代' },
  { id: 'omdb', label: 'OMDb (IMDb)', shortLabel: 'OMDb', badge: 'IMDb评分', description: '支持 IMDb / 烂番茄 / Metacritic 评分（英文检索为主）' },
  { id: 'douban', label: '豆瓣电影', shortLabel: '豆瓣', badge: '中文准确', description: '支持片名搜索或粘贴豆瓣链接；App端直连，网页端可配代理' },
]

export const AUTO_SOURCE_ORDER: MediaSourceId[] = ['bangumi', 'tmdb', 'omdb', 'douban']

export function normalizeSourceOrder(order?: unknown): MediaSourceId[] {
  const valid = new Set<MediaSourceId>(AUTO_SOURCE_ORDER)
  const list = Array.isArray(order)
    ? order.filter((item): item is MediaSourceId => typeof item === 'string' && valid.has(item as MediaSourceId))
    : []
  const unique = [...new Set(list)]
  for (const id of AUTO_SOURCE_ORDER) {
    if (!unique.includes(id)) unique.push(id)
  }
  return unique
}

export function isSourceConfigured(source: MediaSourceId, config: MediaSourceConfig): boolean {
  if (source === 'bangumi') return true
  if (source === 'tmdb') return Boolean(config.tmdbToken.trim())
  if (source === 'omdb') return Boolean(config.omdbApiKey.trim())
  if (source === 'douban') return Capacitor.isNativePlatform() || Boolean(config.doubanProxyBase.trim())
  return false
}

export function normalizeBaseUrl(url: string, fallback: string): string {
  const cleaned = String(url || '').trim().replace(/\/+$/, '')
  return cleaned || fallback
}

export async function executeHttpRequest(
  url: string,
  options: {
    method?: 'GET' | 'POST'
    headers?: Record<string, string>
    body?: any
    responseType?: 'json' | 'text'
    timeoutMs?: number
  } = {},
): Promise<HttpResult> {
  const method = options.method || 'GET'
  const headers = options.headers || {}
  const responseType = options.responseType || 'json'
  const timeoutMs = options.timeoutMs || 15000

  if (Capacitor.isNativePlatform()) {
    try {
      const requestOpts: any = {
        url,
        headers,
        connectTimeout: 10000,
        readTimeout: timeoutMs,
        responseType,
      }
      if (method === 'POST') requestOpts.data = options.body
      const response = await Promise.race<HttpResponse>([
        method === 'POST' ? CapacitorHttp.post(requestOpts) : CapacitorHttp.get(requestOpts),
        new Promise<HttpResponse>((_, reject) => window.setTimeout(() => reject(new Error('连接超时')), timeoutMs + 3000)),
      ])
      return {
        ok: response.status >= 200 && response.status < 300,
        status: response.status,
        json: async () => (typeof response.data === 'string' ? JSON.parse(response.data) : response.data),
        text: async () => (typeof response.data === 'string' ? response.data : JSON.stringify(response.data)),
      }
    } catch (error: any) {
      const message = String(error?.message || error || '')
      if (/timeout|timed out/i.test(message)) throw new Error('连接超时')
      if (/unable to resolve host|unknown host|dns/i.test(message)) throw new Error('无法解析目标域名，请检查网络或代理')
      throw new Error(message || '手机网络请求失败')
    }
  }

  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const fetchOpts: RequestInit = {
      method,
      headers,
      signal: controller.signal,
    }
    if (method === 'POST' && options.body !== undefined) {
      fetchOpts.body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body)
    }
    const response = await fetch(url, fetchOpts)
    return {
      ok: response.ok,
      status: response.status,
      json: () => response.json(),
      text: () => response.text(),
    }
  } catch (error: any) {
    if (error?.name === 'AbortError') throw new Error('连接超时')
    throw error
  } finally {
    window.clearTimeout(timer)
  }
}

export function buildTmdbRequest(
  base: string,
  path: string,
  token: string,
  params: Record<string, string> = {},
): { url: string; headers: Record<string, string> } {
  const credential = token.trim().replace(/^Bearer\s+/i, '').replace(/^['"]|['"]$/g, '').trim()
  const search = new URLSearchParams(params)
  const headers: Record<string, string> = { accept: 'application/json' }
  if (credential.startsWith('eyJ')) headers.Authorization = `Bearer ${credential}`
  else if (credential) search.set('api_key', credential)
  const cleanBase = normalizeBaseUrl(base, DEFAULT_TMDB_API_BASE)
  const fullUrl = `${cleanBase}${path.startsWith('/') ? path : `/${path}`}`
  const separator = fullUrl.includes('?') ? '&' : '?'
  return {
    url: search.toString() ? `${fullUrl}${separator}${search}` : fullUrl,
    headers,
  }
}

/* -------------------- Bangumi (番组计划) -------------------- */

export async function searchBangumi(query: string, page = 1): Promise<UnifiedSearchResponse> {
  const limit = 10
  const offset = (page - 1) * limit
  const url = `${BANGUMI_API_BASE}/v0/search/subjects?limit=${limit}&offset=${offset}`
  const response = await executeHttpRequest(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      accept: 'application/json',
    },
    body: {
      keyword: query,
      sort: 'match',
      filter: {
        type: [2, 6], // 2: 动画 / 动画电影, 6: 三次元影视
      },
    },
  })
  if (!response.ok) throw new Error(`Bangumi HTTP ${response.status}`)
  const data = await response.json()
  const items = Array.isArray(data?.data) ? data.data : []
  const total = Number(data?.total ?? items.length)
  const results: UnifiedSearchResult[] = items.map((item: any) => {
    const poster = item?.images?.large || item?.images?.common || item?.image || ''
    const date = String(item?.date || '')
    const score = typeof item?.score === 'number' && item.score > 0 ? Number(item.score.toFixed(1)) : null
    const tags = Array.isArray(item?.tags) ? item.tags.slice(0, 4).map((t: any) => t?.name).filter(Boolean) : []
    return {
      id: `bgm-${item.id}`,
      source: 'bangumi',
      externalId: String(item.id),
      title: item.name_cn || item.name || '未命名条目',
      original_title: item.name || item.name_cn || '',
      release_date: date,
      year: date.slice(0, 4) || '待定',
      vote_average: score,
      vote_count: Number(item?.rank ? 1000 : 0),
      original_language: item.type === 2 ? 'ja' : '',
      genre_ids: [],
      genres: tags.length ? tags : [item.type === 2 ? '动画' : '影视'],
      poster_path: null,
      backdrop_path: null,
      posterUrl: poster,
      backdropUrl: poster,
      overview: String(item?.summary || '').trim(),
      sourceLabel: 'Bangumi',
      subtitle: item.type === 2 ? '动画' : '三次元影视',
      raw: item,
    }
  })

  return {
    results,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    totalResults: total,
  }
}

export async function fetchBangumiDetails(subjectId: string) {
  const [subjectRes, personsRes] = await Promise.all([
    executeHttpRequest(`${BANGUMI_API_BASE}/v0/subjects/${subjectId}`, {
      headers: { accept: 'application/json' },
    }),
    executeHttpRequest(`${BANGUMI_API_BASE}/v0/subjects/${subjectId}/persons`, {
      headers: { accept: 'application/json' },
    }).catch(() => null),
  ])
  if (!subjectRes.ok) throw new Error(`Bangumi HTTP ${subjectRes.status}`)
  const subject = await subjectRes.json()
  const persons = personsRes?.ok ? await personsRes.json().catch(() => []) : []
  const personList = Array.isArray(persons) ? persons : []

  const directorEntry = personList.find((p: any) => /导演|监督|監督/i.test(String(p?.relation || '')))
  const castEntries = personList
    .filter((p: any) => p?.id !== directorEntry?.id)
    .slice(0, 8)
    .map((p: any) => ({
      id: `bgm-p-${p.id}`,
      name: p.name || '未知人员',
      role: p.relation || '演职员',
      profile_path: p?.images?.medium || p?.images?.grid || null,
    }))

  const tags = Array.isArray(subject?.tags) ? subject.tags.slice(0, 12).map((t: any) => t?.name).filter(Boolean) : []
  const poster = subject?.images?.large || subject?.images?.common || ''
  const score = typeof subject?.rating?.score === 'number' && subject.rating.score > 0
    ? Number(subject.rating.score.toFixed(1))
    : null
  const voteCount = Number(subject?.rating?.total || 0)

  const infobox = Array.isArray(subject?.infobox) ? subject.infobox : []
  const findInfo = (pattern: RegExp) => {
    const found = infobox.find((entry: any) => pattern.test(String(entry?.key || '')))
    if (!found) return ''
    if (typeof found.value === 'string') return found.value
    if (Array.isArray(found.value)) return found.value.map((v: any) => v?.v || '').filter(Boolean).join('、')
    return ''
  }

  const runtimeMatch = findInfo(/片长|时长|长度/i).match(/\d+/)
  const country = findInfo(/国家|地区|产地/i)
  const language = findInfo(/语言/i)

  return {
    title: subject.name_cn || subject.name,
    originalTitle: subject.name || subject.name_cn,
    overview: String(subject.summary || '').trim(),
    posterUrl: poster,
    backdropUrl: poster,
    releaseDate: subject.date || '',
    year: String(subject.date || '').slice(0, 4) || '待定',
    runtime: runtimeMatch ? Number(runtimeMatch[0]) : null,
    tmdbRating: score,
    tmdbVoteCount: voteCount,
    vote_average: score,
    vote_count: voteCount,
    genres: tags.slice(0, 5).map((name: string) => ({ name })),
    keywords: tags,
    director: directorEntry
      ? {
          id: `bgm-p-${directorEntry.id}`,
          name: directorEntry.name,
          role: directorEntry.relation || '导演',
          profile_path: directorEntry?.images?.medium || null,
        }
      : null,
    cast: castEntries,
    filmInfo: {
      countries: country ? [country] : [],
      languages: language ? [language] : [],
      originalLanguage: subject.type === 2 ? 'ja' : '',
      status: subject.platform || 'Bangumi 收录',
    },
    tagline: subject?.rating?.rank ? `Bangumi 排名 #${subject.rating.rank}` : '',
  }
}

/* -------------------- OMDb (IMDb / Rotten Tomatoes) -------------------- */

export async function searchOmdb(query: string, apiKey: string, page = 1): Promise<UnifiedSearchResponse> {
  const key = apiKey.trim()
  if (!key) throw new Error('请先在数据源设置中填写 OMDb API Key。')
  const params = new URLSearchParams({ apikey: key, s: query, page: String(page) })
  const response = await executeHttpRequest(`${OMDB_API_BASE}/?${params}`)
  if (!response.ok) throw new Error(`OMDb HTTP ${response.status}`)
  const data = await response.json()
  if (data?.Response === 'False') {
    if (/not found/i.test(String(data?.Error || ''))) {
      return { results: [], page, totalPages: 1, totalResults: 0 }
    }
    throw new Error(data?.Error || 'OMDb 搜索失败')
  }
  const items = Array.isArray(data?.Search) ? data.Search : []
  const total = Number(data?.totalResults || items.length)
  const results: UnifiedSearchResult[] = items.map((item: any) => {
    const poster = item.Poster && item.Poster !== 'N/A' ? item.Poster : ''
    const year = String(item.Year || '').slice(0, 4) || '待定'
    return {
      id: `omdb-${item.imdbID}`,
      source: 'omdb',
      externalId: String(item.imdbID),
      title: item.Title || 'Untitled',
      original_title: item.Title || '',
      release_date: year !== '待定' ? `${year}-01-01` : '',
      year,
      vote_average: null,
      vote_count: 0,
      original_language: 'en',
      genre_ids: [],
      genres: [item.Type === 'series' ? '剧集' : '电影'],
      poster_path: null,
      backdrop_path: null,
      posterUrl: poster,
      backdropUrl: poster,
      overview: '',
      sourceLabel: 'OMDb · IMDb',
      subtitle: item.imdbID,
      raw: item,
    }
  })

  return {
    results,
    page,
    totalPages: Math.max(1, Math.ceil(total / 10)),
    totalResults: total,
  }
}

export async function fetchOmdbDetails(imdbId: string, apiKey: string) {
  const key = apiKey.trim()
  if (!key) throw new Error('请先在数据源设置中填写 OMDb API Key。')
  const params = new URLSearchParams({ apikey: key, i: imdbId, plot: 'full' })
  const response = await executeHttpRequest(`${OMDB_API_BASE}/?${params}`)
  if (!response.ok) throw new Error(`OMDb HTTP ${response.status}`)
  const data = await response.json()
  if (data?.Response === 'False') throw new Error(data?.Error || 'OMDb 详情读取失败')

  const imdbRating = data.imdbRating && data.imdbRating !== 'N/A' ? Number(data.imdbRating) : null
  const votes = data.imdbVotes && data.imdbVotes !== 'N/A' ? Number(String(data.imdbVotes).replace(/,/g, '')) : 0
  const runtimeMatch = String(data.Runtime || '').match(/\d+/)
  const poster = data.Poster && data.Poster !== 'N/A' ? data.Poster : ''
  const ratingsBadge = Array.isArray(data.Ratings)
    ? data.Ratings.map((r: any) => `${r.Source.replace('Internet Movie Database', 'IMDb').replace('Rotten Tomatoes', '烂番茄')} ${r.Value}`).join(' · ')
    : ''
  const genres = data.Genre && data.Genre !== 'N/A'
    ? String(data.Genre).split(',').map((g) => ({ name: g.trim() })).filter((g) => g.name)
    : []
  const cast = data.Actors && data.Actors !== 'N/A'
    ? String(data.Actors).split(',').map((name, idx) => ({ id: `omdb-c-${idx}`, name: name.trim(), role: '主演', profile_path: null }))
    : []

  return {
    title: data.Title,
    originalTitle: data.Title,
    overview: data.Plot && data.Plot !== 'N/A' ? data.Plot : '',
    posterUrl: poster,
    backdropUrl: poster,
    releaseDate: data.Released && data.Released !== 'N/A' ? data.Released : '',
    year: String(data.Year || '').slice(0, 4) || '待定',
    runtime: runtimeMatch ? Number(runtimeMatch[0]) : null,
    certification: data.Rated && data.Rated !== 'N/A' ? data.Rated : '',
    tmdbRating: imdbRating,
    tmdbVoteCount: votes,
    vote_average: imdbRating,
    vote_count: votes,
    tagline: ratingsBadge,
    genres,
    director: data.Director && data.Director !== 'N/A'
      ? { id: 'omdb-dir', name: data.Director, role: '导演', profile_path: null }
      : null,
    cast,
    filmInfo: {
      countries: data.Country && data.Country !== 'N/A' ? String(data.Country).split(',').map((s) => s.trim()) : [],
      languages: data.Language && data.Language !== 'N/A' ? String(data.Language).split(',').map((s) => s.trim()) : [],
      originalLanguage: 'en',
      status: data.Awards && data.Awards !== 'N/A' ? data.Awards : 'OMDb 收录',
    },
  }
}

/* -------------------- Douban (豆瓣电影) -------------------- */

function wrapDoubanUrl(targetUrl: string, proxyBase: string): string {
  const proxy = proxyBase.trim()
  if (!proxy) return targetUrl
  if (proxy.includes('{url}')) return proxy.replace('{url}', encodeURIComponent(targetUrl))
  return `${proxy.replace(/\/+$/, '')}/${targetUrl}`
}

export async function searchDouban(query: string, proxyBase: string): Promise<UnifiedSearchResponse> {
  const trimmed = query.trim()
  const directSubjectMatch = trimmed.match(/movie\.douban\.com\/subject\/(\d+)/i)
  if (directSubjectMatch) {
    const detail = await fetchDoubanDetails(directSubjectMatch[1], proxyBase)
    const item: UnifiedSearchResult = {
      id: `douban-${directSubjectMatch[1]}`,
      source: 'douban',
      externalId: directSubjectMatch[1],
      title: detail.title || `豆瓣影片 #${directSubjectMatch[1]}`,
      original_title: detail.originalTitle || detail.title || '',
      release_date: detail.releaseDate || '',
      year: detail.year || '待定',
      vote_average: detail.tmdbRating ?? null,
      vote_count: detail.tmdbVoteCount || 0,
      original_language: 'zh',
      genre_ids: [],
      genres: (detail.genres || []).map((g: any) => g.name),
      poster_path: null,
      backdrop_path: null,
      posterUrl: detail.posterUrl || '',
      backdropUrl: detail.backdropUrl || '',
      overview: detail.overview || '',
      sourceLabel: '豆瓣电影',
      raw: detail,
    }
    return { results: [item], page: 1, totalPages: 1, totalResults: 1 }
  }

  const target = `https://movie.douban.com/j/subject_suggest?q=${encodeURIComponent(trimmed)}`
  const url = Capacitor.isNativePlatform() ? target : wrapDoubanUrl(target, proxyBase)
  try {
    const response = await executeHttpRequest(url, {
      headers: {
        accept: 'application/json',
        ...(Capacitor.isNativePlatform()
          ? { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36', Referer: 'https://movie.douban.com/' }
          : {}),
      },
    })
    if (!response.ok) throw new Error(`豆瓣 HTTP ${response.status}`)
    const list = await response.json()
    const items = Array.isArray(list) ? list : []
    const results: UnifiedSearchResult[] = items
      .filter((item: any) => item?.id && (item.type === 'movie' || !item.type))
      .map((item: any) => ({
        id: `douban-${item.id}`,
        source: 'douban',
        externalId: String(item.id),
        title: item.title || '未命名影片',
        original_title: item.sub_title || item.title || '',
        release_date: item.year ? `${item.year}-01-01` : '',
        year: String(item.year || '待定'),
        vote_average: null,
        vote_count: 0,
        original_language: 'zh',
        genre_ids: [],
        genres: ['豆瓣电影'],
        poster_path: null,
        backdrop_path: null,
        posterUrl: item.img || '',
        backdropUrl: item.img || '',
        overview: item.episode ? `共 ${item.episode} 集 · 选中查看完整简介` : '选中保存后在详情页补全豆瓣评分与简介。',
        sourceLabel: '豆瓣电影',
        raw: item,
      }))
    return { results, page: 1, totalPages: 1, totalResults: results.length }
  } catch (error: any) {
    if (!Capacitor.isNativePlatform() && !proxyBase.trim()) {
      throw new Error('浏览器端直连豆瓣受跨域限制：请在 Android 手机端直接搜索，或在「设置 → 数据源设置」填写豆瓣代理前缀，也可先切换免 Key 直连的 Bangumi。')
    }
    throw error
  }
}

export async function fetchDoubanDetails(subjectId: string, proxyBase: string) {
  const target = `https://movie.douban.com/subject/${subjectId}/`
  const url = Capacitor.isNativePlatform() ? target : wrapDoubanUrl(target, proxyBase)
  const response = await executeHttpRequest(url, {
    responseType: 'text',
    headers: Capacitor.isNativePlatform()
      ? { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36', Referer: 'https://movie.douban.com/' }
      : {},
  })
  if (!response.ok) throw new Error(`豆瓣详情 HTTP ${response.status}`)
  const html = await response.text()
  const jsonLdMatch = html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i)
  if (!jsonLdMatch) throw new Error('未能解析豆瓣影片信息，可能触发了访问校验')

  // Douban JSON-LD sometimes contains unescaped newlines inside strings.
  const sanitized = jsonLdMatch[1].replace(/[\r\n]+/g, ' ').trim()
  const ld = JSON.parse(sanitized)
  const ratingVal = Number(ld?.aggregateRating?.ratingValue || 0)
  const ratingCount = Number(ld?.aggregateRating?.ratingCount || 0)
  const durationMatch = String(ld?.duration || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?/i)
  const runtime = durationMatch
    ? (Number(durationMatch[1] || 0) * 60 + Number(durationMatch[2] || 0)) || null
    : null
  const directors = Array.isArray(ld?.director) ? ld.director : []
  const actors = Array.isArray(ld?.actor) ? ld.actor : []
  const genres = Array.isArray(ld?.genre) ? ld.genre.map((name: string) => ({ name })) : []
  const datePublished = String(ld?.datePublished || '')

  return {
    title: ld?.name || '',
    originalTitle: ld?.name || '',
    overview: String(ld?.description || '').trim(),
    posterUrl: ld?.image || '',
    backdropUrl: ld?.image || '',
    releaseDate: datePublished,
    year: datePublished.slice(0, 4) || '待定',
    runtime,
    tmdbRating: ratingVal > 0 ? Number(ratingVal.toFixed(1)) : null,
    tmdbVoteCount: ratingCount,
    vote_average: ratingVal > 0 ? Number(ratingVal.toFixed(1)) : null,
    vote_count: ratingCount,
    genres,
    director: directors[0] ? { id: `db-d-0`, name: directors[0].name, role: '导演', profile_path: null } : null,
    cast: actors.slice(0, 8).map((a: any, idx: number) => ({ id: `db-c-${idx}`, name: a.name, role: '演员', profile_path: null })),
    tagline: ratingVal > 0 ? `豆瓣评分 ${ratingVal.toFixed(1)}` : '',
  }
}

/* -------------------- Unified TMDB Search -------------------- */

export async function searchTmdbUnified(
  query: string,
  config: MediaSourceConfig,
  page = 1,
): Promise<UnifiedSearchResponse> {
  if (!config.tmdbToken.trim()) {
    throw new Error('请先在数据源设置中填写 TMDB API 密钥，或切换免 Key 直连的 Bangumi。')
  }
  const req = buildTmdbRequest(config.tmdbApiBase, '/search/movie', config.tmdbToken, {
    query,
    language: 'zh-CN',
    include_adult: 'false',
    page: String(page),
  })
  const response = await executeHttpRequest(req.url, { headers: req.headers })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const data = await response.json()
  const imageBase = normalizeBaseUrl(config.tmdbImageBase, DEFAULT_TMDB_IMAGE_BASE)
  const items = Array.isArray(data?.results) ? data.results : []

  const results: UnifiedSearchResult[] = items.map((item: any) => ({
    id: `tmdb-${item.id}`,
    source: 'tmdb',
    externalId: String(item.id),
    title: item.title || item.original_title || '未命名影片',
    original_title: item.original_title || item.title || '',
    release_date: item.release_date || '',
    year: String(item.release_date || '').slice(0, 4) || '待定',
    vote_average: typeof item.vote_average === 'number' ? item.vote_average : null,
    vote_count: Number(item.vote_count || 0),
    original_language: item.original_language || '',
    genre_ids: Array.isArray(item.genre_ids) ? item.genre_ids : [],
    poster_path: item.poster_path || null,
    backdrop_path: item.backdrop_path || null,
    posterUrl: item.poster_path ? `${imageBase}/w185${item.poster_path}` : '',
    backdropUrl: item.backdrop_path ? `${imageBase}/w500${item.backdrop_path}` : '',
    overview: item.overview || '',
    sourceLabel: 'TMDB',
    raw: item,
  }))

  return {
    results,
    page,
    totalPages: Math.min(Number(data?.total_pages || 1), 500),
    totalResults: Number(data?.total_results ?? results.length),
  }
}

export async function searchMediaBySource(
  source: MediaSourceId,
  query: string,
  config: MediaSourceConfig,
  page = 1,
): Promise<UnifiedSearchResponse> {
  if (source === 'bangumi') return searchBangumi(query, page)
  if (source === 'omdb') return searchOmdb(query, config.omdbApiKey, page)
  if (source === 'douban') return searchDouban(query, config.doubanProxyBase)
  return searchTmdbUnified(query, config, page)
}

export async function searchMediaAuto(
  query: string,
  config: MediaSourceConfig,
  page = 1,
  customOrder?: MediaSourceId[],
): Promise<AutoSearchResponse> {
  const baseOrder = normalizeSourceOrder(customOrder)
  const isDoubanLink = /movie\.douban\.com\/subject\/\d+/i.test(query)
  const ordered: MediaSourceId[] = isDoubanLink
    ? ['douban', ...baseOrder.filter((id) => id !== 'douban')]
    : baseOrder

  const candidates = ordered.filter((id) => isSourceConfigured(id, config))
  const queue = candidates.length ? candidates : (['bangumi'] as MediaSourceId[])
  const triedSources: MediaSourceId[] = []
  let lastError: unknown = null

  for (const source of queue) {
    triedSources.push(source)
    try {
      const response = await searchMediaBySource(source, query, config, page)
      if (response.results.length > 0) {
        return { ...response, resolvedSource: source, triedSources }
      }
    } catch (error) {
      lastError = error
    }
  }

  if (lastError && triedSources.length === 1) throw lastError
  return {
    results: [],
    page,
    totalPages: 1,
    totalResults: 0,
    resolvedSource: triedSources[0] || 'bangumi',
    triedSources,
  }
}

export async function testMediaSourceConnection(
  source: MediaSourceId,
  config: MediaSourceConfig,
): Promise<{ ok: boolean; message: string }> {
  try {
    if (source === 'bangumi') {
      const res = await searchBangumi('千与千寻', 1)
      return { ok: true, message: `Bangumi 连接成功（找到 ${res.totalResults} 条相关资料，免 Key 直连）。` }
    }
    if (source === 'omdb') {
      if (!config.omdbApiKey.trim()) return { ok: false, message: '请先填写 OMDb API Key。' }
      const res = await searchOmdb('Interstellar', config.omdbApiKey, 1)
      return { ok: true, message: `OMDb 连接成功（找到 ${res.totalResults} 条 IMDb 记录）。` }
    }
    if (source === 'douban') {
      const res = await searchDouban('星际穿越', config.doubanProxyBase)
      return { ok: true, message: `豆瓣连接成功（返回 ${res.results.length} 条影片建议）。` }
    }
    // TMDB
    const token = config.tmdbToken.trim()
    const base = normalizeBaseUrl(config.tmdbApiBase, DEFAULT_TMDB_API_BASE)
    const imageBase = normalizeBaseUrl(config.tmdbImageBase, DEFAULT_TMDB_IMAGE_BASE)
    if (!token) return { ok: false, message: '请先填写 TMDB API 密钥。' }
    const apiUrl = new URL(base)
    const imgUrl = new URL(imageBase)
    if (apiUrl.protocol !== 'https:' || imgUrl.protocol !== 'https:') {
      return { ok: false, message: 'TMDB API 与图片地址必须使用 HTTPS。' }
    }
    const req = buildTmdbRequest(base, '/configuration', token)
    const response = await executeHttpRequest(req.url, { headers: req.headers })
    if (!response.ok) {
      if (response.status === 401) return { ok: false, message: 'TMDB API 密钥无效（HTTP 401）。' }
      if (response.status === 403) return { ok: false, message: 'TMDB 密钥无访问权限（HTTP 403）。' }
      return { ok: false, message: `连接失败（HTTP ${response.status}）。` }
    }
    return { ok: true, message: 'TMDB 连接成功。' }
  } catch (error: any) {
    return { ok: false, message: error?.message || '连接失败，请检查网络或配置。' }
  }
}
