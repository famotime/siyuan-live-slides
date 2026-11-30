/**
 * 动效即时试播舞台 Composable（自 useBlockMotionSection 抽离，RF-040）
 *
 * 职责：stagePlayKey 重播驱动、countup RAF 数值滚动、typewriter 逐字定时器、
 * 舞台样式 CSS 变量与徽章/标题文案；定时器随组件卸载回收。
 * 领域状态（当前 Tab/预设/时长/类型）由宿主 Composable 持有，经 getter 注入。
 */

import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { MOTION_PRESETS, EMPHASIS_PRESETS } from '@/ui/components/motion-presets'
import {
  computeCountUpFrame,
  resolveTypewriterSourceText,
  computeTypewriterStepMs,
} from '@/ui/components/motion-stage-drivers'

/** 动效 Tab 词表（与 useBlockMotionSection 的 TAnimTab 一致） */
type TAnimTab = 'entrance' | 'emphasis' | 'text'

/** 试播舞台所需的宿主派生状态（getter 形式注入） */
export interface IMotionStageInputs {
  activeAnimTab: () => TAnimTab
  currentPreset: () => string
  currentDuration: () => number
  currentDelay: () => number
  currentAnimType: () => string
  currentAnimDuration: () => number
  countUpProps: () => {
    from: number
    to: number
    prefix: string
    suffix: string
    decimals: number
    duration: number
  }
  hasAnyMotion: () => boolean
  activeBlockContent: () => string | undefined
}

export function useMotionStage(stage: IMotionStageInputs) {
  const stagePlayKey = ref(0)
  const currentStageCountUpValue = ref('0')
  const currentStageTypewriterText = ref('')
  let countUpRafId: number | null = null
  let typewriterTimerId: any = null

  const activeTabTitle = computed(() => {
    if (stage.activeAnimTab() === 'emphasis') return '持续强调动效'
    if (stage.activeAnimTab() === 'text') return '文本微动效'
    return '入场微动效'
  })

  const activeMotionSummaryBadge = computed(() => {
    if (stage.activeAnimTab() === 'entrance') {
      const p = MOTION_PRESETS.find(m => m.name === stage.currentPreset())
      const label = p ? p.label : stage.currentPreset()
      const dur = stage.currentDuration() > 0 ? `${stage.currentDuration()}ms` : '450ms'
      const del = stage.currentDelay() > 0 ? ` · 延时${stage.currentDelay()}ms` : ''
      return `${label} · ${dur}${del}`
    }
    if (stage.activeAnimTab() === 'emphasis') {
      const p = EMPHASIS_PRESETS.find(m => m.name === stage.currentAnimType())
      const label = p ? p.label : '呼吸微光'
      const dur = (stage.currentAnimDuration() / 1000).toFixed(1) + 's'
      return `${label} · 周期${dur}`
    }
    if (stage.activeAnimTab() === 'text') {
      if (stage.currentAnimType() === 'countup') {
        const p = stage.countUpProps()
        const targetStr = `${p.prefix}${p.to}${p.suffix}`
        return `数字滚动 · 目标 ${targetStr}`
      }
      if (stage.currentAnimType() === 'typewriter') {
        const dur = (stage.currentAnimDuration() / 1000).toFixed(1) + 's'
        return `打字机 · 耗时${dur}`
      }
      if (stage.currentAnimType() === 'odo') {
        const dur = (stage.currentAnimDuration() / 1000).toFixed(1) + 's'
        return `翻牌滚轮 · 耗时${dur}`
      }
      return '文本动效'
    }
    return '未激活'
  })

  const entranceStageStyle = computed(() => {
    const dur = stage.currentDuration() > 0 ? stage.currentDuration() : 450
    const del = stage.currentDelay() > 0 ? stage.currentDelay() : 0
    return {
      '--motion-duration': `${dur}ms`,
      '--motion-delay': `${del}ms`,
    }
  })

  const emphasisStageStyle = computed(() => {
    const dur = stage.currentAnimDuration() > 0 ? stage.currentAnimDuration() : 2400
    return {
      '--emphasis-duration': `${dur}ms`,
    }
  })

  function cancelTextStageTimers() {
    if (countUpRafId !== null) {
      cancelAnimationFrame(countUpRafId)
      countUpRafId = null
    }
    if (typewriterTimerId !== null) {
      clearTimeout(typewriterTimerId)
      typewriterTimerId = null
    }
  }

  function triggerTextWYSIWYG() {
    cancelTextStageTimers()

    if (stage.activeAnimTab() === 'text') {
      if (stage.currentAnimType() === 'countup') {
        const props = stage.countUpProps()
        const from = typeof props.from === 'number' ? props.from : 0
        const to = typeof props.to === 'number' ? props.to : 0
        const duration = props.duration || 1500
        const decimals = props.decimals || 0
        const startTime = performance.now()
        currentStageCountUpValue.value = from.toFixed(decimals)

        function update(now: number) {
          const elapsed = now - startTime
          const progress = Math.min(1, Math.max(0, elapsed / duration))
          currentStageCountUpValue.value = computeCountUpFrame(from, to, progress, decimals)
          if (progress < 1) {
            countUpRafId = requestAnimationFrame(update)
          } else {
            countUpRafId = null
          }
        }
        countUpRafId = requestAnimationFrame(update)
      } else if (stage.currentAnimType() === 'typewriter') {
        const fullText = resolveTypewriterSourceText(stage.activeBlockContent())
        const len = fullText.length
        const stepMs = computeTypewriterStepMs(fullText, stage.currentAnimDuration())
        let idx = 0
        currentStageTypewriterText.value = ''

        function step() {
          idx++
          currentStageTypewriterText.value = fullText.slice(0, idx)
          if (idx < len) {
            typewriterTimerId = setTimeout(step, stepMs)
          } else {
            typewriterTimerId = null
          }
        }
        typewriterTimerId = setTimeout(step, stepMs)
      }
    }
  }

  function replayLiveStage() {
    stagePlayKey.value++
    triggerTextWYSIWYG()
  }

  watch(
    [
      () => stage.activeAnimTab(),
      () => stage.currentPreset(),
      () => stage.currentDuration(),
      () => stage.currentDelay(),
      () => stage.currentAnimType(),
      () => stage.currentAnimDuration(),
      () => stage.countUpProps().to,
      () => stage.countUpProps().from,
      () => stage.countUpProps().prefix,
      () => stage.countUpProps().suffix,
      () => stage.countUpProps().decimals,
      () => stage.countUpProps().duration,
    ],
    () => {
      replayLiveStage()
    },
  )

  onMounted(() => {
    if (stage.hasAnyMotion()) {
      replayLiveStage()
    }
  })

  onBeforeUnmount(() => {
    cancelTextStageTimers()
  })

  return {
    stagePlayKey,
    currentStageCountUpValue,
    currentStageTypewriterText,
    activeTabTitle,
    activeMotionSummaryBadge,
    entranceStageStyle,
    emphasisStageStyle,
    replayLiveStage,
  }
}
