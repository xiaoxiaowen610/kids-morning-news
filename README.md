# 小太阳早安新闻 · 儿童晨间新闻播报工作台

面向 **6–10 岁亲子家庭** 的儿童晨间新闻日更生产工作台（纯前端 React + TypeScript + Vite，内置本地防跨域代理），打通「选题抓取 → 去 AI 味剧本 → 双源逐句配音 → 9:16 1080P 成片与同步字幕导出」全流程。

## 核心工作流

1. **双源选题池**：支持主源（天聚数行 TianAPI）+ 备用源（聚合数据等）自动热备切换与零 Key 演示池；内置「防吓人安全过滤器」拦截负面突发事件，自动精选「黄金 3 条」（教育刚需 + 大热点转童趣 + 校园/自然暖闻）。
2. **去 AI 味三角色剧本工坊**：朵朵妹妹（好奇提问）、乐乐哥哥（贴心补充）、温暖爸爸（温和解答）三角色对话；支持内置温情绘本编剧引擎与可选 OpenAI 兼容大模型，实时检测禁用 AI 套话，支持逐句编辑、排序、停顿微调与寄语联动。
3. **双 TTS 逐句配音**：Fish Audio 主源 + MiniMax（支持 GroupId）/ OpenAI 兼容备源逐句合成与自动兜底，精准测量每句实际音频时长，保障音画与字幕严格对齐。
4. **9:16 实时预览与 1080P 成片导出**：
   - 采用 **方案 C（宫崎骏·日系动画晨间演播室风）** + **旁白驱动头版大字卡**，告别塑料感与低幼简笔画；
   - 支持 **Open-Meteo 免 Key 实时天气一键刷新**与自动穿衣小提示；
   - 支持 **1080×1920 / 720×1280 / 432×768** 清晰度、优先直出 **MP4**（不支持的浏览器自动回退 WebM）、可控/自定义 BGM、自定义角色头像与扒门槛片头视频、以及同步 `.srt` 字幕下载。

## 快速启动

```bash
npm install
npm run dev
```

启动后默认访问 `http://localhost:5174`。

### 常用命令

```bash
npm run dev      # 启动本地开发工作台（含 /api/proxy 防跨域代理）
npm run lint     # Oxlint 静态检查
npm run build    # TypeScript 类型检查 + 生产构建
npm run preview  # 本地预览生产构建（同样内置 /api/proxy）
```

## API 主备配置与本地防跨域代理

点击页面右上角 **「API 主备配置」** 即可配置各项 Key（仅保存在当前浏览器 `localStorage`，不上传第三方服务器）：

| 模块 | 主源 / 默认适配 | 备用源 / 说明 |
| :--- | :--- | :--- |
| **新闻源** | 天聚数行 TianAPI | 聚合数据 / 自定义 JSON 代理；未填 Key 自动启用精选演示池 |
| **TTS 配音** | Fish Audio（`s2-pro` + 三角色 Reference ID） | MiniMax（支持 `GroupId`）/ OpenAI 兼容接口；未填 Key 启用精准时长示范轨 |
| **剧本大模型（可选）** | OpenAI Chat Completions 兼容接口 | 关闭或失败时自动回退内置去 AI 味三角色编剧引擎 |
| **实时天气** | Open-Meteo（免 Key） | 内置 38 个国内常见城市坐标，其他城市自动地理编码 |

- **关于跨域（CORS）**：`vite.config.ts` 内置了 `/api/proxy` 与 `/api/proxy/health` 中间件，在 `npm run dev` / `npm run preview` 下默认开启本地代理转发，可直接避开天行、聚合、Fish Audio、MiniMax、LLM 的浏览器跨域限制；支持在配置抽屉内一键「测试连接」。

## 项目文档索引

- [AGENTS.md](./AGENTS.md)：AI Agent 协作与工程约束规范
- [docs/PRD.md](./docs/PRD.md)：产品设计文档（定位、4 步工作流、角色与验收指标）
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)：技术架构文档（系统架构、双源热备、代理协议、1080P 渲染管线）
- [docs/DESIGN_AND_ROADMAP.md](./docs/DESIGN_AND_ROADMAP.md)：方案 C 视觉规范与 P0/P1/P2 迭代路线图
