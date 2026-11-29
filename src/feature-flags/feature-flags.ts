/**
 * 功能开关（Feature Flags）构建期配置
 *
 * 编辑下方 FEATURE_FLAGS 常量来控制发布版本中启用哪些功能。
 * 修改后需重新构建（npm run build）才能生效。
 * 开关为纯构建期常量：关闭某功能时，其 UI 入口不渲染、命令面板命令不注册，
 * 但功能代码仍打包进 bundle（仅裁剪入口，不做死代码消除）。
 *
 * 示例 — 发布一个不带 AI 讲稿、导入与演讲者视图功能的版本：
 *
 *   const FEATURE_FLAGS: FeatureFlagConfig = {
 *     presenterMode: false,
 *     exportHtml: true,
 *     exportPdf: true,
 *     exportImage: true,
 *     import: false,
 *     aiScript: false,
 *   }
 *
 * 各开关控制的入口范围：
 *   'presenterMode' — 演讲者视图（双屏演讲者控制台）：DocInspectorSection
 *                     「演讲者视图」按钮 + 预览页签演讲者图标（含沙箱放映内的
 *                     呼起请求）+ 命令 slidesPresenterMode。注意：讲稿体系
 *                     （讲稿块管理、备注开关）不受此开关影响
 *   'exportHtml'  — 导出离线单文件 HTML：Dock「导出 HTML」按钮 + 预览页签工具栏图标
 *   'exportPdf'   — 导出 PDF 讲义：Dock「导出 PDF」按钮 + 预览页签工具栏图标
 *   'exportImage' — 逐页导出图片：Dock「导出图片」按钮 + 预览页签图片导出下拉
 *                   （全篇 ZIP / 当前页 PNG / 复制剪贴板）+ 命令 slidesExportImagesZip
 *   'import'      — 导入 Slidev 演示文档：Dock 顶栏「导入」按钮 + 导入对话框
 *                   + 命令 slidesImport
 *   'aiScript'    — AI 讲稿生成类入口：PageInspectorSection「AI 讲稿」按钮
 *                   + 命令 slidesAiNotes。注意：手动讲稿体系（讲稿块定位/追加/批量管理、
 *                   「设为讲稿备注」开关）不受此开关影响
 *   'smartSplit'  — 智能分页与清除分页：DocInspectorSection「智能分页」与「清除分页」按钮
 *                   + 命令 slidesAiSplit / slidesClearDividers
 *   'smartAnimation' — 智能动效与清除动效：DocInspectorSection「智能动效」与「清除动效」按钮
 *                   + 命令 slidesAutoAnimate
 *   'speakerNotesBlocks' — 讲稿块识别增加与清除：DocInspectorSection「增加讲稿块」与「清除讲稿块」按钮
 *                   + 命令 slidesIdentifyNotes
 *   'layouts'     — 页面版式细粒度开关：控制 LayoutPicker 中具体版式（双栏、四叶草、图文、封面等）
 *                   是否显示。default（标准版式）始终兜底保留。
 *   'elementAnimations' — 元素动效细粒度分类开关：包含入场过渡 (entrance)、持续强调 (emphasis)
 *                   与文本动效 (text) 三大体系。每个分类支持独立启停（enabled: boolean），
 *                   且其下具体微动效预设支持细粒度独立开关（effects: { ... }）。
 *                   支持全部关闭（不渲染动效入口、不显示 tab）、部分关闭（仅剩 1 个分类启用时自动隐藏 tab 切换栏）。
 *
 * 永远保留、不受任何开关影响：沙箱预览全链路（顶栏「即现」、预览页签、
 * Dock 分屏预览按钮、独立窗口放映、slidesPresentation 命令）、headless 图片
 * 导出实现层、核心与协同命令。演讲者视图为独立开关（presenterMode）。
 */

// ── 类型定义 ──

/** 可独立开关的功能 key */
export type FeatureKey =
  | 'presenterMode'
  | 'exportHtml'
  | 'exportPdf'
  | 'exportImage'
  | 'import'
  | 'aiScript'
  | 'smartSplit'
  | 'smartAnimation'
  | 'speakerNotesBlocks'
  | 'motionStagger'
  | 'bgMotion'
  | 'annotation'
  | 'parallax'
  | 'cardStyle'
  | 'motionPath'
  | 'remote';

/** 可独立开关的页面版式 key（default 始终保留不可关闭） */
export type LayoutKey =
  | 'two-cols'
  | 'cols-header'
  | 'clover'
  | 'timeline'
  | 'image-right'
  | 'image-left'
  | 'cover'
  | 'fact'
  | 'quote'
  | 'intro'
  | 'center'
  | 'statement'
  | 'chapter'
  | 'versus';

export type LayoutFlagConfig = Record<LayoutKey, boolean>;

/** 元素动效三大分类 key */
export type ElementAnimationCategoryKey = 'entrance' | 'emphasis' | 'text';

/** 入场过渡具体动效 key */
export type EntranceEffectKey =
  | 'slide-up'
  | 'fade-in'
  | 'slide-down'
  | 'slide-left'
  | 'slide-right'
  | 'zoom-in'
  | 'bounce'
  | 'blur-in'
  | 'wipe-up'
  | 'wipe-down'
  | 'wipe-left'
  | 'wipe-right'
  | 'draw';

/** 持续强调具体微动效 key */
export type EmphasisEffectKey =
  | 'pulse'
  | 'float'
  | 'shimmer'
  | 'marquee';

/** 文本微动效具体动效 key */
export type TextEffectKey =
  | 'countup'
  | 'typewriter'
  | 'odo';

export type EntranceEffectFlagConfig = Record<EntranceEffectKey, boolean>;
export type EmphasisEffectFlagConfig = Record<EmphasisEffectKey, boolean>;
export type TextEffectFlagConfig = Record<TextEffectKey, boolean>;

export interface ElementAnimationCategoryConfig<T extends Record<string, boolean>> {
  enabled: boolean;
  effects: T;
}

export interface ElementAnimationFlagConfig {
  entrance: ElementAnimationCategoryConfig<EntranceEffectFlagConfig>;
  emphasis: ElementAnimationCategoryConfig<EmphasisEffectFlagConfig>;
  text: ElementAnimationCategoryConfig<TextEffectFlagConfig>;
}

export interface FeatureFlagConfig {
  presenterMode: boolean;
  exportHtml: boolean;
  exportPdf: boolean;
  exportImage: boolean;
  import: boolean;
  aiScript: boolean;
  smartSplit: boolean;
  smartAnimation: boolean;
  speakerNotesBlocks: boolean;
  /** 页面级交错入场（stagger）总开关 */
  motionStagger: boolean;
  /** 动态背景预设与 Ken Burns 推拉总开关（P1-2） */
  bgMotion: boolean;
  /** 放映批注工具（激光笔/画笔/idle）总开关（P1-4） */
  annotation: boolean;
  /** 页面级 3D 鼠标视差总开关（P2-1） */
  parallax: boolean;
  /** 玻璃拟态卡片风格总开关（P2-2） */
  cardStyle: boolean;
  /** CSS Motion Path 元素路径运动总开关（P2-3） */
  motionPath: boolean;
  /** 手机遥控放映总开关（P2-5，导出包内嵌遥控客户端） */
  remote: boolean;
  layouts: LayoutFlagConfig;
  elementAnimations: ElementAnimationFlagConfig;
}

// ── 编辑此对象来控制功能可见性 ──

export const FEATURE_FLAGS: FeatureFlagConfig = {
  presenterMode: true,
  exportHtml: true,
  exportPdf: true,
  exportImage: true,
  import: true,
  aiScript: true,
  smartSplit: true,
  smartAnimation: true,
  speakerNotesBlocks: true,
  motionStagger: true,
  bgMotion: true,
  annotation: true,
  parallax: true,
  cardStyle: true,
  motionPath: true,
  remote: true,
  layouts: {
    'two-cols': true,
    'cols-header': true,
    'clover': true,
    'timeline': true,
    'image-right': true,
    'image-left': true,
    'cover': true,
    'fact': true,
    'quote': true,
    'intro': true,
    'center': true,
    'statement': true,
    'chapter': true,
    'versus': true,
  },
  elementAnimations: {
    entrance: {
      enabled: true,
      effects: {
        'slide-up': true,
        'fade-in': true,
        'slide-down': true,
        'slide-left': true,
        'slide-right': true,
        'zoom-in': true,
        'bounce': true,
        'blur-in': true,
        'wipe-up': true,
        'wipe-down': true,
        'wipe-left': true,
        'wipe-right': true,
        'draw': true,
      },
    },
    emphasis: {
      enabled: true,
      effects: {
        pulse: true,
        float: true,
        shimmer: true,
        marquee: true,
      },
    },
    text: {
      enabled: true,
      effects: {
        countup: true,
        typewriter: true,
        odo: true,
      },
    },
  },
};

// ── 工具函数 ──

/** 入场过渡分类包含的具体微动效列表 */
export const ENTRANCE_EFFECT_KEYS: EntranceEffectKey[] = [
  'slide-up',
  'fade-in',
  'slide-down',
  'slide-left',
  'slide-right',
  'zoom-in',
  'bounce',
  'blur-in',
  'wipe-up',
  'wipe-down',
  'wipe-left',
  'wipe-right',
  'draw',
];

/** 持续强调分类包含的具体微动效列表 */
export const EMPHASIS_EFFECT_KEYS: EmphasisEffectKey[] = [
  'pulse',
  'float',
  'shimmer',
  'marquee',
];

/** 文本动效分类包含的具体微动效列表 */
export const TEXT_EFFECT_KEYS: TextEffectKey[] = [
  'countup',
  'typewriter',
  'odo',
];

/** 功能是否已被构建期配置关闭（入口不渲染、命令不注册） */
export function isFeatureDisabled(key: FeatureKey): boolean {
  return FEATURE_FLAGS[key] === false;
}

/** 功能是否启用（UI 入口渲染、命令注册） */
export function isFeatureEnabled(key: FeatureKey): boolean {
  return !isFeatureDisabled(key);
}

/** 页面版式是否启用（default 始终开启，其余由 layouts 开关控制） */
export function isLayoutEnabled(layoutName: string): boolean {
  if (layoutName === 'default') {
    return true;
  }
  const flag = FEATURE_FLAGS.layouts?.[layoutName as LayoutKey];
  return flag !== false;
}

/**
 * 元素动效分类是否启用（入场过渡 entrance、持续强调 emphasis、文本动效 text）
 * 分类总开关 enabled 为 false 或分类下的具体动效全部为 false 时，判定为未启用
 */
export function isElementAnimationEnabled(category: ElementAnimationCategoryKey | string): boolean {
  const cat = FEATURE_FLAGS.elementAnimations?.[category as ElementAnimationCategoryKey];
  if (!cat || cat.enabled === false) {
    return false;
  }

  // 若分类下的子动效在 effects 中全部被显式关闭，则该分类视为关闭
  const effects = cat.effects;
  if (effects && typeof effects === 'object') {
    const hasAnyActiveEffect = Object.values(effects).some(v => v !== false);
    return hasAnyActiveEffect;
  }

  return true;
}

/** 是否有任意元素动效分类开启 */
export function isAnyElementAnimationEnabled(): boolean {
  return (
    isElementAnimationEnabled('entrance') ||
    isElementAnimationEnabled('emphasis') ||
    isElementAnimationEnabled('text')
  );
}

/**
 * 检查具体动效预设是否启用，支持三大分类下的所有效果：
 * 1. entrance (slide-up, fade-in, ...)
 * 2. emphasis (pulse, float, shimmer)
 * 3. text (countup, typewriter)
 * 未传参数时，判定是否有任意非入场动效（持续强调或文本动效）启用
 */
export function isAnimationEnabled(effect?: string): boolean {
  if (!effect) {
    return isElementAnimationEnabled('emphasis') || isElementAnimationEnabled('text');
  }

  const name = effect.trim().toLowerCase();

  // 1. 检查持续强调类具体动效
  if (EMPHASIS_EFFECT_KEYS.includes(name as EmphasisEffectKey)) {
    if (!isElementAnimationEnabled('emphasis')) {
      return false;
    }
    return FEATURE_FLAGS.elementAnimations.emphasis.effects[name as EmphasisEffectKey] !== false;
  }

  // 2. 检查文本类具体动效
  if (TEXT_EFFECT_KEYS.includes(name as TextEffectKey)) {
    if (!isElementAnimationEnabled('text')) {
      return false;
    }
    return FEATURE_FLAGS.elementAnimations.text.effects[name as TextEffectKey] !== false;
  }

  // 3. 检查入场类具体动效
  if (ENTRANCE_EFFECT_KEYS.includes(name as EntranceEffectKey)) {
    if (!isElementAnimationEnabled('entrance')) {
      return false;
    }
    return FEATURE_FLAGS.elementAnimations.entrance.effects[name as EntranceEffectKey] !== false;
  }

  // 未知动效容错保留
  return true;
}
