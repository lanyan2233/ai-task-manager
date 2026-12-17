"use strict";

const STORAGE_KEY = "ai-task-manager-tasks-v1";
const form = document.querySelector("#task-form");
const input = document.querySelector("#task-input");
const list = document.querySelector("#task-list");
const emptyState = document.querySelector("#empty-state");
const progressText = document.querySelector("#progress");
const progressBar = document.querySelector("#progress-bar");
const progressFill = document.querySelector("#progress-fill");
const status = document.querySelector("#status");
const clearCompletedButton = document.querySelector("#clear-completed");
const filterButtons = [...document.querySelectorAll("[data-filter]")];

function loadTasks() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(stored)) return [];
    return stored.filter(task =>
      task && typeof task.id === "string" &&
      typeof task.text === "string" && typeof task.completed === "boolean"
    ).map(task => ({ id: task.id, text: task.text.slice(0, 120), completed: task.completed }));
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
    currentFilter === "all" ||
    (currentFilter === "active" && !task.completed) ||
    (currentFilter === "completed" && task.completed)
  );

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

    item.append(checkbox, label, remove);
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

form.addEventListener("submit", event => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) {
    input.focus();
    return;
  }
  const id = typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  tasks.unshift({ id, text: text.slice(0, 120), completed: false });
  const saved = saveTasks();
  input.value = "";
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

clearCompletedButton.addEventListener("click", () => {
  tasks = tasks.filter(task => !task.completed);
  const saved = saveTasks();
  render();
  announceSaveResult(saved, "已清除所有完成的任务");
});

render();
