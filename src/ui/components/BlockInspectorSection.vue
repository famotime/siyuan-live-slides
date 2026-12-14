<template>
  <div class="spm-section spm-section--block">
    <!-- 分区 A：元素排版 -->
    <div v-if="hasLayoutControls" class="spm-section-header">
      <span>元素排版</span>
    </div>

    <!-- A1. 多栏布局插槽 (Slot) - 排版核心项置顶 -->
    <div v-if="isMultiColsLayout || elemSlot" class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            :aria-label="slotControlDesc"
          >
            <SlidesIcon name="columns" />
            <span>{{ slotControlTitle }}</span>
          </div>
        </div>
      </div>
      <div class="spm-segmented-group">
        <button
          v-for="item in availableSlots"
          :key="item.value"
          class="spm-segmented-item"
          :class="{ active: isSlotActive(item.value) }"
          @click="$emit('update:elemSlot', item.value)"
        >
          {{ item.label }}
        </button>
      </div>
    </div>

    <!-- A2~A4. 超级块列宽、图片角色与视频播放设置（RF-053 拆分为 BlockMediaLayoutCards） -->
    <BlockMediaLayoutCards
      :is-super-block="isSuperBlock"
      :detected-sb-info="detectedSbInfo"
      :is-image="isImage"
      :image-role="imageRole"
      :is-video="isVideo"
      :video-controls="videoControls"
      :video-autoplay="videoAutoplay"
      :video-loop="videoLoop"
      :video-muted="videoMuted"
      @apply-super-block-layout="$emit('applySuperBlockLayout', $event)"
      @apply-super-block-ratio="$emit('applySuperBlockRatio', $event)"
      @update:image-role="$emit('update:imageRole', $event)"
      @toggle-video-controls="$emit('toggleVideoControls')"
      @toggle-video-autoplay="$emit('toggleVideoAutoplay')"
      @toggle-video-loop="$emit('toggleVideoLoop')"
      @toggle-video-muted="$emit('toggleVideoMuted')"
    />

    <!-- 分区 B：元素动效 -->
    <div class="spm-section-header" :style="hasLayoutControls ? 'margin-top: 6px;' : ''">
      <span>元素动效</span>
    </div>

    <!-- B1. 逐步出现 (v-click) -->
    <div class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="放映时按步长逐个呈现"
          >
            <SlidesIcon name="step" />
            <span>逐步呈现</span>
          </div>
        </div>
        <!-- 现代化微型开关 -->
        <label class="spm-switch b3-tooltips b3-tooltips__w" :aria-label="elemClick ? '关闭逐步呈现' : '开启逐步呈现 (+1)'">
          <input
            type="checkbox"
            :checked="Boolean(elemClick)"
            @change="$emit('toggleElemClick')"
          />
          <span class="spm-switch-slider"></span>
        </label>
      </div>

      <!-- 步长细化选择器 -->
      <div v-if="elemClick" class="spm-quick-chips">
        <button
          v-for="step in ['+1', '1', '2', 'hide']"
          :key="step"
          class="spm-chip"
          :class="{ active: elemClick === step }"
          @click="$emit('update:elemClick', step)"
        >
          {{ step === '+1' ? '顺延 (+1)' : step === 'hide' ? '隐藏' : '第 ' + step + ' 步' }}
        </button>
      </div>

      <!-- 继承状态指示器：未开启独立开关时，提示跟随整栏出现 -->
      <div
        v-else-if="parentElemClick"
        class="spm-inherit-tip"
        style="margin-top: 6px; padding: 4px 8px; background: rgba(var(--b3-theme-primary-rgb, 59, 130, 246), 0.08); border-radius: 4px; font-size: 11px; opacity: 0.85; display: flex; align-items: center; gap: 4px;"
      >
        <SlidesIcon name="check" />
        <span>未单独开启逐步呈现：当前跟随整栏同时出现</span>
      </div>
    </div>

    <!-- 2. 动效与视觉强调 (Motion & Visual Emphasis) -->
    <div v-if="hasAnyMotionFeatureEnabled" class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="为当前块添加平滑位移与渐入动画"
          >
            <SlidesIcon name="motion" />
            <span>动效与视觉强调</span>
          </div>
        </div>
        <label class="spm-switch b3-tooltips b3-tooltips__w" :aria-label="hasAnyMotion ? '关闭动效' : '开启动效'">
          <input
            type="checkbox"
            :checked="hasAnyMotion"
            @change="toggleAllMotion"
          />
          <span class="spm-switch-slider"></span>
        </label>
      </div>

      <template v-if="hasAnyMotion">
        <!-- 1. 动效即时试播舞台 (跨 Tab 统一置顶常驻，固定高度 52px 舞台视口，杜绝跳动) -->
        <div class="spm-motion-stage-card">
          <div class="spm-motion-stage-header">
            <div class="spm-stage-title-wrap">
              <span class="spm-stage-title">即时试播</span>
              <span class="spm-stage-badge">{{ activeMotionSummaryBadge }}</span>
            </div>
            <button
              type="button"
              class="spm-btn-stage-replay b3-tooltips b3-tooltips__s"
              :aria-label="'重新播放' + activeTabTitle"
              @click="replayLiveStage"
            >
              <SlidesIcon name="play" />
              <span>重播</span>
            </button>
          </div>

          <div class="spm-motion-stage-viewport">
            <!-- A. 入场过渡舞台 -->
            <div
              v-if="activeAnimTab === 'entrance' && isEntranceEnabled"
              :key="'ent-' + stagePlayKey"
              class="spm-motion-stage-sample"
              :class="['stage-motion-' + currentPreset]"
              :style="entranceStageStyle"
            >
              <div class="spm-sample-header-bar">
                <span class="spm-sample-dot"></span>
                <span class="spm-sample-title-line"></span>
              </div>
              <div class="spm-sample-text-line"></div>
              <div class="spm-sample-text-line short"></div>
            </div>

            <!-- B. 持续强调舞台 (Pulse, Float, Shimmer) -->
            <div
              v-else-if="activeAnimTab === 'emphasis' && hasEmphasisEffects"
              :key="'emp-' + stagePlayKey"
              class="spm-motion-stage-sample"
              :class="['stage-emphasis-' + (currentAnimType || 'pulse')]"
              :style="emphasisStageStyle"
            >
              <div class="spm-sample-header-bar">
                <span class="spm-sample-dot"></span>
                <span class="spm-sample-title-line"></span>
              </div>
              <div class="spm-sample-text-line"></div>
              <div class="spm-sample-text-line short"></div>
            </div>

            <!-- C. 文本动效舞台 (CountUp, Typewriter) -->
            <div
              v-else-if="activeAnimTab === 'text' && hasTextEffects"
              :key="'txt-' + stagePlayKey"
              class="spm-stage-text-viewport"
            >
              <!-- 数字滚动 -->
              <div v-if="currentAnimType === 'countup'" class="spm-stage-countup-display">
                <span v-if="countUpProps.prefix" class="spm-countup-prefix">{{ countUpProps.prefix }}</span>
                <span class="spm-countup-num">{{ currentStageCountUpValue }}</span>
                <span v-if="countUpProps.suffix" class="spm-countup-suffix">{{ countUpProps.suffix }}</span>
              </div>
              <!-- 终端打字机 -->
              <div v-else-if="currentAnimType === 'typewriter'" class="spm-stage-typewriter-display">
                <span class="spm-typewriter-code-tag">&gt;&nbsp;</span>
                <span class="spm-typewriter-text">{{ currentStageTypewriterText }}</span>
                <span class="spm-typewriter-cursor">|</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 2. Tab 切换 (入场 / 强调 / 文本) - 仅在有多个可用动效分类时显示 -->
        <div v-if="showTabSwitch" class="spm-segmented-group" style="margin-bottom: 8px;">
          <button
            v-if="isEntranceEnabled"
            class="spm-segmented-item"
            :class="{ active: activeAnimTab === 'entrance' }"
            @click="switchAnimTab('entrance')"
          >
            入场过渡
          </button>
          <button
            v-if="hasEmphasisEffects"
            class="spm-segmented-item"
            :class="{ active: activeAnimTab === 'emphasis' }"
            @click="switchAnimTab('emphasis')"
          >
            持续强调
          </button>
          <button
            v-if="hasTextEffects"
            class="spm-segmented-item"
            :class="{ active: activeAnimTab === 'text' }"
            @click="switchAnimTab('text')"
          >
            文本动效
          </button>
        </div>

        <!-- 1. 入场过渡 (Entrance) -->
        <div v-if="activeAnimTab === 'entrance' && isEntranceEnabled" class="spm-tab-panel-fade">
          <MotionSelector
            :model-value="currentPreset"
            :duration="currentDuration"
            :delay="currentDelay"
            :hide-header="true"
            @change="handleMotionChange"
          />

          <!-- P2-3 CSS Motion Path：元素沿路径运动（路径叠加在入场预设之上，随入场动画同时播放） -->
          <div v-if="isMotionPathEnabled" class="spm-card-control" style="margin-top: 8px;">
            <div class="spm-control-title-group" style="margin-bottom: 6px;">
              <div
                class="spm-control-title b3-tooltips b3-tooltips__se"
                aria-label="元素块沿 SVG 路径位移入场：路径叠加在上方入场预设动画之上，时长复用入场耗时；非法路径自动回退常规入场"
              >
                <span>路径运动 (Motion Path)</span>
              </div>
            </div>
            <div class="spm-quick-chips" style="margin-bottom: 6px;">
              <button
                v-for="preset in motionPathPresets"
                :key="preset.path"
                class="spm-chip"
                :class="{ active: currentMotionPath === preset.path }"
                :title="preset.path"
                @click="updateMotionPath(preset.path)"
              >
                {{ preset.label }}
              </button>
              <button
                v-if="currentMotionPath"
                class="spm-chip"
                @click="updateMotionPath('')"
              >
                清除
              </button>
            </div>
            <input
              class="b3-text-field"
              style="width: 100%; font-size: 12px; font-family: monospace;"
              placeholder="SVG 路径，如 M0,0 C100,0 100,100 200,100"
              :value="currentMotionPath"
              @change="updateMotionPath(($event.target as HTMLInputElement).value)"
            />
            <div style="font-size: 10.5px; opacity: 0.6; line-height: 1.35; margin-top: 6px;">
              坐标为相对块起点的偏移；路径经持久化写入入场动效 JSON，仅放映端生效
            </div>
          </div>
        </div>

        <!-- 2. 持续强调 (Emphasis: Pulse, Float, Shimmer) -->
        <div v-else-if="activeAnimTab === 'emphasis' && hasEmphasisEffects" class="spm-emphasis-panel spm-tab-panel-fade">
          <!-- 可视化微动效网格 (Visual Motion Grid 3列等宽) -->
          <div class="spm-motion-grid spm-motion-grid--cols-3">
            <div
              v-for="item in EMPHASIS_PRESETS"
              v-show="isEffectEnabled(item.name)"
              :key="item.name"
              class="spm-motion-item b3-tooltips b3-tooltips__s"
              :class="{ active: currentAnimType === item.name }"
              :aria-label="item.label + '：' + item.desc"
              @click="setEmphasisType(item.name)"
            >
              <div class="spm-motion-mini-stage">
                <div class="spm-motion-mini-elem" :class="'mini-anim-emphasis-' + item.name"></div>
              </div>
              <span class="spm-motion-item-label">{{ item.label }}</span>
            </div>
          </div>

          <!-- 持续时长微调 (紧凑 3 选项)；P2-4 跑马灯为无缝循环滚动，特化更长周期档位 -->
          <div style="margin-top: 8px; display: flex; align-items: center; justify-content: space-between;">
            <span style="font-size: 11px; opacity: 0.8;">{{ currentAnimType === 'marquee' ? '循环周期' : '循环时长' }}</span>
            <div class="spm-quick-chips" style="margin: 0;">
              <template v-if="currentAnimType === 'marquee'">
                <button
                  v-for="d in MARQUEE_DURATION_OPTIONS"
                  :key="d"
                  class="spm-chip"
                  :class="{ active: currentAnimDuration === d }"
                  @click="setAnimDuration(d)"
                >
                  {{ (d / 1000).toFixed(0) }}s
                </button>
              </template>
              <template v-else>
                <button
                  v-for="opt in EMPHASIS_DURATION_OPTIONS"
                  :key="opt.value"
                  class="spm-chip"
                  :class="{ active: currentAnimDuration === opt.value }"
                  @click="setAnimDuration(opt.value)"
                >
                  {{ opt.label }}
                </button>
              </template>
            </div>
          </div>
        </div>

        <!-- 3. 文本动效 (Text: CountUp, Typewriter) -->
        <div v-else-if="activeAnimTab === 'text' && hasTextEffects" class="spm-text-anim-panel spm-tab-panel-fade">
          <!-- 可视化微动效网格 (Visual Motion Grid 2列等宽) -->
          <div class="spm-motion-grid spm-motion-grid--cols-2" style="margin-bottom: 8px;">
            <div
              v-for="item in TEXT_PRESETS"
              v-show="isEffectEnabled(item.name)"
              :key="item.name"
              class="spm-motion-item b3-tooltips b3-tooltips__s"
              :class="{ active: currentAnimType === item.name }"
              :aria-label="item.label + '：' + item.desc"
              @click="setTextAnimType(item.name)"
            >
              <div class="spm-motion-mini-stage">
                <div v-if="item.name === 'countup'" class="mini-text-countup-wrap">
                  <span class="mini-countup-num">99</span>
                </div>
                <div v-else-if="item.name === 'typewriter'" class="mini-text-typewriter-wrap">
                  <span class="mini-typewriter-dots">abc</span>
                  <span class="mini-typewriter-cursor">|</span>
                </div>
                <div v-else-if="item.name === 'odo'" class="mini-text-odo-wrap">
                  <span class="mini-odo-digits">42</span>
                </div>
              </div>
              <span class="spm-motion-item-label">{{ item.label }}</span>
            </div>
          </div>

          <!-- CountUp 参数配置 -->
          <div v-if="currentAnimType === 'countup'" class="spm-countup-config" style="background: rgba(125,125,125,0.06); padding: 8px; border-radius: 6px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <span style="font-size: 11px; font-weight: 500;">数字参数设置</span>
              <button
                class="spm-chip b3-tooltips b3-tooltips__sw"
                aria-label="从当前块文本中自动提取数字与前后缀"
                style="font-size: 10px; padding: 2px 6px;"
                @click="autoExtractFromContent"
              >
                从正文提取
              </button>
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; font-size: 11px;">
              <div>
                <span style="opacity: 0.7;">目标数值 (To)</span>
                <input
                  type="number"
                  class="spm-input"
                  style="margin-top: 2px;"
                  :value="countUpProps.to"
                  @input="updateCountUpField('to', Number(($event.target as HTMLInputElement).value))"
                />
              </div>
              <div>
                <span style="opacity: 0.7;">起始数值 (From)</span>
                <input
                  type="number"
                  class="spm-input"
                  style="margin-top: 2px;"
                  :value="countUpProps.from"
                  @input="updateCountUpField('from', Number(($event.target as HTMLInputElement).value))"
                />
              </div>
              <div>
                <span style="opacity: 0.7;">前缀 (Prefix)</span>
                <input
                  class="spm-input"
                  style="margin-top: 2px;"
                  placeholder="如 ¥ 或 $"
                  :value="countUpProps.prefix"
                  @input="updateCountUpField('prefix', ($event.target as HTMLInputElement).value)"
                />
              </div>
              <div>
                <span style="opacity: 0.7;">后缀 (Suffix)</span>
                <input
                  class="spm-input"
                  style="margin-top: 2px;"
                  placeholder="如 % 或 ms"
                  :value="countUpProps.suffix"
                  @input="updateCountUpField('suffix', ($event.target as HTMLInputElement).value)"
                />
              </div>
              <div>
                <span style="opacity: 0.7;">小数位数</span>
                <input
                  type="number"
                  min="0"
                  max="4"
                  class="spm-input"
                  style="margin-top: 2px;"
                  :value="countUpProps.decimals"
                  @input="updateCountUpField('decimals', Number(($event.target as HTMLInputElement).value))"
                />
              </div>
              <div>
                <span style="opacity: 0.7;">持续耗时</span>
                <div class="spm-quick-chips" style="margin-top: 2px;">
                  <button
                    v-for="d in COUNTUP_DURATION_OPTIONS"
                    :key="d"
                    class="spm-chip"
                    :class="{ active: countUpProps.duration === d }"
                    @click="updateCountUpField('duration', d)"
                  >
                    {{ (d / 1000).toFixed(1) }}s
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Typewriter 参数配置 -->
          <div v-else-if="currentAnimType === 'typewriter'" class="spm-typewriter-config" style="background: rgba(125,125,125,0.06); padding: 8px; border-radius: 6px;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span style="font-size: 11px; opacity: 0.8;">打字总耗时</span>
              <div class="spm-quick-chips" style="margin: 0;">
                <button
                  v-for="d in TYPEWRITER_DURATION_OPTIONS"
                  :key="d"
                  class="spm-chip"
                  :class="{ active: currentAnimDuration === d }"
                  @click="setAnimDuration(d)"
                >
                  {{ (d / 1000).toFixed(1) }}s
                </button>
              </div>
            </div>
          </div>

          <!-- P2-4 Odo 翻牌滚轮参数配置（速度面板对齐 countup 持续耗时手法） -->
          <div v-else-if="currentAnimType === 'odo'" class="spm-odo-config" style="background: rgba(125,125,125,0.06); padding: 8px; border-radius: 6px;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span style="font-size: 11px; opacity: 0.8;">滚动总耗时</span>
              <div class="spm-quick-chips" style="margin: 0;">
                <button
                  v-for="d in ODO_DURATION_OPTIONS"
                  :key="d"
                  class="spm-chip"
                  :class="{ active: currentAnimDuration === d }"
                  @click="setAnimDuration(d)"
                >
                  {{ (d / 1000).toFixed(1) }}s
                </button>
              </div>
            </div>
            <div style="font-size: 10.5px; opacity: 0.6; line-height: 1.35; margin-top: 6px;">
              目标文本取自块内容：数字位逐位翻滚到位（左侧数字滚最久），汉字与符号直接淡入
            </div>
          </div>
        </div>
      </template>
    </div>

    <!-- 3. 代码块配置合并卡片（行号开关 + 限高 + 逐行聚光） -->
    <BlockCodeOptionsCards
      :is-code-block="isCodeBlock"
      :elem-max-height="elemMaxHeight"
      :elem-shiki-lines="elemShikiLines"
      :code-line-numbers="codeLineNumbers"
      @update:elem-max-height="$emit('update:elemMaxHeight', $event)"
      @update:elem-shiki-lines="$emit('update:elemShikiLines', $event)"
      @toggle-code-line-numbers="$emit('toggleCodeLineNumbers')"
    />

    <!-- 4. 紧凑快捷操作 2x2 网格 -->
    <div class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <span class="spm-control-title">快捷操作</span>
        </div>
      </div>
      <div class="spm-action-grid">
        <button
          class="spm-btn-action b3-tooltips b3-tooltips__se"
          aria-label="在当前块上方插入幻灯片分页线 (---)"
          @click="$emit('insertDividerBefore')"
        >
          <SlidesIcon name="insert-above" />
          <span>上方分页</span>
        </button>

        <button
          class="spm-btn-action b3-tooltips b3-tooltips__sw"
          aria-label="在当前块下方插入幻灯片分页线 (---)"
          @click="$emit('insertDividerAfter')"
        >
          <SlidesIcon name="insert-below" />
          <span>下方分页</span>
        </button>

        <button
          class="spm-btn-action b3-tooltips b3-tooltips__se"
          :class="{ 'spm-btn-action--active': Boolean(isNote) }"
          :aria-label="isNote ? '取消当前块的演示讲稿备注' : '将当前块设为演示讲稿备注'"
          @click="$emit('toggleNote')"
        >
          <SlidesIcon name="presenter" />
          <span>{{ isNote ? '取消备注' : '设为备注' }}</span>
        </button>

        <button
          class="spm-btn-action spm-btn-danger b3-tooltips b3-tooltips__sw"
          :class="{ 'is-disabled': !hasBlockAttrs }"
          :disabled="!hasBlockAttrs"
          :aria-label="hasBlockAttrs ? '一键移除本块所有 custom-slides 演示属性' : '当前块无演示属性'"
          @click="$emit('clearBlockAttrs')"
        >
          <SlidesIcon name="broom" />
          <span>清除属性</span>
        </button>

        <button
          class="spm-btn-action b3-tooltips b3-tooltips__s"
          style="grid-column: 1 / -1;"
          :class="{ 'is-disabled': !canConvertToSuperBlock }"
          :disabled="!canConvertToSuperBlock"
          :aria-label="canConvertToSuperBlock ? '将当前选中的多个块或列表项合并为横向超级块' : '请在编辑区选中多个块，或选中一个列表/列表项'"
          @mousedown.prevent
          @click="$emit('convertToSuperBlock')"
        >
          <SlidesIcon name="columns" />
          <span>转为超级块</span>
        </button>
      </div>
    </div>

    <!-- 5. 元素高级设置（默认折叠，需手动点击展开） -->
    <div class="spm-advanced-menu" :class="{ 'is-expanded': isBlockAdvancedExpanded }">
      <button
        type="button"
        class="spm-advanced-toggle b3-tooltips b3-tooltips__nw"
        :aria-expanded="isBlockAdvancedExpanded"
        :aria-label="isBlockAdvancedExpanded ? '点击收起高级设置' : '点击展开元素对齐等高级设置'"
        @click="isBlockAdvancedExpanded = !isBlockAdvancedExpanded"
      >
        <span class="spm-advanced-toggle-label">
          <SlidesIcon name="settings" class="spm-advanced-settings-icon" />
          <span class="spm-advanced-title">高级设置</span>
          <span class="spm-advanced-pill">{{ alignBadgeLabel }}</span>
        </span>
        <span class="spm-advanced-toggle-action">
          <span class="spm-advanced-state-text">{{ isBlockAdvancedExpanded ? '收起' : '展开' }}</span>
          <SlidesIcon name="chevron-right" class="spm-advanced-chevron" />
        </span>
      </button>

      <div v-if="isBlockAdvancedExpanded" class="spm-advanced-content">
        <div class="spm-card-control">
          <div class="spm-control-header">
            <div class="spm-control-title-group">
              <div
                class="spm-control-title b3-tooltips b3-tooltips__se"
                aria-label="独立覆写当前元素在幻灯片中的水平对齐方式"
              >
                <SlidesIcon name="align-left" />
                <span>对齐方式</span>
              </div>
            </div>
          </div>
          <div class="spm-segmented-group">
            <button
              v-for="item in ALIGN_OPTIONS"
              :key="item.value || 'default'"
              type="button"
              class="spm-segmented-item"
              :class="{ active: (elemAlign || '') === item.value }"
              @click="$emit('update:elemAlign', item.value)"
            >
              <SlidesIcon v-if="item.icon" :name="item.icon" />
              <span>{{ item.label }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import SlidesIcon from '@/ui/components/SlidesIcon.vue'
import MotionSelector from '@/ui/components/MotionSelector.vue'
import BlockMediaLayoutCards from '@/ui/components/BlockMediaLayoutCards.vue'
import BlockCodeOptionsCards from '@/ui/components/BlockCodeOptionsCards.vue'
import {
  EMPHASIS_PRESETS,
  TEXT_PRESETS,
  EMPHASIS_DURATION_OPTIONS,
  MARQUEE_DURATION_OPTIONS,
  COUNTUP_DURATION_OPTIONS,
  TYPEWRITER_DURATION_OPTIONS,
  ODO_DURATION_OPTIONS,
} from '@/ui/components/motion-presets'
import { useBlockMotionSection } from '@/ui/components/useBlockMotionSection'
import { useBlockSlotSection } from '@/ui/components/useBlockSlotSection'

const props = defineProps<{
  elemClick: string
  elemMotion: string
  elemMotionPath?: string
  elemAnim?: string
  elemAnimProps?: string
  activeBlockContent?: string
  elemSlot: string
  elemAlign?: string
  elemShikiLines: string
  elemMaxHeight?: string
  codeLineNumbers?: boolean
  isCodeBlock: boolean
  isImage?: boolean
  isVideo?: boolean
  videoAutoplay?: boolean
  videoLoop?: boolean
  videoMuted?: boolean
  videoControls?: boolean
  hasBlockAttrs: boolean
  isNote?: boolean
  imageRole?: string
  currentSlideLayout?: string
  currentSlideLayoutRatio?: string
  currentSlideHeader?: boolean | string
  isSuperBlock?: boolean
  parentElemClick?: string
  parentContainerSlot?: string
  parentContainerId?: string
  detectedSbInfo?: {
    hasSuperBlock: boolean
    colCount: number
    ratio: string
    isCustomWidth: boolean
    recommendedLayout: string
  } | null
  canConvertToSuperBlock?: boolean
}>()

// 多栏插槽领域逻辑抽离：版式判定、分栏数探测与插槽清单由 useBlockSlotSection 提供
const {
  effectiveLayout,
  isMultiColsLayout,
  hasLayoutControls,
  detectedColumnsCount,
  slotControlTitle,
  slotControlDesc,
  availableSlots,
  isSlotActive,
} = useBlockSlotSection({
  elemSlot: () => props.elemSlot,
  currentSlideLayout: () => props.currentSlideLayout,
  currentSlideLayoutRatio: () => props.currentSlideLayoutRatio,
  currentSlideHeader: () => props.currentSlideHeader,
  isSuperBlock: () => props.isSuperBlock,
  isImage: () => props.isImage,
  imageRole: () => props.imageRole,
  isVideo: () => props.isVideo,
  isCodeBlock: () => props.isCodeBlock,
  detectedSbInfo: () => props.detectedSbInfo,
})

const emit = defineEmits<{
  (e: 'toggleNote'): void
  (e: 'toggleElemClick'): void
  (e: 'update:elemClick', val: string): void
  (e: 'update:elemMotion', val: string): void
  (e: 'update:elemAnim', val: string, propsJson?: string): void
  (e: 'update:elemSlot', val: string): void
  (e: 'update:elemAlign', val: string): void
  (e: 'update:elemShikiLines', val: string): void
  (e: 'update:elemMaxHeight', val: string): void
  (e: 'toggleCodeLineNumbers'): void
  (e: 'applySuperBlockLayout', info: any): void
  (e: 'applySuperBlockRatio', ratio: string): void
  (e: 'insertDividerBefore'): void
  (e: 'insertDividerAfter'): void
  (e: 'setTwoColsContrast'): void
  (e: 'clearBlockAttrs'): void
  (e: 'convertToSuperBlock'): void
  (e: 'update:imageRole', val: string): void
  (e: 'toggleVideoAutoplay'): void
  (e: 'toggleVideoLoop'): void
  (e: 'toggleVideoMuted'): void
  (e: 'toggleVideoControls'): void
}>()

// 动效领域逻辑抽离：入场/强调/文本动效解析、变更与试播舞台统一由 useBlockMotionSection 提供
const {
  localPreset,
  currentPreset,
  currentDuration,
  currentDelay,
  isEntranceEnabled,
  isAdvAnimEnabled,
  hasEmphasisEffects,
  hasTextEffects,
  hasAnyMotionFeatureEnabled,
  showTabSwitch,
  isEffectEnabled,
  currentAnimType,
  currentAnimDuration,
  activeAnimTab,
  hasAnyMotion,
  toggleAllMotion,
  switchAnimTab,
  setEmphasisType,
  setTextAnimType,
  setAnimDuration,
  countUpProps,
  updateCountUpField,
  autoExtractFromContent,
  stagePlayKey,
  currentStageCountUpValue,
  currentStageTypewriterText,
  activeTabTitle,
  activeMotionSummaryBadge,
  entranceStageStyle,
  emphasisStageStyle,
  replayLiveStage,
  handleMotionChange,
  // P2-3 CSS Motion Path
  isMotionPathEnabled,
  currentMotionPath,
  updateMotionPath,
  motionPathPresets,
} = useBlockMotionSection(
  {
    elemMotion: () => props.elemMotion,
    elemMotionPath: () => props.elemMotionPath,
    elemAnim: () => props.elemAnim,
    elemAnimProps: () => props.elemAnimProps,
    activeBlockContent: () => props.activeBlockContent,
  },
  emit,
)

const isBlockAdvancedExpanded = ref(false)
const ALIGN_OPTIONS = [
  { value: '', label: '默认', icon: '' },
  { value: 'left', label: '居左', icon: 'align-left' },
  { value: 'center', label: '居中', icon: 'align-center' },
  { value: 'right', label: '居右', icon: 'align-right' },
] as const

const alignBadgeLabel = computed(() => {
  const cur = (props.elemAlign || '').trim().toLowerCase()
  if (cur === 'left') return '居左'
  if (cur === 'center') return '居中'
  if (cur === 'right') return '居右'
  return '对齐方式'
})
</script>

