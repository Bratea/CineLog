<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'

const WEEK_DAYS = ['日', '一', '二', '三', '四', '五', '六']

const props = defineProps({
  modelValue: { type: String, default: '' },
  open: { type: Boolean, default: false },
  title: { type: String, default: '选择观看日期' },
})
const emit = defineEmits(['update:modelValue', 'update:open'])
const viewYear = ref(new Date().getFullYear())
const viewMonth = ref(new Date().getMonth())

const formatDate = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const monthTitle = computed(() => `${viewYear.value}年${String(viewMonth.value + 1).padStart(2, '0')}月`)
const days = computed(() => {
  const start = new Date(viewYear.value, viewMonth.value, 1)
  const gridStart = new Date(viewYear.value, viewMonth.value, 1 - start.getDay())
  const today = formatDate(new Date())
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart)
    date.setDate(gridStart.getDate() + index)
    const value = formatDate(date)
    return { value, day: date.getDate(), currentMonth: date.getMonth() === viewMonth.value, today: value === today }
  })
})

watch(() => props.open, (open) => {
  if (!open) return
  const parsed = props.modelValue ? new Date(`${props.modelValue}T00:00:00`) : new Date()
  const date = Number.isNaN(parsed.getTime()) ? new Date() : parsed
  viewYear.value = date.getFullYear()
  viewMonth.value = date.getMonth()
})

function moveMonth(offset) {
  const date = new Date(viewYear.value, viewMonth.value + offset, 1)
  viewYear.value = date.getFullYear()
  viewMonth.value = date.getMonth()
}
function select(value) {
  emit('update:modelValue', value)
  emit('update:open', false)
}
</script>

<template>
  <Transition name="date-calendar">
    <div v-if="open" class="date-picker-backdrop" @click.self="$emit('update:open', false)">
      <section class="date-picker" role="dialog" aria-modal="true" :aria-label="title">
        <header><strong>{{ monthTitle }}</strong><div><button type="button" aria-label="上个月" @click="moveMonth(-1)"><ChevronLeft :size="14" /></button><button type="button" aria-label="下个月" @click="moveMonth(1)"><ChevronRight :size="14" /></button></div></header>
        <div class="date-picker__week" aria-hidden="true"><span v-for="day in WEEK_DAYS" :key="day">{{ day }}</span></div>
        <div class="date-picker__grid"><button v-for="date in days" :key="date.value" type="button" :class="{ outside: !date.currentMonth, today: date.today, selected: modelValue === date.value }" :aria-label="date.value" :aria-pressed="modelValue === date.value" @click="select(date.value)">{{ date.day }}</button></div>
        <footer><button type="button" @click="select('')">清除</button><button type="button" @click="select(formatDate(new Date()))">今天</button></footer>
      </section>
    </div>
  </Transition>
</template>

<style scoped>
.date-picker-backdrop{position:absolute;z-index:50;inset:0;display:grid;place-items:center;padding:18px;background:rgba(16,13,28,.56)}.date-picker{width:min(286px,100%);padding:12px;box-sizing:border-box;color:var(--px-ink,#1b152d);border:2.5px solid var(--px-border,#231c38);border-radius:14px;background:var(--px-card,#fffdf6);box-shadow:5px 5px 0 var(--px-shadow,#231c38)}.date-picker header{display:flex;align-items:center;justify-content:space-between;min-height:30px;padding:0 2px 8px}.date-picker header strong{color:var(--px-ink-strong,#120d21);font-size:12px;font-weight:900}.date-picker header>div{display:flex;gap:5px}.date-picker button{border:0}.date-picker header button{display:grid;place-items:center;width:29px;height:29px;padding:0;color:var(--px-ink-strong,#120d21);border:2px solid var(--px-border,#231c38);border-radius:7px;background:var(--px-card-alt,#f1e8d4);box-shadow:2px 2px 0 var(--px-shadow,#231c38)}.date-picker__week,.date-picker__grid{display:grid;grid-template-columns:repeat(7,1fr);gap:3px}.date-picker__week span{padding:5px 0;color:var(--px-muted,#5d5370);font-size:8px;font-weight:850;text-align:center}.date-picker__grid button{height:31px;padding:0;color:var(--px-ink,#1b152d);border:1.5px solid transparent;border-radius:7px;background:transparent;font-size:9px;font-weight:800}.date-picker__grid button.outside{color:var(--px-muted,#5d5370);opacity:.45}.date-picker__grid button.today{border-color:var(--px-coral,#ff7a6e)}.date-picker__grid button.selected{color:var(--px-butter-ink,#1b152d);border-color:var(--px-border,#231c38);background:var(--px-butter,#ffd44d);box-shadow:2px 2px 0 var(--px-shadow,#231c38)}.date-picker footer{display:flex;align-items:center;justify-content:space-between;margin-top:8px;padding-top:9px;border-top:2px dashed var(--px-border-soft,#bfb296)}.date-picker footer button{height:28px;padding:0 10px;color:var(--px-ink,#1b152d);border:2px solid var(--px-border,#231c38);border-radius:7px;background:var(--px-card-alt,#f1e8d4);box-shadow:2px 2px 0 var(--px-shadow,#231c38);font-size:8px;font-weight:900}.date-picker footer button:last-child{color:#12291e;background:var(--px-mint,#6be8a8)}.date-calendar-enter-active,.date-calendar-leave-active{transition:opacity .24s ease}.date-calendar-enter-active .date-picker{animation:calendar-in .42s cubic-bezier(.16,1,.3,1) both}.date-calendar-leave-to{opacity:0}@keyframes calendar-in{from{opacity:0;transform:translate3d(0,14px,0) scale(.94)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){.date-calendar-enter-active,.date-calendar-leave-active{transition:none}.date-calendar-enter-active .date-picker{animation:none}}
</style>
