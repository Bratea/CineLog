// Cozy 8-bit / Creamy Pixel Web Audio Synthesizer (zero external audio files, zero latency)

const SOUND_ENABLED_KEY = 'cinelog-sound-enabled'

let audioCtx: AudioContext | null = null
let soundEnabled = typeof window !== 'undefined'
  ? localStorage.getItem(SOUND_ENABLED_KEY) !== 'false'
  : true

export function isSoundEnabled(): boolean {
  return soundEnabled
}

export function setSoundEnabled(value: boolean): void {
  soundEnabled = value
  try {
    localStorage.setItem(SOUND_ENABLED_KEY, String(value))
  } catch {
    // Ignore storage errors
  }
}

function getContext(): AudioContext | null {
  if (!soundEnabled || typeof window === 'undefined') return null
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtx) return null
  if (!audioCtx) {
    try {
      audioCtx = new AudioCtx()
    } catch {
      return null
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

interface ToneOptions {
  freq: number
  endFreq?: number
  type?: OscillatorType
  duration?: number
  delay?: number
  gain?: number
}

function playTone({ freq, endFreq, type = 'triangle', duration = 0.08, delay = 0, gain = 0.08 }: ToneOptions) {
  const ctx = getContext()
  if (!ctx) return
  try {
    const start = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const amp = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, start)
    if (endFreq != null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration)
    }
    amp.gain.setValueAtTime(0.0001, start)
    amp.gain.linearRampToValueAtTime(gain, start + Math.min(0.012, duration * 0.25))
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    osc.connect(amp)
    amp.connect(ctx.destination)
    osc.start(start)
    osc.stop(start + duration + 0.015)
  } catch {
    // Ignore Web Audio errors when autoplay is blocked
  }
}

/** Soft creamy-pixel tap for tabs, nav, toggles */
export function playTap() {
  playTone({ freq: 580, endFreq: 760, type: 'triangle', duration: 0.045, gain: 0.055 })
}

/** Airy card-flip swipe sound for Home ticket deck */
export function playSwipe() {
  playTone({ freq: 380, endFreq: 620, type: 'sine', duration: 0.07, gain: 0.05 })
  playTone({ freq: 720, endFreq: 860, type: 'triangle', duration: 0.045, delay: 0.025, gain: 0.035 })
}

/** Soft pop-up sound for modals / quick view */
export function playPopupOpen() {
  playTone({ freq: 440, endFreq: 660, type: 'triangle', duration: 0.065, gain: 0.055 })
  playTone({ freq: 660, endFreq: 880, type: 'sine', duration: 0.075, delay: 0.04, gain: 0.045 })
}

/** Gentle downward bloop for closing modals */
export function playPopupClose() {
  playTone({ freq: 540, endFreq: 360, type: 'sine', duration: 0.065, gain: 0.045 })
}

/** Crisp two-note confirmation arm sound (打卡 -> 再点确认) */
export function playStampArm() {
  playTone({ freq: 523.25, type: 'triangle', duration: 0.06, gain: 0.06 })
  playTone({ freq: 659.25, type: 'triangle', duration: 0.08, delay: 0.055, gain: 0.065 })
}

/** Joyful cozy 8-bit achievement fanfare (观影达成!) */
export function playAchievementFanfare() {
  const notes = [523.25, 659.25, 783.99, 1046.5]
  notes.forEach((freq, idx) => {
    playTone({ freq, type: 'triangle', duration: idx === 3 ? 0.28 : 0.11, delay: idx * 0.075, gain: 0.085 })
    playTone({ freq: freq * 2, type: 'sine', duration: idx === 3 ? 0.22 : 0.07, delay: idx * 0.075 + 0.015, gain: 0.028 })
  })
}

/** Playful 360° medal spin sparkle */
export function playSpinWhoosh() {
  playTone({ freq: 420, endFreq: 980, type: 'sine', duration: 0.14, gain: 0.055 })
  playTone({ freq: 880, endFreq: 1318.5, type: 'triangle', duration: 0.1, delay: 0.06, gain: 0.04 })
}

/** Crisp arcade slot-reel tick (pitch rises slightly as suspense builds) */
export function playGachaTick(step = 0) {
  const base = 440 + Math.min(step, 12) * 32
  playTone({ freq: base, endFreq: base * 1.15, type: 'square', duration: 0.032, gain: 0.032 })
  playTone({ freq: base * 1.5, type: 'triangle', duration: 0.03, gain: 0.03 })
}

/** Sparkling jackpot win chord for Gacha Draw reveal */
export function playGachaWin() {
  const chord = [587.33, 739.99, 880, 1174.66]
  chord.forEach((freq, idx) => {
    playTone({ freq, type: 'triangle', duration: idx === 3 ? 0.3 : 0.1, delay: idx * 0.065, gain: 0.08 })
    playTone({ freq: freq * 1.5, type: 'sine', duration: 0.18, delay: idx * 0.065 + 0.02, gain: 0.026 })
  })
}

/** Soft cheerful chime for adding a movie */
export function playSuccessChime() {
  playTone({ freq: 587.33, type: 'triangle', duration: 0.075, gain: 0.065 })
  playTone({ freq: 880, type: 'triangle', duration: 0.14, delay: 0.065, gain: 0.07 })
}
