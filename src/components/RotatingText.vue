<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

const graphemeSegmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl
  ? new Intl.Segmenter('zh-CN', { granularity: 'grapheme' })
  : null

const props = withDefaults(defineProps<{
  texts?: string[]
  transition?: Record<string, any>
  initial?: Record<string, any>
  animate?: Record<string, any>
  exit?: Record<string, any>
  animatePresenceMode?: 'wait' | 'popLayout' | 'sync'
  animatePresenceInitial?: boolean
  rotationInterval?: number
  staggerDuration?: number
  staggerFrom?: 'first' | 'last' | 'center' | 'random' | number
  loop?: boolean
  auto?: boolean
  splitBy?: 'characters' | 'words' | 'lines'
  onNext?: (index: number) => void
  mainClassName?: string
  splitLevelClassName?: string
  elementLevelClassName?: string
}>(), {
  texts: () => [],
  transition: () => ({}),
  initial: () => ({ y: '100%', opacity: 0 }),
  animate: () => ({ y: 0, opacity: 1 }),
  exit: () => ({ y: '-120%', opacity: 0 }),
  animatePresenceMode: 'wait',
  animatePresenceInitial: false,
  rotationInterval: 2000,
  staggerDuration: 0,
  staggerFrom: 'first',
  loop: true,
  auto: true,
  splitBy: 'characters',
  mainClassName: '',
  splitLevelClassName: '',
  elementLevelClassName: '',
})

const currentTextIndex = ref(0)
const renderKey = ref(0)
let intervalId: number | null = null

const currentText = computed(() => props.texts[currentTextIndex.value] || '')

function splitIntoCharacters(text: string): string[] {
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(text), ({ segment }) => segment)
  }
  return [...text]
}

function getStaggerDelay(index: number, total: number): number {
  if (!props.staggerDuration) return 0
  if (props.staggerFrom === 'last') return (total - 1 - index) * props.staggerDuration
  if (props.staggerFrom === 'center') return Math.abs(Math.floor(total / 2) - index) * props.staggerDuration
  if (props.staggerFrom === 'random') return ((index * 7 + 3) % Math.max(1, total)) * props.staggerDuration
  if (typeof props.staggerFrom === 'number') return Math.abs(props.staggerFrom - index) * props.staggerDuration
  return index * props.staggerDuration
}

const elements = computed(() => {
  const rawWords = props.splitBy === 'lines'
    ? currentText.value.split('\n').map((line, index, lines) => ({
        chars: [line],
        needsSpace: index !== lines.length - 1,
      }))
    : currentText.value.split(' ').map((word, index, words) => ({
        chars: props.splitBy === 'words' ? [word] : splitIntoCharacters(word),
        needsSpace: index !== words.length - 1,
      }))

  const total = rawWords.reduce((sum, word) => sum + word.chars.length, 0)
  let offset = 0
  return rawWords.map((word) => {
    const characters = word.chars.map((char) => {
      const delay = getStaggerDelay(offset, total)
      offset += 1
      return { char, delayMs: Math.round(delay * 1000) }
    })
    return { characters, needsSpace: word.needsSpace }
  })
})

function next() {
  if (document.hidden || props.texts.length < 2) return
  const atEnd = currentTextIndex.value === props.texts.length - 1
  const nextIndex = atEnd ? (props.loop ? 0 : currentTextIndex.value) : currentTextIndex.value + 1
  if (nextIndex !== currentTextIndex.value) {
    currentTextIndex.value = nextIndex
    renderKey.value += 1
    props.onNext?.(nextIndex)
  }
}

function cleanupInterval() {
  if (intervalId !== null) {
    window.clearInterval(intervalId)
    intervalId = null
  }
}

function startInterval() {
  cleanupInterval()
  if (props.auto && props.texts.length > 1) {
    intervalId = window.setInterval(next, props.rotationInterval)
  }
}

watch(
  () => props.texts.join('\u0000'),
  (nextSignature, prevSignature) => {
    if (nextSignature === prevSignature) return
    currentTextIndex.value = 0
    renderKey.value += 1
    startInterval()
  },
)

onMounted(startInterval)
onUnmounted(cleanupInterval)
</script>

<template>
  <span :class="['rotating-text', mainClassName]">
    <span class="sr-only">{{ currentText }}</span>
    <Transition name="rotating-line" mode="out-in" :appear="animatePresenceInitial">
      <span :key="renderKey" class="rotating-text__line" aria-hidden="true">
        <span v-for="(word, wordIndex) in elements" :key="wordIndex" :class="['rotating-text__word', splitLevelClassName]">
          <span
            v-for="(item, characterIndex) in word.characters"
            :key="characterIndex"
            :style="{ '--char-delay': `${item.delayMs}ms` }"
            :class="['rotating-text__character', elementLevelClassName]"
          >{{ item.char }}</span>
          <span v-if="word.needsSpace">&nbsp;</span>
        </span>
      </span>
    </Transition>
  </span>
</template>

<style scoped>
.rotating-text__line {
  display: inline-flex;
  align-items: baseline;
}
.rotating-text__character {
  display: inline-block;
  animation: rotating-char-in 220ms steps(4, end) var(--char-delay, 0ms) both;
}
.rotating-line-enter-active {
  transition: opacity 180ms ease;
}
.rotating-line-leave-active {
  transition: opacity 140ms ease, transform 140ms ease;
}
.rotating-line-leave-to {
  opacity: 0;
  transform: translate3d(0, -45%, 0);
}
@keyframes rotating-char-in {
  from {
    opacity: 0;
    transform: translate3d(0, 75%, 0);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
}
@media (prefers-reduced-motion: reduce) {
  .rotating-text__character {
    animation: none;
  }
  .rotating-line-enter-active,
  .rotating-line-leave-active {
    transition: none;
  }
}
</style>
