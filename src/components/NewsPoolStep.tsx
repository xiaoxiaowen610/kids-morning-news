import { useState } from 'react'
import { CheckCircle2, ImagePlus, Plus, RefreshCw, ShieldAlert, ShieldCheck, Sparkles, X } from 'lucide-react'
import { SLOT_STUDIO_THEMES, STORYBOOK_SCENES } from '../data/storybookAssets'
import { evaluateNewsItem, fetchDailyNewsWithFailover, selectGoldenThree } from '../services/newsService'
import type { NewsItem, NewsSlotType, StudioSettings } from '../types/news'

const SLOT_META: Record<NewsSlotType, { label: string; cls: string }> = {
  education: { label: '教育刚需', cls: 'bg-[#FEF3C7] text-[#B45309]' },
  'hot-kids-angle': { label: '热点转童趣', cls: 'bg-[#E0F2FE] text-[#0369A1]' },
  'campus-warm': { label: '校园暖闻', cls: 'bg-[#DCFCE7] text-[#047857]' },
}

interface Props {
  settings: StudioSettings
  newsPool: NewsItem[]
  onNewsPoolChange: (items: NewsItem[]) => void
  onNext: () => void
}

export default function NewsPoolStep({ settings, newsPool, onNewsPoolChange, onNext }: Props) {
  const [loading, setLoading] = useState(false)
  const [logs, setLogs] = useState<string[]>([])
  const [sourceLabel, setSourceLabel] = useState('今日精选演示池（零 Key 体验）')
  const [showBlocked, setShowBlocked] = useState(true)
  const [manualOpen, setManualOpen] = useState(false)
  const [manualTitle, setManualTitle] = useState('')
  const [manualSummary, setManualSummary] = useState('')
  const [manualSlot, setManualSlot] = useState<NewsSlotType | 'auto'>('auto')
  const [notice, setNotice] = useState('')

  const selectedCount = newsPool.filter((n) => n.selected && n.safetyPassed).length
  const blockedCount = newsPool.filter((n) => !n.safetyPassed).length
  const visible = showBlocked ? newsPool : newsPool.filter((n) => n.safetyPassed)

  const handleFetch = async () => {
    setLoading(true)
    setLogs([])
    setNotice('')
    const res = await fetchDailyNewsWithFailover(settings)
    setLogs(res.failoverLogs)
    setSourceLabel(res.activeSourceLabel)
    onNewsPoolChange(res.items)
    setLoading(false)
  }

  const toggleSelect = (id: string) => {
    const target = newsPool.find((n) => n.id === id)
    if (!target || !target.safetyPassed) return
    if (!target.selected && selectedCount >= 3) {
      setNotice('每期固定「黄金 3 条」，请先取消一条已选新闻再更换。')
      return
    }
    setNotice('')
    onNewsPoolChange(
      newsPool.map((n) => (n.id === id ? { ...n, selected: !n.selected } : n)),
    )
  }

  const compressImageToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file)
      const img = new Image()
      img.onload = () => {
        try {
          const maxEdge = 1080
          const scale = Math.min(1, maxEdge / Math.max(img.width, img.height))
          const canvas = document.createElement('canvas')
          canvas.width = Math.max(1, Math.round(img.width * scale))
          canvas.height = Math.max(1, Math.round(img.height * scale))
          const ctx = canvas.getContext('2d')
          if (!ctx) throw new Error('no-ctx')
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          resolve(canvas.toDataURL('image/jpeg', 0.82))
        } catch (err) {
          reject(err)
        } finally {
          URL.revokeObjectURL(objectUrl)
        }
      }
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl)
        reject(new Error('图片读取失败'))
      }
      img.src = objectUrl
    })

  const handleImage = async (id: string, file: File | undefined) => {
    if (!file) return
    try {
      const compressed = await compressImageToDataUrl(file)
      onNewsPoolChange(newsPool.map((n) => (n.id === id ? { ...n, customImageUrl: compressed } : n)))
      setNotice('')
    } catch {
      setNotice('图片压缩或读取失败，请换一张 JPG/PNG 图片试试。')
    }
  }

  const addManual = () => {
    if (!manualTitle.trim()) return
    const item = evaluateNewsItem(
      manualTitle,
      manualSummary,
      '手动添加',
      manualSlot === 'auto' ? undefined : manualSlot,
    )
    onNewsPoolChange([{ ...item, selected: item.safetyPassed && selectedCount < 3 }, ...newsPool])
    setManualTitle('')
    setManualSummary('')
    setManualOpen(false)
  }

  return (
    <section className="space-y-5">
      <div className="paper-card rounded-3xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-[20px] font-extrabold text-[#2A221B]">今天聊哪三件事？</h2>
            <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-[#6B5E52]">
              每期固定「黄金 3 条」：1 条教育/育儿刚需 + 1 条大热点换成孩子视角 + 1 条校园/自然暖闻。
              车祸、冲突这类会吓到孩子的新闻会被自动拦下。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              id="fetch-news-btn"
              onClick={handleFetch}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-[13px] font-bold text-white transition hover:bg-[#EA580C] disabled:opacity-60"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              {loading ? '抓取中…' : '双源抓取今日新闻'}
            </button>
            <button
              id="golden-three-btn"
              onClick={() => onNewsPoolChange(selectGoldenThree(newsPool))}
              className="inline-flex items-center gap-2 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-4 py-2.5 text-[13px] font-bold text-[#B45309] transition hover:bg-[#FEF3C7]"
            >
              <Sparkles size={16} />
              一键选黄金3条
            </button>
            <button
              id="manual-news-btn"
              onClick={() => setManualOpen((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#EBE0CE] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#2A221B] transition hover:border-[#F59E0B]"
            >
              <Plus size={16} />
              手动加一条
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="paper-soft rounded-2xl px-4 py-3">
            <p className="text-[11px] text-[#9A8C7E]">当前生效来源</p>
            <p id="active-news-source" className="mt-0.5 text-[13px] font-bold text-[#2A221B]">{sourceLabel}</p>
          </div>
          <div className="paper-soft rounded-2xl px-4 py-3">
            <p className="text-[11px] text-[#9A8C7E]">已选入本期</p>
            <p className="mt-0.5 text-[13px] font-bold text-[#2A221B]">
              <span className="font-mono-num text-[#EA580C]">{selectedCount}</span> / 3 条
            </p>
          </div>
          <label className="paper-soft flex cursor-pointer items-center justify-between rounded-2xl px-4 py-3">
            <span>
              <span className="block text-[11px] text-[#9A8C7E]">防吓人安全过滤</span>
              <span className="mt-0.5 block text-[13px] font-bold text-[#BE123C]">
                已拦截 <span className="font-mono-num">{blockedCount}</span> 条
              </span>
            </span>
            <span className="flex items-center gap-1.5 text-[12px] text-[#6B5E52]">
              显示拦截项
              <input
                id="toggle-show-blocked"
                type="checkbox"
                checked={showBlocked}
                onChange={(e) => setShowBlocked(e.target.checked)}
                className="h-4 w-4 accent-[#F59E0B]"
              />
            </span>
          </label>
        </div>

        {notice && (
          <p className="mt-3 rounded-xl bg-[#FEF3C7] px-3 py-2 text-[12px] font-semibold text-[#92400E]">
            {notice}
          </p>
        )}

        {logs.length > 0 && (
          <ol id="news-failover-log" className="mt-4 space-y-1 rounded-2xl bg-[#FFFDF8] p-3 text-[12px] text-[#6B5E52] ring-1 ring-[#F3E8D4]">
            {logs.map((l, i) => (
              <li key={i} className="flex gap-2">
                <span className="font-mono-num text-[#D9C7AD]">{String(i + 1).padStart(2, '0')}</span>
                {l}
              </li>
            ))}
          </ol>
        )}

        {manualOpen && (
          <div className="mt-4 space-y-3 rounded-2xl bg-[#FFFDF8] p-4 ring-1 ring-[#FDE68A]">
            <input
              id="manual-news-title"
              className="field-input"
              placeholder="新闻标题，例如：多地小学开设校园种植角"
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
            />
            <textarea
              id="manual-news-summary"
              className="field-input min-h-[72px]"
              placeholder="一两句摘要（可选）"
              value={manualSummary}
              onChange={(e) => setManualSummary(e.target.value)}
            />
            <div className="flex flex-wrap items-center gap-2">
              <select
                id="manual-news-slot"
                className="field-input w-auto"
                value={manualSlot}
                onChange={(e) => setManualSlot(e.target.value as NewsSlotType | 'auto')}
              >
                <option value="auto">自动判断栏目</option>
                <option value="education">教育刚需</option>
                <option value="hot-kids-angle">热点转童趣</option>
                <option value="campus-warm">校园暖闻</option>
              </select>
              <button
                id="manual-news-submit"
                onClick={addManual}
                className="rounded-xl bg-[#2A221B] px-4 py-2 text-[13px] font-bold text-white"
              >
                加入选题池（自动安全检测）
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {visible.map((item) => {
          const slot = SLOT_META[item.slotType]
          const studioTheme = SLOT_STUDIO_THEMES[item.slotType]
          const studioBackdrop = STORYBOOK_SCENES['book-morning'].url
          return (
            <article
              key={item.id}
              id={`news-card-${item.id}`}
              className={`paper-card relative overflow-hidden rounded-3xl transition ${
                !item.safetyPassed
                  ? 'opacity-70 grayscale-[0.4]'
                  : item.selected
                    ? 'ring-2 ring-[#2176AE]'
                    : ''
              }`}
            >
              <div className="relative h-36 overflow-hidden bg-[#1F1814]">
                {item.customImageUrl ? (
                  <img src={item.customImageUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <>
                    <img
                      src={studioBackdrop}
                      alt=""
                      className="h-full w-full scale-105 object-cover opacity-80 blur-[1.5px]"
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        background: `linear-gradient(155deg, ${studioTheme.glazeTop} 0%, ${studioTheme.glazeBottom} 100%)`,
                      }}
                    />
                    <div className="absolute inset-x-3.5 bottom-3 top-10 flex flex-col justify-end">
                      <p className="font-editorial line-clamp-2 text-[14px] font-bold leading-snug text-[#FFFDF7] drop-shadow-xs">
                        {item.title}
                      </p>
                      <p className="mt-1 text-[10.5px] font-medium text-[#FFE8A3]/90">
                        旁白驱动 · 演播室大字卡（可按需上传实图）
                      </p>
                    </div>
                  </>
                )}
                <span
                  className="absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs"
                  style={{
                    background: `linear-gradient(135deg, ${studioTheme.badgeFrom}, ${studioTheme.badgeTo})`,
                  }}
                >
                  {slot.label}
                </span>
                {item.safetyPassed && (
                  <label className="absolute right-3 top-3 inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/92 px-2.5 py-1 text-[11px] font-semibold text-[#2A221B] shadow-xs hover:bg-white">
                    <ImagePlus size={12} />
                    {item.customImageUrl ? '换实图' : '传实图'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleImage(item.id, e.target.files?.[0])}
                    />
                  </label>
                )}
              </div>
              <div className="space-y-2 p-4">
                <h3 className="text-[14.5px] font-bold leading-snug text-[#2A221B]">{item.title}</h3>
                <p className="line-clamp-2 text-[12.5px] leading-relaxed text-[#6B5E52]">{item.summary}</p>
                <p className="rounded-xl bg-[#FFFBEB] px-3 py-2 text-[12px] leading-relaxed text-[#92400E]">
                  孩子视角：{item.kidsAngleHint}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span
                    className={`inline-flex items-center gap-1 text-[11.5px] font-semibold ${
                      item.safetyPassed ? 'text-[#047857]' : 'text-[#BE123C]'
                    }`}
                  >
                    {item.safetyPassed ? <ShieldCheck size={14} /> : <ShieldAlert size={14} />}
                    {item.safetyPassed ? `儿童相关度 ${item.childImpactScore}` : '已自动拦截'}
                  </span>
                  {item.safetyPassed ? (
                    <button
                      id={`select-news-${item.id}`}
                      onClick={() => toggleSelect(item.id)}
                      className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[12px] font-bold transition ${
                        item.selected
                          ? 'bg-[#F59E0B] text-white'
                          : 'border border-[#EBE0CE] bg-white text-[#6B5E52] hover:border-[#F59E0B]'
                      }`}
                    >
                      {item.selected ? <CheckCircle2 size={14} /> : <Plus size={14} />}
                      {item.selected ? '已选入' : '选入本期'}
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#9A8C7E]">{item.sourceName}</span>
                  )}
                </div>
                {item.customImageUrl && (
                  <button
                    onClick={() =>
                      onNewsPoolChange(newsPool.map((n) => (n.id === item.id ? { ...n, customImageUrl: undefined } : n)))
                    }
                    className="inline-flex items-center gap-1 text-[11px] text-[#9A8C7E] hover:text-[#BE123C]"
                  >
                    <X size={12} /> 恢复演播室大字卡
                  </button>
                )}
              </div>
            </article>
          )
        })}
      </div>

      <div className="flex justify-end">
        <button
          id="step1-next"
          onClick={onNext}
          disabled={selectedCount === 0}
          className="rounded-xl bg-[#2A221B] px-5 py-3 text-[14px] font-bold text-white transition hover:bg-[#3D3228] disabled:opacity-40"
        >
          用这 {selectedCount} 条写剧本 →
        </button>
      </div>
    </section>
  )
}
