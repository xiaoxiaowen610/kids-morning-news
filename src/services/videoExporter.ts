import { SPEAKER_PROFILES } from '../data/defaults'
import { getSpeakerAvatar, SLOT_STUDIO_THEMES, STORYBOOK_SCENES } from '../data/storybookAssets'
import { flattenHighlightChars, type HighlightChar } from './subtitleHighlight'
import { formatClock } from './timeline'
import type {
  ExportFormatPreference,
  ExportResolution,
  NewsItem,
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

const DARK_PILL_STYLE: Record<SpeakerRole, { bg: string; border: string; text: string }> = {
  sister: { bg: 'rgba(224, 82, 99, 0.24)', border: 'rgba(255, 163, 174, 0.45)', text: '#FFB8C1' },
  brother: { bg: 'rgba(33, 118, 174, 0.26)', border: 'rgba(133, 204, 245, 0.45)', text: '#A7DCFA' },
  parent: { bg: 'rgba(46, 139, 87, 0.24)', border: 'rgba(114, 214, 158, 0.45)', text: '#9EE6BE' },
}

const SERIF_FONT = '"Noto Serif SC", "Songti SC", "STSong", Georgia, serif'
const SANS_FONT = '"Noto Sans SC", "PingFang SC", -apple-system, sans-serif'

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
  zoom = 1,
) {
  if (!srcW || !srcH) return
  const scale = Math.max(dw / srcW, dh / srcH) * zoom
  const drawW = srcW * scale
  const drawH = srcH * scale
  ctx.drawImage(img, dx - (drawW - dw) / 2, dy - (drawH - dh) / 2, drawW, drawH)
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
 * Wraps highlighted subtitle characters without EVER truncating text, stepping
 * down font size cleanly if needed so 100% of long lines fit inside maxHeight.
 */
function fitHighlightSubtitleLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxHeight: number,
): { fontSize: number; lineHeight: number; lines: HighlightChar[][] } {
  const chars = flattenHighlightChars(text)
  const candidates = [17.5, 16.2, 15, 13.8, 12.6, 11.5]

  for (const fontSize of candidates) {
    const lineHeight = Math.round(fontSize * 1.56)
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

  return { fontSize: 14, lineHeight: 22, lines: [chars] }
}

function weatherSymbol(condition: WeatherCityItem['condition']): string {
  switch (condition) {
    case 'sunny':
      return '☀'
    case 'cloudy':
      return '☁'
    case 'rain':
      return '☂'
    case 'snow':
      return '❄'
    case 'wind':
      return '༄'
  }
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

function drawStyleCTopMasthead(
  ctx: CanvasRenderingContext2D,
  width: number,
  showTitle: string,
  dateLabel: string,
) {
  const y = 16
  // Left sky-blue brand pill
  ctx.font = `700 15.5px ${SERIF_FONT}`
  const titleW = ctx.measureText(showTitle).width
  const pillW = Math.min(250, titleW + 46)
  const pillH = 34

  ctx.save()
  ctx.shadowColor = 'rgba(27, 94, 138, 0.36)'
  ctx.shadowBlur = 12
  ctx.shadowOffsetY = 4
  const brandGrad = ctx.createLinearGradient(18, y, 18 + pillW, y + pillH)
  brandGrad.addColorStop(0, '#2176AE')
  brandGrad.addColorStop(1, '#1B5E8A')
  drawRoundedRect(ctx, 18, y, pillW, pillH, 17)
  ctx.fillStyle = brandGrad
  ctx.fill()
  ctx.restore()

  // Glowing golden sun medallion inside brand pill
  const sunGrad = ctx.createLinearGradient(26, y + 7, 46, y + 27)
  sunGrad.addColorStop(0, '#FFD166')
  sunGrad.addColorStop(1, '#F48C06')
  ctx.beginPath()
  ctx.arc(36, y + 17, 10, 0, Math.PI * 2)
  ctx.fillStyle = sunGrad
  ctx.fill()

  ctx.font = `700 11px ${SANS_FONT}`
  ctx.fillStyle = '#FFFDF7'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('☀', 36, y + 17.5)

  ctx.font = `700 15.5px ${SERIF_FONT}`
  ctx.fillStyle = '#FFFDF7'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(showTitle, 52, y + 17.5)

  // Right date pill
  ctx.font = `700 11.5px ${SANS_FONT}`
  const dateW = ctx.measureText(dateLabel).width + 22
  const dateX = width - 18 - dateW
  drawRoundedRect(ctx, dateX, y + 3, dateW, 28, 14)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(33, 118, 174, 0.24)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.fillStyle = '#1D4E6E'
  ctx.textAlign = 'center'
  ctx.fillText(dateLabel, dateX + dateW / 2, y + 17)
}

function drawStyleCWeatherStrip(
  ctx: CanvasRenderingContext2D,
  width: number,
  cities: WeatherCityItem[],
  elapsedSec: number,
) {
  if (cities.length === 0) return

  const barX = 18
  const barY = 59
  const barW = width - 36
  const barH = 34

  ctx.save()
  ctx.shadowColor = 'rgba(33, 118, 174, 0.2)'
  ctx.shadowBlur = 14
  ctx.shadowOffsetY = 5
  drawRoundedRect(ctx, barX, barY, barW, barH, 13)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
  ctx.fill()
  ctx.restore()

  drawRoundedRect(ctx, barX, barY, barW, barH, 13)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.98)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Warm sunset-amber badge
  const tagGrad = ctx.createLinearGradient(barX + 6, barY + 5, barX + 74, barY + 29)
  tagGrad.addColorStop(0, '#F59E0B')
  tagGrad.addColorStop(1, '#EA580C')
  drawRoundedRect(ctx, barX + 6, barY + 5, 66, 24, 9)
  ctx.fillStyle = tagGrad
  ctx.fill()

  ctx.font = `700 11px ${SANS_FONT}`
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('早安天气', barX + 39, barY + 17)

  // Scrolling ticker
  const clipX = barX + 80
  const clipW = barW - 90
  ctx.save()
  ctx.beginPath()
  ctx.rect(clipX, barY + 3, clipW, barH - 6)
  ctx.clip()

  ctx.font = `600 12.2px ${SANS_FONT}`
  const itemsText = cities.map((c) => `${weatherSymbol(c.condition)} ${c.city} ${c.temp} · ${c.kidTip}`)
  const gap = 24
  const widths = itemsText.map((t) => ctx.measureText(t).width + gap)
  const loopWidth = Math.max(clipW, widths.reduce((sum, w) => sum + w, 0))
  const scrollOffset = (elapsedSec * 46) % loopWidth

  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  for (let repeat = 0; repeat < 2; repeat++) {
    let x = clipX - scrollOffset + repeat * loopWidth
    itemsText.forEach((txt, i) => {
      ctx.fillStyle = '#2B3A4A'
      ctx.fillText(txt, x, barY + 17)
      x += widths[i]
    })
  }
  ctx.restore()
}

function drawStyleCCastDock(
  ctx: CanvasRenderingContext2D,
  width: number,
  yCenter: number,
  activeSpeaker: SpeakerRole | null,
  avatarImages: Record<SpeakerRole, HTMLImageElement | null>,
  elapsedSec: number,
) {
  const roles: SpeakerRole[] = ['sister', 'brother', 'parent']
  const spacing = 128
  const startX = width / 2 - spacing

  roles.forEach((role, idx) => {
    const profile = SPEAKER_PROFILES[role]
    const isActive = activeSpeaker === role
    const cx = startX + idx * spacing
    const bounceY = isActive ? Math.sin(elapsedSec * 8.5) * 3.5 - 4 : 0
    const size = isActive ? 80 : 62
    const half = size / 2
    const cy = yCenter + bounceY
    const rx = cx - half
    const ry = cy - half

    // Soft amber active halo
    if (isActive) {
      ctx.save()
      drawRoundedRect(ctx, rx - 7, ry - 7, size + 14, size + 14, 24)
      ctx.fillStyle = 'rgba(245, 158, 11, 0.22)'
      ctx.fill()
      ctx.restore()
    }

    // Outer gradient rounded-square frame
    ctx.save()
    ctx.shadowColor = isActive ? `${profile.hex}66` : 'rgba(72, 48, 22, 0.28)'
    ctx.shadowBlur = isActive ? 18 : 12
    ctx.shadowOffsetY = 6
    const frameGrad = ctx.createLinearGradient(rx, ry, rx + size, ry + size)
    if (isActive) {
      frameGrad.addColorStop(0, '#F59E0B')
      frameGrad.addColorStop(1, profile.hex)
    } else {
      frameGrad.addColorStop(0, '#FFFFFF')
      frameGrad.addColorStop(1, '#FDE8C4')
    }
    drawRoundedRect(ctx, rx - 3, ry - 3, size + 6, size + 6, 21)
    ctx.fillStyle = frameGrad
    ctx.fill()
    ctx.restore()

    // Portrait image inside rounded-square clip
    ctx.save()
    drawRoundedRect(ctx, rx, ry, size, size, 18)
    ctx.clip()
    ctx.fillStyle = profile.lightHex
    ctx.fillRect(rx, ry, size, size)
    const img = avatarImages[role]
    if (img) {
      if (!isActive) ctx.globalAlpha = 0.92
      drawCoverImage(ctx, img, img.naturalWidth, img.naturalHeight, rx, ry, size, size, 1)
    }
    ctx.restore()

    // Active speaking EQ pill at top-right corner
    if (isActive) {
      const eqW = 28
      const eqH = 20
      const eqX = rx + size - 18
      const eqY = ry - 8
      drawRoundedRect(ctx, eqX, eqY, eqW, eqH, 10)
      ctx.fillStyle = profile.hex
      ctx.fill()
      ctx.strokeStyle = '#FFFDF7'
      ctx.lineWidth = 2
      ctx.stroke()

      for (let b = 0; b < 3; b++) {
        const barH = 4 + Math.abs(Math.sin(elapsedSec * 11 + b * 1.5)) * 7
        drawRoundedRect(ctx, eqX + 7 + b * 5.5, eqY + eqH - 4 - barH, 2.8, barH, 1.4)
        ctx.fillStyle = '#FFE599'
        ctx.fill()
      }
    }

    // Name pill below portrait
    const pillW = 76
    const pillH = 22
    const pillY = ry + size + 10
    ctx.save()
    ctx.shadowColor = 'rgba(0, 0, 0, 0.08)'
    ctx.shadowBlur = 6
    ctx.shadowOffsetY = 2
    drawRoundedRect(ctx, cx - pillW / 2, pillY, pillW, pillH, 11)
    ctx.fillStyle = isActive ? profile.hex : 'rgba(255, 255, 255, 0.92)'
    ctx.fill()
    ctx.restore()

    ctx.font = `700 11.5px ${SANS_FONT}`
    ctx.fillStyle = isActive ? '#FFFDF7' : '#4A3D31'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(profile.name, cx, pillY + 11)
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

  onProgress(5, '正在加载动画绘本插画与角色形象...')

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

  // Preload visual assets (real anime art + custom avatars + user-uploaded news images)
  const [peekingImg, avatarSister, avatarBrother, avatarParent] = await Promise.all([
    loadImageClean(STORYBOOK_SCENES['peeking-door'].url),
    loadImageClean(getSpeakerAvatar('sister', settings.customAvatars)),
    loadImageClean(getSpeakerAvatar('brother', settings.customAvatars)),
    loadImageClean(getSpeakerAvatar('parent', settings.customAvatars)),
  ])

  const avatarImages: Record<SpeakerRole, HTMLImageElement | null> = {
    sister: avatarSister,
    brother: avatarBrother,
    parent: avatarParent,
  }

  const sceneImages = new Map<string, HTMLImageElement | null>()
  for (const [id, scene] of Object.entries(STORYBOOK_SCENES)) {
    sceneImages.set(id, await loadImageClean(scene.url))
  }
  for (const item of newsPool) {
    if (item.customImageUrl) {
      sceneImages.set(`custom-${item.id}`, await loadImageClean(item.customImageUrl))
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

      // 0. Style C Ghibli sky-to-morning-gold gradient + sunlit top-right glow
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height)
      bgGrad.addColorStop(0, '#CFEAFA')
      bgGrad.addColorStop(0.24, '#EAF6FC')
      bgGrad.addColorStop(0.62, '#FFF5DC')
      bgGrad.addColorStop(1, '#FDE7BA')
      ctx.fillStyle = bgGrad
      ctx.fillRect(0, 0, width, height)

      const sunGlow = ctx.createRadialGradient(width - 20, 20, 10, width - 20, 20, 175)
      sunGlow.addColorStop(0, 'rgba(255, 224, 130, 0.62)')
      sunGlow.addColorStop(1, 'rgba(255, 224, 130, 0)')
      ctx.fillStyle = sunGlow
      ctx.fillRect(0, 0, width, height)

      const activeSeg =
        segments.find((s) => elapsedSec >= s.startSec && elapsedSec <= s.endSec) ||
        segments.filter((s) => elapsedSec >= s.startSec).slice(-1)[0]

      // 1. Masthead Brand + Date
      drawStyleCTopMasthead(ctx, width, settings.showTitle, settings.episodeDateLabel)

      // 2. Frosted Weather Strip
      if (settings.showWeatherBar) {
        drawStyleCWeatherStrip(ctx, width, settings.weatherCities, elapsedSec)
      }

      // 3. Full-bleed Ghibli Hero Card with Bottom Dark Scrim & Overlaid Serif Headline
      const heroX = 18
      const heroY = settings.showWeatherBar ? 104 : 62
      const heroW = width - 36
      const heroH = settings.showWeatherBar ? 260 : 282

      ctx.save()
      ctx.shadowColor = 'rgba(102, 66, 24, 0.36)'
      ctx.shadowBlur = 24
      ctx.shadowOffsetY = 12
      drawRoundedRect(ctx, heroX, heroY, heroW, heroH, 22)
      ctx.fillStyle = '#2A221B'
      ctx.fill()
      ctx.restore()

      ctx.save()
      drawRoundedRect(ctx, heroX, heroY, heroW, heroH, 22)
      ctx.clip()

      const activeLine = activeSeg?.kind === 'line' ? activeSeg.line : undefined
      const activeNews = activeSeg?.kind === 'line' ? activeSeg.newsItem : undefined
      const isNewsSeg =
        activeLine?.section === 'news-1' || activeLine?.section === 'news-2' || activeLine?.section === 'news-3'
      const useStudioHeadlineCard = activeSeg?.kind !== 'intro' && isNewsSeg && !activeNews?.customImageUrl
      const studioTheme = SLOT_STUDIO_THEMES[activeNews?.slotType || 'education']

      if (activeSeg?.kind === 'intro') {
        onProgress(progressPct, '正在录制「扒门槛探头」早安片头...')
        if (customIntroVideo && customIntroVideo.readyState >= 2) {
          drawCoverImage(
            ctx,
            customIntroVideo,
            customIntroVideo.videoWidth,
            customIntroVideo.videoHeight,
            heroX,
            heroY,
            heroW,
            heroH,
            1,
          )
        } else if (peekingImg) {
          const zoom = 1 + Math.min(0.06, elapsedSec * 0.018)
          drawCoverImage(ctx, peekingImg, peekingImg.naturalWidth, peekingImg.naturalHeight, heroX, heroY, heroW, heroH, zoom)
        }
      } else {
        onProgress(progressPct, activeLine ? `正在录制：${activeLine.sectionLabel}` : '正在收尾合成早安成片...')

        const illustration =
          (activeNews?.customImageUrl && sceneImages.get(`custom-${activeNews.id}`)) ||
          sceneImages.get('book-morning')

        if (illustration) {
          const breathe = (useStudioHeadlineCard ? 1.05 : 1) + Math.sin(elapsedSec * 1.1) * 0.018
          ctx.save()
          if (useStudioHeadlineCard) {
            ctx.filter = 'blur(2px)'
          }
          drawCoverImage(
            ctx,
            illustration,
            illustration.naturalWidth,
            illustration.naturalHeight,
            heroX,
            heroY,
            heroW,
            heroH,
            breathe,
          )
          ctx.restore()
        }
      }

      // Atmospheric glaze (studio card mode) OR warm dark bottom scrim (full-bleed photo mode)
      const scrim = ctx.createLinearGradient(0, heroY, 0, heroY + heroH)
      if (useStudioHeadlineCard) {
        scrim.addColorStop(0, studioTheme.glazeTop)
        scrim.addColorStop(1, studioTheme.glazeBottom)
      } else {
        scrim.addColorStop(0, 'rgba(20, 36, 52, 0.08)')
        scrim.addColorStop(0.45, 'rgba(20, 36, 52, 0)')
        scrim.addColorStop(1, 'rgba(28, 22, 16, 0.86)')
      }
      ctx.fillStyle = scrim
      ctx.fillRect(heroX, heroY, heroW, heroH)

      // Top-left coral / slot-themed section badge
      const tagText =
        activeSeg?.kind === 'intro' ? '早安暖心片头' : activeLine?.sectionLabel || '早安暖心开场'
      ctx.font = `700 11.5px ${SANS_FONT}`
      const tagW = ctx.measureText(tagText).width + 22
      const tagGrad = ctx.createLinearGradient(heroX + 12, heroY + 12, heroX + 12 + tagW, heroY + 36)
      tagGrad.addColorStop(0, useStudioHeadlineCard ? studioTheme.badgeFrom : '#E85D4A')
      tagGrad.addColorStop(1, useStudioHeadlineCard ? studioTheme.badgeTo : '#D6453A')
      drawRoundedRect(ctx, heroX + 12, heroY + 12, tagW, 24, 12)
      ctx.fillStyle = tagGrad
      ctx.fill()
      ctx.fillStyle = '#FFFDF7'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(tagText, heroX + 23, heroY + 24)

      // Top-right episode slot indicator pill
      const epText = activeSeg?.kind === 'intro' ? 'INTRO' : getSectionIndexBadge(activeLine?.section)
      ctx.font = `700 11px "JetBrains Mono", monospace`
      const epW = ctx.measureText(epText).width + 20
      drawRoundedRect(ctx, heroX + heroW - 12 - epW, heroY + 12, epW, 24, 12)
      ctx.fillStyle = 'rgba(28, 22, 16, 0.58)'
      ctx.fill()
      ctx.fillStyle = '#FFE8A3'
      ctx.textAlign = 'center'
      ctx.fillText(epText, heroX + heroW - 12 - epW / 2, heroY + 24)

      // Editorial headline (studio headline card OR bottom scrim overlay)
      if (activeSeg?.kind !== 'intro') {
        const headline =
          activeLine?.section === 'opening'
            ? settings.morningQuote
            : activeLine?.section === 'closing'
              ? '背上小书包，带着今天的新鲜好奇出发吧！'
              : activeNews?.title || settings.morningQuote

        if (useStudioHeadlineCard) {
          ctx.font = `700 18px ${SERIF_FONT}`
          const headlineLines = wrapPlainText(ctx, headline, heroW - 36, 3)
          const hintText = activeNews?.kidsAngleHint ? `孩子视角：${activeNews.kidsAngleHint}` : ''
          ctx.font = `500 12.2px ${SANS_FONT}`
          const hintLines = hintText ? wrapPlainText(ctx, hintText, heroW - 52, 2) : []

          const titleBlockH = headlineLines.length * 26
          const hintBoxH = hintLines.length > 0 ? hintLines.length * 18 + 14 : 0
          const totalCardH = titleBlockH + 18 + hintBoxH
          const contentTop = heroY + 46 + Math.max(0, (heroH - 58 - totalCardH) / 2)

          ctx.save()
          ctx.font = `700 18px ${SERIF_FONT}`
          ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
          ctx.shadowBlur = 8
          ctx.shadowOffsetY = 2
          ctx.fillStyle = '#FFFDF7'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'top'
          headlineLines.forEach((hLine, i) => {
            ctx.fillText(hLine, heroX + 18, contentTop + i * 26)
          })
          ctx.restore()

          // Warm golden accent rule
          const ruleY = contentTop + titleBlockH + 8
          drawRoundedRect(ctx, heroX + 18, ruleY, 44, 3, 1.5)
          ctx.fillStyle = studioTheme.accentGold
          ctx.fill()

          // Kid-angle insight glass strip
          if (hintLines.length > 0) {
            const boxY = ruleY + 12
            drawRoundedRect(ctx, heroX + 18, boxY, heroW - 36, hintBoxH, 10)
            ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'
            ctx.fill()
            ctx.font = `500 12.2px ${SANS_FONT}`
            ctx.fillStyle = '#FFF6DC'
            ctx.textAlign = 'left'
            ctx.textBaseline = 'top'
            hintLines.forEach((lineTxt, i) => {
              ctx.fillText(lineTxt, heroX + 26, boxY + 8 + i * 18)
            })
          }
        } else {
          ctx.font = `700 16.5px ${SERIF_FONT}`
          const headlineLines = wrapPlainText(ctx, headline, heroW - 28, 2)
          ctx.save()
          ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
          ctx.shadowBlur = 8
          ctx.shadowOffsetY = 2
          ctx.fillStyle = '#FFFDF7'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'bottom'
          const baseBottom = heroY + heroH - 13
          headlineLines.forEach((hLine, i) => {
            const offsetFromBottom = (headlineLines.length - 1 - i) * 23
            ctx.fillText(hLine, heroX + 14, baseBottom - offsetFromBottom)
          })
          ctx.restore()
        }
      }

      ctx.restore()

      // Crisp white hero matte frame border
      drawRoundedRect(ctx, heroX, heroY, heroW, heroH, 22)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)'
      ctx.lineWidth = 3
      ctx.stroke()

      // 4. Rounded-Square Animated Cast Dock
      const activeSpeaker = activeSeg?.kind === 'line' && activeSeg.line ? activeSeg.line.speaker : null
      const dockCenterY = heroY + heroH + 58
      drawStyleCCastDock(ctx, width, dockCenterY, activeSpeaker, avatarImages, elapsedSec)

      // 5. High-Contrast Espresso-Gold Subtitle Card (ZERO truncation, auto-fit full text)
      const subX = 18
      const subY = dockCenterY + 76
      const subW = width - 36
      const subH = height - subY - 16

      ctx.save()
      ctx.shadowColor = 'rgba(31, 24, 20, 0.45)'
      ctx.shadowBlur = 22
      ctx.shadowOffsetY = 10
      const subGrad = ctx.createLinearGradient(subX, subY, subX + subW, subY + subH)
      subGrad.addColorStop(0, '#2C221C')
      subGrad.addColorStop(1, '#1F1814')
      drawRoundedRect(ctx, subX, subY, subW, subH, 20)
      ctx.fillStyle = subGrad
      ctx.fill()
      ctx.restore()

      drawRoundedRect(ctx, subX, subY, subW, subH, 20)
      ctx.strokeStyle = '#E9B963'
      ctx.lineWidth = 2
      ctx.stroke()

      // Top metadata row inside subtitle card: Speaker pill + Timestamp
      const metaY = subY + 14
      if (activeSpeaker) {
        const sp = SPEAKER_PROFILES[activeSpeaker]
        const pillTheme = DARK_PILL_STYLE[activeSpeaker]
        const pillText = `${sp.name} · ${activeSeg?.line?.emotion || '温柔'}`
        ctx.font = `700 11.5px ${SANS_FONT}`
        const pw = ctx.measureText(pillText).width + 20
        drawRoundedRect(ctx, subX + 16, metaY, pw, 22, 11)
        ctx.fillStyle = pillTheme.bg
        ctx.fill()
        ctx.strokeStyle = pillTheme.border
        ctx.lineWidth = 1
        ctx.stroke()
        ctx.fillStyle = pillTheme.text
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText(pillText, subX + 26, metaY + 11)
      } else {
        const pillText = activeSeg?.kind === 'intro' ? '早安寄语' : settings.showTitle
        ctx.font = `700 11.5px ${SANS_FONT}`
        const pw = ctx.measureText(pillText).width + 20
        drawRoundedRect(ctx, subX + 16, metaY, pw, 22, 11)
        ctx.fillStyle = 'rgba(233, 185, 99, 0.16)'
        ctx.fill()
        ctx.strokeStyle = 'rgba(233, 185, 99, 0.45)'
        ctx.lineWidth = 1
        ctx.stroke()
        ctx.fillStyle = '#FFD166'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText(pillText, subX + 26, metaY + 11)
      }

      // Live playback clock on right of subtitle header
      ctx.font = `600 11px "JetBrains Mono", monospace`
      ctx.fillStyle = '#B8A590'
      ctx.textAlign = 'right'
      ctx.textBaseline = 'middle'
      ctx.fillText(
        `${formatClock(Math.min(elapsedSec, totalDurationSec))} / ${formatClock(totalDurationSec)}`,
        subX + subW - 16,
        metaY + 11,
      )

      // Full auto-fitted highlighted subtitle body
      const subText =
        activeSeg?.kind === 'intro'
          ? settings.morningQuote
          : activeSeg?.line?.text || '祝小朋友和大朋友今天元气满满！'

      const textAreaTop = metaY + 32
      const textAreaHeight = Math.max(48, subY + subH - textAreaTop - 14)
      const textAreaWidth = subW - 32
      const fitted = fitHighlightSubtitleLines(ctx, subText, textAreaWidth, textAreaHeight)

      const totalTextH = fitted.lines.length * fitted.lineHeight
      const startTextY = textAreaTop + Math.max(0, (textAreaHeight - totalTextH) / 2)

      ctx.font = `600 ${fitted.fontSize}px ${SANS_FONT}`
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      fitted.lines.forEach((charList, lineIdx) => {
        let curX = subX + 16
        const curY = startTextY + lineIdx * fitted.lineHeight
        for (const item of charList) {
          ctx.fillStyle = item.highlight ? '#FFD166' : '#FFFBF2'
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

  onProgress(100, `9:16 儿童晨间新闻成片（${resSpec.width}×${resSpec.height} .${extension}）导出完成！`)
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
