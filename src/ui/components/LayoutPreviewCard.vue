<template>
  <!-- 版式悬停示例卡片：迷你 mockup + 名称 + 描述，与原文字 tooltip 融合为一个整体浮现。
       Teleport 到 body 以 fixed 定位，与面板文档流/滚动区域完全解耦，保证界面稳定不被撑动 -->
  <Teleport to="body">
    <div
      v-if="hoverLayout"
      ref="cardEl"
      class="spm-layout-preview-card"
      :class="{ 'is-ready': cardReady }"
      :style="cardStyle"
    >
      <div class="spm-lp-stage">
        <!-- 标准：标题在上，内容流式 -->
        <div v-if="hoverLayout === 'default'" class="spm-lp-col spm-lp-default">
          <div class="spm-lp-bar spm-lp-bar--accent spm-lp-w45 spm-lp-h7"></div>
          <div class="spm-lp-default__rule"></div>
          <div class="spm-lp-bar spm-lp-w90"></div>
          <div class="spm-lp-bar spm-lp-w75"></div>
          <div class="spm-lp-bar spm-lp-w60"></div>
        </div>
        <!-- 多栏：通栏标题 + 3 栏 -->
        <div v-else-if="hoverLayout === 'cols-header'" class="spm-lp-col spm-lp-cols-wrap">
          <div class="spm-lp-bar spm-lp-bar--accent spm-lp-w55 spm-lp-h6"></div>
          <div class="spm-lp-cols3">
            <div class="spm-lp-card spm-lp-mini-col">
              <div class="spm-lp-bar spm-lp-w70 spm-lp-bar--sub"></div>
              <div class="spm-lp-bar spm-lp-w90"></div>
              <div class="spm-lp-bar spm-lp-w65"></div>
            </div>
            <div class="spm-lp-card spm-lp-mini-col">
              <div class="spm-lp-bar spm-lp-w65 spm-lp-bar--sub"></div>
              <div class="spm-lp-bar spm-lp-w90"></div>
              <div class="spm-lp-bar spm-lp-w75"></div>
            </div>
            <div class="spm-lp-card spm-lp-mini-col">
              <div class="spm-lp-bar spm-lp-w75 spm-lp-bar--sub"></div>
              <div class="spm-lp-bar spm-lp-w85"></div>
              <div class="spm-lp-bar spm-lp-w60"></div>
            </div>
          </div>
        </div>
        <!-- 四叶草：2x2 田字 -->
        <div v-else-if="hoverLayout === 'clover'" class="spm-lp-clover">
          <div v-for="i in 4" :key="i" class="spm-lp-card spm-lp-mini-col">
            <div class="spm-lp-bar spm-lp-bar--accent spm-lp-w45"></div>
            <div class="spm-lp-bar spm-lp-w80"></div>
          </div>
        </div>
        <!-- 时间线：轨道节点 + 步骤卡片 -->
        <div v-else-if="hoverLayout === 'timeline'" class="spm-lp-timeline">
          <div class="spm-lp-timeline__track">
            <i class="spm-lp-node"></i>
            <i class="spm-lp-node"></i>
            <i class="spm-lp-node"></i>
          </div>
          <div class="spm-lp-timeline__cards">
            <div v-for="i in 3" :key="i" class="spm-lp-card spm-lp-mini-col spm-lp-mini-col--center">
              <div class="spm-lp-bar spm-lp-bar--sub spm-lp-w70"></div>
              <div class="spm-lp-bar spm-lp-w85"></div>
              <div class="spm-lp-bar spm-lp-w60"></div>
            </div>
          </div>
        </div>
        <!-- 图右：左文字右全屏图 -->
        <div v-else-if="hoverLayout === 'image-right'" class="spm-lp-split">
          <div class="spm-lp-col spm-lp-text">
            <div class="spm-lp-bar spm-lp-bar--accent spm-lp-w60 spm-lp-h6"></div>
            <div class="spm-lp-bar spm-lp-w90"></div>
            <div class="spm-lp-bar spm-lp-w70"></div>
          </div>
          <div class="spm-lp-img" aria-hidden="true">
            <svg class="spm-lp-img__art" viewBox="0 0 120 100" preserveAspectRatio="xMidYMax slice">
              <circle cx="84" cy="28" r="11" fill="rgba(255,255,255,0.65)" />
              <path d="M-8 100 L28 54 L60 86 L86 58 L128 100 Z" fill="rgba(15,23,42,0.22)" />
              <path d="M10 100 L52 60 L96 100 Z" fill="rgba(15,23,42,0.16)" />
            </svg>
          </div>
        </div>
        <!-- 图左：左全屏图右文字 -->
        <div v-else-if="hoverLayout === 'image-left'" class="spm-lp-split">
          <div class="spm-lp-img" aria-hidden="true">
            <svg class="spm-lp-img__art" viewBox="0 0 120 100" preserveAspectRatio="xMidYMax slice">
              <circle cx="36" cy="28" r="11" fill="rgba(255,255,255,0.65)" />
              <path d="M-8 100 L28 54 L60 86 L86 58 L128 100 Z" fill="rgba(15,23,42,0.22)" />
              <path d="M10 100 L52 60 L96 100 Z" fill="rgba(15,23,42,0.16)" />
            </svg>
          </div>
          <div class="spm-lp-col spm-lp-text">
            <div class="spm-lp-bar spm-lp-bar--accent spm-lp-w60 spm-lp-h6"></div>
            <div class="spm-lp-bar spm-lp-w90"></div>
            <div class="spm-lp-bar spm-lp-w70"></div>
          </div>
        </div>
        <!-- 封面：全屏背景图 + 暗角遮罩 + 居中大标题 -->
        <div v-else-if="hoverLayout === 'cover'" class="spm-lp-cover">
          <svg class="spm-lp-cover__bg" viewBox="0 0 200 112" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
            <circle cx="152" cy="30" r="14" fill="rgba(255,255,255,0.32)" />
            <path d="M-10 112 L42 54 L94 90 L138 48 L210 112 Z" fill="rgba(15,23,42,0.28)" />
            <path d="M-10 112 L64 70 L122 104 L168 74 L210 112 Z" fill="rgba(15,23,42,0.22)" />
          </svg>
          <div class="spm-lp-cover__scrim" aria-hidden="true"></div>
          <div class="spm-lp-cover__content">
            <div class="spm-lp-bar spm-lp-cover__kicker spm-lp-w20"></div>
            <div class="spm-lp-bar spm-lp-cover__title spm-lp-w70 spm-lp-h9"></div>
            <div class="spm-lp-bar spm-lp-cover__sub spm-lp-w40"></div>
          </div>
        </div>
        <!-- 大字报：巨型数字 + 光晕 + 分隔线 -->
        <div v-else-if="hoverLayout === 'fact'" class="spm-lp-center spm-lp-fact">
          <div class="spm-lp-fact__glow"></div>
          <div class="spm-lp-fact__num">98%</div>
          <div class="spm-lp-fact__rule"></div>
          <div class="spm-lp-bar spm-lp-w40"></div>
        </div>
        <!-- 引言：巨型引号 + 金句 + 右对齐出处 -->
        <div v-else-if="hoverLayout === 'quote'" class="spm-lp-quote">
          <div class="spm-lp-quote__mark">“</div>
          <div class="spm-lp-bar spm-lp-w75"></div>
          <div class="spm-lp-bar spm-lp-w55"></div>
          <div class="spm-lp-quote__author">
            <span class="spm-lp-quote__dash"></span>
            <div class="spm-lp-bar spm-lp-bar--sub spm-lp-w30"></div>
          </div>
        </div>
        <!-- 介绍：圆形头像 + 履历文字 -->
        <div v-else-if="hoverLayout === 'intro'" class="spm-lp-intro">
          <div class="spm-lp-avatar" aria-hidden="true">
            <svg viewBox="0 0 24 24" class="spm-lp-avatar__svg" fill="currentColor">
              <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
            </svg>
          </div>
          <div class="spm-lp-col">
            <div class="spm-lp-bar spm-lp-bar--accent spm-lp-w50 spm-lp-h6"></div>
            <div class="spm-lp-bar spm-lp-w90"></div>
            <div class="spm-lp-bar spm-lp-w70"></div>
          </div>
        </div>
        <!-- 居中：全屏垂直水平居中 -->
        <div v-else-if="hoverLayout === 'center'" class="spm-lp-center">
          <div class="spm-lp-bar spm-lp-bar--sub spm-lp-w55 spm-lp-h7"></div>
          <div class="spm-lp-bar spm-lp-w35"></div>
        </div>
        <!-- 宣言：巨字宣言示意（跟随主题亮暗，巨字条永远高对比） -->
        <div v-else-if="hoverLayout === 'statement'" class="spm-lp-statement">
          <div class="spm-lp-statement__giant"></div>
          <div class="spm-lp-statement__foot"></div>
        </div>
        <!-- 章节页：超大序号 + 饰线 + 标题 -->
        <div v-else-if="hoverLayout === 'chapter'" class="spm-lp-chapter">
          <div class="spm-lp-chapter__no">01</div>
          <div class="spm-lp-chapter__rule"></div>
          <div class="spm-lp-bar spm-lp-bar--sub spm-lp-w45 spm-lp-h7"></div>
        </div>
        <!-- 对比：左右双栏 + VS 徽标 -->
        <div v-else-if="hoverLayout === 'versus'" class="spm-lp-versus">
          <div class="spm-lp-card spm-lp-mini-col">
            <div class="spm-lp-bar spm-lp-bar--accent spm-lp-w55"></div>
            <div class="spm-lp-bar spm-lp-w85"></div>
            <div class="spm-lp-bar spm-lp-w70"></div>
          </div>
          <div class="spm-lp-versus__mid"><span class="spm-lp-versus__badge">VS</span></div>
          <div class="spm-lp-card spm-lp-mini-col">
            <div class="spm-lp-bar spm-lp-bar--sub spm-lp-w55"></div>
            <div class="spm-lp-bar spm-lp-w85"></div>
            <div class="spm-lp-bar spm-lp-w65"></div>
          </div>
        </div>
      </div>
      <div class="spm-lp-meta">
        <div class="spm-lp-meta__name">{{ hoverLayoutInfo?.label }}</div>
        <div class="spm-lp-meta__desc">{{ hoverLayoutInfo?.desc }}</div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type { ILayoutItem } from './layout-picker-options'

defineProps<{
  hoverLayout: string | null
  hoverLayoutInfo: ILayoutItem | null
  cardReady: boolean
  cardStyle: Record<string, string>
}>()

const cardEl = ref<HTMLElement | null>(null)
defineExpose({ cardEl })
</script>

<style scoped>
/* ---------- 版式悬停示例卡片 ---------- */
.spm-layout-preview-card {
  position: fixed;
  width: 200px;
  z-index: 10000;
  padding: 6px;
  border-radius: 8px;
  border: 1px solid var(--b3-border-color, #e2e8f0);
  background: var(--b3-theme-surface, #ffffff);
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.16);
  /* 纯展示浮层，鼠标事件穿透到底下的版式项，悬停切换不受阻挡 */
  pointer-events: none;
  visibility: hidden;
}

.spm-layout-preview-card.is-ready {
  visibility: visible;
  animation: spmLpCardIn 0.16s ease;
}

@keyframes spmLpCardIn {
  from {
    opacity: 0;
    transform: translateY(4px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .spm-layout-preview-card.is-ready {
    animation: none;
  }
}

/* 16:9 迷你舞台 */
.spm-lp-stage {
  position: relative;
  aspect-ratio: 16 / 9;
  padding: 8px;
  border-radius: 6px;
  border: 1px solid var(--b3-border-color, #e2e8f0);
  background: var(--b3-theme-background, #ffffff);
  overflow: hidden;
}

.spm-lp-col {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  height: 100%;
  min-height: 0;
}

.spm-lp-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 100%;
}

.spm-lp-bar {
  height: 4px;
  border-radius: 2px;
  background: var(--b3-theme-on-surface, #94a3b8);
  opacity: 0.35;
  flex: none;
}

.spm-lp-bar--accent {
  background: var(--b3-theme-primary, #3b82f6);
  opacity: 0.85;
}

.spm-lp-bar--sub {
  background: var(--b3-theme-on-surface, #64748b);
  opacity: 0.58;
}

.spm-lp-bar--num {
  border-radius: 4px;
}

.spm-lp-bar--right {
  align-self: flex-end;
}

/* 标准：顶对齐标题 + 细分隔 + 流式正文 */
.spm-lp-default {
  justify-content: flex-start;
  padding-top: 4px;
  gap: 5px;
}

.spm-lp-default__rule {
  width: 100%;
  height: 1px;
  background: var(--b3-border-color, #e2e8f0);
  margin: 1px 0 2px;
  flex: none;
}

.spm-lp-h6 {
  height: 6px;
}

.spm-lp-h7 {
  height: 7px;
}

.spm-lp-h9 {
  height: 9px;
}

.spm-lp-h14 {
  height: 14px;
}

.spm-lp-w20 {
  width: 20%;
}

.spm-lp-w30 {
  width: 30%;
}

.spm-lp-w35 {
  width: 35%;
}

.spm-lp-w40 {
  width: 40%;
}

.spm-lp-w45 {
  width: 45%;
}

.spm-lp-w50 {
  width: 50%;
}

.spm-lp-w55 {
  width: 55%;
}

.spm-lp-w60 {
  width: 60%;
}

.spm-lp-w65 {
  width: 65%;
}

.spm-lp-w70 {
  width: 70%;
}

.spm-lp-w75 {
  width: 75%;
}

.spm-lp-w80 {
  width: 80%;
}

.spm-lp-w90 {
  width: 90%;
}

.spm-lp-card {
  min-height: 0;
  border-radius: 4px;
  border: 1px solid var(--b3-border-color, #e2e8f0);
  background: var(--b3-theme-surface, #f1f5f9);
}

.spm-lp-mini-col {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 3px;
  padding: 4px 5px;
  box-sizing: border-box;
}

.spm-lp-mini-col--center {
  align-items: center;
}

/* 多栏：通栏标题 + 3 栏 */
.spm-lp-cols-wrap {
  gap: 5px;
}

.spm-lp-cols3 {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
}

/* 四叶草：2x2 田字 */
.spm-lp-clover {
  height: 100%;
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: 1fr 1fr;
  gap: 5px;
}

/* 图文左右分栏：图片侧无缝贴边，体现全屏背景图 */
.spm-lp-split {
  position: absolute;
  inset: 0;
  display: flex;
}

.spm-lp-text {
  flex: 58 1 0%;
  height: auto;
  padding: 8px;
  box-sizing: border-box;
}

.spm-lp-img {
  position: relative;
  flex: 42 1 0%;
  overflow: hidden;
  background: linear-gradient(150deg, var(--b3-theme-primary, #3b82f6) 0%, var(--b3-theme-primary-light, rgba(59, 130, 246, 0.55)) 100%);
}

.spm-lp-img__art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}

/* 封面：全屏背景图 + 暗角遮罩 + 高对比居中标题 */
.spm-lp-cover {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: linear-gradient(145deg, color-mix(in srgb, var(--b3-theme-primary, #3b82f6) 72%, #1e293b) 0%, color-mix(in srgb, var(--b3-theme-primary, #3b82f6) 35%, #334155) 100%);
}

.spm-lp-cover__bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}

.spm-lp-cover__scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.14) 0%, rgba(15, 23, 42, 0.42) 100%);
}

.spm-lp-cover__content {
  position: relative;
  z-index: 1;
  width: 100%;
  padding: 0 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
}

.spm-lp-cover__kicker {
  background: rgba(255, 255, 255, 0.85);
  opacity: 0.9;
}

.spm-lp-cover__title {
  background: #ffffff;
  opacity: 0.96;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.3);
}

.spm-lp-cover__sub {
  background: rgba(255, 255, 255, 0.72);
  opacity: 0.85;
}

/* 时间线：渐变轨道 + 节点徽章 + 步骤卡片 */
.spm-lp-timeline {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.spm-lp-timeline__track {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 14px;
  padding: 0 12%;
  flex: none;
}

.spm-lp-timeline__track::before {
  content: "";
  position: absolute;
  left: 12%;
  right: 12%;
  top: 50%;
  height: 2px;
  transform: translateY(-50%);
  background: linear-gradient(90deg, var(--b3-theme-primary, #3b82f6), var(--b3-theme-primary-light, rgba(59, 130, 246, 0.4)));
  opacity: 0.5;
}

.spm-lp-node {
  position: relative;
  z-index: 1;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--b3-theme-primary, #3b82f6);
  box-shadow: 0 0 0 2px var(--b3-theme-background, #ffffff);
}

.spm-lp-timeline__cards {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 5px;
}

.spm-lp-timeline__cards .spm-lp-card {
  flex: 1;
}

/* 大字报：中央径向发光 + 巨型数值 + 分隔线 */
.spm-lp-fact {
  position: relative;
  gap: 4px;
}

.spm-lp-fact__glow {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 78px;
  height: 78px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: radial-gradient(circle, var(--b3-theme-primary-light, rgba(59, 130, 246, 0.35)) 0%, transparent 70%);
}

.spm-lp-fact__num {
  position: relative;
  z-index: 1;
  font-size: 26px;
  font-weight: 900;
  line-height: 1;
  letter-spacing: -0.02em;
  color: var(--b3-theme-primary, #3b82f6);
}

.spm-lp-fact__rule {
  position: relative;
  z-index: 1;
  width: 18px;
  height: 2px;
  border-radius: 1px;
  background: var(--b3-theme-primary, #3b82f6);
  opacity: 0.7;
}

/* 引言：巨型引号水印 + 双行金句 + 右对齐出处 */
.spm-lp-quote {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
}

.spm-lp-quote__mark {
  position: absolute;
  top: -4px;
  left: 4px;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 26px;
  line-height: 1;
  color: var(--b3-theme-primary, #3b82f6);
  opacity: 0.28;
}

.spm-lp-quote__author {
  align-self: flex-end;
  width: 45%;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 3px;
  margin-top: 2px;
}

.spm-lp-quote__dash {
  width: 7px;
  height: 1.5px;
  border-radius: 1px;
  background: var(--b3-theme-primary, #3b82f6);
  opacity: 0.7;
  flex: none;
}

/* 介绍：圆形头像框 + 人物剪影 */
.spm-lp-intro {
  height: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
}

.spm-lp-avatar {
  flex: none;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 2px solid var(--b3-theme-primary-light, rgba(59, 130, 246, 0.45));
  background: var(--b3-theme-surface, #f1f5f9);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  color: var(--b3-theme-primary, #3b82f6);
}

.spm-lp-avatar__svg {
  width: 22px;
  height: 22px;
  opacity: 0.55;
  transform: translateY(2px);
}

.spm-lp-intro .spm-lp-col {
  flex: 1;
  height: auto;
}

/* 宣言：跟随主题亮暗，巨字条取主题前景色保证高对比，底部强调饰块 */
.spm-lp-statement {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
}

.spm-lp-statement__giant {
  width: 65%;
  height: 10px;
  border-radius: 2px;
  background: var(--b3-theme-on-background, #1e293b);
  opacity: 0.92;
}

.spm-lp-statement__foot {
  position: absolute;
  bottom: 8px;
  left: 50%;
  transform: translateX(-50%);
  width: 26px;
  height: 3px;
  border-radius: 1px;
  background: var(--b3-theme-primary, #3b82f6);
}

/* 章节页：超大序号 + 饰线（与实际渲染一致保持居中构图） */
.spm-lp-chapter {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
}

.spm-lp-chapter__no {
  font-size: 24px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: 0.02em;
  color: var(--b3-theme-primary, #3b82f6);
  opacity: 0.9;
}

.spm-lp-chapter__rule {
  width: 26px;
  height: 2px;
  background: var(--b3-theme-primary, #3b82f6);
  opacity: 0.7;
}

/* 对比：左右双栏 + 中缝 VS 徽标 */
.spm-lp-versus {
  height: 100%;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 5px;
}

.spm-lp-versus__mid {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.spm-lp-versus__mid::before {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: linear-gradient(180deg, var(--b3-theme-primary, #3b82f6), var(--b3-theme-primary-light, rgba(59, 130, 246, 0.4)));
  opacity: 0.5;
}

.spm-lp-versus__badge {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--b3-theme-primary, #3b82f6);
  color: #ffffff;
  font-size: 7px;
  font-weight: 700;
  letter-spacing: 0.02em;
  box-shadow: 0 0 0 2px var(--b3-theme-background, #ffffff);
}

/* 卡片文字：名称 + 描述 */
.spm-lp-meta {
  padding: 6px 2px 2px;
}

.spm-lp-meta__name {
  font-size: 11px;
  font-weight: 600;
  color: var(--b3-theme-on-surface, #334155);
}

.spm-lp-meta__desc {
  margin-top: 2px;
  font-size: 10.5px;
  line-height: 1.45;
  color: var(--b3-theme-on-surface, #64748b);
  opacity: 0.85;
}
</style>
