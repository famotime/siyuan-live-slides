/**
 * 共享页面版式样式规则（Fact 大字报、Timeline/Steps 时间线与步骤、Quote 引言、Intro 介绍）
 */
export function getSharedLayoutStyles(): string {
  return `
    /* Fact 大字报版式：震撼巨型数字看板与径向光晕氛围 (支持单大数字与多指标列表冒号分割) */
    .layout-fact,
    .layout-fact-container {
      position: relative;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      text-align: center;
      width: 100%;
      height: 100%;
      box-sizing: border-box;
      padding: 36px 48px;
      overflow: hidden;
    }
    .fact-hero-glow {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 650px;
      height: 650px;
      transform: translate(-50%, -50%);
      background: radial-gradient(circle, rgba(var(--b3-theme-primary-rgb, 66, 133, 244), 0.28) 0%, rgba(var(--b3-theme-primary-rgb, 66, 133, 244), 0.08) 45%, transparent 70%);
      pointer-events: none;
      filter: blur(32px);
      z-index: 0;
    }
    .layout-fact-container .layout-header-section {
      position: relative;
      z-index: 1;
      width: 100%;
      margin-bottom: 24px;
      text-align: center;
    }
    .fact-content-box,
    .fact-stats-grid {
      position: relative;
      z-index: 1;
      display: grid;
      width: 100%;
      max-width: 1080px;
      margin: 0 auto;
      gap: 36px;
      justify-content: center;
      align-items: center;
    }
    .fact-stats-grid--cols-1 {
      grid-template-columns: 1fr;
      max-width: 860px;
    }
    .fact-stats-grid--cols-2 {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 48px;
    }
    .fact-stats-grid--cols-3 {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 32px;
    }
    .fact-stats-grid--cols-4 {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 24px;
    }
    .fact-stat-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      width: 100%;
      box-sizing: border-box;
      padding: 12px 16px;
      position: relative;
    }
    .fact-value-wrapper,
    .fact-value-box,
    .fact-value-text {
      font-weight: 900 !important;
      line-height: 1.05 !important;
      letter-spacing: -0.02em !important;
      color: var(--slide-accent, #3b82f6) !important;
      background: linear-gradient(135deg, var(--slide-accent, #3b82f6), #60a5fa, #93c5fd) !important;
      -webkit-background-clip: text !important;
      -webkit-text-fill-color: transparent !important;
      filter: drop-shadow(0 4px 24px rgba(var(--b3-theme-primary-rgb, 66, 133, 244), 0.42));
      margin-bottom: 8px !important;
      text-align: center !important;
      word-break: break-word;
    }
    .fact-stats-grid--cols-1 .fact-value-wrapper,
    .fact-stats-grid--cols-1 .fact-value-box,
    .fact-stats-grid--cols-1 .fact-value-text,
    .layout-fact-cols-1 .fact-value-wrapper {
      font-size: clamp(5.5rem, 12vw, 8.5rem) !important;
    }
    .fact-stats-grid--cols-2 .fact-value-wrapper,
    .fact-stats-grid--cols-2 .fact-value-box,
    .fact-stats-grid--cols-2 .fact-value-text,
    .layout-fact-cols-2 .fact-value-wrapper {
      font-size: clamp(4.2rem, 7.5vw, 6.2rem) !important;
    }
    .fact-stats-grid--cols-3 .fact-value-wrapper,
    .fact-stats-grid--cols-3 .fact-value-box,
    .fact-stats-grid--cols-3 .fact-value-text,
    .layout-fact-cols-3 .fact-value-wrapper {
      font-size: clamp(3.4rem, 5.5vw, 4.8rem) !important;
    }
    .fact-stats-grid--cols-4 .fact-value-wrapper,
    .fact-stats-grid--cols-4 .fact-value-box,
    .fact-stats-grid--cols-4 .fact-value-text,
    .layout-fact-cols-4 .fact-value-wrapper {
      font-size: clamp(2.8rem, 4.5vw, 3.8rem) !important;
    }
    .fact-value-box :is(h1, h2, h3, h4, p, span, div),
    .fact-value-wrapper :is(h1, h2, h3, h4, p, span, div) {
      font-size: inherit !important;
      font-weight: inherit !important;
      line-height: inherit !important;
      letter-spacing: inherit !important;
      color: inherit !important;
      background: inherit !important;
      -webkit-background-clip: text !important;
      -webkit-text-fill-color: transparent !important;
      margin: 0 !important;
      text-align: center !important;
    }
    .fact-divider-line {
      width: 60px;
      height: 3px;
      border-radius: 2px;
      background: var(--slide-accent, #3b82f6);
      margin: 12px auto 14px;
      opacity: 0.8;
      box-shadow: 0 2px 8px rgba(var(--b3-theme-primary-rgb, 66, 133, 244), 0.5);
    }
    .fact-label-wrapper,
    .fact-label-box,
    .fact-label-text {
      font-size: 1.25rem !important;
      font-weight: 500 !important;
      line-height: 1.5 !important;
      letter-spacing: normal !important;
      color: var(--b3-theme-on-surface, #e2e8f0) !important;
      background: none !important;
      -webkit-background-clip: border-box !important;
      -webkit-text-fill-color: initial !important;
      filter: none !important;
      opacity: 0.88 !important;
      max-width: 480px;
      margin: 0 auto;
      text-align: center !important;
    }
    .fact-stats-grid--cols-1 .fact-label-wrapper,
    .fact-stats-grid--cols-1 .fact-label-box,
    .fact-stats-grid--cols-1 .fact-label-text {
      font-size: 1.6rem !important;
      max-width: 720px;
    }
    .fact-label-box :is(h1, h2, h3, h4, p, span, div, li),
    .fact-label-wrapper :is(h1, h2, h3, h4, p, span, div, li) {
      font-size: inherit !important;
      font-weight: inherit !important;
      line-height: inherit !important;
      letter-spacing: normal !important;
      color: inherit !important;
      background: none !important;
      -webkit-background-clip: border-box !important;
      -webkit-text-fill-color: initial !important;
      filter: none !important;
      opacity: inherit !important;
      margin: 0 !important;
      text-align: center !important;
    }

    /* Timeline / Steps 时间线与步骤流程版式 */
    .layout-timeline-container,
    .layout-steps-container,
    .slide-content-wrapper.layout-timeline,
    .slide-content-wrapper.layout-steps {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      box-sizing: border-box;
      padding: 32px 56px;
      overflow: hidden;
      flex: 1;
    }
    .timeline-track-wrapper {
      display: flex;
      flex-direction: row;
      align-items: flex-start;
      justify-content: space-between;
      width: 100%;
      flex: 1;
      gap: 24px;
      margin-top: auto;
      margin-bottom: auto;
      padding: 24px 0 36px;
      position: relative;
    }
    .timeline-step-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      flex: 1;
      min-width: 0;
      position: relative;
      text-align: center;
    }
    .timeline-node-container {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      margin-bottom: 24px;
    }
    .timeline-node-badge {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: var(--slide-accent, var(--b3-theme-primary));
      color: #ffffff;
      font-size: 1.35rem;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 16px rgba(var(--b3-theme-primary-rgb, 66, 133, 244), 0.4);
      z-index: 2;
      flex-shrink: 0;
      transition: all 0.2s ease;
    }
    .timeline-connector-line {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 100%;
      height: 3px;
      background: linear-gradient(90deg, var(--slide-accent, #3b82f6), rgba(125, 125, 125, 0.25));
      transform: translateY(-50%);
      z-index: 1;
    }
    .timeline-step-content {
      width: 100%;
      padding: 16px;
      background: rgba(125, 125, 125, 0.05);
      border: 1px solid rgba(125, 125, 125, 0.12);
      border-radius: 12px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      align-items: center;
      backdrop-filter: blur(6px);
    }
    .timeline-step-content h1,
    .timeline-step-content h2,
    .timeline-step-content h3,
    .timeline-step-content h4 {
      font-size: 1.35rem !important;
      font-weight: 700 !important;
      margin-bottom: 8px !important;
      color: var(--b3-theme-on-surface);
    }
    .timeline-step-content p,
    .timeline-step-content li {
      font-size: 1.05rem !important;
      line-height: 1.55 !important;
      opacity: 0.85;
      margin-bottom: 4px;
    }
    .timeline-step-content ul {
      padding-left: 0;
      list-style: none;
    }
    /* Motion Path × Timeline 联动（P2-2）：当时间线节点内容携带路径动画时，序号徽标与连线按 --step-index 顺延入轨 */
    @keyframes slidesTimelineNodeTravel {
      0% {
        opacity: 0;
        transform: translateX(-18px) scale(0.72);
      }
      100% {
        opacity: 1;
        transform: translateX(0) scale(1);
      }
    }
    .timeline-step-item--has-motion-path .timeline-node-badge {
      animation: slidesTimelineNodeTravel 0.45s cubic-bezier(0.16, 1, 0.3, 1) calc((var(--step-index, 1) - 1) * 120ms) both;
    }
    .timeline-step-item--has-motion-path .slides-motion-path {
      --motion-delay: calc((var(--step-index, 1) - 1) * 120ms);
    }
    @media (prefers-reduced-motion: reduce) {
      .timeline-step-item--has-motion-path .timeline-node-badge {
        animation: none !important;
      }
    }

    /* Quote 引言版式：居中大字、衬线字体、水印双引号与右对齐出处 */
    .layout-quote,
    .layout-quote-container {
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      width: 100%;
      height: 100%;
      position: relative;
      box-sizing: border-box;
      padding: 48px 72px;
      overflow: hidden;
      flex: 1;
    }
    .quote-watermark-icon {
      position: absolute;
      top: 10%;
      left: 8%;
      font-size: 16rem;
      line-height: 1;
      font-family: Georgia, serif;
      opacity: 0.08;
      pointer-events: none;
      user-select: none;
      color: currentColor;
    }
    .quote-content-body {
      position: relative;
      z-index: 1;
      max-width: 850px;
      width: 100%;
      text-align: center;
    }
    .quote-text,
    .layout-quote-container .quote-body {
      font-size: 2.2rem !important;
      font-style: italic !important;
      line-height: 1.6 !important;
      font-family: var(--slides-font-serif, "Noto Serif SC", Georgia, serif) !important;
      letter-spacing: 0.01em;
      margin-bottom: 24px !important;
    }
    .quote-text p,
    .layout-quote-container .quote-body p {
      font-size: inherit !important;
      font-style: inherit !important;
      line-height: inherit !important;
    }
    .quote-footer,
    .quote-author {
      font-size: 1.25rem !important;
      opacity: 0.75 !important;
      text-align: right !important;
      font-style: normal !important;
      letter-spacing: 0.05em;
    }

    /* Intro 个人/章节介绍版式：头像配图与右侧个人履历卡片 */
    .layout-intro,
    .layout-intro-container {
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 56px;
      width: 100%;
      height: 100%;
      box-sizing: border-box;
      padding: 40px 64px;
      overflow: hidden;
      flex: 1;
    }
    .intro-avatar-col {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .intro-avatar-box {
      width: 240px;
      height: 240px;
      border-radius: 50%;
      overflow: hidden;
      box-shadow: 0 16px 36px rgba(0, 0, 0, 0.16);
      border: 4px solid rgba(var(--b3-theme-primary-rgb, 66, 133, 244), 0.35);
      background: rgba(125, 125, 125, 0.08);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .intro-avatar-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .intro-avatar-svg {
      width: 120px;
      height: 120px;
      opacity: 0.35;
      fill: currentColor;
    }
    .intro-info-col {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .intro-info-col h1 {
      font-size: 3rem !important;
      font-weight: 800 !important;
      line-height: 1.2 !important;
      margin-bottom: 8px !important;
    }
    .intro-info-col h2, .intro-info-col h3 {
      font-size: 1.5rem !important;
      font-weight: 600 !important;
      color: var(--slide-accent) !important;
      margin-bottom: 16px !important;
    }
    .intro-info-col p {
      font-size: 1.25rem !important;
      line-height: 1.6 !important;
      opacity: 0.9 !important;
    }
    .intro-info-col ul {
      margin-top: 12px;
      padding-left: 20px;
    }
    .intro-info-col li {
      font-size: 1.15rem !important;
      line-height: 1.6 !important;
      margin-bottom: 6px;
      opacity: 0.9 !important;
    }
    .two-cols-left, .two-cols-right { min-width: 0; width: 100%; display: flex; flex-direction: column; box-sizing: border-box; overflow-wrap: break-word; word-break: break-word; }
    .pdf-two-cols-wrapper,
    .layout-two-cols-grid,
    .layout-cols-wrapper,
    .layout-cols-grid {
      display: grid;
      grid-template-columns: var(--slide-grid-cols, minmax(0, 1fr) minmax(0, 1fr));
      grid-template-rows: minmax(0, 1fr) !important;
      gap: var(--slides-cols-gap, 32px);
      width: 100%;
      height: 100%;
      min-height: 0 !important;
      max-height: 100% !important;
      flex: 1 1 0%;
      align-items: stretch;
      overflow: hidden !important;
    }
    .layout-cols-header-container,
    .layout-two-cols-header-container,
    .layout-three-cols-header-container,
    .layout-clover-container {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      min-height: 0 !important;
      max-height: 100% !important;
      overflow: hidden !important;
    }
    .layout-sequential-flow {
      display: flex;
      flex-direction: column;
      justify-content: center;
      width: 100%;
      height: 100%;
      min-height: 0 !important;
      max-height: 100% !important;
      gap: 1.25rem;
      box-sizing: border-box;
      overflow: hidden !important;
    }
    .layout-sequential-flow .layout-flow-row.layout-flow-fullwidth {
      width: 100%;
      flex-shrink: 0;
    }
    .layout-sequential-flow .layout-flow-row.layout-flow-fullwidth.cols-header-top {
      margin-bottom: 0 !important;
    }
    .layout-sequential-flow .layout-flow-row.layout-flow-grid {
      width: 100%;
      flex: 1 1 auto;
      min-height: 0 !important;
      max-height: 100% !important;
    }
    .layout-sequential-flow .slides-flow-lead-paragraph {
      margin-top: 0.35rem;
      opacity: 0.88;
      font-size: 1.05em;
      line-height: 1.6;
    }
    .layout-sequential-flow .layout-flow-fullwidth-body {
      padding: 0.25rem 0;
      opacity: 0.92;
      line-height: 1.6;
    }
    .layout-header-section {
      width: 100%;
      margin-bottom: var(--slides-header-gap, 16px) !important;
      flex-shrink: 0;
    }
    .layout-header-section h1,
    .layout-header-section h2,
    .layout-header-section h3 {
      margin-bottom: var(--slides-title-margin-bottom, 10px) !important;
    }
    .pdf-three-cols-wrapper,
    .layout-three-cols-grid {
      display: grid;
      grid-template-columns: var(--slide-grid-cols, minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr));
      grid-template-rows: minmax(0, 1fr) !important;
      gap: calc(var(--slides-cols-gap, 32px) * 0.75);
      width: 100%;
      height: 100%;
      min-height: 0 !important;
      max-height: 100% !important;
      flex: 1 1 0%;
      align-items: stretch;
      box-sizing: border-box;
      overflow: hidden !important;
    }
    .pdf-clover-wrapper,
    .layout-clover-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
      grid-template-rows: repeat(2, minmax(0, 1fr)) !important;
      gap: calc(var(--slides-cols-gap, 32px) * 0.625);
      width: 100%;
      height: 100%;
      min-height: 0 !important;
      max-height: 100% !important;
      flex: 1 1 0%;
      align-items: stretch;
      box-sizing: border-box;
      overflow: hidden !important;
    }
    .layout-clover-grid .pdf-col {
      background: transparent !important;
      border: none !important;
      box-shadow: none !important;
    }
    .pdf-col {
      display: flex;
      flex-direction: column;
      gap: var(--slides-block-gap, 14px);
      min-width: 0;
      width: 100%;
      max-width: 100%;
      height: 100%;
      max-height: 100%;
      min-height: 0;
      justify-content: flex-start;
      box-sizing: border-box;
      overflow: hidden;
      overflow-wrap: break-word;
      word-break: break-word;
      white-space: normal;
    }

    /* Statement 宣言版式：整页反色巨字宣言（借鉴 lanshu 瑞士宣言页，前景/背景随主题对调） */
    .layout-statement,
    .layout-statement-container {
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      width: 100%;
      height: 100%;
      box-sizing: border-box;
      padding: 48px 72px;
      overflow: hidden;
      flex: 1;
      background: var(--slide-text, #111110);
      color: var(--slide-bg, #ffffff);
      text-align: center;
      gap: 6px;
    }
    .layout-statement :is(h1, h2),
    .layout-statement-container :is(h1, h2) {
      font-size: clamp(2.4rem, 6vw, 4.6rem) !important;
      font-weight: 800 !important;
      line-height: 1.18 !important;
      letter-spacing: 0.01em;
      margin: 0 0 10px !important;
    }
    .layout-statement :is(h3, h4),
    .layout-statement-container :is(h3, h4) {
      font-size: clamp(1.4rem, 3vw, 2.2rem) !important;
      font-weight: 700 !important;
      line-height: 1.3 !important;
      margin: 0 0 8px !important;
    }
    .layout-statement p,
    .layout-statement-container p {
      font-size: clamp(1.1rem, 2.2vw, 1.5rem) !important;
      line-height: 1.65 !important;
      opacity: 0.85 !important;
      margin: 4px 0 !important;
      max-width: 900px;
    }
    .layout-statement ul,
    .layout-statement ol,
    .layout-statement-container ul,
    .layout-statement-container ol {
      text-align: left;
      opacity: 0.85;
      font-size: clamp(1.05rem, 2vw, 1.4rem) !important;
    }
    /* 底部强调色饰块：flex 末项自然居中 */
    .layout-statement::after,
    .layout-statement-container::after {
      content: "";
      display: block;
      width: 56px;
      height: 10px;
      background: var(--slide-accent, #3b82f6);
      margin-top: 24px;
      flex-shrink: 0;
    }

    /* Chapter 章节过渡页：超大章节序号 + 饰线 + 标题（借鉴 lanshu editorial chapter） */
    .layout-chapter,
    .layout-chapter-container {
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      width: 100%;
      height: 100%;
      box-sizing: border-box;
      padding: 48px 72px;
      overflow: hidden;
      flex: 1;
      text-align: center;
      gap: 4px;
    }
    .slides-chapter-no {
      font-size: clamp(5.5rem, 16vw, 12rem);
      line-height: 0.95;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: var(--slide-accent, #3b82f6);
      opacity: 0.9;
      margin: 0 0 4px;
    }
    .slides-chapter-rule {
      width: 64px;
      height: 3px;
      border-radius: 2px;
      background: var(--slide-accent, #3b82f6);
      opacity: 0.75;
      margin: 10px 0 26px;
    }
    .layout-chapter :is(h1, h2),
    .layout-chapter-container :is(h1, h2) {
      font-size: clamp(2rem, 5vw, 3.6rem) !important;
      font-weight: 800 !important;
      line-height: 1.25 !important;
      margin: 0 !important;
    }
    .layout-chapter p,
    .layout-chapter-container p {
      font-size: clamp(1.1rem, 2.4vw, 1.45rem) !important;
      opacity: 0.72 !important;
      margin: 16px 0 0 !important;
    }
    /* 沙箱 CSS-only 路径：经 data-chapter-no 伪元素渲染超大序号（带下划饰线） */
    .layout-chapter[data-chapter-no]::before {
      content: attr(data-chapter-no);
      font-size: clamp(5.5rem, 16vw, 12rem);
      line-height: 0.95;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: var(--slide-accent, #3b82f6);
      opacity: 0.9;
      margin: 0 0 14px;
      padding: 0 18px 10px;
      border-bottom: 3px solid var(--slide-accent, #3b82f6);
    }

    /* Versus 对比版式：左右双栏对决 + 中缝分隔线与 VS 徽标（借鉴 lanshu editorial versus）
       内边距由页面容器统一提供，此处不重复设置避免双重留白 */
    .layout-versus,
    .layout-versus-container {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      column-gap: 24px;
      width: 100%;
      height: 100%;
      box-sizing: border-box;
      overflow: hidden;
      flex: 1;
      align-items: stretch;
    }
    .layout-versus-pane,
    .layout-versus-container .layout-versus-pane {
      display: flex;
      flex-direction: column;
      justify-content: center;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }
    .layout-versus-gutter,
    .layout-versus-container .layout-versus-gutter {
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      min-width: 64px;
    }
    .layout-versus-gutter::before,
    .layout-versus-container .layout-versus-gutter::before {
      content: "";
      position: absolute;
      top: 8%;
      bottom: 8%;
      left: 50%;
      width: 1.5px;
      transform: translateX(-50%);
      background: linear-gradient(180deg, transparent, color-mix(in srgb, var(--slide-text, currentColor) 28%, transparent) 18%, color-mix(in srgb, var(--slide-text, currentColor) 28%, transparent) 82%, transparent);
    }
    .layout-versus-badge,
    .layout-versus-container .layout-versus-badge {
      position: relative;
      z-index: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      min-width: 58px;
      height: 58px;
      padding: 0 12px;
      border-radius: 50%;
      background: var(--slide-accent, #3b82f6);
      color: #ffffff;
      font-weight: 900;
      font-size: 1.15rem;
      letter-spacing: 0.05em;
      box-shadow: 0 6px 22px color-mix(in srgb, var(--slide-accent, #3b82f6) 45%, transparent);
      user-select: none;
    }

    /* Fact 数据条（P1-5）：卡片底部按 --v 百分比撑高的生长条；
       生长动画仅在双端运行时样式表中定义（PDF/静态端无动画规则，自然呈现终态静态化） */
    .fact-stat-bar {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: var(--v, 0%);
      max-height: 100%;
      border-radius: 10px 10px 0 0;
      background: linear-gradient(180deg, color-mix(in srgb, var(--slide-accent, #3b82f6) 26%, transparent), color-mix(in srgb, var(--slide-accent, #3b82f6) 72%, transparent));
      opacity: 0.3;
      transform-origin: bottom;
      pointer-events: none;
      z-index: 0;
    }
    /* 数据条为绝对定位层，数值/标签内容需提升层级避免被覆盖 */
    .fact-stat-card .fact-value-wrapper,
    .fact-stat-card .fact-value-box,
    .fact-stat-card .fact-label-wrapper {
      position: relative;
      z-index: 1;
    }
    .pdf-col *
  `;
}

/**
 * 元素级独立水平对齐覆盖样式（置于模板末尾确保高于版式默认与规范化标题居中优先级）
 */
export function getElementAlignmentStyles(): string {  const dirs: Array<{ dir: "left" | "center" | "right"; flexAlign: string; marginLeft: string; marginRight: string }> = [
    { dir: "left", flexAlign: "flex-start", marginLeft: "0", marginRight: "auto" },
    { dir: "center", flexAlign: "center", marginLeft: "auto", marginRight: "auto" },
    { dir: "right", flexAlign: "flex-end", marginLeft: "auto", marginRight: "0" },
  ]

  return dirs.map(({ dir, flexAlign, marginLeft, marginRight }) => {
    const listPositionRule = dir === "left"
      ? `
    :is(.slide-block, .pdf-block).slide-align--left :is(ul, ol, .slide-list, .pdf-list) {
      text-align: left !important;
    }`
      : `
    :is(.slide-block, .pdf-block).slide-align--${dir} :is(ul, ol, .slide-list, .pdf-list) {
      padding-left: 0 !important;
      text-align: ${dir} !important;
    }
    :is(.slide-block, .pdf-block).slide-align--${dir} :is(ul, ol, .slide-list, .pdf-list) > li,
    :is(.slide-block, .pdf-block).slide-align--${dir} li.slide-list-item {
      list-style-position: inside !important;
      margin-left: 0 !important;
      padding-left: 0 !important;
      text-align: ${dir} !important;
    }
    :is(.slide-block, .pdf-block).slide-list-continuation.slide-align--${dir} {
      --slides-cont-base: 0px !important;
      padding-left: 0 !important;
    }`

    return `
    :is(.slide-block, .pdf-block).slide-align--${dir},
    :is(.slide-block, .pdf-block).slide-align--${dir} :is(h1, h2, h3, h4, h5, h6, p, blockquote, .slide-list-item-title, .slide-list-item-desc, li, li *),
    .has-superblock-cols :is(.col, .pdf-col) > :is(.slide-block, .pdf-block).slide-align--${dir},
    .has-superblock-cols :is(.col, .pdf-col) > :is(.slide-block, .pdf-block).slide-align--${dir} :is(h1, h2, h3, h4, h5, h6, p, .slide-list-item-title, .slide-list-item-desc, li, li *),
    [data-normalize-headings="true"] .has-superblock-cols :is(.col, .pdf-col) > :is(.slide-block, .pdf-block).slide-align--${dir} :is(h1, h2, h3, h4, h5, h6, .slide-list-item-title) {
      text-align: ${dir} !important;
    }${listPositionRule}
    :is(.slide-block, .pdf-block).slide-align--${dir}:is(.slide-media-block, .slide-media-container, .slide-video-container, .slide-block--image, .slide-block--video, :has(img), :has(video)),
    :is(.slide-block, .pdf-block).slide-align--${dir} :is(.slide-media-block, .slide-media-container, .slide-video-container, .slide-list-media) {
      align-items: ${flexAlign} !important;
    }
    :is(.slide-block, .pdf-block).slide-align--${dir} :is(img, video, .slide-media-img, .slide-video-player, .list-item-gif) {
      margin-left: ${marginLeft} !important;
      margin-right: ${marginRight} !important;
    }`
  }).join("\n")
}

/**
 * 玻璃拟态卡片风格样式（P2-2）：`.slides-card-glass` 容器内限定卡片类块应用
 * 半透明底色 + backdrop-filter 高斯模糊增饱和 + 1px 高光描边 + 柔和投影
 *
 * 作用对象：fact 数据卡、clover 四象限块、顶层列表卡片项；
 * 明暗双套微调（暗色底经嵌套 color-mix 提亮 8%）；slide-styled-block 用户自定义样式
 * 经 :not() 排除，内联样式优先级双保险不冲突；PDF/打印端 backdrop-filter 自动失效
 * 保留半透明底（与截图导出降级一致），功耗敏感点：backdrop-filter 为 GPU 实时采样，
 * 低功耗设备建议页面级显式 card-style="none" 关闭。
 */
export function getCardGlassStyles(): string {
  const cardSelectors = [
    ".slides-card-glass .fact-stat-card",
    ".slides-card-glass .layout-clover-grid .slide-block:not(.slide-styled-block)",
    ".slides-card-glass :is(.slide-block, .pdf-block) > :is(ul, ol) > li",
    ".slides-card-glass :is(.slide-block, .pdf-block) > div > :is(ul, ol) > li",
  ].join(",\n    ")
  const darkCardSelectors = cardSelectors
    .split(",\n    ")
    .map((sel) => `[data-theme="dark"] ${sel}, .theme-dark ${sel}`)
    .join(",\n    ")
  return `
    /* ===== 玻璃拟态卡片风格（P2-2，借鉴 lanshu 03-aurora 亚克力窗口）===== */
    ${cardSelectors} {
      background: color-mix(in srgb, var(--slide-bg, #ffffff) 55%, transparent);
      backdrop-filter: blur(18px) saturate(165%);
      -webkit-backdrop-filter: blur(18px) saturate(165%);
      border: 1px solid color-mix(in srgb, var(--slide-text, #ffffff) 16%, transparent);
      box-shadow: inset 0 1px 0 color-mix(in srgb, var(--slide-text, #ffffff) 20%, transparent), 0 8px 28px rgba(0, 0, 0, 0.14);
      border-radius: 12px;
    }
    /* 暗色底微调：底色提亮 8%（嵌套 color-mix 92% bg + 8% white 后再 55% 透明化），描边略提亮增强可读 */
    ${darkCardSelectors} {
      background: color-mix(in srgb, color-mix(in srgb, var(--slide-bg, #121214) 92%, #ffffff) 55%, transparent);
      border-color: color-mix(in srgb, var(--slide-text, #f1f5f9) 22%, transparent);
    }
    /* clover 象限块与列表卡片项需内边距承载玻璃卡视觉（fact 卡自带内边距不动） */
    .slides-card-glass .layout-clover-grid .slide-block:not(.slide-styled-block) {
      padding: 16px 18px;
    }
    .slides-card-glass :is(.slide-block, .pdf-block) > :is(ul, ol) > li,
    .slides-card-glass :is(.slide-block, .pdf-block) > div > :is(ul, ol) > li {
      padding: 10px 14px !important;
      margin-bottom: 8px;
    }
    /* 打印/截图端静态化：backdrop-filter 在打印与 html2canvas 截图路径不渲染，
       半透明底自然保留（与 PDF 导出视觉一致），显式置 none 避免 Chromium 打印伪影 */
    @media print {
      ${cardSelectors} {
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }
    }
  `
}

/**
 * 嵌套超级块容器样式（列表项内、分栏内及正文横向/纵向超级块）
 * 确保分栏按列宽比例严格约束，内部图片/视频按 contain 完整缩放、顶部对齐且绝不溢出页面
 */
export function getNestedSuperBlockStyles(): string {
  return `
    /* ===== 嵌套超级块容器 ===== */
    .slide-superblock.slide-superblock--col,
    .pdf-col .slide-superblock.slide-superblock--col,
    .two-cols-left .slide-superblock.slide-superblock--col,
    .two-cols-right .slide-superblock.slide-superblock--col,
    .three-cols-col .slide-superblock.slide-superblock--col {
      display: grid !important;
      grid-template-columns: var(--slide-sb-cols, repeat(2, minmax(0, 1fr))) !important;
      grid-template-rows: minmax(0, 1fr) !important;
      gap: calc(var(--slides-cols-gap, 32px) * 0.5) !important;
      width: 100% !important;
      max-width: 100% !important;
      min-width: 0 !important;
      align-items: stretch !important;
      justify-content: stretch !important;
      overflow: hidden !important;
      box-sizing: border-box !important;
    }
    .slide-superblock.slide-superblock--col:not(:has(img)):not(:has(video)),
    .pdf-col .slide-superblock.slide-superblock--col:not(:has(img)):not(:has(video)) {
      flex: 0 0 auto !important;
      height: auto !important;
      max-height: none !important;
      grid-template-rows: auto !important;
    }
    .slide-superblock.slide-superblock--col:has(img),
    .slide-superblock.slide-superblock--col:has(video),
    .pdf-col .slide-superblock.slide-superblock--col:has(img),
    .pdf-col .slide-superblock.slide-superblock--col:has(video) {
      flex: 1 1 0% !important;
      min-height: 0 !important;
      height: 100% !important;
      max-height: 100% !important;
    }
    .slide-superblock.slide-superblock--row {
      display: flex !important;
      flex-direction: column !important;
      gap: calc(var(--slides-block-gap, 14px) * 0.75) !important;
      width: 100% !important;
      max-width: 100% !important;
      min-width: 0 !important;
      min-height: 0 !important;
      overflow: hidden !important;
      box-sizing: border-box !important;
    }
    .slide-superblock-col {
      display: flex !important;
      flex-direction: column !important;
      gap: calc(var(--slides-block-gap, 14px) * 0.75) !important;
      min-width: 0 !important;
      min-height: 0 !important;
      width: 100% !important;
      max-width: 100% !important;
      height: 100% !important;
      max-height: 100% !important;
      justify-content: flex-start !important;
      align-items: stretch !important;
      overflow: hidden !important;
      box-sizing: border-box !important;
    }
    .slide-superblock--col:not(:has(img)):not(:has(video)) > .slide-superblock-col {
      height: auto !important;
      max-height: none !important;
    }
    .slide-superblock-col > :is(.slide-block, .pdf-block),
    .slide-superblock--row > :is(.slide-block, .pdf-block) {
      flex: 0 0 auto !important;
      min-height: auto !important;
      height: auto !important;
      max-height: none !important;
      width: 100% !important;
      max-width: 100% !important;
      min-width: 0 !important;
      display: block !important;
      overflow: visible !important;
      margin: 0 !important;
      box-sizing: border-box !important;
    }
    .slide-superblock-col > :is(.slide-block, .pdf-block).slide-superblock--col,
    .slide-superblock--row > :is(.slide-block, .pdf-block).slide-superblock--col {
      display: grid !important;
    }
    .slide-superblock-col > :is(.slide-block, .pdf-block):has(img),
    .slide-superblock-col > :is(.slide-block, .pdf-block):has(video),
    .slide-superblock-col > :is(.slide-block, .pdf-block):has(.slide-media-container),
    .slide-superblock-col > :is(.slide-block, .pdf-block):has(.slide-video-container),
    .slide-superblock-col > :is(.slide-block, .pdf-block):has(.slide-list-media),
    .slide-superblock--row > :is(.slide-block, .pdf-block):has(img),
    .slide-superblock--row > :is(.slide-block, .pdf-block):has(video),
    .slide-superblock--row > :is(.slide-block, .pdf-block):has(.slide-media-container),
    .slide-superblock--row > :is(.slide-block, .pdf-block):has(.slide-video-container),
    .slide-superblock--row > :is(.slide-block, .pdf-block):has(.slide-list-media) {
      flex: 1 1 0% !important;
      min-height: 0 !important;
      min-width: 0 !important;
      width: 100% !important;
      max-width: 100% !important;
      height: 100% !important;
      max-height: 100% !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: center !important;
      justify-content: flex-start !important;
      overflow: hidden !important;
      margin: 0 !important;
    }
    .slide-superblock-col > :is(.slide-block, .pdf-block).slide-superblock--col:has(img),
    .slide-superblock-col > :is(.slide-block, .pdf-block).slide-superblock--col:has(video),
    .slide-superblock--row > :is(.slide-block, .pdf-block).slide-superblock--col:has(img),
    .slide-superblock--row > :is(.slide-block, .pdf-block).slide-superblock--col:has(video) {
      display: grid !important;
      align-items: stretch !important;
    }
    .slide-superblock-col :is(.slide-media-container, .slide-list-media, .slide-video-container),
    .slide-superblock--row :is(.slide-media-container, .slide-list-media, .slide-video-container) {
      flex: 1 1 0% !important;
      min-height: 0 !important;
      min-width: 0 !important;
      width: 100% !important;
      height: 100% !important;
      max-width: 100% !important;
      max-height: 100% !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: center !important;
      justify-content: flex-start !important;
      overflow: hidden !important;
      margin: 0 !important;
      padding: 0 !important;
    }
    .slide-superblock-col :is(img, video, .pdf-image, .slide-media-img, .slide-video-player),
    .slide-superblock--row :is(img, video, .pdf-image, .slide-media-img, .slide-video-player) {
      max-width: 100% !important;
      max-height: 100% !important;
      width: auto !important;
      height: auto !important;
      min-width: 0 !important;
      min-height: 0 !important;
      object-fit: contain !important;
      object-position: top center !important;
      display: block !important;
      margin: 0 auto !important;
    }
  `
}
