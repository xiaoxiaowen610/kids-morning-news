import { CURATED_DAILY_NEWS } from '../data/defaults'
import type { NewsItem, NewsSlotType, StudioSettings } from '../types/news'
import { smartFetch } from './proxyFetch'

export const SCARY_KEYWORDS = [
  '车祸',
  '追尾',
  '凶杀',
  '暴力',
  '死亡',
  '自杀',
  '冲突',
  '血腥',
  '恶性',
  '爆炸',
  '坠楼',
  '拐卖',
  '虐待',
  '持刀',
  '身亡',
  '恐怖',
]

const EDUCATION_KEYWORDS = [
  '教育',
  '学校',
  '小学',
  '中学',
  '幼儿园',
  '课间',
  '作业',
  '亲子',
  '阅读',
  '育儿',
  '中考',
  '高考',
  '升学',
  '护眼',
  '书包',
  '学区',
  '老师',
  '双减',
]

const WARM_KEYWORDS = [
  '落叶',
  '公园',
  '小猫',
  '小狗',
  '绘本',
  '暖心',
  '植物',
  '春游',
  '图书馆',
  '自然',
  '银杏',
  '熊猫',
  '童声',
  '温暖',
  '校园',
]

export interface NewsFetchResult {
  items: NewsItem[]
  activeSource: 'primary' | 'backup' | 'curated-demo'
  activeSourceLabel: string
  failoverLogs: string[]
  blockedCount: number
}

export function evaluateNewsItem(
  title: string,
  summary: string,
  sourceName: string,
  preferredSlot?: NewsSlotType,
): NewsItem {
  const combined = `${title} ${summary}`
  const scaryHit = SCARY_KEYWORDS.find((kw) => combined.includes(kw))
  const safetyPassed = !scaryHit

  const isEdu = EDUCATION_KEYWORDS.some((kw) => combined.includes(kw))
  const isWarm = WARM_KEYWORDS.some((kw) => combined.includes(kw))

  let slotType: NewsSlotType = preferredSlot ?? 'hot-kids-angle'
  if (!preferredSlot) {
    if (isEdu) slotType = 'education'
    else if (isWarm) slotType = 'campus-warm'
    else slotType = 'hot-kids-angle'
  }

  let illustrationId = 'robot-planet'
  if (slotType === 'education') {
    illustrationId = combined.includes('阅读') || combined.includes('书') ? 'book-morning' : 'campus-sun'
  } else if (slotType === 'campus-warm') {
    illustrationId = 'warm-nature'
  } else if (combined.includes('书') || combined.includes('阅读')) {
    illustrationId = 'book-morning'
  }

  const baseScore = safetyPassed ? (isEdu ? 94 : isWarm ? 91 : 88) : 16
  const tags: string[] = []
  if (!safetyPassed) {
    tags.push('已自动拦截', `触发词:${scaryHit}`)
  } else {
    if (slotType === 'education') tags.push('教育/育儿刚需')
    if (slotType === 'hot-kids-angle') tags.push('热点转儿童视角')
    if (slotType === 'campus-warm') tags.push('校园/自然暖闻')
    if (combined.includes('科技') || combined.includes('AI') || combined.includes('机器') || combined.includes('航天')) {
      tags.push('科学探索')
    }
    if (combined.includes('护眼') || combined.includes('课间') || combined.includes('阅读')) {
      tags.push('家长必看')
    }
  }

  const kidsAngleHint = !safetyPassed
    ? `包含「${scaryHit}」等易引起恐慌或不适的字眼，防吓人安全过滤器已自动拦截。`
    : slotType === 'education'
      ? '从孩子的书包、课间或晚间作息切入，用“和你明天上学有关”的自然口吻聊透。'
      : slotType === 'campus-warm'
        ? '放大画面感与五感细节（声音、颜色、季节），给清晨留一份温柔治愈。'
        : '把大人热议的大新闻换算成孩子听得懂的生活类比，回答“这和我有什么关系”。'

  return {
    id: `news-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: title.trim(),
    summary: summary.trim() || title.trim(),
    sourceName,
    publishedAt: '刚刚抓取',
    slotType,
    kidsAngleHint,
    childImpactScore: baseScore,
    safetyPassed,
    safetyNote: safetyPassed
      ? '通过「防吓人安全过滤」，语气阳光积极，适合亲子早安共听'
      : `触发「防吓人安全过滤」：检测到「${scaryHit}」，已自动拦截`,
    illustrationId,
    tags,
    selected: false,
  }
}

export function selectGoldenThree(items: NewsItem[]): NewsItem[] {
  const safe = items.filter((item) => item.safetyPassed)
  const chosenIds = new Set<string>()

  const pickBySlot = (slot: NewsSlotType) => {
    const match = safe
      .filter((item) => item.slotType === slot && !chosenIds.has(item.id))
      .sort((a, b) => b.childImpactScore - a.childImpactScore)[0]
    if (match) chosenIds.add(match.id)
  }

  pickBySlot('education')
  pickBySlot('hot-kids-angle')
  pickBySlot('campus-warm')

  // Fill up to 3 if any slot is missing
  for (const item of safe.sort((a, b) => b.childImpactScore - a.childImpactScore)) {
    if (chosenIds.size >= 3) break
    chosenIds.add(item.id)
  }

  return items.map((item) => ({
    ...item,
    selected: chosenIds.has(item.id),
  }))
}

interface RawExternalArticle {
  title?: string
  description?: string
  digest?: string
  source?: string
  author_name?: string
}

function parseExternalNewsPayload(payload: unknown, fallbackSourceName: string): NewsItem[] {
  const data = payload as Record<string, unknown>
  let rawList: RawExternalArticle[] = []

  // TianAPI format: { code: 200, result: { newslist: [...] } }
  const resultObj = data?.result as Record<string, unknown> | undefined
  if (Array.isArray(resultObj?.newslist)) {
    rawList = resultObj.newslist as RawExternalArticle[]
  } else if (Array.isArray(resultObj?.data)) {
    // Juhe format: { error_code: 0, result: { data: [...] } }
    rawList = resultObj.data as RawExternalArticle[]
  } else if (Array.isArray(data?.articles)) {
    rawList = data.articles as RawExternalArticle[]
  } else if (Array.isArray(data?.data)) {
    rawList = data.data as RawExternalArticle[]
  }

  return rawList
    .filter((item) => typeof item?.title === 'string' && item.title.trim().length > 4)
    .slice(0, 12)
    .map((item) =>
      evaluateNewsItem(
        item.title!.trim(),
        (item.description || item.digest || item.title || '').trim(),
        item.source || item.author_name || fallbackSourceName,
      ),
    )
}

async function tryFetchEndpoint(
  endpointUrl: string,
  apiKey: string,
  providerName: string,
  useLocalProxy: boolean,
): Promise<NewsItem[]> {
  const url = new URL(endpointUrl)
  if (endpointUrl.includes('tianapi.com')) {
    url.searchParams.set('key', apiKey)
    url.searchParams.set('num', '12')
  } else if (endpointUrl.includes('juhe.cn')) {
    url.searchParams.set('key', apiKey)
    url.searchParams.set('type', 'top')
  } else if (apiKey) {
    url.searchParams.set('key', apiKey)
  }

  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 10000)

  try {
    const res = await smartFetch(url.toString(), {
      method: 'GET',
      signal: controller.signal,
      useLocalProxy,
    })
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`)
    }
    const json = await res.json()
    const items = parseExternalNewsPayload(json, providerName)
    if (items.length === 0) {
      throw new Error('接口返回为空或格式不匹配（可能为 Key 无效或额度用尽）')
    }
    return selectGoldenThree(items)
  } finally {
    window.clearTimeout(timer)
  }
}

export async function testNewsEndpoint(
  endpointUrl: string,
  apiKey: string,
  providerName: string,
  useLocalProxy: boolean,
): Promise<{ ok: boolean; message: string }> {
  if (!endpointUrl.trim()) return { ok: false, message: '请先填写接口地址' }
  if (!apiKey.trim()) return { ok: false, message: '请先填写 API Key' }
  try {
    const items = await tryFetchEndpoint(endpointUrl.trim(), apiKey.trim(), providerName, useLocalProxy)
    return { ok: true, message: `连接成功，拉取到 ${items.length} 条新闻` }
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : '连接失败' }
  }
}

export async function fetchDailyNewsWithFailover(
  settings: StudioSettings,
): Promise<NewsFetchResult> {
  const logs: string[] = []
  const { primary, backup } = settings.news

  // 1. Primary (Monthly)
  if (primary.enabled && primary.apiKey.trim()) {
    logs.push(`正在请求主源：${primary.providerName}${settings.useLocalProxy ? '（经本地代理）' : ''}...`)
    try {
      const items = await tryFetchEndpoint(
        primary.endpointUrl,
        primary.apiKey.trim(),
        primary.providerName,
        settings.useLocalProxy,
      )
      logs.push(`主源抓取成功，共解析 ${items.length} 条，已自动完成儿童安全过滤与黄金3条精选。`)
      return {
        items,
        activeSource: 'primary',
        activeSourceLabel: primary.providerName,
        failoverLogs: logs,
        blockedCount: items.filter((i) => !i.safetyPassed).length,
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : '网络或跨域异常'
      logs.push(`主源请求失败（${reason}），立即触发双源热备切换至按量兜底源...`)
    }
  } else {
    logs.push('主源尚未填入 API Key，跳过实时请求，检查备用按量兜底源...')
  }

  // 2. Backup (Pay-as-you-go)
  if (backup.enabled && backup.apiKey.trim()) {
    logs.push(`正在切换备用源：${backup.providerName}${settings.useLocalProxy ? '（经本地代理）' : ''}...`)
    try {
      const items = await tryFetchEndpoint(
        backup.endpointUrl,
        backup.apiKey.trim(),
        backup.providerName,
        settings.useLocalProxy,
      )
      logs.push(`备用源兜底成功！共解析 ${items.length} 条并完成安全过滤。`)
      return {
        items,
        activeSource: 'backup',
        activeSourceLabel: backup.providerName,
        failoverLogs: logs,
        blockedCount: items.filter((i) => !i.safetyPassed).length,
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : '网络或跨域异常'
      logs.push(`备用源请求失败（${reason}），降级加载本地精选早安选题池。`)
    }
  } else {
    logs.push('备用源暂未填入 API Key，已无缝启用「今日精选儿童早安示例池」（含防吓人拦截演示）。')
  }

  // 3. Curated zero-key demo pool
  const demoItems = selectGoldenThree(CURATED_DAILY_NEWS)
  return {
    items: demoItems,
    activeSource: 'curated-demo',
    activeSourceLabel: '今日精选演示池（零 Key 体验）',
    failoverLogs: logs,
    blockedCount: demoItems.filter((i) => !i.safetyPassed).length,
  }
}
