import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { SPEAKER_PROFILES } from '../data/defaults'
import { SPEAKER_AVATARS, STORYBOOK_SCENES } from '../data/storybookAssets'
import { buildPreviewTimeline, findSegmentAt, formatClock } from '../services/timeline'
import { speakLineWithBrowserVoice, stopBrowserSpeech } from '../services/ttsService'
import type { NewsItem, ScriptLine, SpeakerRole, StudioSettings, WeatherCityItem } from '../types/news'

const WEATHER_ICON: Record<WeatherCityItem['condition'], string> = {
  sunny: '☀',
  cloudy: '☁',
  rain: '☂',
  snow: '❄',
  wind: '༄',
}

interface Props {
  settings: StudioSettings
  lines: ScriptLine[]
  newsPool: NewsItem[]
}

function isRealVoice(line: ScriptLine) {
  return (
    !!line.audioUrl &&
    !!line.ttsProviderUsed &&
    !line.ttsProviderUsed.includes('零 Key') &&
    !line.ttsProviderUsed.includes('本地')
  )
}

export default function BroadcastPreviewPanel({ settings, lines, newsPool }: Props) {
  const { segments, totalSec } = useMemo(() => buildPreviewTimeline(lines, settings), [lines, settings])
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [voiceOn, setVoiceOn] = useState(true)
  const lastSegKey = useRef<string>('')
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const startRef = useRef({ perf: 0, offset: 0 })

  const seg = findSegmentAt(segments, time)
  const activeLine = seg && seg.kind === 'line' ? lines[seg.lineIndex] : null
  const inSpeech = !!(seg && seg.kind === 'line' && time <= seg.endSec)
  const activeSpeaker: SpeakerRole | null = activeLine && inSpeech ? activeLine.speaker : null

  const selectedNews = newsPool.filter((n) => n.selected && n.safetyPassed)
  const newsItem = activeLine?.newsId ? newsPool.find((n) => n.id === activeLine.newsId) : undefined
  const isIntro = seg?.kind === 'intro' || (!seg && settings.showPeekingIntro)

  const stopAudio = () => {
    audioRef.current?.pause()
    audioRef.current = null
    stopBrowserSpeech()
  }

  // Playback clock
  useEffect(() => {
    if (!playing) return
    startRef.current = { perf: performance.now(), offset: time }
    let raf = 0
    const tick = () => {
      const t = startRef.current.offset + (performance.now() - startRef.current.perf) / 1000
      if (t >= totalSec) {
        setTime(totalSec)
        setPlaying(false)
        return
      }
      setTime(t)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, totalSec])

  // Trigger voice when entering a new line
  useEffect(() => {
    if (!playing || !seg) return
    const key = `${seg.kind}-${seg.lineIndex}`
    if (key === lastSegKey.current) return
    lastSegKey.current = key
    if (seg.kind !== 'line' || !voiceOn) return
    const line = lines[seg.lineIndex]
    if (!line) return
    stopAudio()
    if (isRealVoice(line)) {
      const a = new Audio(line.audioUrl)
      audioRef.current = a
      a.play().catch(() => {})
    } else {
      speakLineWithBrowserVoice(line)
    }
  }, [seg, playing, voiceOn, lines])

  useEffect(() => {
    if (!playing) {
      stopAudio()
      lastSegKey.current = ''
    }
  }, [playing])

  useEffect(() => () => stopAudio(), [])

  const togglePlay = () => {
    if (lines.length === 0) return
    if (!playing && time >= totalSec - 0.05) setTime(0)
    setPlaying((p) => !p)
  }

  const illustration =
    newsItem?.customImageUrl ||
    (newsItem && STORYBOOK_SCENES[newsItem.illustrationId]?.url) ||
    STORYBOOK_SCENES['book-morning'].url

  const headline = !activeLine
    ? settings.morningQuote
    : activeLine.section === 'opening'
      ? settings.morningQuote
      : activeLine.section === 'closing'
        ? '背上小书包，带着今天的新鲜好奇出发吧！'
        : newsItem?.title || selectedNews[0]?.title || settings.morningQuote

  const subtitle = isIntro ? settings.morningQuote : activeLine?.text || '点播放，看看今天的早安新闻'
  const doubledCities = [...settings.weatherCities, ...settings.weatherCities]

  return (
    <div className="paper-card rounded-3xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-[14px] font-extrabold text-[#2A221B]">9:16 实时预览</p>
          <p className="text-[11.5px] text-[#9A8C7E]">和导出成片同一套时间轴</p>
        </div>
        <button
          id="preview-voice-toggle"
          onClick={() => setVoiceOn((v) => !v)}
          className="rounded-lg p-2 text-[#6B5E52] hover:bg-[#FAF3E6]"
          title={voiceOn ? '关闭预览配音' : '开启预览配音'}
        >
          {voiceOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>
      </div>

      {/* Phone stage */}
      <div
        id="broadcast-stage"
        className="relative mx-auto aspect-[9/16] w-full max-w-[min(340px,calc((100vh-250px)*0.5625))] min-w-[250px] overflow-hidden rounded-[28px] border-[6px] border-[#2A221B] bg-gradient-to-b from-[#FFFBF4] via-[#FFF5E1] to-[#FFEDD5]"
      >
        <div className="pointer-events-none absolute -right-8 top-16 h-28 w-28 rounded-full bg-[#FBBF24]/15" />

        <div className="flex h-full flex-col gap-2 p-2.5">
          {settings.showWeatherBar && settings.weatherCities.length > 0 && (
            <div id="weather-capsule-bar" className="flex h-8 shrink-0 items-center overflow-hidden rounded-full border-2 border-[#FDE68A] bg-white/95 shadow-[0_3px_10px_-4px_rgba(217,119,6,0.3)]">
              <span className="ml-1 shrink-0 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#B45309]">早安天气</span>
              <div className="weather-mask relative ml-1.5 mr-1 flex-1 overflow-hidden">
                <div className="animate-weather-marquee flex w-max gap-5 whitespace-nowrap pl-2">
                  {doubledCities.map((c, i) => (
                    <span key={`${c.id}-${i}`} className="text-[10.5px] font-semibold text-[#574C41]">
                      {WEATHER_ICON[c.condition]} {c.city} {c.temp} · {c.kidTip}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="flex shrink-0 items-center justify-between px-1">
            <span className="text-[13px] font-extrabold text-[#EA580C]">☀ {settings.showTitle}</span>
            <span className="text-[10px] font-semibold text-[#786C5E]">{settings.episodeDateLabel}</span>
          </div>

          {/* Center card */}
          <div className="relative shrink-0 overflow-hidden rounded-2xl border-2 border-[#F3E8D4] bg-white p-1.5 shadow-[0_8px_20px_-10px_rgba(180,105,54,0.35)]">
            {isIntro ? (
              settings.customIntroVideoUrl ? (
                <video src={settings.customIntroVideoUrl} autoPlay muted loop playsInline className="aspect-[4/3.6] w-full rounded-xl object-cover" />
              ) : (
                <img src={STORYBOOK_SCENES['peeking-door'].url} alt="扒门槛探头开场" className="animate-soft-breath aspect-[4/3.6] w-full rounded-xl object-cover" />
              )
            ) : (
              <>
                <div className="relative overflow-hidden rounded-xl">
                  <img key={illustration} src={illustration} alt="" className="animate-soft-breath aspect-[4/2.7] w-full object-cover" />
                  <span className="absolute left-2 top-2 rounded-full bg-[#FFFBF4]/95 px-2 py-0.5 text-[9.5px] font-bold text-[#C2410C]">
                    {activeLine?.sectionLabel || '今日早安暖闻'}
                  </span>
                </div>
                <p className="line-clamp-2 px-1.5 pb-1 pt-2 text-[11.5px] font-bold leading-snug text-[#2A221B]">{headline}</p>
              </>
            )}
          </div>

          {/* Speakers */}
          <div className="flex shrink-0 items-end justify-around px-2 pt-2">
            {(Object.keys(SPEAKER_PROFILES) as SpeakerRole[]).map((r) => {
              const p = SPEAKER_PROFILES[r]
              const on = activeSpeaker === r
              return (
                <div key={r} id={`stage-avatar-${r}`} className="flex flex-col items-center gap-1">
                  <div className={`relative rounded-full transition-all ${on ? 'animate-speaker-bounce' : ''}`}>
                    {on && <span className="absolute -inset-1.5 rounded-full opacity-30" style={{ background: p.hex }} />}
                    <img
                      src={SPEAKER_AVATARS[r]}
                      alt={p.name}
                      className={`relative rounded-full border-[2.5px] transition-all ${on ? 'h-12 w-12' : 'h-10 w-10 opacity-80'}`}
                      style={{ borderColor: on ? p.hex : '#E7DEC8' }}
                    />
                  </div>
                  <span
                    className="rounded-full px-2 py-0.5 text-[9.5px] font-bold"
                    style={on ? { background: p.hex, color: '#fff' } : { background: '#fff', color: '#6B5E52', border: '1px solid #E7DEC8' }}
                  >
                    {p.name}
                  </span>
                </div>
              )
            })}
          </div>

          {/* Subtitle */}
          <div
            id="stage-subtitle"
            className="mt-auto min-h-[92px] rounded-2xl border-2 bg-white/95 px-3 py-2.5"
            style={{ borderColor: activeSpeaker ? `${SPEAKER_PROFILES[activeSpeaker].hex}66` : '#FDE68A' }}
          >
            {activeSpeaker && (
              <span
                className="mb-1 inline-block rounded-full px-2 py-0.5 text-[9.5px] font-bold"
                style={{ background: SPEAKER_PROFILES[activeSpeaker].lightHex, color: SPEAKER_PROFILES[activeSpeaker].hex }}
              >
                {SPEAKER_PROFILES[activeSpeaker].name} · {activeLine?.emotion}
              </span>
            )}
            <p className="line-clamp-3 text-[13.5px] font-bold leading-[1.55] text-[#2A221B]">{subtitle}</p>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="mx-auto mt-3 max-w-[340px]">
        <input
          id="preview-scrubber"
          type="range"
          min={0}
          max={totalSec}
          step={0.05}
          value={Math.min(time, totalSec)}
          onChange={(e) => {
            stopAudio()
            lastSegKey.current = ''
            setTime(Number(e.target.value))
            if (playing) startRef.current = { perf: performance.now(), offset: Number(e.target.value) }
          }}
          className="w-full accent-[#F59E0B]"
        />
        <div className="flex items-center justify-between">
          <span className="font-mono-num text-[11.5px] text-[#9A8C7E]">
            {formatClock(time)} / {formatClock(totalSec)}
          </span>
          <div className="flex gap-1.5">
            <button
              onClick={() => {
                setPlaying(false)
                setTime(0)
              }}
              className="rounded-lg p-2 text-[#6B5E52] hover:bg-[#FAF3E6]"
              title="回到开头"
            >
              <RotateCcw size={16} />
            </button>
            <button
              id="preview-play-btn"
              onClick={togglePlay}
              disabled={lines.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-4 py-2 text-[13px] font-bold text-white hover:bg-[#EA580C] disabled:opacity-40"
            >
              {playing ? <Pause size={15} /> : <Play size={15} />}
              {playing ? '暂停' : '播放'}
            </button>
          </div>
        </div>
        {lines.length === 0 && <p className="mt-2 text-center text-[11.5px] text-[#9A8C7E]">生成剧本后即可预览</p>}
      </div>
    </div>
  )
}
