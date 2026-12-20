# 小太阳早安新闻 · 儿童晨间新闻自动化视频工厂

面向 **6–10 岁亲子家庭** 的每日 3 分钟竖屏早安新闻生产线，同时提供 **Web 可视化预览工作台**（React 19 + TypeScript + Vite + Canvas2D）和 **570 行单文件 CLI 无人值守出片管线**（Node.js + Fish Audio + Headless Chrome + FFmpeg）。

只需一份纯 JSON 剧本文件（`episodes/YYYY-MM-DD.json`），一条命令即可在本地全自动生成 **1080×1920 H.264/AAC 成片 MP4 + 精确 `.srt` 字幕 + 发布文案与来源清单**，零视频框架、零服务器月租。

## 核心特性（V4「窗边电台」）

1. **V4「窗边电台」9:16 广播级版式**：
   - 锁定 `432×768` 逻辑坐标系（2.5× 整数放大至 `1080×1920`），Web 预览与 CLI 无头成片 1:1 像素同构；
   - 开场采用早餐桌全家插画 + Open-Meteo 6 城实况天气，正片无缝切入全出血窗景 + 顶部新闻大标题；
   - 全片对话气泡几何坐标锁死零跳动，只展示当前说话人单头像，统一 `22px` 大字号并严格避让抖音/视频号底部与右侧安全区。
2. **CLI 无人值守出片管线（`scripts/generate-episode.mjs`）**：
   - **Fish Audio `s2-pro` 三固定角色原声**（朵朵妹妹 / 乐乐哥哥 / 温暖爸爸），按 `SHA-1(voiceId + text)` 本地缓存，改 1 句只重合成 1 句；失败重试但严禁静默降级为提示音；
   - **音频驱动时间轴**：逐句 FFmpeg `-16 LUFS` 响度归一化 + 50 行纯数学合成零版权五声音阶早安八音盒 BGM + `ffprobe` 实测时长同步生成视频轨与 `.srt` 字幕，音画零漂移；
   - **白嫖浏览器中文排版**：Headless Chrome 直接渲染 HTML/CSS 截帧，原生享受 `text-wrap: balance` 与 `line-break: strict` 标点避头尾，告别长句截断。
3. **Web 可视化工作台**：
   - 保留完整浏览器端选题池（防吓人安全过滤）、去 AI 味三角色编剧工坊、Open-Meteo 免 Key 天气刷新、安全区遮挡模拟与 1080P Canvas 导出能力，适合偶尔人工改稿与样式预览。

## 快速开始

### 1. 环境准备

- **Node.js** `>= 20`（实测 `v22`）
- **FFmpeg / ffprobe**（CLI 自动出片必需，macOS 可用 `brew install ffmpeg`）
- **Google Chrome**（CLI 无头截帧必需，支持通过 `CHROME_BIN` 自定义路径）

```bash
npm install
cp .env.example .env
# 在 .env 中填入你的 FISH_API_KEY（.env 已在 .gitignore 中忽略，切勿提交）
```

### 2. CLI 一键生成 1080P 完整节目（无人值守主力）

```bash
# 使用仓库自带的示例剧本（2026-12-20）直接出片
npm run generate:episode -- episodes/2026-12-20.json

# 如需关闭内置八音盒 BGM
npm run generate:episode -- episodes/2026-12-20.json --no-bgm
```

生成产物自动输出到 `outputs/YYYY-MM-DD/`（已在 `.gitignore` 中忽略）：
- `episode-YYYY-MM-DD-v4-1080p.mp4` — 1080×1920 30fps H.264 + 192k AAC 成片
- `episode-YYYY-MM-DD.srt` — 毫秒级同步字幕
- `publish-copy.md` — 抖音 / 视频号 / 小红书推荐标题、简介与新闻出处清单
- `report.json` — 逐句时长与音色生成报告

### 3. 启动 Web 预览工作台

```bash
npm run dev      # 启动本地开发工作台（默认 http://localhost:5174，含 /api/proxy 防跨域代理）
npm run lint     # Oxlint 静态检查
npm run build    # TypeScript 类型检查 + 生产构建
npm run preview  # 本地预览生产构建
```

## API 配置与数据源说明

| 模块 | 默认方案 | 备选 / 说明 |
| :--- | :--- | :--- |
| **TTS 配音** | Fish Audio（`s2-pro` + 三角色 Reference ID） | CLI 读 `.env` 的 `FISH_API_KEY`；Web 端支持 MiniMax / OpenAI 兼容备源 |
| **实时天气** | Open-Meteo（完全免费、免 Key） | 支持国内常见城市坐标与地理编码 |
| **新闻源** | 权威公开报道 / RSS → `episodes/YYYY-MM-DD.json` | Web 端亦支持配置天聚数行 TianAPI / 聚合数据（仅存本地 `localStorage`） |
| **BGM 配乐** | 内置五声音阶正弦波合成 WAV | 零版权风险、零外部音频依赖 |

## 项目文档索引

- [AGENTS.md](./AGENTS.md)：AI Agent 协作与工程约束规范
- [docs/PRD.md](./docs/PRD.md)：产品设计文档（定位、工作流、角色与验收指标）
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)：技术架构文档（系统架构、代理协议、1080P 渲染管线）
- [docs/DESIGN_AND_ROADMAP.md](./docs/DESIGN_AND_ROADMAP.md)：视觉规范与迭代路线图
