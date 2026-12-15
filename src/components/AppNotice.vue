<script setup lang="ts">
import { Check, Info, TriangleAlert, X } from 'lucide-vue-next'

defineProps({
  title: { type: String, required: true },
  message: { type: String, default: '' },
  tone: { type: String, default: 'success' },
  placement: { type: String, default: 'library' },
  motion: { type: String, default: 'medium' },
  duration: { type: Number, default: 2600 },
  closable: { type: Boolean, default: false },
  stackIndex: { type: Number, default: 0 },
})
defineEmits(['close'])

const icons = { success: Check, warning: TriangleAlert, info: Info }
</script>

<template>
  <aside
    class="app-notice"
    :class="[`is-${tone}`, `app-notice--${placement}`, `app-notice--motion-${motion}`]"
    :style="{ '--notice-duration': `${duration}ms`, '--notice-stack-index': stackIndex, zIndex: 145 - stackIndex }"
    role="status"
    aria-live="polite"
    :aria-label="`${title}，点击关闭提示`"
    @click="$emit('close')"
  >
    <span class="app-notice__icon"><component :is="icons[tone] || Info" :size="15" /></span>
    <div class="app-notice__copy"><strong>{{ title }}</strong><p v-if="message">{{ message }}</p></div>
    <button v-if="closable" class="app-notice__close" aria-label="关闭提示" @click.stop="$emit('close')"><X :size="13" /></button>
    <span class="app-notice__progress" aria-hidden="true"></span>
  </aside>
</template>

<style scoped>
.app-notice{--notice-color:#6be8a8;--notice-stack-y:calc(var(--notice-stack-index,0) * 13px);position:absolute;z-index:145;overflow:hidden;contain:layout style paint;display:grid;grid-template-columns:30px minmax(0,1fr) auto;align-items:center;gap:9px;min-height:62px;padding:9px 9px 12px 10px;box-sizing:border-box;border:2px solid var(--px-border,#231c38);border-radius:12px;background:var(--px-card,#fffdf6);box-shadow:4px 4px 0 var(--px-shadow,#231c38);cursor:pointer;pointer-events:auto;transform:translate3d(0,var(--notice-stack-y),0);transition:transform .22s cubic-bezier(.22,1.2,.36,1)}
.app-notice__progress{position:absolute;right:0;bottom:0;left:0;height:4px;background:var(--notice-color);border-top:1.5px solid var(--px-border,#231c38);transform-origin:left center;animation:notice-bar-progress var(--notice-duration) steps(24,end) forwards;pointer-events:none}
.app-notice.is-warning{--notice-color:#ffd44d}.app-notice.is-info{--notice-color:#6dc8ff}
.app-notice--library,.app-notice--home{top:max(60px,calc(env(safe-area-inset-top) + 46px));right:max(12px,env(safe-area-inset-right));width:210px}.app-notice--record{top:max(64px,calc(env(safe-area-inset-top) + 50px));right:max(12px,env(safe-area-inset-right));width:min(230px,calc(100vw - 24px))}.app-notice--settings{top:max(60px,calc(env(safe-area-inset-top) + 46px));right:max(10px,env(safe-area-inset-right));width:210px}.app-notice--detail{top:max(70px,calc(env(safe-area-inset-top) + 54px));right:max(10px,env(safe-area-inset-right));width:230px;color:#faf2df;background:#201f38;border-color:#f0e3c3;box-shadow:4px 4px 0 #07060f}
.app-notice__icon{display:grid;place-items:center;width:30px;height:30px;color:#1b152d;border:2px solid var(--px-border,#231c38);border-radius:8px;background:var(--notice-color);box-shadow:2px 2px 0 var(--px-shadow,#231c38)}
.app-notice__copy{min-width:0;display:grid;gap:3px}.app-notice strong{color:var(--px-ink-strong,#120d21);font-size:10px;font-weight:900}.app-notice p{overflow:hidden;margin:0;color:var(--px-muted,#5d5370);font-size:8px;line-height:1.35;text-overflow:ellipsis;white-space:nowrap}.app-notice--detail strong{color:#faf2df}.app-notice--detail p{color:#c2b9d6}
.app-notice__close{display:grid;place-items:center;width:24px;height:24px;padding:0;color:#91949a;border:0;background:transparent}.app-notice--detail .app-notice__close{color:rgba(255,255,255,.58)}
.app-notice--motion-high{transform-origin:86% -24px;animation:notice-gravity-drop .56s cubic-bezier(.16,1,.3,1) both}.app-notice--motion-medium{animation:notice-side-in .38s cubic-bezier(.16,1,.3,1) both}.app-notice--motion-low{animation:notice-low-in .18s ease-out both}
.notice-stack-move{transition:transform .24s cubic-bezier(.16,1,.3,1)}
.app-notice--motion-high.notice-stack-leave-active{animation:none;transition:opacity .18s ease,transform .22s cubic-bezier(.4,0,1,1)}.app-notice--motion-high.notice-stack-leave-to{opacity:0;transform:translate3d(8px,calc(var(--notice-stack-y) - 12px),0) scale(.97)}.app-notice--motion-medium.notice-stack-leave-active{animation:none;transition:opacity .15s ease,transform .2s ease}.app-notice--motion-medium.notice-stack-leave-to{opacity:0;transform:translate3d(18px,var(--notice-stack-y),0) scale(.98)}.app-notice--motion-low.notice-stack-leave-active{animation:none;transition:opacity .1s ease}.app-notice--motion-low.notice-stack-leave-to{opacity:0}
@keyframes notice-gravity-drop{0%{opacity:0;transform:translate3d(20px,calc(var(--notice-stack-y) - 52px),0) rotate(3deg) scale(.9)}62%{opacity:1;transform:translate3d(-3px,calc(var(--notice-stack-y) + 5px),0) rotate(-.5deg) scale(1.015)}100%{opacity:1;transform:translate3d(0,var(--notice-stack-y),0)}}
@keyframes notice-side-in{from{opacity:0;transform:translate3d(32px,var(--notice-stack-y),0) scale(.97)}to{opacity:1;transform:translate3d(0,var(--notice-stack-y),0)}}
@keyframes notice-low-in{from{opacity:0;transform:translate3d(0,calc(var(--notice-stack-y) - 5px),0)}to{opacity:1;transform:translate3d(0,var(--notice-stack-y),0)}}
@keyframes notice-bar-progress{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@media(prefers-reduced-motion:reduce){.app-notice,.app-notice__progress{animation:none;transition:none}}
</style>
