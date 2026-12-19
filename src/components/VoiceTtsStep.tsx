import { useEffect, useRef, useState } from 'react'
import { AudioLines, CheckCircle2, Loader2, Mic2, Play, RotateCw, ShieldCheck, Square } from 'lucide-react'
import { SPEAKER_PROFILES } from '../data/defaults'
import { getSpeakerAvatar } from '../data/storybookAssets'
import { speakLineWithBrowserVoice, stopBrowserSpeech, synthesizeScriptLineWithFailover } from '../services/ttsService'
import type { ScriptLine, SpeakerRole, StudioSettings } from '../types/news'

interface Props {
  settings: StudioSettings
  lines: ScriptLine[]
  onLinesChange: (lines: ScriptLine[]) => void
  onNext: () => void
}

export default function VoiceTtsStep({ settings, lines, onLinesChange, onNext }: Props) {
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState(0)
  const [logs, setLogs] = useState<string[]>([])
  const [playingId, setPlayingId] = useState<string | null>(null)
  const linesRef = useRef(lines)
  useEffect(() => {
    linesRef.current = lines
  }, [lines])
  const activeAudioRef = useRef<HTMLAudioElement | null>(null)

  const stopPreviewAudio = () => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause()
      activeAudioRef.current.onended = null
      activeAudioRef.current.onerror = null
      activeAudioRef.current = null
    }
    stopBrowserSpeech()
    setPlayingId(null)
  }

  useEffect(() => () => stopPreviewAudio(), [])

  const hasPrimary = settings.tts.primary.enabled && !!settings.tts.primary.apiKey
  const hasBackup = settings.tts.backup.enabled && !!settings.tts.backup.apiKey
  const doneCount = lines.filter((l) => l.ttsStatus === 'done' || l.ttsStatus === 'fallback').length
  const totalSec = lines.reduce((s, l) => s + (l.audioDurationSec ?? l.estimatedSec) + l.pauseAfterMs / 1000, 0)

  const patchLine = (id: string, patch: Partial<ScriptLine>) => {
    const next = linesRef.current.map((l) => {
      if (l.id !== id) return l
      if (patch.audioUrl && l.audioUrl && l.audioUrl !== patch.audioUrl && l.audioUrl.startsWith('blob:')) {
        URL.revokeObjectURL(l.audioUrl)
      }
      return { ...l, ...patch }
    })
    linesRef.current = next
    onLinesChange(next)
  }

  const synthOne = async (line: ScriptLine) => {
    patchLine(line.id, { ttsStatus: 'generating', ttsError: undefined })
    const res = await synthesizeScriptLineWithFailover(line, settings)
    patchLine(line.id, {
      ttsStatus: res.status,
      audioUrl: res.audioUrl,
      audioDurationSec: res.durationSec,
      ttsProviderUsed: res.providerUsed,
    })
    setLogs((prev) => [res.log, ...prev].slice(0, 30))
  }

  const synthAll = async () => {
    stopPreviewAudio()
    setRunning(true)
    setLogs([])
    setProgress(0)
    const snapshot = [...linesRef.current]
    for (let i = 0; i < snapshot.length; i++) {
      await synthOne(snapshot[i])
      setProgress(Math.round(((i + 1) / snapshot.length) * 100))
    }
    setRunning(false)
  }

  const playLine = (line: ScriptLine) => {
    if (playingId === line.id) {
      stopPreviewAudio()
      return
    }
    stopPreviewAudio()
    setPlayingId(line.id)

    const isRealVoice =
      line.ttsStatus === 'done' ||
      (line.ttsProviderUsed && !line.ttsProviderUsed.includes('零 Key') && !line.ttsProviderUsed.includes('本地'))

    if (line.audioUrl && isRealVoice) {
      const audio = new Audio(line.audioUrl)
      activeAudioRef.current = audio
      audio.onended = () => setPlayingId((cur) => (cur === line.id ? null : cur))
      audio.onerror = () => setPlayingId((cur) => (cur === line.id ? null : cur))
      audio.play().catch(() => setPlayingId((cur) => (cur === line.id ? null : cur)))
    } else {
      const started = speakLineWithBrowserVoice(line, () => {
        setPlayingId((cur) => (cur === line.id ? null : cur))
      })
      if (!started) setPlayingId(null)
    }
  }

  return (
    <section className="space-y-5">
      <div className="paper-card rounded-3xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-[20px] font-extrabold text-[#2A221B]">一句一句配音，字幕才能对得上</h2>
            <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-[#6B5E52]">
              每句台词按角色单独合成，再拼接成整期音轨。主源出错时这一句会自动切到备用源，不影响整期进度。
            </p>
          </div>
          <button
            id="synth-all-btn"
            onClick={synthAll}
            disabled={running || lines.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-[13px] font-bold text-white transition hover:bg-[#EA580C] disabled:opacity-50"
          >
            {running ? <Loader2 size={16} className="animate-spin" /> : <AudioLines size={16} />}
            {running ? `配音中 ${progress}%` : '一键逐句批量配音'}
          </button>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className={`rounded-2xl p-4 ring-1 ${hasPrimary ? 'bg-[#F0FDF4] ring-[#BBF7D0]' : 'bg-[#FAF3E6] ring-[#EBE0CE]'}`}>
            <p className="flex items-center gap-1.5 text-[12px] font-bold text-[#2A221B]">
              <Mic2 size={14} /> 主源 · {settings.tts.primary.providerName}
            </p>
            <p className="mt-1 text-[11.5px] text-[#6B5E52]">{hasPrimary ? `已接入 · 模型 ${settings.tts.primary.model}` : '未填 API Key'}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(Object.keys(SPEAKER_PROFILES) as SpeakerRole[]).map((r) => (
                <span key={r} className="rounded-md bg-white px-2 py-0.5 text-[11px] text-[#6B5E52] ring-1 ring-[#EBE0CE]">
                  {SPEAKER_PROFILES[r].name}：{settings.tts.primary.voices[r] ? `${settings.tts.primary.voices[r].slice(0, 8)}…` : '默认音色'}
                </span>
              ))}
            </div>
          </div>
          <div className={`rounded-2xl p-4 ring-1 ${hasBackup ? 'bg-[#F0F9FF] ring-[#BAE6FD]' : 'bg-[#FAF3E6] ring-[#EBE0CE]'}`}>
            <p className="flex items-center gap-1.5 text-[12px] font-bold text-[#2A221B]">
              <ShieldCheck size={14} /> 备用 · {settings.tts.backup.providerName}
            </p>
            <p className="mt-1 text-[11.5px] text-[#6B5E52]">{hasBackup ? '已接入 · 主源失败自动接管' : '未填 API Key'}</p>
            {!hasPrimary && !hasBackup && (
              <p className="mt-2 rounded-lg bg-[#FFFBEB] px-2.5 py-1.5 text-[11.5px] leading-relaxed text-[#92400E]">
                现在是零 Key 体验：会生成按句精准对齐时长的示范音轨，试听用浏览器语音。填入 Fish Audio Key 后就是真人级配音。
              </p>
            )}
          </div>
        </div>

        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-[#F3E8D4]">
            <div className="h-full rounded-full bg-[#F59E0B] transition-all" style={{ width: `${lines.length ? (doneCount / lines.length) * 100 : 0}%` }} />
          </div>
          <p className="mt-1.5 text-[12px] text-[#6B5E52]">
            已完成 <span className="font-mono-num font-bold">{doneCount}</span> / {lines.length} 句 · 整期音轨约{' '}
            <span className="font-mono-num font-bold">{totalSec.toFixed(1)}</span> 秒
          </p>
        </div>

        {logs.length > 0 && (
          <ul id="tts-log" className="mt-3 max-h-32 space-y-1 overflow-y-auto rounded-2xl bg-[#FFFDF8] p-3 text-[11.5px] text-[#6B5E52] ring-1 ring-[#F3E8D4]">
            {logs.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        )}
      </div>

      <ol className="space-y-2">
        {lines.map((line, idx) => {
          const p = SPEAKER_PROFILES[line.speaker]
          const isPlaying = playingId === line.id
          return (
            <li key={line.id} id={`tts-line-${idx}`} className="paper-card flex items-center gap-3 rounded-2xl px-3 py-2.5">
              <span className="font-mono-num w-6 text-[11px] text-[#D9C7AD]">{String(idx + 1).padStart(2, '0')}</span>
              <img src={getSpeakerAvatar(line.speaker, settings.customAvatars)} alt="" className="h-8 w-8 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] text-[#2A221B]">
                  <span className={`mr-1.5 font-bold ${p.accentText}`}>{p.name}</span>
                  {line.text}
                </p>
                <p className="text-[11px] text-[#9A8C7E]">
                  {line.ttsStatus === 'idle' && '待配音'}
                  {line.ttsStatus === 'generating' && '合成中…'}
                  {(line.ttsStatus === 'done' || line.ttsStatus === 'fallback') && `${line.ttsProviderUsed} · ${(line.audioDurationSec ?? 0).toFixed(1)}s`}
                  {line.ttsStatus === 'error' && (line.ttsError || '失败')}
                </p>
              </div>
              {line.ttsStatus === 'generating' ? (
                <Loader2 size={16} className="animate-spin text-[#F59E0B]" />
              ) : line.ttsStatus === 'done' || line.ttsStatus === 'fallback' ? (
                <CheckCircle2 size={16} className={line.ttsStatus === 'done' ? 'text-[#10B981]' : 'text-[#F59E0B]'} />
              ) : null}
              <button
                title={isPlaying ? '停止试听' : '试听'}
                onClick={() => playLine(line)}
                className={`rounded-lg p-1.5 transition ${isPlaying ? 'bg-[#FEF3C7] text-[#EA580C]' : 'text-[#6B5E52] hover:bg-[#FAF3E6]'}`}
              >
                {isPlaying ? <Square size={14} /> : <Play size={15} />}
              </button>
              <button title="重新合成" disabled={running} onClick={() => synthOne(line)} className="rounded-lg p-1.5 text-[#9A8C7E] hover:bg-[#FAF3E6]">
                <RotateCw size={15} />
              </button>
            </li>
          )
        })}
      </ol>

      <div className="flex justify-end">
        <button
          id="step3-next"
          onClick={onNext}
          disabled={lines.length === 0}
          className="rounded-xl bg-[#2A221B] px-5 py-3 text-[14px] font-bold text-white transition hover:bg-[#3D3228] disabled:opacity-40"
        >
          预览并导出成片 →
        </button>
      </div>
    </section>
  )
}
