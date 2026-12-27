/**
 * 离线单文件播放器专有特性样式（大图/视频灯箱、弱提示滚动条、Slidev 微动效与按钮、GPU 动态蒙版）
 */
import { ENTRANCE_EFFECT_KEYS } from "../../feature-flags/feature-flags"

export function getStandaloneExtraStyles(): string {
  return `
    /* Lightbox 大图与视频灯箱模态窗口 */
    .slides-lightbox {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(0, 0, 0, 0.88);
      backdrop-filter: blur(8px);
      z-index: 999999;
      display: none;
      align-items: center;
      justify-content: center;
      cursor: zoom-out;
      opacity: 0;
      transition: opacity 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .slides-lightbox.active {
      display: flex;
      opacity: 1;
    }
    .slides-lightbox-content {
      position: relative;
      max-width: 92vw;
      max-height: 92vh;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: default;
    }
    .slides-lightbox-img {
      max-width: 92vw;
      max-height: 92vh;
      object-fit: contain;
      border-radius: 8px;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.75);
      user-select: none;
      -webkit-user-drag: none;
      touch-action: none;
    }
    .slides-lightbox-video {
      max-width: 92vw;
      max-height: 92vh;
      border-radius: 8px;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.75);
    }
    .slides-lightbox-close {
      position: absolute;
      top: 24px;
      right: 28px;
      width: 40px;
      height: 40px;
      background: rgba(255, 255, 255, 0.2);
      border: 1px solid rgba(255, 255, 255, 0.35);
      border-radius: 50%;
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 22px;
      cursor: pointer;
      transition: background 0.2s, transform 0.2s;
      z-index: 1000000;
    }
    .slides-lightbox-close:hover {
      background: rgba(255, 255, 255, 0.35);
      transform: scale(1.05);
    }

    img.slide-inline-img {
      max-width: 100% !important;
      max-height: min(320px, 40vh) !important;
      object-fit: contain !important;
      vertical-align: middle;
      border-radius: 4px;
    }
    kbd {
      display: inline-block;
      padding: 2px 7px;
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace;
      font-size: 0.85em;
      font-weight: 600;
      line-height: 1.25;
      color: inherit;
      background: rgba(125, 125, 125, 0.12);
      border: 1px solid rgba(125, 125, 125, 0.35);
      border-bottom-width: 2px;
      border-radius: 5px;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);
      margin: 0 2px;
      vertical-align: middle;
      white-space: nowrap;
    }
    [data-theme="dark"] kbd, .theme-dark kbd {
      background: rgba(255, 255, 255, 0.1);
      border-color: rgba(255, 255, 255, 0.25);
      border-bottom-color: rgba(255, 255, 255, 0.4);
      color: #f1f5f9;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);
    }
    .slide-block pre,
    pre {
      position: relative;
      background: var(--slide-code-bg, rgba(0, 0, 0, 0.1));
      padding: 12px 10px;
      border-radius: 6px;
      font-family: var(--slide-code-font, "JetBrains Mono", Consolas, "Liberation Mono", Menlo, Courier, monospace);
      font-size: 0.85rem;
      line-height: 1.55;
      white-space: pre-wrap !important;
      word-break: break-all !important;
      overflow-wrap: anywhere !important;
      overflow-x: hidden !important;
      overflow-y: auto !important;
      max-width: 100% !important;
      box-sizing: border-box !important;
    }
    .slide-block pre.has-filename,
    pre.has-filename {
      padding-top: 34px;
    }
    .slide-block pre .lang-badge,
    pre .lang-badge {
      position: absolute;
      top: 6px;
      right: 10px;
      font-size: 0.68rem;
      text-transform: uppercase;
      font-weight: 700;
      opacity: 0.5;
      letter-spacing: 0.05em;
      pointer-events: none;
    }
    .slide-block pre .code-filename,
    pre .code-filename {
      position: absolute;
      top: 6px;
      left: 10px;
      font-size: 0.72rem;
      color: #94a3b8;
      background: rgba(255, 255, 255, 0.06);
      padding: 1px 6px;
      border-radius: 4px;
      border: 1px solid rgba(255, 255, 255, 0.08);
    }
    .slide-block pre code,
    pre code {
      white-space: pre-wrap !important;
      word-break: break-all !important;
      overflow-wrap: anywhere !important;
      display: block !important;
      width: 100% !important;
      box-sizing: border-box !important;
    }
    .slide-block pre.shiki-container > code,
    pre.shiki-container > code,
    .slide-block pre code:has(.code-line),
    pre code:has(.code-line) {
      white-space: normal !important;
    }
    .code-line {
      display: flex !important;
      align-items: flex-start !important;
      width: 100% !important;
      min-height: 1.55em;
      box-sizing: border-box !important;
      line-height: 1.55;
    }
    .code-line .line-no {
      display: inline-block !important;
      flex-shrink: 0 !important;
      min-width: 1.2em !important;
      text-align: right !important;
      margin-right: 8px !important;
      user-select: none !important;
      opacity: 0.45 !important;
    }
    [data-lineno-digits="2"] .code-line .line-no { min-width: 1.7em !important; }
    [data-lineno-digits="3"] .code-line .line-no { min-width: 2.2em !important; }
    [data-lineno-digits="4"] .code-line .line-no { min-width: 2.7em !important; }
    .code-line .line-content {
      flex: 1 1 0% !important;
      min-width: 0 !important;
      white-space: pre-wrap !important;
      word-break: break-all !important;
      overflow-wrap: anywhere !important;
    }
    .code-line.shiki-focus { opacity: 1; font-weight: 500; }
    .code-line.shiki-dimmed { opacity: 0.25; }
    .token-comment { color: #6b7280; font-style: italic; }
    .token-keyword { color: #10b981; font-weight: 500; }
    .token-string { color: #f59e0b; }
    .token-number { color: #f97316; }
    .token-type { color: #3b82f6; }
    /* 弱提示滚动条样式 */
    * {
      scrollbar-width: thin;
      scrollbar-color: rgba(255, 255, 255, 0.20) transparent;
    }
    *::-webkit-scrollbar {
      width: 4px;
      height: 4px;
    }
    *::-webkit-scrollbar-track {
      background: transparent;
    }
    *::-webkit-scrollbar-thumb {
      background: rgba(255, 255, 255, 0.20);
      border-radius: 2px;
      transition: background 0.2s ease;
    }
    *:hover::-webkit-scrollbar-thumb,
    *::-webkit-scrollbar-thumb:hover {
      background: rgba(255, 255, 255, 0.45);
    }
    /* v-click Progressive Animation（P1-1 standalone 逐步呈现对齐沙箱） */
    .v-click-hidden {
      opacity: 0 !important;
      pointer-events: none !important;
      transform: translateY(8px);
    }
    .v-click-visible {
      opacity: 1 !important;
      transform: none;
      transition: opacity 0.35s ease, transform 0.35s ease;
    }
    @media (prefers-reduced-motion: reduce) {
      .v-click-hidden {
        transform: none !important;
      }
      .v-click-visible {
        transition: none !important;
        transform: none !important;
      }
    }
    /* Slidev Micro-motion Keyframes & Presets */
    /* 入场动画延迟统一公式：显式 --motion-delay 优先，叠加页面级交错步长（--stagger-i * --stagger-step，未启用时均为 0） */
    @keyframes slidesMotionFadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes slidesMotionSlideUp { from { opacity: 0; transform: translateY(40px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes slidesMotionSlideDown { from { opacity: 0; transform: translateY(-40px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes slidesMotionSlideLeft { from { opacity: 0; transform: translateX(40px); } to { opacity: 1; transform: translateX(0); } }
    @keyframes slidesMotionSlideRight { from { opacity: 0; transform: translateX(-40px); } to { opacity: 1; transform: translateX(0); } }
    @keyframes slidesMotionZoomIn { from { opacity: 0; transform: scale(0.8); } to { opacity: 1; transform: scale(1); } }
    @keyframes slidesMotionBounce {
      0% { opacity: 0; transform: translateY(40px); }
      60% { opacity: 1; transform: translateY(-8px); }
      80% { transform: translateY(4px); }
      100% { transform: translateY(0); }
    }
    @keyframes slidesMotionBlurIn { from { opacity: 0; filter: blur(18px); } to { opacity: 1; filter: blur(0); } }
    @keyframes slidesMotionWipeUp { from { clip-path: inset(100% 0 0 0); } to { clip-path: inset(0 0 0 0); } }
    @keyframes slidesMotionWipeDown { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0 0 0 0); } }
    @keyframes slidesMotionWipeLeft { from { clip-path: inset(0 0 0 100%); } to { clip-path: inset(0 0 0 0); } }
    @keyframes slidesMotionWipeRight { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }
    .slides-motion-fade-in { animation: slidesMotionFadeIn var(--motion-duration, 0.4s) cubic-bezier(0.16, 1, 0.3, 1) calc(var(--motion-delay, 0s) + var(--stagger-i, 0) * var(--stagger-step, 0ms)) both; }
    .slides-motion-slide-up { animation: slidesMotionSlideUp var(--motion-duration, 0.45s) cubic-bezier(0.16, 1, 0.3, 1) calc(var(--motion-delay, 0s) + var(--stagger-i, 0) * var(--stagger-step, 0ms)) both; }
    .slides-motion-slide-down { animation: slidesMotionSlideDown var(--motion-duration, 0.45s) cubic-bezier(0.16, 1, 0.3, 1) calc(var(--motion-delay, 0s) + var(--stagger-i, 0) * var(--stagger-step, 0ms)) both; }
    .slides-motion-slide-left { animation: slidesMotionSlideLeft var(--motion-duration, 0.45s) cubic-bezier(0.16, 1, 0.3, 1) calc(var(--motion-delay, 0s) + var(--stagger-i, 0) * var(--stagger-step, 0ms)) both; }
    .slides-motion-slide-right { animation: slidesMotionSlideRight var(--motion-duration, 0.45s) cubic-bezier(0.16, 1, 0.3, 1) calc(var(--motion-delay, 0s) + var(--stagger-i, 0) * var(--stagger-step, 0ms)) both; }
    .slides-motion-zoom-in, .slides-motion-pop { animation: slidesMotionZoomIn var(--motion-duration, 0.4s) cubic-bezier(0.34, 1.56, 0.64, 1) calc(var(--motion-delay, 0s) + var(--stagger-i, 0) * var(--stagger-step, 0ms)) both; }
    .slides-motion-bounce { animation: slidesMotionBounce var(--motion-duration, 0.6s) cubic-bezier(0.34, 1.56, 0.64, 1) calc(var(--motion-delay, 0s) + var(--stagger-i, 0) * var(--stagger-step, 0ms)) both; }
    .slides-motion-blur-in { animation: slidesMotionBlurIn var(--motion-duration, 0.55s) cubic-bezier(0.16, 1, 0.3, 1) calc(var(--motion-delay, 0s) + var(--stagger-i, 0) * var(--stagger-step, 0ms)) both; }
    .slides-motion-wipe-up { animation: slidesMotionWipeUp var(--motion-duration, 0.5s) cubic-bezier(0.16, 1, 0.3, 1) calc(var(--motion-delay, 0s) + var(--stagger-i, 0) * var(--stagger-step, 0ms)) both; }
    .slides-motion-wipe-down { animation: slidesMotionWipeDown var(--motion-duration, 0.5s) cubic-bezier(0.16, 1, 0.3, 1) calc(var(--motion-delay, 0s) + var(--stagger-i, 0) * var(--stagger-step, 0ms)) both; }
    .slides-motion-wipe-left { animation: slidesMotionWipeLeft var(--motion-duration, 0.5s) cubic-bezier(0.16, 1, 0.3, 1) calc(var(--motion-delay, 0s) + var(--stagger-i, 0) * var(--stagger-step, 0ms)) both; }
    .slides-motion-wipe-right { animation: slidesMotionWipeRight var(--motion-duration, 0.5s) cubic-bezier(0.16, 1, 0.3, 1) calc(var(--motion-delay, 0s) + var(--stagger-i, 0) * var(--stagger-step, 0ms)) both; }

    /* ===== SVG 描线入场（P1-6 draw）：stroke-dashoffset 由运行时写入的 --len（getTotalLength）驱动线条按路径生长 ===== */
    @keyframes slidesMotionDraw {
      from { stroke-dashoffset: var(--len, 1200); }
      to { stroke-dashoffset: 0; }
    }
    .slides-motion-draw svg :is(path, circle, line, polyline, rect, ellipse, polygon) {
      stroke-dasharray: var(--len, 1200) var(--len, 1200);
      stroke-dashoffset: var(--len, 1200);
      animation: slidesMotionDraw var(--motion-duration, 1.2s) cubic-bezier(0.16, 1, 0.3, 1) calc(var(--motion-delay, 0s) + var(--stagger-i, 0) * var(--stagger-step, 0ms)) both;
    }
    /* v-click 隐藏态抑制：显出时描线动画从头播放 */
    .v-click-hidden.slides-motion-draw svg :is(path, circle, line, polyline, rect, ellipse, polygon),
    .v-click-hidden .slides-motion-draw svg :is(path, circle, line, polyline, rect, ellipse, polygon) {
      animation: none !important;
    }

    /* ===== CSS Motion Path 元素沿路径运动（P2-3）：运行时把合法 path 写入内联 offset-path，
       offset-distance 经 slidesMotionPathMove 0%→100% 动画（时长复用 --motion-duration）。
       CSS animation 属性单一声明冲突：为每个入场预设生成「入场动画 + 路径动画」逗号组合规则
       （时长/缓动对齐各预设原生默认），preset 任意、路径叠加其上；无入场预设时仅路径位移。
       非法 path 运行时不挂类回退常规位置 ===== */
    @keyframes slidesMotionPathMove {
      from { offset-distance: 0%; }
      to { offset-distance: 100%; }
    }
${ENTRANCE_EFFECT_KEYS.map((name) => {
  const defaults: Record<string, { dur: string; ease: string }> = {
    "slide-up": { dur: "0.45s", ease: "cubic-bezier(0.16, 1, 0.3, 1)" },
    "fade-in": { dur: "0.4s", ease: "cubic-bezier(0.16, 1, 0.3, 1)" },
    "slide-down": { dur: "0.45s", ease: "cubic-bezier(0.16, 1, 0.3, 1)" },
    "slide-left": { dur: "0.45s", ease: "cubic-bezier(0.16, 1, 0.3, 1)" },
    "slide-right": { dur: "0.45s", ease: "cubic-bezier(0.16, 1, 0.3, 1)" },
    "zoom-in": { dur: "0.4s", ease: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
    "bounce": { dur: "0.6s", ease: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
    "blur-in": { dur: "0.55s", ease: "cubic-bezier(0.16, 1, 0.3, 1)" },
    "wipe-up": { dur: "0.5s", ease: "cubic-bezier(0.16, 1, 0.3, 1)" },
    "wipe-down": { dur: "0.5s", ease: "cubic-bezier(0.16, 1, 0.3, 1)" },
    "wipe-left": { dur: "0.5s", ease: "cubic-bezier(0.16, 1, 0.3, 1)" },
    "wipe-right": { dur: "0.5s", ease: "cubic-bezier(0.16, 1, 0.3, 1)" },
    "draw": { dur: "1.2s", ease: "cubic-bezier(0.16, 1, 0.3, 1)" },
  }
  const preset = defaults[name] || { dur: "0.45s", ease: "cubic-bezier(0.16, 1, 0.3, 1)" }
  const animName = "slidesMotion" + name.replace(/(^|-)([a-z])/g, (_m, _p, c) => c.toUpperCase()).replace(/-([a-z])/g, (_m, c) => c.toUpperCase())
  const delay = "calc(var(--motion-delay, 0s) + var(--stagger-i, 0) * var(--stagger-step, 0ms))"
  return `    .slides-motion-path.slides-motion-${name} {
      animation:
        ${animName} var(--motion-duration, ${preset.dur}) ${preset.ease} ${delay} both,
        slidesMotionPathMove var(--motion-duration, 0.45s) cubic-bezier(0.16, 1, 0.3, 1) ${delay} both;
    }`
}).join("\n")}
    /* 无入场预设兜底：仅路径位移动画 */
    .slides-motion-path {
      animation: slidesMotionPathMove var(--motion-duration, 0.45s) cubic-bezier(0.16, 1, 0.3, 1) calc(var(--motion-delay, 0s) + var(--stagger-i, 0) * var(--stagger-step, 0ms)) both;
    }
    /* v-click 隐藏态抑制：显出时路径运动从头播放 */
    .v-click-hidden.slides-motion-path {
      animation: none !important;
    }
    /* reduced-motion：路径运动静态化回退常规位置（运行时 JS 同步跳过挂类） */
    @media (prefers-reduced-motion: reduce) {
      .slides-motion-path {
        animation: none !important;
        offset-path: none !important;
      }
    }

    /* Slidev Emphasis & Advanced Micro-Animations */
    @keyframes slidesPulseGlow {
      0%, 100% {
        box-shadow: 0 0 0 0 rgba(var(--slide-accent-rgb, 59, 130, 246), 0.4);
        transform: scale(1);
      }
      50% {
        box-shadow: 0 0 24px 6px rgba(var(--slide-accent-rgb, 59, 130, 246), 0.7);
        transform: scale(1.015);
      }
    }
    .slides-anim-pulse {
      animation: slidesPulseGlow var(--anim-duration, 2.4s) ease-in-out infinite;
    }

    @keyframes slidesFloat {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-8px); }
    }
    .slides-anim-float {
      animation: slidesFloat var(--anim-duration, 3.6s) ease-in-out infinite;
    }

    @keyframes slidesShimmerSweep {
      0% { transform: translateX(-150%) skewX(-20deg); }
      100% { transform: translateX(150%) skewX(-20deg); }
    }
    .slides-anim-shimmer {
      position: relative;
      overflow: hidden;
    }
    .slides-anim-shimmer::after {
      content: "";
      position: absolute;
      top: 0; left: 0; width: 100%; height: 100%;
      background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.35), transparent);
      animation: slidesShimmerSweep var(--anim-duration, 2.8s) ease-in-out infinite;
      pointer-events: none;
    }

    /* Typewriter Cursor */
    .slides-typewriter-cursor::after {
      content: "|";
      display: inline-block;
      margin-left: 2px;
      animation: slidesBlinkCursor 0.8s step-start infinite;
      color: var(--slide-accent, #3b82f6);
    }
    @keyframes slidesBlinkCursor {
      50% { opacity: 0; }
    }

    /* Shiki Smooth Code Spotlight Transition */
    .slide-block .code-line {
      transition: opacity 0.35s ease, filter 0.35s ease, background 0.35s ease;
    }

    /* ===== 跑马灯（P2-4 marquee，借鉴 lanshu 04-brutalism marq）：内容双份拼接 + translateX(0→-50%)
       线性无限循环；::after 复制文本（含等宽尾距保证 -50% 无缝衔接），仅单行文本块由运行时挂类生效 ===== */
    .slides-anim-marquee {
      overflow: hidden;
    }
    .slides-marquee-track {
      display: inline-block;
      white-space: nowrap;
      padding-right: 3em;
      will-change: transform;
      animation: slidesMarqueeScroll var(--anim-duration, 8s) linear infinite;
    }
    .slides-marquee-track::after {
      content: attr(data-marquee-text);
      padding-right: 3em;
    }
    @keyframes slidesMarqueeScroll {
      from { transform: translateX(0); }
      to { transform: translateX(-50%); }
    }

    /* ===== 翻牌滚轮（P2-4 odo，借鉴 lanshu 15-kinetic odo strip）：目标文本逐字符竖向滚轮，
       数字位经 strip translateY 步进至目标字符，非数字字符（汉字/符号）直接淡入（开放问题决议）；
       DOM 结构化改造与步进编排由双端运行时 odo 分支驱动 ===== */
    .slides-odo-display {
      display: inline-flex;
      overflow: hidden;
      vertical-align: bottom;
    }
    .slides-odo-char {
      display: inline-block;
      height: 1.25em;
      line-height: 1.25;
      overflow: hidden;
      white-space: pre;
    }
    .slides-odo-char.slides-odo-fadein {
      animation: slidesMotionFadeIn 0.4s ease both;
    }
    .slides-odo-strip {
      display: inline-flex;
      flex-direction: column;
      transition: transform var(--odo-step-ms, 160ms) cubic-bezier(0.3, 0.1, 0.3, 1);
      will-change: transform;
    }
    .slides-odo-item {
      display: block;
      height: 1.25em;
      line-height: 1.25;
    }

    .v-click-hidden.slides-anim-pulse,
    .v-click-hidden.slides-anim-float,
    .v-click-hidden.slides-anim-shimmer,
    .v-click-hidden.slides-anim-marquee {
      animation: none !important;
      opacity: 0 !important;
    }
    .v-click-hidden.slides-anim-marquee .slides-marquee-track {
      animation: none !important;
    }

    /* 全部入场预设在 v-click 隐藏态下禁用动画（显出时从头播放） */
    .v-click-hidden.slides-motion-fade-in,
    .v-click-hidden.slides-motion-slide-up,
    .v-click-hidden.slides-motion-slide-down,
    .v-click-hidden.slides-motion-slide-left,
    .v-click-hidden.slides-motion-slide-right,
    .v-click-hidden.slides-motion-zoom-in,
    .v-click-hidden.slides-motion-pop,
    .v-click-hidden.slides-motion-bounce,
    .v-click-hidden.slides-motion-blur-in,
    .v-click-hidden.slides-motion-wipe-up,
    .v-click-hidden.slides-motion-wipe-down,
    .v-click-hidden.slides-motion-wipe-left,
    .v-click-hidden.slides-motion-wipe-right {
      animation: none !important;
    }

    /* P2-4 与既有强调/文本动画 reduced-motion 静态化降级：跑马灯静止、脉冲/浮动/扫光/打字光标/翻牌淡入关闭 */
    @media (prefers-reduced-motion: reduce) {
      .slides-anim-pulse,
      .slides-anim-float,
      .slides-anim-shimmer,
      .slides-anim-shimmer::after,
      .slides-typewriter-cursor::after,
      .slides-odo-char.slides-odo-fadein {
        animation: none !important;
      }
      .slides-anim-pulse,
      .slides-anim-float {
        transform: none !important;
      }
      .slides-marquee-track {
        animation: none !important;
        transform: none !important;
      }
      .slides-odo-strip {
        transition: none !important;
      }
    }

    /* 全部入场预设无障碍降级：reduced-motion 下直接呈现终态（含基础 7 项与扩展 5 项） */
    @media (prefers-reduced-motion: reduce) {
      .slides-motion-fade-in,
      .slides-motion-slide-up,
      .slides-motion-slide-down,
      .slides-motion-slide-left,
      .slides-motion-slide-right,
      .slides-motion-zoom-in,
      .slides-motion-pop,
      .slides-motion-bounce,
      .slides-motion-blur-in,
      .slides-motion-wipe-up,
      .slides-motion-wipe-down,
      .slides-motion-wipe-left,
      .slides-motion-wipe-right {
        animation: none !important;
        opacity: 1 !important;
        transform: none !important;
        filter: none !important;
        clip-path: none !important;
      }
      /* Fact 数据条生长动画降级：直接呈现终态满条 */
      .fact-stat-bar {
        animation: none !important;
        transform: none !important;
      }
      /* SVG 描线降级：完整呈现线条终态 */
      .slides-motion-draw svg :is(path, circle, line, polyline, rect, ellipse, polygon) {
        animation: none !important;
        stroke-dasharray: none !important;
        stroke-dashoffset: 0 !important;
      }
    }
    .controls {
      position: absolute; bottom: 16px; display: flex; gap: 12px; align-items: center;
      background: rgba(24, 24, 27, 0.8); backdrop-filter: blur(8px);
      padding: 6px 18px; border-radius: 20px; color: #fff; font-size: 13px; z-index: 10;
      opacity: 0; pointer-events: auto;
      transition: opacity 0.3s cubic-bezier(0.16, 1, 0.3, 1), transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .controls::before {
      content: ""; position: absolute; top: -20px; bottom: -16px; left: -24px; right: -24px; z-index: -1;
    }
    .controls:hover, .controls:focus-within {
      opacity: 1; transform: translateY(-2px);
    }
    .controls button { position: relative; z-index: 1; background: transparent; border: none; color: inherit; cursor: pointer; padding: 2px 6px; }

    /* Slidev Native Icons & Interactive Buttons */
    .slidev-icon-btn {
      display: inline-flex !important; flex-direction: row !important; align-items: center !important; justify-content: center !important;
      padding: 0.35rem 0.5rem; border-radius: 0.375rem; background: transparent;
      border: 1px solid transparent; color: inherit; font-size: inherit; line-height: 1;
      cursor: pointer; opacity: 0.8; transition: all 0.2s ease; text-decoration: none;
      vertical-align: middle; user-select: none; margin: 0 4px;
    }
    .slidev-icon-btn:hover { opacity: 1; background: rgba(255, 255, 255, 0.12); border-color: rgba(255, 255, 255, 0.15); }

    /* 组件从上到下按顺序流式渲染，避免相互重叠 */
    .slide-block > div + div { margin-top: 14px; }

    /* 同一个 div 内的按钮/链接从左到右水平渲染 */
    .slide-block div:has(> .slidev-icon-btn),
    .slide-block div:has(> button),
    .slide-block [class*="abs-"],
    .slides-btn-row {
      display: inline-flex !important;
      flex-direction: row !important;
      align-items: center !important;
      justify-content: center !important;
      flex-wrap: wrap !important;
      gap: 8px !important;
    }

    /* Position Shortcuts 适配：在组件流中保持从上到下排列，不脱离流产生重叠 */
    .slide-block .abs-br,
    .slide-block .abs-bl,
    .slide-block .abs-tr,
    .slide-block .abs-tl,
    .slide-block [class*="abs-"] {
      position: relative !important;
      bottom: auto !important;
      right: auto !important;
      top: auto !important;
      left: auto !important;
      margin: 0.75rem auto !important;
    }

    .slide-block--absolute { position: relative !important; margin-bottom: 14px !important; padding: 0 !important; background: transparent !important; }
    .slide-block--absolute:hover { background: transparent !important; }
    .mt-12 { margin-top: 3rem !important; }
    .py-1 { padding-top: 0.25rem !important; padding-bottom: 0.25rem !important; }
    .m-6 { margin: 1.5rem !important; }
    .text-xl { font-size: 1.25rem !important; }
    [hover\\:bg~="white"][hover\\:bg~="op-10"]:hover,
    [hover\\:bg="white op-10"]:hover { background: rgba(255, 255, 255, 0.1) !important; border-radius: 4px; }
    .cursor-pointer, [data-clickable] { cursor: pointer; }
    /* Slidev 规范链接排版 (继承正文颜色，虚线底边，Hover 时平滑点亮为主题色并转为实线) */
    .slide-content a:not(.slides-ref-tag):not(.slidev-icon-btn):not(.slides-toc-link),
    .slide-block a:not(.slides-ref-tag):not(.slidev-icon-btn):not(.slides-toc-link),
    a.slides-link {
      color: inherit;
      text-decoration: none;
      border-bottom: 1px dashed currentColor;
      transition: color 0.2s cubic-bezier(0.4, 0, 0.2, 1),
                  border-color 0.2s cubic-bezier(0.4, 0, 0.2, 1),
                  border-bottom-style 0.2s cubic-bezier(0.4, 0, 0.2, 1);
      cursor: pointer;
    }
    .slide-content a:not(.slides-ref-tag):not(.slidev-icon-btn):not(.slides-toc-link):hover,
    .slide-block a:not(.slides-ref-tag):not(.slidev-icon-btn):not(.slides-toc-link):hover,
    a.slides-link:hover {
      color: var(--slide-accent);
      border-bottom-style: solid;
      border-bottom-color: var(--slide-accent);
    }
    .slides-ref-tag, a.slides-ref-tag {
      display: inline-flex;
      align-items: center;
      background: color-mix(in srgb, var(--slide-accent) 12%, transparent);
      color: var(--slide-accent);
      border-radius: 4px;
      padding: 2px 8px;
      font-size: 0.88em;
      text-decoration: none;
      cursor: pointer;
      margin: 2px 4px 2px 0;
      border: 1px solid color-mix(in srgb, var(--slide-accent) 25%, transparent);
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    }
    .slides-ref-tag:hover, a.slides-ref-tag:hover {
      background: color-mix(in srgb, var(--slide-accent) 22%, transparent);
      color: var(--slide-accent);
      border-color: color-mix(in srgb, var(--slide-accent) 55%, transparent);
      transform: translateY(-1px);
      box-shadow: 0 2px 8px color-mix(in srgb, var(--slide-accent) 20%, transparent);
    }
    .slides-block-ref {
      display: block;
      padding: 10px 14px;
      background: color-mix(in srgb, var(--slide-accent) 8%, transparent);
      border-left: 3px solid var(--slide-accent);
      border-radius: 0 6px 6px 0;
      margin: 8px 0;
      cursor: pointer;
      transition: background 0.2s ease;
    }
    .slides-block-ref:hover {
      background: color-mix(in srgb, var(--slide-accent) 15%, transparent);
    }

    /* 页面动态蒙版 (Dynamic Mask) GPU 合成器硬件加速体系 */
    .slides-mask-body-container {
      position: relative;
      width: 100%;
      height: 100%;
      min-height: 0;
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden !important;
      contain: layout paint;
      isolation: isolate;
    }
    .slides-mask-body-container--has-mask {
      overflow: hidden !important;
      /* 向左右、向下突破父容器内边距，完全贴合幻灯片视口边缘 */
      margin-left: calc(-1 * var(--slides-padding-x, 48px)) !important;
      margin-right: calc(-1 * var(--slides-padding-x, 48px)) !important;
      margin-bottom: calc(-1 * var(--slides-padding-y, 32px)) !important;
      padding-left: var(--slides-padding-x, 48px) !important;
      padding-right: var(--slides-padding-x, 48px) !important;
      padding-bottom: var(--slides-padding-y, 32px) !important;
      width: calc(100% + 2 * var(--slides-padding-x, 48px)) !important;
      box-sizing: border-box !important;
    }
    /* 无标题且首个元素即为蒙版正文容器时，向上同步扩展至顶部边缘 */
    .slide-content-wrapper > .slides-mask-body-container--has-mask:first-child,
    .slide-content > .slides-mask-body-container--has-mask:first-child {
      margin-top: calc(-1 * var(--slides-padding-y, 32px)) !important;
      padding-top: var(--slides-padding-y, 32px) !important;
    }
    /* 针对全屏零内边距特殊布局（如 image-right/image-left），仅重置蒙版容器的负边距扩展，保留 --slides-padding-* 变量供文字区使用 */
    .slide-content-wrapper.layout-image-right > .slides-mask-body-container--has-mask,
    .slide-content-wrapper.layout-image-left > .slides-mask-body-container--has-mask,
    .slide-content.layout-image-right > .slides-mask-body-container--has-mask,
    .slide-content.layout-image-left > .slides-mask-body-container--has-mask {
      margin: 0 !important;
      padding: 0 !important;
      width: 100% !important;
    }
    /* 蒙版运动总图层：纯 GPU Compositor 硬件加速 translate3d */
    .slides-mask-layer {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 50;
      will-change: transform, opacity;
      transform: translate3d(0, 0, 0);
      backface-visibility: hidden;
      transition: transform 0.42s cubic-bezier(0.2, 0, 0, 1),
                  opacity 0.42s cubic-bezier(0.2, 0, 0, 1);
    }
    /* 蒙版内部遮罩层：纯色或磨砂玻璃 */
    .slides-mask-overlay {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
    .slides-mask-layer--solid .slides-mask-overlay,
    .slides-mask-overlay--solid {
      background: var(--slide-bg, #ffffff);
    }
    [data-theme="dark"] .slides-mask-layer--solid .slides-mask-overlay,
    [data-theme="dark"] .slides-mask-overlay--solid {
      background: var(--slide-bg, #121214);
    }
    .slides-mask-layer--blur .slides-mask-overlay,
    .slides-mask-overlay--blur {
      backdrop-filter: blur(30px) saturate(180%);
      -webkit-backdrop-filter: blur(30px) saturate(180%);
      background: color-mix(in srgb, var(--slide-bg, #ffffff) 90%, transparent);
    }
    [data-theme="dark"] .slides-mask-layer--blur .slides-mask-overlay,
    [data-theme="dark"] .slides-mask-overlay--blur {
      background: color-mix(in srgb, var(--slide-bg, #121214) 90%, transparent);
    }
    /* 动态展露分界提示线：物理内嵌于蒙版边缘，相对坐标永为 0，绝对物理同步 */
    .slides-mask-divider-line {
      position: absolute;
      pointer-events: none;
      z-index: 51;
      opacity: 0;
      transition: opacity 0.3s ease;
    }
    .slides-mask-layer--down .slides-mask-divider-line,
    .slides-mask-divider-line--down {
      top: 0;
      left: 0;
      right: 0;
      height: 2.5px;
      transform: translateY(-50%);
      background: linear-gradient(90deg, transparent 0%, var(--slide-accent, #3b82f6) 6%, var(--slide-accent, #3b82f6) 94%, transparent 100%);
      box-shadow: 0 0 10px var(--slide-accent, #3b82f6), 0 0 4px var(--slide-accent, #3b82f6);
    }
    .slides-mask-layer--right .slides-mask-divider-line,
    .slides-mask-divider-line--right {
      top: 0;
      bottom: 0;
      left: 0;
      width: 2.5px;
      transform: translateX(-50%);
      background: linear-gradient(180deg, transparent 0%, var(--slide-accent, #3b82f6) 6%, var(--slide-accent, #3b82f6) 94%, transparent 100%);
      box-shadow: 0 0 10px var(--slide-accent, #3b82f6), 0 0 4px var(--slide-accent, #3b82f6);
    }
    .slides-mask-layer--clockwise,
    .slides-mask-layer--counter-clockwise,
    .slides-mask-layer--cw,
    .slides-mask-layer--ccw,
    .slides-mask-layer--clock {
      transform: none !important;
    }
    .slides-mask-layer--clockwise .slides-mask-divider-line,
    .slides-mask-layer--counter-clockwise .slides-mask-divider-line,
    .slides-mask-layer--cw .slides-mask-divider-line,
    .slides-mask-layer--ccw .slides-mask-divider-line,
    .slides-mask-layer--clock .slides-mask-divider-line,
    .slides-mask-divider-line--clock,
    .slides-mask-divider-line--clockwise,
    .slides-mask-divider-line--counter-clockwise {
      top: 50%;
      left: 50%;
      right: auto;
      bottom: auto;
      width: 55%;
      height: 2.5px;
      transform-origin: 0% 50%;
      transform: translateY(-50%) rotate(-180deg);
      background: linear-gradient(90deg, var(--slide-accent, #3b82f6) 0%, var(--slide-accent, #3b82f6) 75%, transparent 100%);
      box-shadow: 0 0 10px var(--slide-accent, #3b82f6), 0 0 4px var(--slide-accent, #3b82f6);
      transition: transform 0.42s cubic-bezier(0.2, 0, 0, 1), opacity 0.3s ease;
      will-change: transform, opacity;
    }
    .slides-mask-layer--counter-clockwise .slides-mask-divider-line,
    .slides-mask-divider-line--counter-clockwise {
      transform: translateY(-50%) rotate(-90deg);
    }

    /* ===== Fact 数据条生长入场（P1-5）：scaleY(0→1) 自底部生长，随页面 stagger 交错（延迟公式与入场动效一致） ===== */
    @keyframes slidesFactBarGrow {
      from { transform: scaleY(0); }
      to { transform: scaleY(1); }
    }
    .fact-stat-bar {
      animation: slidesFactBarGrow 0.8s cubic-bezier(0.16, 1, 0.3, 1) calc(var(--motion-delay, 0s) + var(--stagger-i, 0) * var(--stagger-step, 0ms)) both;
    }
    .v-click-hidden .fact-stat-bar,
    .v-click-hidden.fact-stat-card .fact-stat-bar {
      animation: none !important;
      opacity: 0 !important;
    }

    /* ===== 放映批注工具（P1-4）：批注画布 / 激光笔与画笔光标 / 颜色角标 / idle 光标隐藏 / B-W 黑白屏 ===== */
    /* 批注画布层：位于页面内容之上、总览(900)/跳页角标(1000)/灯箱(999999)之下 */
    .slides-annot-canvas {
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      pointer-events: none;
      z-index: 800;
      display: none;
    }
    .slides-annot-canvas.is-active {
      display: block;
    }
    body.slides-annot-laser,
    body.slides-annot-pen {
      cursor: crosshair;
    }
    .slides-annot-color-badge {
      position: fixed;
      right: 18px;
      bottom: 64px;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      border: 2px solid rgba(255, 255, 255, 0.85);
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
      z-index: 1001;
      pointer-events: auto;
    }
    /* idle 光标隐藏：2.6s 无输入后整页隐藏光标，mousemove/keydown 唤醒 */
    body.slides-idle,
    body.slides-idle * {
      cursor: none !important;
    }
    /* B/W 黑白屏遮罩：位于批注画布之上、总览之下；翻页自动退出 */
    .slides-screen-shield {
      position: fixed;
      inset: 0;
      z-index: 850;
      pointer-events: none;
    }
    .slides-screen-shield--black {
      background: #000000;
    }
    .slides-screen-shield--white {
      background: #ffffff;
    }
    /* 批注会话内存态不进打印：打印时强制隐藏画布与遮罩层 */
    @media print {
      .slides-annot-canvas,
      .slides-screen-shield,
      .slides-annot-color-badge {
        display: none !important;
      }
    }

    /* ===== 动态背景预设（P1-2）：容器经 isolation 建立独立层叠上下文，动效层用负 z-index
       位于页面背景之上、正文内容之下，不干扰蒙版层(z-index:50)；伪元素层分配：::before 专供 Ken Burns，::after 专供背景动效 ===== */
    .slides-bg-motion-aurora,
    .slides-bg-motion-grain,
    .slides-bg-motion-snow,
    .slides-bg-motion-grid-flow,
    .slides-bg-kenburns-in,
    .slides-bg-kenburns-out {
      isolation: isolate;
    }

    /* aurora 极光光带漂移（借鉴 lanshu 03-aurora drift）——常驻循环动画，功耗敏感点：长时预览场景建议后续提供失焦暂停选项 */
    .slides-bg-motion-aurora::after {
      content: "";
      position: absolute;
      inset: -30%;
      z-index: -1;
      pointer-events: none;
      background:
        radial-gradient(42% 28% at 22% 28%, rgba(56, 189, 248, 0.44), rgba(56, 189, 248, 0.14) 48%, transparent 72%),
        radial-gradient(38% 26% at 78% 24%, rgba(168, 85, 247, 0.40), rgba(168, 85, 247, 0.12) 48%, transparent 72%),
        radial-gradient(46% 30% at 52% 78%, rgba(16, 185, 129, 0.36), rgba(16, 185, 129, 0.10) 48%, transparent 72%),
        linear-gradient(118deg, transparent 22%, rgba(56, 189, 248, 0.22) 38%, rgba(167, 139, 250, 0.24) 52%, rgba(52, 211, 153, 0.20) 66%, transparent 82%);
      filter: blur(26px) saturate(1.35);
      will-change: transform, opacity;
      animation: slidesBgAuroraDrift 7.5s ease-in-out infinite alternate;
    }
    @keyframes slidesBgAuroraDrift {
      0% { transform: translate3d(-12%, -8%, 0) rotate(-7deg) scale(1); opacity: 0.84; }
      35% { transform: translate3d(8%, -4%, 0) rotate(5deg) scale(1.10); opacity: 1; }
      70% { transform: translate3d(12%, 9%, 0) rotate(11deg) scale(1.04); opacity: 0.88; }
      100% { transform: translate3d(-8%, 10%, 0) rotate(-9deg) scale(1.12); opacity: 1; }
    }

    /* grain 胶片颗粒（借鉴 lanshu 13-cinematic）：SVG feTurbulence 灰度高对比噪声平铺 + steps(1, end) 帧跳，避免 canvas 常驻 */
    .slides-bg-motion-grain::after {
      content: "";
      position: absolute;
      inset: -20%;
      z-index: -1;
      pointer-events: none;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='n' x='0%25' y='0%25' width='100%25' height='100%25' color-interpolation-filters='sRGB'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.42' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3CfeComponentTransfer%3E%3CfeFuncR type='linear' slope='2.6' intercept='-0.8'/%3E%3CfeFuncG type='linear' slope='2.6' intercept='-0.8'/%3E%3CfeFuncB type='linear' slope='2.6' intercept='-0.8'/%3E%3CfeFuncA type='linear' slope='1.8' intercept='-0.25'/%3E%3C/feComponentTransfer%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
      background-size: 240px 240px;
      opacity: 0.28;
      will-change: transform;
      animation: slidesBgGrainJitter 0.48s steps(1, end) infinite;
    }
    @keyframes slidesBgGrainJitter {
      0% { transform: translate3d(0, 0, 0); }
      17% { transform: translate3d(-9%, 6%, 0); }
      34% { transform: translate3d(8%, -9%, 0); }
      51% { transform: translate3d(-11%, -5%, 0); }
      68% { transform: translate3d(10%, 9%, 0); }
      85% { transform: translate3d(-4%, 11%, 0); }
      100% { transform: translate3d(0, 0, 0); }
    }

    /* snow 16 层互质平铺粒径 + 3 景深视差飘落 + 相位错开的微风摆动：颜色取 currentColor 自动适配亮暗底 */
    .slides-bg-motion-snow::after {
      content: "";
      position: absolute;
      inset: 0;
      z-index: -1;
      pointer-events: none;
      background-image:
        radial-gradient(3.8px 3.8px at 121px 38px, color-mix(in srgb, currentColor 60%, transparent) 34%, transparent 72%),
        radial-gradient(3.4px 3.4px at 21px 230px, color-mix(in srgb, currentColor 56%, transparent) 36%, transparent 70%),
        radial-gradient(4px 4px at 428px 90px, color-mix(in srgb, currentColor 58%, transparent) 32%, transparent 74%),
        radial-gradient(3.2px 3.2px at 327px 304px, color-mix(in srgb, currentColor 52%, transparent) 38%, transparent 68%),
        radial-gradient(2.6px 2.6px at 116px 130px, color-mix(in srgb, currentColor 50%, transparent) 42%, transparent 64%),
        radial-gradient(2.3px 2.3px at 29px 335px, color-mix(in srgb, currentColor 46%, transparent) 44%, transparent 62%),
        radial-gradient(2.8px 2.8px at 401px 200px, color-mix(in srgb, currentColor 48%, transparent) 40%, transparent 66%),
        radial-gradient(2.2px 2.2px at 315px 39px, color-mix(in srgb, currentColor 44%, transparent) 44%, transparent 62%),
        radial-gradient(2.5px 2.5px at 197px 278px, color-mix(in srgb, currentColor 46%, transparent) 42%, transparent 64%),
        radial-gradient(2.1px 2.1px at 35px 102px, color-mix(in srgb, currentColor 42%, transparent) 44%, transparent 62%),
        radial-gradient(1.7px 1.7px at 290px 329px, color-mix(in srgb, currentColor 38%, transparent) 46%, transparent 62%),
        radial-gradient(1.5px 1.5px at 240px 162px, color-mix(in srgb, currentColor 34%, transparent) 48%, transparent 60%),
        radial-gradient(1.8px 1.8px at 160px 440px, color-mix(in srgb, currentColor 36%, transparent) 46%, transparent 62%),
        radial-gradient(1.4px 1.4px at 52px 250px, color-mix(in srgb, currentColor 32%, transparent) 48%, transparent 60%),
        radial-gradient(1.6px 1.6px at 494px 41px, color-mix(in srgb, currentColor 35%, transparent) 46%, transparent 62%),
        radial-gradient(1.4px 1.4px at 389px 353px, color-mix(in srgb, currentColor 30%, transparent) 48%, transparent 60%);
      background-size: 443px 349px, 509px 367px, 571px 383px, 631px 401px, 397px 359px, 461px 379px, 523px 409px, 587px 431px, 647px 449px, 421px 467px, 373px 439px, 433px 463px, 491px 499px, 557px 521px, 613px 547px, 677px 577px;
      opacity: 0.72;
      animation: slidesBgSnowFall 34s linear infinite;
    }
    @keyframes slidesBgSnowFall {
      0% { background-position: 7px 0px, 14px 0px, -22px 0px, -15px 0px, 15px 0px, -1px 0px, -19px 0px, 15px 0px, -10px 0px, -5px 0px, 12px 0px, 3px 0px, -13px 0px, 4px 0px, -5px 0px, -5px 0px; }
      12.5% { background-position: 23px 131px, -2px 138px, -23px 144px, -2px 150px, 18px 90px, -12px 95px, -8px 102px, 9px 108px, -17px 112px, 6px 117px, 10px 55px, -5px 58px, -11px 62px, 9px 65px, -10px 68px, 1px 72px; }
      25% { background-position: 25px 262px, -17px 275px, -10px 287px, 13px 301px, 10px 180px, -16px 190px, 7px 205px, -3px 216px, -14px 225px, 13px 234px, 3px 110px, -10px 116px, -2px 125px, 8px 130px, -10px 137px, 7px 144px; }
      37.5% { background-position: 13px 393px, -22px 413px, 8px 431px, 20px 451px, -3px 269px, -10px 284px, 18px 307px, -12px 323px, -3px 337px, 13px 350px, -6px 165px, -9px 174px, 7px 187px, 2px 195px, -4px 205px, 8px 216px; }
      50% { background-position: -7px 524px, -14px 551px, 22px 575px, 15px 602px, -15px 359px, 1px 379px, 19px 409px, -15px 431px, 10px 449px, 5px 467px, -12px 220px, -3px 232px, 13px 250px, -5px 261px, 5px 274px, 5px 289px; }
      62.5% { background-position: -23px 654px, 2px 688px, 23px 718px, 2px 752px, -18px 449px, 12px 474px, 8px 511px, -9px 539px, 17px 561px, -6px 584px, -10px 274px, 5px 289px, 11px 312px, -9px 326px, 10px 342px, -1px 361px; }
      75% { background-position: -25px 785px, 17px 826px, 10px 862px, -13px 902px, -10px 539px, 16px 569px, -7px 614px, 3px 647px, 14px 674px, -13px 701px, -3px 329px, 10px 347px, 2px 374px, -8px 391px, 10px 410px, -7px 433px; }
      87.5% { background-position: -13px 916px, 22px 963px, -8px 1005px, -20px 1053px, 3px 628px, 10px 663px, -18px 716px, 12px 754px, 3px 786px, -13px 817px, 6px 384px, 9px 405px, -7px 437px, -2px 456px, 4px 479px, -8px 505px; }
      100% { background-position: 7px 1047px, 14px 1101px, -22px 1149px, -15px 1203px, 15px 718px, -1px 758px, -19px 818px, 15px 862px, -10px 898px, -5px 934px, 12px 439px, 3px 463px, -13px 499px, 4px 521px, -5px 547px, -5px 577px; }
    }

    /* grid-flow 透视地网滚动（借鉴 lanshu 03-aurora floor）——常驻循环动画，功耗敏感点同 aurora */
    .slides-bg-motion-grid-flow::after {
      content: "";
      position: absolute;
      left: -55%;
      right: -55%;
      bottom: -14%;
      height: 58%;
      z-index: -1;
      pointer-events: none;
      background-image:
        linear-gradient(color-mix(in srgb, currentColor 13%, transparent) 1.5px, transparent 1.5px),
        linear-gradient(90deg, color-mix(in srgb, currentColor 13%, transparent) 1.5px, transparent 1.5px);
      background-size: 44px 44px;
      transform: perspective(420px) rotateX(58deg);
      transform-origin: center top;
      animation: slidesBgGridFlow 2.6s linear infinite;
      mask-image: linear-gradient(180deg, transparent, rgba(0, 0, 0, 0.85) 42%, #000 78%, transparent 100%);
      -webkit-mask-image: linear-gradient(180deg, transparent, rgba(0, 0, 0, 0.85) 42%, #000 78%, transparent 100%);
    }
    @keyframes slidesBgGridFlow {
      from { background-position: 0 0, 0 0; }
      to { background-position: 0 44px, 0 44px; }
    }

    /* Ken Burns 背景图慢推拉（借鉴 lanshu kb 24s cubic-bezier(.3,.1,.3,1)）：仅背景为图片时由运行时挂类生效；
       ::before 经 background:inherit 复制页面背景图整体缩放，原始背景垫底避免缩放边缘露底 */
    .slides-bg-kenburns-in::before,
    .slides-bg-kenburns-out::before {
      content: "";
      position: absolute;
      inset: 0;
      z-index: -1;
      pointer-events: none;
      background: inherit;
      background-size: cover;
      background-position: center;
      will-change: transform;
      animation: slidesBgKenburns 24s cubic-bezier(0.3, 0.1, 0.3, 1) infinite alternate;
    }
    .slides-bg-kenburns-in::before {
      animation-name: slidesBgKenburnsIn;
    }
    .slides-bg-kenburns-out::before {
      animation-name: slidesBgKenburnsOut;
    }
    @keyframes slidesBgKenburnsIn {
      from { transform: scale(1); }
      to { transform: scale(1.18); }
    }
    @keyframes slidesBgKenburnsOut {
      from { transform: scale(1.18); }
      to { transform: scale(1); }
    }

    /* 页面可见性节能暂停（P1-4）：标签页/窗口不可见时暂停常驻循环背景动画 */
    .slides-bg-paused .slides-bg-motion-aurora::after,
    .slides-bg-paused .slides-bg-motion-grain::after,
    .slides-bg-paused .slides-bg-motion-snow::after,
    .slides-bg-paused .slides-bg-motion-grid-flow::after,
    .slides-bg-paused .slides-bg-kenburns-in::before,
    .slides-bg-paused .slides-bg-kenburns-out::before {
      animation-play-state: paused !important;
    }

    /* reduced-motion：动态背景与 Ken Burns 全部静态化（Ken Burns out 复位到 scale(1) 避免静止偏移） */
    @media (prefers-reduced-motion: reduce) {
      .slides-bg-motion-aurora::after,
      .slides-bg-motion-grain::after,
      .slides-bg-motion-snow::after,
      .slides-bg-motion-grid-flow::after,
      .slides-bg-kenburns-in::before,
      .slides-bg-kenburns-out::before {
        animation: none !important;
      }
      .slides-bg-kenburns-out::before {
        transform: none !important;
      }
    }

    /* ===== 手机遥控放映（P2-5）：M 键配对浮层（服务地址 + 6 位配对码 + 二维码展示）===== */
    .slides-remote-overlay {
      position: fixed;
      inset: 0;
      z-index: 1100;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(9, 9, 11, 0.72);
      backdrop-filter: blur(6px);
    }
    .slides-remote-panel {
      width: min(420px, 92vw);
      max-height: 88vh;
      overflow-y: auto;
      background: #1b1e24;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 14px;
      padding: 20px 22px;
      color: #f1f5f9;
      font-size: 14px;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5);
    }
    .slides-remote-title {
      font-size: 16px;
      font-weight: 700;
      margin-bottom: 8px;
    }
    .slides-remote-status {
      font-size: 12px;
      color: #f59e0b;
      margin-bottom: 12px;
    }
    .slides-remote-input {
      width: 100%;
      box-sizing: border-box;
      height: 38px;
      margin-bottom: 10px;
      padding: 0 10px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(255, 255, 255, 0.06);
      color: inherit;
      font-size: 13px;
      outline: none;
    }
    .slides-remote-input:focus {
      border-color: var(--slide-accent, #3b82f6);
    }
    .slides-remote-actions {
      display: flex;
      gap: 8px;
      margin-bottom: 12px;
    }
    .slides-remote-btn {
      flex: 1;
      height: 34px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(255, 255, 255, 0.08);
      color: inherit;
      font-size: 13px;
      cursor: pointer;
    }
    .slides-remote-btn--primary {
      background: var(--slide-accent, #3b82f6);
      border-color: var(--slide-accent, #3b82f6);
      color: #ffffff;
    }
    .slides-remote-qr {
      text-align: center;
      margin-bottom: 10px;
    }
    .slides-remote-qr .slides-remote-url {
      font-size: 13px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      word-break: break-all;
      margin-bottom: 8px;
      color: #93c5fd;
    }
    .slides-remote-qr img {
      width: 220px;
      height: 220px;
      background: #ffffff;
      border-radius: 8px;
      padding: 12px;
      box-sizing: border-box;
      image-rendering: pixelated;
    }
    .slides-remote-hint {
      font-size: 11px;
      opacity: 0.65;
      line-height: 1.5;
    }
    /* 遥控配对浮层不进打印 */
    @media print {
      .slides-remote-overlay {
        display: none !important;
      }
    }

    /* ===== 页面 3D 鼠标视差（P2-1）：viewport 提供透视景深，内容容器由运行时 rAF+lerp 合成
       scale(zoom)+rotateX/rotateY 内联 transform；转场期间（entering 动画）暂停写入避免撕裂 ===== */
    .slides-parallax-stage {
      perspective: 1200px;
    }
    .slides-parallax {
      transform-style: preserve-3d;
      will-change: transform;
    }
    /* P2-2 分层 3D 视差（translateZ 景深分级）：背景光晕下沉、卡片与首标题微浮起（规避绝对定位与位移动画块） */
    .slides-parallax .fact-hero-glow,
    .slides-parallax .slides-bg-overlay-layer,
    .slides-parallax .timeline-connector-line {
      transform: translateZ(-18px);
    }
    .slides-parallax .fact-stat-card,
    .slides-parallax .timeline-node-badge,
    .slides-parallax .slides-versus-vs-badge,
    .slides-parallax .slides-intro-content {
      transform: translateZ(18px);
    }
    .slides-parallax .slides-page-first-heading-block:not(.slide-block--absolute):not(.slides-motion-path):not([class*="slides-motion-"]):not([class*="slides-anim-"]) {
      transform: translateZ(14px);
    }
    /* reduced-motion：运行时 JS 已跳过挂类与监听（主降级通道）；此处仅复位性能提示，
       不做 transform:none 强制覆盖——避免误杀同页 zoom 内联缩放（与 P1 转场兜底同口径） */
    @media (prefers-reduced-motion: reduce) {
      .slides-parallax {
        will-change: auto !important;
        transform-style: flat !important;
      }
      .slides-parallax .fact-hero-glow,
      .slides-parallax .slides-bg-overlay-layer,
      .slides-parallax .timeline-connector-line,
      .slides-parallax .fact-stat-card,
      .slides-parallax .timeline-node-badge,
      .slides-parallax .slides-versus-vs-badge,
      .slides-parallax .slides-intro-content,
      .slides-parallax .slides-page-first-heading-block {
        transform: translateZ(0) !important;
      }
    }

    /* ===== 页面转场（P1-1 幽灵节点方案，词表与沙箱 .transition-* 一致） ===== */
    /* 幽灵节点：旧页静态快照，绝对定位覆盖视口；z-index 位于蒙版层(50)之上、总览(900)/跳页角标(1000)/灯箱(999999)之下 */
    .slides-transition-ghost {
      position: absolute;
      inset: 0;
      z-index: 60;
      pointer-events: none;
      overflow: hidden;
    }
    /* 每种转场的总时长（enter/leave 最大值），运行时读取该变量安排清理兜底 */
    .tr-fade { --slides-transition-ms: 300ms; }
    .tr-slide-left, .tr-slide-right { --slides-transition-ms: 420ms; }
    .tr-slide-up { --slides-transition-ms: 300ms; }
    .tr-zoom { --slides-transition-ms: 300ms; }
    .tr-dip { --slides-transition-ms: 700ms; }
    .tr-flash { --slides-transition-ms: 650ms; }
    .tr-dissolve { --slides-transition-ms: 500ms; }
    .tr-inkwash { --slides-transition-ms: 1100ms; }
    .tr-wipe { --slides-transition-ms: 550ms; }

    /* slide 类转场经 --tr-in-*/--tr-out-* 变量传参，backward 方向镜像取反 */
    @keyframes slidesTrFadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes slidesTrFadeOut { from { opacity: 1; } to { opacity: 0; } }
    @keyframes slidesTrSlideXIn { from { opacity: 0.15; transform: translateX(var(--tr-in-x, 24%)); } to { opacity: 1; transform: translateX(0); } }
    @keyframes slidesTrSlideXOut { from { opacity: 1; transform: translateX(0); } to { opacity: 0.15; transform: translateX(var(--tr-out-x, -24%)); } }
    @keyframes slidesTrSlideYIn { from { opacity: 0; transform: translateY(var(--tr-in-y, 40px)); } to { opacity: 1; transform: translateY(0); } }
    @keyframes slidesTrSlideYOut { from { opacity: 1; transform: translateY(0); } to { opacity: 0; transform: translateY(var(--tr-out-y, -40px)); } }
    @keyframes slidesTrZoomIn { from { opacity: 0; transform: scale(0.85); } to { opacity: 1; transform: scale(1); } }
    @keyframes slidesTrZoomOut { from { opacity: 1; transform: scale(1); } to { opacity: 0; transform: scale(1.15); } }
    /* 黑场过渡：两段式（旧页先沉入纯黑停留 → 新页从纯黑亮起，前后页不透明重叠） */
    @keyframes slidesTrDipIn {
      0%, 49% { opacity: 0; filter: brightness(0); }
      50% { opacity: 1; filter: brightness(0); }
      58% { opacity: 1; filter: brightness(0); }
      100% { opacity: 1; filter: brightness(1); }
    }
    @keyframes slidesTrDipOut {
      0% { opacity: 1; filter: brightness(1); background-color: transparent; }
      42% { opacity: 1; filter: brightness(0); background-color: #000000; }
      56% { opacity: 1; filter: brightness(0); background-color: #000000; }
      57%, 100% { opacity: 0; filter: brightness(0); background-color: #000000; }
    }
    @keyframes slidesTrFlashIn {
      0% { opacity: 0; filter: brightness(6) contrast(1.6); }
      35% { opacity: 1; filter: brightness(2.4) contrast(1.2); }
      100% { opacity: 1; filter: brightness(1); }
    }
    @keyframes slidesTrFlashOut { from { opacity: 1; } to { opacity: 0; } }
    /* 模糊溶解：全屏均匀光学失焦与透明度同步渐变 */
    @keyframes slidesTrDissolveIn { from { opacity: 0; filter: blur(16px); } to { opacity: 1; filter: blur(0); } }
    @keyframes slidesTrDissolveOut { from { opacity: 1; filter: blur(0); } to { opacity: 0; filter: blur(14px); } }
    /* 水墨晕染：落墨径向扩散 + 灰阶高对比墨色显影 + SVG 宣纸边缘微扰动（末帧归零无残留） */
    @keyframes slidesTrInkwashIn {
      0% {
        opacity: 0;
        clip-path: circle(0% at 28% 62%);
        filter: url(#slides-ink-bleed) grayscale(1) contrast(1.35) brightness(0.92) blur(4px);
      }
      28% {
        opacity: 1;
        clip-path: circle(48% at 28% 62%);
        filter: url(#slides-ink-bleed) grayscale(0.92) contrast(1.25) brightness(0.95) blur(2.5px);
      }
      65% {
        opacity: 1;
        clip-path: circle(112% at 28% 62%);
        filter: url(#slides-ink-bleed) grayscale(0.45) contrast(1.08) brightness(0.98) blur(0.8px);
      }
      100% {
        opacity: 1;
        clip-path: circle(150% at 28% 62%);
        filter: grayscale(0) contrast(1) brightness(1) blur(0);
      }
    }
    @keyframes slidesTrInkwashOut {
      from { opacity: 1; filter: grayscale(0) contrast(1) blur(0); }
      to { opacity: 0; filter: grayscale(1) contrast(1.15) blur(6px); }
    }
    @keyframes slidesTrWipeIn { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }
    @keyframes slidesTrWipeOut { from { clip-path: inset(0 0 0 0); } to { clip-path: inset(0 0 0 100%); } }

    /* 入场（container.entering）与离场（ghost.leaving）动画绑定（支持 --slides-transition-ms 自定义覆盖） */
    .entering.tr-fade { animation: slidesTrFadeIn var(--slides-transition-ms, 300ms) ease both; }
    .slides-transition-ghost.tr-fade.leaving { animation: slidesTrFadeOut var(--slides-transition-ms, 300ms) ease both; }
    .tr-slide-left { --tr-in-x: 24%; --tr-out-x: -24%; }
    .tr-slide-right { --tr-in-x: -24%; --tr-out-x: 24%; }
    .tr-backward.tr-slide-left { --tr-in-x: -24%; --tr-out-x: 24%; }
    .tr-backward.tr-slide-right { --tr-in-x: 24%; --tr-out-x: -24%; }
    .tr-slide-up { --tr-in-y: 40px; --tr-out-y: -40px; }
    .tr-backward.tr-slide-up { --tr-in-y: -40px; --tr-out-y: 40px; }
    .entering.tr-slide-left { animation: slidesTrSlideXIn var(--slides-transition-ms, 420ms) cubic-bezier(0.22, 0.85, 0.32, 1) both; }
    .slides-transition-ghost.tr-slide-left.leaving { animation: slidesTrSlideXOut var(--slides-transition-ms, 420ms) cubic-bezier(0.22, 0.85, 0.32, 1) both; }
    .entering.tr-slide-right { animation: slidesTrSlideXIn var(--slides-transition-ms, 420ms) cubic-bezier(0.22, 0.85, 0.32, 1) both; }
    .slides-transition-ghost.tr-slide-right.leaving { animation: slidesTrSlideXOut var(--slides-transition-ms, 420ms) cubic-bezier(0.22, 0.85, 0.32, 1) both; }
    .entering.tr-slide-up { animation: slidesTrSlideYIn var(--slides-transition-ms, 300ms) cubic-bezier(0.16, 1, 0.3, 1) both; }
    .slides-transition-ghost.tr-slide-up.leaving { animation: slidesTrSlideYOut var(--slides-transition-ms, 300ms) cubic-bezier(0.16, 1, 0.3, 1) both; }
    .entering.tr-zoom { animation: slidesTrZoomIn var(--slides-transition-ms, 300ms) cubic-bezier(0.16, 1, 0.3, 1) both; }
    .slides-transition-ghost.tr-zoom.leaving { animation: slidesTrZoomOut var(--slides-transition-ms, 300ms) cubic-bezier(0.16, 1, 0.3, 1) both; }
    .entering.tr-dip { animation: slidesTrDipIn var(--slides-transition-ms, 700ms) ease both; }
    .slides-transition-ghost.tr-dip.leaving { animation: slidesTrDipOut var(--slides-transition-ms, 700ms) ease both; }
    .entering.tr-flash { animation: slidesTrFlashIn var(--slides-transition-ms, 650ms) ease-out both; }
    .slides-transition-ghost.tr-flash.leaving { animation: slidesTrFlashOut calc(var(--slides-transition-ms, 650ms) * 0.4) ease both; }
    .entering.tr-dissolve { animation: slidesTrDissolveIn var(--slides-transition-ms, 500ms) ease both; }
    .slides-transition-ghost.tr-dissolve.leaving { animation: slidesTrDissolveOut var(--slides-transition-ms, 500ms) ease both; }
    .entering.tr-inkwash { animation: slidesTrInkwashIn var(--slides-transition-ms, 1100ms) cubic-bezier(0.4, 0, 0.2, 1) both; }
    .slides-transition-ghost.tr-inkwash.leaving { animation: slidesTrInkwashOut calc(var(--slides-transition-ms, 1100ms) * 0.42) ease both; }
    .entering.tr-wipe { animation: slidesTrWipeIn var(--slides-transition-ms, 550ms) cubic-bezier(0.16, 1, 0.3, 1) both; }
    .slides-transition-ghost.tr-wipe.leaving { animation: slidesTrWipeOut calc(var(--slides-transition-ms, 550ms) * 0.72) cubic-bezier(0.4, 0, 1, 1) both; }

    /* reduced-motion：转场静态直切（JS 端已跳过，此处为 CSS 兜底；不动 transform 以免干扰 zoom 内联缩放） */
    @media (prefers-reduced-motion: reduce) {
      .slides-transition-ghost {
        display: none !important;
      }
      .entering[class*="tr-"],
      .slides-transition-ghost[class*="tr-"] {
        animation: none !important;
      }
    }
  `;
}
