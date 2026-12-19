import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { SPEAKER_PROFILES } from '../data/defaults'
import { getSpeakerAvatar, SLOT_STUDIO_THEMES, STORYBOOK_SCENES } from '../data/storybookAssets'
import { tokenizeSubtitleHighlights } from '../services/subtitleHighlight'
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

const DARK_SPEAKER_PILL: Record<SpeakerRole, { bg: string; border: string; text: string }> = {
  sister: { bg: 'rgba(224, 82, 99, 0.24)', border: 'rgba(255, 163, 174, 0.45)', text: '#FFB8C1' },
  brother: { bg: 'rgba(33, 118, 174, 0.26)', border: 'rgba(133, 204, 245, 0.45)', text: '#A7DCFA' },
  parent: { bg: 'rgba(46, 139, 87, 0.24)', border: 'rgba(114, 214, 158, 0.45)', text: '#9EE6BE' },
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

function getSectionIndexBadge(section?: ScriptLine['section']): string {
  switch (section) {
    case 'news-1':
      return '01 / 03'
    case 'news-2':
      return '02 / 03'
    case 'news-3':
      return '03 / 03'
    case 'closing':
      return '早安送别'
    default:
      return '早安开场'
  }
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

  const isNewsSection =
    activeLine?.section === 'news-1' || activeLine?.section === 'news-2' || activeLine?.section === 'news-3'
  const useStudioHeadlineCard = !isIntro && isNewsSection && !newsItem?.customImageUrl
  const studioTheme = SLOT_STUDIO_THEMES[newsItem?.slotType || 'education']

  const illustration =
    newsItem?.customImageUrl || STORYBOOK_SCENES['book-morning'].url

  const headline = !activeLine
    ? settings.morningQuote
    : activeLine.section === 'opening'
      ? settings.morningQuote
      : activeLine.section === 'closing'
        ? '背上小书包，带着今天的新鲜好奇出发吧！'
        : newsItem?.title || selectedNews[0]?.title || settings.morningQuote

  const subtitle = isIntro ? settings.morningQuote : activeLine?.text || '点播放，看看今天的早安新闻'
  const subtitleTokens = useMemo(() => tokenizeSubtitleHighlights(subtitle), [subtitle])
  const doubledCities = [...settings.weatherCities, ...settings.weatherCities]

  // Adaptive subtitle sizing so 100% of every line (even 70-85 chars) fits cleanly without clipping
  const subtitleSizeClass =
    subtitle.length > 62
      ? 'text-[10.5px] leading-[1.46]'
      : subtitle.length > 44
        ? 'text-[11.5px] leading-[1.52]'
        : 'text-[12.5px] leading-[1.58]'

  const speakerPillStyle = activeSpeaker ? DARK_SPEAKER_PILL[activeSpeaker] : null

  return (
    <div className="paper-card rounded-3xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-[14px] font-extrabold text-[#2A221B]">9:16 实时预览</p>
          <p className="text-[11.5px] text-[#9A8C7E]">日系动画晨间演播室风 · 与导出成片 1:1 同步</p>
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

      {/* Style C 9:16 Phone Stage */}
      <div
        id="broadcast-stage"
        className="relative mx-auto aspect-[9/16] w-full max-w-[min(340px,calc((100vh-230px)*0.5625))] min-w-[260px] overflow-hidden rounded-[28px] border-[5px] border-[#1F1814] shadow-[0_24px_50px_-20px_rgba(31,24,20,0.45)]"
        style={{
          background: 'linear-gradient(180deg, #CFEAFA 0%, #EAF6FC 24%, #FFF5DC 62%, #FDE7BA 100%)',
        }}
      >
        {/* Warm Ghibli sunlit glow */}
        <div
          className="pointer-events-none absolute -right-8 -top-10 h-44 w-44 rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(255,224,130,0.65) 0%, rgba(255,224,130,0) 70%)',
          }}
        />

        <div className="relative z-10 flex h-full flex-col gap-2 p-3">
          {/* 1. Masthead Brand + Date */}
          <div className="flex shrink-0 items-center justify-between gap-1.5">
            <div
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-white shadow-[0_4px_12px_-4px_rgba(27,94,138,0.55)]"
              style={{ background: 'linear-gradient(135deg, #2176AE 0%, #1B5E8A 100%)' }}
            >
              <span
                className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] text-white"
                style={{ background: 'linear-gradient(135deg, #FFD166, #F48C06)' }}
              >
                ☀
              </span>
              <span className="font-editorial text-[11.5px] font-bold tracking-wide">{settings.showTitle}</span>
            </div>
            <span className="rounded-full border border-[#2176AE]/20 bg-white/90 px-2 py-0.5 text-[9.5px] font-bold text-[#1D4E6E]">
              {settings.episodeDateLabel}
            </span>
          </div>

          {/* 2. Frosted Sky Weather Strip */}
          {settings.showWeatherBar && settings.weatherCities.length > 0 && (
            <div
              id="weather-capsule-bar"
              className="flex h-7 shrink-0 items-center overflow-hidden rounded-xl border border-white/95 bg-white/90 px-1 shadow-[0_6px_14px_-8px_rgba(33,118,174,0.3)]"
            >
              <span
                className="shrink-0 rounded-lg px-1.5 py-0.5 text-[9px] font-bold text-white"
                style={{ background: 'linear-gradient(135deg, #F59E0B, #EA580C)' }}
              >
                早安天气
              </span>
              <div className="weather-mask relative ml-1.5 mr-1 flex-1 overflow-hidden">
                <div className="animate-weather-marquee flex w-max gap-4 whitespace-nowrap pl-1.5">
                  {doubledCities.map((c, i) => (
                    <span key={`${c.id}-${i}`} className="text-[10px] font-semibold text-[#2B3A4A]">
                      {WEATHER_ICON[c.condition]} {c.city} {c.temp} · {c.kidTip}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 3. Full-bleed Ghibli Hero OR Narration-Driven Studio Headline Card */}
          <div className="relative h-[34%] shrink-0 overflow-hidden rounded-[18px] border-[2.5px] border-white/95 bg-[#2A221B] shadow-[0_14px_26px_-14px_rgba(102,66,24,0.45)]">
            {isIntro ? (
              settings.customIntroVideoUrl ? (
                <video src={settings.customIntroVideoUrl} autoPlay muted loop playsInline className="h-full w-full object-cover" />
              ) : (
                <img
                  src={STORYBOOK_SCENES['peeking-door'].url}
                  alt="扒门槛探头开场"
                  className="animate-soft-breath h-full w-full object-cover"
                />
              )
            ) : (
              <img
                key={illustration}
                src={illustration}
                alt=""
                className={`animate-soft-breath h-full w-full object-cover ${
                  useStudioHeadlineCard ? 'scale-105 opacity-75 blur-[2px]' : ''
                }`}
              />
            )}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: useStudioHeadlineCard
                  ? `linear-gradient(155deg, ${studioTheme.glazeTop} 0%, ${studioTheme.glazeBottom} 100%)`
                  : 'linear-gradient(180deg, rgba(20,36,52,0.08) 0%, rgba(20,36,52,0) 42%, rgba(28,22,16,0.84) 100%)',
              }}
            />
            <span
              className="absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[9.5px] font-bold text-[#FFFDF7] shadow-sm"
              style={{
                background: useStudioHeadlineCard
                  ? `linear-gradient(135deg, ${studioTheme.badgeFrom}, ${studioTheme.badgeTo})`
                  : 'linear-gradient(135deg, #E85D4A, #D6453A)',
              }}
            >
              {isIntro ? '早安暖心片头' : activeLine?.sectionLabel || '早安暖心开场'}
            </span>
            <span className="font-mono-num absolute right-2.5 top-2.5 rounded-full bg-[#1C1610]/60 px-2 py-0.5 text-[9px] font-bold text-[#FFE8A3] backdrop-blur-xs">
              {isIntro ? 'INTRO' : getSectionIndexBadge(activeLine?.section)}
            </span>
            {!isIntro &&
              (useStudioHeadlineCard ? (
                <div className="absolute inset-x-3 bottom-2.5 top-9 flex flex-col justify-center">
                  <p className="font-editorial line-clamp-3 text-[13.5px] font-bold leading-[1.42] text-[#FFFDF7] drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]">
                    {headline}
                  </p>
                  <div className="my-1.5 h-[1.5px] w-10 rounded-full" style={{ background: studioTheme.accentGold }} />
                  {newsItem?.kidsAngleHint && (
                    <p className="line-clamp-2 rounded-lg bg-black/28 px-2 py-1 text-[9.5px] leading-[1.4] text-[#FFF6DC]">
                      <span className="font-bold" style={{ color: studioTheme.accentGold }}>
                        孩子视角：
                      </span>
                      {newsItem.kidsAngleHint}
                    </p>
                  )}
                </div>
              ) : (
                <p className="font-editorial absolute inset-x-3 bottom-2.5 line-clamp-2 text-[12px] font-bold leading-[1.4] text-[#FFFDF7] drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)]">
                  {headline}
                </p>
              ))}
          </div>

          {/* 4. Rounded-Square Animated Cast Dock */}
          <div className="flex shrink-0 items-end justify-around px-1 pt-1">
            {(Object.keys(SPEAKER_PROFILES) as SpeakerRole[]).map((r) => {
              const p = SPEAKER_PROFILES[r]
              const on = activeSpeaker === r
              const avatarSrc = getSpeakerAvatar(r, settings.customAvatars)
              return (
                <div key={r} id={`stage-avatar-${r}`} className="flex flex-col items-center gap-1">
                  <div
                    className={`relative rounded-[16px] p-[2.5px] transition-all ${on ? 'animate-speaker-bounce -translate-y-0.5' : ''}`}
                    style={{
                      background: on
                        ? `linear-gradient(135deg, #F59E0B, ${p.hex})`
                        : 'linear-gradient(145deg, #FFFFFF, #FDE8C4)',
                      boxShadow: on
                        ? `0 0 0 4px rgba(245,158,11,0.22), 0 10px 18px -8px ${p.hex}88`
                        : '0 6px 14px -8px rgba(72,48,22,0.35)',
                    }}
                  >
                    <img
                      src={avatarSrc}
                      alt={p.name}
                      className={`block rounded-[13.5px] object-cover transition-all ${
                        on ? 'h-[56px] w-[56px]' : 'h-[44px] w-[44px] opacity-90'
                      }`}
                    />
                    {on && (
                      <span
                        className="absolute -right-1.5 -top-1.5 flex h-4 items-end gap-[1.5px] rounded-full border-[1.5px] border-[#FFFDF7] px-1 py-0.5 shadow-sm"
                        style={{ background: p.hex }}
                      >
                        <span className="h-1.5 w-[2px] rounded-full bg-[#FFE599]" />
                        <span className="h-2.5 w-[2px] rounded-full bg-[#FFE599]" />
                        <span className="h-1.5 w-[2px] rounded-full bg-[#FFE599]" />
                      </span>
                    )}
                  </div>
                  <span
                    className="rounded-full px-2 py-0.5 text-[9.5px] font-bold shadow-[0_2px_6px_rgba(0,0,0,0.08)]"
                    style={on ? { background: p.hex, color: '#FFFDF7' } : { background: 'rgba(255,255,255,0.92)', color: '#4A3D31' }}
                  >
                    {p.name}
                  </span>
                </div>
              )
            })}
          </div>

          {/* 5. High-Contrast Espresso-Gold Subtitle Card (ZERO clipping, 100% full text) */}
          <div
            id="stage-subtitle"
            className="flex min-h-0 flex-1 flex-col justify-center rounded-[18px] border-[1.5px] border-[#E9B963] px-3 py-2.5 shadow-[0_12px_24px_-12px_rgba(31,24,20,0.55)]"
            style={{ background: 'linear-gradient(160deg, #2C221C 0%, #1F1814 100%)' }}
          >
            <div className="mb-1.5 flex shrink-0 items-center justify-between gap-2">
              {activeSpeaker && speakerPillStyle ? (
                <span
                  className="inline-flex items-center rounded-full border px-2 py-0.5 text-[9.5px] font-bold"
                  style={{
                    background: speakerPillStyle.bg,
                    borderColor: speakerPillStyle.border,
                    color: speakerPillStyle.text,
                  }}
                >
                  {SPEAKER_PROFILES[activeSpeaker].name} · {activeLine?.emotion}
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full border border-[#E9B963]/40 bg-[#E9B963]/15 px-2 py-0.5 text-[9.5px] font-bold text-[#FFD166]">
                  {isIntro ? '早安寄语' : '小太阳早安新闻'}
                </span>
              )}
              <span className="font-mono-num text-[9px] text-[#B8A590]">
                {formatClock(time)} / {formatClock(totalSec)}
              </span>
            </div>
            <p className={`font-semibold tracking-[0.015em] text-[#FFFBF2] ${subtitleSizeClass}`}>
              {subtitleTokens.map((tok, i) =>
                tok.highlight ? (
                  <span key={i} className="font-bold text-[#FFD166]">
                    {tok.text}
                  </span>
                ) : (
                  <span key={i}>{tok.text}</span>
                ),
              )}
            </p>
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
          className="w-full accent-[#2176AE]"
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2176AE] px-4 py-2 text-[13px] font-bold text-white hover:bg-[#1B5E8A] disabled:opacity-40"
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
