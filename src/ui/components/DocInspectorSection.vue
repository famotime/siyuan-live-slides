<template>
  <div class="spm-section spm-section--doc">
    <div class="spm-section-header">
      <span>全局演示配置</span>
    </div>

    <!-- 主题切换 -->
    <div class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="全局幻灯片视觉设计范式"
          >
            <SlidesIcon name="palette" />
            <span>幻灯片主题</span>
          </div>
        </div>
      </div>
      <div class="spm-theme-card-grid">
        <button
          v-for="(item, idx) in themeOptions"
          :key="item.value"
          type="button"
          class="spm-theme-card b3-tooltips"
          :class="[
            'is-' + item.value,
            idx === 0 ? 'b3-tooltips__ne' : idx === themeOptions.length - 1 ? 'b3-tooltips__nw' : 'b3-tooltips__n',
            { active: docTheme === item.value },
          ]"
          :aria-label="item.desc"
          @click="$emit('update:docTheme', item.value)"
        >
          <span class="spm-theme-card-preview" :class="'theme-preview--' + item.value" aria-hidden="true">
            <span class="spm-theme-card-canvas">
              <span class="spm-theme-card-title">Aa</span>
              <span class="spm-theme-card-lines">
                <span class="spm-theme-card-line is-primary"></span>
                <span class="spm-theme-card-line is-secondary"></span>
              </span>
            </span>
            <span v-if="docTheme === item.value" class="spm-bg-swatch-check">✓</span>
          </span>
          <span class="spm-theme-card-label">{{ item.label }}</span>
        </button>
      </div>
    </div>

    <!-- 演示背景 (Presentation Background) -->
    <div class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="全篇幻灯片统一底色、微渐变或壁纸"
          >
            <SlidesIcon name="palette" />
            <span>演示背景</span>
          </div>
        </div>
      </div>
      <div class="spm-bg-swatch-grid">
        <button
          v-for="bg in presetBackgrounds"
          :key="bg.value || '__default__'"
          type="button"
          class="spm-bg-swatch b3-tooltips b3-tooltips__n"
          :class="{ active: (docBackground || '') === bg.value, 'is-default': !bg.value }"
          :aria-label="bg.desc"
          @click="$emit('update:docBackground', bg.value)"
        >
          <span class="spm-bg-swatch-preview" :style="getBgPreviewStyle(bg.value)">
            <span class="spm-bg-swatch-aa" :class="'is-' + bg.mode">Aa</span>
            <span v-if="(docBackground || '') === bg.value" class="spm-bg-swatch-check">✓</span>
          </span>
          <span class="spm-bg-swatch-label">{{ bg.label }}</span>
        </button>
      </div>
      <div class="spm-bg-input-row">
        <span
          class="spm-bg-input-preview"
          :style="getBgPreviewStyle(docBackground || '')"
          aria-hidden="true"
        ></span>
        <input
          :value="docBackground || ''"
          class="spm-input spm-bg-input"
          placeholder="自定义：#hex / gradient / assets/..."
          @input="$emit('update:docBackground', ($event.target as HTMLInputElement).value)"
          @change="$emit('update:docBackground', ($event.target as HTMLInputElement).value)"
        />
        <button
          v-if="docBackground"
          type="button"
          class="spm-bg-input-clear b3-tooltips b3-tooltips__nw"
          aria-label="清除并恢复默认背景"
          @click="$emit('update:docBackground', '')"
        >
          ✕
        </button>
      </div>
    </div>

    <!-- 画幅比例 -->
    <div class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="演讲屏幕投影宽高比"
          >
            <SlidesIcon name="ratio" />
            <span>画幅比例</span>
          </div>
        </div>
      </div>
      <div class="spm-segmented-group">
        <button
          class="spm-segmented-item"
          :class="{ active: docAspectRatio === '16/9' }"
          @click="$emit('update:docAspectRatio', '16/9')"
        >
          16 : 9 (宽屏)
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: docAspectRatio === '4/3' }"
          @click="$emit('update:docAspectRatio', '4/3')"
        >
          4 : 3 (标屏)
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: docAspectRatio === '16/10' }"
          @click="$emit('update:docAspectRatio', '16/10')"
        >
          16 : 10
        </button>
      </div>
    </div>

    <!-- 间距风格 (Spacing) -->
    <div class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="内衬、内容间隙与正文行距预设"
          >
            <SlidesIcon name="ratio" />
            <span>间距风格</span>
          </div>
        </div>
      </div>
      <div class="spm-segmented-group">
        <button
          class="spm-segmented-item b3-tooltips b3-tooltips__se"
          :class="{ active: (docSpacing || 'normal') === 'compact' }"
          aria-label="紧凑排版：外衬 16/28px，块距 8px，行高 1.45"
          @click="$emit('update:docSpacing', 'compact')"
        >
          紧凑
        </button>
        <button
          class="spm-segmented-item b3-tooltips b3-tooltips__s"
          :class="{ active: (docSpacing || 'normal') === 'normal' }"
          aria-label="标准排版：外衬 32/48px，块距 14px，行高 1.60（推荐默认）"
          @click="$emit('update:docSpacing', 'normal')"
        >
          标准
        </button>
        <button
          class="spm-segmented-item b3-tooltips b3-tooltips__sw"
          :class="{ active: (docSpacing || 'normal') === 'loose' }"
          aria-label="宽松排版：外衬 52/72px，块距 22px，行高 1.75"
          @click="$emit('update:docSpacing', 'loose')"
        >
          宽松
        </button>
      </div>
    </div>

    <!-- 全局默认转场 -->
    <div class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="页面切换过渡动效（未单设转场的页面将继承此动效）"
          >
            <SlidesIcon name="transition" />
            <span>全局默认转场</span>
          </div>
        </div>
      </div>
      <TransitionSelector
        :model-value="docDefaultTransition"
        :hide-header="true"
        @change="$emit('update:docDefaultTransition', $event)"
      />
    </div>

    <!-- 全篇默认交错入场（P1-2 补全文档级 UI 入口，页面级未设置时继承） -->
    <div v-if="isFeatureEnabled('motionStagger')" class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="全篇页面默认交错入场步长（单页未配置时继承；单页可单独覆盖）"
          >
            <SlidesIcon name="sparkles" />
            <span>默认交错入场</span>
          </div>
        </div>
      </div>
      <div class="spm-segmented-group">
        <button
          class="spm-segmented-item"
          :class="{ active: !docStagger }"
          @click="$emit('update:docStagger', '')"
        >
          关闭
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: docStagger === 'auto' || docStagger === '100' }"
          @click="$emit('update:docStagger', 'auto')"
        >
          自动
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: docStagger === '150' }"
          @click="$emit('update:docStagger', '150')"
        >
          150ms
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: docStagger === '200' }"
          @click="$emit('update:docStagger', '200')"
        >
          200ms
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: docStagger === '300' }"
          @click="$emit('update:docStagger', '300')"
        >
          300ms
        </button>
      </div>
    </div>

    <!-- 全篇默认动态背景（P1-2 补全文档级 UI 入口，单页未配置时继承） -->
    <div v-if="isFeatureEnabled('bgMotion')" class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="全篇页面默认动态背景层（单页未配置时继承，单页可设为 none 关闭）"
          >
            <SlidesIcon name="sparkles" />
            <span>默认动态背景</span>
          </div>
        </div>
      </div>
      <div class="spm-segmented-group">
        <button
          class="spm-segmented-item"
          :class="{ active: !docBgMotion }"
          @click="$emit('update:docBgMotion', '')"
        >
          关闭
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: docBgMotion === 'aurora' }"
          @click="$emit('update:docBgMotion', 'aurora')"
        >
          极光
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: docBgMotion === 'grain' }"
          @click="$emit('update:docBgMotion', 'grain')"
        >
          颗粒
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: docBgMotion === 'snow' }"
          @click="$emit('update:docBgMotion', 'snow')"
        >
          飘雪
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: docBgMotion === 'grid-flow' }"
          @click="$emit('update:docBgMotion', 'grid-flow')"
        >
          地网
        </button>
      </div>
    </div>

    <!-- 全篇默认卡片风格（P1-2 补全文档级 UI 入口） -->
    <div v-if="isFeatureEnabled('cardStyle')" class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="全篇页面默认卡片风格（跟随主题时 aurora 默认开启玻璃拟态）"
          >
            <SlidesIcon name="sparkles" />
            <span>默认卡片风格</span>
          </div>
        </div>
      </div>
      <div class="spm-segmented-group">
        <button
          class="spm-segmented-item"
          :class="{ active: !docCardStyle }"
          @click="$emit('update:docCardStyle', '')"
        >
          跟随主题
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: docCardStyle === 'glass' }"
          @click="$emit('update:docCardStyle', 'glass')"
        >
          玻璃拟态
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: docCardStyle === 'none' }"
          @click="$emit('update:docCardStyle', 'none')"
        >
          关闭
        </button>
      </div>
    </div>

    <!-- 演示全局核心动作组 -->
    <div class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <span class="spm-control-title">演示全局操作</span>
        </div>
      </div>
      <div class="spm-action-grid">
        <button
          class="spm-btn-action b3-tooltips b3-tooltips__se"
          aria-label="在当前文档下方开启分屏同步预览 (Alt+P)"
          @click="$emit('openBottomPreview')"
        >
          <SlidesIcon name="split-preview" />
          <span>分屏预览</span>
        </button>

        <!-- 演讲者视图（presenterMode 开关关闭时隐藏入口） -->
        <button
          v-if="isFeatureEnabled('presenterMode')"
          class="spm-btn-action b3-tooltips b3-tooltips__sw"
          aria-label="打开双屏演讲者控制台视窗 (Alt+M)"
          @click="$emit('openPresenter')"
        >
          <SlidesIcon name="presenter" />
          <span>演讲者视图</span>
        </button>

        <!-- 智能分页（分析长文本大纲与篇幅，自动插入分页线） -->
        <button
          v-if="isFeatureEnabled('smartSplit') && isFeatureEnabled('aiScript')"
          class="spm-btn-action b3-tooltips b3-tooltips__se"
          aria-label="智能分析长文本大纲与篇幅，自动插入分页线"
          @click="$emit('aiAutoSplit')"
        >
          <SlidesIcon name="sparkles" />
          <span>智能分页</span>
        </button>

        <!-- 清除分页 -->
        <button
          v-if="isFeatureEnabled('smartSplit') && isFeatureEnabled('aiScript')"
          class="spm-btn-action spm-btn-danger b3-tooltips b3-tooltips__sw"
          aria-label="一键清除当前文档中的所有幻灯片分页线（需二次确认）"
          :disabled="isBatchProcessing"
          @click="$emit('clearDividers')"
        >
          <SlidesIcon name="trash" />
          <span>清除分页</span>
        </button>

        <!-- 智能设置动效 -->
        <button
          v-if="isFeatureEnabled('smartAnimation')"
          class="spm-btn-action b3-tooltips b3-tooltips__se"
          aria-label="自动为正文各页标题及首块之外的后续内容块配置顺延 (+1) 逐步呈现动效"
          :disabled="isBatchProcessing"
          @click="$emit('autoAnimate')"
        >
          <SlidesIcon name="step" />
          <span>智能动效</span>
        </button>

        <!-- 清除动效 -->
        <button
          v-if="isFeatureEnabled('smartAnimation')"
          class="spm-btn-action spm-btn-danger b3-tooltips b3-tooltips__sw"
          aria-label="清除所有页面内容块的逐步显现与入场微动效配置（需二次确认）"
          :disabled="isBatchProcessing"
          @click="$emit('clearAnimations')"
        >
          <SlidesIcon name="trash" />
          <span>清除动效</span>
        </button>

        <!-- 增加讲稿块（识别规范化已有候选块 + 为缺少讲稿页新增默认块） -->
        <button
          v-if="isFeatureEnabled('speakerNotesBlocks')"
          class="spm-btn-action b3-tooltips b3-tooltips__se"
          aria-label="识别已有候选讲稿并为空白页新增默认讲稿块（不会重复添加）"
          :disabled="isBatchProcessing"
          @click="$emit('addOrIdentifyNotes')"
        >
          <SlidesIcon name="notes" />
          <span>增加讲稿块</span>
        </button>

        <!-- 清除讲稿块 -->
        <button
          v-if="isFeatureEnabled('speakerNotesBlocks')"
          class="spm-btn-action spm-btn-danger b3-tooltips b3-tooltips__sw"
          aria-label="物理删除文档中所有页面的全部讲稿备注块（需二次确认）"
          :disabled="isBatchProcessing"
          @click="$emit('clearNotes')"
        >
          <SlidesIcon name="trash" />
          <span>清除讲稿块</span>
        </button>

        <button
          v-if="isFeatureEnabled('exportHtml')"
          class="spm-btn-action b3-tooltips b3-tooltips__se"
          aria-label="打包导出离线单文件 HTML 幻灯片"
          @click="$emit('exportHtml')"
        >
          <SlidesIcon name="export-html" />
          <span>导出 HTML</span>
        </button>

        <button
          v-if="isFeatureEnabled('exportPdf')"
          class="spm-btn-action b3-tooltips b3-tooltips__sw"
          aria-label="打印生成 16:9 高清演示 PDF 讲义"
          @click="$emit('exportPdf')"
        >
          <SlidesIcon name="export-pdf" />
          <span>导出 PDF</span>
        </button>
      </div>
    </div>

    <!-- 高级设置（默认折叠，需手动点击展开） -->
    <div class="spm-advanced-menu" :class="{ 'is-expanded': isAdvancedExpanded }">
      <button
        type="button"
        class="spm-advanced-toggle b3-tooltips b3-tooltips__nw"
        :aria-expanded="isAdvancedExpanded"
        :aria-label="isAdvancedExpanded ? '点击收起高级设置' : '点击展开本地伺服、标题规整、AI提词等高级设置'"
        @click="isAdvancedExpanded = !isAdvancedExpanded"
      >
        <span class="spm-advanced-toggle-label">
          <SlidesIcon name="settings" class="spm-advanced-settings-icon" />
          <span class="spm-advanced-title">高级设置</span>
          <span class="spm-advanced-pill">伺服 / 规整 / AI</span>
        </span>
        <span class="spm-advanced-toggle-action">
          <span class="spm-advanced-state-text">{{ isAdvancedExpanded ? '收起' : '展开' }}</span>
          <SlidesIcon name="chevron-right" class="spm-advanced-chevron" />
        </span>
      </button>

      <div v-if="isAdvancedExpanded" class="spm-advanced-content">
        <!-- 本地网络伺服预览 (Web Serve) -->
        <div class="spm-card-control">
          <div class="spm-control-header">
            <div class="spm-control-title-group">
              <div
                class="spm-control-title b3-tooltips b3-tooltips__se"
                aria-label="点击文档/块链接以 Webview 抽屉呈现，支持外跳"
              >
                <SlidesIcon name="external-link" />
                <span>本地网络伺服预览</span>
              </div>
            </div>
            <label
              class="spm-switch b3-tooltips b3-tooltips__w"
              :aria-label="globalSettings.enableWebServeJump ? '关闭本地网络伺服预览' : '开启本地网络伺服预览'"
            >
              <input
                type="checkbox"
                :checked="globalSettings.enableWebServeJump"
                @change="onToggleWebServe(($event.target as HTMLInputElement).checked)"
              />
              <span class="spm-switch-slider"></span>
            </label>
          </div>
          <div v-if="globalSettings.enableWebServeJump" class="spm-control-body" style="margin-top: 8px;">
            <input
              :value="globalSettings.webServeUrl"
              class="spm-input"
              placeholder="http://127.0.0.1:6806"
              spellcheck="false"
              @keydown.stop
              @keyup.stop
              @input="onWebServeUrlInput(($event.target as HTMLInputElement).value)"
              @change="onWebServeUrlChange(($event.target as HTMLInputElement).value)"
            />
          </div>
        </div>

        <!-- 规范化特定标题大小 (Normalize Heading Sizes) -->
        <div class="spm-card-control">
          <div class="spm-control-header">
            <div class="spm-control-title-group">
              <div
                class="spm-control-title b3-tooltips b3-tooltips__se"
                aria-label="除封面外页首标题按 H2、多栏内首标题按 H3 大小展示"
              >
                <SlidesIcon name="type" />
                <span>固定页面标题大小</span>
              </div>
            </div>
            <label
              class="spm-switch b3-tooltips b3-tooltips__w"
              :aria-label="globalSettings.normalizeHeadingSizes ? '关闭固定页面标题大小' : '开启固定页面标题大小'"
            >
              <input
                type="checkbox"
                :checked="globalSettings.normalizeHeadingSizes"
                @change="onToggleNormalizeHeadings(($event.target as HTMLInputElement).checked)"
              />
              <span class="spm-switch-slider"></span>
            </label>
          </div>
        </div>

        <!-- 列表前缀标记 (List Markers) -->
        <div class="spm-card-control">
          <div class="spm-control-header">
            <div class="spm-control-title-group">
              <div
                class="spm-control-title b3-tooltips b3-tooltips__se"
                aria-label="分别控制正文中无序列表圆点与有序列表数字序号的呈现"
              >
                <SlidesIcon name="list" />
                <span>列表前缀标记</span>
              </div>
            </div>
          </div>
          <div class="spm-list-markers-toggles" style="display: flex; gap: 8px; margin-top: 8px;">
            <div
              class="spm-marker-toggle-item"
              style="flex: 1; display: flex; align-items: center; justify-content: space-between; padding: 6px 10px; background: var(--b3-theme-surface); border: 1px solid var(--b3-border-color); border-radius: 4px;"
            >
              <span style="font-size: 12px; color: var(--b3-theme-on-surface);">无序圆点</span>
              <label
                class="spm-switch b3-tooltips b3-tooltips__w"
                :aria-label="globalSettings.showUnorderedListMarkers ? '关闭无序列表圆点显示' : '开启无序列表圆点显示'"
              >
                <input
                  type="checkbox"
                  :checked="globalSettings.showUnorderedListMarkers"
                  @change="onToggleUnorderedMarkers(($event.target as HTMLInputElement).checked)"
                />
                <span class="spm-switch-slider"></span>
              </label>
            </div>
            <div
              class="spm-marker-toggle-item"
              style="flex: 1; display: flex; align-items: center; justify-content: space-between; padding: 6px 10px; background: var(--b3-theme-surface); border: 1px solid var(--b3-border-color); border-radius: 4px;"
            >
              <span style="font-size: 12px; color: var(--b3-theme-on-surface);">有序序号</span>
              <label
                class="spm-switch b3-tooltips b3-tooltips__w"
                :aria-label="globalSettings.showOrderedListMarkers ? '关闭有序列表序号显示' : '开启有序列表序号显示'"
              >
                <input
                  type="checkbox"
                  :checked="globalSettings.showOrderedListMarkers"
                  @change="onToggleOrderedMarkers(($event.target as HTMLInputElement).checked)"
                />
                <span class="spm-switch-slider"></span>
              </label>
            </div>
          </div>
        </div>

        <!-- 动态背景编辑态节能开关（P1-4） -->
        <div v-if="isFeatureEnabled('bgMotion')" class="spm-card-control">
          <div class="spm-control-header">
            <div class="spm-control-title-group">
              <div
                class="spm-control-title b3-tooltips b3-tooltips__se"
                aria-label="非全屏分屏编辑且预览窗口失焦时自动暂停极光/颗粒/飘雪/地网循环动画，降低笔记本功耗"
              >
                <SlidesIcon name="sparkles" />
                <span>编辑态暂停动态背景</span>
              </div>
            </div>
            <label
              class="spm-switch b3-tooltips b3-tooltips__w"
              :aria-label="globalSettings.pauseBgMotionOnEdit ? '关闭编辑态暂停动态背景' : '开启编辑态暂停动态背景'"
            >
              <input
                type="checkbox"
                :checked="globalSettings.pauseBgMotionOnEdit"
                @change="onTogglePauseBgMotion(($event.target as HTMLInputElement).checked)"
              />
              <span class="spm-switch-slider"></span>
            </label>
          </div>
        </div>

        <!-- 离线 HTML 导出嵌入遥控客户端开关（P2-1） -->
        <div v-if="isFeatureEnabled('remote')" class="spm-card-control">
          <div class="spm-control-header">
            <div class="spm-control-title-group">
              <div
                class="spm-control-title b3-tooltips b3-tooltips__se"
                aria-label="开启后导出的单文件离线 HTML 内嵌 M 键手机遥控配对客户端；高安全离线归档场景可关闭"
              >
                <SlidesIcon name="smartphone" />
                <span>HTML 导出嵌入遥控器</span>
              </div>
            </div>
            <label
              class="spm-switch b3-tooltips b3-tooltips__w"
              :aria-label="globalSettings.enableRemoteInHtmlExport ? '关闭离线 HTML 内嵌遥控客户端' : '开启离线 HTML 内嵌遥控客户端'"
            >
              <input
                type="checkbox"
                :checked="globalSettings.enableRemoteInHtmlExport"
                @change="onToggleRemoteHtmlExport(($event.target as HTMLInputElement).checked)"
              />
              <span class="spm-switch-slider"></span>
            </label>
          </div>
        </div>

        <!-- AI 演讲提词服务配置 (AI Service Config) -->
        <div class="spm-card-control">
          <div class="spm-control-header">
            <div class="spm-control-title-group">
              <div
                class="spm-control-title b3-tooltips b3-tooltips__se"
                aria-label="提炼演讲口播提词卡，支持 API 旋钮接管调度"
              >
                <SlidesIcon name="sparkles" />
                <span>AI 演讲提词服务</span>
              </div>
            </div>
            <button
              type="button"
              class="spm-btn-icon b3-tooltips b3-tooltips__w"
              aria-label="打开完整设置弹窗"
              @click="openSettingsDialog"
            >
              <SlidesIcon name="settings" />
            </button>
          </div>

          <!-- 接管状态横幅 -->
          <div
            v-if="managedAiConfig"
            class="api-switch-managed-tip"
            style="margin-top: 8px; background-color: var(--b3-theme-primary-light, rgba(63, 81, 181, 0.08)); border: 1px solid var(--b3-theme-primary, rgba(63, 81, 181, 0.2)); border-radius: 6px; padding: 8px 10px; font-size: 11px; line-height: 1.4; color: var(--b3-theme-on-background);"
          >
            💡 通用 AI API 已由 <strong>API 旋钮 (siyuan-api-switch)</strong> 接管 (Profile: {{ managedAiConfig.profileName || '未命名' }})。相关输入框已置灰只读。
          </div>

          <!-- 紧凑表单 -->
          <div class="spm-control-body" style="margin-top: 8px; display: flex; flex-direction: column; gap: 6px;">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
              <span style="font-size: 12px; min-width: 60px; color: var(--b3-theme-on-surface);">模型:</span>
              <input
                :value="managedAiConfig ? managedAiConfig.model : globalSettings.aiConfig.model"
                class="spm-input"
                :disabled="Boolean(managedAiConfig)"
                placeholder="例如 deepseek-chat"
                @change="onAiModelChange(($event.target as HTMLInputElement).value)"
              />
            </div>

            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
              <span style="font-size: 12px; min-width: 60px; color: var(--b3-theme-on-surface);">Base URL:</span>
              <input
                :value="managedAiConfig ? managedAiConfig.baseUrl : globalSettings.aiConfig.baseUrl"
                class="spm-input"
                :disabled="Boolean(managedAiConfig)"
                placeholder="https://api.openai.com/v1"
                @change="onAiBaseUrlChange(($event.target as HTMLInputElement).value)"
              />
            </div>

            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
              <span style="font-size: 12px; min-width: 60px; color: var(--b3-theme-on-surface);">API Key:</span>
              <input
                :value="managedAiConfig ? managedAiConfig.apiKey : globalSettings.aiConfig.apiKey"
                type="password"
                class="spm-input"
                :disabled="Boolean(managedAiConfig)"
                placeholder="sk-..."
                @change="onAiApiKeyChange(($event.target as HTMLInputElement).value)"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { inject, ref } from 'vue'
import SlidesIcon from '@/ui/components/SlidesIcon.vue'
import TransitionSelector from '@/ui/components/TransitionSelector.vue'
import {
  globalSettingsState,
  managedAiConfigState,
} from '@/settings'
import { isFeatureEnabled } from '@/feature-flags/feature-flags'
import { themeOptions, presetBackgrounds } from '@/ui/components/doc-inspector-options'
import { useDocSettings } from '@/ui/components/useDocSettings'

const props = defineProps<{
  docTheme: string
  docBackground?: string
  docAspectRatio: string
  docDefaultTransition: string
  docSpacing?: string
  docStagger?: string
  docBgMotion?: string
  docCardStyle?: string
  isBatchProcessing?: boolean
  currentDocId?: string
}>()

const emit = defineEmits<{
  (e: 'update:docTheme', val: string): void
  (e: 'update:docBackground', val: string): void
  (e: 'update:docAspectRatio', val: string): void
  (e: 'update:docDefaultTransition', val: string): void
  (e: 'update:docSpacing', val: string): void
  (e: 'update:docStagger', val: string): void
  (e: 'update:docBgMotion', val: string): void
  (e: 'update:docCardStyle', val: string): void
  (e: 'openBottomPreview'): void
  (e: 'openPresenter'): void
  (e: 'addOrIdentifyNotes'): void
  (e: 'clearNotes'): void
  (e: 'autoAnimate'): void
  (e: 'clearAnimations'): void
  (e: 'aiAutoSplit'): void
  (e: 'clearDividers'): void
  (e: 'exportHtml'): void
  (e: 'exportPdf'): void
  (e: 'openSetting'): void
}>()

const plugin = inject<any>('plugin')
const globalSettings = globalSettingsState
const managedAiConfig = managedAiConfigState
const isAdvancedExpanded = ref(false)

// 全局配置领域逻辑收口（RF-038）：AI 字段写入、显示开关与 web serve 开关委托 useDocSettings
const { updateAiField, toggleDisplaySetting, toggleWebServe, toggleRemoteHtmlExport, updateWebServeUrl } = useDocSettings(plugin, () => props?.currentDocId)

function openSettingsDialog() {
  emit('openSetting')
}

function onAiModelChange(val: string) {
  return updateAiField('model', val)
}

function onAiBaseUrlChange(val: string) {
  return updateAiField('baseUrl', val)
}

function onAiApiKeyChange(val: string) {
  return updateAiField('apiKey', val)
}

function onToggleWebServe(enabled: boolean) {
  return toggleWebServe(enabled)
}

function onToggleNormalizeHeadings(enabled: boolean) {
  return toggleDisplaySetting('normalizeHeadingSizes', enabled)
}

function onToggleUnorderedMarkers(enabled: boolean) {
  return toggleDisplaySetting('showUnorderedListMarkers', enabled)
}

function onToggleOrderedMarkers(enabled: boolean) {
  return toggleDisplaySetting('showOrderedListMarkers', enabled)
}

function onTogglePauseBgMotion(enabled: boolean) {
  return toggleDisplaySetting('pauseBgMotionOnEdit', enabled)
}

function onToggleRemoteHtmlExport(enabled: boolean) {
  return toggleRemoteHtmlExport(enabled)
}

function onWebServeUrlInput(val: string) {
  return updateWebServeUrl(val, false)
}

function onWebServeUrlChange(val: string) {
  return updateWebServeUrl(val, true)
}

function getBgPreviewStyle(bgValue: string): Record<string, string> {
  const bg = (bgValue || '').trim()
  if (!bg) {
    return {
      background: 'linear-gradient(135deg, #f8fafc 50%, #090d16 50%)',
    }
  }
  if (/^(?:https?:\/\/|\/|data:|assets\/|\.\/assets\/)/i.test(bg)) {
    const normalized = bg.startsWith('assets/')
      ? `/${bg}`
      : bg.startsWith('./assets/')
        ? bg.slice(1)
        : bg
    return {
      backgroundImage: `url("${normalized}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    }
  }
  return { background: bg }
}
</script>
