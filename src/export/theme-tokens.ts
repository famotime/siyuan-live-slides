/**
 * 导出双端（单文件离线 HTML / PDF 打印）主题 Token 单一来源（RF-046）
 *
 * 职责：统一管理 9 套主题的字体栈、基础强调色与 light/dark 完整调色板变量，
 * 消除 standalone-template-styles.ts 与 pdf-template-styles.ts 的 54 组色板与字体栈重复定义。
 * 注：aurora 与 chalkboard 的 fontFamily 以 standalone 为准（含 "Noto Sans SC"），PDF 端同步受益。
 */

export const EXPORT_THEME_IDS = [
  "tech",
  "seriph",
  "apple-basic",
  "swiss",
  "aurora",
  "luxury",
  "oriental",
  "chalkboard",
  "blueprint",
] as const

export type TExportThemeId = (typeof EXPORT_THEME_IDS)[number]

export interface IExportThemeModePalette {
  bg: string
  text: string
  textSecondary: string
  codeBg: string
  codeBorder: string
  accent: string
  accentSecondary: string
  cardBg: string
  cardBorder: string
  cardShadow: string
}

export interface IExportThemeToken {
  id: TExportThemeId
  fontFamily: string
  baseAccent: string
  baseAccentSecondary: string
  standaloneLetterSpacing?: string
  pdfLetterSpacing?: string
  light: IExportThemeModePalette
  dark: IExportThemeModePalette
}

export const THEME_TOKENS: Record<TExportThemeId, IExportThemeToken> = {
  tech: {
    id: "tech",
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif',
    baseAccent: "#10b981",
    baseAccentSecondary: "#06b6d4",
    light: {
      bg: "#f8fafc",
      text: "#0f172a",
      textSecondary: "#475569",
      codeBg: "#f1f5f9",
      codeBorder: "rgba(15, 23, 42, 0.12)",
      accent: "#059669",
      accentSecondary: "#0284c7",
      cardBg: "rgba(255, 255, 255, 0.85)",
      cardBorder: "rgba(148, 163, 184, 0.35)",
      cardShadow: "0 4px 14px rgba(15, 23, 42, 0.06)",
    },
    dark: {
      bg: "#090d16",
      text: "#f1f5f9",
      textSecondary: "#94a3b8",
      codeBg: "#0f172a",
      codeBorder: "rgba(56, 189, 248, 0.22)",
      accent: "#10b981",
      accentSecondary: "#38bdf8",
      cardBg: "rgba(15, 23, 42, 0.7)",
      cardBorder: "rgba(56, 189, 248, 0.2)",
      cardShadow: "0 6px 20px rgba(0, 0, 0, 0.35)",
    },
  },
  seriph: {
    id: "seriph",
    fontFamily: '"PT Serif", "Charter", "Georgia", "Cambria", "Times New Roman", "Source Han Serif SC", "Noto Serif SC", "Songti SC", "SimSun", serif',
    baseAccent: "#b45309",
    baseAccentSecondary: "#9a3412",
    standaloneLetterSpacing: "0.02em",
    pdfLetterSpacing: "0.015em",
    light: {
      bg: "#fcfbf7",
      text: "#231f1d",
      textSecondary: "#57534e",
      codeBg: "#f5f0e6",
      codeBorder: "rgba(180, 83, 9, 0.2)",
      accent: "#b45309",
      accentSecondary: "#9a3412",
      cardBg: "rgba(255, 255, 255, 0.75)",
      cardBorder: "rgba(180, 83, 9, 0.25)",
      cardShadow: "0 2px 10px rgba(41, 37, 36, 0.04)",
    },
    dark: {
      bg: "#171513",
      text: "#f5f2eb",
      textSecondary: "#a8a29e",
      codeBg: "#24201c",
      codeBorder: "rgba(245, 158, 11, 0.22)",
      accent: "#f59e0b",
      accentSecondary: "#fb923c",
      cardBg: "rgba(32, 28, 24, 0.8)",
      cardBorder: "rgba(245, 158, 11, 0.22)",
      cardShadow: "0 4px 16px rgba(0, 0, 0, 0.4)",
    },
  },
  "apple-basic": {
    id: "apple-basic",
    fontFamily: '-apple-system, "SF Pro Display", "SF Pro Text", BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", sans-serif',
    baseAccent: "#0071e3",
    baseAccentSecondary: "#0077ed",
    standaloneLetterSpacing: "-0.025em",
    pdfLetterSpacing: "-0.025em",
    light: {
      bg: "#ffffff",
      text: "#000000",
      textSecondary: "#6e6e73",
      codeBg: "#f5f5f7",
      codeBorder: "transparent",
      accent: "#0071e3",
      accentSecondary: "#0077ed",
      cardBg: "#f5f5f7",
      cardBorder: "transparent",
      cardShadow: "none",
    },
    dark: {
      bg: "#000000",
      text: "#ffffff",
      textSecondary: "#86868b",
      codeBg: "#161617",
      codeBorder: "transparent",
      accent: "#2997ff",
      accentSecondary: "#64d2ff",
      cardBg: "#161617",
      cardBorder: "transparent",
      cardShadow: "none",
    },
  },
  swiss: {
    id: "swiss",
    fontFamily: '"Helvetica Neue", Helvetica, Arial, "PingFang SC", "Noto Sans SC", "Source Han Sans SC", "Microsoft YaHei", sans-serif',
    baseAccent: "#e3221b",
    baseAccentSecondary: "#b91c1c",
    standaloneLetterSpacing: "-0.02em",
    pdfLetterSpacing: "-0.02em",
    light: {
      bg: "#f2f1ec",
      text: "#111110",
      textSecondary: "#57534e",
      codeBg: "#e9e7e0",
      codeBorder: "rgba(227, 34, 27, 0.18)",
      accent: "#e3221b",
      accentSecondary: "#b91c1c",
      cardBg: "rgba(255, 255, 255, 0.72)",
      cardBorder: "rgba(17, 17, 16, 0.14)",
      cardShadow: "0 2px 10px rgba(17, 17, 16, 0.06)",
    },
    dark: {
      bg: "#151412",
      text: "#f5f4f0",
      textSecondary: "#a8a29e",
      codeBg: "#201f1c",
      codeBorder: "rgba(239, 68, 68, 0.3)",
      accent: "#ef4444",
      accentSecondary: "#f87171",
      cardBg: "rgba(32, 31, 28, 0.8)",
      cardBorder: "rgba(239, 68, 68, 0.24)",
      cardShadow: "0 4px 16px rgba(0, 0, 0, 0.4)",
    },
  },
  aurora: {
    id: "aurora",
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
    baseAccent: "#22d3ee",
    baseAccentSecondary: "#818cf8",
    light: {
      bg: "#f4f7ff",
      text: "#101736",
      textSecondary: "#4c5878",
      codeBg: "#e8edff",
      codeBorder: "rgba(8, 145, 178, 0.22)",
      accent: "#0891b2",
      accentSecondary: "#6366f1",
      cardBg: "rgba(255, 255, 255, 0.85)",
      cardBorder: "rgba(99, 102, 241, 0.28)",
      cardShadow: "0 4px 14px rgba(16, 23, 54, 0.08)",
    },
    dark: {
      bg: "#0b1026",
      text: "#eaf2ff",
      textSecondary: "#9ba8d0",
      codeBg: "#131a3a",
      codeBorder: "rgba(34, 211, 238, 0.25)",
      accent: "#22d3ee",
      accentSecondary: "#818cf8",
      cardBg: "rgba(19, 26, 58, 0.66)",
      cardBorder: "rgba(34, 211, 238, 0.22)",
      cardShadow: "0 6px 20px rgba(3, 7, 18, 0.5)",
    },
  },
  luxury: {
    id: "luxury",
    fontFamily: '"PT Serif", "Charter", "Georgia", "Source Han Serif SC", "Noto Serif SC", "Songti SC", "SimSun", serif',
    baseAccent: "#c9a227",
    baseAccentSecondary: "#e3c766",
    standaloneLetterSpacing: "0.02em",
    pdfLetterSpacing: "0.02em",
    light: {
      bg: "#faf7ef",
      text: "#1c1917",
      textSecondary: "#6b6455",
      codeBg: "#f1ebdc",
      codeBorder: "rgba(161, 129, 31, 0.24)",
      accent: "#a1811f",
      accentSecondary: "#8a6d14",
      cardBg: "rgba(255, 252, 244, 0.8)",
      cardBorder: "rgba(161, 129, 31, 0.3)",
      cardShadow: "0 2px 10px rgba(28, 25, 23, 0.06)",
    },
    dark: {
      bg: "#0e0d0b",
      text: "#f5efe0",
      textSecondary: "#a99f8c",
      codeBg: "#1a1815",
      codeBorder: "rgba(201, 162, 39, 0.28)",
      accent: "#c9a227",
      accentSecondary: "#e3c766",
      cardBg: "rgba(26, 24, 21, 0.8)",
      cardBorder: "rgba(201, 162, 39, 0.26)",
      cardShadow: "0 6px 20px rgba(0, 0, 0, 0.45)",
    },
  },
  oriental: {
    id: "oriental",
    fontFamily: '"Source Han Serif SC", "Noto Serif SC", "Songti SC", "STSong", "SimSun", serif',
    baseAccent: "#c13b2a",
    baseAccentSecondary: "#8c2f23",
    standaloneLetterSpacing: "0.02em",
    pdfLetterSpacing: "0.02em",
    light: {
      bg: "#f7f3e9",
      text: "#1c1a17",
      textSecondary: "#6e675b",
      codeBg: "#efe9d9",
      codeBorder: "rgba(193, 59, 42, 0.22)",
      accent: "#c13b2a",
      accentSecondary: "#8c2f23",
      cardBg: "rgba(255, 251, 240, 0.75)",
      cardBorder: "rgba(28, 26, 23, 0.16)",
      cardShadow: "0 2px 10px rgba(28, 26, 23, 0.06)",
    },
    dark: {
      bg: "#16130e",
      text: "#f2ebdd",
      textSecondary: "#a69b85",
      codeBg: "#221e16",
      codeBorder: "rgba(212, 110, 96, 0.3)",
      accent: "#d4634f",
      accentSecondary: "#e08b76",
      cardBg: "rgba(34, 30, 22, 0.8)",
      cardBorder: "rgba(212, 110, 96, 0.26)",
      cardShadow: "0 4px 16px rgba(0, 0, 0, 0.4)",
    },
  },
  chalkboard: {
    id: "chalkboard",
    fontFamily: '"Segoe UI", "Trebuchet MS", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
    baseAccent: "#ffd866",
    baseAccentSecondary: "#f7a8b8",
    light: {
      bg: "#f2f1e7",
      text: "#2c332e",
      textSecondary: "#5d6b60",
      codeBg: "#e6e5d5",
      codeBorder: "rgba(166, 127, 26, 0.28)",
      accent: "#a67f1a",
      accentSecondary: "#c26a7a",
      cardBg: "rgba(255, 253, 244, 0.8)",
      cardBorder: "rgba(44, 51, 46, 0.18)",
      cardShadow: "0 2px 10px rgba(44, 51, 46, 0.07)",
    },
    dark: {
      bg: "#2a3b33",
      text: "#f4f1e8",
      textSecondary: "#c5ccb8",
      codeBg: "#22322b",
      codeBorder: "rgba(255, 216, 102, 0.3)",
      accent: "#ffd866",
      accentSecondary: "#f7a8b8",
      cardBg: "rgba(34, 50, 43, 0.85)",
      cardBorder: "rgba(255, 216, 102, 0.24)",
      cardShadow: "0 4px 16px rgba(0, 0, 0, 0.3)",
    },
  },
  blueprint: {
    id: "blueprint",
    fontFamily: '"Consolas", "JetBrains Mono", "Cascadia Code", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
    baseAccent: "#f7c948",
    baseAccentSecondary: "#ffdd75",
    standaloneLetterSpacing: "0.01em",
    pdfLetterSpacing: "0.01em",
    light: {
      bg: "#f0f4f8",
      text: "#0f2a43",
      textSecondary: "#4a6076",
      codeBg: "#e2eaf3",
      codeBorder: "rgba(168, 127, 20, 0.28)",
      accent: "#a87f14",
      accentSecondary: "#8c690e",
      cardBg: "rgba(255, 255, 255, 0.85)",
      cardBorder: "rgba(15, 42, 67, 0.2)",
      cardShadow: "0 2px 10px rgba(15, 42, 67, 0.08)",
    },
    dark: {
      bg: "#0f2a43",
      text: "#e6eef7",
      textSecondary: "#8fa9c4",
      codeBg: "#12314e",
      codeBorder: "rgba(247, 201, 72, 0.3)",
      accent: "#f7c948",
      accentSecondary: "#ffdd75",
      cardBg: "rgba(18, 49, 78, 0.7)",
      cardBorder: "rgba(247, 201, 72, 0.22)",
      cardShadow: "0 6px 20px rgba(2, 12, 27, 0.45)",
    },
  },
}

function formatPaletteCssVars(p: IExportThemeModePalette): string {
  return `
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
}

/**
 * 构建单文件离线端单主题变量组与明暗双态 CSS
 */
export function buildStandaloneThemeVariablesCss(id: TExportThemeId): string {
  const t = THEME_TOKENS[id]
  const letterSpacingLine = t.standaloneLetterSpacing
    ? `\n      letter-spacing: ${t.standaloneLetterSpacing};`
    : ""
  const baseSelector =
    id === "tech" || id === "seriph" || id === "apple-basic"
      ? `[data-slides-theme="${id}"],\n    .slides-theme-${id}`
      : `.slides-theme-${id},\n    [data-slides-theme="${id}"]`

  const lightSelectors =
    id === "tech"
      ? `[data-theme="light"][data-slides-theme="tech"],
    [data-theme="light"] .slides-theme-tech,
    .slide-viewport[data-theme="light"].slides-theme-tech,
    .slide-viewport[data-theme="light"]`
      : `[data-theme="light"][data-slides-theme="${id}"],
    [data-theme="light"] .slides-theme-${id}`

  const darkSelectors =
    id === "tech"
      ? `[data-theme="dark"][data-slides-theme="tech"],
    [data-theme="dark"] .slides-theme-tech,
    .slide-viewport[data-theme="dark"].slides-theme-tech,
    .slide-viewport:not([data-theme="light"])`
      : `[data-theme="dark"][data-slides-theme="${id}"],
    [data-theme="dark"] .slides-theme-${id}`

  return `
    ${baseSelector} {
      --slide-font: ${t.fontFamily};
      --slide-accent: ${t.baseAccent};
      --slide-accent-secondary: ${t.baseAccentSecondary};${letterSpacingLine}
    }
    ${lightSelectors} {${formatPaletteCssVars(t.light)}
    }
    ${darkSelectors} {${formatPaletteCssVars(t.dark)}
    }`
}

/**
 * 构建单文件离线端视口单页明暗高特异性覆盖规则（页级 light/dark 覆盖外层主题）
 */
export function buildStandaloneViewportThemeOverridesCss(): string {
  const buildModeOverrides = (mode: "light" | "dark", outerMode: "light" | "dark"): string =>
    EXPORT_THEME_IDS.map((id) => {
      const p = THEME_TOKENS[id][mode]
      return `    [data-theme="${outerMode}"] .slide-viewport[data-theme="${mode}"].slides-theme-${id},
    .slide-viewport[data-theme="${mode}"].slides-theme-${id} {
      --slide-text: ${p.text} !important;
      --slide-text-secondary: ${p.textSecondary} !important;
      --slide-accent: ${p.accent} !important;
    }`
    }).join("\n")

  return `
    /* 单页为 light 时高特异性覆盖，即使外层是 dark 也强制生效 */
    [data-theme="dark"] .slide-viewport[data-theme="light"],
    .slide-viewport[data-theme="light"] {
      color: var(--slide-text) !important;
    }
${buildModeOverrides("light", "dark")}
    /* 单页为 dark 时高特异性覆盖，即使外层是 light 也强制生效 */
    [data-theme="light"] .slide-viewport[data-theme="dark"],
    .slide-viewport[data-theme="dark"] {
      color: var(--slide-text) !important;
    }
${buildModeOverrides("dark", "light")}`
}

/**
 * 构建 PDF 打印端单主题页面变量与明暗配色 CSS（全部 9 套主题统一注入 --slide-bg/--slide-text/--slide-accent）
 */
export function buildPdfThemeVariablesCss(id: TExportThemeId): string {
  const t = THEME_TOKENS[id]
  const letterSpacingLine = t.pdfLetterSpacing
    ? `\n      letter-spacing: ${t.pdfLetterSpacing};`
    : ""
  const baseVars = formatPaletteCssVars(t.light)
  const darkVars = formatPaletteCssVars(t.dark)

  return `
    .pdf-slide-page.slides-theme-${id} {
      font-family: ${t.fontFamily};${letterSpacingLine}${baseVars}
    }
    .pdf-slide-page.slides-theme-${id}.theme-light {
      background: ${t.light.bg};
      color: ${t.light.text};
    }
    .pdf-slide-page.slides-theme-${id}.theme-dark {
      background: ${t.dark.bg};
      color: ${t.dark.text};${darkVars}
    }`
}

/**
 * 生成沙箱端（public/slides-client/index.html）全部 9 套主题变量与视口明暗覆盖 CSS 单一来源块
 */
export function buildAllSandboxThemeTokensCss(): string {
  return [
    ...EXPORT_THEME_IDS.map((id) => buildStandaloneThemeVariablesCss(id)),
    buildStandaloneViewportThemeOverridesCss(),
  ].join("\n")
}

/**
 * 生成客户端运行时（沙箱 / 离线播放端）主题明暗色板映射表（供 pageBackgroundStyle / slide-rendering 使用）
 */
export function buildClientThemePalettesMap(): Record<TExportThemeId, { light: IExportThemeModePalette; dark: IExportThemeModePalette }> {
  const out = {} as Record<TExportThemeId, { light: IExportThemeModePalette; dark: IExportThemeModePalette }>
  for (const id of EXPORT_THEME_IDS) {
    out[id] = {
      light: THEME_TOKENS[id].light,
      dark: THEME_TOKENS[id].dark,
    }
  }
  return out
}
