<template>
  <div>
    <!-- 页面级交错入场（Stagger）：页面内入场动效块按 DOM 顺序自动错峰依次呈现 -->
    <div class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="页面内带入场动效的块按 DOM 顺序自动错峰依次入场，无需逐块手动设置延迟"
          >
            <SlidesIcon name="sparkles" />
            <span>交错入场</span>
          </div>
        </div>
      </div>
      <div class="spm-segmented-group">
        <button
          class="spm-segmented-item"
          :class="{ active: !pageStagger }"
          @click="$emit('update:pageStagger', '')"
        >
          关闭
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: pageStagger === 'auto' || pageStagger === '100' }"
          @click="$emit('update:pageStagger', 'auto')"
        >
          自动
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: pageStagger === '150' }"
          @click="$emit('update:pageStagger', '150')"
        >
          150ms
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: pageStagger === '200' }"
          @click="$emit('update:pageStagger', '200')"
        >
          200ms
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: pageStagger === '300' }"
          @click="$emit('update:pageStagger', '300')"
        >
          300ms
        </button>
      </div>
      <div style="font-size: 10.5px; opacity: 0.6; line-height: 1.35; margin-top: 6px;">
        自动 = 每块错峰 100ms 依次入场；块上显式设置的「触发延迟」优先于自动交错
      </div>
    </div>

    <!-- 动态背景（P1-2）：在静态背景之上叠加可选动态层（极光/颗粒/飘雪/地网），Ken Burns 仅对背景图生效 -->
    <div v-if="isBgMotionEnabled" class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="为静态背景叠加动态氛围层：极光光晕 / 胶片颗粒 / 飘雪粒子 / 透视地网；Ken Burns 慢推拉仅在页面背景为图片时生效"
          >
            <SlidesIcon name="sparkles" />
            <span>动态背景</span>
          </div>
        </div>
      </div>
      <div class="spm-segmented-group">
        <button
          class="spm-segmented-item"
          :class="{ active: !pageBgMotion }"
          @click="$emit('update:pageBgMotion', '')"
        >
          关闭
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: pageBgMotion === 'aurora' }"
          @click="$emit('update:pageBgMotion', 'aurora')"
        >
          极光
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: pageBgMotion === 'grain' }"
          @click="$emit('update:pageBgMotion', 'grain')"
        >
          颗粒
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: pageBgMotion === 'snow' }"
          @click="$emit('update:pageBgMotion', 'snow')"
        >
          飘雪
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: pageBgMotion === 'grid-flow' }"
          @click="$emit('update:pageBgMotion', 'grid-flow')"
        >
          地网
        </button>
      </div>
      <div class="spm-segmented-group" style="margin-top: 6px;">
        <button
          class="spm-segmented-item"
          :class="{ active: !pageBgKenburns }"
          @click="$emit('update:pageBgKenburns', '')"
        >
          推拉关
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: pageBgKenburns === 'in' }"
          @click="$emit('update:pageBgKenburns', 'in')"
        >
          缓慢放大
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: pageBgKenburns === 'out' }"
          @click="$emit('update:pageBgKenburns', 'out')"
        >
          缓慢缩小
        </button>
      </div>
      <div style="font-size: 10.5px; opacity: 0.6; line-height: 1.35; margin-top: 6px;">
        极光/颗粒/飘雪/地网为常驻循环动画；背景推拉仅对「页面背景为图片」的页面生效，24s 缓速往返
      </div>
    </div>

    <!-- 3D 鼠标视差（P2-1）：指针位置驱动整页微旋转，触屏设备与 reduced-motion 自动禁用 -->
    <div v-if="isParallaxEnabled" class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="鼠标指针位置驱动当前页整体 3D 微旋转（rAF 节流 + lerp 平滑）；转场期间自动暂停，触屏设备与系统减弱动态效果时自动禁用"
          >
            <SlidesIcon name="motion" />
            <span>3D 鼠标视差</span>
          </div>
        </div>
      </div>
      <div class="spm-segmented-group">
        <button
          class="spm-segmented-item"
          :class="{ active: !pageParallax }"
          @click="$emit('update:pageParallax', '')"
        >
          关闭
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: pageParallax === 'on' || pageParallax === '1' }"
          @click="$emit('update:pageParallax', 'on')"
        >
          开启
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: pageParallax === '3' }"
          @click="$emit('update:pageParallax', '3')"
        >
          中
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: pageParallax === '6' }"
          @click="$emit('update:pageParallax', '6')"
        >
          强
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: pageParallax === '10' }"
          @click="$emit('update:pageParallax', '10')"
        >
          最强
        </button>
      </div>
      <div style="font-size: 10.5px; opacity: 0.6; line-height: 1.35; margin-top: 6px;">
        「开启」为默认视角系数（±1.5°），中/强/最强逐档放大；翻页后自动归零复位
      </div>
    </div>

    <!-- 卡片风格（P2-2）：玻璃拟态卡片样式，限定卡片类块（fact 卡/clover 象限/列表卡片项） -->
    <div v-if="isCardStyleEnabled" class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="卡片类块应用半透明底色与毛玻璃模糊（backdrop-filter）：fact 数据卡、clover 象限与列表卡片项；aurora 主题默认开启，可经此覆盖"
          >
            <SlidesIcon name="sparkles" />
            <span>卡片风格</span>
          </div>
        </div>
      </div>
      <div class="spm-segmented-group">
        <button
          class="spm-segmented-item"
          :class="{ active: !pageCardStyle }"
          @click="$emit('update:pageCardStyle', '')"
        >
          跟随主题
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: pageCardStyle === 'glass' }"
          @click="$emit('update:pageCardStyle', 'glass')"
        >
          玻璃拟态
        </button>
        <button
          class="spm-segmented-item"
          :class="{ active: pageCardStyle === 'none' }"
          @click="$emit('update:pageCardStyle', 'none')"
        >
          关闭
        </button>
      </div>
      <div style="font-size: 10.5px; opacity: 0.6; line-height: 1.35; margin-top: 6px;">
        「跟随主题」由主题决定（aurora 默认玻璃拟态）；PDF/打印与截图导出自动退化为半透明底色
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SlidesIcon from '@/ui/components/SlidesIcon.vue'
import { isFeatureEnabled } from '@/feature-flags/feature-flags'

/**
 * 页面动效配置卡组（自 PageInspectorSection 拆分，RF-039）
 * 交错入场 / 动态背景 + Ken Burns / 3D 鼠标视差 / 玻璃拟态卡片风格，
 * 各卡可见性由构建期开关控制（关闭时属性不进模型，UI 入口隐藏）。
 */

defineProps<{
  pageStagger?: string
  pageBgMotion?: string
  pageBgKenburns?: string
  pageParallax?: string
  pageCardStyle?: string
}>()

defineEmits<{
  (e: 'update:pageStagger', val: string): void
  (e: 'update:pageBgMotion', val: string): void
  (e: 'update:pageBgKenburns', val: string): void
  (e: 'update:pageParallax', val: string): void
  (e: 'update:pageCardStyle', val: string): void
}>()

// P1-2 动态背景分区可见性由构建期开关控制
const isBgMotionEnabled = computed(() => isFeatureEnabled('bgMotion'))

// P2-1 3D 鼠标视差分区可见性由构建期开关控制
const isParallaxEnabled = computed(() => isFeatureEnabled('parallax'))

// P2-2 玻璃拟态卡片风格分区可见性由构建期开关控制
const isCardStyleEnabled = computed(() => isFeatureEnabled('cardStyle'))
</script>
