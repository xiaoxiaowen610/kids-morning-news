import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const ART_DIR = path.join(ROOT, 'src/assets/art')
const ENV_PATH = path.join(ROOT, '.env')
const CHROME_BIN =
  process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const VOICES = {
  brother: {
    id: process.env.FISH_VOICE_BROTHER || 'a70777dbccd044f5afe0fcff32096077',
    label: '仔仔熊',
    name: '乐乐哥哥',
    avatar: 'avatar-brother.jpg',
    ring: '#a5dcff',
  },
  sister: {
    id: process.env.FISH_VOICE_SISTER || 'd7fed210dc044f98931eb64586fa5cae',
    label: '儿童女孩声音',
    name: '朵朵妹妹',
    avatar: 'avatar-sister.jpg',
    ring: '#ffac96',
  },
  parent: {
    id: process.env.FISH_VOICE_PARENT || 'd99547e2dad64ce0aa085319a3c9cc56',
    label: '温柔男声·讲故事',
    name: '温暖爸爸',
    avatar: 'avatar-parent.jpg',
    ring: '#a3dbb2',
  },
}

const BANNED_AI_WORDS = [
  '大家好',
  '据悉',
  '综上所述',
  '值得注意的是',
  '让我们一起来',
  '总而言之',
  '由此可见',
  '不可否认',
  '本期新闻就到这里',
]

function loadFishKey() {
  if (process.env.FISH_API_KEY) return process.env.FISH_API_KEY.trim()
  if (!fs.existsSync(ENV_PATH)) {
    throw new Error('Missing FISH_API_KEY: neither process.env.FISH_API_KEY nor .env is present')
  }
  const envText = fs.readFileSync(ENV_PATH, 'utf8')
  const match = envText.match(/^FISH_API_KEY=(.+)$/m)
  if (!match) throw new Error('FISH_API_KEY not found in .env')
  return match[1].trim().replace(/^["']|["']$/g, '')
}

async function synthesizeFishWithRetry(apiKey, text, referenceId, outPath, maxRetries = 2) {
  let lastErr = null
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch('https://api.fish.audio/v1/tts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          model: process.env.FISH_MODEL || 's2-pro',
        },
        body: JSON.stringify({
          text,
          reference_id: referenceId,
          format: 'mp3',
          latency: 'normal',
        }),
      })
      if (!res.ok) {
        const errText = await res.text()
        throw new Error(`Fish Audio HTTP ${res.status}: ${errText.slice(0, 200)}`)
      }
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.byteLength < 1000) {
        throw new Error(`Fish Audio returned invalid tiny payload (${buf.byteLength} bytes)`)
      }
      fs.writeFileSync(outPath, buf)
      return buf.byteLength
    } catch (err) {
      lastErr = err
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 900 * (attempt + 1)))
      }
    }
  }
  throw lastErr
}

function probeDuration(filePath) {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
    { encoding: 'utf8' },
  ).trim()
  return parseFloat(out)
}

function formatSrtTime(sec) {
  const msTotal = Math.round(sec * 1000)
  const h = Math.floor(msTotal / 3600000)
  const m = Math.floor((msTotal % 3600000) / 60000)
  const s = Math.floor((msTotal % 60000) / 1000)
  const ms = msTotal % 1000
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`
}

/**
 * Generates a subtle, warm morning pentatonic music-box pad WAV so the 3-min
 * episode feels like a cozy morning studio without ever competing with voices.
 */
function createGentleMorningBgmWav(durationSec, outPath) {
  const sampleRate = 48000
  const totalSamples = Math.ceil(sampleRate * durationSec)
  const buf = Buffer.alloc(44 + totalSamples * 4)

  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + totalSamples * 4, 4)
  buf.write('WAVE', 8)
  buf.write('fmt ', 12)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20) // PCM
  buf.writeUInt16LE(2, 22) // stereo
  buf.writeUInt32LE(sampleRate, 24)
  buf.writeUInt32LE(sampleRate * 4, 28)
  buf.writeUInt16LE(4, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(totalSamples * 4, 40)

  // Warm C-major / F-major / G-major gentle morning music-box sequence
  const notes = [
    523.25, 659.25, 783.99, 659.25,
    587.33, 783.99, 880.0, 783.99,
    440.0, 523.25, 659.25, 523.25,
    392.0, 493.88, 587.33, 659.25,
  ]
  const beatDur = 0.72

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate
    const beatIdx = Math.floor(t / beatDur)
    const localT = t - beatIdx * beatDur
    const freq = notes[beatIdx % notes.length]
    const bassFreq = notes[Math.floor(beatIdx / 4) * 4 % notes.length] * 0.5

    const noteEnv = Math.min(1, localT / 0.03) * Math.exp(-localT * 3.8)
    const padEnv = 0.35 + 0.15 * Math.sin(t * 0.8)
    const fadeIn = Math.min(1, t / 1.2)
    const fadeOut = Math.min(1, Math.max(0, (durationSec - t) / 1.8))

    const bell =
      (Math.sin(2 * Math.PI * freq * t) * 0.72 + Math.sin(2 * Math.PI * freq * 2 * t) * 0.14) *
      noteEnv
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * 0.28 * padEnv
    const sample = (bell + bass) * 0.045 * fadeIn * fadeOut
    const pcm = Math.max(-32767, Math.min(32767, Math.round(sample * 32767)))

    const offset = 44 + i * 4
    buf.writeInt16LE(pcm, offset)
    buf.writeInt16LE(pcm, offset + 2)
  }

  fs.writeFileSync(outPath, buf)
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function renderDialogueHtml(text, highlights = []) {
  let html = escapeHtml(text)
  for (const kw of highlights) {
    if (!kw) continue
    const safeKw = escapeHtml(kw)
    html = html.replace(safeKw, `<mark>${safeKw}</mark>`)
  }
  return html
}

function buildV4FrameHtml({
  episode,
  line,
  story,
  storyIndex,
  storyTotal,
}) {
  const v = VOICES[line.speaker]
  const isOpening = line.section === 'opening'
  const isClosing = line.section === 'closing'
  const avatarUrl = 'file://' + path.join(ART_DIR, v.avatar)
  const breakfastUrl = 'file://' + path.join(ART_DIR, 'scene-breakfast-table.jpg')
  const customPhoto = story?.photoPath ? 'file://' + path.resolve(ROOT, story.photoPath) : null
  const windowUrl = customPhoto || 'file://' + path.join(ART_DIR, 'scene-book-morning.jpg')

  const showMultiCity = isOpening && Array.isArray(episode.weatherCities) && episode.weatherCities.length > 1
  const singleCity =
    Array.isArray(episode.weatherCities) && episode.weatherCities.length === 1
      ? episode.weatherCities[0]
      : null
  const mastRight = singleCity
    ? `${episode.dateLabel.split(/\s+/)[0]} · ${singleCity.city} ${singleCity.temp}`
    : episode.dateLabel

  const titleHtml = isOpening
    ? escapeHtml(episode.openingTitle || '早安，小太阳！')
    : isClosing
      ? (episode.closingTitleLines || ['背好书包', '明天早安见']).map(escapeHtml).join('<br>')
      : (story?.titleLines || [story?.title || '今日早安新闻']).map(escapeHtml).join('<br>')

  const flatTitleLen = isOpening
    ? (episode.openingTitle || '早安，小太阳！').length
    : isClosing
      ? 10
      : (story?.titleLines?.join('') || story?.title || '').length
  const headFontSize = isOpening ? 34 : flatTitleLen > 24 ? 33 : flatTitleLen > 18 ? 36 : 40
  const wordsFontSize = line.text.length > 110 ? 18 : line.text.length > 95 ? 20 : 22

  const slugHtml =
    !isOpening && !isClosing && story
      ? `<div class="slug"><b>${String(storyIndex + 1).padStart(2, '0')}/${String(storyTotal).padStart(2, '0')}</b><i></i>${escapeHtml(story.category || '新闻')}</div>`
      : ''

  const topBodyHtml = showMultiCity
    ? `<div class="forecast">${episode.weatherCities
        .slice(0, 6)
        .map((c) => `<span>${escapeHtml(c.city)}<strong>${escapeHtml(c.temp)}</strong></span>`)
        .join('')}</div>`
    : `${slugHtml}<div class="headline" style="top:${isOpening ? 84 : 141}px;left:${isOpening ? 26 : 24}px;font-size:${headFontSize}px">${titleHtml}</div>`

  const stageBgStyle = isOpening
    ? 'background:linear-gradient(#112f41 0%,#254d58 23%,#efc584 56%,#ffe9be 68%,#edc28b 100%)'
    : `background:linear-gradient(180deg,#0b273af5,#0d293bd6 15%,#142f4090 30%,transparent 49%,#30231019 67%,#2519088c),url("${windowUrl}") 40% center/cover`

  const openingBandHtml = isOpening
    ? `<img class="open-art" src="${breakfastUrl}" alt="">`
    : ''

  return `<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<style>
*{box-sizing:border-box}
html,body{margin:0;padding:0;width:1080px;height:1920px;overflow:hidden;background:#0b273a}
.stage{
  position:relative;
  width:432px;height:768px;
  transform:scale(2.5);
  transform-origin:0 0;
  isolation:isolate;
  overflow:hidden;
  ${stageBgStyle};
  color:#fffefa;
  font:15px/1.5 "PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif;
}
.stage>*{position:absolute}
.open-art{
  left:0;top:148px;width:432px;height:244px;object-fit:cover;
  -webkit-mask-image:linear-gradient(transparent,#000 15%,#000 86%,transparent);
  mask-image:linear-gradient(transparent,#000 15%,#000 86%,transparent);
}
.mast{display:flex;align-items:center;justify-content:space-between;top:25px;left:23px;right:24px;font-weight:550;font-size:16px}
.brand{display:flex;align-items:center;font-size:20px;font-weight:900;letter-spacing:.035em;gap:9px}
.sun{display:inline-block;width:32px;height:32px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 36'%3E%3Cg fill='none' stroke='%23ffaf1c' stroke-width='3' stroke-linecap='round'%3E%3Cpath d='M18 2v4M7 6l3 3M29 6l-3 3M2 17h4m24 0h4M3 24h30M9 30h18'/%3E%3C/g%3E%3Cpath d='M8 21a10 10 0 0 1 20 0' fill='%23ffaf1c'/%3E%3C/svg%3E") center/contain no-repeat}
.forecast{display:grid;grid-template-columns:repeat(3,1fr);gap:4px 14px;left:26px;right:24px;top:76px;color:#fffdf3;font-weight:600;font-size:16px;line-height:26px}
.forecast strong{color:#ffdd95;margin-left:7px;font-weight:700}
.slug{top:104px;left:26px;display:flex;align-items:center;gap:12px;color:#ffdc8a;font-size:17px;letter-spacing:.05em;font-weight:700}
.slug b{font:700 17px ui-monospace,monospace;letter-spacing:0}
.slug i{display:block;width:24px;height:2px;background:#ffc750}
.headline{right:28px;font-weight:800;line-height:1.26;letter-spacing:.01em;text-shadow:0 2px 9px #0c2c3c85;text-wrap:balance}
.speech{
  left:20px;bottom:129px;width:346px;height:302px;
  display:flex;align-items:center;
  border-radius:18px;background:#0e2933f2;color:#fffdf3;
  box-shadow:0 3px 12px #1b1b1526;
  padding:67px 19px 16px;
}
.readout{
  position:absolute;top:16px;left:21px;
  display:flex;align-items:center;gap:12px;
  color:#ffdb86;font-size:18px;font-weight:750;
}
.face{
  width:38px;height:38px;border-radius:50%;object-fit:cover;
  box-shadow:0 0 0 2px ${v.ring};
}
.words{
  font-size:${wordsFontSize}px;line-height:1.4;font-weight:620;
  text-wrap:balance;overflow-wrap:anywhere;line-break:strict;width:100%;
}
mark{background:none;color:#ffda79;font-weight:800}
</style>
<body>
<div class="stage">
  ${openingBandHtml}
  <div class="mast"><div class="brand"><i class="sun"></i>${escapeHtml(episode.showTitle || '小太阳早安新闻')}</div><span>${escapeHtml(mastRight)}</span></div>
  ${topBodyHtml}
  <div class="speech">
    <div class="readout"><img class="face" src="${avatarUrl}" alt="">${escapeHtml(v.name)}</div>
    <div class="words">${renderDialogueHtml(line.text, line.highlights)}</div>
  </div>
</div>
</body>
</html>`
}

function buildPublishCopy(episode, totalDurationSec) {
  const mins = Math.floor(totalDurationSec / 60)
  const secs = Math.round(totalDurationSec % 60)
  const durStr = `${mins}分${String(secs).padStart(2, '0')}秒`
  const headlines = episode.stories.map((s, i) => `${i + 1}. ${s.titleLines.join('：')}`).join('\n')
  const sources = episode.stories
    .flatMap((s) => (s.sources || []).map((src) => `- ${s.titleLines.join('：')}（${src.name}，${s.publishedDate || episode.dateYmd}）${src.url ? ` ${src.url}` : ''}`))
    .join('\n')
  const tags = (episode.hashtags || ['#小太阳早安新闻', '#儿童早间新闻', '#亲子早教', '#涨知识', '#小学生必看']).join(' ')

  return `# ${episode.showTitle || '小太阳早安新闻'} · ${episode.dateLabel} 发布文案

## 推荐标题（抖音 / 视频号 / 小红书通用）
${episode.publishTitle || `${episode.dateLabel}儿童早安新闻｜${episode.stories[0]?.titleLines.join('，') || '今日新鲜事'}`}

## 简介正文
早上好呀！今天用 ${durStr} 带小朋友边吃早饭边听 ${episode.stories.length} 件新鲜事：
${headlines}

💬 今日餐桌互动：${episode.closingQuestion || '今天的新闻里，你最想进一步了解哪一件？'}

${tags}

## 新闻来源核对
${sources}
`
}

async function main() {
  const args = process.argv.slice(2)
  const noBgm = args.includes('--no-bgm')
  const inputArg = args.find((a) => !a.startsWith('--'))
  if (!inputArg) {
    console.error('Usage: node scripts/generate-episode.mjs <episode.json> [--no-bgm]')
    process.exit(1)
  }

  const inputPath = path.resolve(process.cwd(), inputArg)
  const episode = JSON.parse(fs.readFileSync(inputPath, 'utf8'))
  const apiKey = loadFishKey()

  // Anti-AI check
  const fullText = episode.lines.map((l) => l.text).join(' ')
  const aiHits = BANNED_AI_WORDS.filter((w) => fullText.includes(w))
  if (aiHits.length > 0) {
    console.warn('WARNING: Banned AI phrases detected:', aiHits.join(', '))
  }

  const outDir = path.join(ROOT, 'outputs', episode.dateYmd)
  const cacheDir = path.join(outDir, 'cache')
  const audioDir = path.join(outDir, 'audio')
  const framesDir = path.join(outDir, 'frames')
  fs.mkdirSync(cacheDir, { recursive: true })
  fs.mkdirSync(audioDir, { recursive: true })
  fs.mkdirSync(framesDir, { recursive: true })

  const storyMap = new Map(episode.stories.map((s, idx) => [s.id, { story: s, idx }]))
  const LEAD_IN = 0.35
  const TAIL_PAD = 0.55

  const makeSilence = (name, sec) => {
    const p = path.join(audioDir, name)
    execFileSync('ffmpeg', [
      '-y', '-v', 'error',
      '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo',
      '-t', sec.toFixed(3),
      p,
    ])
    return p
  }

  const segments = []
  for (let i = 0; i < episode.lines.length; i++) {
    const line = episode.lines[i]
    const v = VOICES[line.speaker]
    if (!v) throw new Error(`Unknown speaker "${line.speaker}" at line ${i + 1}`)

    const hash = crypto
      .createHash('sha1')
      .update(`${v.id}|${line.text}`)
      .digest('hex')
      .slice(0, 12)
    const cachedMp3 = path.join(cacheDir, `${hash}.mp3`)
    const normWav = path.join(audioDir, `line-${String(i + 1).padStart(2, '0')}-${line.speaker}.wav`)

    let sourceTag = 'cache'
    if (!fs.existsSync(cachedMp3) || fs.statSync(cachedMp3).size < 1000) {
      await synthesizeFishWithRetry(apiKey, line.text, v.id, cachedMp3)
      sourceTag = 'fish'
    }

    execFileSync('ffmpeg', [
      '-y', '-v', 'error',
      '-i', cachedMp3,
      '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11',
      '-ar', '48000', '-ac', '2',
      normWav,
    ])
    const dur = probeDuration(normWav)
    console.log(
      `[${String(i + 1).padStart(2, '0')}/${episode.lines.length}] ${v.name} (${v.label}, ${sourceTag}): ${dur.toFixed(2)}s | ${line.text.slice(0, 26)}...`,
    )

    const storyEntry = line.storyId ? storyMap.get(line.storyId) : null
    const htmlPath = path.join(framesDir, `frame-${String(i + 1).padStart(2, '0')}.html`)
    const pngPath = path.join(framesDir, `frame-${String(i + 1).padStart(2, '0')}.png`)
    fs.writeFileSync(
      htmlPath,
      buildV4FrameHtml({
        episode,
        line,
        story: storyEntry?.story || null,
        storyIndex: storyEntry?.idx ?? 0,
        storyTotal: episode.stories.length,
      }),
    )
    execFileSync(
      CHROME_BIN,
      [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        '--window-size=1080,1920',
        `--screenshot=${pngPath}`,
        `file://${htmlPath}`,
      ],
      { stdio: 'pipe' },
    )

    segments.push({
      index: i,
      section: line.section,
      speaker: line.speaker,
      speakerName: v.name,
      voiceLabel: v.label,
      voiceId: v.id,
      text: line.text,
      audioDur: dur,
      pauseSec: (line.pauseAfterMs ?? 240) / 1000,
      normWav,
      framePng: pngPath,
    })
  }

  // Assemble voice track + SRT + video concat timeline
  const audioParts = [makeSilence('lead.wav', LEAD_IN)]
  let cursor = LEAD_IN
  const srtLines = []
  const videoConcat = []

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]
    const startSec = cursor
    const endSec = cursor + seg.audioDur
    srtLines.push(
      `${i + 1}\n${formatSrtTime(startSec)} --> ${formatSrtTime(endSec)}\n${seg.speakerName}：${seg.text}\n`,
    )

    audioParts.push(seg.normWav)
    const isLast = i === segments.length - 1
    const afterPad = isLast ? TAIL_PAD : seg.pauseSec
    audioParts.push(makeSilence(`pause-${String(i + 1).padStart(2, '0')}.wav`, afterPad))

    const frameDur = (i === 0 ? LEAD_IN : 0) + seg.audioDur + afterPad
    videoConcat.push(`file '${seg.framePng}'`)
    videoConcat.push(`duration ${frameDur.toFixed(4)}`)
    seg.startSec = Number(startSec.toFixed(2))
    seg.endSec = Number(endSec.toFixed(2))
    cursor = endSec + afterPad
  }
  videoConcat.push(`file '${segments[segments.length - 1].framePng}'`)

  const audioConcatTxt = path.join(audioDir, 'concat.txt')
  fs.writeFileSync(audioConcatTxt, audioParts.map((p) => `file '${p}'`).join('\n') + '\n')
  const voiceOnlyWav = path.join(audioDir, 'voice-only.wav')
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', audioConcatTxt, '-c', 'copy', voiceOnlyWav])

  let masterAudioPath = voiceOnlyWav
  if (!noBgm) {
    const bgmWav = path.join(audioDir, 'bgm.wav')
    const mixedWav = path.join(audioDir, 'master.wav')
    createGentleMorningBgmWav(cursor + 0.2, bgmWav)
    execFileSync('ffmpeg', [
      '-y', '-v', 'error',
      '-i', voiceOnlyWav,
      '-i', bgmWav,
      '-filter_complex', '[0:a][1:a]amix=inputs=2:duration=first:dropout_transition=0:normalize=0',
      '-ar', '48000', '-ac', '2',
      mixedWav,
    ])
    masterAudioPath = mixedWav
  }

  const videoConcatTxt = path.join(framesDir, 'concat.txt')
  fs.writeFileSync(videoConcatTxt, videoConcat.join('\n') + '\n')

  const outMp4 = path.join(outDir, `episode-${episode.dateYmd}-v4-1080p.mp4`)
  const outSrt = path.join(outDir, `episode-${episode.dateYmd}.srt`)
  const outCopy = path.join(outDir, 'publish-copy.md')
  const outReport = path.join(outDir, 'report.json')

  execFileSync('ffmpeg', [
    '-y', '-v', 'error',
    '-f', 'concat', '-safe', '0', '-i', videoConcatTxt,
    '-i', masterAudioPath,
    '-c:v', 'libx264', '-r', '30', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-level', '4.1', '-crf', '21',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
    '-movflags', '+faststart',
    '-shortest',
    outMp4,
  ])

  const totalDur = probeDuration(outMp4)
  const mp4Bytes = fs.statSync(outMp4).size
  fs.writeFileSync(outSrt, srtLines.join('\n'), 'utf8')
  fs.writeFileSync(outCopy, buildPublishCopy(episode, totalDur), 'utf8')
  fs.writeFileSync(
    outReport,
    JSON.stringify(
      {
        dateYmd: episode.dateYmd,
        totalDurationSec: Number(totalDur.toFixed(2)),
        mp4SizeBytes: mp4Bytes,
        bgmEnabled: !noBgm,
        voices: Object.fromEntries(Object.entries(VOICES).map(([k, v]) => [k, { id: v.id, label: v.label, name: v.name }])),
        segments: segments.map(({ section, speaker, speakerName, audioDur, startSec, endSec }) => ({
          section,
          speaker,
          speakerName,
          audioDur: Number(audioDur.toFixed(2)),
          startSec,
          endSec,
        })),
      },
      null,
      2,
    ),
    'utf8',
  )

  console.log(`\n✅ EPISODE READY:`)
  console.log(`   MP4 : ${outMp4} (${totalDur.toFixed(2)}s, ${(mp4Bytes / 1024 / 1024).toFixed(2)} MB)`)
  console.log(`   SRT : ${outSrt}`)
  console.log(`   COPY: ${outCopy}`)
}

main().catch((err) => {
  console.error('❌ Episode generation failed:', err)
  process.exit(1)
})
