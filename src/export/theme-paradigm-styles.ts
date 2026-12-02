/**
 * 后 6 套风格主题（swiss / aurora / luxury / oriental / chalkboard / blueprint）
 * 跨端版式与视觉范式样式单一来源（standalone / sandbox / pdf）
 *
 * 职责：统一生成 6 套主题在页面底纹边框、封面版式、正文首标题、分栏与卡片容器、
 * 引用块、代码块、表格、列表符号与分割线上的差异化 CSS，消除三端样式手工漂移。
 */

import { THEME_TOKENS } from "./theme-tokens"

export type TThemeStyleTarget = "standalone" | "sandbox" | "pdf" | "presenter"

const PARADIGM_THEME_IDS = ["swiss", "aurora", "luxury", "oriental", "chalkboard", "blueprint"] as const

const HEADING_TAGS = ":is(h1, h2, h3, h4, h5, h6)"

function getTargetSelectors(target: TThemeStyleTarget, id: string) {
  const block = target === "pdf" ? ".pdf-block" : ".slide-block"
  const contentWrapper =
    target === "pdf"
      ? `.pdf-slide-page.slides-theme-${id}`
      : target === "sandbox"
        ? `.slides-theme-${id} .slide-content-wrapper`
        : target === "presenter"
          ? `&.slides-theme-${id} .slide-content`
          : `.slides-theme-${id} .slide-content`
  const nonCover = `${contentWrapper}:not(.layout-cover)`
  const firstChildScope =
    target === "pdf"
      ? `${nonCover} .pdf-slide-body > .pdf-block:first-child`
      : `${nonCover} > .slide-block:first-child`
  const noBgImageCanvas =
    target === "pdf"
      ? `.pdf-slide-page.slides-theme-${id}:not([style*="background-image"])`
      : target === "sandbox"
        ? `.slide-viewport:not([style*="background-image"]).slides-theme-${id} .slide-content-wrapper`
        : target === "presenter"
          ? `&:not([style*="background-image"]).slides-theme-${id} .slide-content`
          : `.slide-viewport:not([style*="background-image"]).slides-theme-${id} .slide-content`
  const coverRoot =
    target === "pdf"
      ? `.pdf-slide-page.slides-theme-${id}.layout-cover`
      : `${contentWrapper}.layout-cover`
  const themeRoot =
    target === "pdf"
      ? `.pdf-slide-page.slides-theme-${id}`
      : target === "presenter"
        ? `&.slides-theme-${id}`
        : `.slides-theme-${id}`
  const preSel =
    target === "sandbox"
      ? `${themeRoot} pre, ${themeRoot} pre.shiki-container, ${themeRoot} .code-block-container`
      : `${themeRoot} pre`

  return {
    block,
    contentWrapper,
    nonCover,
    firstChildScope,
    noBgImageCanvas,
    coverRoot,
    themeRoot,
    preSel,
  }
}

/**
 * 构建内容页首个主标题（11 类版式容器）选择器列表（与 tech/seriph 对齐）
 */
function buildFirstHeadingSelectors(target: TThemeStyleTarget, id: string, pseudo = ""): string {
  const { block, nonCover, firstChildScope } = getTargetSelectors(target, id)
  return [
    `${nonCover} .layout-header-section ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .cols-header-top ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .two-cols-header-top ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .three-cols-header-top ${HEADING_TAGS}${pseudo}`,
    `${firstChildScope} ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .slides-page-first-heading-block ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .slides-mask-body-container > ${block}:first-child ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .image-left-content > ${block}:first-child ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .image-right-content > ${block}:first-child ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .intro-info-col > ${block}:first-child ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .pdf-content-col > ${block}:first-child ${HEADING_TAGS}${pseudo}`,
  ].join(",\n    ")
}

/**
 * 构建后续内容标题与分栏子标题重置选择器列表，防止首标题装饰泄漏至子标题
 */
function buildSubHeadingResetSelectors(target: TThemeStyleTarget, id: string, pseudo = ""): string {
  const { block, nonCover } = getTargetSelectors(target, id)
  return [
    `${nonCover} ${block}:not(:first-child):not(.slides-page-first-heading-block) ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .layout-header-section > ${block}:not(:first-child):not(.slides-page-first-heading-block) ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .slides-mask-body-container > ${block}:not(:first-child):not(.slides-page-first-heading-block) ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .pdf-col ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .col ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .two-cols-left ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .two-cols-right ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .image-left-content > ${block}:not(:first-child):not(.slides-page-first-heading-block) ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .image-right-content > ${block}:not(:first-child):not(.slides-page-first-heading-block) ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .intro-info-col > ${block}:not(:first-child):not(.slides-page-first-heading-block) ${HEADING_TAGS}${pseudo}`,
    `${nonCover} .pdf-content-col > ${block}:not(:first-child):not(.slides-page-first-heading-block) ${HEADING_TAGS}${pseudo}`,
  ].join(",\n    ")
}

/**
 * 构建分栏与卡片容器选择器（排除四叶草内层透明 .pdf-col，避免重复套框）
 */
function buildCardAndColumnSelectors(target: TThemeStyleTarget, id: string): string {
  const { block, themeRoot } = getTargetSelectors(target, id)
  return [
    `${themeRoot} .fact-stat-card`,
    `${themeRoot} .timeline-step-content`,
    `${themeRoot} .layout-clover-grid > ${block}:not(.slide-styled-block)`,
    `${themeRoot} .layout-cols-grid > .pdf-col`,
    `${themeRoot} .layout-two-cols-grid > div`,
    `${themeRoot} .layout-three-cols-grid > div`,
    `${themeRoot} .two-cols-left`,
    `${themeRoot} .two-cols-right`,
  ].join(",\n    ")
}

function buildSwissStyles(target: TThemeStyleTarget): string {
  const s = getTargetSelectors(target, "swiss")
  const firstH = buildFirstHeadingSelectors(target, "swiss")
  const subH = buildSubHeadingResetSelectors(target, "swiss")
  const cards = buildCardAndColumnSelectors(target, "swiss")
  return `
    /* ===== 瑞士国际主义主题 (swiss)：平面网格、直角框线与红色标条 ===== */
    ${s.themeRoot},
    ${s.contentWrapper} {
      font-family: var(--slide-font) !important;
    }
    ${s.noBgImageCanvas}:not(.layout-cover) {
      box-shadow: inset 0 5px 0 var(--slide-accent);
    }
    ${s.themeRoot} :is(h1, h2, h3, h4, h5, h6) {
      letter-spacing: -0.03em;
      font-weight: 800;
    }
    ${s.coverRoot} {
      align-items: flex-start !important;
      text-align: left !important;
      box-shadow: inset 0 8px 0 var(--slide-accent);
    }
    ${s.themeRoot} .layout-cover h1 {
      background: none !important;
      -webkit-background-clip: initial !important;
      -webkit-text-fill-color: initial !important;
      color: var(--slide-text) !important;
      font-size: 4.2rem !important;
      font-weight: 900 !important;
      letter-spacing: -0.04em !important;
      line-height: 1.08 !important;
    }
    ${s.themeRoot} .layout-cover h1::before {
      content: "";
      display: block;
      width: 48px;
      height: 10px;
      background: var(--slide-accent);
      margin-bottom: 18px;
    }
    ${s.themeRoot} .layout-cover h2 {
      background: none !important;
      -webkit-background-clip: initial !important;
      -webkit-text-fill-color: initial !important;
      color: var(--slide-text-secondary) !important;
      font-weight: 700 !important;
      border-top: 2px solid var(--slide-text);
      padding-top: 12px;
      margin-top: 8px;
    }
    ${firstH} {
      color: var(--slide-text);
      border-left: 8px solid var(--slide-accent) !important;
      border-bottom: 2px solid var(--slide-text) !important;
      padding: 2px 0 10px 14px !important;
      margin-bottom: 16px !important;
      font-weight: 900 !important;
      letter-spacing: -0.035em !important;
    }
    ${subH} {
      color: inherit;
      border: none !important;
      padding: 0 !important;
    }
    ${cards} {
      border-radius: 0 !important;
      border: 1.5px solid color-mix(in srgb, var(--slide-text) 22%, transparent);
      border-top: 3px solid var(--slide-accent);
      background: var(--slide-card-bg);
      box-shadow: none !important;
      padding: 14px 16px;
    }
    ${s.themeRoot} .timeline-node-badge,
    ${s.themeRoot} .layout-versus-badge {
      border-radius: 0 !important;
      box-shadow: none !important;
    }
    ${s.themeRoot} blockquote {
      border: 1px solid color-mix(in srgb, var(--slide-text) 20%, transparent) !important;
      border-left: 6px solid var(--slide-accent) !important;
      border-radius: 0 !important;
      background: var(--slide-card-bg) !important;
      padding: 14px 18px !important;
      font-weight: 600;
    }
    ${s.preSel} {
      border-radius: 0 !important;
      border: 1.5px solid color-mix(in srgb, var(--slide-text) 24%, transparent) !important;
      border-left: 4px solid var(--slide-accent) !important;
      box-shadow: none !important;
    }
    ${s.themeRoot} table {
      border-collapse: collapse;
      border: 1.5px solid var(--slide-text);
    }
    ${s.themeRoot} th {
      background: var(--slide-text);
      color: var(--slide-bg);
      font-weight: 800;
      letter-spacing: 0.03em;
      border: 1px solid var(--slide-text);
    }
    ${s.themeRoot} td {
      border: 1px solid color-mix(in srgb, var(--slide-text) 24%, transparent);
    }
    ${s.themeRoot} ul > li {
      list-style-type: square;
    }
    ${s.themeRoot} :is(ul, ol) > li::marker {
      color: var(--slide-accent);
      font-weight: 800;
    }
    ${s.themeRoot} hr {
      height: 3px;
      border: none;
      background: var(--slide-text);
    }`
}

function buildAuroraStyles(target: TThemeStyleTarget): string {
  const s = getTargetSelectors(target, "aurora")
  const firstH = buildFirstHeadingSelectors(target, "aurora")
  const firstHAfter = buildFirstHeadingSelectors(target, "aurora", "::after")
  const subH = buildSubHeadingResetSelectors(target, "aurora")
  const subHAfter = buildSubHeadingResetSelectors(target, "aurora", "::after")
  const cards = buildCardAndColumnSelectors(target, "aurora")
  const glassBackdrop =
    target === "pdf"
      ? ""
      : "\n      backdrop-filter: blur(12px);\n      -webkit-backdrop-filter: blur(12px);"
  return `
    /* ===== 极光暗色玻璃主题 (aurora)：流光渐变标题与毛玻璃圆角卡片 ===== */
    ${s.themeRoot},
    ${s.contentWrapper} {
      font-family: var(--slide-font) !important;
    }
    ${s.noBgImageCanvas} {
      background-image:
        radial-gradient(circle at 14% 18%, color-mix(in srgb, var(--slide-accent) 16%, transparent), transparent 44%),
        radial-gradient(circle at 86% 82%, color-mix(in srgb, var(--slide-accent-secondary) 16%, transparent), transparent 46%);
    }
    ${s.themeRoot} .layout-cover h1 {
      font-size: 4rem !important;
      font-weight: 800 !important;
      letter-spacing: -0.02em !important;
      line-height: 1.12 !important;
      background: linear-gradient(120deg, var(--slide-accent), var(--slide-accent-secondary)) !important;
      -webkit-background-clip: text !important;
      -webkit-text-fill-color: transparent !important;
    }
    ${firstH} {
      position: relative;
      display: block;
      color: var(--slide-accent);
      padding-bottom: 10px;
      margin-bottom: 16px;
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    ${firstHAfter} {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      bottom: 2px;
      height: 2.5px;
      border-radius: 999px;
      pointer-events: none;
      background: linear-gradient(90deg, var(--slide-accent), var(--slide-accent-secondary) 55%, transparent 90%);
    }
    ${subH} {
      color: inherit;
      padding-bottom: 0 !important;
    }
    ${subHAfter} {
      display: none !important;
    }
    ${cards} {
      border-radius: 16px !important;
      border: 1px solid var(--slide-card-border);
      background: var(--slide-card-bg);
      box-shadow: 0 8px 26px color-mix(in srgb, var(--slide-accent) 12%, rgba(0, 0, 0, 0.22));
      padding: 14px 18px;${glassBackdrop}
    }
    ${s.themeRoot} .timeline-node-badge,
    ${s.themeRoot} .layout-versus-badge {
      background: linear-gradient(135deg, #0891b2, #6366f1);
      color: #ffffff;
      box-shadow: 0 6px 20px color-mix(in srgb, var(--slide-accent) 36%, transparent);
    }
    ${s.themeRoot} blockquote {
      border: 1px solid var(--slide-card-border) !important;
      border-left: 3px solid var(--slide-accent) !important;
      background: var(--slide-card-bg) !important;${glassBackdrop}
      border-radius: 14px !important;
      padding: 14px 18px !important;
    }
    ${s.preSel} {
      border-radius: 14px !important;
      border: 1px solid var(--slide-code-border) !important;
      border-top: 2px solid var(--slide-accent) !important;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22) !important;
    }
    ${s.themeRoot} table {
      border-collapse: separate;
      border-spacing: 0;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid var(--slide-card-border);
    }
    ${s.themeRoot} th {
      background: color-mix(in srgb, var(--slide-accent) 14%, transparent);
      color: var(--slide-accent);
      border-bottom: 1px solid var(--slide-card-border);
    }
    ${s.themeRoot} td {
      border-bottom: 1px solid color-mix(in srgb, var(--slide-text) 10%, transparent);
    }
    ${s.themeRoot} :is(ul, ol) > li::marker {
      color: var(--slide-accent);
    }
    ${s.themeRoot} hr {
      height: 2px;
      border: none;
      background: linear-gradient(90deg, transparent, var(--slide-accent), var(--slide-accent-secondary), transparent);
    }`
}

function buildLuxuryStyles(target: TThemeStyleTarget): string {
  const s = getTargetSelectors(target, "luxury")
  const firstH = buildFirstHeadingSelectors(target, "luxury")
  const firstHAfter = buildFirstHeadingSelectors(target, "luxury", "::after")
  const subH = buildSubHeadingResetSelectors(target, "luxury")
  const subHAfter = buildSubHeadingResetSelectors(target, "luxury", "::after")
  const cards = buildCardAndColumnSelectors(target, "luxury")
  return `
    /* ===== 黑金奢华主题 (luxury)：居中仪式感、双金细线与微倒角金框 ===== */
    ${s.themeRoot},
    ${s.contentWrapper} {
      font-family: var(--slide-font) !important;
    }
    ${s.noBgImageCanvas} {
      box-shadow:
        inset 0 0 0 1px color-mix(in srgb, var(--slide-accent) 30%, transparent),
        inset 0 0 0 10px transparent,
        inset 0 0 0 11px color-mix(in srgb, var(--slide-accent) 16%, transparent);
    }
    ${s.themeRoot} :is(h1, h2, h3, h4, h5, h6) {
      font-family: var(--slide-font) !important;
      letter-spacing: 0.03em;
      font-weight: 700;
    }
    ${s.coverRoot} {
      align-items: center !important;
      text-align: center !important;
    }
    ${s.themeRoot} .layout-cover h1 {
      font-size: 4rem !important;
      font-weight: 800 !important;
      line-height: 1.15 !important;
      background: linear-gradient(120deg, var(--slide-accent), var(--slide-accent-secondary)) !important;
      -webkit-background-clip: text !important;
      -webkit-text-fill-color: transparent !important;
    }
    ${s.themeRoot} .layout-cover h2 {
      background: none !important;
      -webkit-background-clip: initial !important;
      -webkit-text-fill-color: initial !important;
      color: var(--slide-text-secondary) !important;
    }
    ${s.themeRoot} .layout-cover h2::before {
      content: "";
      display: block;
      width: 64px;
      height: 1.5px;
      background: linear-gradient(90deg, transparent, var(--slide-accent), transparent);
      margin: 8px auto 14px;
    }
    ${firstH} {
      position: relative;
      display: block;
      color: var(--slide-accent);
      border-bottom: 1px solid color-mix(in srgb, var(--slide-accent) 48%, transparent);
      padding-bottom: 10px;
      margin-bottom: 16px;
      letter-spacing: 0.04em;
    }
    ${firstHAfter} {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      bottom: 3px;
      height: 1px;
      pointer-events: none;
      background: linear-gradient(90deg, var(--slide-accent) 0%, color-mix(in srgb, var(--slide-accent) 30%, transparent) 55%, transparent 90%);
    }
    ${subH} {
      color: inherit;
      border-bottom: none !important;
      padding: 0 !important;
    }
    ${subHAfter} {
      display: none !important;
    }
    ${cards} {
      border-radius: 4px !important;
      border: 1px solid color-mix(in srgb, var(--slide-accent) 36%, transparent);
      background: var(--slide-card-bg);
      box-shadow: inset 0 1px 0 color-mix(in srgb, var(--slide-accent) 22%, transparent), var(--slide-card-shadow);
      padding: 15px 18px;
    }
    ${s.themeRoot} .timeline-node-badge,
    ${s.themeRoot} .layout-versus-badge {
      background: var(--slide-bg);
      color: var(--slide-accent);
      border: 2px solid var(--slide-accent);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--slide-accent) 18%, transparent);
    }
    ${s.themeRoot} blockquote {
      text-align: center;
      font-style: italic;
      border-left: none !important;
      border-top: 1.5px solid var(--slide-accent) !important;
      border-bottom: 1.5px solid var(--slide-accent) !important;
      background: color-mix(in srgb, var(--slide-accent) 6%, transparent) !important;
      border-radius: 2px !important;
      padding: 16px 26px !important;
    }
    ${s.preSel} {
      border-radius: 4px !important;
      border: 1px solid color-mix(in srgb, var(--slide-accent) 34%, transparent) !important;
      box-shadow: 0 4px 18px rgba(0, 0, 0, 0.25) !important;
    }
    ${s.themeRoot} table {
      border-collapse: collapse;
      border: 1px solid color-mix(in srgb, var(--slide-accent) 36%, transparent);
    }
    ${s.themeRoot} th {
      color: var(--slide-accent);
      border-bottom: 1.5px solid var(--slide-accent);
      background: color-mix(in srgb, var(--slide-accent) 8%, transparent);
      letter-spacing: 0.04em;
    }
    ${s.themeRoot} td {
      border-bottom: 1px solid color-mix(in srgb, var(--slide-accent) 18%, transparent);
    }
    ${s.themeRoot} :is(ul, ol) > li::marker {
      color: var(--slide-accent);
    }
    ${s.themeRoot} hr {
      height: 1.5px;
      border: none;
      background: linear-gradient(90deg, transparent, var(--slide-accent), transparent);
    }`
}

function buildOrientalStyles(target: TThemeStyleTarget): string {
  const s = getTargetSelectors(target, "oriental")
  const firstH = buildFirstHeadingSelectors(target, "oriental")
  const subH = buildSubHeadingResetSelectors(target, "oriental")
  const cards = buildCardAndColumnSelectors(target, "oriental")
  return `
    /* ===== 水墨宣纸主题 (oriental)：宣纸留白、朱砂印章与古籍墨框 ===== */
    ${s.themeRoot},
    ${s.contentWrapper} {
      font-family: var(--slide-font) !important;
    }
    ${s.noBgImageCanvas} {
      box-shadow:
        inset 0 0 0 1px color-mix(in srgb, var(--slide-text) 16%, transparent),
        inset 0 0 0 10px transparent,
        inset 0 0 0 11px color-mix(in srgb, var(--slide-accent) 24%, transparent);
    }
    ${s.themeRoot} :is(h1, h2, h3, h4, h5, h6) {
      font-family: var(--slide-font) !important;
      letter-spacing: 0.04em;
      font-weight: 700;
    }
    ${s.themeRoot} .layout-cover h1 {
      background: none !important;
      -webkit-background-clip: initial !important;
      -webkit-text-fill-color: initial !important;
      color: var(--slide-text) !important;
      font-size: 4rem !important;
      font-weight: 700 !important;
      letter-spacing: 0.06em !important;
      line-height: 1.2 !important;
    }
    ${s.themeRoot} .layout-cover h1::after {
      content: "";
      display: block;
      width: 28px;
      height: 28px;
      background: var(--slide-accent);
      border-radius: 3px;
      margin: 18px auto 0;
      opacity: 0.92;
    }
    ${s.themeRoot} .layout-cover h2 {
      background: none !important;
      -webkit-background-clip: initial !important;
      -webkit-text-fill-color: initial !important;
      color: var(--slide-text-secondary) !important;
    }
    ${firstH} {
      color: var(--slide-text);
      border-left: 5px solid var(--slide-accent) !important;
      border-bottom: 1px solid color-mix(in srgb, var(--slide-text) 22%, transparent) !important;
      padding: 2px 0 10px 14px !important;
      margin-bottom: 16px !important;
      letter-spacing: 0.05em;
    }
    ${subH} {
      color: inherit;
      border: none !important;
      padding: 0 !important;
    }
    ${cards} {
      border-radius: 2px !important;
      border: 1px solid color-mix(in srgb, var(--slide-text) 18%, transparent);
      border-left: 3px solid var(--slide-accent);
      background: var(--slide-card-bg);
      box-shadow: var(--slide-card-shadow);
      padding: 14px 18px;
    }
    ${s.themeRoot} .timeline-node-badge,
    ${s.themeRoot} .layout-versus-badge {
      border-radius: 4px !important;
      background: var(--slide-accent);
      color: #fffbf0;
      box-shadow: 0 3px 12px color-mix(in srgb, var(--slide-accent) 32%, transparent);
    }
    ${s.themeRoot} blockquote {
      border: 1px solid color-mix(in srgb, var(--slide-text) 16%, transparent) !important;
      border-left: 3px solid var(--slide-accent) !important;
      border-radius: 2px !important;
      background: color-mix(in srgb, var(--slide-accent) 5%, transparent) !important;
      padding: 14px 20px !important;
    }
    ${s.preSel} {
      border-radius: 2px !important;
      border: 1px solid color-mix(in srgb, var(--slide-text) 20%, transparent) !important;
      box-shadow: none !important;
    }
    ${s.themeRoot} table {
      border-collapse: collapse;
      border: 1px solid color-mix(in srgb, var(--slide-text) 32%, transparent);
    }
    ${s.themeRoot} th {
      background: color-mix(in srgb, var(--slide-accent) 10%, transparent);
      color: var(--slide-text);
      border: 1px solid color-mix(in srgb, var(--slide-text) 24%, transparent);
      font-weight: 700;
    }
    ${s.themeRoot} td {
      border: 1px solid color-mix(in srgb, var(--slide-text) 18%, transparent);
    }
    ${s.themeRoot} :is(ul, ol) > li::marker {
      color: var(--slide-accent);
    }
    ${s.themeRoot} hr {
      height: 1px;
      border: none;
      background: linear-gradient(90deg, var(--slide-accent), color-mix(in srgb, var(--slide-text) 30%, transparent) 48%, transparent);
    }`
}

function buildChalkboardStyles(target: TThemeStyleTarget): string {
  const s = getTargetSelectors(target, "chalkboard")
  const firstH = buildFirstHeadingSelectors(target, "chalkboard")
  const subH = buildSubHeadingResetSelectors(target, "chalkboard")
  const cards = buildCardAndColumnSelectors(target, "chalkboard")
  return `
    /* ===== 黑板手写主题 (chalkboard)：粉笔虚线框与双色粉笔重点 ===== */
    ${s.themeRoot},
    ${s.contentWrapper} {
      font-family: var(--slide-font) !important;
    }
    ${s.noBgImageCanvas} {
      box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--slide-text) 18%, transparent);
      background-image: radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--slide-text) 5%, transparent), transparent 72%);
    }
    ${s.themeRoot} :is(h1, h2, h3, h4, h5, h6) {
      font-weight: 700;
    }
    ${s.themeRoot} .layout-cover h1 {
      background: none !important;
      -webkit-background-clip: initial !important;
      -webkit-text-fill-color: initial !important;
      color: var(--slide-text) !important;
      font-size: 4rem !important;
      font-weight: 800 !important;
      line-height: 1.15 !important;
      text-decoration: underline;
      text-decoration-style: dashed;
      text-decoration-color: var(--slide-accent);
      text-decoration-thickness: 3px;
      text-underline-offset: 12px;
    }
    ${s.themeRoot} .layout-cover h2 {
      background: none !important;
      -webkit-background-clip: initial !important;
      -webkit-text-fill-color: initial !important;
      color: var(--slide-text-secondary) !important;
    }
    ${firstH} {
      color: var(--slide-accent);
      border-bottom: 2.5px dashed var(--slide-accent) !important;
      padding-bottom: 8px !important;
      margin-bottom: 14px !important;
    }
    ${subH} {
      color: inherit;
      border-bottom: none !important;
      padding: 0 !important;
    }
    ${cards} {
      border-radius: 10px !important;
      border: 1.5px dashed color-mix(in srgb, var(--slide-accent) 55%, transparent);
      background: color-mix(in srgb, var(--slide-card-bg) 82%, transparent);
      box-shadow: none !important;
      padding: 14px 18px;
    }
    ${s.themeRoot} .timeline-node-badge,
    ${s.themeRoot} .layout-versus-badge {
      background: transparent;
      color: var(--slide-accent);
      border: 2px dashed var(--slide-accent);
      box-shadow: none !important;
    }
    ${s.themeRoot} blockquote {
      border: 1.5px dashed color-mix(in srgb, var(--slide-accent-secondary) 65%, transparent) !important;
      border-left: 4px solid var(--slide-accent) !important;
      border-radius: 10px !important;
      background: color-mix(in srgb, var(--slide-text) 5%, transparent) !important;
      padding: 14px 18px !important;
    }
    ${s.preSel} {
      border-radius: 8px !important;
      border: 1.5px dashed color-mix(in srgb, var(--slide-text) 32%, transparent) !important;
      box-shadow: none !important;
    }
    ${s.themeRoot} table {
      border-collapse: collapse;
      border: 1.5px dashed color-mix(in srgb, var(--slide-text) 40%, transparent);
    }
    ${s.themeRoot} th {
      color: var(--slide-accent);
      border: 1px dashed color-mix(in srgb, var(--slide-accent) 45%, transparent);
      background: color-mix(in srgb, var(--slide-accent) 8%, transparent);
    }
    ${s.themeRoot} td {
      border: 1px dashed color-mix(in srgb, var(--slide-text) 28%, transparent);
    }
    ${s.themeRoot} :is(ul, ol) > li::marker {
      color: var(--slide-accent);
    }
    ${s.themeRoot} :is(ul, ol) ul > li::marker {
      color: var(--slide-accent-secondary);
    }
    ${s.themeRoot} hr {
      height: 0;
      border: none;
      border-top: 2px dashed color-mix(in srgb, var(--slide-accent) 68%, transparent);
      background: transparent;
    }`
}

function buildBlueprintStyles(target: TThemeStyleTarget): string {
  const s = getTargetSelectors(target, "blueprint")
  const firstH = buildFirstHeadingSelectors(target, "blueprint")
  const subH = buildSubHeadingResetSelectors(target, "blueprint")
  const cards = buildCardAndColumnSelectors(target, "blueprint")
  return `
    /* ===== 蓝图工程主题 (blueprint)：制图方格底纹、直角标头与技术线框 ===== */
    ${s.themeRoot},
    ${s.contentWrapper} {
      font-family: var(--slide-font) !important;
    }
    ${s.noBgImageCanvas} {
      background-image:
        linear-gradient(color-mix(in srgb, var(--slide-text) 7%, transparent) 1px, transparent 1px),
        linear-gradient(90deg, color-mix(in srgb, var(--slide-text) 7%, transparent) 1px, transparent 1px);
      background-size: 28px 28px;
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--slide-accent) 30%, transparent);
    }
    ${s.coverRoot} {
      align-items: flex-start !important;
      text-align: left !important;
    }
    ${s.themeRoot} .layout-cover h1 {
      background: none !important;
      -webkit-background-clip: initial !important;
      -webkit-text-fill-color: initial !important;
      color: var(--slide-text) !important;
      font-size: 3.9rem !important;
      font-weight: 700 !important;
      letter-spacing: 0.02em !important;
      line-height: 1.15 !important;
      border-left: 4px solid var(--slide-accent);
      padding-left: 18px;
    }
    ${s.themeRoot} .layout-cover h2 {
      background: none !important;
      -webkit-background-clip: initial !important;
      -webkit-text-fill-color: initial !important;
      color: var(--slide-text-secondary) !important;
      font-weight: 500 !important;
    }
    ${firstH} {
      color: var(--slide-accent);
      border-left: 4px solid var(--slide-accent) !important;
      border-bottom: 1px dashed color-mix(in srgb, var(--slide-accent) 55%, transparent) !important;
      padding: 4px 12px 10px 14px !important;
      margin-bottom: 16px !important;
      background: color-mix(in srgb, var(--slide-accent) 8%, transparent);
      letter-spacing: 0.02em;
    }
    ${subH} {
      color: inherit;
      border: none !important;
      background: none !important;
      padding: 0 !important;
    }
    ${cards} {
      border-radius: 0 !important;
      border: 1px solid color-mix(in srgb, var(--slide-text) 28%, transparent);
      border-top: 2px solid var(--slide-accent);
      background: color-mix(in srgb, var(--slide-bg) 82%, transparent);
      box-shadow: none !important;
      padding: 14px 16px;
    }
    ${s.themeRoot} .timeline-node-badge,
    ${s.themeRoot} .layout-versus-badge {
      border-radius: 2px !important;
      background: transparent;
      color: var(--slide-accent);
      border: 1.5px solid var(--slide-accent);
      box-shadow: none !important;
    }
    ${s.themeRoot} blockquote {
      border: 1px dashed color-mix(in srgb, var(--slide-accent) 55%, transparent) !important;
      border-left: 4px solid var(--slide-accent) !important;
      border-radius: 0 !important;
      background: color-mix(in srgb, var(--slide-accent) 7%, transparent) !important;
      padding: 14px 18px !important;
    }
    ${s.preSel} {
      border-radius: 2px !important;
      border: 1px solid color-mix(in srgb, var(--slide-accent) 42%, transparent) !important;
      box-shadow: none !important;
    }
    ${s.themeRoot} table {
      border-collapse: collapse;
      border: 1px solid color-mix(in srgb, var(--slide-accent) 40%, transparent);
    }
    ${s.themeRoot} th {
      color: var(--slide-accent);
      background: color-mix(in srgb, var(--slide-accent) 10%, transparent);
      border: 1px solid color-mix(in srgb, var(--slide-accent) 32%, transparent);
    }
    ${s.themeRoot} td {
      border: 1px solid color-mix(in srgb, var(--slide-text) 22%, transparent);
    }
    ${s.themeRoot} :is(ul, ol) > li::marker {
      color: var(--slide-accent);
    }
    ${s.themeRoot} hr {
      height: 0;
      border: none;
      border-top: 1px dashed var(--slide-accent);
      background: transparent;
    }`
}

/**
 * 生成 6 套风格主题（swiss / aurora / luxury / oriental / chalkboard / blueprint）全量版式 CSS
 */
export function buildThemeParadigmStylesCss(target: TThemeStyleTarget): string {
  return [
    buildSwissStyles(target),
    buildAuroraStyles(target),
    buildLuxuryStyles(target),
    buildOrientalStyles(target),
    buildChalkboardStyles(target),
    buildBlueprintStyles(target),
  ].join("\n")
}

/**
 * 生成演讲者缩略图（SlidesPresenterThumbnail.scss）所需的 6 套主题变量与版式 CSS 片段
 */
export function buildPresenterThumbnailThemesCss(): string {
  const varsCss = PARADIGM_THEME_IDS.map((id) => {
    const t = THEME_TOKENS[id]
    const ls = t.standaloneLetterSpacing ? `\n    letter-spacing: ${t.standaloneLetterSpacing};` : ""
    const fmt = (p: typeof t.light) => `
      --slide-bg: ${p.bg};
      --slide-text: ${p.text};
      --slide-text-secondary: ${p.textSecondary};
      --slide-code-bg: ${p.codeBg};
      --slide-code-border: ${p.codeBorder};
      --slide-accent: ${p.accent};
      --slide-accent-secondary: ${p.accentSecondary};
      --slide-card-bg: ${p.cardBg};
      --slide-card-border: ${p.cardBorder};
      --slide-card-shadow: ${p.cardShadow};`
    return `
  &.slides-theme-${id} {
    --slide-font: ${t.fontFamily};
    --slide-accent: ${t.baseAccent};
    --slide-accent-secondary: ${t.baseAccentSecondary};${ls}

    &[data-theme="light"] {${fmt(t.light)}
    }
    &[data-theme="dark"] {${fmt(t.dark)}
    }
  }`
  }).join("\n")

  return `${varsCss}\n${buildThemeParadigmStylesCss("presenter")}`
}
