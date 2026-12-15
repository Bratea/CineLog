<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Download, ExternalLink, RefreshCw, X } from 'lucide-vue-next'
import PixelIcon from './PixelIcon.vue'
import {
  GITHUB_RELEASES_URL,
  GITHUB_REPO,
  formatApkSize,
  type AppUpdateInfo,
} from '../services/appUpdater'
import { playPopupClose, playSuccessChime, playTap } from '../services/soundEffects'

const props = defineProps<{
  open: boolean
  checking: boolean
  currentVersion: string
  updateInfo: AppUpdateInfo | null
  errorMessage: string
}>()

const emit = defineEmits<{
  close: []
  recheck: []
}>()

const downloadHint = ref('')

watch(() => props.open, (isOpen) => {
  if (!isOpen) downloadHint.value = ''
})

const apkSizeLabel = computed(() =>
  props.updateInfo?.apkSize ? formatApkSize(props.updateInfo.apkSize) : '',
)

function handleClose() {
  playPopupClose()
  emit('close')
}

function handleRecheck() {
  playTap()
  downloadHint.value = ''
  emit('recheck')
}

function openExternalUrl(url: string, hintText: string) {
  playSuccessChime()
  downloadHint.value = hintText
  const opened = window.open(url, '_blank', 'noopener,noreferrer')
  if (!opened) {
    window.location.href = url
  }
}

function handleDownloadApk() {
  const url = props.updateInfo?.apkDownloadUrl || props.updateInfo?.htmlUrl || GITHUB_RELEASES_URL
  openExternalUrl(url, '已拉起下载，完成后点击 APK 覆盖安装即可（本地观影记录会保留）。')
}

function handleOpenReleases() {
  const url = props.updateInfo?.htmlUrl || GITHUB_RELEASES_URL
  openExternalUrl(url, '已打开 GitHub Release 发布页。')
}
</script>

<template>
  <Transition name="app-update-modal">
    <div v-if="open" class="update-modal-backdrop" @click.self="handleClose">
      <section class="update-modal" role="dialog" aria-modal="true" aria-label="检查应用更新">
        <header class="update-modal__chrome">
          <div class="update-modal__dots" aria-hidden="true"><i></i><i></i><i></i></div>
          <span class="update-modal__tag">SOFTWARE UPDATE · 检查更新</span>
          <button type="button" class="update-modal__close" aria-label="关闭更新窗口" @click="handleClose">
            <X :size="14" />
          </button>
        </header>

        <div class="update-modal__body">
          <!-- Checking state -->
          <div v-if="checking" class="update-status-card update-status-card--loading">
            <div class="update-status-card__icon is-floating">
              <PixelIcon name="update" :size="28" />
            </div>
            <strong>正在连接 GitHub 检测新版本…</strong>
            <p>当前版本 v{{ currentVersion }} · 仓库 {{ GITHUB_REPO }}</p>
            <div class="update-loading-bar" aria-hidden="true"><span></span></div>
          </div>

          <!-- Error state -->
          <div v-else-if="errorMessage" class="update-status-card update-status-card--error">
            <div class="update-status-card__icon">
              <PixelIcon name="update" :size="26" />
            </div>
            <strong>暂时无法获取版本信息</strong>
            <p>{{ errorMessage }}</p>
            <span class="update-ver-chip">当前本地版本 v{{ currentVersion }}</span>
          </div>

          <!-- Result state -->
          <template v-else-if="updateInfo">
            <div
              class="update-status-card"
              :class="updateInfo.hasUpdate ? 'update-status-card--available' : 'update-status-card--latest'"
            >
              <div class="update-status-card__head">
                <span class="update-status-pill" :class="{ 'is-new': updateInfo.hasUpdate }">
                  {{ updateInfo.hasUpdate ? '发现新版本' : '已是最新版本' }}
                </span>
                <span v-if="updateInfo.publishedAt" class="update-date-pill">
                  {{ updateInfo.publishedAt }}
                </span>
              </div>

              <div class="update-version-compare">
                <div class="update-ver-box">
                  <small>当前版本</small>
                  <strong>v{{ updateInfo.currentVersion }}</strong>
                </div>
                <span class="update-ver-arrow" aria-hidden="true">→</span>
                <div class="update-ver-box" :class="{ 'is-highlight': updateInfo.hasUpdate }">
                  <small>最新发布</small>
                  <strong>v{{ updateInfo.latestVersion }}</strong>
                </div>
              </div>

              <p class="update-release-meta">
                <span>{{ updateInfo.releaseName }}</span>
                <span v-if="apkSizeLabel"> · APK {{ apkSizeLabel }}</span>
              </p>
            </div>

            <div class="update-notes-card">
              <div class="update-notes-card__title">
                <span>更新内容</span>
                <small>{{ updateInfo.apkFileName || 'GitHub Release' }}</small>
              </div>
              <ul class="update-notes-list">
                <li v-for="(line, index) in updateInfo.releaseNotes" :key="index">{{ line }}</li>
              </ul>
            </div>
          </template>

          <p v-if="downloadHint" class="update-download-hint">{{ downloadHint }}</p>

          <div class="update-modal__actions">
            <button
              v-if="updateInfo && updateInfo.apkDownloadUrl && !checking"
              type="button"
              class="update-btn"
              :class="updateInfo.hasUpdate ? 'update-btn--primary' : 'update-btn--mint'"
              @click="handleDownloadApk"
            >
              <Download :size="15" />
              <span>{{ updateInfo.hasUpdate ? `下载 v${updateInfo.latestVersion} APK` : `重新下载 v${updateInfo.latestVersion} APK` }}</span>
            </button>

            <div class="update-modal__sub-actions">
              <button type="button" class="update-btn update-btn--ghost" :disabled="checking" @click="handleRecheck">
                <RefreshCw :size="14" :class="{ 'is-spinning': checking }" />
                <span>{{ checking ? '检查中…' : '重新检查' }}</span>
              </button>
              <button type="button" class="update-btn update-btn--ghost" @click="handleOpenReleases">
                <ExternalLink :size="14" />
                <span>Release 页</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  </Transition>
</template>

<style scoped>
.update-modal-backdrop {
  position: absolute;
  z-index: 66;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 20px 18px;
  background: rgba(12, 10, 22, 0.72);
}

.update-modal {
  position: relative;
  width: min(352px, 100%);
  max-height: min(620px, 84vh);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 2.5px solid var(--px-border);
  border-radius: 18px;
  background-color: var(--px-bg);
  background-image: radial-gradient(var(--px-bg-dot) 1.2px, transparent 1.2px);
  background-size: 12px 12px;
  box-shadow: 7px 7px 0 var(--px-shadow);
}

.update-modal__chrome {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px 8px 12px;
  border-bottom: 2px solid var(--px-border);
  background: var(--px-butter);
  color: var(--px-butter-ink);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.45);
}

.update-modal__dots {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.update-modal__dots i {
  display: block;
  width: 9px;
  height: 9px;
  border: 1.5px solid var(--px-border);
  border-radius: 2px;
}
.update-modal__dots i:nth-child(1) { background: var(--px-coral); }
.update-modal__dots i:nth-child(2) { background: #fffdf6; }
.update-modal__dots i:nth-child(3) { background: var(--px-mint); }

.update-modal__tag {
  flex: 1;
  text-align: center;
  font-family: ui-monospace, 'Cascadia Mono', 'PingFang SC', monospace;
  font-size: 9px;
  font-weight: 900;
  letter-spacing: 0.06em;
  color: var(--px-butter-ink);
}

.update-modal__close {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 2px solid var(--px-border);
  border-radius: 6px;
  background: var(--px-coral);
  color: #210d12;
  box-shadow: 2px 2px 0 var(--px-shadow);
}
.update-modal__close:active {
  transform: translate3d(1px, 1px, 0);
  box-shadow: 0 0 0 var(--px-shadow);
}

.update-modal__body {
  display: grid;
  gap: 12px;
  padding: 14px;
  overflow-y: auto;
  scrollbar-width: none;
}
.update-modal__body::-webkit-scrollbar {
  display: none;
}

.update-status-card {
  display: grid;
  gap: 10px;
  padding: 14px;
  border: 2px solid var(--px-border);
  border-radius: 14px;
  background: var(--px-card);
  box-shadow: inset 0 2px 0 var(--px-bevel), 3px 3px 0 var(--px-shadow);
}

.update-status-card--loading,
.update-status-card--error {
  justify-items: center;
  text-align: center;
  padding: 18px 14px;
}

.update-status-card--loading strong,
.update-status-card--error strong {
  color: var(--px-ink-strong);
  font-size: 13px;
  font-weight: 900;
}

.update-status-card--loading p,
.update-status-card--error p {
  margin: 0;
  color: var(--px-muted);
  font-size: 10px;
  line-height: 1.5;
}

.update-status-card__icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border: 2px solid var(--px-border);
  border-radius: 12px;
  background: var(--px-amber-bg);
  box-shadow: 2px 2px 0 var(--px-shadow);
}

.update-status-card__icon.is-floating {
  animation: update-rocket-bob 1.1s ease-in-out infinite;
}

.update-loading-bar {
  width: 100%;
  height: 10px;
  overflow: hidden;
  border: 2px solid var(--px-border);
  border-radius: 999px;
  background: var(--px-card-alt);
}

.update-loading-bar span {
  display: block;
  width: 42%;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--px-butter), var(--px-mint));
  animation: update-bar-slide 1.1s ease-in-out infinite;
}

.update-ver-chip {
  padding: 3px 10px;
  border: 1.5px solid var(--px-border);
  border-radius: 999px;
  background: var(--px-card-alt);
  color: var(--px-ink);
  font-family: ui-monospace, 'Cascadia Mono', monospace;
  font-size: 10px;
  font-weight: 800;
}

.update-status-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.update-status-pill {
  padding: 3px 9px;
  border: 2px solid var(--px-border);
  border-radius: 7px;
  background: var(--px-mint);
  color: #10281c;
  font-size: 10px;
  font-weight: 900;
}

.update-status-pill.is-new {
  background: var(--px-coral);
  color: #210d12;
}

.update-date-pill {
  color: var(--px-muted);
  font-family: ui-monospace, 'Cascadia Mono', monospace;
  font-size: 10px;
  font-weight: 700;
}

.update-version-compare {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 8px;
}

.update-ver-box {
  display: grid;
  gap: 2px;
  padding: 8px 10px;
  border: 2px solid var(--px-border);
  border-radius: 10px;
  background: var(--px-card-alt);
  text-align: center;
}

.update-ver-box.is-highlight {
  background: var(--px-amber-bg);
}

.update-ver-box small {
  color: var(--px-muted);
  font-size: 9px;
  font-weight: 700;
}

.update-ver-box strong {
  color: var(--px-ink-strong);
  font-family: ui-monospace, 'Cascadia Mono', monospace;
  font-size: 15px;
  font-weight: 900;
}

.update-ver-arrow {
  color: var(--px-muted);
  font-size: 15px;
  font-weight: 900;
}

.update-release-meta {
  margin: 0;
  color: var(--px-muted);
  font-size: 10px;
  font-weight: 700;
  text-align: center;
}

.update-notes-card {
  display: grid;
  gap: 8px;
  padding: 12px;
  border: 2px solid var(--px-border);
  border-radius: 14px;
  background: var(--px-card);
  box-shadow: inset 0 2px 0 var(--px-bevel), 3px 3px 0 var(--px-shadow);
}

.update-notes-card__title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 6px;
  border-bottom: 1.5px dashed var(--px-border-soft);
}

.update-notes-card__title span {
  color: var(--px-ink-strong);
  font-size: 11px;
  font-weight: 900;
}

.update-notes-card__title small {
  overflow: hidden;
  max-width: 170px;
  color: var(--px-muted);
  font-family: ui-monospace, 'Cascadia Mono', monospace;
  font-size: 9px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.update-notes-list {
  margin: 0;
  padding: 0 0 0 14px;
  max-height: 152px;
  overflow-y: auto;
  display: grid;
  gap: 5px;
  color: var(--px-ink);
  font-size: 10.5px;
  line-height: 1.5;
}

.update-download-hint {
  margin: 0;
  padding: 8px 10px;
  border: 1.5px dashed var(--px-border);
  border-radius: 10px;
  background: var(--px-mint-bg);
  color: var(--px-ink-strong);
  font-size: 10px;
  font-weight: 700;
  line-height: 1.45;
}

.update-modal__actions {
  display: grid;
  gap: 8px;
}

.update-modal__sub-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.update-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 40px;
  padding: 0 12px;
  border: 2px solid var(--px-border);
  border-radius: 10px;
  font-size: 11.5px;
  font-weight: 900;
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.35), 3px 3px 0 var(--px-shadow);
  transition: transform 140ms ease;
}

.update-btn:active:not(:disabled) {
  transform: translate3d(2px, 2px, 0);
  box-shadow: 1px 1px 0 var(--px-shadow);
}

.update-btn:disabled {
  opacity: 0.6;
}

.update-btn--primary {
  background: var(--px-butter);
  color: var(--px-butter-ink);
}

.update-btn--mint {
  background: var(--px-mint);
  color: #10281c;
}

.update-btn--ghost {
  height: 36px;
  background: var(--px-card);
  color: var(--px-ink-strong);
  font-size: 11px;
  box-shadow: 2px 2px 0 var(--px-shadow);
}

.is-spinning {
  animation: update-spin 0.85s linear infinite;
}

.app-update-modal-enter-active,
.app-update-modal-leave-active {
  transition: opacity 200ms ease;
}
.app-update-modal-enter-active .update-modal,
.app-update-modal-leave-active .update-modal {
  transition: transform 240ms cubic-bezier(0.22, 1.25, 0.36, 1), opacity 180ms ease;
}
.app-update-modal-enter-from,
.app-update-modal-leave-to {
  opacity: 0;
}
.app-update-modal-enter-from .update-modal {
  transform: translate3d(0, 14px, 0) scale(0.94);
  opacity: 0;
}
.app-update-modal-leave-to .update-modal {
  transform: translate3d(0, 8px, 0) scale(0.97);
  opacity: 0;
}

@keyframes update-rocket-bob {
  0%, 100% { transform: translate3d(0, 0, 0); }
  50% { transform: translate3d(0, -5px, 0); }
}

@keyframes update-bar-slide {
  0% { transform: translate3d(-100%, 0, 0); }
  100% { transform: translate3d(260%, 0, 0); }
}

@keyframes update-spin {
  to { transform: rotate(360deg); }
}
</style>
