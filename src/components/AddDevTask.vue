<script setup lang="ts">
import { ref } from "vue";
import { NInput, NButton } from "naive-ui";
import { actions } from "../store";

const props = defineProps<{ reqId: number }>();
const v = ref("");
function add() {
  const t = v.value.trim();
  if (t) {
    actions.addDevTask(props.reqId, t);
    v.value = "";
  }
}
</script>

<template>
  <div class="addtask">
    <NInput
      v-model:value="v"
      size="small"
      placeholder="新开发任务，回车添加"
      @keyup.enter="add"
    />
    <NButton size="small" type="primary" @click="add">＋</NButton>
  </div>
</template>

<style scoped>
.addtask {
  display: flex;
  gap: 6px;
}
</style>
