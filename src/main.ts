import { createApp } from "vue";
import App from "./App.vue";
import "./style.css";

createApp(App).mount("#app");

// 自检模式：URL 带 #autotest 时，跑真实前端命令流并把结果写入 DOM（供无头抓取）。
if (typeof location !== "undefined" && location.hash.includes("autotest")) {
  import("./autotest").then((m) => setTimeout(() => m.run(), 300));
}
