import { useEffect, useState } from 'react'
import { KeyRound, X } from 'lucide-react'
import { DEFAULT_STUDIO_SETTINGS, SPEAKER_PROFILES } from '../data/defaults'
import type { SpeakerRole, StudioSettings } from '../types/news'

interface Props {
  open: boolean
  settings: StudioSettings
  onClose: () => void
  onSave: (s: StudioSettings) => void
}

function Field({ label, value, onChange, type = 'text', placeholder, id }: {
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
  placeholder?: string
  id?: string
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] text-[#6B5E52]">{label}</span>
      <input id={id} type={type} className="field-input" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} autoComplete="off" />
    </label>
  )
}

function Block({ title, tag, children }: { title: string; tag: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3 rounded-2xl bg-[#FFFDF8] p-4 ring-1 ring-[#F3E8D4]">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-bold text-[#2A221B]">{title}</p>
        <span className="rounded-md bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-semibold text-[#B45309]">{tag}</span>
      </div>
      {children}
    </div>
  )
}

export default function ApiConfigDrawer({ open, settings, onClose, onSave }: Props) {
  const [draft, setDraft] = useState<StudioSettings>(settings)
  const [lastOpen, setLastOpen] = useState(open)
  if (open !== lastOpen) {
    setLastOpen(open)
    if (open) setDraft(settings)
  }
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null

  const roles = Object.keys(SPEAKER_PROFILES) as SpeakerRole[]

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-[#2A221B]/30" onClick={onClose} />
      <aside id="api-config-drawer" className="animate-drawer-in relative flex h-full w-full max-w-[520px] flex-col bg-[#FFFBF4] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#EBE0CE] px-5 py-4">
          <div className="flex items-center gap-2">
            <KeyRound size={18} className="shrink-0 text-[#F59E0B]" />
            <div>
              <p className="text-[15px] font-extrabold text-[#2A221B]">API 主备配置</p>
              <p className="text-[11.5px] text-[#9A8C7E]">只保存在当前浏览器本地，不会上传</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-[#6B5E52] hover:bg-[#FAF3E6]">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <section className="space-y-3">
            <p className="text-[12px] font-bold tracking-wide text-[#9A8C7E]">① 双新闻源</p>
            <Block title="主源" tag="包月">
              <Field label="名称" value={draft.news.primary.providerName} onChange={(v) => setDraft({ ...draft, news: { ...draft.news, primary: { ...draft.news.primary, providerName: v } } })} />
              <Field label="接口地址" value={draft.news.primary.endpointUrl} onChange={(v) => setDraft({ ...draft, news: { ...draft.news, primary: { ...draft.news.primary, endpointUrl: v } } })} />
              <Field id="news-primary-key" label="API Key" type="password" value={draft.news.primary.apiKey} onChange={(v) => setDraft({ ...draft, news: { ...draft.news, primary: { ...draft.news.primary, apiKey: v } } })} />
            </Block>
            <Block title="备用源" tag="按量">
              <Field label="名称" value={draft.news.backup.providerName} onChange={(v) => setDraft({ ...draft, news: { ...draft.news, backup: { ...draft.news.backup, providerName: v } } })} />
              <Field label="接口地址（也可填自建代理 / RSS 转 JSON）" value={draft.news.backup.endpointUrl} onChange={(v) => setDraft({ ...draft, news: { ...draft.news, backup: { ...draft.news.backup, endpointUrl: v } } })} />
              <Field label="API Key" type="password" value={draft.news.backup.apiKey} onChange={(v) => setDraft({ ...draft, news: { ...draft.news, backup: { ...draft.news.backup, apiKey: v } } })} />
            </Block>
          </section>

          <section className="space-y-3">
            <p className="text-[12px] font-bold tracking-wide text-[#9A8C7E]">② 双 TTS 配音</p>
            <Block title="主源 Fish Audio" tag="包月">
              <Field label="接口地址" value={draft.tts.primary.baseUrl} onChange={(v) => setDraft({ ...draft, tts: { ...draft.tts, primary: { ...draft.tts.primary, baseUrl: v } } })} />
              <div className="grid grid-cols-2 gap-3">
                <Field id="tts-primary-key" label="API Key" type="password" value={draft.tts.primary.apiKey} onChange={(v) => setDraft({ ...draft, tts: { ...draft.tts, primary: { ...draft.tts.primary, apiKey: v } } })} />
                <Field label="模型" value={draft.tts.primary.model} placeholder="s2-pro" onChange={(v) => setDraft({ ...draft, tts: { ...draft.tts, primary: { ...draft.tts.primary, model: v } } })} />
              </div>
              {roles.map((r) => (
                <Field
                  key={r}
                  label={`${SPEAKER_PROFILES[r].name}（${SPEAKER_PROFILES[r].badge}）Reference ID`}
                  value={draft.tts.primary.voices[r]}
                  placeholder="在 Fish Audio 音色库复制模型 ID"
                  onChange={(v) => setDraft({ ...draft, tts: { ...draft.tts, primary: { ...draft.tts.primary, voices: { ...draft.tts.primary.voices, [r]: v } } } })}
                />
              ))}
            </Block>
            <Block title="备用 MiniMax / 豆包 / OpenAI 兼容" tag="按量">
              <Field label="接口地址" value={draft.tts.backup.baseUrl} onChange={(v) => setDraft({ ...draft, tts: { ...draft.tts, backup: { ...draft.tts.backup, baseUrl: v } } })} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="API Key" type="password" value={draft.tts.backup.apiKey} onChange={(v) => setDraft({ ...draft, tts: { ...draft.tts, backup: { ...draft.tts.backup, apiKey: v } } })} />
                <Field label="模型" value={draft.tts.backup.model} onChange={(v) => setDraft({ ...draft, tts: { ...draft.tts, backup: { ...draft.tts.backup, model: v } } })} />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {roles.map((r) => (
                  <Field
                    key={r}
                    label={SPEAKER_PROFILES[r].name}
                    value={draft.tts.backup.voices[r]}
                    onChange={(v) => setDraft({ ...draft, tts: { ...draft.tts, backup: { ...draft.tts.backup, voices: { ...draft.tts.backup.voices, [r]: v } } } })}
                  />
                ))}
              </div>
            </Block>
          </section>

          <section className="space-y-3">
            <p className="text-[12px] font-bold tracking-wide text-[#9A8C7E]">③ 剧本大模型（可选）</p>
            <Block title="OpenAI 兼容接口" tag="可选">
              <label className="flex items-center gap-2 text-[12.5px] text-[#2A221B]">
                <input type="checkbox" checked={draft.llm.enabled} onChange={(e) => setDraft({ ...draft, llm: { ...draft.llm, enabled: e.target.checked } })} className="h-4 w-4 accent-[#F59E0B]" />
                启用大模型写剧本（关闭时使用内置温情编剧引擎）
              </label>
              <Field label="Chat Completions 地址" value={draft.llm.baseUrl} onChange={(v) => setDraft({ ...draft, llm: { ...draft.llm, baseUrl: v } })} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="API Key" type="password" value={draft.llm.apiKey} onChange={(v) => setDraft({ ...draft, llm: { ...draft.llm, apiKey: v } })} />
                <Field label="模型" value={draft.llm.model} onChange={(v) => setDraft({ ...draft, llm: { ...draft.llm, model: v } })} />
              </div>
            </Block>
          </section>

          <p className="rounded-xl bg-[#FFFBEB] px-3 py-2 text-[11.5px] leading-relaxed text-[#92400E]">
            提示：纯前端直连部分接口可能遇到跨域限制，届时会自动切换到备用源或演示数据；正式上线建议加一层轻量代理。
          </p>
        </div>

        <div className="flex gap-2 border-t border-[#EBE0CE] px-5 py-4">
          <button onClick={() => setDraft({ ...DEFAULT_STUDIO_SETTINGS, weatherCities: settings.weatherCities, morningQuote: settings.morningQuote })} className="rounded-xl px-4 py-2.5 text-[13px] font-semibold text-[#6B5E52] hover:bg-[#FAF3E6]">
            恢复默认
          </button>
          <button
            id="save-api-config"
            onClick={() => {
              onSave(draft)
              onClose()
            }}
            className="ml-auto rounded-xl bg-[#2A221B] px-5 py-2.5 text-[13px] font-bold text-white"
          >
            保存配置
          </button>
        </div>
      </aside>
    </div>
  )
}
