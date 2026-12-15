import { useEffect, useState } from 'react'
import ApiConfigDrawer from './components/ApiConfigDrawer'
import BroadcastPreviewPanel from './components/BroadcastPreviewPanel'
import ExportStep from './components/ExportStep'
import NewsPoolStep from './components/NewsPoolStep'
import ScriptWorkshopStep from './components/ScriptWorkshopStep'
import TopHeader, { type StudioStep } from './components/TopHeader'
import VoiceTtsStep from './components/VoiceTtsStep'
import {
  loadExportHistory,
  loadNewsPool,
  loadScriptDraft,
  loadStudioSettings,
  saveExportHistory,
  saveNewsPool,
  saveScriptDraft,
  saveStudioSettings,
} from './services/storage'
import type { ExportedEpisodeRecord, NewsItem, ScriptLine, StudioSettings } from './types/news'

export default function App() {
  const [step, setStep] = useState<StudioStep>(1)
  const [settings, setSettings] = useState<StudioSettings>(() => loadStudioSettings())
  const [newsPool, setNewsPool] = useState<NewsItem[]>(() => loadNewsPool())
  const [lines, setLines] = useState<ScriptLine[]>(() => loadScriptDraft())
  const [history, setHistory] = useState<ExportedEpisodeRecord[]>(() => loadExportHistory())
  const [configOpen, setConfigOpen] = useState(false)

  useEffect(() => saveStudioSettings(settings), [settings])
  useEffect(() => saveNewsPool(newsPool), [newsPool])
  useEffect(() => saveScriptDraft(lines), [lines])
  useEffect(() => saveExportHistory(history), [history])

  const goTo = (s: StudioStep) => {
    setStep(s)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="min-h-screen">
      <TopHeader step={step} onStepChange={goTo} settings={settings} onOpenConfig={() => setConfigOpen(true)} />

      <main className="mx-auto grid max-w-[1440px] gap-6 px-5 py-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          {step === 1 && <NewsPoolStep settings={settings} newsPool={newsPool} onNewsPoolChange={setNewsPool} onNext={() => goTo(2)} />}
          {step === 2 && (
            <ScriptWorkshopStep
              settings={settings}
              onSettingsChange={setSettings}
              newsPool={newsPool}
              lines={lines}
              onLinesChange={setLines}
              onNext={() => goTo(3)}
            />
          )}
          {step === 3 && <VoiceTtsStep settings={settings} lines={lines} onLinesChange={setLines} onNext={() => goTo(4)} />}
          {step === 4 && (
            <ExportStep
              settings={settings}
              onSettingsChange={setSettings}
              lines={lines}
              newsPool={newsPool}
              history={history}
              onHistoryChange={setHistory}
            />
          )}
        </div>

        <aside className="lg:sticky lg:top-[92px] lg:self-start">
          <BroadcastPreviewPanel settings={settings} lines={lines} newsPool={newsPool} />
        </aside>
      </main>

      <ApiConfigDrawer open={configOpen} settings={settings} onClose={() => setConfigOpen(false)} onSave={setSettings} />
    </div>
  )
}
