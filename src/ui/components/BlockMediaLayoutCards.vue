<template>
  <!-- A2. 超级块专属：列宽比例与布局一键同步 -->
  <div v-if="isSuperBlock || detectedSbInfo?.hasSuperBlock" class="spm-card-control" style="border-left: 3px solid var(--b3-theme-primary);">
    <div class="spm-control-header">
      <div class="spm-control-title-group">
        <div
          class="spm-control-title b3-tooltips b3-tooltips__se"
          aria-label="读取思源超级块列宽并一键同步到幻灯片分栏"
        >
          <SlidesIcon name="ratio" />
          <span>超级块列宽与布局</span>
        </div>
      </div>
    </div>

    <div style="background: var(--b3-theme-surface); border: 1px solid var(--b3-theme-surface-lighter); border-radius: 6px; padding: 10px; margin-bottom: 8px;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
        <div style="font-size: 12px; font-weight: 500; display: flex; align-items: center; gap: 4px;">
          <SlidesIcon name="ratio" />
          <span v-if="detectedSbInfo?.isCustomWidth">已识别自定义列宽比例</span>
          <span v-else>识别到 {{ detectedSbInfo?.colCount || 2 }} 列超级块分栏</span>
        </div>
        <code style="background: rgba(var(--b3-theme-primary-rgb, 59, 130, 246), 0.16); color: var(--b3-theme-primary); border: 1px solid rgba(var(--b3-theme-primary-rgb, 59, 130, 246), 0.3); padding: 2px 6px; border-radius: 4px; font-weight: bold; font-size: 12px;">
          {{ detectedSbInfo?.ratio || '1:1' }}
        </code>
      </div>
      <div style="font-size: 11px; opacity: 0.75; line-height: 1.4;">
        {{ detectedSbInfo?.isCustomWidth ? '检测到已调节子块宽度，可一键应用为当前页分栏比例。' : '当前超级块子列为思源默认均宽，可在思源中拖动调节或直接应用。' }}
      </div>
    </div>

    <div class="spm-action-grid">
      <button
        class="spm-btn-action b3-tooltips b3-tooltips__se"
        aria-label="一键将当前页版式切换为对应双栏/三栏，并写入此列宽比例"
        style="background: rgba(var(--b3-theme-primary-rgb, 59, 130, 246), 0.16); color: var(--b3-theme-primary); font-weight: 500; border: 1px solid rgba(var(--b3-theme-primary-rgb, 59, 130, 246), 0.3);"
        @click="$emit('applySuperBlockLayout', detectedSbInfo)"
      >
        <SlidesIcon name="sparkles" />
        <span>应用版式与比例</span>
      </button>
      <button
        class="spm-btn-action b3-tooltips b3-tooltips__sw"
        aria-label="仅将提取的比值写入当前页的分栏比例属性"
        @click="$emit('applySuperBlockRatio', detectedSbInfo?.ratio || '1:1')"
      >
        <SlidesIcon name="check" />
        <span>应用比例 ({{ detectedSbInfo?.ratio || '1:1' }})</span>
      </button>
    </div>
  </div>

  <!-- A3. 演示图片角色与排版 (Role & Layout) - 仅对图片元素或已打标块显示 -->
  <div v-if="isImage || Boolean(imageRole)" class="spm-card-control">
    <div class="spm-control-header">
      <div class="spm-control-title-group">
        <div
          class="spm-control-title b3-tooltips b3-tooltips__se"
          aria-label="设为幻灯片背景图或图文分栏配图"
        >
          <SlidesIcon name="image" />
          <span>图片角色与分栏</span>
        </div>
      </div>
    </div>
    <div class="spm-quick-chips">
      <button
        v-for="role in IMAGE_ROLE_OPTIONS"
        :key="role.value || '__normal__'"
        class="spm-chip"
        :class="{ active: (imageRole || '') === role.value }"
        @click="$emit('update:imageRole', role.value)"
      >
        <SlidesIcon v-if="role.icon" :name="role.icon" />
        <span>{{ role.label }}</span>
      </button>
    </div>
  </div>

  <!-- A4. 视频播放设置 (Video Playback) - 仅对视频元素显示 -->
  <div v-if="isVideo" class="spm-card-control">
    <div class="spm-control-header">
      <div class="spm-control-title-group">
        <div
          class="spm-control-title b3-tooltips b3-tooltips__se"
          aria-label="配置播放器控制条、自动播放与循环"
        >
          <SlidesIcon name="video" />
          <span>视频播放设置</span>
        </div>
      </div>
    </div>
    <div class="spm-video-settings-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px;">
      <div class="spm-toggle-item" style="display: flex; align-items: center; justify-content: space-between; padding: 4px 6px; background: rgba(125,125,125,0.06); border-radius: 4px;">
        <span style="font-size: 11px; display: inline-flex; align-items: center; gap: 4px;"><SlidesIcon name="sliders" /> 控制条</span>
        <label class="spm-switch b3-tooltips b3-tooltips__se" :aria-label="videoControls ? '关闭控制条' : '开启控制条'">
          <input type="checkbox" :checked="Boolean(videoControls)" @change="$emit('toggleVideoControls')" />
          <span class="spm-switch-slider"></span>
        </label>
      </div>
      <div class="spm-toggle-item" style="display: flex; align-items: center; justify-content: space-between; padding: 4px 6px; background: rgba(125,125,125,0.06); border-radius: 4px;">
        <span style="font-size: 11px; display: inline-flex; align-items: center; gap: 4px;"><SlidesIcon name="video" /> 自动播放</span>
        <label class="spm-switch b3-tooltips b3-tooltips__sw" :aria-label="videoAutoplay ? '关闭自动播放' : '开启自动播放'">
          <input type="checkbox" :checked="Boolean(videoAutoplay)" @change="$emit('toggleVideoAutoplay')" />
          <span class="spm-switch-slider"></span>
        </label>
      </div>
      <div class="spm-toggle-item" style="display: flex; align-items: center; justify-content: space-between; padding: 4px 6px; background: rgba(125,125,125,0.06); border-radius: 4px;">
        <span style="font-size: 11px; display: inline-flex; align-items: center; gap: 4px;"><SlidesIcon name="repeat" /> 循环播放</span>
        <label class="spm-switch b3-tooltips b3-tooltips__se" :aria-label="videoLoop ? '关闭循环播放' : '开启循环播放'">
          <input type="checkbox" :checked="Boolean(videoLoop)" @change="$emit('toggleVideoLoop')" />
          <span class="spm-switch-slider"></span>
        </label>
      </div>
      <div class="spm-toggle-item" style="display: flex; align-items: center; justify-content: space-between; padding: 4px 6px; background: rgba(125,125,125,0.06); border-radius: 4px;">
        <span style="font-size: 11px; display: inline-flex; align-items: center; gap: 4px;"><SlidesIcon name="volume-x" /> 静音播放</span>
        <label class="spm-switch b3-tooltips b3-tooltips__sw" :aria-label="videoMuted ? '关闭静音' : '开启静音'">
          <input type="checkbox" :checked="Boolean(videoMuted)" @change="$emit('toggleVideoMuted')" />
          <span class="spm-switch-slider"></span>
        </label>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import SlidesIcon from '@/ui/components/SlidesIcon.vue'

defineProps<{
  isSuperBlock?: boolean
  detectedSbInfo?: {
    hasSuperBlock: boolean
    colCount: number
    ratio: string
    isCustomWidth: boolean
    recommendedLayout: string
  } | null
  isImage?: boolean
  imageRole?: string
  isVideo?: boolean
  videoControls?: boolean
  videoAutoplay?: boolean
  videoLoop?: boolean
  videoMuted?: boolean
}>()

defineEmits<{
  (e: 'applySuperBlockLayout', info: any): void
  (e: 'applySuperBlockRatio', ratio: string): void
  (e: 'update:imageRole', val: string): void
  (e: 'toggleVideoControls'): void
  (e: 'toggleVideoAutoplay'): void
  (e: 'toggleVideoLoop'): void
  (e: 'toggleVideoMuted'): void
}>()

const IMAGE_ROLE_OPTIONS = [
  { value: '', label: '普通内容', icon: '' },
  { value: 'background', label: '背景图', icon: 'image' },
  { value: 'image-left', label: '图左', icon: 'image-left' },
  { value: 'image-right', label: '图右', icon: 'image-right' },
] as const
</script>
