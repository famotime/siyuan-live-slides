<template>
  <!-- 3. 代码块最大高度限制 (Max Height，仅代码块激活时可见) -->
  <div v-if="isCodeBlock" class="spm-card-control">
    <div class="spm-control-header">
      <div class="spm-control-title-group">
        <div
          class="spm-control-title b3-tooltips b3-tooltips__se"
          aria-label="超出限高自动竖向滚动，弱提示滚动条"
        >
          <SlidesIcon name="code" />
          <span>代码块限高</span>
        </div>
      </div>
    </div>
    <div class="spm-quick-chips">
      <button
        v-for="h in MAX_HEIGHT_CHIPS"
        :key="h"
        class="spm-chip"
        :class="{ active: elemMaxHeight === h || (h === '50%' && (elemMaxHeight === '50vh' || elemMaxHeight === '50%')) }"
        @click="$emit('update:elemMaxHeight', h)"
      >
        {{ h }}
      </button>
      <button
        v-if="elemMaxHeight"
        class="spm-chip spm-chip-clear"
        @click="$emit('update:elemMaxHeight', '')"
      >
        自适应
      </button>
    </div>
    <input
      :value="elemMaxHeight"
      class="spm-input"
      placeholder="自适应高度，或输入 350px、50%"
      @input="$emit('update:elemMaxHeight', ($event.target as HTMLInputElement).value)"
      @change="$emit('update:elemMaxHeight', ($event.target as HTMLInputElement).value)"
    />
  </div>

  <!-- 4. 代码逐行聚光高亮 (仅代码块激活时可见) -->
  <div v-if="isCodeBlock" class="spm-card-control">
    <div class="spm-control-header">
      <div class="spm-control-title-group">
        <div
          class="spm-control-title b3-tooltips b3-tooltips__se"
          aria-label="翻页时动态聚光高亮特定行"
        >
          <SlidesIcon name="code" />
          <span>代码逐行聚光</span>
        </div>
      </div>
    </div>
    <div class="spm-quick-chips">
      <button
        v-for="shiki in SHIKI_CHIPS"
        :key="shiki"
        class="spm-chip"
        :class="{ active: elemShikiLines === shiki }"
        @click="$emit('update:elemShikiLines', shiki)"
      >
        {{ shiki }}
      </button>
      <button
        v-if="elemShikiLines"
        class="spm-chip spm-chip-clear"
        @click="$emit('update:elemShikiLines', '')"
      >
        清空
      </button>
    </div>
    <input
      :value="elemShikiLines"
      class="spm-input"
      placeholder="自定义高亮区间，如 1-3|5|all"
      @input="$emit('update:elemShikiLines', ($event.target as HTMLInputElement).value)"
      @change="$emit('update:elemShikiLines', ($event.target as HTMLInputElement).value)"
    />
  </div>
</template>

<script setup lang="ts">
import SlidesIcon from '@/ui/components/SlidesIcon.vue'

defineProps<{
  isCodeBlock: boolean
  elemMaxHeight?: string
  elemShikiLines: string
}>()

defineEmits<{
  (e: 'update:elemMaxHeight', val: string): void
  (e: 'update:elemShikiLines', val: string): void
}>()

const MAX_HEIGHT_CHIPS = ['240px', '320px', '400px', '50%'] as const
const SHIKI_CHIPS = ['1-3', 'all', '1|2|3', '2-5'] as const
</script>
