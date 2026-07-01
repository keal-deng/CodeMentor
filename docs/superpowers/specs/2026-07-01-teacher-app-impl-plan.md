# CodeMentor MVP 实施计划

基于设计文档 `docs/superpowers/specs/2026-07-01-teacher-app-design.md`

## 实施策略

按 **垂直切片** 方式推进：每个阶段交付一个可运行的、端到端可验证的功能闭环，而非按层（前端/后端/数据库）逐层构建。

每个阶段依赖前一阶段的产物，阶段内部的任务可并行。

---

## Phase 1: 项目骨架 + 用户档案

**目标**：APP 能启动、建档案、切换用户、持久化到 SQLite。

**交付物**：可运行的桌面 APP，含档案 CRUD 和数据持久化。

### 任务清单

| # | 任务 | 说明 | 依赖 |
|---|------|------|------|
| 1.1 | 初始化 Tauri 2.x + React 18 + TypeScript + Vite 项目 | 使用 `create-tauri-app` 脚手架，配置 Tailwind CSS + shadcn/ui | 无 |
| 1.2 | 配置 Catppuccin Mocha 主题色值 | 在 Tailwind 配置中扩展颜色 token（#1e1e2e, #313244, #89b4fa 等），全局样式设置 | 1.1 |
| 1.3 | 搭建三栏布局骨架组件 | `AppLayout`：左侧 200px 固定 + 中间弹性 + 右侧 260px 固定，含路由占位 | 1.1 |
| 1.4 | 实现 SQLite 数据库初始化与 Migration | Tauri plugin sql，建 users 表，Rust 侧 `db/migrations.rs` | 1.1 |
| 1.5 | 实现用户档案数据模型与 Rust CRUD 命令 | `database.rs`：`create_user`, `get_users`, `update_user`, `delete_user`, `switch_active_user` | 1.4 |
| 1.6 | 实现用户档案前端界面 | 档案列表页 + 创建/编辑表单（用户名、背景、职业、基础程度、目标、每周时间）+ 切换/删除 | 1.3, 1.5 |
| 1.7 | 实现首次启动强制建档逻辑 | 检测无用户时跳转建档页，有用户时跳转首页 | 1.6 |
| 1.8 | 实现左侧导航组件 | 用户头像+昵称 + 导航菜单（首页/计划/学习/笔记/档案）+ 设置入口 | 1.3 |
| 1.9 | 实现设置面板 | AI API Key + API 地址 + Tavily Key + Judge0 配置 + 数据路径，持久化到本地配置文件 | 1.3 |

**验证标准**：APP 启动 → 创建用户档案 → 切换用户 → 重启后档案仍在 → 设置持久化。

---

## Phase 2: 需求澄清 + 学习计划

**目标**：用户能与 AI 对话明确学习目标，搜索校验技术版本，生成并选择方案，看到课程表。

**交付物**：完整的"建档 → 需求澄清 → 选方案 → 生成计划 → 查看课程表"闭环。

### 任务清单

| # | 任务 | 说明 | 依赖 |
|---|------|------|------|
| 2.1 | 实现 AI 调用基础设施（Rust 侧） | `ai.rs`：DeepSeek API 调用 + 流式响应（SSE 解析）+ Tauri Event 推送 + 上下文滑动窗口（最近 N 轮） | Phase 1 |
| 2.2 | 实现 Tavily 搜索 API 集成（Rust 侧） | `search.rs`：封装 Tavily 调用，返回结构化搜索结果 | Phase 1 |
| 2.3 | 编写 needs-analyzer Skill 提示词 | `needs_analyzer.rs`：需求澄清的系统提示词，含 Function Calling 定义（search_web） | 2.1 |
| 2.4 | 实现对话流 UI 组件 | `Chat/`：消息列表 + AI 气泡(灰) + 用户气泡(蓝) + 代码块高亮 + 流式逐字渲染 + 自动滚动 | Phase 1 |
| 2.5 | 实现搜索校验卡片组件 | `Chat/SearchValidationCard`：黄色边框 + 新旧版本对比 + "切换推荐"/"坚持旧版"按钮 | 2.4 |
| 2.6 | 实现方案选择卡片组件 | `Chat/PlanOptionCard`：标题+描述+技术栈标签(pill)+选择按钮，选中蓝色边框 | 2.4 |
| 2.7 | 实现需求澄清面板（端到端） | 左侧步骤指示器(✓收集→🔵选方案→⬜计划) + 中间对话流 + 右侧档案摘要 + 搜索校验 + 方案选择 | 2.3, 2.5, 2.6 |
| 2.8 | 编写 planner Skill 提示词 | `planner.rs`：计划生成系统提示词，输出 JSON（chapters + daily_tasks） | 2.1 |
| 2.9 | 实现 learning_plans + chapters + daily_tasks 数据表 Migration | 扩展 `migrations.rs`，建三张表 | Phase 1 |
| 2.10 | 实现计划存储 Rust 命令 | `database.rs`：保存计划（plan_content JSON）+ 查询计划 + 更新任务状态 | 2.9 |
| 2.11 | 实现课程表时间轴组件 | `Plan/CourseTimeline`：左侧面板展示，✅/🔵/⬜ 状态节点，高亮今日 | 2.10 |
| 2.12 | 实现学习计划面板 | 左侧章节列表 + 右侧章节详情（含每日任务）+ "开始学习"按钮 | 2.11 |

**验证标准**：点击"开始新学习" → AI 对话澄清需求 → 搜索校验 VB6.0 → 选方案 → 生成计划 → 课程表可见。

---

## Phase 3: 课堂教学（核心）

**目标**：用户能按计划逐日学习，AI 四步教学循环，代码练习真实运行并反馈。

**交付物**：完整的"进入课堂 → AI 讲授 → 练习 → 反馈 → 进度保存"闭环。这是产品核心。

### 任务清单

| # | 任务 | 说明 | 依赖 |
|---|------|------|------|
| 3.1 | 编写 teacher Skill 提示词 | `teacher.rs`：Context→Example→Concept→Practice 四步循环 + 反馈策略 + Misconception 追踪 + 间隔重复穿插 | Phase 2 |
| 3.2 | 实现 sessions 数据表 + quiz_results + code_submissions Migration | 扩展 `migrations.rs` | Phase 1 |
| 3.3 | 实现会话管理 Rust 命令 | 创建会话、追加消息、加载历史、标记结束 | 3.2 |
| 3.4 | 实现 AI 消息类型解析 | AI 响应 JSON 中提取 `type` 字段（text/code_exercise/quiz_choice/quiz_open），返回前端 | 3.1 |
| 3.5 | 实现输入区动态切换组件 | `Chat/InputArea`：普通模式(文本框+发送) ↔ 代码模式(Monaco Editor+运行+提交)，根据 AI 消息 type 切换 | 3.4 |
| 3.6 | 集成 Monaco Editor | `Editor/`：封装 @monaco-editor/react，Python 语法高亮，Monokai 主题，200px 高度 | Phase 1 |
| 3.7 | 实现 Judge0 代码沙箱集成（Rust 侧） | `sandbox.rs`：调用 Judge0 API 执行代码，返回 stdout/stderr/exit_code，存 code_submissions | Phase 1 |
| 3.8 | 实现代码运行控制台组件 | `Console/`：右侧面板 Tab1，黑底绿字，显示 stdout/stderr，运行中 Loading 状态 | 3.7 |
| 3.9 | 实现知识卡片组件 | 右侧面板 Tab2：概念名+简述+类型标签，数据从 AI 消息中提取 | 3.4 |
| 3.10 | 实现课堂界面（端到端） | 顶部任务栏+进度条 + 中间对话流+动态输入 + 右侧控制台/知识卡片（可折叠，运行时展开） | 3.5, 3.8, 3.9 |
| 3.11 | 实现代码执行结果自动注入 AI 上下文 | 用户运行代码后，execution_result 追加到下一轮 AI 输入，AI 直接反馈 | 3.7, 3.10 |
| 3.12 | 实现进度自动保存 | 会话消息实时写入 SQLite，任务状态更新（todo → in_progress → done），下次打开恢复断点 | 3.3 |
| 3.13 | 实现选择题/开放问答交互 | `Chat/QuizChoice`：选项按钮组件；`Chat/QuizOpen`：文本回答组件；提交后 AI 反馈 | 3.4 |

**验证标准**：点击今日任务 → AI 四步教学 → 代码练习真实运行 → 成功/失败 AI 反馈 → 选择题回答 → 关闭 APP 重开恢复进度。

---

## Phase 4: 首页仪表盘 + 笔记

**目标**：首页展示学习状态，章节结束自动生成笔记，笔记可查看和导出。

**交付物**：完整用户体验闭环——从打开 APP 看到今日任务到学完一章看到笔记。

### 任务清单

| # | 任务 | 说明 | 依赖 |
|---|------|------|------|
| 4.1 | 实现首页仪表盘 | 今日任务大卡片(蓝框+继续学习) + 学习统计三宫格 + 最近学习记录 + 开始新学习按钮 | Phase 3 |
| 4.2 | 编写 note-writer Skill 提示词 | `note_writer.rs`：提取核心概念+代码示例+易错点，生成 Markdown，≤150 行 | Phase 3 |
| 4.3 | 实现 notes 数据表 Migration + 存储命令 | 扩展 `migrations.rs`，`database.rs` 增加 note CRUD | Phase 1 |
| 4.4 | 实现章节结束检测与笔记触发 | 当前章节所有 daily_tasks 状态为 done 时，自动调用 note-writer | 4.2, 4.3 |
| 4.5 | 实现笔记插入对话流 | 章节结束时在对话流末尾插入分割线 + Markdown 渲染 + "复制到剪贴板"按钮 | 4.4 |
| 4.6 | 实现笔记页面 | 左侧笔记目录(按章节) + 中间内容(三段式：🔵核心概念/🟢代码示例/🟡易错点) + 右侧目录跳转+复制全部 | 4.3 |
| 4.7 | 集成 markmap 思维导图渲染 | 笔记页面提供 Markdown/思维导图视图切换 | 4.6 |
| 4.8 | 实现笔记导出为 .md 文件 | `export.rs`：Tauri 文件对话框 + 写入 .md | 4.3 |

**验证标准**：首页显示今日任务 → 学完一章 → 自动生成笔记 → 笔记页面查看 → 导出 .md 文件。

---

## Phase 5: 间隔重复 + 收尾打磨

**目标**：间隔重复复习机制，全局异常处理，UI 细节打磨，MVP 可发布。

**交付物**：可发布的 MVP 版本。

### 任务清单

| # | 任务 | 说明 | 依赖 |
|---|------|------|------|
| 5.1 | 实现 concept_reviews 数据表 + CRUD | 间隔重复记录：mastery_level, review_interval, next_review_at | Phase 3 |
| 5.2 | 实现间隔重复调度逻辑 | 遗忘曲线：1d→2d→4d→8d→16d→32d，课堂中每 3-4 题穿插复习 | 5.1 |
| 5.3 | 实现复习提醒 | 首页显示"今日待复习概念"，点击进入复习会话 | 5.2 |
| 5.4 | 全局异常处理 | AI API 超时/失败提示、Judge0 限流提示、网络断开提示、数据库异常处理 | Phase 4 |
| 5.5 | UI 细节打磨 | 流式渲染流畅度、滚动体验、键盘快捷键（Enter发送/Ctrl+Enter换行）、窗口尺寸自适应 | Phase 4 |
| 5.6 | 前端防抖处理 | 代码运行按钮防抖（1秒），AI 发送按钮防抖 | Phase 4 |
| 5.7 | 端到端冒烟测试 | 完整用户旅程测试：建档→需求澄清→选方案→生成计划→逐日学习→代码练习→笔记生成→间隔复习 | 5.5 |

**验证标准**：完整的用户旅程无崩溃，所有功能闭环可用，APP 可打包分发。

---

## 关键风险与缓解

| 风险 | 影响 | 缓解措施 |
|------|------|---------|
| DeepSeek API 不稳定 | 对话功能不可用 | 支持配置备用 API 地址，错误时显示友好提示并重试 |
| Judge0 免费版并发限制 | 代码运行失败 | 前端防抖 + 请求队列 + 错误提示 |
| 上下文窗口溢出 | AI 丢失早期对话记忆 | 滑动窗口机制 + 关键信息摘要压缩 |
| Monaco Editor 包体积大 | 首次加载慢 | 使用动态 import，仅在代码练习时加载 |

---

## 技术约束

- 所有 API Key 从本地配置文件读取，不硬编码
- Skill 提示词作为 Rust 常量编译嵌入，前端不接触
- 流式响应通过 Tauri Event 系统推送
- 数据全量本地存储（SQLite），不上传云端
