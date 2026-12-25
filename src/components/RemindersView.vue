<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import { Bell } from "@lucide/vue";
import { Button } from "@/components/ui/button";
import { store, actions } from "../store";
import { notifyDigest, localDayKey } from "../system";
import type { Reminder, ReminderKind, Digest } from "../types";

const reminders = ref<Reminder[]>([]);
const dig = ref<Digest | null>(null);
const loading = ref(true);
const pushing = ref(false);
const pushMsg = ref("");

const KIND_META: Record<ReminderKind, { label: string; color: string }> = {
  AwaitingMe: { label: "等我验收", color: "var(--warn)" },
  Chase: { label: "该催了", color: "var(--violet)" },
  Overdue: { label: "已逾期", color: "var(--danger)" },
  Today: { label: "今天", color: "var(--brand)" },
  Upcoming: { label: "未来 7 天", color: "var(--success)" },
};

async function load(silent = false) {
  if (!silent) loading.value = true;
  const per = store.data?.settings?.reminder_per_group ?? 4;
  try {
    const [r, d] = await Promise.all([actions.fetchReminders(per), actions.fetchDigest()]);
    reminders.value = r;
    dig.value = d;
  } finally {
    loading.value = false;
  }
}
onMounted(() => load());
// 任务 / 设置变化后轻刷新（保留当前列表，避免整页闪成「加载中」）。
watch(() => store.data, () => load(true));

async function pushDigest() {
  if (pushing.value) return;
  pushing.value = true;
  pushMsg.value = "";
  try {
    await load(true);
    const d = dig.value;
    if (!d) { pushMsg.value = "摘要尚未就绪，请稍后重试"; return; }
    const res = await notifyDigest(d);
    if (res === "sent") await actions.markDigest(localDayKey());
    pushMsg.value = res === "sent"
      ? "已推送每日摘要通知"
      : "系统通知未授权或当前环境不支持（浏览器预览需允许通知，桌面端请在系统设置中允许）";
  } catch (e) {
    pushMsg.value = "推送失败：" + e;
  } finally {
    pushing.value = false;
  }
}

const groups = computed(() => {
  const order: ReminderKind[] = ["AwaitingMe", "Chase", "Overdue", "Today", "Upcoming"];
  const m = new Map<ReminderKind, Reminder[]>();
  for (const r of reminders.value) {
    if (!m.has(r.kind)) m.set(r.kind, []);
    m.get(r.kind)!.push(r);
  }
  return order.filter((k) => m.has(k)).map((k) => ({ kind: k, items: m.get(k)! }));
});
const fmtDue = (ts: number) => {
  if (!ts) return "无截止";
  const d = new Date(ts * 1000);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
</script>

<template>
  <div class="rv">
    <div class="rhead">
      <div class="rhead-l">
        <div class="rtitle">提醒中心</div>
        <div class="rsub">汇总逾期、待验收、该催、今天与近 7 天任务；数据变化后自动刷新</div>
      </div>
      <div class="rhead-r">
        <Button variant="outline" size="sm" :disabled="pushing" @click="pushDigest"><Bell :size="14" />{{ pushing ? "推送中…" : "推送今日摘要" }}</Button>
      </div>
    </div>
    <p v-if="pushMsg" class="pushtip">{{ pushMsg }}</p>
    <div class="dig glass-strong">
      <div class="dcard od"><b>{{ dig?.overdue ?? 0 }}</b><span>已逾期</span></div>
      <div class="dcard aw"><b>{{ dig?.awaiting ?? 0 }}</b><span>等我验收</span></div>
      <div class="dcard bl"><b>{{ dig?.blocked ?? 0 }}</b><span>被阻塞</span></div>
      <div class="dcard tt"><b>{{ reminders.length }}</b><span>待处理</span></div>
    </div>

    <div v-if="loading" class="ld">加载提醒…</div>
    <div v-else-if="!groups.length" class="empty">
      <div class="e-art">🔔</div>
      <div class="e-t">现在没有需要你操心的事</div>
      <div class="e-s">逾期、待验收、该催、今天和近 7 天的任务都会汇总在这里</div>
    </div>

    <section v-for="g in groups" :key="g.kind" class="grp">
      <div class="g-hd">
        <span class="g-dot" :style="{ background: KIND_META[g.kind].color }" />
        {{ KIND_META[g.kind].label }}
        <span class="g-cnt">{{ g.items.length }}</span>
      </div>
      <div class="rows">
        <div v-for="r in g.items" :key="r.id + r.kind" class="ritem glass-row" @click="actions.openTodo(r.id)">
          <span class="flag" :style="{ background: KIND_META[g.kind].color }" />
          <div class="rb">
            <div class="rt">{{ r.title }}</div>
            <div class="rmeta">
              <span class="chip">{{ fmtDue(r.due) }}</span>
              <span v-if="r.owner" class="chip">{{ r.owner }}</span>
            </div>
          </div>
          <span class="go">›</span>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.rv { display: flex; flex-direction: column; gap: 16px; }
.rhead { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.rtitle { font-size: 15px; font-weight: 700; color: var(--text); }
.rsub { font-size: 12px; color: var(--text-3); margin-top: 2px; }
.pushtip { font-size: 12px; color: var(--brand); margin: -8px 0 0; }
.dig { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; border-radius: var(--r-card); padding: 16px; }
.dcard { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px; border-radius: 14px; background: var(--chip); }
.dcard b { font-size: 28px; font-weight: 800; }
.dcard span { font-size: 12px; color: var(--text-3); }
.dcard.od b { color: var(--danger); }
.dcard.aw b { color: var(--warn); }
.dcard.bl b { color: var(--violet); }
.dcard.tt b { color: var(--brand); }
.glass-row { background: var(--panel); border: 1px solid var(--border); border-radius: var(--r-row); box-shadow: var(--sh-card); }
.grp { }
.g-hd { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 700; color: var(--text-2); margin: 4px 6px 8px; }
.g-dot { width: 10px; height: 10px; border-radius: 50%; }
.g-cnt { background: var(--chip); border-radius: 10px; padding: 0 8px; font-size: 11px; color: var(--text-2); }
.rows { display: flex; flex-direction: column; gap: 8px; }
.ritem { display: flex; align-items: center; gap: 12px; padding: 0 14px; min-height: 52px; cursor: pointer; transition: box-shadow 0.14s, border-color 0.14s; }
.ritem:hover { border-color: var(--border-strong); box-shadow: var(--sh-panel); }
.flag { width: 4px; height: 26px; border-radius: 2px; flex: none; }
.rb { flex: 1; min-width: 0; }
.rt { font-size: 14px; color: var(--text); font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rmeta { display: flex; gap: 6px; margin-top: 4px; }
.go { color: var(--text-4); font-size: 20px; }
.ld, .empty { text-align: center; padding: 50px; color: var(--text-3); }
.e-art { font-size: 44px; }
.e-t { font-size: 16px; font-weight: 600; color: var(--text-2); margin-top: 10px; }
.e-s { font-size: 13px; margin-top: 4px; }
</style>