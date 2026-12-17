"use strict";

// Only use the local server; GitHub Pages and file:// remain mock-only.
function isLocalPlanServer() {
  return ["http://127.0.0.1:8000", "http://localhost:8000"].includes(location.origin);
}

async function deepSeekAvailable() {
  if (!isLocalPlanServer()) return false;
  try {
    const response = await fetch("/api/status", { cache: "no-store" });
    return response.ok && (await response.json()).available === true;
  } catch {
    return false;
  }
}

async function requestDeepSeekPlan(payload) {
  if (!isLocalPlanServer()) throw new Error("请先启动本地后端。");
  const response = await fetch("/api/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(55000)
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(typeof result.detail === "string" ? result.detail : "请求失败，请检查输入或后端。");
  }
  if (!Array.isArray(result.tasks) || result.tasks.length !== payload.days ||
      result.tasks.some((task, index) => !task || task.day !== index + 1 ||
        typeof task.text !== "string" || !task.text.trim() || task.text.length > 120 ||
        !["high", "medium", "low"].includes(task.priority))) {
    throw new Error("AI 返回的任务格式不正确，请重试。");
  }
  return result;
}
