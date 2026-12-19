import { SPEAKER_PROFILES } from '../data/defaults'
import { getSpeakerAvatar, STORYBOOK_SCENES } from '../data/storybookAssets'
import { flattenHighlightChars, type HighlightChar } from './subtitleHighlight'
import type {
  ExportFormatPreference,
  ExportResolution,
  NewsItem,
  NewsSlotType,
  ScriptLine,
  SpeakerRole,
  StudioSettings,
  WeatherCityItem,
} from '../types/news'

export interface ExportVideoOptions {
  lines: ScriptLine[]
  newsPool: NewsItem[]
  settings: StudioSettings
  onProgress: (percent: number, stageText: string) => void
  signal?: AbortSignal
}

export interface ExportVideoResult {
  blob: Blob
  videoUrl: string
  durationSec: number
  mimeType: string
  extension: 'mp4' | 'webm'
  width: number
  height: number
}

interface TimelineSegment {
  kind: 'intro' | 'line'
  startSec: number
  endSec: number
  line?: ScriptLine
  newsItem?: NewsItem
}

const LOGICAL_WIDTH = 432
const LOGICAL_HEIGHT = 768

const RESOLUTION_MAP: Record<ExportResolution, { width: number; height: number; bitrate: number }> = {
  '432x768': { width: 432, height: 768, bitrate: 2_600_000 },
  '720x1280': { width: 720, height: 1280, bitrate: 5_200_000 },
  '1080x1920': { width: 1080, height: 1920, bitrate: 8_500_000 },
}

const MP4_CANDIDATES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1.640028,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a',
  'video/mp4',
]

const WEBM_CANDIDATES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
]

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

const SANS_FONT = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", -apple-system, sans-serif'
const MONO_FONT = '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace'

export function detectSupportedVideoFormats(): {
  supportsMp4: boolean
  supportsWebm: boolean
  recommendedExt: 'mp4' | 'webm'
} {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return { supportsMp4: false, supportsWebm: false, recommendedExt: 'webm' }
  }
  const supportsMp4 = MP4_CANDIDATES.some((m) => MediaRecorder.isTypeSupported(m))
  const supportsWebm = WEBM_CANDIDATES.some((m) => MediaRecorder.isTypeSupported(m))
  return {
    supportsMp4,
    supportsWebm,
    recommendedExt: supportsMp4 ? 'mp4' : 'webm',
  }
}

function pickRecorderMime(pref: ExportFormatPreference): { mimeType: string; extension: 'mp4' | 'webm' } {
  const ordered =
    pref === 'webm'
      ? [...WEBM_CANDIDATES, ...MP4_CANDIDATES]
      : [...MP4_CANDIDATES, ...WEBM_CANDIDATES]
  const picked = ordered.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm'
  const extension: 'mp4' | 'webm' = picked.startsWith('video/mp4') ? 'mp4' : 'webm'
  return { mimeType: picked, extension }
}

function loadImageClean(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  srcW: number,
  srcH: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  focusX = 0.5,
  focusY = 0.5,
) {
  if (!srcW || !srcH) return
  const scale = Math.max(dw / srcW, dh / srcH)
  const drawW = srcW * scale
  const drawH = srcH * scale
  ctx.drawImage(img, dx - (drawW - dw) * focusX, dy - (drawH - dh) * focusY, drawW, drawH)
}

function wrapPlainText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const result: string[] = []
  let current = ''
  for (const ch of text) {
    const next = current + ch
    if (ctx.measureText(next).width > maxWidth && current.length > 0) {
      result.push(current)
      current = ch
      if (result.length >= maxLines) break
    } else {
      current = next
    }
  }
  if (current && result.length < maxLines) {
    result.push(current)
  } else if (result.length === maxLines && current) {
    const last = result[maxLines - 1]
    result[maxLines - 1] = last.slice(0, Math.max(1, last.length - 1)) + '…'
  }
  return result
}

/**
 * V4 Window Radio dialogue fitter: holds a unified 22px across scenes 01-07
 * (including 85-char lines) and only steps down gently for extreme lengths so
 * 100% of every line is rendered without ever truncating.
 */
function fitV4DialogueLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxHeight: number,
): { fontSize: number; lineHeight: number; lines: HighlightChar[][] } {
  const chars = flattenHighlightChars(text)
  const candidates = [22, 20, 18.5, 17, 15.5, 14]

  for (const fontSize of candidates) {
    const lineHeight = Math.round(fontSize * 1.4)
    ctx.font = `600 ${fontSize}px ${SANS_FONT}`
    const wrapped: HighlightChar[][] = []
    let line: HighlightChar[] = []
    let lineW = 0

    for (const item of chars) {
      const chW = ctx.measureText(item.ch).width
      if (lineW + chW > maxWidth && line.length > 0) {
        wrapped.push(line)
        line = [item]
        lineW = chW
      } else {
        line.push(item)
        lineW += chW
      }
    }
    if (line.length > 0) wrapped.push(line)

    if (wrapped.length * lineHeight <= maxHeight || fontSize === candidates[candidates.length - 1]) {
      return { fontSize, lineHeight, lines: wrapped }
    }
  }

  return { fontSize: 16, lineHeight: 23, lines: [chars] }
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

function drawV4SunIcon(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const s = size / 36
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)
  ctx.strokeStyle = '#ffaf1c'
  ctx.fillStyle = '#ffaf1c'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'

  const rays: Array<[number, number, number, number]> = [
    [18, 2, 18, 6],
    [7, 6, 10, 9],
    [29, 6, 26, 9],
    [2, 17, 6, 17],
    [30, 17, 34, 17],
    [3, 24, 33, 24],
    [9, 30, 27, 30],
  ]
  ctx.beginPath()
  for (const [x1, y1, x2, y2] of rays) {
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
  }
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(18, 21, 10, Math.PI, 0, false)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawV4Masthead(
  ctx: CanvasRenderingContext2D,
  width: number,
  showTitle: string,
  mastRightText: string,
) {
  drawV4SunIcon(ctx, 23, 25, 32)
  ctx.font = `800 20px ${SANS_FONT}`
  ctx.fillStyle = '#fffefa'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(showTitle, 64, 41)

  ctx.font = `600 16px ${SANS_FONT}`
  ctx.fillStyle = '#fffefa'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  ctx.fillText(mastRightText, width - 24, 41)
}

function drawOpeningWeatherGrid(ctx: CanvasRenderingContext2D, cities: WeatherCityItem[]) {
  const top = 76
  const left = 26
  const colW = (LOGICAL_WIDTH - 50) / 3
  const rowH = 30
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'

  cities.slice(0, 6).forEach((c, idx) => {
    const col = idx % 3
    const row = Math.floor(idx / 3)
    const cx = left + col * colW
    const cy = top + row * rowH
    ctx.font = `600 16px ${SANS_FONT}`
    ctx.fillStyle = '#fffdf3'
    ctx.fillText(c.city, cx, cy)
    const cityW = ctx.measureText(c.city).width
    ctx.font = `700 16px ${SANS_FONT}`
    ctx.fillStyle = '#ffdd95'
    ctx.fillText(c.temp, cx + cityW + 7, cy)
  })
}

export async function exportMorningNewsVideo({
  lines,
  newsPool,
  settings,
  onProgress,
  signal,
}: ExportVideoOptions): Promise<ExportVideoResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('当前浏览器不支持 MediaRecorder 视频导出')
  }
  if (signal?.aborted) {
    throw new Error('已取消导出')
  }

  onProgress(5, '正在加载 V4 窗边电台插画与主播头像...')

  // Build exact segment timeline
  const segments: TimelineSegment[] = []
  let cursor = 0

  if (settings.showPeekingIntro) {
    const introDur = Math.max(1.8, settings.introDurationSec || 3.2)
    segments.push({ kind: 'intro', startSec: 0, endSec: introDur })
    cursor = introDur
  }

  const newsMap = new Map(newsPool.map((n) => [n.id, n]))
  const selectedList = newsPool.filter((n) => n.selected && n.safetyPassed)

  lines.forEach((line) => {
    const dur = line.audioDurationSec ?? line.estimatedSec
    const linked = line.newsId ? newsMap.get(line.newsId) : selectedList[0]
    segments.push({
      kind: 'line',
      startSec: cursor,
      endSec: cursor + dur,
      line,
      newsItem: linked,
    })
    cursor += dur + line.pauseAfterMs / 1000
  })

  const totalDurationSec = Math.max(3, cursor + 0.6)

  // Preload visual assets
  const [breakfastImg, windowImg, avatarSister, avatarBrother, avatarParent] = await Promise.all([
    loadImageClean(STORYBOOK_SCENES['breakfast-table'].url),
    loadImageClean(STORYBOOK_SCENES['book-morning'].url),
    loadImageClean(getSpeakerAvatar('sister', settings.customAvatars)),
    loadImageClean(getSpeakerAvatar('brother', settings.customAvatars)),
    loadImageClean(getSpeakerAvatar('parent', settings.customAvatars)),
  ])

  const avatarImages: Record<SpeakerRole, HTMLImageElement | null> = {
    sister: avatarSister,
    brother: avatarBrother,
    parent: avatarParent,
  }

  const customPhotos = new Map<string, HTMLImageElement | null>()
  for (const item of newsPool) {
    if (item.customImageUrl) {
      customPhotos.set(item.id, await loadImageClean(item.customImageUrl))
    }
  }

  // Optional custom uploaded intro <video>
  let customIntroVideo: HTMLVideoElement | null = null
  if (settings.showPeekingIntro && settings.customIntroVideoUrl) {
    customIntroVideo = document.createElement('video')
    customIntroVideo.src = settings.customIntroVideoUrl
    customIntroVideo.muted = true
    customIntroVideo.playsInline = true
    await new Promise<void>((resolve) => {
      if (!customIntroVideo) return resolve()
      customIntroVideo.onloadeddata = () => resolve()
      customIntroVideo.onerror = () => {
        customIntroVideo = null
        resolve()
      }
      window.setTimeout(resolve, 2000)
    })
  }

  onProgress(15, '正在准备音频混音轨道与高分辨率画布...')

  const resSpec = RESOLUTION_MAP[settings.exportResolution || '1080x1920'] || RESOLUTION_MAP['1080x1920']
  const width = LOGICAL_WIDTH
  const height = LOGICAL_HEIGHT
  const scale = resSpec.width / LOGICAL_WIDTH

  const canvas = document.createElement('canvas')
  canvas.width = resSpec.width
  canvas.height = resSpec.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('无法初始化 2D Canvas 渲染上下文')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  // Web Audio context for gentle warm morning BGM + decoded TTS line audio
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const audioCtx = new AudioCtx()
  const audioDest = audioCtx.createMediaStreamDestination()

  const decodedLineAudio = new Map<string, AudioBuffer>()
  for (const seg of segments) {
    if (signal?.aborted) {
      await audioCtx.close().catch(() => {})
      throw new Error('已取消导出')
    }
    if (seg.kind === 'line' && seg.line?.audioUrl) {
      try {
        const resp = await fetch(seg.line.audioUrl)
        const arr = await resp.arrayBuffer()
        const buf = await audioCtx.decodeAudioData(arr)
        decodedLineAudio.set(seg.line.id, buf)
      } catch {
        // Ignore decode issues and keep gentle BGM
      }
    }
  }

  let customBgmBuffer: AudioBuffer | null = null
  if (settings.bgmEnabled && settings.customBgmUrl) {
    try {
      const resp = await fetch(settings.customBgmUrl)
      const arr = await resp.arrayBuffer()
      customBgmBuffer = await audioCtx.decodeAudioData(arr)
    } catch {
      customBgmBuffer = null
    }
  }

  const baseStart = audioCtx.currentTime + 0.08
  const bgmVolRatio = Math.max(0, Math.min(100, settings.bgmVolume ?? 35)) / 100
  if (settings.bgmEnabled && bgmVolRatio > 0) {
    const bgmGain = audioCtx.createGain()
    bgmGain.connect(audioDest)
    if (customBgmBuffer) {
      bgmGain.gain.value = bgmVolRatio * 0.35
      const bgmSrc = audioCtx.createBufferSource()
      bgmSrc.buffer = customBgmBuffer
      bgmSrc.loop = true
      bgmSrc.connect(bgmGain)
      bgmSrc.start(baseStart)
      bgmSrc.stop(baseStart + totalDurationSec + 0.2)
    } else {
      bgmGain.gain.value = bgmVolRatio * 0.14
      const melody = [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 392.0]
      for (let beat = 0; beat * 0.85 < totalDurationSec; beat++) {
        const osc = audioCtx.createOscillator()
        const noteGain = audioCtx.createGain()
        const noteTime = baseStart + beat * 0.85
        osc.type = 'sine'
        osc.frequency.value = melody[beat % melody.length]
        noteGain.gain.setValueAtTime(0.0001, noteTime)
        noteGain.gain.linearRampToValueAtTime(0.7, noteTime + 0.03)
        noteGain.gain.exponentialRampToValueAtTime(0.0001, noteTime + 0.78)
        osc.connect(noteGain)
        noteGain.connect(bgmGain)
        osc.start(noteTime)
        osc.stop(noteTime + 0.8)
      }
    }
  }

  const voiceGain = audioCtx.createGain()
  voiceGain.gain.value = 0.94
  voiceGain.connect(audioDest)
  segments.forEach((seg) => {
    if (seg.kind === 'line' && seg.line) {
      const buf = decodedLineAudio.get(seg.line.id)
      if (buf) {
        const src = audioCtx.createBufferSource()
        src.buffer = buf
        src.connect(voiceGain)
        src.start(baseStart + seg.startSec)
      }
    }
  })

  const videoStream = canvas.captureStream(30)
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...audioDest.stream.getAudioTracks(),
  ])

  const { mimeType, extension } = pickRecorderMime(settings.exportFormat || 'auto')
  const chunks: BlobPart[] = []
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: resSpec.bitrate,
  })
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data)
  }

  if (customIntroVideo) {
    customIntroVideo.currentTime = 0
    customIntroVideo.play().catch(() => {})
  }

  const recordingPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }))
    recorder.onerror = () => reject(new Error('视频录制编码出错'))
  })

  recorder.start(250)
  const startPerf = performance.now()

  const cleanupStreams = async () => {
    videoStream.getTracks().forEach((t) => t.stop())
    audioDest.stream.getTracks().forEach((t) => t.stop())
    await audioCtx.close().catch(() => {})
    if (customIntroVideo) {
      customIntroVideo.pause()
    }
  }

  const singleCityWeather =
    settings.showWeatherBar && settings.weatherCities.length === 1 ? settings.weatherCities[0] : null
  const mastRightText = singleCityWeather
    ? `${settings.episodeDateLabel.split(' ')[0]} · ${singleCityWeather.city} ${singleCityWeather.temp}`
    : settings.episodeDateLabel

  let cancelled = false
  await new Promise<void>((resolve) => {
    let rafId = 0
    let done = false

    const finish = (wasCancelled: boolean) => {
      if (done) return
      done = true
      cancelled = wasCancelled
      cancelAnimationFrame(rafId)
      window.clearInterval(heartbeatId)
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }

    const onAbort = () => finish(true)
    signal?.addEventListener('abort', onAbort, { once: true })

    const drawCurrentFrame = () => {
      if (done) return
      const elapsedSec = (performance.now() - startPerf) / 1000
      const progressPct = Math.min(96, Math.round(18 + (elapsedSec / totalDurationSec) * 78))

      ctx.setTransform(scale, 0, 0, scale, 0, 0)

      const activeSeg =
        segments.find((s) => elapsedSec >= s.startSec && elapsedSec <= s.endSec) ||
        segments.filter((s) => elapsedSec >= s.startSec).slice(-1)[0]

      const activeLine = activeSeg?.kind === 'line' ? activeSeg.line : undefined
      const activeNews = activeSeg?.kind === 'line' ? activeSeg.newsItem : undefined
      const isIntroSeg = activeSeg?.kind === 'intro'
      const isOpeningStage = isIntroSeg || activeLine?.section === 'opening' || !activeLine
      const isClosingStage = activeLine?.section === 'closing'
      const activeSpeaker: SpeakerRole = activeLine?.speaker ?? 'sister'

      onProgress(
        progressPct,
        isOpeningStage
          ? '正在录制「早餐圆桌」早安开场...'
          : activeLine
            ? `正在录制：${activeLine.sectionLabel}`
            : '正在收尾合成早安成片...',
      )

      // 0. V4 Backdrop: Sunrise gradient + feathered breakfast table (opening) OR full-bleed morning window/photo (news & closing)
      if (isOpeningStage) {
        const openGrad = ctx.createLinearGradient(0, 0, 0, height)
        openGrad.addColorStop(0, '#112f41')
        openGrad.addColorStop(0.23, '#254d58')
        openGrad.addColorStop(0.56, '#efc584')
        openGrad.addColorStop(0.68, '#ffe9be')
        openGrad.addColorStop(1, '#edc28b')
        ctx.fillStyle = openGrad
        ctx.fillRect(0, 0, width, height)

        const bandY = 148
        const bandH = 244
        ctx.save()
        ctx.beginPath()
        ctx.rect(0, bandY, width, bandH)
        ctx.clip()
        if (isIntroSeg && customIntroVideo && customIntroVideo.readyState >= 2) {
          drawCoverImage(
            ctx,
            customIntroVideo,
            customIntroVideo.videoWidth,
            customIntroVideo.videoHeight,
            0,
            bandY,
            width,
            bandH,
          )
        } else if (breakfastImg) {
          drawCoverImage(
            ctx,
            breakfastImg,
            breakfastImg.naturalWidth,
            breakfastImg.naturalHeight,
            0,
            bandY,
            width,
            bandH,
          )
        }
        // Soft top & bottom feather blends matching V4 CSS mask
        const topFade = ctx.createLinearGradient(0, bandY, 0, bandY + 38)
        topFade.addColorStop(0, '#254d58')
        topFade.addColorStop(1, 'rgba(37, 77, 88, 0)')
        ctx.fillStyle = topFade
        ctx.fillRect(0, bandY, width, 38)

        const botFade = ctx.createLinearGradient(0, bandY + bandH - 36, 0, bandY + bandH)
        botFade.addColorStop(0, 'rgba(239, 197, 132, 0)')
        botFade.addColorStop(1, '#efc584')
        ctx.fillStyle = botFade
        ctx.fillRect(0, bandY + bandH - 36, width, 36)
        ctx.restore()
      } else {
        ctx.fillStyle = '#0b273a'
        ctx.fillRect(0, 0, width, height)

        const backdrop = (activeNews && customPhotos.get(activeNews.id)) || windowImg
        if (backdrop) {
          drawCoverImage(
            ctx,
            backdrop,
            backdrop.naturalWidth,
            backdrop.naturalHeight,
            0,
            0,
            width,
            height,
            0.4,
            0.5,
          )
        }

        const scrim = ctx.createLinearGradient(0, 0, 0, height)
        scrim.addColorStop(0, '#0b273af5')
        scrim.addColorStop(0.15, '#0d293bd6')
        scrim.addColorStop(0.3, '#142f4090')
        scrim.addColorStop(0.49, 'rgba(20, 47, 64, 0)')
        scrim.addColorStop(0.67, '#30231019')
        scrim.addColorStop(1, '#2519088c')
        ctx.fillStyle = scrim
        ctx.fillRect(0, 0, width, height)
      }

      // 1. Persistent Top Masthead
      drawV4Masthead(ctx, width, settings.showTitle, mastRightText)

      // 2. Opening 6-city weather grid OR News slug + crisp white headline
      const showMultiCityInOpening =
        isOpeningStage && settings.showWeatherBar && settings.weatherCities.length > 1
      if (showMultiCityInOpening) {
        drawOpeningWeatherGrid(ctx, settings.weatherCities)
      } else {
        const newsIndex = getNewsIndexLabel(activeLine?.section)
        if (newsIndex) {
          ctx.font = `700 17px ${MONO_FONT}`
          ctx.fillStyle = '#ffdc8a'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'middle'
          ctx.fillText(newsIndex, 26, 114)
          const idxW = ctx.measureText(newsIndex).width
          ctx.fillStyle = '#ffc750'
          ctx.fillRect(26 + idxW + 12, 113, 24, 2)
          ctx.font = `700 17px ${SANS_FONT}`
          ctx.fillStyle = '#ffdc8a'
          ctx.fillText(SLOT_SHORT_LABEL[activeNews?.slotType || 'education'], 26 + idxW + 48, 114)
        }

        const headline = isOpeningStage
          ? '早安，小太阳！'
          : isClosingStage
            ? '背好书包，明天早安见'
            : activeNews?.title || selectedList[0]?.title || settings.morningQuote
        const headSize = isOpeningStage ? 34 : headline.length > 26 ? 31 : headline.length > 18 ? 35 : 40
        const headLineH = Math.round(headSize * 1.26)

        ctx.save()
        ctx.font = `800 ${headSize}px ${SANS_FONT}`
        ctx.shadowColor = 'rgba(12, 44, 60, 0.52)'
        ctx.shadowBlur = 9
        ctx.shadowOffsetY = 2
        ctx.fillStyle = '#fffefa'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        const hLines = wrapPlainText(ctx, headline, width - 52, 3)
        const headY = isOpeningStage ? 84 : 141
        const headX = isOpeningStage ? 26 : 24
        hLines.forEach((lineText, idx) => {
          ctx.fillText(lineText, headX, headY + idx * headLineH)
        })
        ctx.restore()
      }

      // 3. Fixed-geometry Dialogue Card (left=20, bottom=129 => y=337..639, width=346, height=302)
      const boxX = 20
      const boxW = 346
      const boxH = 302
      const boxY = height - 129 - boxH

      ctx.save()
      ctx.shadowColor = 'rgba(27, 27, 21, 0.16)'
      ctx.shadowBlur = 12
      ctx.shadowOffsetY = 3
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 18)
      ctx.fillStyle = 'rgba(14, 41, 51, 0.95)'
      ctx.fill()
      ctx.restore()

      // Single active speaker circular avatar + gold name
      const avatarSize = 38
      const avatarX = boxX + 21
      const avatarY = boxY + 16
      const avatarImg = avatarImages[activeSpeaker]
      ctx.save()
      ctx.beginPath()
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2)
      ctx.clip()
      ctx.fillStyle = '#183948'
      ctx.fillRect(avatarX, avatarY, avatarSize, avatarSize)
      if (avatarImg) {
        drawCoverImage(ctx, avatarImg, avatarImg.naturalWidth, avatarImg.naturalHeight, avatarX, avatarY, avatarSize, avatarSize)
      }
      ctx.restore()

      ctx.beginPath()
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2 + 1, 0, Math.PI * 2)
      ctx.strokeStyle = SPEAKER_RING[activeSpeaker]
      ctx.lineWidth = 2
      ctx.stroke()

      ctx.font = `700 18px ${SANS_FONT}`
      ctx.fillStyle = '#ffdb86'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(SPEAKER_PROFILES[activeSpeaker].name, avatarX + avatarSize + 12, avatarY + avatarSize / 2)

      // Unified 22px dialogue body (vertically centered inside text area, zero truncation)
      const subText = isIntroSeg
        ? settings.morningQuote
        : activeLine?.text || settings.morningQuote || '祝小朋友和大朋友今天元气满满！'
      const textTop = boxY + 67
      const textH = boxH - 67 - 16
      const textW = boxW - 38
      const fitted = fitV4DialogueLines(ctx, subText, textW, textH)

      const totalTextH = fitted.lines.length * fitted.lineHeight
      const startTextY = textTop + Math.max(0, (textH - totalTextH) / 2)

      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      fitted.lines.forEach((charList, lineIdx) => {
        let curX = boxX + 19
        const curY = startTextY + lineIdx * fitted.lineHeight
        for (const item of charList) {
          ctx.font = `${item.highlight ? 800 : 600} ${fitted.fontSize}px ${SANS_FONT}`
          ctx.fillStyle = item.highlight ? '#ffda79' : '#fffdf3'
          ctx.fillText(item.ch, curX, curY)
          curX += ctx.measureText(item.ch).width
        }
      })

      if (elapsedSec >= totalDurationSec) {
        finish(false)
      }
    }

    const tick = () => {
      drawCurrentFrame()
      if (!done) rafId = requestAnimationFrame(tick)
    }

    const heartbeatId = window.setInterval(() => {
      if (!done && (performance.now() - startPerf) / 1000 >= totalDurationSec) {
        drawCurrentFrame()
      }
    }, 250)

    rafId = requestAnimationFrame(tick)
  })

  if (cancelled) {
    if (recorder.state !== 'inactive') recorder.stop()
    await recordingPromise.catch(() => {})
    await cleanupStreams()
    throw new Error('已取消导出')
  }

  onProgress(98, `正在封装 .${extension} 视频文件...`)
  recorder.stop()
  const blob = await recordingPromise
  await cleanupStreams()

  onProgress(100, `V4 窗边电台成片（${resSpec.width}×${resSpec.height} .${extension}）导出完成！`)
  return {
    blob,
    videoUrl: URL.createObjectURL(blob),
    durationSec: Number(totalDurationSec.toFixed(1)),
    mimeType,
    extension,
    width: resSpec.width,
    height: resSpec.height,
  }
}
