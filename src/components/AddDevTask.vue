<script setup lang="ts">
import { ref } from "vue";
import { Plus } from "@lucide/vue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
    <Input
      v-model="v"
      class="td-textarea"
      placeholder="新开发任务，回车添加"
      @keyup.enter="add"
    />
    <Button size="sm" type="button" aria-label="添加开发任务" @click="add">
      <Plus :size="14" />
    </Button>
  </div>
</template>

<style scoped>
.addtask {
  display: flex;
  gap: 6px;
}
.addtask :deep(input) {
  flex: 1;
  min-width: 0;
}
</style>
