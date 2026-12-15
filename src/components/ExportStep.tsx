import { useState } from 'react'
import { CloudSun, Download, FileText, Film, Loader2, Plus, Trash2, Upload, X } from 'lucide-react'
import { buildSrtSubtitles } from '../services/scriptService'
import { exportMorningNewsVideo } from '../services/videoExporter'
import type { ExportedEpisodeRecord, NewsItem, ScriptLine, StudioSettings, WeatherCityItem } from '../types/news'

interface Props {
  settings: StudioSettings
  onSettingsChange: (s: StudioSettings) => void
  lines: ScriptLine[]
  newsPool: NewsItem[]
  history: ExportedEpisodeRecord[]
  onHistoryChange: (h: ExportedEpisodeRecord[]) => void
}

function downloadBlob(url: string, filename: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export default function ExportStep({ settings, onSettingsChange, lines, newsPool, history, onHistoryChange }: Props) {
  const [exporting, setExporting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [stage, setStage] = useState('')
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ url: string; sec: number; sizeMb: number } | null>(null)

  const updateCity = (id: string, patch: Partial<WeatherCityItem>) =>
    onSettingsChange({
      ...settings,
      weatherCities: settings.weatherCities.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    })

  const fileBase = `小太阳早安新闻_${settings.episodeDateLabel.replace(/\s+/g, '_')}`

  const handleExport = async () => {
    setExporting(true)
    setError('')
    setResult(null)
    try {
      const res = await exportMorningNewsVideo({
        lines,
        newsPool,
        settings,
        onProgress: (p, s) => {
          setProgress(p)
          setStage(s)
        },
      })
      setResult({ url: res.videoUrl, sec: res.durationSec, sizeMb: res.blob.size / 1024 / 1024 })
      const record: ExportedEpisodeRecord = {
        id: `ep-${Date.now()}`,
        dateLabel: settings.episodeDateLabel,
        title: newsPool.filter((n) => n.selected && n.safetyPassed)[0]?.title || settings.showTitle,
        newsCount: newsPool.filter((n) => n.selected && n.safetyPassed).length,
        durationSec: res.durationSec,
        createdAt: new Date().toLocaleString('zh-CN'),
        videoUrl: res.videoUrl,
        srtContent: buildSrtSubtitles(lines, settings.showPeekingIntro, settings.introDurationSec),
      }
      onHistoryChange([record, ...history].slice(0, 12))
    } catch (err) {
      setError(err instanceof Error ? err.message : '导出失败')
    } finally {
      setExporting(false)
    }
  }

  const handleSrt = (content?: string) => {
    const srt = content ?? buildSrtSubtitles(lines, settings.showPeekingIntro, settings.introDurationSec)
    const url = URL.createObjectURL(new Blob([srt], { type: 'text/plain;charset=utf-8' }))
    downloadBlob(url, `${fileBase}.srt`)
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }

  return (
    <section className="space-y-5">
      <div className="paper-card rounded-3xl p-5">
        <h2 className="text-[20px] font-extrabold text-[#2A221B]">成片版式与导出</h2>
        <p className="mt-1 text-[13px] text-[#6B5E52]">右侧预览和导出的视频完全一致。导出在浏览器里实时录制，时长等于整期节目时长。</p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="paper-soft flex items-center justify-between rounded-2xl px-4 py-3">
            <span className="text-[13px] font-semibold text-[#2A221B]">扒门槛探头片头</span>
            <input
              id="toggle-peeking-intro"
              type="checkbox"
              checked={settings.showPeekingIntro}
              onChange={(e) => onSettingsChange({ ...settings, showPeekingIntro: e.target.checked })}
              className="h-4 w-4 accent-[#F59E0B]"
            />
          </label>
          <label className="paper-soft flex items-center justify-between rounded-2xl px-4 py-3">
            <span className="text-[13px] font-semibold text-[#2A221B]">顶部天气胶囊条</span>
            <input
              id="toggle-weather-bar"
              type="checkbox"
              checked={settings.showWeatherBar}
              onChange={(e) => onSettingsChange({ ...settings, showWeatherBar: e.target.checked })}
              className="h-4 w-4 accent-[#F59E0B]"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] text-[#6B5E52]">节目名</span>
            <input className="field-input" value={settings.showTitle} onChange={(e) => onSettingsChange({ ...settings, showTitle: e.target.value })} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] text-[#6B5E52]">日期标签</span>
            <input className="field-input" value={settings.episodeDateLabel} onChange={(e) => onSettingsChange({ ...settings, episodeDateLabel: e.target.value })} />
          </label>
        </div>

        {settings.showPeekingIntro && (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl bg-[#FFFDF8] p-3 ring-1 ring-[#F3E8D4]">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#EBE0CE] bg-white px-3 py-2 text-[12.5px] font-semibold text-[#2A221B] hover:border-[#F59E0B]">
              <Upload size={15} />
              {settings.customIntroVideoName ? '更换片头视频' : '上传自拍的扒门槛片头'}
              <input
                id="intro-video-upload"
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  onSettingsChange({ ...settings, customIntroVideoUrl: URL.createObjectURL(f), customIntroVideoName: f.name })
                }}
              />
            </label>
            {settings.customIntroVideoName ? (
              <span className="inline-flex items-center gap-1.5 text-[12px] text-[#6B5E52]">
                {settings.customIntroVideoName}
                <button onClick={() => onSettingsChange({ ...settings, customIntroVideoUrl: undefined, customIntroVideoName: undefined })} className="text-[#9A8C7E] hover:text-[#BE123C]">
                  <X size={14} />
                </button>
              </span>
            ) : (
              <span className="text-[12px] text-[#9A8C7E]">未上传时使用内置绘本片头</span>
            )}
            <label className="ml-auto flex items-center gap-1.5 text-[12px] text-[#6B5E52]">
              片头时长
              <input
                type="number"
                min={1.8}
                max={8}
                step={0.2}
                value={settings.introDurationSec}
                onChange={(e) => onSettingsChange({ ...settings, introDurationSec: Number(e.target.value) || 3.2 })}
                className="font-mono-num w-16 rounded-md border border-[#EBE0CE] px-1.5 py-0.5"
              />
              秒
            </label>
          </div>
        )}
      </div>

      {settings.showWeatherBar && (
        <div className="paper-card rounded-3xl p-5">
          <p className="mb-3 flex items-center gap-1.5 text-[14px] font-bold text-[#2A221B]">
            <CloudSun size={16} className="text-[#F59E0B]" /> 天气胶囊城市（穿衣小提示建议 2–4 个字）
          </p>
          <div className="space-y-2">
            {settings.weatherCities.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center gap-2">
                <input className="field-input w-24" value={c.city} onChange={(e) => updateCity(c.id, { city: e.target.value })} />
                <input className="field-input font-mono-num w-20" value={c.temp} onChange={(e) => updateCity(c.id, { temp: e.target.value })} />
                <select className="field-input w-24" value={c.condition} onChange={(e) => updateCity(c.id, { condition: e.target.value as WeatherCityItem['condition'] })}>
                  <option value="sunny">晴</option>
                  <option value="cloudy">多云</option>
                  <option value="rain">雨</option>
                  <option value="snow">雪</option>
                  <option value="wind">大风</option>
                </select>
                <input className="field-input w-28 flex-1" value={c.kidTip} onChange={(e) => updateCity(c.id, { kidTip: e.target.value })} />
                <button
                  onClick={() => onSettingsChange({ ...settings, weatherCities: settings.weatherCities.filter((x) => x.id !== c.id) })}
                  className="rounded-lg p-1.5 text-[#9A8C7E] hover:bg-[#FFE4E6] hover:text-[#BE123C]"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
          <button
            id="add-weather-city"
            onClick={() =>
              onSettingsChange({
                ...settings,
                weatherCities: [...settings.weatherCities, { id: `c-${Date.now()}`, city: '新城市', temp: '15°C', condition: 'sunny', kidTip: '薄外套' }],
              })
            }
            className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#B45309]"
          >
            <Plus size={14} /> 添加城市
          </button>
        </div>
      )}

      <div className="paper-card rounded-3xl p-5">
        <div className="flex flex-wrap gap-2">
          <button
            id="export-video-btn"
            onClick={handleExport}
            disabled={exporting || lines.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-3 text-[14px] font-bold text-white transition hover:bg-[#EA580C] disabled:opacity-50"
          >
            {exporting ? <Loader2 size={17} className="animate-spin" /> : <Film size={17} />}
            {exporting ? `录制中 ${progress}%` : '导出 9:16 成片（.webm）'}
          </button>
          <button
            id="export-srt-btn"
            onClick={() => handleSrt()}
            disabled={lines.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-[#EBE0CE] bg-white px-5 py-3 text-[14px] font-semibold text-[#2A221B] hover:border-[#F59E0B] disabled:opacity-50"
          >
            <FileText size={17} /> 下载同步字幕（.srt）
          </button>
        </div>

        {exporting && (
          <div className="mt-4">
            <div className="h-2 overflow-hidden rounded-full bg-[#F3E8D4]">
              <div className="h-full rounded-full bg-[#F59E0B] transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-1.5 text-[12px] text-[#6B5E52]">{stage}（请保持本页在前台）</p>
          </div>
        )}
        {error && <p className="mt-3 rounded-xl bg-[#FFE4E6] px-3 py-2 text-[12.5px] text-[#BE123C]">{error}</p>}

        {result && (
          <div id="export-result" className="mt-4 flex flex-wrap gap-4 rounded-2xl bg-[#F0FDF4] p-4 ring-1 ring-[#BBF7D0]">
            <video src={result.url} controls playsInline className="aspect-[9/16] w-40 rounded-xl bg-black" />
            <div className="space-y-2">
              <p className="text-[14px] font-bold text-[#047857]">成片已生成</p>
              <p className="font-mono-num text-[12px] text-[#6B5E52]">
                {result.sec}s · {result.sizeMb.toFixed(1)} MB · 432×768
              </p>
              <button
                id="download-video-btn"
                onClick={() => downloadBlob(result.url, `${fileBase}.webm`)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#047857] px-4 py-2 text-[13px] font-bold text-white"
              >
                <Download size={15} /> 下载视频
              </button>
              <p className="max-w-xs text-[11.5px] leading-relaxed text-[#6B5E52]">
                抖音/视频号上传前可用剪映打开 .webm 转 MP4，并导入同名 .srt 字幕微调。
              </p>
            </div>
          </div>
        )}
      </div>

      {history.length > 0 && (
        <div className="paper-card rounded-3xl p-5">
          <p className="mb-3 text-[14px] font-bold text-[#2A221B]">往期导出记录</p>
          <ul className="space-y-2">
            {history.map((h) => (
              <li key={h.id} className="flex items-center gap-3 rounded-xl bg-[#FFFDF8] px-3 py-2 ring-1 ring-[#F3E8D4]">
                <span className="font-mono-num text-[11.5px] text-[#9A8C7E]">{h.dateLabel}</span>
                <span className="min-w-0 flex-1 truncate text-[12.5px] text-[#2A221B]">{h.title}</span>
                <span className="font-mono-num text-[11.5px] text-[#9A8C7E]">{h.durationSec}s</span>
                <button onClick={() => handleSrt(h.srtContent)} className="text-[12px] font-semibold text-[#B45309]">
                  字幕
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
