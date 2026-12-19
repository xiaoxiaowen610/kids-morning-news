# 小太阳早安新闻 · 技术架构文档

## 1. 总体架构

本项目采用 **「纯前端工作台 + Vite 本地同源转发代理」** 的轻量架构：所有状态管理、剧本编排、时间轴调度、音视频混音编码均在浏览器端完成；外部第三方 API 请求通过本地同源代理 `/api/proxy` 转发，绕过浏览器 CORS 限制且无需维护重量级后端服务。

```mermaid
flowchart LR
  subgraph Browser["浏览器端（React 19 + TS + Tailwind v4）"]
    UI["4 步工作台 UI\nNewsPool / Script / VoiceTts / Export"]
    Preview["9:16 实时预览舞台\nBroadcastPreviewPanel"]
    Timeline["统一时间轴引擎\ntimeline.ts + subtitleHighlight.ts"]
    Exporter["1080P 音视频导出引擎\nCanvas 2D + WebAudio + MediaRecorder"]
    Storage["持久化层\nlocalStorage（防 Blob 泄漏 + 跨天刷新）"]
    SmartFetch["smartFetch\nproxyFetch.ts"]
  end

  subgraph ViteServer["Vite Dev / Preview 同源中间件"]
    Proxy["/api/proxy & /api/proxy/health\nvite.config.ts"]
  end

  subgraph ExternalAPIs["外部服务（主备热备）"]
    NewsAPI["天聚数行 TianAPI / 聚合数据"]
    TtsAPI["Fish Audio / MiniMax / OpenAI TTS"]
    LlmAPI["OpenAI 兼容大模型（可选）"]
    WeatherAPI["Open-Meteo 免费实时天气"]
  end

  UI --> Storage
  UI --> Timeline
  Preview --> Timeline
  Exporter --> Timeline
  UI --> SmartFetch
  SmartFetch -->|默认同源转发| Proxy
  SmartFetch -.->|无代理时自动直连回退| ExternalAPIs
  Proxy --> NewsAPI
  Proxy --> TtsAPI
  Proxy --> LlmAPI
  Proxy --> WeatherAPI
```

---

## 2. 分层与模块设计

### 2.1 状态与数据模型（`src/types/news.ts`、`src/App.tsx`）
顶层状态集中在 `App.tsx`，按 4 个独立存储键持久化至 `localStorage`：
- `StudioSettings`（`kids_morning_news_settings_v1`）：双源新闻/TTS/LLM 配置、代理开关、天气城市、导出分辨率与格式、BGM 设置、自定义头像 DataURL、节目元信息与 `episodeDateYmd`。
- `NewsItem[]`（`kids_morning_news_pool_v1`）：候选新闻池、安全过滤结果、勾选状态与压缩后的自定义实图 DataURL。
- `ScriptLine[]`（`kids_morning_news_script_v1`）：剧本逐句台词、角色、情绪、停顿时长、预估与实测时长；**落盘时剥离临时 `blob:` 音频链接**，刷新后需重新配音。
- `ExportedEpisodeRecord[]`（`kids_morning_news_history_v1`）：最近 12 期导出元数据与完整 `.srt` 字幕文本。

### 2.2 本地防跨域代理协议（`vite.config.ts` & `src/services/proxyFetch.ts`）
- **健康检测**：`GET /api/proxy/health` 返回 `{ ok: true, mode: "vite-local-proxy" }`，前端缓存检测结果并在配置抽屉展示代理就绪态。
- **请求转发**：客户端向 `/api/proxy` 发送请求，通过自定义请求头携带目标信息：
  - `x-proxy-target`：完整 `http://` 或 `https://` 目标地址；
  - `x-proxy-headers`：JSON 序列化的上游请求头（如 `Authorization`、`model`、`Content-Type`）；
  - 原始请求体透传，上游响应状态码、`Content-Type` 与原始二进制流（音频/JSON）原样返回，并附带 `X-Proxied-By: kids-morning-news-vite`。
- **自动回退**：若部署到无代理的纯静态托管，首次请求 `/api/proxy` 返回无 `X-Proxied-By` 标记的 `404` 时，`smartFetch` 自动缓存代理不可用状态并无缝切换为浏览器直连。

### 2.3 双源热备状态机

#### 新闻抓取热备（`src/services/newsService.ts`）
1. 主源启用且配置 Key → 请求并解析（兼容 TianAPI `result.newslist`、聚合 `result.data`、通用 `articles`/`data`）→ 执行 `evaluateNewsItem` 安全过滤与栏目归类 → `selectGoldenThree` 精选 3 条。
2. 主源失败或未配置 → 记录原因日志 → 自动切换按量备源重试。
3. 主备均不可用 → 降级加载本地 `CURATED_DAILY_NEWS` 零 Key 演示池。

#### TTS 逐句热备（`src/services/ttsService.ts`）
1. 逐句执行 `synthesizeScriptLineWithFailover`：
   - 主源 Fish Audio（`POST /v1/tts`，Header 传 `model`，Body 传 `reference_id`）；
   - 失败或仅配置备源时切换备源（自动识别 MiniMax `t2a_v2` 并附加 `GroupId` 查询参数与 hex 音频解码，或按 OpenAI `audio/speech` 协议请求）；
   - 通过 `AudioContext.decodeAudioData` 实测返回音频的精准时长（秒）；
   - 双源不可达或零 Key 模式下，通过纯前端 PCM 合成柔和五声音阶提示音 WAV（`createGentleDemoCueWav`），保留真实错误诊断日志，确保时间轴与视频导出始终可运行。

### 2.4 实时天气服务（`src/services/weatherService.ts`）
- 内置 38 个国内常见城市经纬度映射，直接并发请求 Open-Meteo `forecast`（`temperature_2m, weather_code, wind_speed_10m`）；
- 未内置的城市自动调用 Open-Meteo Geocoding API（`language=zh`）反查坐标；
- 根据 WMO 天气码、风速与温度自动映射图标枚举与 2–4 字儿童穿衣提示。

---

## 3. 1:1 实时预览与 1080P 音视频导出引擎

### 3.1 共享时间轴与关键词高亮
- `src/services/timeline.ts`：`buildPreviewTimeline` 按「可选片头时长 + 每句 `audioDurationSec ?? estimatedSec` + `pauseAfterMs`」构建唯一时间轴，被 `BroadcastPreviewPanel.tsx`、`videoExporter.ts` 与 `scriptService.ts`（SRT 导出）共同遵循。
- `src/services/subtitleHighlight.ts`：`tokenizeSubtitleHighlights` 与 `flattenHighlightChars` 统一识别引号重点短语与节目关键词，在预览 JSX 与 Canvas 逐字绘制中渲染一致的琥珀金高亮。

### 3.2 高清 Canvas 渲染与零截断字幕排版（`src/services/videoExporter.ts`）
- **逻辑坐标系缩放**：所有排版均基于 `432×768` 逻辑坐标系，通过 `ctx.setTransform(scale, 0, 0, scale, 0, 0)` 无损放大至：
  - `432×768`（scale `1.0`，2.6 Mbps）
  - `720×1280`（scale `1.667`，5.2 Mbps）
  - `1080×1920`（scale `2.5`，8.5 Mbps）
- **图片等比裁切与演播室大字卡**：`drawCoverImage` 保持原图宽高比铺满画框不拉伸；无自定义配图的新闻段落启用 `blur(2px)` 晨景底图 + 栏目渐变光罩 + 居中衬线大标题与「孩子视角」高亮条。
- **零截断自适应字幕（`fitHighlightSubtitleLines`）**：从 `17.5px` 向下探测候选字号（`17.5 → 16.2 → 15 → 13.8 → 12.6 → 11.5`），直到全句换行总高度完全落入字幕框 `maxHeight` 内，确保任何长度台词均不裁剪、不加省略号。

### 3.3 Web Audio 混音与 MediaRecorder 编码
- 创建独立 `AudioContext` + `MediaStreamDestination`：
  - **BGM 轨**：支持用户上传自定义音频（解码并 `loop = true`）或内置八音盒正弦波旋律，音量受 `bgmEnabled` 与 `bgmVolume`（0–100%）实时控制；
  - **人声轨**：将所有已合成句子的 `AudioBuffer` 按时间轴精确偏移（`baseStart + seg.startSec`）调度到 `voiceGain`；
- 将 `canvas.captureStream(30)` 视频轨与 `audioDest.stream` 音频轨合并为 `MediaStream`，通过 `pickRecorderMime` 按偏好顺序探测浏览器支持格式（优先 `video/mp4;codecs=avc1...,mp4a...`，不支持则自动回退 `video/webm;codecs=vp9/vp8,opus`）。
- **容错与可取消**：支持 `AbortSignal` 随时中断录制并回收所有 MediaStream Tracks 与 AudioContext；辅以 250ms `setInterval` 心跳兜底，防止标签页临时降频导致录制挂死。

---

## 4. 持久化、内存管理与安全边界

- **跨天日期自动刷新**：`storage.ts` 对比持久化中的 `episodeDateYmd` 与当日 `YYYY-MM-DD`，跨天自动更新 `episodeDateLabel`。
- **存储配额保护**：新闻配图（`NewsPoolStep.tsx`）上传时压缩为长边 ≤ 1080px JPEG（质量 0.82）；自定义头像（`ExportStep.tsx`）居中裁切压缩为 480×480 JPEG（质量 0.85），避免触及 `localStorage` 5MB 上限。
- **ObjectURL 生命周期管理**：音频重合成、片头/BGM 替换、重新导出视频、开启新一期时均主动调用 `URL.revokeObjectURL`；`VoiceTtsStep.tsx` 通过单例 `activeAudioRef` 杜绝连点叠音。
- **安全与部署建议**：
  - 当前所有 API Key 仅存本机浏览器 `localStorage`，适合单机本地自用日更；
  - 如需公网多人部署，建议将 `vite.config.ts` 中的 `/api/proxy` 替换为带鉴权与域名白名单的 Cloudflare Workers / Vercel Edge Function，并将 API Key 移至服务端环境变量。
