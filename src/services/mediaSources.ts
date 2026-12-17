import { Capacitor, CapacitorHttp } from '@capacitor/core'
import type { HttpResponse } from '@capacitor/core'

export type MediaSourceId = 'douban' | 'maoyan' | 'bangumi' | 'tmdb' | 'omdb'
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
export const MAOYAN_API_BASE = 'https://m.maoyan.com'

const MOBILE_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'

export const MEDIA_SOURCES: Array<{
  id: MediaSourceId
  label: string
  shortLabel: string
  badge: string
  description: string
}> = [
  { id: 'douban', label: '豆瓣电影', shortLabel: '豆瓣', badge: '国内直连', description: '免VPN免Key直连 · 评分、演职员头像、高清剧照、预告片与中文简介最全' },
  { id: 'maoyan', label: '猫眼电影', shortLabel: '猫眼', badge: '国内极速', description: '免VPN免Key直连 · 美团国内极速图片CDN，院线新片、剧照与预告片秒开' },
  { id: 'bangumi', label: 'Bangumi 番组', shortLabel: 'Bangumi', badge: '动漫直连', description: '免VPN免Key直连 · 动画电影、番剧、声优角色与关联系列资料最全' },
  { id: 'tmdb', label: 'TMDB', shortLabel: 'TMDB', badge: '需代理/Key', description: '海外电影资料库，支持自定义反代地址与 API 密钥' },
  { id: 'omdb', label: 'OMDb (IMDb)', shortLabel: 'OMDb', badge: 'IMDb评分', description: '支持 IMDb / 烂番茄 / Metacritic 评分（英文检索为主，需 Key）' },
]

export const AUTO_SOURCE_ORDER: MediaSourceId[] = ['douban', 'maoyan', 'bangumi', 'tmdb', 'omdb']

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
  if (source === 'douban' || source === 'maoyan') {
    return Capacitor.isNativePlatform() || Boolean(config.doubanProxyBase.trim())
  }
  if (source === 'tmdb') return Boolean(config.tmdbToken.trim())
  if (source === 'omdb') return Boolean(config.omdbApiKey.trim())
  return false
}

export function normalizeBaseUrl(raw: string | undefined, fallback: string): string {
  const cleaned = String(raw || '').trim().replace(/\/+$/, '')
  return cleaned || fallback
}

function toHttpsUrl(raw?: string | null): string {
  const url = String(raw || '').trim()
  if (!url) return ''
  if (url.startsWith('//')) return `https:${url}`
  if (url.startsWith('http://')) return `https://${url.slice(7)}`
  return url
}

function cleanMaoyanImage(raw?: string | null, size = '465.640'): string {
  const url = toHttpsUrl(raw)
  if (!url) return ''
  return url.replace(/\/w\.h\//g, `/${size}/`)
}

function wrapProxyUrl(targetUrl: string, proxyBase: string): string {
  const proxy = proxyBase.trim()
  if (!proxy) return targetUrl
  if (proxy.includes('{url}')) return proxy.replace('{url}', encodeURIComponent(targetUrl))
  return `${proxy.replace(/\/+$/, '')}/${targetUrl}`
}

export async function executeHttpRequest(
  url: string,
  options: {
    method?: 'GET' | 'POST'
    headers?: Record<string, string>
    body?: any
    timeoutMs?: number
    responseType?: 'json' | 'text'
  } = {},
): Promise<HttpResult> {
  const method = options.method || 'GET'
  const headers = options.headers || {}
  const timeoutMs = options.timeoutMs ?? 12000

  if (Capacitor.isNativePlatform()) {
    try {
      const req: any = {
        url,
        headers,
        connectTimeout: timeoutMs,
        readTimeout: timeoutMs,
      }
      if (options.responseType === 'text') req.responseType = 'text'
      if (method === 'POST' && options.body !== undefined) req.data = options.body
      const response: HttpResponse = method === 'POST'
        ? await CapacitorHttp.post(req)
        : await CapacitorHttp.get(req)
      const data = response.data
      return {
        ok: response.status >= 200 && response.status < 300,
        status: response.status,
        json: async () => (typeof data === 'string' ? JSON.parse(data) : data),
        text: async () => (typeof data === 'string' ? data : JSON.stringify(data)),
      }
    } catch (error: any) {
      const message = String(error?.message || error || '')
      if (/timeout|timed out/i.test(message)) throw new Error('连接超时，请检查网络或切换数据源')
      if (/unable to resolve host|unknown host|dns/i.test(message)) throw new Error('无法解析目标域名，请检查网络或切换国内数据源')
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

/* -------------------- Douban (豆瓣电影 · 国内免VPN直连) -------------------- */

function parseDoubanPubdates(pubdates: unknown): Array<{ country: string; date: string; certification: string; type: number }> {
  if (!Array.isArray(pubdates)) return []
  return pubdates
    .map((raw) => String(raw || '').trim())
    .filter(Boolean)
    .map((entry) => {
      const m = entry.match(/^(\d{4}(?:-\d{2}(?:-\d{2})?)?)\s*(?:\(([^)]+)\))?/)
      return {
        date: m?.[1] || entry,
        country: m?.[2] || '上映',
        certification: '',
        type: 3,
      }
    })
}

export async function searchDouban(query: string, proxyBase: string): Promise<UnifiedSearchResponse> {
  const trimmed = query.trim()
  const directSubjectMatch = trimmed.match(/douban\.com\/(?:movie\/)?subject\/(\d+)/i)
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
  const url = Capacitor.isNativePlatform() ? target : wrapProxyUrl(target, proxyBase)
  try {
    const response = await executeHttpRequest(url, {
      headers: {
        accept: 'application/json',
        ...(Capacitor.isNativePlatform()
          ? { 'User-Agent': MOBILE_UA, Referer: 'https://movie.douban.com/' }
          : {}),
      },
    })
    if (!response.ok) throw new Error(`豆瓣 HTTP ${response.status}`)
    const list = await response.json()
    const items = Array.isArray(list) ? list : []
    const results: UnifiedSearchResult[] = items
      .filter((item: any) => item?.id && (!item.type || item.type === 'movie' || item.type === 'tv'))
      .map((item: any) => {
        const poster = toHttpsUrl(item.img)
        return {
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
          genres: [item.episode ? '剧集' : '电影'],
          poster_path: null,
          backdrop_path: null,
          posterUrl: poster,
          backdropUrl: poster,
          overview: item.episode ? `共 ${item.episode} 集 · 保存后自动补全豆瓣详情与剧照` : '保存后自动补全豆瓣评分、演职员头像与高清剧照。',
          sourceLabel: '豆瓣电影',
          subtitle: item.year ? `${item.year} · 豆瓣` : '豆瓣电影',
          raw: item,
        }
      })
    return { results, page: 1, totalPages: 1, totalResults: results.length }
  } catch (error: any) {
    if (!Capacitor.isNativePlatform() && !proxyBase.trim()) {
      throw new Error('浏览器端直连豆瓣受跨域限制：Android 手机端可免 VPN 直接搜索，网页端可先切换免 Key 的 Bangumi。')
    }
    throw error
  }
}

export async function fetchDoubanDetails(subjectId: string, proxyBase: string) {
  const rexxarHeaders = Capacitor.isNativePlatform()
    ? {
        accept: 'application/json',
        'User-Agent': MOBILE_UA,
        Referer: `https://m.douban.com/movie/subject/${subjectId}/`,
      }
    : { accept: 'application/json' }

  const makeUrl = (target: string) => (Capacitor.isNativePlatform() ? target : wrapProxyUrl(target, proxyBase))

  // Primary: Douban Mobile Rexxar JSON API (fast, structured, full credits + stills + trailers)
  try {
    let kind: 'movie' | 'tv' = 'movie'
    let detailRes = await executeHttpRequest(
      makeUrl(`https://m.douban.com/rexxar/api/v2/movie/${subjectId}`),
      { headers: rexxarHeaders },
    )
    if (detailRes.status === 404) {
      kind = 'tv'
      detailRes = await executeHttpRequest(
        makeUrl(`https://m.douban.com/rexxar/api/v2/tv/${subjectId}`),
        { headers: rexxarHeaders },
      )
    }

    if (detailRes.ok) {
      const db = await detailRes.json()
      const [creditsRes, photosRes] = await Promise.all([
        executeHttpRequest(
          makeUrl(`https://m.douban.com/rexxar/api/v2/${kind}/${subjectId}/credits`),
          { headers: rexxarHeaders },
        ).catch(() => null),
        executeHttpRequest(
          makeUrl(`https://m.douban.com/rexxar/api/v2/${kind}/${subjectId}/photos?start=0&count=12`),
          { headers: rexxarHeaders },
        ).catch(() => null),
      ])

      const creditsData = creditsRes?.ok ? await creditsRes.json().catch(() => null) : null
      const photosData = photosRes?.ok ? await photosRes.json().catch(() => null) : null
      const creditItems: any[] = Array.isArray(creditsData?.items) ? creditsData.items : []
      const photoItems: any[] = Array.isArray(photosData?.photos) ? photosData.photos : []

      const ratingVal = Number(db?.rating?.value || 0)
      const ratingCount = Number(db?.rating?.count || 0)
      const durationStr = Array.isArray(db?.durations) ? String(db.durations[0] || '') : ''
      const runtimeMatch = durationStr.match(/\d+/)
      const runtime = runtimeMatch ? Number(runtimeMatch[0]) : null

      const releases = parseDoubanPubdates(db?.pubdate)
      const releaseDate = releases[0]?.date || (db?.year ? `${db.year}` : '')
      const year = String(db?.year || releaseDate.slice(0, 4) || '待定')

      const posterUrl = toHttpsUrl(db?.pic?.large || db?.pic?.normal || db?.cover_url)
      const stills = photoItems
        .map((p: any) => toHttpsUrl(p?.image?.large?.url || p?.image?.normal?.url || p?.image?.small?.url))
        .filter(Boolean)
        .slice(0, 10)
      const backdropUrl = stills[0] || posterUrl

      const directorItems = creditItems.filter((c) => /导演|director/i.test(String(c?.category || c?.simple_character || '')))
      const actorItems = creditItems.filter((c) => /演员|配音|actor/i.test(String(c?.category || c?.character || '')))
      const crewItems = creditItems
        .filter((c) => !/演员|actor/i.test(String(c?.category || '')))
        .slice(0, 10)
        .map((c, idx) => ({
          id: `db-crew-${c.id || idx}`,
          name: c.name || '未知',
          role: c.category || c.simple_character || '主创',
          profile_path: toHttpsUrl(c?.avatar?.large || c?.avatar?.normal) || null,
        }))

      const fallbackDirectors = Array.isArray(db?.directors) ? db.directors : []
      const fallbackActors = Array.isArray(db?.actors) ? db.actors : []

      const director = directorItems[0]
        ? {
            id: `db-d-${directorItems[0].id || 0}`,
            name: directorItems[0].name,
            role: '导演',
            profile_path: toHttpsUrl(directorItems[0]?.avatar?.large || directorItems[0]?.avatar?.normal) || null,
          }
        : fallbackDirectors[0]
          ? { id: 'db-d-0', name: fallbackDirectors[0].name, role: '导演', profile_path: null }
          : null

      const cast = (actorItems.length ? actorItems : fallbackActors)
        .slice(0, 10)
        .map((a: any, idx: number) => ({
          id: `db-c-${a.id || idx}`,
          name: a.name || '未知演员',
          role: a.simple_character || a.category || '主演',
          profile_path: toHttpsUrl(a?.avatar?.large || a?.avatar?.normal) || null,
        }))

      const genres = Array.isArray(db?.genres) ? db.genres.map((name: string) => ({ name })) : []
      const countries = Array.isArray(db?.countries) ? db.countries.filter(Boolean) : []
      const languages = Array.isArray(db?.languages) ? db.languages.filter(Boolean) : []
      const aka = Array.isArray(db?.aka) ? db.aka.filter(Boolean) : []
      const tags = Array.isArray(db?.tags) ? db.tags.map((t: any) => t?.name || t).filter(Boolean) : []
      const keywords = [...new Set([...genres.map((g: any) => g.name), ...tags, ...aka.slice(0, 4)])].slice(0, 12)

      const trailers = Array.isArray(db?.trailers) ? db.trailers : []
      const videos = trailers
        .filter((t: any) => t?.video_url)
        .slice(0, 6)
        .map((t: any, idx: number) => ({
          id: `db-v-${t.id || idx}`,
          name: t.title || '官方预告片',
          type: t.type_name || '预告片',
          official: true,
          url: toHttpsUrl(t.video_url),
        }))

      const honorTitle = Array.isArray(db?.honor_infos) && db.honor_infos[0]?.title
        ? `${db.honor_infos[0].title}${db.honor_infos[0].rank ? ` No.${db.honor_infos[0].rank}` : ''}`
        : ''

      const posters = [
        ...(posterUrl ? [{ file_path: posterUrl, width: 600, height: 900, language: 'ZH' }] : []),
        ...stills.slice(0, 5).map((file_path) => ({ file_path, width: 900, height: 600, language: 'STILL' })),
      ]

      return {
        source: 'douban' as const,
        externalId: subjectId,
        title: db?.title || '',
        originalTitle: db?.original_title || aka[0] || db?.title || '',
        overview: String(db?.intro || '').trim(),
        posterUrl,
        backdropUrl,
        releaseDate,
        year,
        runtime,
        tmdbRating: ratingVal > 0 ? Number(ratingVal.toFixed(1)) : null,
        tmdbVoteCount: ratingCount,
        vote_average: ratingVal > 0 ? Number(ratingVal.toFixed(1)) : null,
        vote_count: ratingCount,
        genres,
        keywords,
        director,
        cast,
        crew: crewItems,
        stills,
        posters,
        releases,
        videos,
        trailerUrl: videos[0]?.url || '',
        filmInfo: {
          countries,
          languages,
          originalLanguage: languages[0] || countries[0] || 'ZH',
          status: db?.episodes_count ? `共 ${db.episodes_count} 集` : (db?.is_released ? '已上映' : '待上映'),
        },
        tagline: honorTitle || (aka[0] ? `又名：${aka[0]}` : (ratingVal > 0 ? `豆瓣评分 ${ratingVal.toFixed(1)}` : '')),
      }
    }
  } catch {
    // Fall through to HTML JSON-LD fallback below
  }

  // Fallback: PC HTML JSON-LD
  const target = `https://movie.douban.com/subject/${subjectId}/`
  const url = makeUrl(target)
  const response = await executeHttpRequest(url, {
    responseType: 'text',
    headers: Capacitor.isNativePlatform()
      ? { 'User-Agent': MOBILE_UA, Referer: 'https://movie.douban.com/' }
      : {},
  })
  if (!response.ok) throw new Error(`豆瓣详情 HTTP ${response.status}`)
  const html = await response.text()
  const jsonLdMatch = html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i)
  if (!jsonLdMatch) throw new Error('未能解析豆瓣影片信息，可能触发了访问校验')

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
  const posterUrl = toHttpsUrl(ld?.image)

  return {
    source: 'douban' as const,
    externalId: subjectId,
    title: ld?.name || '',
    originalTitle: ld?.name || '',
    overview: String(ld?.description || '').trim(),
    posterUrl,
    backdropUrl: posterUrl,
    releaseDate: datePublished,
    year: datePublished.slice(0, 4) || '待定',
    runtime,
    tmdbRating: ratingVal > 0 ? Number(ratingVal.toFixed(1)) : null,
    tmdbVoteCount: ratingCount,
    vote_average: ratingVal > 0 ? Number(ratingVal.toFixed(1)) : null,
    vote_count: ratingCount,
    genres,
    director: directors[0] ? { id: 'db-d-0', name: directors[0].name, role: '导演', profile_path: null } : null,
    cast: actors.slice(0, 8).map((a: any, idx: number) => ({ id: `db-c-${idx}`, name: a.name, role: '演员', profile_path: null })),
    tagline: ratingVal > 0 ? `豆瓣评分 ${ratingVal.toFixed(1)}` : '',
  }
}

/* -------------------- Maoyan (猫眼电影 · 国内极速免VPN直连) -------------------- */

export async function searchMaoyan(query: string, proxyBase: string): Promise<UnifiedSearchResponse> {
  const target = `${MAOYAN_API_BASE}/ajax/search?kw=${encodeURIComponent(query.trim())}&cityId=1&stype=-1`
  const url = Capacitor.isNativePlatform() ? target : wrapProxyUrl(target, proxyBase)
  try {
    const response = await executeHttpRequest(url, {
      headers: {
        accept: 'application/json',
        ...(Capacitor.isNativePlatform()
          ? { 'User-Agent': MOBILE_UA, Referer: 'https://m.maoyan.com/' }
          : {}),
      },
    })
    if (!response.ok) throw new Error(`猫眼 HTTP ${response.status}`)
    const data = await response.json()
    const list: any[] = Array.isArray(data?.movies?.list) ? data.movies.list : []
    const results: UnifiedSearchResult[] = list.map((item: any) => {
      const poster = cleanMaoyanImage(item.img, '465.640')
      const rt = String(item.rt || '')
      const year = rt.slice(0, 4) || '待定'
      const score = Number(item.sc || 0)
      const genres = String(item.cat || '').split(/[,，、/]/).map((s) => s.trim()).filter(Boolean)
      return {
        id: `maoyan-${item.id}`,
        source: 'maoyan',
        externalId: String(item.id),
        title: item.nm || '未命名影片',
        original_title: item.enm || item.nm || '',
        release_date: rt,
        year,
        vote_average: score > 0 ? Number(score.toFixed(1)) : null,
        vote_count: Number(item.wish || 0),
        original_language: 'zh',
        genre_ids: [],
        genres: genres.length ? genres : ['电影'],
        poster_path: null,
        backdrop_path: null,
        posterUrl: poster,
        backdropUrl: poster,
        overview: [item.dir ? `导演：${item.dir}` : '', item.star ? `主演：${item.star}` : '', item.pubDesc || ''].filter(Boolean).join(' · '),
        sourceLabel: '猫眼电影',
        subtitle: item.pubDesc || '猫眼院线资料',
        raw: item,
      }
    })
    return {
      results,
      page: 1,
      totalPages: 1,
      totalResults: Number(data?.movies?.total || results.length),
    }
  } catch (error: any) {
    if (!Capacitor.isNativePlatform() && !proxyBase.trim()) {
      throw new Error('浏览器端直连猫眼受跨域限制：Android 手机端可免 VPN 极速直连，网页端请先切换 Bangumi 或配置代理。')
    }
    throw error
  }
}

export async function fetchMaoyanDetails(movieId: string, proxyBase: string) {
  const target = `${MAOYAN_API_BASE}/ajax/detailmovie?movieId=${encodeURIComponent(movieId)}`
  const url = Capacitor.isNativePlatform() ? target : wrapProxyUrl(target, proxyBase)
  const response = await executeHttpRequest(url, {
    headers: {
      accept: 'application/json',
      ...(Capacitor.isNativePlatform()
        ? { 'User-Agent': MOBILE_UA, Referer: `https://m.maoyan.com/movie/${movieId}` }
        : {}),
    },
  })
  if (!response.ok) throw new Error(`猫眼详情 HTTP ${response.status}`)
  const data = await response.json()
  const m = data?.detailMovie
  if (!m) throw new Error('猫眼未返回影片详情')

  const posterUrl = cleanMaoyanImage(m.img, '600.840')
  const stills = (Array.isArray(m.photos) ? m.photos : [])
    .map((p: string) => cleanMaoyanImage(p, '800.480'))
    .filter(Boolean)
    .slice(0, 10)
  const backdropUrl = toHttpsUrl(m.albumImg) || toHttpsUrl(m.videoImg) || stills[0] || posterUrl

  const score = Number(m.sc || 0)
  const voteCount = Number(m.snum || m.wish || 0)
  const genres = String(m.cat || '').split(/[,，、/]/).map((s) => s.trim()).filter(Boolean).map((name) => ({ name }))
  const directors = String(m.dir || '').split(/[,，、/]/).map((s) => s.trim()).filter(Boolean)
  const stars = String(m.star || '').split(/[,，、/]/).map((s) => s.trim()).filter(Boolean)
  const countries = String(m.src || '').split(/[,，、/]/).map((s) => s.trim()).filter(Boolean)
  const languages = String(m.oriLang || '').split(/[,，、/]/).map((s) => s.trim()).filter(Boolean)
  const versions = String(m.ver || '').split(/[/,，]/).map((s) => s.trim()).filter(Boolean)
  const aliases = String(m.filmAlias || '').split(/[/,，、]/).map((s) => s.trim()).filter(Boolean)

  // Multi-region releases from `fra` + `frt`
  const regions = String(m.fra || '').split(/[,，]/).map((s) => s.trim()).filter(Boolean)
  const regionDates = String(m.frt || '').split(/[,，]/).map((s) => s.trim()).filter(Boolean)
  const releases: Array<{ country: string; date: string; certification: string; type: number }> = []
  if (m.rt) {
    releases.push({
      country: countries[0] || '中国大陆',
      date: String(m.rt),
      certification: versions[0] || '',
      type: 3,
    })
  }
  regions.forEach((country, idx) => {
    const date = regionDates[idx] || ''
    if (country && date) {
      releases.push({ country, date, certification: '', type: 3 })
    }
  })

  const trailerUrl = toHttpsUrl(m.vd || m.videourl)
  const videos = trailerUrl
    ? [{ id: `my-v-${movieId}`, name: m.videoName || `${m.nm || '影片'} 官方预告片`, type: '预告片', official: true, url: trailerUrl }]
    : []

  const crew = [
    ...directors.map((name, idx) => ({ id: `my-dir-${idx}`, name, role: '导演', profile_path: null })),
    ...(m.musicStar ? [{ id: 'my-music-0', name: String(m.musicStar), role: '配乐/主题曲', profile_path: null }] : []),
  ]

  const posters = [
    ...(posterUrl ? [{ file_path: posterUrl, width: 600, height: 840, language: 'ZH' }] : []),
    ...(toHttpsUrl(m.albumImg) ? [{ file_path: toHttpsUrl(m.albumImg), width: 900, height: 500, language: 'BANNER' }] : []),
    ...stills.slice(0, 4).map((file_path) => ({ file_path, width: 800, height: 480, language: 'STILL' })),
  ]

  return {
    source: 'maoyan' as const,
    externalId: String(m.id || movieId),
    title: m.nm || '',
    originalTitle: m.enm || aliases[0] || m.nm || '',
    overview: String(m.dra || '').trim(),
    posterUrl,
    backdropUrl,
    releaseDate: String(m.rt || ''),
    year: String(m.rt || '').slice(0, 4) || '待定',
    runtime: Number(m.dur || 0) || null,
    certification: versions[0] || '',
    tmdbRating: score > 0 ? Number(score.toFixed(1)) : null,
    tmdbVoteCount: voteCount,
    vote_average: score > 0 ? Number(score.toFixed(1)) : null,
    vote_count: voteCount,
    genres,
    keywords: [...new Set([...genres.map((g) => g.name), ...versions, ...aliases.slice(0, 3)])].slice(0, 12),
    director: directors[0] ? { id: 'my-d-0', name: directors[0], role: '导演', profile_path: null } : null,
    cast: stars.slice(0, 10).map((name, idx) => ({ id: `my-c-${idx}`, name, role: '主演', profile_path: null })),
    crew,
    stills,
    posters,
    releases: releases.slice(0, 8),
    videos,
    trailerUrl,
    filmInfo: {
      countries,
      languages,
      originalLanguage: languages[0] || 'ZH',
      status: m.pubDesc || (m.globalReleased ? '已上映' : '待上映'),
    },
    tagline: m.scm || (m.wish ? `${Math.round(Number(m.wish) / 10000)} 万人想看` : (score > 0 ? `猫眼评分 ${score.toFixed(1)}` : '')),
  }
}

/* -------------------- Bangumi (番组计划 · 国内直连免Key) -------------------- */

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
    const poster = toHttpsUrl(item?.images?.large || item?.images?.common || item?.image)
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
  const headers = { accept: 'application/json' }
  const [subjectRes, personsRes, charsRes, relatedRes] = await Promise.all([
    executeHttpRequest(`${BANGUMI_API_BASE}/v0/subjects/${subjectId}`, { headers }),
    executeHttpRequest(`${BANGUMI_API_BASE}/v0/subjects/${subjectId}/persons`, { headers }).catch(() => null),
    executeHttpRequest(`${BANGUMI_API_BASE}/v0/subjects/${subjectId}/characters`, { headers }).catch(() => null),
    executeHttpRequest(`${BANGUMI_API_BASE}/v0/subjects/${subjectId}/subjects`, { headers }).catch(() => null),
  ])
  if (!subjectRes.ok) throw new Error(`Bangumi HTTP ${subjectRes.status}`)
  const subject = await subjectRes.json()
  const persons = personsRes?.ok ? await personsRes.json().catch(() => []) : []
  const characters = charsRes?.ok ? await charsRes.json().catch(() => []) : []
  const relatedSubjects = relatedRes?.ok ? await relatedRes.json().catch(() => []) : []

  const personList: any[] = Array.isArray(persons) ? persons : []
  const charList: any[] = Array.isArray(characters) ? characters : []
  const relList: any[] = Array.isArray(relatedSubjects) ? relatedSubjects : []

  const directorEntry = personList.find((p: any) => /导演|监督|監督/i.test(String(p?.relation || '')))

  // Prefer characters + voice actors for cast (much richer with character/VA portraits!)
  const charCast = charList.slice(0, 10).map((c: any) => {
    const va = Array.isArray(c?.actors) && c.actors[0] ? c.actors[0] : null
    return {
      id: `bgm-c-${c.id}`,
      name: va?.name || c.name || '未知角色',
      role: va ? `饰 ${c.name}` : (c.relation || '角色'),
      profile_path: toHttpsUrl(va?.images?.medium || c?.images?.medium || c?.images?.grid) || null,
    }
  })

  const personCast = personList
    .filter((p: any) => p?.id !== directorEntry?.id)
    .slice(0, 10)
    .map((p: any) => ({
      id: `bgm-p-${p.id}`,
      name: p.name || '未知人员',
      role: p.relation || '演职员',
      profile_path: toHttpsUrl(p?.images?.medium || p?.images?.grid) || null,
    }))

  const castEntries = charCast.length ? charCast : personCast

  // Key crew from persons
  const crewEntries = personList
    .filter((p: any) => /导演|监督|監督|脚本|编剧|音乐|人物设定|美术|摄影|制片|原作|企画/i.test(String(p?.relation || '')))
    .slice(0, 10)
    .map((p: any, idx: number) => ({
      id: `bgm-crew-${p.id || idx}`,
      name: p.name || '未知',
      role: p.relation || '主创',
      profile_path: toHttpsUrl(p?.images?.medium || p?.images?.grid) || null,
    }))

  const tags = Array.isArray(subject?.tags) ? subject.tags.slice(0, 12).map((t: any) => t?.name).filter(Boolean) : []
  const poster = toHttpsUrl(subject?.images?.large || subject?.images?.common)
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
  const studioRaw = findInfo(/动画制作|制作公司|製作|制作|出品|发行/i)
  const productionCompanies = studioRaw
    ? studioRaw
        .split(/[、,，/]+/)
        .map((name) => name.trim())
        .filter(Boolean)
        .slice(0, 6)
        .map((name, idx) => ({ id: `bgm-co-${idx}`, name, logo_path: null, country: country || (subject.type === 2 ? 'JP' : '') }))
    : []

  const releases: Array<{ country: string; date: string; certification: string; type: number }> = []
  if (subject.date) {
    releases.push({ country: country || (subject.type === 2 ? '日本' : '首映'), date: String(subject.date), certification: subject.platform || '', type: 3 })
  }
  const cnRelease = findInfo(/中国大陆上映|国内上映|大陆上映/i)
  if (cnRelease) {
    releases.push({ country: '中国大陆', date: cnRelease, certification: '', type: 3 })
  }

  // Related sequels / prequels / movies for the Collection module
  const relatedMedia = relList
    .filter((r: any) => r?.id && (r.type === 2 || r.type === 6) && r?.images?.common)
    .slice(0, 8)
  const collection = relatedMedia.length
    ? {
        id: `bgm-col-${subjectId}`,
        name: `${subject.name_cn || subject.name} · 关联作品`,
        overview: `共关联 ${relatedMedia.length} 部同系列/衍生影视作品`,
        poster_path: poster || null,
        backdrop_path: toHttpsUrl(relatedMedia[0]?.images?.large || poster) || null,
        parts: relatedMedia.map((item: any) => ({
          id: `bgm-${item.id}`,
          source: 'bangumi',
          externalId: String(item.id),
          title: item.name_cn || item.name || '关联作品',
          original_title: item.name || '',
          year: item.relation || '',
          release_date: '',
          poster_path: toHttpsUrl(item?.images?.common || item?.images?.large),
          posterUrl: toHttpsUrl(item?.images?.large || item?.images?.common),
          backdrop_path: toHttpsUrl(item?.images?.large || item?.images?.common),
          overview: item.relation ? `关系：${item.relation}` : '',
        })),
      }
    : null

  const posters = [
    ...(poster ? [{ file_path: poster, width: 600, height: 900, language: 'MAIN' }] : []),
    ...relatedMedia.slice(0, 4).map((r: any) => ({
      file_path: toHttpsUrl(r?.images?.large || r?.images?.common),
      width: 600,
      height: 850,
      language: r.relation || 'REL',
    })).filter((p) => p.file_path),
  ]

  return {
    source: 'bangumi' as const,
    externalId: subjectId,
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
          profile_path: toHttpsUrl(directorEntry?.images?.medium) || null,
        }
      : null,
    cast: castEntries,
    crew: crewEntries,
    productionCompanies,
    releases,
    posters,
    collection,
    filmInfo: {
      countries: country ? [country] : (subject.type === 2 ? ['日本'] : []),
      languages: language ? [language] : (subject.type === 2 ? ['日语'] : []),
      originalLanguage: subject.type === 2 ? 'ja' : '',
      status: subject.eps ? `${subject.platform || '动画'} · 共 ${subject.eps} 话` : (subject.platform || 'Bangumi 收录'),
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
    const poster = item.Poster && item.Poster !== 'N/A' ? toHttpsUrl(item.Poster) : ''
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
  const poster = data.Poster && data.Poster !== 'N/A' ? toHttpsUrl(data.Poster) : ''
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
    source: 'omdb' as const,
    externalId: imdbId,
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

/* -------------------- Unified TMDB Search -------------------- */

export async function searchTmdbUnified(
  query: string,
  config: MediaSourceConfig,
  page = 1,
): Promise<UnifiedSearchResponse> {
  if (!config.tmdbToken.trim()) {
    throw new Error('请先在数据源设置中填写 TMDB API 密钥，或切换免 VPN 国内直连的豆瓣 / 猫眼 / Bangumi。')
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
  if (source === 'douban') return searchDouban(query, config.doubanProxyBase)
  if (source === 'maoyan') return searchMaoyan(query, config.doubanProxyBase)
  if (source === 'bangumi') return searchBangumi(query, page)
  if (source === 'omdb') return searchOmdb(query, config.omdbApiKey, page)
  return searchTmdbUnified(query, config, page)
}

export async function searchMediaAuto(
  query: string,
  config: MediaSourceConfig,
  page = 1,
  customOrder?: MediaSourceId[],
): Promise<AutoSearchResponse> {
  const baseOrder = normalizeSourceOrder(customOrder)
  const isDoubanLink = /douban\.com\/(?:movie\/)?subject\/\d+/i.test(query)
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

function normalizeMatchText(raw?: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[\s·•:：\-—_《》「」『』()（）!！?？.,，。]/g, '')
}

function pickBestSearchMatch(results: UnifiedSearchResult[], title: string, year?: string): UnifiedSearchResult | null {
  if (!results.length) return null
  const target = normalizeMatchText(title)
  const targetYear = String(year || '').match(/\d{4}/)?.[0] || ''
  let best = results[0]
  let bestScore = -1
  for (const item of results) {
    let score = 0
    const candTitle = normalizeMatchText(item.title)
    const candOrig = normalizeMatchText(item.original_title)
    if (candTitle === target || candOrig === target) score += 100
    else if (candTitle.includes(target) || target.includes(candTitle)) score += 55
    else if (candOrig && (candOrig.includes(target) || target.includes(candOrig))) score += 45
    if (targetYear && item.year === targetYear) score += 30
    if (item.posterUrl) score += 10
    if (score > bestScore) {
      bestScore = score
      best = item
    }
  }
  return best
}

/**
 * Enrich an imported/manual/sparse movie by title using domestic-first sources
 * (Douban -> Maoyan -> Bangumi -> configured TMDB/OMDb).
 */
export async function enrichMovieByTitle(
  title: string,
  year: string | undefined,
  config: MediaSourceConfig,
  customOrder?: MediaSourceId[],
): Promise<Record<string, any> | null> {
  const cleanTitle = String(title || '').trim()
  if (!cleanTitle) return null
  const ordered = normalizeSourceOrder(customOrder).filter((id) => isSourceConfigured(id, config))
  const queue = ordered.length ? ordered : (['bangumi'] as MediaSourceId[])

  for (const source of queue) {
    if (source === 'tmdb') continue // TMDB handled separately if user specifically configured it
    try {
      const searchRes = await searchMediaBySource(source, cleanTitle, config, 1)
      const matched = pickBestSearchMatch(searchRes.results, cleanTitle, year)
      if (!matched?.externalId) continue
      if (source === 'douban') return await fetchDoubanDetails(matched.externalId, config.doubanProxyBase)
      if (source === 'maoyan') return await fetchMaoyanDetails(matched.externalId, config.doubanProxyBase)
      if (source === 'bangumi') return await fetchBangumiDetails(matched.externalId)
      if (source === 'omdb') return await fetchOmdbDetails(matched.externalId, config.omdbApiKey)
    } catch {
      // Try next domestic source cleanly
    }
  }
  return null
}

export async function testMediaSourceConnection(
  source: MediaSourceId,
  config: MediaSourceConfig,
): Promise<{ ok: boolean; message: string }> {
  try {
    if (source === 'douban') {
      const res = await searchDouban('流浪地球', config.doubanProxyBase)
      return { ok: true, message: `豆瓣连接成功（找到 ${res.results.length} 条影片，免 VPN 国内直连）。` }
    }
    if (source === 'maoyan') {
      const res = await searchMaoyan('流浪地球', config.doubanProxyBase)
      return { ok: true, message: `猫眼连接成功（找到 ${res.results.length} 条影片，国内极速直连）。` }
    }
    if (source === 'bangumi') {
      const res = await searchBangumi('千与千寻', 1)
      return { ok: true, message: `Bangumi 连接成功（找到 ${res.totalResults} 条相关资料，免 Key 直连）。` }
    }
    if (source === 'omdb') {
      if (!config.omdbApiKey.trim()) return { ok: false, message: '请先填写 OMDb API Key。' }
      const res = await searchOmdb('Interstellar', config.omdbApiKey, 1)
      return { ok: true, message: `OMDb 连接成功（找到 ${res.totalResults} 条 IMDb 记录）。` }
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
