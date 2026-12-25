// 自检：在真实前端运行时（Vue + store + mock）驱动命令流并断言，结果写入 #autotest-result 供无头抓取。
import { store, actions, reqById } from "./store";
import { api } from "./backend";

const tick = (ms = 60) => new Promise<void>((r) => setTimeout(r, ms));

export async function run(): Promise<void> {
  const results: string[] = [];
  const A = (name: string, cond: boolean) =>
    results.push((cond ? "PASS " : "FAIL ") + name);

  if (!store.data) {
    await actions.load();
    await tick(120);
  }

  // 1 数据加载
  A("get_data", !!store.data && (store.data.todos?.length ?? 0) > 0);

  // 2 新建任务
  await actions.addTodo("AT-任务", 1);
  await tick();
  const atTodo = (store.data!.todos as any[]).find((t) => t.title === "AT-任务");
  A("add_todo", !!atTodo);

  // 3 更新任务字段
  await actions.updateTodo(atTodo.id, { owner: "张伟", notes: "备注X", tags: ["前端"] });
  await tick();
  const u = (store.data!.todos as any[]).find((t) => t.id === atTodo.id);
  A("update_todo_fields", u.owner === "张伟" && u.notes === "备注X" && (u.tags as string[]).includes("前端"));

  // 4 子任务 增/勾/删
  await actions.addSubtask(u.id, "子A");
  await tick();
  const st = ((store.data!.todos as any[]).find((t) => t.id === u.id).subtasks as any[]);
  A("add_subtask", st.length === 1 && st[0].title === "子A");
  await actions.toggleSubtask(u.id, st[0].id);
  await tick();
  A("toggle_subtask", (store.data!.todos as any[]).find((t) => t.id === u.id).subtasks[0].completed === true);
  await actions.removeSubtask(u.id, st[0].id);
  await tick();
  A("remove_subtask", (store.data!.todos as any[]).find((t) => t.id === u.id).subtasks.length === 0);

  // 5 依赖 增/删
  const other = (store.data!.todos as any[]).find((t) => t.id !== u.id && !t.deleted_at);
  await actions.addDep(u.id, other.id);
  await tick();
  A("add_dep", ((store.data!.todos as any[]).find((t) => t.id === u.id).deps as number[]).includes(other.id));
  await actions.removeDep(u.id, other.id);
  await tick();
  A("remove_dep", !((store.data!.todos as any[]).find((t) => t.id === u.id).deps as number[]).includes(other.id));

  // 6 设置：深色
  await actions.setSettings({ dark: true });
  await tick();
  A("set_settings_dark", store.data!.settings?.dark === true);
  await actions.setSettings({ dark: false });
  await tick();

  // 7 清单：增/改名/删
  await actions.addList("AT-清单", 0x22aa55);
  await tick();
  const nl = (store.data!.lists as any[]).find((l) => l.name === "AT-清单");
  A("add_list", !!nl);
  await actions.renameList(nl.id, "AT-改名");
  await tick();
  A("rename_list", (store.data!.lists as any[]).some((l) => l.name === "AT-改名"));
  await actions.deleteList(nl.id);
  await tick();
  A("delete_list", !(store.data!.lists as any[]).some((l) => l.id === nl.id));

  // 8 软删 / 恢复 / 清空回收站
  await actions.deleteTodo(u.id);
  await tick();
  A("delete_todo_soft", (store.data!.todos as any[]).find((t) => t.id === u.id).deleted_at != null);
  await actions.restoreTodo(u.id);
  await tick();
  A("restore_todo", (store.data!.todos as any[]).find((t) => t.id === u.id).deleted_at == null);

  // 9 需求 + 阶段留痕
  const beforeReq = (store.data!.requirements as any[]).length;
  await actions.createRequirement("AT-需求", 1);
  await tick();
  const req = (store.data!.requirements as any[]).find((r) => r.title === "AT-需求");
  A("create_requirement", !!req && (store.data!.requirements as any[]).length === beforeReq + 1);
  const stage = (store.data!.stages as any[])[2];
  await actions.moveRequirementStage(req.id, stage.id);
  await tick();
  const moved = reqById(req.id) as any;
  A("move_requirement_stage", moved.stage_id === stage.id);
  A("stage_log_recorded", (moved.stage_log as any[])?.length >= 1);

  // 10 需求下开发任务 + 勾选
  await actions.addDevTask(req.id, "AT-开发");
  await tick();
  const dev = (store.data!.todos as any[]).find((t) => t.requirement_id === req.id && t.title === "AT-开发");
  A("add_dev_task", !!dev);
  await actions.toggleTodo(dev.id);
  await tick();
  A("toggle_todo_done", (store.data!.todos as any[]).find((t) => t.id === dev.id).completed === true);

  // 11 删除需求（软删后活动列表隐藏）
  await actions.deleteRequirement(req.id);
  await tick();
  A("delete_requirement_soft", reqById(req.id)?.deleted_at != null);

  // 12 附件 增/删
  await actions.addAttachment(u.id, "C:\\docs\\方案A.docx");
  await tick();
  const atts = ((store.data!.todos as any[]).find((t) => t.id === u.id).attachments as any[]);
  A("add_attachment", Array.isArray(atts) && atts.length >= 1 && atts[atts.length - 1].kind === "File");
  await actions.addAttachment(u.id, "C:\\photos\\");
  await tick();
  const atts2 = ((store.data!.todos as any[]).find((t) => t.id === u.id).attachments as any[]);
  A("add_attachment_dir", atts2.some((x) => x.kind === "Dir"));
  await actions.removeAttachment(u.id, atts2[atts2.length - 1].id);
  await tick();
  const atts3 = ((store.data!.todos as any[]).find((t) => t.id === u.id).attachments as any[]);
  A("remove_attachment", atts3.length === atts2.length - 1);

  // 13 交接：指派 / 反馈 / 退回
  await actions.transferTodo(u.id, "交接人X", "帮忙处理");
  await tick();
  const tr = (store.data!.todos as any[]).find((t) => t.id === u.id);
  A("transfer_owner", tr.owner === "交接人X");
  A("transfer_hand_log", (tr.hand_log as any[]).some((e) => e.kind === "Handed" && e.note === "帮忙处理"));
  await actions.handReport(u.id, "已做完");
  await tick();
  const rp = (store.data!.todos as any[]).find((t) => t.id === u.id);
  A("hand_report", (rp.hand_log as any[]).slice(-1)[0].kind === "Reported");
  await actions.handReject(u.id, "少了一节");
  await tick();
  const rj = (store.data!.todos as any[]).find((t) => t.id === u.id);
  A("hand_reject", (rj.hand_log as any[]).slice(-1)[0].kind === "Rejected");

  // 14 甘特真实排程数据
  const g = await api.ganttData(1, 800, 0);
  A("gantt_data_shape", !!g && g.bottom.length > 0 && Array.isArray(g.bars) && g.px_per_day > 0);
  // AT 任务无起止日期，不应出现在排程里；种子中带日期的任务才应成条
  const dated = g.bars.length > 0 && g.bars.every((b) => typeof b.x === "number" && typeof b.width === "number" && b.width > 0);
  A("gantt_bars_have_geometry", dated);

  // 15 目录附件展开一层
  await actions.addAttachment(u.id, "D:\\素材\\");
  await tick();
  const dirAtt = ((store.data!.todos as any[]).find((t) => t.id === u.id).attachments as any[])
    .slice(-1)[0];
  A("dir_attachment_created", dirAtt.kind === "Dir");
  const kids = await api.listAttachmentChildren(u.id, dirAtt.id);
  A("list_attachment_children", Array.isArray(kids) && kids.length === 2 && kids.some((k) => k.is_dir));

  // 16 数据信息
  const di = await api.dataInfo();
  A("data_info", !!di && !!di.data_dir && typeof di.bytes === "number");

  // 17 自然语言时间解析
  await actions.addTodoNl(store.activeList ?? 1, "明天15点交周报");
  await tick();
  const nlA = (store.data!.todos as any[]).find((t) => t.title === "明天15点交周报");
  A("add_todo_nl_parsed", !!nlA && typeof nlA.due_at === "number" && nlA.due_at > 0);
  await actions.addTodoNl(store.activeList ?? 1, "随便一个没有时间的标题");
  await tick();
  const nlB = (store.data!.todos as any[]).find((t) => t.title === "随便一个没有时间的标题");
  A("add_todo_nl_no_time", !!nlB && (nlB.due_at == null || nlB.due_at === 0 || nlB.due_at === undefined));

  // 18 提醒中心 + 每日摘要
  const rs = await actions.fetchReminders(5, 0);
  A("reminders_shape", Array.isArray(rs) && rs.every((x) => ["AwaitingMe", "Chase", "Overdue", "Today", "Upcoming"].includes(x.kind)));
  const dg = await actions.fetchDigest();
  A("digest_shape", !!dg && typeof dg.overdue === "number" && typeof dg.awaiting === "number" && typeof dg.blocked === "number");

  // 19 阶段 CRUD
  const before = store.data!.stages.length;
  await actions.addStage("灰度中", 0x0ea5e9);
  await tick();
  const gs = store.data!.stages.find((x) => x.name === "灰度中");
  A("add_stage", !!gs && store.data!.stages.length === before + 1);
  await actions.renameStage(gs!.id, "灰度发布");
  await tick();
  A("rename_stage", store.data!.stages.find((x) => x.id === gs!.id)?.name === "灰度发布");
  await actions.moveStage(gs!.id, -1);
  await tick();
  A("move_stage", !!store.data!.stages.find((x) => x.id === gs!.id));
  await actions.removeStage(gs!.id);
  await tick();
  A("remove_stage", !store.data!.stages.find((x) => x.id === gs!.id) && store.data!.stages.length === before);

  // 20 人员花名册（内置列写顶层字段、自定义列写 extra、导出排除 Secret）
  await actions.addPerson("测试员T");
  await tick();
  const pt = (store.data!.persons as any[])?.find((x) => x.name === "测试员T");
  A("add_person", !!pt && Array.isArray(store.data!.person_fields) && (store.data!.person_fields as any[]).length >= 10);
  await actions.setPersonField(pt.id, "notes", "自动化账号");
  await tick();
  A("set_person_field", (store.data!.persons as any[]).find((x) => x.id === pt.id).notes === "自动化账号");
  await actions.addPersonField("工位", "Text");
  await tick();
  const nf = (store.data!.person_fields as any[]).find((x) => x.label === "工位");
  A("add_person_field", !!nf && String(nf.key).startsWith("x_") && nf.builtin === false);
  await actions.setPersonField(pt.id, nf.key, "3F-A12");
  await tick();
  A("set_person_custom_field", ((store.data!.persons as any[]).find((x) => x.id === pt.id).extra ?? {})[nf.key] === "3F-A12");
  const csvMid = await actions.exportPeopleCsv();
  A("export_people_csv_excludes_secret", csvMid.includes("备注") && csvMid.includes("在办任务数")
    && !csvMid.includes("身份证") && !csvMid.includes("桌面密码") && !csvMid.includes("330102199001011234"));
  await actions.removePersonField(nf.key);
  await tick();
  const ptAfter = (store.data!.persons as any[]).find((x) => x.id === pt.id);
  A("remove_person_field", !(store.data!.person_fields as any[]).some((x) => x.key === nf.key) && !(nf.key in (ptAfter.extra ?? {})));
  await actions.renamePerson(pt.id, "测试员T2");
  await tick();
  A("rename_person", !!((store.data!.persons as any[])?.find((x) => x.id === pt.id && x.name === "测试员T2")));
  await actions.removePerson(pt.id);
  await tick();
  A("remove_person", !((store.data!.persons as any[])?.find((x) => x.id === pt.id)));
  const csv = await actions.exportPeopleCsv();
  A("export_people_csv", typeof csv === "string" && csv.indexOf("姓名") > -1 && csv.charCodeAt(0) === 0xfeff && csv.includes("\r\n"));

  // 21 标签管理
  await actions.renameTag("前端", "前端FE");
  await tick();
  A("rename_tag", (store.data!.tags as any[]).some((x) => x.name === "前端FE") && !(store.data!.tags as any[]).some((x) => x.name === "前端"));
  const tagged = (store.data!.todos as any[]).find((t) => (t.tags || []).includes("前端FE"));
  A("rename_tag_propagates", !!tagged);
  await actions.removeTag("前端FE");
  await tick();
  A("remove_tag", !(store.data!.tags as any[]).some((x) => x.name === "前端FE") && !(store.data!.todos as any[]).some((t) => (t.tags || []).includes("前端FE")));

  // 22 清单排序
  const orderBefore = (store.data!.lists as any[]).map((x) => x.id);
  await actions.moveList(orderBefore[1], -1);
  await tick();
  const orderAfter = (store.data!.lists as any[]).map((x) => x.id);
  A("move_list", orderAfter[0] === orderBefore[1] && orderAfter[1] === orderBefore[0]);

  // 23 回收站：软删需求恢复 + 自动清理入口
  await actions.restoreRequirement(req.id);
  await tick();
  A("restore_requirement", reqById(req.id)?.deleted_at == null);
  await actions.deleteRequirement(req.id);
  await tick();
  A("delete_requirement_soft_to_trash", reqById(req.id)?.deleted_at != null);
  await actions.restoreRequirement(req.id);
  await tick();
  A("restore_requirement_again", reqById(req.id)?.deleted_at == null);
  const pruned = await actions.pruneTrash();
  A("prune_trash", typeof pruned === "number" && pruned >= 0);

  // 24 每日摘要落盘
  await actions.markDigest("2026-12-26");
  await tick();
  A("mark_digest", store.data!.last_digest === "2026-12-26");

  // 25 人员列改名 + 人员改名联动需求负责人
  await actions.addPerson("联动员L");
  await tick();
  const lp = (store.data!.persons as any[])?.find((x) => x.name === "联动员L");
  await actions.updateRequirement(req.id, { owner: "联动员L" });
  await tick();
  await actions.renamePerson(lp.id, "联动员L2");
  await tick();
  A("rename_person_syncs_requirements", (reqById(req.id) as any)?.owner === "联动员L2");
  await actions.renamePersonField("phone", "手机号码");
  await tick();
  A("rename_person_field", (store.data!.person_fields as any[]).find((f) => f.key === "phone")?.label === "手机号码");
  await actions.renamePersonField("phone", "手机");
  await tick();
  await actions.removePerson(lp.id);
  await tick();

  // 26 清单归档（收集箱受保护）
  await actions.addList("AT-归档清单", 0x888888);
  await tick();
  const al = (store.data!.lists as any[]).find((l) => l.name === "AT-归档清单");
  await actions.setListArchived(al.id, true);
  await tick();
  A("set_list_archived", (store.data!.lists as any[]).find((l) => l.id === al.id)?.archived === true);
  await actions.setListArchived(1, true);
  await tick();
  A("archive_inbox_blocked", !(store.data!.lists as any[]).find((l) => l.id === 1)?.archived);
  await actions.deleteList(al.id);
  await tick();

  const pass = results.filter((r) => r.startsWith("PASS")).length;
  const el = document.getElementById("autotest-result") || (() => {
    const d = document.createElement("div");
    d.id = "autotest-result";
    d.style.cssText = "position:fixed;left:0;top:0;z-index:99999;background:#fff;color:#000;font:12px monospace;padding:4px;max-width:100%";
    document.body.appendChild(d);
    return d;
  })();
  el.textContent = "AUTOTEST " + pass + "/" + results.length + " :: " + results.join(" | ");
  (window as unknown as { __AT: unknown }).__AT = { pass, total: results.length };
}