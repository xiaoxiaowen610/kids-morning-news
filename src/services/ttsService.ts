import { SPEAKER_PROFILES } from '../data/defaults'
import type { ScriptLine, SpeakerRole, StudioSettings } from '../types/news'
import { smartFetch } from './proxyFetch'

export interface TtsSynthesisResult {
  audioUrl: string
  durationSec: number
  providerUsed: string
  status: 'done' | 'fallback'
  log: string
}

async function measureAudioBlobDuration(blob: Blob, fallbackSec: number): Promise<number> {
  try {
    const arrayBuffer = await blob.arrayBuffer()
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()
    try {
      const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0))
      return Number(Math.max(0.8, decoded.duration).toFixed(2))
    } finally {
      await ctx.close().catch(() => {})
    }
  } catch {
    return fallbackSec
  }
}

/**
 * Generates a gentle, pleasant warm-morning storybook chime cue WAV blob so
 * zero-key demo mode produces real playable audio tracks with exact line duration
 * for browser Canvas + MediaRecorder video export.
 */
function createGentleDemoCueWav(speaker: SpeakerRole, durationSec: number): Blob {
  const sampleRate = 22050
  const totalSamples = Math.max(sampleRate, Math.floor(sampleRate * durationSec))
  const buffer = new ArrayBuffer(44 + totalSamples * 2)
  const view = new DataView(buffer)

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i))
    }
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + totalSamples * 2, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, totalSamples * 2, true)

  // Role-specific warm pentatonic bell triad (C major / warm morning feel)
  const roleNotes: Record<SpeakerRole, number[]> = {
    sister: [659.25, 783.99, 1046.5], // bright playful E5-G5-C6
    brother: [523.25, 659.25, 783.99], // warm clear C5-E5-G5
    parent: [392.0, 493.88, 587.33], // gentle comforting G4-B4-D5
  }
  const notes = roleNotes[speaker]

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate
    let sample = 0

    // Soft opening cue chimes over first 0.55s
    notes.forEach((freq, idx) => {
      const start = idx * 0.14
      if (t >= start) {
        const localT = t - start
        const env = Math.exp(-localT * 4.8) * Math.min(1, localT / 0.015)
        sample += Math.sin(2 * Math.PI * freq * localT) * env * 0.14
      }
    })

    // Very subtle warm syllable-cadence pad underneath during speech
    const speechEnv = Math.min(1, t / 0.15) * Math.min(1, Math.max(0, (durationSec - t) / 0.25))
    const pulse = 0.5 + 0.5 * Math.sin(2 * Math.PI * 3.1 * t)
    sample += Math.sin(2 * Math.PI * notes[0] * 0.5 * t) * speechEnv * pulse * 0.025

    const clamped = Math.max(-0.9, Math.min(0.9, sample))
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true)
  }

  return new Blob([buffer], { type: 'audio/wav' })
}

async function callFishAudioPrimary(
  line: ScriptLine,
  settings: StudioSettings,
): Promise<Blob> {
  const { primary } = settings.tts
  const voiceId = primary.voices[line.speaker]?.trim()

  const payload: Record<string, unknown> = {
    text: line.text,
    format: 'mp3',
    latency: 'normal',
  }
  if (voiceId) {
    payload.reference_id = voiceId
  }

  const res = await smartFetch(primary.baseUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${primary.apiKey.trim()}`,
      'Content-Type': 'application/json',
      model: primary.model || 's2-pro',
    },
    body: JSON.stringify(payload),
    useLocalProxy: settings.useLocalProxy,
  })

  if (!res.ok) {
    throw new Error(`Fish Audio HTTP ${res.status}`)
  }

  const blob = await res.blob()
  if (blob.size < 256) {
    throw new Error('Fish Audio 返回空音频流')
  }
  return blob
}

async function callBackupTts(
  line: ScriptLine,
  settings: StudioSettings,
): Promise<Blob> {
  const { backup } = settings.tts
  const voiceId = backup.voices[line.speaker]?.trim() || 'alloy'

  const isMinimax = backup.baseUrl.includes('minimax')
  let requestUrl = backup.baseUrl.trim()
  if (isMinimax && backup.groupId?.trim()) {
    const parsed = new URL(requestUrl)
    if (!parsed.searchParams.has('GroupId')) {
      parsed.searchParams.set('GroupId', backup.groupId.trim())
    }
    requestUrl = parsed.toString()
  }

  const body = isMinimax
    ? {
        model: backup.model || 'speech-02-hd',
        text: line.text,
        voice_setting: {
          voice_id: voiceId,
          speed: SPEAKER_PROFILES[line.speaker].rate,
          vol: 1,
          pitch: 0,
        },
        audio_setting: {
          sample_rate: 32000,
          format: 'mp3',
        },
      }
    : {
        model: backup.model || 'tts-1',
        input: line.text,
        voice: voiceId,
        response_format: 'mp3',
      }

  const res = await smartFetch(requestUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${backup.apiKey.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    useLocalProxy: settings.useLocalProxy,
  })

  if (!res.ok) {
    throw new Error(`备用 TTS HTTP ${res.status}`)
  }

  const contentType = res.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    const json = await res.json()
    const hexAudio = json?.data?.audio as string | undefined
    if (hexAudio) {
      const bytes = new Uint8Array(
        (hexAudio.match(/.{1,2}/g) || []).map((b) => parseInt(b, 16)),
      )
      return new Blob([bytes], { type: 'audio/mp3' })
    }
    throw new Error(json?.base_resp?.status_msg || '备用 TTS JSON 未包含音频数据')
  }

  const blob = await res.blob()
  if (blob.size < 256) {
    throw new Error('备用 TTS 返回空音频')
  }
  return blob
}

export async function testTtsEndpoint(
  kind: 'primary' | 'backup',
  settings: StudioSettings,
): Promise<{ ok: boolean; message: string }> {
  const cfg = kind === 'primary' ? settings.tts.primary : settings.tts.backup
  if (!cfg.baseUrl.trim()) return { ok: false, message: '请先填写接口地址' }
  if (!cfg.apiKey.trim()) return { ok: false, message: '请先填写 API Key' }

  const sampleLine: ScriptLine = {
    id: 'test-line',
    section: 'opening',
    sectionLabel: '连接测试',
    speaker: 'sister',
    text: '早安呀，小太阳！',
    emotion: '元气',
    pauseAfterMs: 180,
    estimatedSec: 2,
    ttsStatus: 'idle',
  }

  try {
    const blob =
      kind === 'primary'
        ? await callFishAudioPrimary(sampleLine, settings)
        : await callBackupTts(sampleLine, settings)
    const sec = await measureAudioBlobDuration(blob, 2)
    return { ok: true, message: `合成成功（${(blob.size / 1024).toFixed(1)} KB · ${sec.toFixed(1)}s）` }
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : '连接失败' }
  }
}

export async function synthesizeScriptLineWithFailover(
  line: ScriptLine,
  settings: StudioSettings,
): Promise<TtsSynthesisResult> {
  const { primary, backup } = settings.tts
  let primaryErrorReason = ''
  let backupErrorReason = ''

  // 1. Primary Fish Audio (Monthly)
  if (primary.enabled && primary.apiKey.trim()) {
    try {
      const blob = await callFishAudioPrimary(line, settings)
      const durationSec = await measureAudioBlobDuration(blob, line.estimatedSec)
      const audioUrl = URL.createObjectURL(blob)
      return {
        audioUrl,
        durationSec,
        providerUsed: primary.providerName,
        status: 'done',
        log: `「${SPEAKER_PROFILES[line.speaker].name}」主源 Fish Audio 合成成功（${durationSec.toFixed(1)}s）`,
      }
    } catch (err) {
      primaryErrorReason = err instanceof Error ? err.message : '网络异常'
    }
  }

  // 2. Backup TTS (either as failover after primary error, or directly when only backup is configured)
  if (backup.enabled && backup.apiKey.trim()) {
    try {
      const blob = await callBackupTts(line, settings)
      const durationSec = await measureAudioBlobDuration(blob, line.estimatedSec)
      const audioUrl = URL.createObjectURL(blob)
      if (primaryErrorReason) {
        return {
          audioUrl,
          durationSec,
          providerUsed: `${backup.providerName}（已自动兜底）`,
          status: 'fallback',
          log: `主源失败（${primaryErrorReason}）→ 备用按量 TTS 兜底成功（${durationSec.toFixed(1)}s）`,
        }
      }
      return {
        audioUrl,
        durationSec,
        providerUsed: backup.providerName,
        status: 'done',
        log: `「${SPEAKER_PROFILES[line.speaker].name}」备用按量 TTS 合成成功（${durationSec.toFixed(1)}s）`,
      }
    } catch (backupErr) {
      backupErrorReason = backupErr instanceof Error ? backupErr.message : '网络异常'
    }
  }

  // 3. Fallback / Zero-key Demo Mode with clear diagnostic log when an API call actually failed
  const demoBlob = createGentleDemoCueWav(line.speaker, line.estimatedSec)
  const audioUrl = URL.createObjectURL(demoBlob)
  if (primaryErrorReason || backupErrorReason) {
    const detail = [
      primaryErrorReason ? `主源：${primaryErrorReason}` : '',
      backupErrorReason ? `备源：${backupErrorReason}` : '',
    ]
      .filter(Boolean)
      .join(' / ')
    return {
      audioUrl,
      durationSec: line.estimatedSec,
      providerUsed: '本地暖音演播示范（接口失败兜底）',
      status: 'fallback',
      log: `「${SPEAKER_PROFILES[line.speaker].name}」语音合成失败（${detail}），已切换本地演播提示音轨`,
    }
  }

  return {
    audioUrl,
    durationSec: line.estimatedSec,
    providerUsed: '零 Key 示范音轨（预览配浏览器语音）',
    status: 'fallback',
    log: `零 Key 体验模式：已为「${SPEAKER_PROFILES[line.speaker].name}」生成精准时长对齐音轨（${line.estimatedSec.toFixed(1)}s）`,
  }
}

export function stopBrowserSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}

export function speakLineWithBrowserVoice(
  line: ScriptLine,
  onEnd?: () => void,
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false
  }
  try {
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(line.text)
    const profile = SPEAKER_PROFILES[line.speaker]
    utter.lang = 'zh-CN'
    utter.pitch = profile.pitch
    utter.rate = profile.rate
    const voices = window.speechSynthesis.getVoices()
    const zhVoice = voices.find((v) => v.lang.toLowerCase().includes('zh'))
    if (zhVoice) utter.voice = zhVoice
    if (onEnd) {
      utter.onend = onEnd
      utter.onerror = onEnd
    }
    window.speechSynthesis.speak(utter)
    return true
  } catch {
    return false
  }
}
