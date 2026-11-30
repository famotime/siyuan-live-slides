/**
 * 试播舞台纯函数驱动器（自 useBlockMotionSection 抽离，RF-040）
 *
 * countup 数值缓动与 typewriter 文本预处理为可脱离 Vue 独立单测的纯函数，
 * Composable（useMotionStage）负责定时器编排与响应式状态。
 */

/** easeOutExpo 缓动的 countup 单帧取值（progress 收敛到 [0,1]，按小数位取整） */
export function computeCountUpFrame(
  from: number,
  to: number,
  progress: number,
  decimals: number,
): string {
  const t = Math.min(1, Math.max(0, progress))
  const eased = t === 1 ? 1 : 1 - 2 ** (-10 * t)
  return (from + (to - from) * eased).toFixed(decimals)
}

/**
 * 打字机舞台文本预处理：剥离 markdown 行首标记（#/列表/引用/代码标记）、截取首行，
 * 空内容回退默认演示文案，超长截断至 24 字符并带省略号
 */
export function resolveTypewriterSourceText(rawContent: string | undefined | null): string {
  let rawText = (rawContent || '').trim()
  if (rawText) {
    rawText = rawText.replace(/^[#*`>-\s]+/, '').split('\n')[0].trim()
  }
  if (!rawText) {
    rawText = 'Slidev 演示微动效系统'
  }
  return rawText.length > 24 ? rawText.slice(0, 24) + '...' : rawText
}

/** 打字机步进间隔：按总耗时与文本长度均分，下限 25ms（时长缺省 1500ms） */
export function computeTypewriterStepMs(fullText: string, duration: number): number {
  const dur = duration || 1500
  return Math.max(25, dur / Math.max(1, fullText.length))
}
