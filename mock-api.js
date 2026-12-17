"use strict";

// 模拟异步 API 请求：只在浏览器内生成数据，不访问网络。
async function requestStudyPlan({ subject, goal, days }) {
  subject = subject.trim();
  goal = goal.trim();
  if (!subject || subject.length > 40 || !goal || goal.length > 40 ||
      !Number.isInteger(days) || days < 1 || days > 30) {
    throw new Error("请填写科目和目标（各 1–40 字符），天数为 1–30 的整数。");
  }
  await new Promise(resolve => setTimeout(resolve, 300));
  const activities = ["梳理核心概念并整理笔记", "完成相关练习并订正错题", "回顾薄弱知识点并自测"];
  return {
    tasks: Array.from({ length: days }, (_, index) => ({
      day: index + 1,
      text: `第 ${index + 1} 天 · ${subject}：${index === days - 1
        ? "综合复习与自测，检查目标"
        : index === 0 ? "梳理学习范围与基础知识" : activities[(index - 1) % activities.length]}（${goal}）`,
      priority: "medium"
    }))
  };
}
