<template>
  <!-- 代码块统一配置卡片：顶栏显示行号开关 + 下方 1:1 双列限高与逐行聚光 -->
  <div v-if="isCodeBlock" class="spm-card-control spm-code-options-card">
    <div class="spm-control-header">
      <div class="spm-control-title-group">
        <div
          class="spm-control-title b3-tooltips b3-tooltips__se"
          aria-label="配置代码块行号、最大滚动高度与逐行聚光高亮"
        >
          <SlidesIcon name="code" />
          <span>代码块配置</span>
        </div>
      </div>
      <div class="spm-code-line-number-toggle">
        <span class="spm-code-toggle-label">显示行号</span>
        <label
          class="spm-switch b3-tooltips b3-tooltips__w"
          :aria-label="codeLineNumbers !== false ? '隐藏代码块行号' : '显示代码块行号'"
        >
          <input
            type="checkbox"
            :checked="codeLineNumbers !== false"
            @change="$emit('toggleCodeLineNumbers')"
          />
          <span class="spm-switch-slider"></span>
        </label>
      </div>
    </div>

    <div class="spm-code-options-grid">
      <!-- 左列：代码块限高 -->
      <div class="spm-code-option-col">
        <div
          class="spm-code-option-title b3-tooltips b3-tooltips__se"
          aria-label="超出限高自动竖向滚动，弱提示滚动条"
        >
          <span>代码块限高</span>
        </div>
        <div class="spm-quick-chips">
          <button
            v-for="h in MAX_HEIGHT_CHIPS"
            :key="h"
            type="button"
            class="spm-chip"
            :class="{ active: elemMaxHeight === h || (h === '50%' && (elemMaxHeight === '50vh' || elemMaxHeight === '50%')) }"
            @click="$emit('update:elemMaxHeight', h)"
          >
            {{ h }}
          </button>
          <button
            v-if="elemMaxHeight"
            type="button"
            class="spm-chip spm-chip-clear"
            @click="$emit('update:elemMaxHeight', '')"
          >
            自适应
          </button>
        </div>
        <input
          :value="elemMaxHeight"
          class="spm-input"
          placeholder="350px 或 50%"
          @input="$emit('update:elemMaxHeight', ($event.target as HTMLInputElement).value)"
          @change="$emit('update:elemMaxHeight', ($event.target as HTMLInputElement).value)"
        />
      </div>

      <!-- 右列：代码逐行聚光 -->
      <div class="spm-code-option-col">
        <div
          class="spm-code-option-title b3-tooltips b3-tooltips__sw"
          aria-label="翻页时动态聚光高亮特定行"
        >
          <span>代码逐行聚光</span>
        </div>
        <div class="spm-quick-chips">
          <button
            v-for="shiki in SHIKI_CHIPS"
            :key="shiki"
            type="button"
            class="spm-chip"
            :class="{ active: elemShikiLines === shiki }"
            @click="$emit('update:elemShikiLines', shiki)"
          >
            {{ shiki }}
          </button>
          <button
            v-if="elemShikiLines"
            type="button"
            class="spm-chip spm-chip-clear"
            @click="$emit('update:elemShikiLines', '')"
          >
            清空
          </button>
        </div>
        <input
          :value="elemShikiLines"
          class="spm-input"
          placeholder="如 1-3|5|all"
          @input="$emit('update:elemShikiLines', ($event.target as HTMLInputElement).value)"
          @change="$emit('update:elemShikiLines', ($event.target as HTMLInputElement).value)"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import SlidesIcon from '@/ui/components/SlidesIcon.vue'

defineProps<{
  isCodeBlock: boolean
  elemMaxHeight?: string
  elemShikiLines: string
  codeLineNumbers?: boolean
}>()

defineEmits<{
  (e: 'update:elemMaxHeight', val: string): void
  (e: 'update:elemShikiLines', val: string): void
  (e: 'toggleCodeLineNumbers'): void
}>()

const MAX_HEIGHT_CHIPS = ['240px', '320px', '400px', '50%'] as const
const SHIKI_CHIPS = ['1-3', 'all', '1|2|3', '2-5'] as const
</script>
