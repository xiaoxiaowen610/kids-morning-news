import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  CloudSun,
  Download,
  FileText,
  Film,
  ImagePlus,
  Loader2,
  Music,
  Plus,
  RefreshCw,
  Square,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react'
import { SPEAKER_PROFILES } from '../data/defaults'
import { getSpeakerAvatar } from '../data/storybookAssets'
import { buildSrtSubtitles } from '../services/scriptService'
import { detectSupportedVideoFormats, exportMorningNewsVideo } from '../services/videoExporter'
import { refreshLiveWeather } from '../services/weatherService'
import type {
  ExportFormatPreference,
  ExportResolution,
  ExportedEpisodeRecord,
  NewsItem,
  ScriptLine,
  SpeakerRole,
  StudioSettings,
  WeatherCityItem,
} from '../types/news'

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

const RESOLUTION_OPTIONS: { value: ExportResolution; label: string; hint: string }[] = [
  { value: '1080x1920', label: '1080×1920（超清 1080P）', hint: '推荐抖音/视频号直接发布' },
  { value: '720x1280', label: '720×1280（高清 720P）', hint: '体积适中，录制更流畅' },
  { value: '432x768', label: '432×768（快速预览）', hint: '小体积快速试看' },
]

export default function ExportStep({ settings, onSettingsChange, lines, newsPool, history, onHistoryChange }: Props) {
  const [exporting, setExporting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [stage, setStage] = useState('')
  const [error, setError] = useState('')
  const [weatherLoading, setWeatherLoading] = useState(false)
  const [weatherNote, setWeatherNote] = useState('')
  const [result, setResult] = useState<{
    url: string
    sec: number
    sizeMb: number
    ext: 'mp4' | 'webm'
    width: number
    height: number
  } | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const formatSupport = useMemo(() => detectSupportedVideoFormats(), [])
  const unvoicedCount = lines.filter((l) => l.ttsStatus === 'idle').length

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const updateCity = (id: string, patch: Partial<WeatherCityItem>) =>
    onSettingsChange({
      ...settings,
      weatherCities: settings.weatherCities.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    })

  const fileBase = `小太阳早安新闻_${settings.episodeDateLabel.replace(/\s+/g, '_')}`

  const handleRefreshWeather = async () => {
    if (settings.weatherCities.length === 0) return
    setWeatherLoading(true)
    setWeatherNote('')
    const res = await refreshLiveWeather(settings.weatherCities, settings.useLocalProxy)
    onSettingsChange({
      ...settings,
      weatherCities: res.cities,
      weatherUpdatedAt: res.updatedAt,
    })
    if (res.failedCities.length === 0) {
      setWeatherNote(`已更新 ${res.updatedCount} 个城市实时天气与穿衣小提示（${res.updatedAt}）`)
    } else if (res.updatedCount > 0) {
      setWeatherNote(`已更新 ${res.updatedCount} 个城市；未获取到：${res.failedCities.join('、')}`)
    } else {
      setWeatherNote('实时天气刷新失败，请检查网络连接或手动填写温度。')
    }
    setWeatherLoading(false)
  }

  const handleExport = async () => {
    if (result?.url.startsWith('blob:')) {
      URL.revokeObjectURL(result.url)
    }
    const controller = new AbortController()
    abortRef.current = controller
    setExporting(true)
    setError('')
    setResult(null)
    setProgress(0)
    try {
      const res = await exportMorningNewsVideo({
        lines,
        newsPool,
        settings,
        signal: controller.signal,
        onProgress: (p, s) => {
          setProgress(p)
          setStage(s)
        },
      })
      setResult({
        url: res.videoUrl,
        sec: res.durationSec,
        sizeMb: res.blob.size / 1024 / 1024,
        ext: res.extension,
        width: res.width,
        height: res.height,
      })
      const record: ExportedEpisodeRecord = {
        id: `ep-${Date.now()}`,
        dateLabel: settings.episodeDateLabel,
        title: newsPool.filter((n) => n.selected && n.safetyPassed)[0]?.title || settings.showTitle,
        newsCount: newsPool.filter((n) => n.selected && n.safetyPassed).length,
        durationSec: res.durationSec,
        createdAt: new Date().toLocaleString('zh-CN'),
        resolution: settings.exportResolution,
        formatExt: res.extension,
        videoUrl: res.videoUrl,
        srtContent: buildSrtSubtitles(lines, settings.showPeekingIntro, settings.introDurationSec),
      }
      onHistoryChange([record, ...history].slice(0, 12))
    } catch (err) {
      setError(err instanceof Error ? err.message : '导出失败')
    } finally {
      abortRef.current = null
      setExporting(false)
    }
  }

  const handleCancelExport = () => {
    abortRef.current?.abort()
  }

  const handleSrt = (content?: string) => {
    const srt = content ?? buildSrtSubtitles(lines, settings.showPeekingIntro, settings.introDurationSec)
    const url = URL.createObjectURL(new Blob([srt], { type: 'text/plain;charset=utf-8' }))
    downloadBlob(url, `${fileBase}.srt`)
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }

  const replaceIntroVideo = (file: File | undefined) => {
    if (!file) return
    if (settings.customIntroVideoUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(settings.customIntroVideoUrl)
    }
    onSettingsChange({ ...settings, customIntroVideoUrl: URL.createObjectURL(file), customIntroVideoName: file.name })
  }

  const clearIntroVideo = () => {
    if (settings.customIntroVideoUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(settings.customIntroVideoUrl)
    }
    onSettingsChange({ ...settings, customIntroVideoUrl: undefined, customIntroVideoName: undefined })
  }

  const replaceCustomBgm = (file: File | undefined) => {
    if (!file) return
    if (settings.customBgmUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(settings.customBgmUrl)
    }
    onSettingsChange({ ...settings, bgmEnabled: true, customBgmUrl: URL.createObjectURL(file), customBgmName: file.name })
  }

  const clearCustomBgm = () => {
    if (settings.customBgmUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(settings.customBgmUrl)
    }
    onSettingsChange({ ...settings, customBgmUrl: undefined, customBgmName: undefined })
  }

  const compressAvatarToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file)
      const img = new Image()
      img.onload = () => {
        try {
          const size = 480
          const canvas = document.createElement('canvas')
          canvas.width = size
          canvas.height = size
          const ctx = canvas.getContext('2d')
          if (!ctx) throw new Error('no-ctx')
          const scale = Math.max(size / img.width, size / img.height)
          const dw = img.width * scale
          const dh = img.height * scale
          ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh)
          resolve(canvas.toDataURL('image/jpeg', 0.85))
        } catch (err) {
          reject(err)
        } finally {
          URL.revokeObjectURL(url)
        }
      }
      img.onerror = () => {
        URL.revokeObjectURL(url)
        reject(new Error('头像读取失败'))
      }
      img.src = url
    })

  const handleAvatarUpload = async (role: SpeakerRole, file: File | undefined) => {
    if (!file) return
    try {
      const dataUrl = await compressAvatarToDataUrl(file)
      onSettingsChange({
        ...settings,
        customAvatars: {
          ...settings.customAvatars,
          [role]: dataUrl,
        },
      })
    } catch {
      setError('角色头像读取失败，请换一张 JPG/PNG 图片重试。')
    }
  }

  const resetAvatar = (role: SpeakerRole) => {
    const next = { ...settings.customAvatars }
    delete next[role]
    onSettingsChange({ ...settings, customAvatars: next })
  }

  const effectiveExt =
    settings.exportFormat === 'webm'
      ? 'webm'
      : formatSupport.supportsMp4
        ? 'mp4'
        : 'webm'

  return (
    <section className="space-y-5">
      <div className="paper-card rounded-3xl p-5">
        <h2 className="text-[20px] font-extrabold text-[#2A221B]">成片版式与导出</h2>
        <p className="mt-1 text-[13px] text-[#6B5E52]">
          右侧预览和导出的视频完全一致。现已支持 1080P 高清画布与优先 MP4 直出，导出时可随时取消。
        </p>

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
            <input
              className="field-input"
              value={settings.showTitle}
              onChange={(e) => onSettingsChange({ ...settings, showTitle: e.target.value })}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] text-[#6B5E52]">日期标签</span>
            <input
              className="field-input"
              value={settings.episodeDateLabel}
              onChange={(e) => onSettingsChange({ ...settings, episodeDateLabel: e.target.value })}
            />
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
                onChange={(e) => replaceIntroVideo(e.target.files?.[0])}
              />
            </label>
            {settings.customIntroVideoName ? (
              <span className="inline-flex items-center gap-1.5 text-[12px] text-[#6B5E52]">
                {settings.customIntroVideoName}
                <button onClick={clearIntroVideo} className="text-[#9A8C7E] hover:text-[#BE123C]">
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

        <div className="mt-3 rounded-2xl bg-[#FFFDF8] p-3.5 ring-1 ring-[#F3E8D4]">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-[#2A221B]">
              <input
                type="checkbox"
                checked={settings.bgmEnabled}
                onChange={(e) => onSettingsChange({ ...settings, bgmEnabled: e.target.checked })}
                className="h-4 w-4 accent-[#F59E0B]"
              />
              <Music size={15} className="text-[#F59E0B]" />
              早安背景音乐（BGM）
            </label>
            {settings.bgmEnabled && (
              <>
                <label className="flex items-center gap-2 text-[12px] text-[#6B5E52]">
                  音量
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={settings.bgmVolume}
                    onChange={(e) => onSettingsChange({ ...settings, bgmVolume: Number(e.target.value) })}
                    className="w-24 accent-[#F59E0B]"
                  />
                  <span className="font-mono-num w-8 text-[11.5px]">{settings.bgmVolume}%</span>
                </label>
                <label className="ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#EBE0CE] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#6B5E52] hover:border-[#F59E0B]">
                  <Upload size={13} />
                  {settings.customBgmName ? '换 BGM' : '上传自定义 BGM'}
                  <input
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => replaceCustomBgm(e.target.files?.[0])}
                  />
                </label>
                {settings.customBgmName && (
                  <span className="inline-flex items-center gap-1 text-[11.5px] text-[#6B5E52]">
                    {settings.customBgmName}
                    <button onClick={clearCustomBgm} className="text-[#9A8C7E] hover:text-[#BE123C]">
                      <X size={13} />
                    </button>
                  </span>
                )}
              </>
            )}
          </div>
        </div>
        <div className="mt-3 rounded-2xl bg-[#FFFDF8] p-3.5 ring-1 ring-[#F3E8D4]">
          <p className="mb-2.5 flex items-center gap-1.5 text-[12.5px] font-bold text-[#2A221B]">
            <Users size={15} className="text-[#2176AE]" /> 主播角色形象（支持自定义上传专属头像）
          </p>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {(Object.keys(SPEAKER_PROFILES) as SpeakerRole[]).map((role) => {
              const p = SPEAKER_PROFILES[role]
              const hasCustom = !!settings.customAvatars?.[role]
              return (
                <div
                  key={role}
                  className="flex items-center gap-2.5 rounded-xl bg-white p-2 ring-1 ring-[#EBE0CE]"
                >
                  <img
                    src={getSpeakerAvatar(role, settings.customAvatars)}
                    alt={p.name}
                    className="h-11 w-11 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-bold text-[#2A221B]">{p.name}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#2176AE] hover:underline">
                        <ImagePlus size={12} /> 换头像
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => void handleAvatarUpload(role, e.target.files?.[0])}
                        />
                      </label>
                      {hasCustom && (
                        <button
                          type="button"
                          onClick={() => resetAvatar(role)}
                          className="text-[11px] text-[#9A8C7E] hover:text-[#BE123C]"
                        >
                          恢复默认
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {settings.showWeatherBar && (
        <div className="paper-card rounded-3xl p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[14px] font-bold text-[#2A221B]">
              <CloudSun size={16} className="text-[#F59E0B]" /> 天气胶囊城市（穿衣小提示建议 2–4 个字）
            </p>
            <button
              id="refresh-weather-btn"
              onClick={handleRefreshWeather}
              disabled={weatherLoading || settings.weatherCities.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-3 py-1.5 text-[12px] font-bold text-[#B45309] transition hover:bg-[#FEF3C7] disabled:opacity-50"
            >
              <RefreshCw size={13} className={weatherLoading ? 'animate-spin' : ''} />
              {weatherLoading ? '获取实时天气中…' : '一键刷新实时天气'}
            </button>
          </div>
          {(weatherNote || settings.weatherUpdatedAt) && (
            <p className="mb-3 rounded-xl bg-[#FFFDF8] px-3 py-1.5 text-[11.5px] text-[#6B5E52] ring-1 ring-[#F3E8D4]">
              {weatherNote || `上次实时刷新：${settings.weatherUpdatedAt}（Open-Meteo 免费实时数据源）`}
            </p>
          )}
          <div className="space-y-2">
            {settings.weatherCities.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center gap-2">
                <input className="field-input w-24" value={c.city} onChange={(e) => updateCity(c.id, { city: e.target.value })} />
                <input className="field-input font-mono-num w-20" value={c.temp} onChange={(e) => updateCity(c.id, { temp: e.target.value })} />
                <select
                  className="field-input w-24"
                  value={c.condition}
                  onChange={(e) => updateCity(c.id, { condition: e.target.value as WeatherCityItem['condition'] })}
                >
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
                weatherCities: [...settings.weatherCities, { id: `c-${Date.now()}`, city: '南京', temp: '15°C', condition: 'sunny', kidTip: '薄外套' }],
              })
            }
            className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#B45309]"
          >
            <Plus size={14} /> 添加城市
          </button>
        </div>
      )}

      <div className="paper-card rounded-3xl p-5">
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-[#6B5E52]">导出清晰度</span>
            <select
              id="export-resolution-select"
              className="field-input"
              value={settings.exportResolution}
              onChange={(e) => onSettingsChange({ ...settings, exportResolution: e.target.value as ExportResolution })}
            >
              {RESOLUTION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-[#6B5E52]">封装格式</span>
            <select
              id="export-format-select"
              className="field-input"
              value={settings.exportFormat}
              onChange={(e) => onSettingsChange({ ...settings, exportFormat: e.target.value as ExportFormatPreference })}
            >
              <option value="auto">
                自动（优先 MP4{formatSupport.supportsMp4 ? ' · 当前浏览器支持直出' : ' · 将自动回退 WebM'}）
              </option>
              <option value="mp4" disabled={!formatSupport.supportsMp4}>
                MP4（H.264 + AAC）{!formatSupport.supportsMp4 ? ' - 当前浏览器不支持' : ''}
              </option>
              <option value="webm">WebM（VP9/VP8 + Opus）</option>
            </select>
          </label>
        </div>

        {unvoicedCount > 0 && (
          <p className="mb-4 flex items-center gap-2 rounded-2xl bg-[#FFFBEB] px-3.5 py-2.5 text-[12px] text-[#92400E] ring-1 ring-[#FDE68A]">
            <AlertTriangle size={15} className="shrink-0 text-[#F59E0B]" />
            当前还有 <span className="font-mono-num font-bold">{unvoicedCount}</span> 句台词尚未配音，导出时这些句子只会显示字幕和背景音；建议先在第 3 步完成配音。
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            id="export-video-btn"
            onClick={handleExport}
            disabled={exporting || lines.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-3 text-[14px] font-bold text-white transition hover:bg-[#EA580C] disabled:opacity-50"
          >
            {exporting ? <Loader2 size={17} className="animate-spin" /> : <Film size={17} />}
            {exporting ? `录制中 ${progress}%` : `导出 ${settings.exportResolution} 成片（.${effectiveExt}）`}
          </button>
          {exporting && (
            <button
              id="cancel-export-btn"
              onClick={handleCancelExport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FCA5A5] bg-[#FFF1F2] px-4 py-3 text-[13px] font-bold text-[#BE123C] hover:bg-[#FFE4E6]"
            >
              <Square size={14} /> 取消导出
            </button>
          )}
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
            <p className="mt-1.5 text-[12px] text-[#6B5E52]">{stage}（建议保持本页在前台以保证最高帧率）</p>
          </div>
        )}
        {error && <p className="mt-3 rounded-xl bg-[#FFE4E6] px-3 py-2 text-[12.5px] text-[#BE123C]">{error}</p>}

        {result && (
          <div id="export-result" className="mt-4 flex flex-wrap gap-4 rounded-2xl bg-[#F0FDF4] p-4 ring-1 ring-[#BBF7D0]">
            <video src={result.url} controls playsInline className="aspect-[9/16] w-40 rounded-xl bg-black" />
            <div className="space-y-2">
              <p className="text-[14px] font-bold text-[#047857]">成片已生成</p>
              <p className="font-mono-num text-[12px] text-[#6B5E52]">
                {result.sec}s · {result.sizeMb.toFixed(1)} MB · {result.width}×{result.height} · .{result.ext}
              </p>
              <button
                id="download-video-btn"
                onClick={() => downloadBlob(result.url, `${fileBase}.${result.ext}`)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#047857] px-4 py-2 text-[13px] font-bold text-white"
              >
                <Download size={15} /> 下载 .{result.ext} 视频
              </button>
              <p className="max-w-xs text-[11.5px] leading-relaxed text-[#6B5E52]">
                {result.ext === 'mp4'
                  ? '已直出 MP4，可直接上传抖音 / 视频号 / 小红书；如需微调字幕可导入同名 .srt 文件。'
                  : '当前浏览器录制为 .webm，上传前可用剪映打开转 MP4，并导入同名 .srt 字幕微调。'}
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
                {h.resolution && (
                  <span className="font-mono-num hidden rounded bg-[#FAF3E6] px-1.5 py-0.5 text-[10.5px] text-[#6B5E52] sm:inline">
                    {h.resolution}
                  </span>
                )}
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
