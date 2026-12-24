<script setup lang="ts">
import { computed } from "vue";
import { NCard, NForm, NFormItem, NSwitch, NInputNumber, NSelect, NSlider } from "naive-ui";
import { store, actions } from "../store";

const s = computed(() => store.data?.settings);
const viewOptions = [
  { label: "任务", value: 0 },
  { label: "日历", value: 1 },
  { label: "甘特", value: 2 },
  { label: "流水线", value: 3 },
  { label: "统计", value: 4 },
  { label: "人员", value: 5 },
];
</script>

<template>
  <div class="wrap">
    <NCard title="常规" size="small" :bordered="false">
      <NForm label-placement="left" label-width="120">
        <NFormItem label="默认视图">
          <NSelect
            :value="s?.default_view"
            :options="viewOptions"
            @update:value="(v) => actions.setSettings({ default_view: v })"
          />
        </NFormItem>
        <NFormItem label="深色主题">
          <NSwitch
            :value="s?.dark"
            @update:value="(v) => actions.setDark(v)"
          />
        </NFormItem>
        <NFormItem label="流畅模式（关阴影动画）">
          <NSwitch
            :value="s?.smooth_mode"
            @update:value="(v) => actions.setSettings({ smooth_mode: v })"
          />
        </NFormItem>
        <NFormItem label="启用流水线看板">
          <NSwitch
            :value="s?.pipeline_enabled"
            @update:value="(v) => actions.setSettings({ pipeline_enabled: v })"
          />
        </NFormItem>
      </NForm>
    </NCard>

    <NCard title="显示" size="small" :bordered="false">
      <NForm label-placement="left" label-width="140">
        <NFormItem label="甘特条标题截断字数">
          <NInputNumber
            :value="s?.bar_title_chars"
            :min="2"
            :max="40"
            @update:value="(v) => actions.setSettings({ bar_title_chars: v })"
          />
        </NFormItem>
        <NFormItem label="日历每格最大条数">
          <NInputNumber
            :value="s?.calendar_cell_max"
            :min="1"
            :max="10"
            @update:value="(v) => actions.setSettings({ calendar_cell_max: v })"
          />
        </NFormItem>
        <NFormItem label="标签每行显示数">
          <NInputNumber
            :value="s?.tags_per_row"
            :min="1"
            :max="12"
            @update:value="(v) => actions.setSettings({ tags_per_row: v })"
          />
        </NFormItem>
      </NForm>
    </NCard>

    <NCard title="回收站" size="small" :bordered="false">
      <NForm label-placement="left" label-width="140">
        <NFormItem label="保留天数">
          <NInputNumber
            :value="s?.trash_keep_days"
            :min="1"
            :max="365"
            @update:value="(v) => actions.setSettings({ trash_keep_days: v })"
          />
        </NFormItem>
        <NFormItem label="条数上限">
          <NInputNumber
            :value="s?.trash_keep_count"
            :min="10"
            :max="1000"
            @update:value="(v) => actions.setSettings({ trash_keep_count: v })"
          />
        </NFormItem>
      </NForm>
    </NCard>

    <NCard title="系统与通知" size="small" :bordered="false">
      <NForm label-placement="left" label-width="140">
        <NFormItem label="开机自启">
          <NSwitch
            :value="s?.autostart"
            @update:value="(v) => actions.setSettings({ autostart: v })"
          />
        </NFormItem>
        <NFormItem label="关闭窗口最小化到托盘">
          <NSwitch
            :value="s?.close_to_taskbar"
            @update:value="(v) => actions.setSettings({ close_to_taskbar: v })"
          />
        </NFormItem>
        <NFormItem label="每日摘要通知">
          <NSwitch
            :value="s?.daily_digest"
            @update:value="(v) => actions.setSettings({ daily_digest: v })"
          />
        </NFormItem>
        <NFormItem label="跟催宽限天数">
          <NInputNumber
            :value="s?.chase_grace_days"
            :min="0"
            :max="30"
            @update:value="(v) => actions.setSettings({ chase_grace_days: v })"
          />
        </NFormItem>
      </NForm>
    </NCard>
  </div>
</template>

<style scoped>
.wrap {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 12px;
}
</style>
