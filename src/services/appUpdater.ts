import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'
import pkg from '../../package.json'

export const GITHUB_REPO = 'Bratea/CineLog'
export const GITHUB_RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases`
export const GITHUB_LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`

const UPDATE_CACHE_KEY = 'cinelog-app-update-cache-v1'

export interface AppUpdateInfo {
  currentVersion: string
  currentBuild: string
  latestVersion: string
  releaseName: string
  releaseNotes: string[]
  publishedAt: string
  htmlUrl: string
  apkDownloadUrl: string
  apkFileName: string
  apkSize: number
  hasUpdate: boolean
  checkedAt: number
}

interface GithubReleaseAsset {
  name?: string
  browser_download_url?: string
  size?: number
}

interface GithubReleasePayload {
  tag_name?: string
  name?: string
  body?: string
  published_at?: string
  html_url?: string
  assets?: GithubReleaseAsset[]
}

export function normalizeVersion(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .replace(/^v/i, '')
}

/**
 * Returns > 0 if version a > version b, < 0 if a < b, 0 if equal.
 */
export function compareVersions(a: string, b: string): number {
  const partsA = normalizeVersion(a)
    .split(/[.+-]/)
    .slice(0, 3)
    .map((n) => Number.parseInt(n, 10) || 0)
  const partsB = normalizeVersion(b)
    .split(/[.+-]/)
    .slice(0, 3)
    .map((n) => Number.parseInt(n, 10) || 0)
  const len = Math.max(partsA.length, partsB.length, 3)
  for (let i = 0; i < len; i += 1) {
    const diff = (partsA[i] || 0) - (partsB[i] || 0)
    if (diff !== 0) return diff
  }
  return 0
}

export async function getCurrentAppVersion(): Promise<{ version: string; build: string }> {
  const fallbackVersion = normalizeVersion(pkg.version) || '2.2.1'
  if (Capacitor.isNativePlatform()) {
    try {
      const info = await CapacitorApp.getInfo()
      return {
        version: normalizeVersion(info.version) || fallbackVersion,
        build: String(info.build || ''),
      }
    } catch {
      return { version: fallbackVersion, build: '' }
    }
  }
  return { version: fallbackVersion, build: '' }
}

export function parseReleaseNotes(body?: string): string[] {
  if (!body || !body.trim()) return ['本次发布包含功能优化与问题修复。']
  const lines = body
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !/^!\[.*\]\(.*\)$/.test(line))
    .map((line) =>
      line
        .replace(/^#{1,6}\s+/, '')
        .replace(/^[-*+]\s+/, '')
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
        .trim(),
    )
    .filter(Boolean)
  return lines.length ? lines.slice(0, 14) : ['本次发布包含功能优化与问题修复。']
}

export function formatApkSize(bytes: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return ''
  const mb = bytes / (1024 * 1024)
  if (mb >= 1) return `${mb.toFixed(1)} MB`
  const kb = bytes / 1024
  return `${Math.round(kb)} KB`
}

export function formatReleaseDate(iso?: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function loadCachedUpdateInfo(): AppUpdateInfo | null {
  try {
    const raw = localStorage.getItem(UPDATE_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as AppUpdateInfo
    if (!parsed || typeof parsed.latestVersion !== 'string') return null
    const current = normalizeVersion(pkg.version) || '2.2.1'
    return {
      ...parsed,
      currentVersion: current,
      hasUpdate: compareVersions(parsed.latestVersion, current) > 0,
    }
  } catch {
    return null
  }
}

function saveCachedUpdateInfo(info: AppUpdateInfo) {
  try {
    localStorage.setItem(UPDATE_CACHE_KEY, JSON.stringify(info))
  } catch {
    // ignore storage quota errors
  }
}

async function fetchLatestReleaseJson(): Promise<GithubReleasePayload> {
  const headers = {
    Accept: 'application/vnd.github+json',
  }

  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.get({
      url: GITHUB_LATEST_RELEASE_API,
      headers,
      connectTimeout: 10000,
      readTimeout: 10000,
    })
    if (res.status === 403) {
      throw new Error('GitHub 接口请求过于频繁，请稍后再试或直接前往发布页。')
    }
    if (res.status === 404) {
      throw new Error('暂未找到已发布的版本记录。')
    }
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`检查更新失败（HTTP ${res.status}）`)
    }
    return typeof res.data === 'string' ? JSON.parse(res.data) : (res.data as GithubReleasePayload)
  }

  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 10000)
  try {
    const res = await fetch(GITHUB_LATEST_RELEASE_API, {
      headers,
      signal: controller.signal,
    })
    if (res.status === 403) {
      throw new Error('GitHub 接口请求过于频繁，请稍后再试或直接前往发布页。')
    }
    if (res.status === 404) {
      throw new Error('暂未找到已发布的版本记录。')
    }
    if (!res.ok) {
      throw new Error(`检查更新失败（HTTP ${res.status}）`)
    }
    return (await res.json()) as GithubReleasePayload
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('连接 GitHub 超时，请检查网络或直接打开 Release 页面。')
    }
    throw err instanceof Error ? err : new Error('无法连接到 GitHub 检查更新。')
  } finally {
    window.clearTimeout(timer)
  }
}

export async function checkForAppUpdate(): Promise<AppUpdateInfo> {
  const [{ version: currentVersion, build: currentBuild }, payload] = await Promise.all([
    getCurrentAppVersion(),
    fetchLatestReleaseJson(),
  ])

  const latestVersion = normalizeVersion(payload.tag_name || payload.name) || currentVersion
  const assets = Array.isArray(payload.assets) ? payload.assets : []
  const apkAsset = assets.find((asset) => /\.apk$/i.test(String(asset.name || ''))) || null

  const info: AppUpdateInfo = {
    currentVersion,
    currentBuild,
    latestVersion,
    releaseName: String(payload.name || payload.tag_name || `v${latestVersion}`).trim(),
    releaseNotes: parseReleaseNotes(payload.body),
    publishedAt: formatReleaseDate(payload.published_at),
    htmlUrl: payload.html_url || GITHUB_RELEASES_URL,
    apkDownloadUrl: apkAsset?.browser_download_url || '',
    apkFileName: apkAsset?.name || '',
    apkSize: Number(apkAsset?.size || 0),
    hasUpdate: compareVersions(latestVersion, currentVersion) > 0,
    checkedAt: Date.now(),
  }

  saveCachedUpdateInfo(info)
  return info
}
