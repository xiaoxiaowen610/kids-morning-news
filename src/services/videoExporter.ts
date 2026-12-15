import { SPEAKER_PROFILES } from '../data/defaults'
import { SPEAKER_AVATARS, STORYBOOK_SCENES } from '../data/storybookAssets'
import type { NewsItem, ScriptLine, SpeakerRole, StudioSettings, WeatherCityItem } from '../types/news'

export interface ExportVideoOptions {
  lines: ScriptLine[]
  newsPool: NewsItem[]
  settings: StudioSettings
  onProgress: (percent: number, stageText: string) => void
}

export interface ExportVideoResult {
  blob: Blob
  videoUrl: string
  durationSec: number
  mimeType: string
}

interface TimelineSegment {
  kind: 'intro' | 'line'
  startSec: number
  endSec: number
  line?: ScriptLine
  newsItem?: NewsItem
}

function loadImageClean(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    // Never set crossOrigin on data: or blob: URLs to avoid proxy CORS issues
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

function wrapChineseText(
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

function drawWeatherCapsuleBar(
  ctx: CanvasRenderingContext2D,
  width: number,
  cities: WeatherCityItem[],
  elapsedSec: number,
) {
  if (cities.length === 0) return

  const barX = 16
  const barY = 18
  const barW = width - 32
  const barH = 42

  // Cream cloud capsule bar
  ctx.save()
  ctx.shadowColor = 'rgba(217, 119, 6, 0.14)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 3
  drawRoundedRect(ctx, barX, barY, barW, barH, 21)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)'
  ctx.fill()
  ctx.restore()

  drawRoundedRect(ctx, barX, barY, barW, barH, 21)
  ctx.strokeStyle = '#FDE68A'
  ctx.lineWidth = 2
  ctx.stroke()

  // Left fixed tag
  drawRoundedRect(ctx, barX + 6, barY + 6, 76, 30, 15)
  ctx.fillStyle = '#FEF3C7'
  ctx.fill()
  ctx.font = '700 13px "Noto Sans SC", sans-serif'
  ctx.fillStyle = '#B45309'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('早安天气', barX + 44, barY + 21)

  // Scrolling ticker clip region
  const clipX = barX + 88
  const clipW = barW - 98
  ctx.save()
  ctx.beginPath()
  ctx.rect(clipX, barY + 4, clipW, barH - 8)
  ctx.clip()

  ctx.font = '600 13.5px "Noto Sans SC", sans-serif'
  const itemsText = cities.map(
    (c) => `${weatherSymbol(c.condition)} ${c.city} ${c.temp} · ${c.kidTip}`,
  )
  const gap = 26
  const widths = itemsText.map((t) => ctx.measureText(t).width + gap)
  const loopWidth = Math.max(clipW, widths.reduce((sum, w) => sum + w, 0))
  const scrollOffset = (elapsedSec * 48) % loopWidth

  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  for (let repeat = 0; repeat < 2; repeat++) {
    let x = clipX - scrollOffset + repeat * loopWidth
    itemsText.forEach((txt, i) => {
      ctx.fillStyle = '#574C41'
      ctx.fillText(txt, x, barY + 21)
      x += widths[i]
    })
  }
  ctx.restore()
}

function drawSpeakerDock(
  ctx: CanvasRenderingContext2D,
  width: number,
  yCenter: number,
  activeSpeaker: SpeakerRole | null,
  avatarImages: Record<SpeakerRole, HTMLImageElement | null>,
  elapsedSec: number,
) {
  const roles: SpeakerRole[] = ['sister', 'brother', 'parent']
  const spacing = 122
  const startX = width / 2 - spacing

  roles.forEach((role, idx) => {
    const profile = SPEAKER_PROFILES[role]
    const isActive = activeSpeaker === role
    const cx = startX + idx * spacing
    const bounceY = isActive ? Math.sin(elapsedSec * 9.5) * 4.5 : 0
    const cy = yCenter + bounceY
    const radius = isActive ? 34 : 28

    // Active warm halo
    if (isActive) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, radius + 7 + Math.sin(elapsedSec * 7) * 2, 0, Math.PI * 2)
      ctx.fillStyle = `${profile.hex}28`
      ctx.fill()
      ctx.restore()
    }

    // Avatar circle
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, radius, 0, Math.PI * 2)
    ctx.closePath()
    ctx.fillStyle = profile.lightHex
    ctx.fill()
    ctx.clip()
    const img = avatarImages[role]
    if (img) {
      ctx.drawImage(img, cx - radius, cy - radius, radius * 2, radius * 2)
    }
    ctx.restore()

    // Crisp border ring
    ctx.beginPath()
    ctx.arc(cx, cy, radius, 0, Math.PI * 2)
    ctx.strokeStyle = isActive ? profile.hex : '#E7DEC8'
    ctx.lineWidth = isActive ? 3.5 : 2
    ctx.stroke()

    // Name pill below avatar
    const pillW = 76
    const pillH = 22
    drawRoundedRect(ctx, cx - pillW / 2, cy + radius + 6, pillW, pillH, 11)
    ctx.fillStyle = isActive ? profile.hex : '#FFFFFF'
    ctx.fill()
    if (!isActive) {
      ctx.strokeStyle = '#E7DEC8'
      ctx.lineWidth = 1.2
      ctx.stroke()
    }

    ctx.font = '700 11.5px "Noto Sans SC", sans-serif'
    ctx.fillStyle = isActive ? '#FFFFFF' : '#6B5E52'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(profile.name, cx, cy + radius + 17)

    // Tiny animated speaking bars next to active role
    if (isActive) {
      for (let b = 0; b < 3; b++) {
        const barH = 6 + Math.abs(Math.sin(elapsedSec * 12 + b * 1.4)) * 10
        ctx.fillStyle = profile.hex
        drawRoundedRect(ctx, cx + radius - 6 + b * 5, cy - radius - 4 - barH, 3.2, barH, 1.6)
        ctx.fill()
      }
    }
  })
}

export async function exportMorningNewsVideo({
  lines,
  newsPool,
  settings,
  onProgress,
}: ExportVideoOptions): Promise<ExportVideoResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('当前浏览器不支持 MediaRecorder 视频导出')
  }

  onProgress(5, '正在加载绘本插画与角色头像...')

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

  // Preload all visual assets (SVGs + any user-uploaded data URLs)
  const [peekingImg, avatarSister, avatarBrother, avatarParent] = await Promise.all([
    loadImageClean(STORYBOOK_SCENES['peeking-door'].url),
    loadImageClean(SPEAKER_AVATARS.sister),
    loadImageClean(SPEAKER_AVATARS.brother),
    loadImageClean(SPEAKER_AVATARS.parent),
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

  onProgress(15, '正在准备音频混音轨道与画布...')

  // Setup 9:16 portrait canvas (432x768 crisp & lightweight for fast real-time MediaRecorder)
  const width = 432
  const height = 768
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('无法初始化 2D Canvas 渲染上下文')

  // Web Audio context for gentle warm morning BGM + decoded TTS line audio
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const audioCtx = new AudioCtx()
  const audioDest = audioCtx.createMediaStreamDestination()

  // Pre-decode any synthesized line audio blobs
  const decodedLineAudio = new Map<string, AudioBuffer>()
  for (const seg of segments) {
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

  // Schedule gentle warm morning music-box background bed across entire duration
  const bgmGain = audioCtx.createGain()
  bgmGain.gain.value = 0.055
  bgmGain.connect(audioDest)
  const melody = [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 392.0]
  const baseStart = audioCtx.currentTime + 0.08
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

  // Schedule each TTS audio clip at its exact segment start
  const voiceGain = audioCtx.createGain()
  voiceGain.gain.value = 0.92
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

  // Combine video + audio streams into MediaRecorder
  const videoStream = canvas.captureStream(30)
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...audioDest.stream.getAudioTracks(),
  ])

  const preferredMimes = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ]
  const mimeType = preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm'

  const chunks: BlobPart[] = []
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 2_600_000,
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

  await new Promise<void>((resolve) => {
    const renderFrame = () => {
      const elapsedSec = (performance.now() - startPerf) / 1000
      const progressPct = Math.min(96, Math.round(18 + (elapsedSec / totalDurationSec) * 78))

      // Warm cream linen background gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height)
      bgGrad.addColorStop(0, '#FFFBF4')
      bgGrad.addColorStop(0.5, '#FFF5E1')
      bgGrad.addColorStop(1, '#FFEDD5')
      ctx.fillStyle = bgGrad
      ctx.fillRect(0, 0, width, height)

      // Subtle decorative sunlit dots
      ctx.fillStyle = 'rgba(251, 191, 36, 0.14)'
      ctx.beginPath()
      ctx.arc(385, 118, 52, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(44, 670, 42, 0, Math.PI * 2)
      ctx.fill()

      // Find current segment
      const activeSeg =
        segments.find((s) => elapsedSec >= s.startSec && elapsedSec <= s.endSec) ||
        segments.filter((s) => elapsedSec >= s.startSec).slice(-1)[0]

      // 1. Top weather capsule bar
      if (settings.showWeatherBar) {
        drawWeatherCapsuleBar(ctx, width, settings.weatherCities, elapsedSec)
      }

      // 2. Show masthead strip
      const headerY = settings.showWeatherBar ? 74 : 26
      ctx.font = '800 18px "Noto Sans SC", sans-serif'
      ctx.fillStyle = '#EA580C'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(`☀ ${settings.showTitle}`, 20, headerY + 12)

      ctx.font = '600 12.5px "Noto Sans SC", sans-serif'
      ctx.fillStyle = '#786C5E'
      ctx.textAlign = 'right'
      ctx.fillText(settings.episodeDateLabel, width - 20, headerY + 12)

      // 3. Center visual stage (Intro OR News Storybook Card)
      const cardX = 20
      const cardY = headerY + 34
      const cardW = width - 40
      const cardH = 326

      ctx.save()
      ctx.shadowColor = 'rgba(180, 105, 54, 0.12)'
      ctx.shadowBlur = 18
      ctx.shadowOffsetY = 6
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 24)
      ctx.fillStyle = '#FFFFFF'
      ctx.fill()
      ctx.restore()

      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 24)
      ctx.strokeStyle = '#F3E8D4'
      ctx.lineWidth = 2.5
      ctx.stroke()

      if (activeSeg?.kind === 'intro') {
        onProgress(progressPct, '正在录制「扒门槛探头」早安片头...')
        ctx.save()
        drawRoundedRect(ctx, cardX + 8, cardY + 8, cardW - 16, cardH - 16, 18)
        ctx.clip()
        if (customIntroVideo && customIntroVideo.readyState >= 2) {
          ctx.drawImage(customIntroVideo, cardX + 8, cardY + 8, cardW - 16, cardH - 16)
        } else if (peekingImg) {
          const zoom = 1 + Math.min(0.06, elapsedSec * 0.018)
          const drawW = (cardW - 16) * zoom
          const drawH = (cardH - 16) * zoom
          ctx.drawImage(
            peekingImg,
            cardX + 8 - (drawW - (cardW - 16)) / 2,
            cardY + 8 - (drawH - (cardH - 16)) / 2,
            drawW,
            drawH,
          )
        }
        ctx.restore()
      } else {
        const line = activeSeg?.line
        const newsItem = activeSeg?.newsItem
        onProgress(
          progressPct,
          line ? `正在录制：${line.sectionLabel}` : '正在收尾合成早安成片...',
        )

        // Illustration area inside card
        const imgBoxX = cardX + 10
        const imgBoxY = cardY + 10
        const imgBoxW = cardW - 20
        const imgBoxH = 228

        ctx.save()
        drawRoundedRect(ctx, imgBoxX, imgBoxY, imgBoxW, imgBoxH, 16)
        ctx.clip()

        const illustration =
          (newsItem?.customImageUrl && sceneImages.get(`custom-${newsItem.id}`)) ||
          (newsItem && sceneImages.get(newsItem.illustrationId)) ||
          sceneImages.get('book-morning')

        if (illustration) {
          const breathe = 1 + Math.sin(elapsedSec * 1.1) * 0.02
          const iw = imgBoxW * breathe
          const ih = imgBoxH * breathe
          ctx.drawImage(
            illustration,
            imgBoxX - (iw - imgBoxW) / 2,
            imgBoxY - (ih - imgBoxH) / 2,
            iw,
            ih,
          )
        }
        ctx.restore()

        // Section tag pill overlaid top-left of illustration
        const tagText = line?.sectionLabel || '今日早安暖闻'
        ctx.font = '700 12px "Noto Sans SC", sans-serif'
        const tagW = ctx.measureText(tagText).width + 22
        drawRoundedRect(ctx, imgBoxX + 10, imgBoxY + 10, tagW, 26, 13)
        ctx.fillStyle = 'rgba(255, 251, 244, 0.94)'
        ctx.fill()
        ctx.fillStyle = '#C2410C'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText(tagText, imgBoxX + 21, imgBoxY + 23)

        // News headline inside bottom strip of white card
        const headline =
          line?.section === 'opening'
            ? settings.morningQuote
            : line?.section === 'closing'
              ? '背上小书包，带着今天的新鲜好奇出发吧！'
              : newsItem?.title || settings.morningQuote

        ctx.font = '700 15.5px "Noto Sans SC", sans-serif'
        ctx.fillStyle = '#2A221B'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        const headlineLines = wrapChineseText(ctx, headline, cardW - 32, 2)
        headlineLines.forEach((hLine, i) => {
          ctx.fillText(hLine, cardX + 16, imgBoxY + imgBoxH + 16 + i * 24)
        })
      }

      // 4. Bottom 3-role speaking avatars
      const activeSpeaker = activeSeg?.kind === 'line' && activeSeg.line ? activeSeg.line.speaker : null
      const dockY = cardY + cardH + 62
      drawSpeakerDock(ctx, width, dockY, activeSpeaker, avatarImages, elapsedSec)

      // 5. Synchronized large storybook subtitle card
      const subY = dockY + 72
      const subH = height - subY - 20
      drawRoundedRect(ctx, 20, subY, width - 40, subH, 20)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)'
      ctx.fill()
      ctx.strokeStyle = activeSpeaker ? `${SPEAKER_PROFILES[activeSpeaker].hex}66` : '#FDE68A'
      ctx.lineWidth = 2.5
      ctx.stroke()

      const subText =
        activeSeg?.kind === 'intro'
          ? settings.morningQuote
          : activeSeg?.line?.text || '祝小朋友和大朋友今天元气满满！'

      if (activeSpeaker) {
        const sp = SPEAKER_PROFILES[activeSpeaker]
        ctx.font = '700 12.5px "Noto Sans SC", sans-serif'
        const pillText = `${sp.name} · ${activeSeg?.line?.emotion || '温柔'}`
        const pw = ctx.measureText(pillText).width + 20
        drawRoundedRect(ctx, 34, subY + 14, pw, 24, 12)
        ctx.fillStyle = sp.lightHex
        ctx.fill()
        ctx.fillStyle = sp.hex
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText(pillText, 44, subY + 26)
      }

      ctx.font = '700 18.5px "Noto Sans SC", sans-serif'
      ctx.fillStyle = '#2A221B'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      const subLines = wrapChineseText(ctx, subText, width - 68, 3)
      subLines.forEach((sl, idx) => {
        ctx.fillText(sl, 34, subY + (activeSpeaker ? 48 : 26) + idx * 29)
      })

      if (elapsedSec >= totalDurationSec) {
        resolve()
        return
      }
      requestAnimationFrame(renderFrame)
    }

    requestAnimationFrame(renderFrame)
  })

  onProgress(98, '正在封装 .webm 视频文件...')
  recorder.stop()
  const blob = await recordingPromise
  await audioCtx.close().catch(() => {})
  if (customIntroVideo) {
    customIntroVideo.pause()
  }

  onProgress(100, '9:16 儿童晨间新闻成片导出完成！')
  return {
    blob,
    videoUrl: URL.createObjectURL(blob),
    durationSec: Number(totalDurationSec.toFixed(1)),
    mimeType,
  }
}
