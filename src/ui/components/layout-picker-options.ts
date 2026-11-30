/**
 * 版式选择器纯数据选项清单（自 LayoutPicker.vue 出仓，RF-044）
 */

export interface ILayoutItem {
  name: string
  label: string
  desc: string
}

export interface ILayoutGroup {
  id: string
  title: string
  items: ILayoutItem[]
}

export const layoutGroups: ILayoutGroup[] = [
  {
    id: 'columns',
    title: '内容分栏',
    items: [
      { name: 'default', label: '标准', desc: '标题在上，内容自适应流式排版' },
      { name: 'cols-header', label: '多栏', desc: '自适应 2~N 栏排版，支持通栏标题与比例调节' },
      { name: 'clover', label: '四叶草', desc: '2x2 田字型四象限卡片布局' },
      { name: 'timeline', label: '时间线', desc: '步骤流程、里程碑演进或时间轴' },
    ],
  },
  {
    id: 'visuals',
    title: '图文排版',
    items: [
      { name: 'image-right', label: '图右', desc: '左侧文字内容，右侧全屏背景图' },
      { name: 'image-left', label: '图左', desc: '左侧全屏背景图，右侧文字内容' },
    ],
  },
  {
    id: 'focus',
    title: '聚焦与强调',
    items: [
      { name: 'cover', label: '封面', desc: '全屏居中大标题与副标题封面页' },
      { name: 'fact', label: '大字报', desc: '核心数据或指标突出展示 (KPI看板)' },
      { name: 'quote', label: '引言', desc: '名人名言、金句与右对齐出处' },
      { name: 'intro', label: '介绍', desc: '演讲者头像与个人履历名片' },
      { name: 'center', label: '居中', desc: '内容全屏垂直水平居中' },
      { name: 'statement', label: '宣言', desc: '整页反色巨字宣言页，适合观点表态与金句强调' },
      { name: 'chapter', label: '章节页', desc: '超大章节序号与标题的过渡页，自动按顺序编号' },
      { name: 'versus', label: '对比', desc: '左右双栏对决布局，中缝自动渲染 VS 徽标，适合方案或优劣对比' },
    ],
  },
]
