import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, RotateCcw, Smartphone, Volume2, VolumeX } from 'lucide-react'
import { SPEAKER_PROFILES } from '../data/defaults'
import { getSpeakerAvatar, STORYBOOK_SCENES } from '../data/storybookAssets'
import { tokenizeSubtitleHighlights } from '../services/subtitleHighlight'
import { buildPreviewTimeline, findSegmentAt, formatClock } from '../services/timeline'
import { speakLineWithBrowserVoice, stopBrowserSpeech } from '../services/ttsService'
import type { NewsItem, NewsSlotType, ScriptLine, SpeakerRole, StudioSettings } from '../types/news'

const SPEAKER_RING: Record<SpeakerRole, string> = {
  sister: '#ffac96',
  brother: '#a5dcff',
  parent: '#a3dbb2',
}

const SLOT_SHORT_LABEL: Record<NewsSlotType, string> = {
  education: '校园',
  'hot-kids-angle': '科技',
  'campus-warm': '自然',
}

const SUN_ICON_SVG =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 36'%3E%3Cg fill='none' stroke='%23ffaf1c' stroke-width='3' stroke-linecap='round'%3E%3Cpath d='M18 2v4M7 6l3 3M29 6l-3 3M2 17h4m24 0h4M3 24h30M9 30h18'/%3E%3C/g%3E%3Cpath d='M8 21a10 10 0 0 1 20 0' fill='%23ffaf1c'/%3E%3C/svg%3E\")"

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

function getNewsIndexLabel(section?: ScriptLine['section']): string | null {
  switch (section) {
    case 'news-1':
      return '01/03'
    case 'news-2':
      return '02/03'
    case 'news-3':
      return '03/03'
    default:
      return null
  }
}

export default function BroadcastPreviewPanel({ settings, lines, newsPool }: Props) {
  const { segments, totalSec } = useMemo(() => buildPreviewTimeline(lines, settings), [lines, settings])
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [voiceOn, setVoiceOn] = useState(true)
  const [showSafeZone, setShowSafeZone] = useState(false)
  const [stageScale, setStageScale] = useState(0.75)

  const shellRef = useRef<HTMLDivElement | null>(null)
  const lastSegKey = useRef<string>('')
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const startRef = useRef({ perf: 0, offset: 0 })

  // Keep 432x768 V4 logical stage 1:1 scaled with shell container
  useEffect(() => {
    const el = shellRef.current
    if (!el) return
    const updateScale = () => {
      const w = el.getBoundingClientRect().width
      if (w > 0) setStageScale(w / 432)
    }
    updateScale()
    const observer = new ResizeObserver(updateScale)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const seg = findSegmentAt(segments, time)
  const activeLine = seg && seg.kind === 'line' ? lines[seg.lineIndex] : null
  const activeSpeaker: SpeakerRole = activeLine?.speaker ?? 'sister'

  const selectedNews = newsPool.filter((n) => n.selected && n.safetyPassed)
  const newsItem = activeLine?.newsId ? newsPool.find((n) => n.id === activeLine.newsId) : undefined
  const isIntroSeg = seg?.kind === 'intro' || (!seg && settings.showPeekingIntro)
  const isOpeningStage = isIntroSeg || activeLine?.section === 'opening' || !activeLine
  const isClosingStage = activeLine?.section === 'closing'
  const newsIndexLabel = getNewsIndexLabel(activeLine?.section)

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

  const showMultiCityInOpening =
    isOpeningStage && settings.showWeatherBar && settings.weatherCities.length > 1
  const singleCityWeather =
    settings.showWeatherBar && settings.weatherCities.length === 1 ? settings.weatherCities[0] : null
  const mastRightText = singleCityWeather
    ? `${settings.episodeDateLabel.split(' ')[0]} · ${singleCityWeather.city} ${singleCityWeather.temp}`
    : settings.episodeDateLabel

  const headline = isOpeningStage
    ? '早安，小太阳！'
    : isClosingStage
      ? '背好书包，明天早安见'
      : newsItem?.title || selectedNews[0]?.title || settings.morningQuote

  const headlineFontSize = isOpeningStage ? 34 : headline.length > 26 ? 31 : headline.length > 18 ? 35 : 40

  const subtitle = isIntroSeg
    ? settings.morningQuote
    : activeLine?.text || settings.morningQuote || '点播放，看看今天的早安新闻'
  const subtitleTokens = useMemo(() => tokenizeSubtitleHighlights(subtitle), [subtitle])

  // V4 rule: unified 22px dialogue text across all states 01-07 (including 85-char lines);
  // only step down gently for extreme >95-char lines to guarantee zero truncation.
  const subtitleFontSize = subtitle.length > 110 ? 18 : subtitle.length > 95 ? 20 : 22

  const backdropUrl = newsItem?.customImageUrl || STORYBOOK_SCENES['book-morning'].url
  const breakfastUrl = STORYBOOK_SCENES['breakfast-table'].url
  const speakerProfile = SPEAKER_PROFILES[activeSpeaker]
  const speakerAvatarUrl = getSpeakerAvatar(activeSpeaker, settings.customAvatars)
  const slotShortName = SLOT_SHORT_LABEL[newsItem?.slotType || 'education']

  return (
    <div className="paper-card rounded-3xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-[14px] font-extrabold text-[#2A221B]">9:16 实时预览</p>
          <p className="text-[11.5px] text-[#9A8C7E]">V4 窗边电台 · 与 1080P 导出 1:1 同步</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowSafeZone((s) => !s)}
            className={`rounded-lg p-2 transition-colors ${
              showSafeZone ? 'bg-[#15494c] text-white' : 'text-[#6B5E52] hover:bg-[#FAF3E6]'
            }`}
            title={showSafeZone ? '隐藏抖音/视频号遮挡参考线' : '模拟抖音/视频号平台遮挡'}
          >
            <Smartphone size={15} />
          </button>
          <button
            id="preview-voice-toggle"
            type="button"
            onClick={() => setVoiceOn((v) => !v)}
            className="rounded-lg p-2 text-[#6B5E52] hover:bg-[#FAF3E6]"
            title={voiceOn ? '关闭预览配音' : '开启预览配音'}
          >
            {voiceOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
        </div>
      </div>

      {/* V4 Window Radio 9:16 Phone Stage (432x768 logical coordinates) */}
      <div
        ref={shellRef}
        id="broadcast-stage"
        className="relative mx-auto aspect-[9/16] w-full max-w-[min(340px,calc((100vh-230px)*0.5625))] min-w-[260px] overflow-hidden rounded-[22px] border-[4px] border-[#152530] bg-[#0b273a] shadow-[0_24px_50px_-20px_rgba(14,41,51,0.48)]"
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: 432,
            height: 768,
            transform: `scale(${stageScale})`,
            transformOrigin: '0 0',
            overflow: 'hidden',
            color: '#fffefa',
            fontFamily: '"Noto Sans SC", "PingFang SC", -apple-system, sans-serif',
            background: isOpeningStage
              ? 'linear-gradient(#112f41 0%, #254d58 23%, #efc584 56%, #ffe9be 68%, #edc28b 100%)'
              : '#0b273a',
          }}
        >
          {/* Background artwork: feathered breakfast-table band (opening) OR full-bleed morning window / photo (news & closing) */}
          {isOpeningStage ? (
            isIntroSeg && settings.customIntroVideoUrl ? (
              <video
                src={settings.customIntroVideoUrl}
                autoPlay
                muted
                loop
                playsInline
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 148,
                  width: 432,
                  height: 244,
                  objectFit: 'cover',
                  WebkitMaskImage: 'linear-gradient(transparent, #000 15%, #000 86%, transparent)',
                  maskImage: 'linear-gradient(transparent, #000 15%, #000 86%, transparent)',
                }}
              />
            ) : (
              <img
                src={breakfastUrl}
                alt="早餐圆桌开场"
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 148,
                  width: 432,
                  height: 244,
                  objectFit: 'cover',
                  WebkitMaskImage: 'linear-gradient(transparent, #000 15%, #000 86%, transparent)',
                  maskImage: 'linear-gradient(transparent, #000 15%, #000 86%, transparent)',
                }}
              />
            )
          ) : (
            <>
              <img
                key={backdropUrl}
                src={backdropUrl}
                alt=""
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: 432,
                  height: 768,
                  objectFit: 'cover',
                  objectPosition: '40% center',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background:
                    'linear-gradient(180deg, #0b273af5 0%, #0d293bd6 15%, #142f4090 30%, transparent 49%, #30231019 67%, #2519088c 100%)',
                }}
              />
            </>
          )}

          {/* 1. Persistent Top Masthead (Brand + Date / Inline single-city weather) */}
          <div
            style={{
              position: 'absolute',
              top: 25,
              left: 23,
              right: 24,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 16,
              fontWeight: 550,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 9,
                fontSize: 20,
                fontWeight: 900,
                letterSpacing: '0.035em',
              }}
            >
              <span
                style={{
                  display: 'inline-block',
                  width: 32,
                  height: 32,
                  background: `${SUN_ICON_SVG} center/contain no-repeat`,
                }}
              />
              <span>{settings.showTitle}</span>
            </div>
            <span>{mastRightText}</span>
          </div>

          {/* 2. Opening 6-city weather grid OR News slug + crisp white headline */}
          {showMultiCityInOpening ? (
            <div
              id="weather-capsule-bar"
              style={{
                position: 'absolute',
                top: 76,
                left: 26,
                right: 24,
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '4px 14px',
                color: '#fffdf3',
                fontSize: 16,
                fontWeight: 600,
                lineHeight: '26px',
              }}
            >
              {settings.weatherCities.slice(0, 6).map((c) => (
                <span key={c.id}>
                  {c.city}
                  <strong style={{ color: '#ffdd95', marginLeft: 7, fontWeight: 700 }}>{c.temp}</strong>
                </span>
              ))}
            </div>
          ) : (
            <>
              {newsIndexLabel && (
                <div
                  style={{
                    position: 'absolute',
                    top: 104,
                    left: 26,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    color: '#ffdc8a',
                    fontSize: 17,
                    fontWeight: 700,
                    letterSpacing: '0.05em',
                  }}
                >
                  <b className="font-mono-num" style={{ fontSize: 17, letterSpacing: 0 }}>
                    {newsIndexLabel}
                  </b>
                  <span style={{ display: 'block', width: 24, height: 2, background: '#ffc750' }} />
                  <span>{slotShortName}</span>
                </div>
              )}
              <div
                style={{
                  position: 'absolute',
                  top: isOpeningStage ? 84 : 141,
                  left: isOpeningStage ? 26 : 24,
                  right: 28,
                  fontSize: headlineFontSize,
                  fontWeight: 800,
                  lineHeight: 1.26,
                  letterSpacing: '0.01em',
                  textShadow: '0 2px 9px rgba(12, 44, 60, 0.52)',
                }}
              >
                {headline}
              </div>
            </>
          )}

          {/* 3. Fixed-geometry Dialogue Card (identical top/bottom/height across all 01-07 states) */}
          <div
            id="stage-subtitle"
            style={{
              position: 'absolute',
              left: 20,
              bottom: 129,
              width: 346,
              height: 302,
              display: 'flex',
              alignItems: 'center',
              borderRadius: 18,
              background: 'rgba(14, 41, 51, 0.95)',
              color: '#fffdf3',
              boxShadow: '0 3px 12px rgba(27, 27, 21, 0.15)',
              padding: '67px 19px 16px',
            }}
          >
            <div
              id={`stage-avatar-${activeSpeaker}`}
              style={{
                position: 'absolute',
                top: 16,
                left: 21,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                color: '#ffdb86',
                fontSize: 18,
                fontWeight: 750,
              }}
            >
              <img
                src={speakerAvatarUrl}
                alt={speakerProfile.name}
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  boxShadow: `0 0 0 2px ${SPEAKER_RING[activeSpeaker]}`,
                }}
              />
              <span>{speakerProfile.name}</span>
            </div>

            <p
              style={{
                margin: 0,
                width: '100%',
                fontSize: subtitleFontSize,
                lineHeight: 1.4,
                fontWeight: 620,
                overflowWrap: 'anywhere',
              }}
            >
              {subtitleTokens.map((tok, i) =>
                tok.highlight ? (
                  <span key={i} style={{ color: '#ffda79', fontWeight: 800 }}>
                    {tok.text}
                  </span>
                ) : (
                  <span key={i}>{tok.text}</span>
                ),
              )}
            </p>
          </div>

          {/* Optional Douyin / WeChat Channels occlusion safe-zone guide */}
          {showSafeZone && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 10,
                pointerEvents: 'none',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: 15,
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  right: 0,
                  height: 118,
                  display: 'grid',
                  placeItems: 'center',
                  background: 'rgba(170, 25, 55, 0.65)',
                  borderTop: '2px dashed #ffffff',
                  letterSpacing: 1,
                }}
              >
                底部文案示意
              </div>
              <div
                style={{
                  position: 'absolute',
                  left: 372,
                  right: 0,
                  top: 320,
                  height: 330,
                  display: 'grid',
                  placeItems: 'center',
                  background: 'rgba(170, 25, 55, 0.65)',
                  borderLeft: '2px dashed #ffffff',
                  writingMode: 'vertical-rl',
                  letterSpacing: 4,
                }}
              >
                交互按钮
              </div>
            </div>
          )}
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
          className="w-full accent-[#15494c]"
        />
        <div className="flex items-center justify-between">
          <span className="font-mono-num text-[11.5px] text-[#9A8C7E]">
            {formatClock(time)} / {formatClock(totalSec)}
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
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
              type="button"
              onClick={togglePlay}
              disabled={lines.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#16494c] px-4 py-2 text-[13px] font-bold text-white hover:bg-[#236366] disabled:opacity-40"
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
