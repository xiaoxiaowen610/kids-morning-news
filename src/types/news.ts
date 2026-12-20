export type NewsSlotType = 'education' | 'hot-kids-angle' | 'campus-warm'

export type SpeakerRole = 'sister' | 'brother' | 'parent'

export interface SpeakerProfile {
  id: SpeakerRole
  name: string
  badge: string
  persona: string
  accentBg: string
  accentText: string
  accentRing: string
  hex: string
  lightHex: string
  pitch: number
  rate: number
}

export interface NewsItem {
  id: string
  title: string
  summary: string
  sourceName: string
  publishedAt: string
  slotType: NewsSlotType
  kidsAngleHint: string
  childImpactScore: number
  safetyPassed: boolean
  safetyNote: string
  illustrationId: string
  customImageUrl?: string
  tags: string[]
  selected: boolean
}

export interface ScriptLine {
  id: string
  section: 'opening' | 'news-1' | 'news-2' | 'news-3' | 'closing'
  sectionLabel: string
  newsId?: string
  speaker: SpeakerRole
  text: string
  emotion: '元气' | '好奇' | '贴心' | '温柔' | '惊喜'
  pauseAfterMs: number
  estimatedSec: number
  audioUrl?: string
  audioDurationSec?: number
  ttsStatus: 'idle' | 'generating' | 'done' | 'fallback' | 'error'
  ttsProviderUsed?: string
  ttsError?: string
}

export interface WeatherCityItem {
  id: string
  city: string
  temp: string
  condition: 'sunny' | 'cloudy' | 'rain' | 'snow' | 'wind'
  kidTip: string
}

export interface DualNewsConfig {
  primary: {
    enabled: boolean
    providerName: string
    endpointUrl: string
    apiKey: string
    billingNote: string
  }
  backup: {
    enabled: boolean
    providerName: string
    endpointUrl: string
    apiKey: string
    billingNote: string
  }
}

export interface DualTtsConfig {
  primary: {
    enabled: boolean
    providerName: string
    baseUrl: string
    apiKey: string
    model: string
    voices: Record<SpeakerRole, string>
    billingNote: string
  }
  backup: {
    enabled: boolean
    providerName: string
    baseUrl: string
    apiKey: string
    groupId?: string
    model: string
    voices: Record<SpeakerRole, string>
    billingNote: string
  }
}

export type ExportResolution = '432x768' | '720x1280' | '1080x1920'
export type ExportFormatPreference = 'auto' | 'mp4' | 'webm'

export interface ScriptLlmConfig {
  enabled: boolean
  baseUrl: string
  apiKey: string
  model: string
}

export interface StudioSettings {
  news: DualNewsConfig
  tts: DualTtsConfig
  llm: ScriptLlmConfig
  useLocalProxy: boolean
  showWeatherBar: boolean
  showPeekingIntro: boolean
  introDurationSec: number
  morningQuote: string
  showTitle: string
  episodeDateLabel: string
  episodeDateYmd: string
  customIntroVideoUrl?: string
  customIntroVideoName?: string
  customAvatars?: Partial<Record<SpeakerRole, string>>
  weatherCities: WeatherCityItem[]
  weatherUpdatedAt?: string
  exportResolution: ExportResolution
  exportFormat: ExportFormatPreference
  bgmEnabled: boolean
  bgmVolume: number
  customBgmUrl?: string
  customBgmName?: string
}

export interface ExportedEpisodeRecord {
  id: string
  dateLabel: string
  title: string
  newsCount: number
  durationSec: number
  createdAt: string
  resolution?: ExportResolution
  formatExt?: 'mp4' | 'webm'
  videoUrl?: string
  srtContent: string
}
