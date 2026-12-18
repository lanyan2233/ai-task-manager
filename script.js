"use strict";

const STORAGE_KEY = "ai-task-manager-tasks-v1";
const form = document.querySelector("#task-form");
const input = document.querySelector("#task-input");
const dueDateInput = document.querySelector("#due-date");
const list = document.querySelector("#task-list");
const emptyState = document.querySelector("#empty-state");
const progressText = document.querySelector("#progress");
const progressBar = document.querySelector("#progress-bar");
const progressFill = document.querySelector("#progress-fill");
const status = document.querySelector("#status");
const clearCompletedButton = document.querySelector("#clear-completed");
const filterButtons = [...document.querySelectorAll("[data-filter]")];

// 使用本地日历日期，避免 UTC 时区造成提前或延后逾期。
function localDateString(date = new Date()) {
  return [String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")].join("-");
}

function normalizeDueDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const date = new Date(value + "T00:00:00Z");
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value || value.startsWith("0000") ? "" : value;
}

function isOverdue(task, today = localDateString()) {
  return !task.completed && !!task.dueDate && task.dueDate < today;
}

const priorityInput = document.querySelector("#priority");
const priorityFilter = document.querySelector("#priority-filter");
const sortOrder = document.querySelector("#sort");
const levels = ["high", "medium", "low"];
const names = { high: "高", medium: "中", low: "低" };

function loadTasks() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(stored)) return [];
    return stored.filter(task =>
      task && typeof task.id === "string" &&
      typeof task.text === "string" && typeof task.completed === "boolean"
    ).map(task => ({
      id: task.id, text: task.text.slice(0, 120), completed: task.completed,
      priority: levels.includes(task.priority) ? task.priority : "medium",
      dueDate: normalizeDueDate(task.dueDate)
    }));
  } catch {
    return [];
  }
}

let tasks = loadTasks();
let currentFilter = "all";

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    return true;
  } catch {
    return false;
  }
}

function announceSaveResult(saved, successMessage) {
  announce(saved
    ? successMessage
    : "操作已执行，但本地保存失败；刷新页面后修改可能丢失，请检查浏览器存储设置。");
}

function announce(message) {
  status.textContent = message;
}

function render() {
  const completed = tasks.filter(task => task.completed).length;
  const percent = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
  progressText.textContent = `已完成 ${completed} / ${tasks.length}`;
  progressBar.setAttribute("aria-valuenow", String(percent));
  progressFill.style.width = `${percent}%`;

  const visible = tasks.filter(task =>
    (priorityFilter.value === "all" || task.priority === priorityFilter.value) &&
    (currentFilter === "all" ||
    (currentFilter === "active" && !task.completed) ||
    (currentFilter === "completed" && task.completed))
  );
  // 只对筛选结果排序，保留原始添加顺序。
  if (sortOrder.value === "priority") {
    visible.sort((a, b) => levels.indexOf(a.priority) - levels.indexOf(b.priority));
  }

  list.replaceChildren();
  for (const task of visible) {
    const item = document.createElement("li");
    item.className = `task-item${task.completed ? " completed" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.completed;
    checkbox.setAttribute("aria-label", `标记任务完成：${task.text}`);
    checkbox.addEventListener("change", () => {
      task.completed = checkbox.checked;
      const saved = saveTasks();
      render();
      announceSaveResult(saved, task.completed ? "任务已完成" : "任务已恢复为未完成");
    });

    const label = document.createElement("span");
    label.className = "task-text";
    label.textContent = task.text;

    const details = document.createElement("div");
    details.className = "task-details";
    details.append(label);

    const meta = document.createElement("div");
    meta.className = "task-meta";
    const tag = document.createElement("span");
    tag.className = "priority priority-" + task.priority;
    tag.textContent = names[task.priority] + "优先级";
    meta.append(tag);
    details.append(meta);

    if (task.dueDate) {
      const deadline = document.createElement("time");
      deadline.dateTime = task.dueDate;
      deadline.textContent = "截止：" + task.dueDate;
      meta.append(deadline);
      if (isOverdue(task)) {
        const badge = document.createElement("span");
        badge.className = "overdue-badge";
        badge.textContent = "已逾期";
        meta.append(badge);
      }
    }

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-button";
    remove.textContent = "删除";
    remove.setAttribute("aria-label", `删除任务：${task.text}`);
    remove.addEventListener("click", () => {
      tasks = tasks.filter(item => item.id !== task.id);
      const saved = saveTasks();
      render();
      announceSaveResult(saved, "任务已删除");
    });

    item.append(checkbox, details, remove);
    list.append(item);
  }
  emptyState.hidden = visible.length > 0;
  if (!visible.length) {
    emptyState.textContent = tasks.length
      ? "此筛选下暂无任务。"
      : "还没有任务，添加第一项学习目标吧！";
  }
  clearCompletedButton.disabled = completed === 0;
  filterButtons.forEach(button => {
    const selected = button.dataset.filter === currentFilter;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

function createTaskId() {
  return typeof globalThis.crypto?.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

form.addEventListener("submit", event => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) {
    input.focus();
    return;
  }
  const id = createTaskId();
  tasks.unshift({ id, text: text.slice(0, 120), completed: false,
    priority: priorityInput.value, dueDate: normalizeDueDate(dueDateInput.value) });
  const saved = saveTasks();
  input.value = "";
  dueDateInput.value = "";
  priorityInput.value = "medium";
  priorityFilter.value = "all";
  currentFilter = "all";
  render();
  announceSaveResult(saved, "任务已添加");
  input.focus();
});

filterButtons.forEach(button => {
  button.addEventListener("click", () => {
    currentFilter = button.dataset.filter;
    render();
  });
});

priorityFilter.addEventListener("change", render);
sortOrder.addEventListener("change", render);

clearCompletedButton.addEventListener("click", () => {
  tasks = tasks.filter(task => !task.completed);
  const saved = saveTasks();
  render();
  announceSaveResult(saved, "已清除所有完成的任务");
});

render();

// 页面跨越午夜时更新逾期标记；不改变任务数据。
let lastRenderedDate = localDateString();
function refreshDateIfNeeded() {
  const today = localDateString();
  if (today !== lastRenderedDate) {
    lastRenderedDate = today;
    render();
  }
}
setInterval(refreshDateIfNeeded, 60_000);
document.addEventListener("visibilitychange", refreshDateIfNeeded);

const planForm = document.querySelector("#plan-form");
const planMode = document.querySelector("#plan-mode");
const planNote = document.querySelector("#plan-note");
const planGenerate = planForm.querySelector("button[type=submit]");
let generating = false;
deepSeekAvailable().then(available => {
  planMode.querySelector('option[value="deepseek"]').disabled = !available;
  if (available) planNote.textContent = "可切换 DeepSeek AI（科目和目标会发送给 DeepSeek，可能产生 API 费用），或继续免费模拟。";
});
const planSubject = document.querySelector("#plan-subject");
const planGoal = document.querySelector("#plan-goal");
const planDays = document.querySelector("#plan-days");
const planStatus = document.querySelector("#plan-status");
const planPreview = document.querySelector("#plan-preview");
const importPlan = document.querySelector("#import-plan");
let pendingPlan = [];
let requestVersion = 0;

function clearPlan() {
  pendingPlan = [];
  planPreview.replaceChildren();
  importPlan.disabled = true;
}

planForm.addEventListener("input", () => {
  requestVersion += 1;
  clearPlan();
  planStatus.textContent = "请重新生成计划。";
});

planForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (generating) return;
  generating = true;
  planGenerate.disabled = true;
  const version = ++requestVersion;
  const real = planMode.value === "deepseek";
  clearPlan();
  planStatus.textContent = real ? "DeepSeek 正在生成计划…" : "正在生成模拟计划…";
  try {
    const generate = real ? requestDeepSeekPlan : requestStudyPlan;
    const response = await generate({
      subject: planSubject.value,
      goal: planGoal.value,
      days: Number(planDays.value)
    });
    if (version !== requestVersion) return;
    const start = new Date();
    pendingPlan = response.tasks.map(task => {
      const date = new Date(start);
      date.setDate(date.getDate() + task.day - 1);
      return { text: task.text.slice(0, 120), priority: task.priority, dueDate: localDateString(date) };
    });
    for (const task of pendingPlan) {
      const item = document.createElement("li");
      item.textContent = task.text + " · 截止：" + task.dueDate;
      planPreview.append(item);
    }
    importPlan.disabled = false;
    planStatus.textContent = `已生成 ${pendingPlan.length} 项任务，从今天开始。`;
  } catch (error) {
    if (version === requestVersion) planStatus.textContent = error.message || "生成失败，请重试。";
  } finally {
    generating = false;
    planGenerate.disabled = false;
  }
});

importPlan.addEventListener("click", () => {
  if (!pendingPlan.length) return;
  const newTasks = pendingPlan.map(task => ({
    ...task, id: createTaskId(), completed: false
  }));
  tasks = [...newTasks, ...tasks];
  clearPlan();
  const saved = saveTasks();
  currentFilter = "all";
  priorityFilter.value = "all";
  sortOrder.value = "newest";
  render();
  planStatus.textContent = saved
    ? `已导入 ${newTasks.length} 项任务，可在上方任务列表查看。`
    : "已导入任务，但本地保存失败；刷新可能丢失，请检查浏览器设置。";
});
