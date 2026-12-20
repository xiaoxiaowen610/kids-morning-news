import { CURATED_DAILY_NEWS, DEFAULT_STUDIO_SETTINGS, formatTodayLabel, formatTodayYmd } from '../data/defaults'
import type { ExportedEpisodeRecord, NewsItem, ScriptLine, StudioSettings } from '../types/news'

const SETTINGS_KEY = 'kids_morning_news_settings_v1'
const NEWS_KEY = 'kids_morning_news_pool_v1'
const SCRIPT_KEY = 'kids_morning_news_script_v1'
const HISTORY_KEY = 'kids_morning_news_history_v1'

export function loadStudioSettings(): StudioSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return DEFAULT_STUDIO_SETTINGS
    const parsed = JSON.parse(raw) as Partial<StudioSettings>
    const todayYmd = formatTodayYmd()
    const isNewDay = parsed.episodeDateYmd !== todayYmd
    return {
      ...DEFAULT_STUDIO_SETTINGS,
      ...parsed,
      episodeDateYmd: todayYmd,
      episodeDateLabel: isNewDay
        ? formatTodayLabel()
        : parsed.episodeDateLabel || formatTodayLabel(),
      news: {
        primary: { ...DEFAULT_STUDIO_SETTINGS.news.primary, ...parsed.news?.primary },
        backup: { ...DEFAULT_STUDIO_SETTINGS.news.backup, ...parsed.news?.backup },
      },
      tts: {
        primary: {
          ...DEFAULT_STUDIO_SETTINGS.tts.primary,
          ...parsed.tts?.primary,
          voices: {
            ...DEFAULT_STUDIO_SETTINGS.tts.primary.voices,
            ...parsed.tts?.primary?.voices,
          },
        },
        backup: {
          ...DEFAULT_STUDIO_SETTINGS.tts.backup,
          ...parsed.tts?.backup,
          voices: {
            ...DEFAULT_STUDIO_SETTINGS.tts.backup.voices,
            ...parsed.tts?.backup?.voices,
          },
        },
      },
      llm: { ...DEFAULT_STUDIO_SETTINGS.llm, ...parsed.llm },
      weatherCities:
        Array.isArray(parsed.weatherCities) && parsed.weatherCities.length > 0
          ? parsed.weatherCities
          : DEFAULT_STUDIO_SETTINGS.weatherCities,
      // Blob URLs expire across reloads; drop stale blob links cleanly
      customIntroVideoUrl:
        parsed.customIntroVideoUrl && !parsed.customIntroVideoUrl.startsWith('blob:')
          ? parsed.customIntroVideoUrl
          : undefined,
      customIntroVideoName:
        parsed.customIntroVideoUrl && !parsed.customIntroVideoUrl.startsWith('blob:')
          ? parsed.customIntroVideoName
          : undefined,
      customBgmUrl:
        parsed.customBgmUrl && !parsed.customBgmUrl.startsWith('blob:')
          ? parsed.customBgmUrl
          : undefined,
      customBgmName:
        parsed.customBgmUrl && !parsed.customBgmUrl.startsWith('blob:')
          ? parsed.customBgmName
          : undefined,
      customAvatars: parsed.customAvatars
        ? Object.fromEntries(
            Object.entries(parsed.customAvatars).filter(
              ([, url]) => typeof url === 'string' && !url.startsWith('blob:'),
            ),
          )
        : undefined,
    }
  } catch {
    return DEFAULT_STUDIO_SETTINGS
  }
}

export function saveStudioSettings(settings: StudioSettings): void {
  try {
    const serializable: StudioSettings = {
      ...settings,
      customIntroVideoUrl:
        settings.customIntroVideoUrl && !settings.customIntroVideoUrl.startsWith('blob:')
          ? settings.customIntroVideoUrl
          : undefined,
      customBgmUrl:
        settings.customBgmUrl && !settings.customBgmUrl.startsWith('blob:')
          ? settings.customBgmUrl
          : undefined,
    }
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(serializable))
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadNewsPool(): NewsItem[] {
  try {
    const raw = localStorage.getItem(NEWS_KEY)
    if (!raw) return CURATED_DAILY_NEWS
    const parsed = JSON.parse(raw) as NewsItem[]
    if (!Array.isArray(parsed) || parsed.length === 0) return CURATED_DAILY_NEWS
    return parsed.map((item) => ({
      ...item,
      customImageUrl:
        item.customImageUrl && !item.customImageUrl.startsWith('blob:')
          ? item.customImageUrl
          : undefined,
    }))
  } catch {
    return CURATED_DAILY_NEWS
  }
}

export function saveNewsPool(items: NewsItem[]): void {
  try {
    const cleaned = items.map((item) => ({
      ...item,
      customImageUrl:
        item.customImageUrl && !item.customImageUrl.startsWith('blob:')
          ? item.customImageUrl
          : undefined,
    }))
    localStorage.setItem(NEWS_KEY, JSON.stringify(cleaned))
  } catch {
    // Ignore quota errors
  }
}

export function loadScriptDraft(): ScriptLine[] {
  try {
    const raw = localStorage.getItem(SCRIPT_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as ScriptLine[]
    if (!Array.isArray(parsed)) return []
    return parsed.map((line) => ({
      ...line,
      audioUrl: undefined,
      ttsStatus: line.ttsStatus === 'done' || line.ttsStatus === 'fallback' ? 'idle' : line.ttsStatus,
    }))
  } catch {
    return []
  }
}

export function saveScriptDraft(lines: ScriptLine[]): void {
  try {
    const stripped = lines.map((line) => ({
      ...line,
      audioUrl: undefined,
    }))
    localStorage.setItem(SCRIPT_KEY, JSON.stringify(stripped))
  } catch {
    // Ignore quota errors
  }
}

export function loadExportHistory(): ExportedEpisodeRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as ExportedEpisodeRecord[]
    if (!Array.isArray(parsed)) return []
    return parsed.map((rec) => ({ ...rec, videoUrl: undefined }))
  } catch {
    return []
  }
}

export function saveExportHistory(records: ExportedEpisodeRecord[]): void {
  try {
    const stripped = records.slice(0, 12).map((rec) => ({ ...rec, videoUrl: undefined }))
    localStorage.setItem(HISTORY_KEY, JSON.stringify(stripped))
  } catch {
    // Ignore quota errors
  }
}
