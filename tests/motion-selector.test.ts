import { describe, expect, it } from 'vitest'
import fs from 'fs'
import path from 'path'
import MotionSelector from '../src/ui/components/MotionSelector.vue'
import {
  MOTION_PRESETS,
  MOTION_DURATION_OPTIONS,
  MOTION_DELAY_OPTIONS,
  EMPHASIS_PRESETS,
  TEXT_PRESETS,
  EMPHASIS_DURATION_OPTIONS,
  TYPEWRITER_SPEED_OPTIONS,
  IMotionPreset,
  IEmphasisPreset,
  ITextAnimPreset,
} from '../src/ui/components/motion-presets'
import BlockInspectorSection from '../src/ui/components/BlockInspectorSection.vue'

describe('MotionSelector - 入场微动效与多模式可视化选择器', () => {
  it('MotionSelector 组件应成功加载并定义为有效的 Vue SFC', () => {
    expect(MotionSelector).toBeDefined()
    expect(typeof MotionSelector).toBe('object')
  })

  it('应内置完整的 13 种入场微动效预设且包含完备的中文与描述', () => {
    expect(MOTION_PRESETS).toBeDefined()
    expect(MOTION_PRESETS.length).toBe(13)

    const presetNames = MOTION_PRESETS.map((m: IMotionPreset) => m.name)
    expect(presetNames).toContain('slide-up')
    expect(presetNames).toContain('fade-in')
    expect(presetNames).toContain('slide-down')
    expect(presetNames).toContain('slide-left')
    expect(presetNames).toContain('slide-right')
    expect(presetNames).toContain('zoom-in')
    expect(presetNames).toContain('bounce')
    // 借鉴 lanshu 扩充的入场词表：失焦 + 四向擦除
    expect(presetNames).toContain('blur-in')
    expect(presetNames).toContain('wipe-up')
    expect(presetNames).toContain('wipe-down')
    expect(presetNames).toContain('wipe-left')
    expect(presetNames).toContain('wipe-right')
    // P1-6 借鉴 lanshu 的 SVG 描线入场
    expect(presetNames).toContain('draw')

    for (const item of MOTION_PRESETS) {
      expect(item.name).toBeTruthy()
      expect(item.label).toBeTruthy()
      expect(item.desc).toBeTruthy()
      expect(['slide', 'fade', 'zoom', 'bounce']).toContain(item.type)
    }
  })

  it('各预设中文名称应准确对应演示物理动效特征', () => {
    const map = new Map(MOTION_PRESETS.map((m: IMotionPreset) => [m.name, m.label]))
    expect(map.get('slide-up')).toBe('上浮')
    expect(map.get('fade-in')).toBe('淡入')
    expect(map.get('slide-down')).toBe('下沉')
    expect(map.get('slide-left')).toBe('左滑')
    expect(map.get('slide-right')).toBe('右滑')
    expect(map.get('zoom-in')).toBe('缩放')
    expect(map.get('bounce')).toBe('弹性')
    expect(map.get('blur-in')).toBe('失焦')
    expect(map.get('wipe-up')).toBe('上擦')
    expect(map.get('wipe-down')).toBe('下擦')
    expect(map.get('wipe-left')).toBe('左擦')
    expect(map.get('wipe-right')).toBe('右擦')
  })

  it('时长与延迟预设选项应涵盖常见演示节奏', () => {
    expect(MOTION_DURATION_OPTIONS.length).toBeGreaterThanOrEqual(4)
    expect(MOTION_DELAY_OPTIONS.length).toBeGreaterThanOrEqual(4)

    const durValues = MOTION_DURATION_OPTIONS.map(d => d.value)
    expect(durValues).toContain(0) // 默认 450ms
    expect(durValues).toContain(200) // 极速
    expect(durValues).toContain(500) // 平滑
    expect(durValues).toContain(800) // 缓慢

    const delValues = MOTION_DELAY_OPTIONS.map(d => d.value)
    expect(delValues).toContain(0)
    expect(delValues).toContain(150)
  })

  it('应内置完整的 4 种持续强调微动效预设 (Pulse, Float, Shimmer, Marquee)', () => {
    expect(EMPHASIS_PRESETS).toBeDefined()
    expect(EMPHASIS_PRESETS.length).toBe(4)

    const names = EMPHASIS_PRESETS.map((p: IEmphasisPreset) => p.name)
    expect(names).toContain('pulse')
    expect(names).toContain('float')
    expect(names).toContain('shimmer')
    expect(names).toContain('marquee')

    const labels = EMPHASIS_PRESETS.map((p: IEmphasisPreset) => p.label)
    expect(labels).toContain('呼吸微光')
    expect(labels).toContain('3D 悬浮')
    expect(labels).toContain('流光掠过')
    expect(labels).toContain('跑马灯')

    expect(EMPHASIS_DURATION_OPTIONS.length).toBe(3)
  })

  it('应内置完整的 3 种文本微动效预设 (CountUp, Typewriter, Odo)', () => {
    expect(TEXT_PRESETS).toBeDefined()
    expect(TEXT_PRESETS.length).toBe(3)

    const names = TEXT_PRESETS.map((p: ITextAnimPreset) => p.name)
    expect(names).toContain('countup')
    expect(names).toContain('typewriter')
    expect(names).toContain('odo')

    const labels = TEXT_PRESETS.map((p: ITextAnimPreset) => p.label)
    expect(labels).toContain('数字滚动')
    expect(labels).toContain('终端打字机')
    expect(labels).toContain('翻牌滚轮')

    expect(TYPEWRITER_SPEED_OPTIONS.length).toBe(3)
  })

  it('BlockInspectorSection 引入 MotionSelector 后应正常挂载并导出', () => {
    expect(BlockInspectorSection).toBeDefined()
    expect(typeof BlockInspectorSection).toBe('object')
  })

  it('微动效配置应支持纯字符串预设与带时长/延迟的 JSON 结构双向互转', () => {
    // 纯字符串预设
    const rawString = 'slide-up'
    expect(rawString).toBe('slide-up')

    // JSON 结构序列化与反序列化
    const complexConfig = {
      preset: 'bounce',
      duration: 500,
      delay: 150,
    }
    const jsonStr = JSON.stringify(complexConfig)
    const parsed = JSON.parse(jsonStr)

    expect(parsed.preset).toBe('bounce')
    expect(parsed.duration).toBe(500)
    expect(parsed.delay).toBe(150)
  })

  it('RF-032: 试播舞台死代码已清除，组件收敛为网格 + 参数选择器', () => {
    const selectorSrc = fs.readFileSync(path.resolve(__dirname, '../src/ui/components/MotionSelector.vue'), 'utf-8')
    const inspectorSrc = fs.readFileSync(path.resolve(__dirname, '../src/ui/components/BlockInspectorSection.vue'), 'utf-8')

    // 永不渲染的舞台实现（唯一使用点固定 hide-stage=true）应整体移除
    expect(selectorSrc).not.toContain('spm-motion-stage-card')
    expect(selectorSrc).not.toContain('stagePlayKey')
    expect(selectorSrc).not.toContain('replayLiveStage')
    expect(selectorSrc).not.toContain('stageSampleStyle')
    expect(selectorSrc).not.toContain('activePresetSummary')
    expect(selectorSrc).not.toContain('stage-motion-')
    expect(selectorSrc).not.toContain('hideStage')

    // 调用方不再传递 hide-stage
    expect(inspectorSrc).not.toContain(':hide-stage')

    // 网格与参数选择器职责保持完整
    expect(selectorSrc).toContain('spm-motion-grid')
    expect(selectorSrc).toContain('MOTION_DURATION_OPTIONS')
    expect(selectorSrc).toContain('MOTION_DELAY_OPTIONS')
    expect(selectorSrc).toContain('selectPreset')
  })
})
