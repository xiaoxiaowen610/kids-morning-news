import { useState } from 'react'
import { ArrowDown, ArrowUp, CheckCircle2, Plus, Quote, Trash2, Volume2, Wand2, AlertTriangle } from 'lucide-react'
import { MORNING_QUOTES, SPEAKER_PROFILES } from '../data/defaults'
import { getSpeakerAvatar } from '../data/storybookAssets'
import { checkAntiAiQuality, estimateLineDurationSec, generateWarmKidsScript } from '../services/scriptService'
import { speakLineWithBrowserVoice } from '../services/ttsService'
import type { NewsItem, ScriptLine, SpeakerRole, StudioSettings } from '../types/news'

const EMOTIONS: ScriptLine['emotion'][] = ['元气', '好奇', '贴心', '温柔', '惊喜']

interface Props {
  settings: StudioSettings
  onSettingsChange: (s: StudioSettings) => void
  newsPool: NewsItem[]
  lines: ScriptLine[]
  onLinesChange: (lines: ScriptLine[]) => void
  onNext: () => void
}

export default function ScriptWorkshopStep({
  settings,
  onSettingsChange,
  newsPool,
  lines,
  onLinesChange,
  onNext,
}: Props) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const selected = newsPool.filter((n) => n.selected && n.safetyPassed)
  const quality = checkAntiAiQuality(lines)
  const totalSec = lines.reduce((s, l) => s + (l.audioDurationSec ?? l.estimatedSec) + l.pauseAfterMs / 1000, 0)

  const handleGenerate = async () => {
    setBusy(true)
    const res = await generateWarmKidsScript(selected, settings)
    onLinesChange(res.lines)
    setNote(res.note)
    setBusy(false)
  }

  const handleQuoteChange = (nextQuote: string) => {
    const prevQuote = settings.morningQuote
    onSettingsChange({ ...settings, morningQuote: nextQuote })
    if (lines.length > 0 && lines[0].section === 'opening' && prevQuote && lines[0].text.includes(prevQuote)) {
      const updatedText = lines[0].text.replace(prevQuote, nextQuote)
      if (lines[0].audioUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(lines[0].audioUrl)
      }
      onLinesChange(
        lines.map((l, idx) =>
          idx === 0
            ? {
                ...l,
                text: updatedText,
                estimatedSec: estimateLineDurationSec(updatedText),
                audioUrl: undefined,
                audioDurationSec: undefined,
                ttsStatus: 'idle',
              }
            : l,
        ),
      )
    }
  }

  const updateLine = (id: string, patch: Partial<ScriptLine>) => {
    onLinesChange(
      lines.map((l) => {
        if (l.id !== id) return l
        const next = { ...l, ...patch }
        if (patch.text !== undefined || patch.speaker !== undefined) {
          if (l.audioUrl?.startsWith('blob:')) {
            URL.revokeObjectURL(l.audioUrl)
          }
          next.audioUrl = undefined
          next.audioDurationSec = undefined
          next.ttsStatus = 'idle'
        }
        if (patch.text !== undefined) {
          next.estimatedSec = estimateLineDurationSec(patch.text)
        }
        return next
      }),
    )
  }

  const moveLine = (idx: number, dir: -1 | 1) => {
    const target = idx + dir
    if (target < 0 || target >= lines.length) return
    const copy = [...lines]
    ;[copy[idx], copy[target]] = [copy[target], copy[idx]]
    onLinesChange(copy)
  }

  const insertAfter = (idx: number) => {
    const base = lines[idx]
    const newLine: ScriptLine = {
      id: `line-custom-${Math.random().toString(36).slice(2, 8)}`,
      section: base?.section ?? 'opening',
      sectionLabel: base?.sectionLabel ?? '早安暖心开场',
      newsId: base?.newsId,
      speaker: 'brother',
      text: '这里写一句新的台词吧。',
      emotion: '贴心',
      pauseAfterMs: 220,
      estimatedSec: estimateLineDurationSec('这里写一句新的台词吧。'),
      ttsStatus: 'idle',
    }
    const copy = [...lines]
    copy.splice(idx + 1, 0, newLine)
    onLinesChange(copy)
  }

  return (
    <section className="space-y-5">
      <div className="paper-card rounded-3xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-[20px] font-extrabold text-[#2A221B]">像早饭桌边聊天一样的剧本</h2>
            <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-[#6B5E52]">
              朵朵妹妹负责好奇发问，乐乐哥哥贴心接话，温暖爸爸用生活里的比方慢慢讲。
              不说「大家好」「据悉」，不讲大道理。
            </p>
          </div>
          <button
            id="generate-script-btn"
            onClick={handleGenerate}
            disabled={busy || selected.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-[13px] font-bold text-white transition hover:bg-[#EA580C] disabled:opacity-50"
          >
            <Wand2 size={16} />
            {busy ? '正在写…' : lines.length ? '重新生成三角色剧本' : '一键生成温情三角色剧本'}
          </button>
        </div>

        <div className="mt-4">
          <p className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-[#6B5E52]">
            <Quote size={14} className="text-[#F59E0B]" /> 今日开场寄语
          </p>
          <div className="flex flex-wrap gap-2">
            {MORNING_QUOTES.map((q, i) => (
              <button
                key={q}
                id={`quote-option-${i}`}
                onClick={() => handleQuoteChange(q)}
                className={`max-w-full rounded-xl px-3 py-2 text-left text-[12px] leading-relaxed transition ${
                  settings.morningQuote === q
                    ? 'bg-[#FEF3C7] text-[#92400E] ring-1 ring-[#FCD34D]'
                    : 'bg-[#FAF3E6] text-[#6B5E52] hover:bg-[#F3E8D4]'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
          <input
            id="custom-quote-input"
            className="field-input mt-2"
            value={settings.morningQuote}
            onChange={(e) => handleQuoteChange(e.target.value)}
            placeholder="也可以自己写一句今天的寄语"
          />
        </div>

        {lines.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span
              id="anti-ai-badge"
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12px] font-bold ${
                quality.passed ? 'bg-[#DCFCE7] text-[#047857]' : 'bg-[#FFE4E6] text-[#BE123C]'
              }`}
            >
              {quality.passed ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
              {quality.passed ? '去 AI 味检测通过 · 0 条套话' : `发现套话：${quality.hits.join('、')}`}
            </span>
            <span className="text-[12px] text-[#6B5E52]">
              共 <span className="font-mono-num font-bold">{lines.length}</span> 句 · 预计{' '}
              <span className="font-mono-num font-bold">{Math.round(totalSec + (settings.showPeekingIntro ? settings.introDurationSec : 0))}</span> 秒
            </span>
            {note && <span className="text-[12px] text-[#9A8C7E]">{note}</span>}
          </div>
        )}
      </div>

      {lines.length === 0 ? (
        <div className="paper-soft rounded-3xl p-10 text-center text-[13px] text-[#9A8C7E]">
          已选 {selected.length} 条新闻，点上面的按钮生成剧本。
        </div>
      ) : (
        <ol className="space-y-3">
          {lines.map((line, idx) => {
            const p = SPEAKER_PROFILES[line.speaker]
            const showLabel = idx === 0 || lines[idx - 1].sectionLabel !== line.sectionLabel
            return (
              <li key={line.id}>
                {showLabel && (
                  <p className="mb-2 mt-4 text-[12px] font-bold tracking-wide text-[#B45309]">{line.sectionLabel}</p>
                )}
                <div id={`script-line-${idx}`} className="paper-card flex gap-3 rounded-2xl p-3">
                  <img src={getSpeakerAvatar(line.speaker, settings.customAvatars)} alt={p.name} className="h-11 w-11 shrink-0 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={line.speaker}
                        onChange={(e) => updateLine(line.id, { speaker: e.target.value as SpeakerRole })}
                        className={`rounded-lg px-2 py-1 text-[12px] font-bold outline-none ${p.accentBg} ${p.accentText}`}
                      >
                        {(Object.keys(SPEAKER_PROFILES) as SpeakerRole[]).map((r) => (
                          <option key={r} value={r}>
                            {SPEAKER_PROFILES[r].name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={line.emotion}
                        onChange={(e) => updateLine(line.id, { emotion: e.target.value as ScriptLine['emotion'] })}
                        className="rounded-lg bg-[#FAF3E6] px-2 py-1 text-[12px] text-[#6B5E52] outline-none"
                      >
                        {EMOTIONS.map((em) => (
                          <option key={em}>{em}</option>
                        ))}
                      </select>
                      <label className="flex items-center gap-1 text-[11.5px] text-[#9A8C7E]">
                        停顿
                        <input
                          type="number"
                          min={0}
                          max={1500}
                          step={20}
                          value={line.pauseAfterMs}
                          onChange={(e) => updateLine(line.id, { pauseAfterMs: Number(e.target.value) || 0 })}
                          className="font-mono-num w-16 rounded-md border border-[#EBE0CE] px-1.5 py-0.5 text-[12px]"
                        />
                        ms
                      </label>
                      <span className="font-mono-num text-[11.5px] text-[#9A8C7E]">
                        ≈{(line.audioDurationSec ?? line.estimatedSec).toFixed(1)}s
                      </span>
                    </div>
                    <textarea
                      value={line.text}
                      onChange={(e) => updateLine(line.id, { text: e.target.value })}
                      rows={2}
                      className="w-full resize-y rounded-xl border border-transparent bg-[#FFFDF9] px-2 py-1.5 text-[14px] leading-relaxed text-[#2A221B] outline-none focus:border-[#FCD34D]"
                    />
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    <button title="试听" onClick={() => speakLineWithBrowserVoice(line)} className="rounded-lg p-1.5 text-[#6B5E52] hover:bg-[#FAF3E6]">
                      <Volume2 size={15} />
                    </button>
                    <button title="上移" onClick={() => moveLine(idx, -1)} className="rounded-lg p-1.5 text-[#9A8C7E] hover:bg-[#FAF3E6]">
                      <ArrowUp size={15} />
                    </button>
                    <button title="下移" onClick={() => moveLine(idx, 1)} className="rounded-lg p-1.5 text-[#9A8C7E] hover:bg-[#FAF3E6]">
                      <ArrowDown size={15} />
                    </button>
                    <button title="在下方插入" onClick={() => insertAfter(idx)} className="rounded-lg p-1.5 text-[#9A8C7E] hover:bg-[#FAF3E6]">
                      <Plus size={15} />
                    </button>
                    <button
                      title="删除"
                      onClick={() => onLinesChange(lines.filter((l) => l.id !== line.id))}
                      className="rounded-lg p-1.5 text-[#9A8C7E] hover:bg-[#FFE4E6] hover:text-[#BE123C]"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      )}

      <div className="flex justify-end">
        <button
          id="step2-next"
          onClick={onNext}
          disabled={lines.length === 0}
          className="rounded-xl bg-[#2A221B] px-5 py-3 text-[14px] font-bold text-white transition hover:bg-[#3D3228] disabled:opacity-40"
        >
          去逐句配音 →
        </button>
      </div>
    </section>
  )
}
