// 系统集成：仅在真实 Tauri 环境调用对应插件；浏览器/预览（mock）下全部静默降级。
import { isTauri } from "./backend";

export async function applyAutostart(enabled: boolean): Promise<void> {
  if (!isTauri) return;
  try {
    const m = await import("@tauri-apps/plugin-autostart");
    if (enabled) await m.enable();
    else await m.disable();
  } catch {
    /* 忽略：非关键 */
  }
}

export async function requestNotifyPermission(): Promise<boolean> {
  if (!isTauri) return false;
  try {
    const m = await import("@tauri-apps/plugin-notification");
    if (await m.isPermissionGranted()) return true;
    return (await m.requestPermission()) === "granted";
  } catch {
    return false;
  }
}

export async function notify(title: string, body: string): Promise<void> {
  if (!isTauri) {
    // 浏览器可选：用原生 Notification
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification(title, { body });
    }
    return;
  }
  try {
    const m = await import("@tauri-apps/plugin-notification");
    if (!(await m.isPermissionGranted())) {
      if ((await m.requestPermission()) !== "granted") return;
    }
    m.sendNotification({ title, body });
  } catch {
    /* 忽略 */
  }
}

export async function openPath(path: string): Promise<void> {
  if (!isTauri) return;
  try {
    const m = await import("@tauri-apps/plugin-opener");
    await m.openPath(path);
  } catch {
    /* 忽略 */
  }
}

// 全局快捷键：唤起/聚焦窗口（应用未在前台时）。
export async function registerGlobalHotkey(combo = "CmdOrCtrl+Alt+T"): Promise<void> {
  if (!isTauri) return;
  try {
    const m = await import("@tauri-apps/plugin-global-shortcut");
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await m.register(combo, () => {
      const w = getCurrentWindow();
      w.show().catch(() => {});
      w.setFocus().catch(() => {});
      w.unminimize().catch(() => {});
    });
  } catch {
    /* 冲突或未授权：忽略 */
  }
}