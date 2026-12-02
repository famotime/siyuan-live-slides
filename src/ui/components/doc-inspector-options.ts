/**
 * 文档检查器纯数据选项（自 DocInspectorSection 脚本出仓，RF-038）
 *
 * 主题清单与预设背景为纯静态数据，与视图逻辑解耦，便于测试与后续设置弹窗共享。
 */

/** 全局主题选项清单（与双端样式层的主题 id 一一对应） */
export const themeOptions = [
  {
    value: 'apple-basic',
    label: '极简 apple',
    desc: '苹果发布会极简风：大字号、高对比度与极致留白，适合产品发布、方案演讲与纯粹视觉呈现',
  },
  {
    value: 'tech',
    label: '科技 tech',
    desc: '科技风：现代无衬线排版、Emerald 绿青双色指示与清新代码语法高亮，通用汇报与技术分享首选',
  },
  {
    value: 'seriph',
    label: '优雅 seriph',
    desc: '典雅学术衬线风：书卷学术质感、衬线字体典雅庄重，适合学术论文、人文讲座与深度阅读',
  },
  {
    value: 'swiss',
    label: '瑞士 swiss',
    desc: '瑞士国际主义风：纸白底色、墨黑巨字与瑞士红点缀，平面化网格排版，适合观点宣言与设计感演示',
  },
  {
    value: 'aurora',
    label: '极光 aurora',
    desc: '极光暗色玻璃风：深蓝紫底、青色高光与玻璃质感卡片，适合科技产品与数据可视化',
  },
  {
    value: 'luxury',
    label: '黑金 luxury',
    desc: '黑金奢华风：近黑底色、金色衬线与典雅饰线，适合品牌发布、年度盛典与高端汇报',
  },
  {
    value: 'oriental',
    label: '水墨 oriental',
    desc: '水墨宣纸风：宣纸米色底、墨色衬线与朱砂印章点缀，适合人文讲座、文化活动与传统主题',
  },
  {
    value: 'chalkboard',
    label: '黑板 chalkboard',
    desc: '黑板手写风：板绿底色、粉笔白文字与粉黄粉笔点缀，适合课堂教学、工作坊与轻松分享',
  },
  {
    value: 'blueprint',
    label: '蓝图 blueprint',
    desc: '蓝图工程风：蓝图深蓝底、描线白文字与标注黄点缀，适合架构设计、技术方案与工程规划',
  },
]

/** 主题与推荐演示背景映射（选中主题时自动切换为对应预设背景） */
export const THEME_DEFAULT_BACKGROUND_MAP: Record<string, string> = {
  'apple-basic': '#ffffff',
  tech: 'linear-gradient(135deg, #090d16 0%, #0f172a 100%)',
  seriph: '#fcfbf7',
  swiss: '#f2f1ec',
  aurora: 'linear-gradient(135deg, #1e1b4b 0%, #0f3d4c 100%)',
  luxury: '#0e0d0b',
  oriental: '#f7f3e9',
  chalkboard: '#2a3b33',
  blueprint: '#0f2a43',
}

/** 获取指定主题对应的默认推荐背景值 */
export function getThemeDefaultBackground(theme: string): string {
  const key = String(theme || '').trim().toLowerCase()
  return THEME_DEFAULT_BACKGROUND_MAP[key] ?? ''
}

/** 全局预设背景清单（mode 用于自动切换明暗文字，3列6行共18项） */
export const presetBackgrounds = [
  {
    label: '默认',
    value: '',
    mode: 'auto',
    desc: '跟随当前幻灯片主题与明暗模式自适应底色',
  },
  {
    label: '极简白',
    value: '#ffffff',
    mode: 'light',
    desc: '极简主题配套：纯净高对比白底 (#ffffff)，自动切换深色文字',
  },
  {
    label: '极客深蓝',
    value: 'linear-gradient(135deg, #090d16 0%, #0f172a 100%)',
    mode: 'dark',
    desc: '科技主题配套：深海极客暗蓝渐变，自动切换浅色文字',
  },
  {
    label: '书卷象牙',
    value: '#fcfbf7',
    mode: 'light',
    desc: '优雅主题配套：温润象牙纸白 (#fcfbf7)，自动切换深色文字',
  },
  {
    label: '瑞士纸白',
    value: '#f2f1ec',
    mode: 'light',
    desc: '瑞士主题配套：中性纸白网格底 (#f2f1ec)，自动切换深色文字',
  },
  {
    label: '水墨宣纸',
    value: '#f7f3e9',
    mode: 'light',
    desc: '水墨主题配套：宣纸米色底 (#f7f3e9)，自动切换深色文字',
  },
  {
    label: '极光紫青',
    value: 'linear-gradient(135deg, #1e1b4b 0%, #0f3d4c 100%)',
    mode: 'dark',
    desc: '极光主题配套：深邃靛紫至极光青渐变，自动切换浅色文字',
  },
  {
    label: '黑金曜石',
    value: '#0e0d0b',
    mode: 'dark',
    desc: '黑金主题配套：奢华曜石近黑底 (#0e0d0b)，自动切换浅色文字',
  },
  {
    label: '黑板墨绿',
    value: '#2a3b33',
    mode: 'dark',
    desc: '黑板主题配套：经典黑板墨绿底 (#2a3b33)，自动切换浅色文字',
  },
  {
    label: '工程蓝图',
    value: '#0f2a43',
    mode: 'dark',
    desc: '蓝图主题配套：制图深蓝底 (#0f2a43)，自动切换浅色文字',
  },
  {
    label: '科技冷白',
    value: '#f8fafc',
    mode: 'light',
    desc: '科技主题浅色版：清冽冷白底 (#f8fafc)，自动切换深色文字',
  },
  {
    label: '极光暗夜',
    value: '#0b1026',
    mode: 'dark',
    desc: '极光主题纯色版：深空蓝紫纯底 (#0b1026)，自动切换浅色文字',
  },
  {
    label: '暖羊皮',
    value: '#f5efe6',
    mode: 'light',
    desc: '温润护眼米棕纸张底 (#f5efe6)，自动切换深色文字',
  },
  {
    label: '晴空薄荷',
    value: 'linear-gradient(135deg, #e0f2fe 0%, #dcfce7 100%)',
    mode: 'light',
    desc: '清透天蓝至薄荷微渐变，自动切换深色文字',
  },
  {
    label: '晨曦微光',
    value: 'linear-gradient(135deg, #fef3c7 0%, #fce7f3 100%)',
    mode: 'light',
    desc: '柔和暖金至淡樱微渐变，自动切换深色文字',
  },
  {
    label: '曜石炭黑',
    value: '#18181b',
    mode: 'dark',
    desc: '中性深炭黑 (#18181b)，区别于默认深海蓝底',
  },
  {
    label: '松墨深绿',
    value: '#0d2621',
    mode: 'dark',
    desc: '沉稳森林墨绿 (#0d2621)，自动切换浅色文字',
  },
  {
    label: '深空靛蓝',
    value: 'linear-gradient(135deg, #172554 0%, #312e81 100%)',
    mode: 'dark',
    desc: '科技深空蓝至暮色紫渐变，自动切换浅色文字',
  },
] as const

/** 画幅比例分段选项 */
export const aspectRatioOptions = [
  { value: '16/9', label: '16 : 9 (宽屏)' },
  { value: '4/3', label: '4 : 3 (标屏)' },
  { value: '16/10', label: '16 : 10' },
] as const

/** 间距风格分段选项 */
export const spacingOptions = [
  {
    value: 'compact',
    label: '紧凑',
    tooltipDir: 'b3-tooltips__se',
    desc: '紧凑排版：外衬 16/28px，块距 8px，行高 1.45',
  },
  {
    value: 'normal',
    label: '标准',
    tooltipDir: 'b3-tooltips__s',
    desc: '标准排版：外衬 32/48px，块距 14px，行高 1.60（推荐默认）',
  },
  {
    value: 'loose',
    label: '宽松',
    tooltipDir: 'b3-tooltips__sw',
    desc: '宽松排版：外衬 52/72px，块距 22px，行高 1.75',
  },
] as const

/** 全篇默认交错入场步长选项 */
export const docStaggerOptions = [
  { value: '', label: '关闭' },
  { value: 'auto', label: '自动' },
  { value: '150', label: '150ms' },
  { value: '200', label: '200ms' },
  { value: '300', label: '300ms' },
] as const

/** 全篇默认动态背景选项 */
export const docBgMotionOptions = [
  { value: '', label: '关闭' },
  { value: 'aurora', label: '极光' },
  { value: 'grain', label: '颗粒' },
  { value: 'snow', label: '飘雪' },
  { value: 'grid-flow', label: '地网' },
] as const

/** 全篇默认卡片风格选项 */
export const docCardStyleOptions = [
  { value: '', label: '跟随主题' },
  { value: 'glass', label: '玻璃拟态' },
  { value: 'none', label: '关闭' },
] as const
