// 浏览器内自检测试：走真实前端（Vue + Naive + mock 后端）的命令流，逐项断言，
// 把结果写进 #autotest-result，供无头 Chrome --dump-dom 抓取。非交互 UI 也能验证逻辑链路。
import { store, actions, reqById } from "./store";

const tick = () => new Promise((r) => setTimeout(r, 60));
const results: string[] = [];
function A(name: string, cond: unknown) {
  results.push(`${cond ? "PASS" : "FAIL"} ${name}`);
}

async function run() {
  results.length = 0;
  if (!store.data) {
    actions.load();
    await tick();
  }
  if (!store.data) {
    A("load_data", false);
    flush();
    return;
  }
  const firstStage = store.data.stages[0]?.id ?? null;

  // 1 新建需求
  await actions.createRequirement("AT-新需求", 1);
  await tick();
  const created = store.data!.requirements.find(
    (r) => r.title === "AT-新需求" && !r.deleted_at,
  );
  A("create_requirement", !!created);

  if (created) {
    // 2 改阶段（拖拽等价：直接设 stage_id）
    await actions.moveRequirementStage(created.id, firstStage);
    await tick();
    A("move_requirement_stage", (reqById(created.id)?.stage_id ?? null) === firstStage);

    // 3 加开发任务
    await actions.addDevTask(created.id, "AT-子任务");
    await tick();
    const tasks = store.data!.todos.filter(
      (t) => t.requirement_id === created.id && !t.deleted_at,
    );
    A("add_dev_task", tasks.length === 1);

    // 4 勾选开发任务
    if (tasks[0]) {
      await actions.toggleTodo(tasks[0].id);
      await tick();
      A(
        "toggle_dev_task_done",
        store.data!.todos.find((t) => t.id === tasks[0].id)?.completed === true,
      );
    }

    // 5 改需求负责人（就地编辑）
    await actions.updateRequirement(created.id, { owner: "张伟", priority: "High" });
    await tick();
    const after = reqById(created.id);
    A("update_requirement_owner_priority", after?.owner === "张伟" && after?.priority === "High");

    // 6 阶段留痕
    A("stage_log_recorded", (after?.stage_log?.length ?? 0) >= 1);

    // 7 删除需求（软删）
    await actions.deleteRequirement(created.id);
    await tick();
    const raw = store.data!.requirements.find((r) => r.id === created.id);
    A("delete_requirement_soft", raw != null && raw.deleted_at != null);
    A(
      "deleted_hidden_from_active",
      !(store.data!.requirements.filter((r) => !r.deleted_at).some((r) => r.id === created.id)),
    );
  }

  flush();
}

function flush() {
  const pass = results.filter((r) => r.startsWith("PASS")).length;
  let el = document.getElementById("autotest-result");
  if (!el) {
    el = document.createElement("div");
    el.id = "autotest-result";
    el.style.cssText =
      "position:fixed;left:0;top:0;z-index:99999;background:#fff;color:#000;font:14px monospace;padding:8px";
    document.body.appendChild(el);
  }
  el.textContent = `AUTOTEST ${pass}/${results.length} :: ` + results.join(" | ");
}

export { run };
