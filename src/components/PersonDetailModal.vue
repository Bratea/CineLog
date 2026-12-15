<script setup lang="ts">
import { LoaderCircle, Sparkles, UserRound, X } from 'lucide-vue-next'
import type { PersonCredit } from '../types'
withDefaults(defineProps<{ person: PersonCredit; imageSrc?: string }>(), { imageSrc: '' })
defineEmits(['close', 'preview'])
</script>

<template>
  <div class="person-modal-backdrop" role="dialog" aria-modal="true" :aria-label="`${person.name}演员资料`" @click.self="$emit('close')">
    <section class="person-modal">
      <div class="person-modal__chrome">
        <span class="person-modal__dots" aria-hidden="true"><i></i><i></i><i></i></span>
        <span class="person-modal__chrome-title">CAST ARCHIVE · 影人档案卡</span>
        <button type="button" class="person-modal__close" aria-label="关闭演员资料" @click="$emit('close')"><X :size="15" /></button>
      </div>

      <header class="person-modal__hero">
        <div class="person-modal__portrait">
          <img v-if="imageSrc" :src="imageSrc" :alt="person.name" decoding="async" />
          <div v-else class="person-modal__portrait-empty"><UserRound :size="28" /></div>
          <span class="person-modal__sparkle" aria-hidden="true"><Sparkles :size="11" /></span>
        </div>
        <div class="person-modal__identity">
          <div class="person-modal__badges">
            <span class="person-badge person-badge--role">{{ person.role || '影人' }}</span>
            <span v-if="person.birthday" class="person-badge person-badge--meta">{{ person.birthday }}</span>
          </div>
          <h2>{{ person.name }}</h2>
          <p v-if="person.placeOfBirth" class="person-modal__origin">{{ person.placeOfBirth }}</p>
          <p v-else class="person-modal__origin">CineLog 演职员图鉴</p>
        </div>
      </header>

      <div class="person-modal__body">
        <div v-if="person.detailState === 'loading'" class="person-modal__loading">
          <LoaderCircle :size="15" />
          <span>正在读取影人资料…</span>
        </div>
        <template v-else>
          <section class="person-card-block person-card-block--bio">
            <div class="person-card-block__title">
              <span><i class="person-dot person-dot--sky" aria-hidden="true"></i>人物简介</span>
              <small>BIO</small>
            </div>
            <p class="person-modal__bio">{{ person.biography || '暂未收录这位影人的中文简介。' }}</p>
          </section>

          <section v-if="person.knownFor?.length" class="person-card-block person-card-block--works">
            <div class="person-card-block__title">
              <span><i class="person-dot person-dot--mint" aria-hidden="true"></i>其他代表作品</span>
              <small>{{ person.knownFor.length }} 部</small>
            </div>
            <div class="known-for">
              <button v-for="work in person.knownFor" :key="work.id" type="button" :aria-label="`预览${work.title}`" @click="$emit('preview', work)">
                <img v-if="work.poster" :src="work.poster" :alt="work.title" loading="lazy" decoding="async" />
                <div v-else class="known-for__empty">NO POSTER</div>
                <strong>{{ work.title }}</strong>
                <span>{{ work.year }}</span>
              </button>
            </div>
          </section>
        </template>

        <div class="person-modal__stub" aria-hidden="true">
          <span class="person-modal__barcode"></span>
          <code>CAST PASS · CINELOG</code>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.person-modal-backdrop {
  position: absolute;
  z-index: 30;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 20px 18px;
  background: rgba(10, 9, 20, 0.72);
  animation: person-fade 180ms ease both;
}

.person-modal {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: 80%;
  overflow: hidden;
  border: 2.5px solid #f0e3c3;
  border-radius: 16px;
  background-color: #18172c;
  background-image: radial-gradient(rgba(250, 240, 214, 0.055) 1.2px, transparent 1.2px);
  background-size: 12px 12px;
  box-shadow: 6px 6px 0 #07060f;
  animation: person-pop 280ms cubic-bezier(.22, 1.24, .36, 1) both;
}

.person-modal__chrome {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px 8px 12px;
  border-bottom: 2px solid #f0e3c3;
  background: #ffd44d;
  color: #1b152d;
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.45);
}
.person-modal__dots {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.person-modal__dots i {
  display: block;
  width: 9px;
  height: 9px;
  border: 1.5px solid #1b152d;
  border-radius: 2px;
}
.person-modal__dots i:nth-child(1) { background: #ff7a6e; }
.person-modal__dots i:nth-child(2) { background: #fffdf6; }
.person-modal__dots i:nth-child(3) { background: #72f2b5; }

.person-modal__chrome-title {
  flex: 1;
  text-align: center;
  font-family: ui-monospace, 'Cascadia Mono', 'PingFang SC', monospace;
  font-size: 9px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: #1b152d;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.person-modal__close {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 2px solid #1b152d;
  border-radius: 6px;
  background: #ff7a6e;
  color: #210d12;
  box-shadow: 2px 2px 0 #1b152d;
}
.person-modal__close:active {
  transform: translate3d(1px, 1px, 0);
  box-shadow: 0 0 0 #1b152d;
}

.person-modal__hero {
  position: relative;
  display: grid;
  grid-template-columns: 82px minmax(0, 1fr);
  align-items: center;
  gap: 14px;
  padding: 15px 15px 16px;
  border-bottom: 2px dashed rgba(240, 227, 195, 0.72);
  background: rgba(38, 36, 66, 0.86);
}
.person-modal__hero::before,
.person-modal__hero::after {
  content: '';
  position: absolute;
  bottom: -9px;
  width: 16px;
  height: 16px;
  border: 2px solid #f0e3c3;
  border-radius: 50%;
  background: rgba(10, 9, 20, 0.85);
  pointer-events: none;
  z-index: 2;
}
.person-modal__hero::before { left: -9px; }
.person-modal__hero::after { right: -9px; }

.person-modal__portrait {
  position: relative;
  width: 82px;
  height: 100px;
  border: 2.5px solid #f0e3c3;
  border-radius: 10px;
  background: #272546;
  box-shadow: 4px 4px 0 #07060f;
}
.person-modal__portrait img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 7px;
}
.person-modal__portrait-empty {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  color: #c2b9d6;
}
.person-modal__sparkle {
  position: absolute;
  right: -7px;
  bottom: -7px;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border: 2px solid #1b152d;
  border-radius: 6px;
  background: #ffd44d;
  color: #1b152d;
  box-shadow: 2px 2px 0 #07060f;
}

.person-modal__identity {
  display: grid;
  gap: 6px;
  min-width: 0;
}
.person-modal__badges {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.person-badge {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border: 1.5px solid #1b152d;
  border-radius: 5px;
  font-size: 8px;
  font-weight: 900;
  box-shadow: 2px 2px 0 #07060f;
}
.person-badge--role {
  background: #72f2b5;
  color: #11291e;
}
.person-badge--meta {
  background: #73d2ff;
  color: #102436;
  font-family: ui-monospace, 'Cascadia Mono', monospace;
}

.person-modal__identity h2 {
  margin: 0;
  color: #fff9ec;
  font-size: 20px;
  font-weight: 900;
  line-height: 1.2;
  letter-spacing: -0.02em;
  text-shadow: 2px 2px 0 #07060f;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.person-modal__origin {
  margin: 0;
  color: #c2b9d6;
  font-size: 9px;
  font-weight: 700;
  line-height: 1.4;
}

.person-modal__body {
  display: grid;
  gap: 11px;
  padding: 14px 13px 13px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
}
.person-modal__body::-webkit-scrollbar {
  display: none;
}

.person-modal__loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 20px 12px;
  border: 2px dashed rgba(240, 227, 195, 0.35);
  border-radius: 10px;
  background: rgba(33, 32, 58, 0.72);
  color: #faf2df;
  font-size: 10px;
  font-weight: 800;
}
.person-modal__loading svg {
  color: #ffd44d;
  animation: spin 0.8s linear infinite;
}

.person-card-block {
  padding: 12px;
  border: 2px solid rgba(240, 227, 195, 0.82);
  border-radius: 11px;
  background: rgba(33, 32, 58, 0.86);
  box-shadow: 3px 3px 0 #07060f;
}
.person-card-block--bio {
  border-left: 5px solid #73d2ff;
}
.person-card-block--works {
  border-left: 5px solid #72f2b5;
}
.person-card-block__title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 7px;
  border-bottom: 1.5px dashed rgba(240, 227, 195, 0.28);
}
.person-card-block__title > span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #fff9ec;
  font-size: 11px;
  font-weight: 900;
}
.person-card-block__title > small {
  padding: 2px 6px;
  border: 1.5px solid rgba(240, 227, 195, 0.35);
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.06);
  color: #c2b9d6;
  font-family: ui-monospace, 'Cascadia Mono', monospace;
  font-size: 7px;
  font-weight: 900;
}
.person-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border: 1.5px solid #07060f;
  border-radius: 2px;
}
.person-dot--sky { background: #73d2ff; }
.person-dot--mint { background: #72f2b5; }

.person-modal__bio {
  margin: 9px 0 0;
  color: #e6dff5;
  font-size: 10px;
  line-height: 1.75;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.known-for {
  display: flex;
  gap: 9px;
  margin-top: 10px;
  padding-bottom: 4px;
  overflow-x: auto;
  scrollbar-width: none;
}
.known-for::-webkit-scrollbar {
  display: none;
}
.known-for button {
  flex: 0 0 70px;
  padding: 0;
  text-align: left;
  border: 0;
  background: transparent;
}
.known-for img,
.known-for__empty {
  display: grid;
  place-items: center;
  width: 70px;
  height: 98px;
  object-fit: cover;
  border: 2px solid #f0e3c3;
  border-radius: 8px;
  background: #2b2949;
  color: #c2b9d6;
  font-size: 7px;
  font-weight: 900;
  box-shadow: 2px 2px 0 #07060f;
}
.known-for strong,
.known-for span {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.known-for strong {
  margin-top: 6px;
  color: #fff9ec;
  font-size: 8px;
  font-weight: 800;
}
.known-for span {
  margin-top: 2px;
  color: #ffd44d;
  font-family: ui-monospace, 'Cascadia Mono', monospace;
  font-size: 7px;
  font-weight: 800;
}
.known-for button:active {
  transform: scale(0.95);
}

.person-modal__stub {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 10px;
  border: 1.5px dashed rgba(240, 227, 195, 0.35);
  border-radius: 7px;
  background: rgba(38, 36, 66, 0.72);
}
.person-modal__barcode {
  display: block;
  width: 64px;
  height: 12px;
  opacity: 0.75;
  background: repeating-linear-gradient(
    90deg,
    #f0e3c3 0 2px,
    transparent 2px 4px,
    #f0e3c3 4px 7px,
    transparent 7px 9px,
    #f0e3c3 9px 10px,
    transparent 10px 13px
  );
}
.person-modal__stub code {
  font-family: ui-monospace, 'Cascadia Mono', monospace;
  font-size: 7px;
  font-weight: 900;
  letter-spacing: 0.1em;
  color: #c2b9d6;
}

@keyframes person-fade {
  from { opacity: 0; }
}
@keyframes person-pop {
  from { opacity: 0; transform: translate3d(0, 14px, 0) scale(0.92); }
  to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}
@keyframes spin {
  to { transform: rotate(360deg); }
}
@media (prefers-reduced-motion: reduce) {
  .person-modal-backdrop,
  .person-modal,
  .person-modal__loading svg {
    animation: none;
  }
}
</style>
