# AGENTS.md — 小太阳早安新闻开发协作指南

本文件面向参与本仓库开发的 AI Agent 与协作者，约定技术栈、目录结构、核心不变量（Invariants）与变更规范。

## 1. 项目概况与技术栈

- **产品**：小太阳早安新闻（面向 6–10 岁亲子家庭的儿童晨间新闻日更工作台）
- **形态**：纯前端 SPA + Vite 本地防跨域代理中间件（无独立数据库，业务状态持久化于 `localStorage`）
- **核心技术栈**：
  - React 19 + TypeScript 7（`strict`、`noUnusedLocals`、`verbatimModuleSyntax`）
  - Vite 8 + Tailwind CSS v4（`@tailwindcss/vite`）
  - 图标：`lucide-react`；静态检查：`oxlint`
  - 音视频合成：原生 Web Audio API + HTML5 2D Canvas + `MediaRecorder`

## 2. 常用命令

```bash
npm install      # 安装依赖
npm run dev      # 启动开发工作台（默认 5174 端口，含 /api/proxy）
npm run lint     # 运行 oxlint（必须 0 errors、0 warnings）
npm run build    # 运行 tsc -b && vite build（提交前必须通过）
npm run preview  # 预览生产构建（同样含 /api/proxy）
```

## 3. 目录地图

```text
vite.config.ts                    # Vite 配置 + 本地防跨域代理插件（/api/proxy, /api/proxy/health）
index.html                        # 字体引入（Noto Sans SC / Noto Serif SC / JetBrains Mono）
src/
  App.tsx                         # 4 步工作流状态总控、localStorage 同步与「开启新一期」重置
  types/news.ts                   # 全局领域类型（NewsItem / ScriptLine / StudioSettings 等）
  data/
    defaults.ts                   # 三角色设定、开场寄语、默认天气城市、精选演示池、默认设置
    storybookAssets.ts            # 方案 C 真实插画与头像资源、栏目氛围主题（SLOT_STUDIO_THEMES）
  services/
    proxyFetch.ts                 # 统一请求封装：优先走 /api/proxy，无代理时自动回退直连
    newsService.ts                # 双源抓取热备、防吓人关键词安全过滤、黄金 3 条自动筛选、连通性测试
    scriptService.ts              # 去 AI 味检测、内置三角色编剧、可选 LLM 编剧、SRT 字幕生成
    ttsService.ts                 # Fish Audio 主源 + MiniMax/OpenAI 备源热备、时长测算、零 Key 示范音轨
    weatherService.ts             # Open-Meteo 免 Key 实时天气抓取与儿童穿衣提示生成
    subtitleHighlight.ts          # 重点词高亮分词（预览与导出共用）
    timeline.ts                   # 统一时间轴计算与段定位（预览与导出共用）
    videoExporter.ts              # 9:16 高清 Canvas（432P/720P/1080P）+ WebAudio + MediaRecorder 导出
    storage.ts                    # localStorage 读写、跨天日期自动刷新、Blob URL 清理
  components/
    TopHeader.tsx                 # 顶部步骤条、接入状态点、「开启新一期」与配置入口
    NewsPoolStep.tsx              # 步骤 1：双源选题池、演播室大字卡、手动加新闻、图片压缩上传
    ScriptWorkshopStep.tsx        # 步骤 2：开场寄语联动、去 AI 味剧本编辑、排序与试听
    VoiceTtsStep.tsx              # 步骤 3：逐句配音、进度追踪、防叠音单句试听
    ExportStep.tsx                # 步骤 4：版式/片头/BGM/自定义头像/实时天气/1080P MP4 导出与历史
    BroadcastPreviewPanel.tsx     # 右侧常驻 9:16 方案 C 实时预览舞台
    ApiConfigDrawer.tsx           # API 主备配置抽屉与 5 组「测试连接」
docs/
  PRD.md                          # 产品设计文档
  ARCHITECTURE.md                 # 技术架构文档
  DESIGN_AND_ROADMAP.md           # 视觉规范（方案 C）与迭代路线图
```

## 4. 必须遵守的核心不变量（Invariants）

1. **预览与导出 1:1 严格一致**：
   - 修改 9:16 视觉版式、色值、演播室大字卡、角色画框或字幕样式时，**必须同步修改** `BroadcastPreviewPanel.tsx` 与 `videoExporter.ts`，并复用 `timeline.ts` 与 `subtitleHighlight.ts`。
2. **台词零截断铁律**：
   - 字幕区禁止使用会裁剪长台词的固定行数上限（如 `line-clamp-3` 或 `maxLines = 3`）。长句（60–85 字）必须通过字号自适应确保 100% 完整展示。
3. **禁止引入塑料几何 SVG 插画**：
   - 已锁定「方案 C · 日系动画晨间演播室风」与「旁白驱动头版大字卡」路线；不要再用简陋几何 SVG 充当新闻配图。
4. **外部 API 请求一律走 `smartFetch`**：
   - 任何新增外部 HTTP 请求必须通过 `src/services/proxyFetch.ts` 的 `smartFetch` 发起，以兼容本地 `/api/proxy` 防跨域代理与纯静态回退。
5. **浏览器存储与内存卫生**：
   - `blob:` URL 绝不可持久化进 `localStorage`（需在 `storage.ts` 中过滤）；
   - 上传的图片/头像写入 `localStorage` 前必须经 Canvas 压缩为 JPEG DataURL（配图长边 ≤ 1080px，头像 ≤ 480×480）；
   - 替换或卸载 `URL.createObjectURL` 生成的音频、视频、BGM 时，必须调用 `URL.revokeObjectURL` 释放内存；
   - 试听音频前必须先停止上一条播放（防叠音）。
6. **错误不可静默吞掉**：
   - 主备切换或接口失败必须在日志或 UI 反馈中保留真实错误原因（HTTP 状态码或异常信息），便于排查 Key 与额度问题。

## 5. 代码与验证规范

- 遵守 React 19 Hook 规则：不要在 render 阶段直接读写 `ref.current`（统一放在 `useEffect` 或事件回调中）。
- 新增设置字段时，必须在 `src/types/news.ts`、`src/data/defaults.ts`、`src/services/storage.ts` 三处保持向后兼容（防止旧 `localStorage` 数据缺少新字段报错）。
- 每次改动完成后必须通过 `npm run lint`（0 warning / 0 error）与 `npm run build`。
