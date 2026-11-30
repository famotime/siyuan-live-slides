/**
 * 入场、持续强调与文本微动效预设与配置定义
 *
 * 动效 key 词表与档位选项统一收口于此 / feature-flags 单一来源，
 * 持续强调与文本动效的 name 类型直接派生自 feature-flags 词表。
 */

import type { EmphasisEffectKey, TextEffectKey } from '../../feature-flags/feature-flags'

export interface IMotionPreset {
  name: string
  label: string
  desc: string
  type: 'slide' | 'fade' | 'zoom' | 'bounce'
}

/** 13 种标准的入场微动效预设 */
export const MOTION_PRESETS: IMotionPreset[] = [
  { name: 'slide-up', label: '上浮', desc: '自下向上平滑升起并淡入，最通用的优雅要点呈现', type: 'slide' },
  { name: 'fade-in', label: '淡入', desc: '原地平滑淡入，无位移干扰，适合学术与柔和叙事', type: 'fade' },
  { name: 'slide-down', label: '下沉', desc: '自上向下平滑滑落并淡入，适合层级解构与自顶向下', type: 'slide' },
  { name: 'slide-left', label: '左滑', desc: '从右向左平滑推入，适合横向流程推进或下一步展示', type: 'slide' },
  { name: 'slide-right', label: '右滑', desc: '从左向右平滑推入，适合逆向对比或回归说明', type: 'slide' },
  { name: 'zoom-in', label: '缩放', desc: '从小到大微缩放弹出，带有弹性视觉焦点冲击力', type: 'zoom' },
  { name: 'bounce', label: '弹性', desc: '带有自然物理弹跳回弹阻尼，极具现代科技发布会感', type: 'bounce' },
  { name: 'blur-in', label: '失焦', desc: '由失焦模糊渐至清晰的聚焦式入场，富有镜头对焦质感', type: 'fade' },
  { name: 'wipe-up', label: '上擦', desc: '自下向上擦除显露内容，如帷幕升起，适合分层逐条叙事', type: 'slide' },
  { name: 'wipe-down', label: '下擦', desc: '自上向下擦除显露内容，如幕布垂落，适合逐级揭示', type: 'slide' },
  { name: 'wipe-left', label: '左擦', desc: '自右向左横向擦除显露，方向感强，适合架构分层与推进叙事', type: 'slide' },
  { name: 'wipe-right', label: '右擦', desc: '自左向右横向擦除显露，适合逆向回溯或双栏依次呈现', type: 'slide' },
  { name: 'draw', label: '描线', desc: 'SVG 线条按路径生长描画入场，适合流程图、航线与手绘示意图', type: 'fade' },
]

/** 常用持续时长预设 (ms) */
export const MOTION_DURATION_OPTIONS = [
  { label: '默认耗时 (450ms)', value: 0 },
  { label: '极速 (200ms)', value: 200 },
  { label: '较快 (350ms)', value: 350 },
  { label: '平滑 (500ms)', value: 500 },
  { label: '缓慢 (800ms)', value: 800 },
]

/** 常用触发延迟预设 (ms) */
export const MOTION_DELAY_OPTIONS = [
  { label: '无延迟', value: 0 },
  { label: '延迟 150ms', value: 150 },
  { label: '延迟 300ms', value: 300 },
  { label: '延迟 500ms', value: 500 },
]

/** 持续强调微动效预设接口（name 词表派生自 feature-flags） */
export interface IEmphasisPreset {
  name: EmphasisEffectKey
  label: string
  desc: string
  icon: string
  type: 'emphasis'
}

/** 4 种标准的持续强调微动效预设 */
export const EMPHASIS_PRESETS: IEmphasisPreset[] = [
  {
    name: 'pulse',
    label: '呼吸微光',
    desc: '周期性柔和光晕扩散与微呼吸放大，适合重点词句与关键卡片',
    icon: 'sparkles',
    type: 'emphasis',
  },
  {
    name: 'float',
    label: '3D 悬浮',
    desc: '轻盈上下浮动与微倾斜阴影，赋予卡片悬空漂浮的层次感',
    icon: 'motion',
    type: 'emphasis',
  },
  {
    name: 'shimmer',
    label: '流光掠过',
    desc: '高光扫过表面呈现如金属反光般的高级质感，极具吸睛力',
    icon: 'sparkles',
    type: 'emphasis',
  },
  {
    name: 'marquee',
    label: '跑马灯',
    desc: '单行文本无缝横向循环滚动，适合标语口号与滚动快讯；多行块自动回退呼吸微光',
    icon: 'motion',
    type: 'emphasis',
  },
]

/** 文本微动效预设接口（name 词表派生自 feature-flags） */
export interface ITextAnimPreset {
  name: TextEffectKey
  label: string
  desc: string
  icon: string
  type: 'text'
}

/** 3 种标准的文本微动效预设 */
export const TEXT_PRESETS: ITextAnimPreset[] = [
  {
    name: 'countup',
    label: '数字滚动',
    desc: '数值从起始值平滑缓动翻滚递增至目标值，适合数据指标与战报统计',
    icon: 'step',
    type: 'text',
  },
  {
    name: 'typewriter',
    label: '终端打字机',
    desc: '逐字敲击输出并伴随光标跳动，营造终端命令行或手敲代码现场感',
    icon: 'code',
    type: 'text',
  },
  {
    name: 'odo',
    label: '翻牌滚轮',
    desc: '目标文本逐字符竖向滚轮翻牌，数字位机械滚动到位、汉字符号直接淡入，适合里程数与计时牌',
    icon: 'step',
    type: 'text',
  },
]

/** 持续强调常用循环周期选项 (ms) */
export const EMPHASIS_DURATION_OPTIONS = [
  { label: '极速 (1.5s)', value: 1500 },
  { label: '平滑 (2.4s)', value: 2400 },
  { label: '舒缓 (3.6s)', value: 3600 },
]

/** 打字机打字速度选项 (ms/字) */
export const TYPEWRITER_SPEED_OPTIONS = [
  { label: '极速 (35ms)', value: 35 },
  { label: '自然 (60ms)', value: 60 },
  { label: '从容 (100ms)', value: 100 },
]

/** 跑马灯循环周期档位 (ms)——P2-4 无缝循环滚动特化长周期 */
export const MARQUEE_DURATION_OPTIONS = [8000, 12000, 16000]

/** 数字滚动持续耗时档位 (ms) */
export const COUNTUP_DURATION_OPTIONS = [1000, 1500, 2000]

/** 打字机打字总耗时档位 (ms) */
export const TYPEWRITER_DURATION_OPTIONS = [1000, 1500, 2500]

/** 翻牌滚轮滚动总耗时档位 (ms) */
export const ODO_DURATION_OPTIONS = [1000, 1500, 2000, 3000]

