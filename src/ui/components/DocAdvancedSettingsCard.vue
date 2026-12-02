<template>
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
              @change="toggleWebServe(($event.target as HTMLInputElement).checked)"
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
            @input="updateWebServeUrl(($event.target as HTMLInputElement).value, false)"
            @change="updateWebServeUrl(($event.target as HTMLInputElement).value, true)"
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
              @change="toggleDisplaySetting('normalizeHeadingSizes', ($event.target as HTMLInputElement).checked)"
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
                @change="toggleDisplaySetting('showUnorderedListMarkers', ($event.target as HTMLInputElement).checked)"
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
                @change="toggleDisplaySetting('showOrderedListMarkers', ($event.target as HTMLInputElement).checked)"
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
              @change="toggleDisplaySetting('pauseBgMotionOnEdit', ($event.target as HTMLInputElement).checked)"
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
              @change="toggleRemoteHtmlExport(($event.target as HTMLInputElement).checked)"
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
            @click="emit('openSetting')"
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
</template>

<script setup lang="ts">
import { inject, ref } from 'vue'
import SlidesIcon from '@/ui/components/SlidesIcon.vue'
import { globalSettingsState, managedAiConfigState } from '@/settings'
import { isFeatureEnabled } from '@/feature-flags/feature-flags'
import { useDocSettings } from '@/ui/components/useDocSettings'

const props = defineProps<{
  currentDocId?: string
}>()

const emit = defineEmits<{
  (e: 'openSetting'): void
}>()

const plugin = inject<any>('plugin')
const globalSettings = globalSettingsState
const managedAiConfig = managedAiConfigState
const isAdvancedExpanded = ref(false)

const {
  updateAiField,
  toggleDisplaySetting,
  toggleWebServe,
  toggleRemoteHtmlExport,
  updateWebServeUrl,
} = useDocSettings(plugin, () => props?.currentDocId)

function onAiModelChange(val: string) {
  return updateAiField('model', val)
}

function onAiBaseUrlChange(val: string) {
  return updateAiField('baseUrl', val)
}

function onAiApiKeyChange(val: string) {
  return updateAiField('apiKey', val)
}
</script>
