import { useEffect, useState } from 'react'
import { CheckCircle2, KeyRound, Loader2, PlugZap, Server, X, XCircle } from 'lucide-react'
import { DEFAULT_STUDIO_SETTINGS, SPEAKER_PROFILES } from '../data/defaults'
import { testNewsEndpoint } from '../services/newsService'
import { checkLocalProxyHealth } from '../services/proxyFetch'
import { testLlmEndpoint } from '../services/scriptService'
import { testTtsEndpoint } from '../services/ttsService'
import type { SpeakerRole, StudioSettings } from '../types/news'

interface Props {
  open: boolean
  settings: StudioSettings
  onClose: () => void
  onSave: (s: StudioSettings) => void
}

type TestTarget = 'news-primary' | 'news-backup' | 'tts-primary' | 'tts-backup' | 'llm'

interface TestResultState {
  status: 'testing' | 'ok' | 'error'
  message: string
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  id,
}: {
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
      <input
        id={id}
        type={type}
        className="field-input"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
      />
    </label>
  )
}

function Block({
  title,
  tag,
  action,
  children,
}: {
  title: string
  tag: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="space-y-3 rounded-2xl bg-[#FFFDF8] p-4 ring-1 ring-[#F3E8D4]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <p className="text-[13px] font-bold text-[#2A221B]">{title}</p>
          <span className="rounded-md bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-semibold text-[#B45309]">{tag}</span>
        </div>
        {action}
      </div>
      {children}
    </div>
  )
}

function TestFeedback({ state }: { state?: TestResultState }) {
  if (!state) return null
  if (state.status === 'testing') {
    return (
      <p className="flex items-center gap-1.5 text-[11.5px] text-[#6B5E52]">
        <Loader2 size={13} className="animate-spin text-[#F59E0B]" /> 正在测试连通性…
      </p>
    )
  }
  return (
    <p
      className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] ${
        state.status === 'ok' ? 'bg-[#DCFCE7] text-[#047857]' : 'bg-[#FFE4E6] text-[#BE123C]'
      }`}
    >
      {state.status === 'ok' ? <CheckCircle2 size={13} className="shrink-0" /> : <XCircle size={13} className="shrink-0" />}
      <span className="break-all">{state.message}</span>
    </p>
  )
}

export default function ApiConfigDrawer({ open, settings, onClose, onSave }: Props) {
  const [draft, setDraft] = useState<StudioSettings>(settings)
  const [lastOpen, setLastOpen] = useState(open)
  const [proxyAlive, setProxyAlive] = useState<boolean | null>(null)
  const [testResults, setTestResults] = useState<Partial<Record<TestTarget, TestResultState>>>({})

  if (open !== lastOpen) {
    setLastOpen(open)
    if (open) {
      setDraft(settings)
      setTestResults({})
    }
  }

  useEffect(() => {
    if (!open) return
    let mounted = true
    void checkLocalProxyHealth().then((ok) => {
      if (mounted) setProxyAlive(ok)
    })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      mounted = false
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null

  const roles = Object.keys(SPEAKER_PROFILES) as SpeakerRole[]

  const runTest = async (target: TestTarget) => {
    setTestResults((prev) => ({ ...prev, [target]: { status: 'testing', message: '' } }))
    let res: { ok: boolean; message: string }
    if (target === 'news-primary') {
      res = await testNewsEndpoint(
        draft.news.primary.endpointUrl,
        draft.news.primary.apiKey,
        draft.news.primary.providerName,
        draft.useLocalProxy,
      )
    } else if (target === 'news-backup') {
      res = await testNewsEndpoint(
        draft.news.backup.endpointUrl,
        draft.news.backup.apiKey,
        draft.news.backup.providerName,
        draft.useLocalProxy,
      )
    } else if (target === 'tts-primary') {
      res = await testTtsEndpoint('primary', draft)
    } else if (target === 'tts-backup') {
      res = await testTtsEndpoint('backup', draft)
    } else {
      res = await testLlmEndpoint(draft.llm, draft.useLocalProxy)
    }
    setTestResults((prev) => ({
      ...prev,
      [target]: { status: res.ok ? 'ok' : 'error', message: res.message },
    }))
  }

  const testBtn = (target: TestTarget) => (
    <button
      type="button"
      onClick={() => void runTest(target)}
      disabled={testResults[target]?.status === 'testing'}
      className="inline-flex items-center gap-1 rounded-lg border border-[#EBE0CE] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#6B5E52] transition hover:border-[#F59E0B] hover:text-[#2A221B] disabled:opacity-50"
    >
      <PlugZap size={12} />
      测试连接
    </button>
  )

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-[#2A221B]/30" onClick={onClose} />
      <aside id="api-config-drawer" className="animate-drawer-in relative flex h-full w-full max-w-[540px] flex-col bg-[#FFFBF4] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#EBE0CE] px-5 py-4">
          <div className="flex items-center gap-2">
            <KeyRound size={18} className="shrink-0 text-[#F59E0B]" />
            <div>
              <p className="text-[15px] font-extrabold text-[#2A221B]">API 主备配置</p>
              <p className="text-[11.5px] text-[#9A8C7E]">只保存在当前浏览器本地，不会上传第三方</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-[#6B5E52] hover:bg-[#FAF3E6]">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <div className="rounded-2xl bg-[#FFFDF8] p-4 ring-1 ring-[#F3E8D4]">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Server size={15} className="text-[#F59E0B]" />
                <span className="text-[13px] font-bold text-[#2A221B]">本地防跨域代理（/api/proxy）</span>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  proxyAlive
                    ? 'bg-[#DCFCE7] text-[#047857]'
                    : proxyAlive === false
                      ? 'bg-[#FAF3E6] text-[#9A8C7E]'
                      : 'bg-[#FEF3C7] text-[#B45309]'
                }`}
              >
                {proxyAlive ? '代理已就绪' : proxyAlive === false ? '未检测到本地代理' : '检测中…'}
              </span>
            </div>
            <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-[12px] text-[#6B5E52]">
              <input
                type="checkbox"
                checked={draft.useLocalProxy}
                onChange={(e) => setDraft({ ...draft, useLocalProxy: e.target.checked })}
                className="h-4 w-4 accent-[#F59E0B]"
              />
              通过本地 Vite 服务转发天行 / 聚合 / Fish Audio / MiniMax / LLM 请求，直接绕过浏览器 CORS 跨域限制
            </label>
          </div>

          <section className="space-y-3">
            <p className="text-[12px] font-bold tracking-wide text-[#9A8C7E]">① 双新闻源</p>
            <Block title="主源" tag="包月" action={testBtn('news-primary')}>
              <Field
                label="名称"
                value={draft.news.primary.providerName}
                onChange={(v) => setDraft({ ...draft, news: { ...draft.news, primary: { ...draft.news.primary, providerName: v } } })}
              />
              <Field
                label="接口地址"
                value={draft.news.primary.endpointUrl}
                onChange={(v) => setDraft({ ...draft, news: { ...draft.news, primary: { ...draft.news.primary, endpointUrl: v } } })}
              />
              <Field
                id="news-primary-key"
                label="API Key"
                type="password"
                value={draft.news.primary.apiKey}
                onChange={(v) => setDraft({ ...draft, news: { ...draft.news, primary: { ...draft.news.primary, apiKey: v } } })}
              />
              <TestFeedback state={testResults['news-primary']} />
            </Block>
            <Block title="备用源" tag="按量" action={testBtn('news-backup')}>
              <Field
                label="名称"
                value={draft.news.backup.providerName}
                onChange={(v) => setDraft({ ...draft, news: { ...draft.news, backup: { ...draft.news.backup, providerName: v } } })}
              />
              <Field
                label="接口地址（也可填自建代理 / RSS 转 JSON）"
                value={draft.news.backup.endpointUrl}
                onChange={(v) => setDraft({ ...draft, news: { ...draft.news, backup: { ...draft.news.backup, endpointUrl: v } } })}
              />
              <Field
                label="API Key"
                type="password"
                value={draft.news.backup.apiKey}
                onChange={(v) => setDraft({ ...draft, news: { ...draft.news, backup: { ...draft.news.backup, apiKey: v } } })}
              />
              <TestFeedback state={testResults['news-backup']} />
            </Block>
          </section>

          <section className="space-y-3">
            <p className="text-[12px] font-bold tracking-wide text-[#9A8C7E]">② 双 TTS 配音</p>
            <Block title="主源 Fish Audio" tag="包月" action={testBtn('tts-primary')}>
              <Field
                label="接口地址"
                value={draft.tts.primary.baseUrl}
                onChange={(v) => setDraft({ ...draft, tts: { ...draft.tts, primary: { ...draft.tts.primary, baseUrl: v } } })}
              />
              <div className="grid grid-cols-2 gap-3">
                <Field
                  id="tts-primary-key"
                  label="API Key"
                  type="password"
                  value={draft.tts.primary.apiKey}
                  onChange={(v) => setDraft({ ...draft, tts: { ...draft.tts, primary: { ...draft.tts.primary, apiKey: v } } })}
                />
                <Field
                  label="模型"
                  value={draft.tts.primary.model}
                  placeholder="s2-pro"
                  onChange={(v) => setDraft({ ...draft, tts: { ...draft.tts, primary: { ...draft.tts.primary, model: v } } })}
                />
              </div>
              {roles.map((r) => (
                <Field
                  key={r}
                  label={`${SPEAKER_PROFILES[r].name}（${SPEAKER_PROFILES[r].badge}）Reference ID`}
                  value={draft.tts.primary.voices[r]}
                  placeholder="在 Fish Audio 音色库复制模型 ID"
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      tts: {
                        ...draft.tts,
                        primary: { ...draft.tts.primary, voices: { ...draft.tts.primary.voices, [r]: v } },
                      },
                    })
                  }
                />
              ))}
              <TestFeedback state={testResults['tts-primary']} />
            </Block>
            <Block title="备用 MiniMax / OpenAI 兼容" tag="按量" action={testBtn('tts-backup')}>
              <Field
                label="接口地址"
                value={draft.tts.backup.baseUrl}
                onChange={(v) => setDraft({ ...draft, tts: { ...draft.tts, backup: { ...draft.tts.backup, baseUrl: v } } })}
              />
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="API Key"
                  type="password"
                  value={draft.tts.backup.apiKey}
                  onChange={(v) => setDraft({ ...draft, tts: { ...draft.tts, backup: { ...draft.tts.backup, apiKey: v } } })}
                />
                <Field
                  label="模型"
                  value={draft.tts.backup.model}
                  onChange={(v) => setDraft({ ...draft, tts: { ...draft.tts, backup: { ...draft.tts.backup, model: v } } })}
                />
              </div>
              {draft.tts.backup.baseUrl.includes('minimax') && (
                <Field
                  label="MiniMax GroupId（如接口需要）"
                  value={draft.tts.backup.groupId || ''}
                  placeholder="在 MiniMax 控制台查看 GroupId"
                  onChange={(v) => setDraft({ ...draft, tts: { ...draft.tts, backup: { ...draft.tts.backup, groupId: v } } })}
                />
              )}
              <div className="grid grid-cols-3 gap-2">
                {roles.map((r) => (
                  <Field
                    key={r}
                    label={SPEAKER_PROFILES[r].name}
                    value={draft.tts.backup.voices[r]}
                    onChange={(v) =>
                      setDraft({
                        ...draft,
                        tts: {
                          ...draft.tts,
                          backup: { ...draft.tts.backup, voices: { ...draft.tts.backup.voices, [r]: v } },
                        },
                      })
                    }
                  />
                ))}
              </div>
              <TestFeedback state={testResults['tts-backup']} />
            </Block>
          </section>

          <section className="space-y-3">
            <p className="text-[12px] font-bold tracking-wide text-[#9A8C7E]">③ 剧本大模型（可选）</p>
            <Block title="OpenAI 兼容接口" tag="可选" action={testBtn('llm')}>
              <label className="flex items-center gap-2 text-[12.5px] text-[#2A221B]">
                <input
                  type="checkbox"
                  checked={draft.llm.enabled}
                  onChange={(e) => setDraft({ ...draft, llm: { ...draft.llm, enabled: e.target.checked } })}
                  className="h-4 w-4 accent-[#F59E0B]"
                />
                启用大模型写剧本（关闭时使用内置温情编剧引擎）
              </label>
              <Field
                label="Chat Completions 地址"
                value={draft.llm.baseUrl}
                onChange={(v) => setDraft({ ...draft, llm: { ...draft.llm, baseUrl: v } })}
              />
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="API Key"
                  type="password"
                  value={draft.llm.apiKey}
                  onChange={(v) => setDraft({ ...draft, llm: { ...draft.llm, apiKey: v } })}
                />
                <Field
                  label="模型"
                  value={draft.llm.model}
                  onChange={(v) => setDraft({ ...draft, llm: { ...draft.llm, model: v } })}
                />
              </div>
              <TestFeedback state={testResults.llm} />
            </Block>
          </section>
        </div>

        <div className="flex gap-2 border-t border-[#EBE0CE] px-5 py-4">
          <button
            onClick={() =>
              setDraft({
                ...DEFAULT_STUDIO_SETTINGS,
                weatherCities: settings.weatherCities,
                morningQuote: settings.morningQuote,
              })
            }
            className="rounded-xl px-4 py-2.5 text-[13px] font-semibold text-[#6B5E52] hover:bg-[#FAF3E6]"
          >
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
