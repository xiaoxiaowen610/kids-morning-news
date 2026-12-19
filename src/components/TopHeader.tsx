import { RotateCcw, Settings2, Sun } from 'lucide-react'
import type { StudioSettings } from '../types/news'

export type StudioStep = 1 | 2 | 3 | 4

const STEPS: { id: StudioStep; label: string; hint: string }[] = [
  { id: 1, label: '双源选题池', hint: '黄金3条 + 防吓人过滤' },
  { id: 2, label: '去AI味剧本', hint: '三角色温情对话' },
  { id: 3, label: '双TTS配音', hint: '逐句合成 · 主备切换' },
  { id: 4, label: '预览与导出', hint: '1080P 成片 + 字幕' },
]

interface Props {
  step: StudioStep
  onStepChange: (s: StudioStep) => void
  settings: StudioSettings
  onOpenConfig: () => void
  onStartNewEpisode: () => void
}

function StatusDot({ on, label }: { on: boolean; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-[#6B5E52]">
      <span className={`h-2 w-2 rounded-full ${on ? 'bg-[#10B981]' : 'bg-[#D9C7AD]'}`} />
      {label}
    </span>
  )
}

export default function TopHeader({ step, onStepChange, settings, onOpenConfig, onStartNewEpisode }: Props) {
  const newsLive = !!(settings.news.primary.apiKey || settings.news.backup.apiKey)
  const ttsLive = !!(settings.tts.primary.apiKey || settings.tts.backup.apiKey)

  return (
    <header className="header-cream sticky top-0 z-30">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-4 px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#EA580C]">
            <Sun size={22} strokeWidth={2.4} />
          </div>
          <div>
            <h1 className="text-[17px] font-extrabold leading-tight text-[#2A221B]">小太阳早安新闻</h1>
            <p className="text-[12px] text-[#9A8C7E]">儿童晨间新闻播报工作台 · 家长必刷，亲子同听</p>
          </div>
        </div>

        <nav className="order-3 flex w-full gap-2 overflow-x-auto lg:order-none lg:ml-6 lg:w-auto" aria-label="制作步骤">
          {STEPS.map((s) => {
            const active = s.id === step
            const passed = s.id < step
            return (
              <button
                key={s.id}
                id={`step-tab-${s.id}`}
                onClick={() => onStepChange(s.id)}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-left transition ${
                  active
                    ? 'bg-[#FFFFFF] shadow-[0_6px_18px_-10px_rgba(180,105,54,0.5)] ring-1 ring-[#FCD34D]'
                    : 'hover:bg-[#FAF3E6]'
                }`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold ${
                    active
                      ? 'bg-[#F59E0B] text-white'
                      : passed
                        ? 'bg-[#DCFCE7] text-[#047857]'
                        : 'bg-[#F3E8D4] text-[#9A8C7E]'
                  }`}
                >
                  {s.id}
                </span>
                <span>
                  <span className={`block text-[13px] font-bold ${active ? 'text-[#2A221B]' : 'text-[#6B5E52]'}`}>
                    {s.label}
                  </span>
                  <span className="block text-[11px] text-[#9A8C7E]">{s.hint}</span>
                </span>
              </button>
            )
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2.5">
          <div className="hidden flex-col gap-0.5 2xl:flex">
            <StatusDot on={newsLive} label={newsLive ? '新闻源已接入' : '新闻源 · 演示池'} />
            <StatusDot on={ttsLive} label={ttsLive ? 'TTS 已接入' : 'TTS · 零 Key 示范'} />
          </div>
          <button
            id="new-episode-btn"
            onClick={onStartNewEpisode}
            title="重置草稿并刷新为今日日期"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EBE0CE] bg-[#FFFDF8] px-3 py-2 text-[12.5px] font-semibold text-[#6B5E52] transition hover:border-[#F59E0B] hover:text-[#2A221B]"
          >
            <RotateCcw size={14} />
            开启新一期
          </button>
          <button
            id="open-api-config"
            onClick={onOpenConfig}
            className="inline-flex items-center gap-2 rounded-xl border border-[#EBE0CE] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#2A221B] transition hover:border-[#F59E0B]"
          >
            <Settings2 size={16} />
            API 主备配置
          </button>
        </div>
      </div>
    </header>
  )
}
