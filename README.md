# 学习任务管理器（AI Task Manager）

这是一个使用 **HTML + CSS + JavaScript** 制作的入门项目，学习如何通过 ChatGPT 与 GitHub 协作开发网页。

## 功能

- 新任务可选高、中、低优先级，默认中。无优先级的旧任务按中处理。
- 可组合筛选完成状态与优先级，按最新添加或高优先级在前排序。进度与清除已完成始终针对全部任务。

- 添加学习任务，支持最多 120 个字符
- 可选截止日期；未完成且早于今天的任务显示「已逾期」，兼容无日期的旧任务
- 勾选完成、删除任务
- 按「全部 / 未完成 / 已完成」筛选
- 清除已完成任务
- 查看任务完成数量与进度条
- 使用浏览器 `localStorage` 保存任务
- 手机和电脑均可使用的响应式布局

## 模拟学习计划

输入科目、目标和 1–30 天，点击生成并预览，确认后批量导入每日任务。默认从今天开始，每天一项，中优先级。模拟 API 位于 `mock-api.js`，返回固定规则生成的数据，不调用真实模型、无需密钥和网络。预览不是已保存任务，修改输入后需重新生成。

## 使用真实 DeepSeek AI（本地开发）

真实模式需要 Python 3.12、DeepSeek API 账户和可用额度。访问 https://platform.deepseek.com/ 创建自己的 API Key。**不要在聊天中、代码或 GitHub 中填写真实密钥。**

在已完整解压的项目文件夹中打开 Windows PowerShell：

```powershell
py -3.12 -m pip install -r requirements.txt
$secret = Read-Host "DeepSeek API Key" -AsSecureString
$env:DEEPSEEK_API_KEY = [System.Net.NetworkCredential]::new("", $secret).Password
Remove-Variable secret
py -3.12 -m uvicorn backend:app --host 127.0.0.1 --port 8000
```

打开 http://127.0.0.1:8000/ ，在学习计划生成器中选择 DeepSeek AI，再生成、预览、导入。密钥只存在于当前 PowerShell 进程环境，并由后端发送给 DeepSeek。关闭服务器和 PowerShell 即结束本次设置。

- 使用 `deepseek-flash`、非思考模式、JSON 输出；真实请求可能产生费用。
- 不启用跨域访问，仅本机 127.0.0.1:8000 或 localhost:8000 可调用，勿使用 0.0.0.0、反向代理或公网部署此教学版。
- GitHub Pages 和直接打开 HTML 仍为模拟模式，不需要密钥。
- 本地服务器和 GitHub Pages 的浏览器存储互相独立，已有任务不会自动迁移。
- 自动测试模拟 DeepSeek 返回结果，不产生 API 费用。

## 文件结构

```text
ai-task-manager/
├── index.html   # 网页结构
├── style.css    # 页面样式
├── backend.py   # 本地 FastAPI 后端
├── requirements.txt # 后端依赖
├── deepseek-api.js # 向本地服务器发请求
├── mock-api.js  # 模拟异步 API
├── script.js    # 任务交互及本地存储
└── README.md    # 项目说明
```

## 如何运行

1. 在 GitHub 仓库选择 `main`（或正在测试的功能分支）。
2. 点击 **Code → Download ZIP** 下载压缩包。
3. **完整解压 ZIP**，不要直接在压缩包中打开 HTML。
4. 确保 `index.html`、`style.css`、`mock-api.js`、`deepseek-api.js` 和 `script.js` 位于同一个文件夹。
5. 使用 Chrome、Edge 等浏览器打开 `index.html`。

模拟模式无需安装依赖，也不需要服务器。若通过本地文件打开时遇到浏览器存储限制，可改用本地 HTTP 服务器。

## 自动化测试

在 GitHub 的 **Actions → Browser tests** 中查看结果。向 main 或本课程的 ci/browser-tests 分支提交、向 main 创建或更新 PR 时会执行。工作流使用 Chromium 测试任务操作、优先级、日期、旧数据和移动端横向溢出。手动测试仍可用于确认视觉效果。

如需在本机运行（Python 3.12）：

```bash
python -m pip install -r tests/requirements.txt
python -m playwright install chromium
python -m unittest discover -s tests -v
```

测试启动临时本地 HTTP 服务器，并给每个测试使用独立的浏览器上下文，不影响你平时使用的网站数据。

## 手动测试清单

- [ ] 添加高、低优先级任务，刷新后验证标签。切换排序，叠加已完成筛选，再切回全部。

- [ ] 输入「学习 GitHub」，点击添加，确认任务出现在列表中。
- [ ] 分别添加不填日期、昨天截止、今天截止、未来截止的任务；只有昨天截止的未完成任务显示已逾期。
- [ ] 完成逾期任务后，逾期提示消失；取消完成后重新显示。
- [ ] 刷新页面，确认日期保留且旧版无日期任务仍可正常操作。
- [ ] 勾选任务，确认完成数量和进度条变化。
- [ ] 切换全部、未完成、已完成筛选，确认结果正确。
- [ ] 删除一项任务，确认任务消失。
- [ ] 清除已完成任务，确认未完成任务保留。
- [ ] 刷新网页，确认任务在当前浏览器中保留。
- [ ] 缩小浏览器窗口，确认移动端布局易于使用。
- [ ] 在浏览器禁用网站存储或触发存储错误时，确认能看到保存失败提示（可使用开发者工具模拟）。

## 注意事项

- 任务数据**仅保存在当前浏览器**，不提供云端同步。清理网站数据、更换浏览器或设备可能导致任务丢失。
- 已配置 GitHub Actions 自动化浏览器测试；测试不会读取个人浏览器任务。
- 项目采用开发分支 → Pull Request → 审查 → 合并的 GitHub 工作流程。
