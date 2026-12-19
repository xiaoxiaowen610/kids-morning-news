import type { NewsItem, ScriptLine, ScriptLlmConfig, SpeakerRole, StudioSettings } from '../types/news'
import { smartFetch } from './proxyFetch'

export const BANNED_AI_WORDS = [
  '大家好',
  '据悉',
  '综上所述',
  '值得注意的是',
  '让我们一起来',
  '总而言之',
  '由此可见',
  '不可否认',
  '本期新闻就到这里',
]

export interface AntiAiCheckResult {
  passed: boolean
  hits: string[]
  score: number
}

export function checkAntiAiQuality(lines: ScriptLine[]): AntiAiCheckResult {
  const fullText = lines.map((l) => l.text).join(' ')
  const hits = BANNED_AI_WORDS.filter((word) => fullText.includes(word))
  const score = Math.max(60, 100 - hits.length * 14)
  return {
    passed: hits.length === 0,
    hits,
    score,
  }
}

export function estimateLineDurationSec(text: string): number {
  const clean = text.replace(/\s+/g, '')
  const punctuationCount = (clean.match(/[，。！？、；：…]/g) || []).length
  const charCount = Math.max(4, clean.length - punctuationCount)
  // Warm gentle kids-morning speech pace: ~4.0 Chinese chars/sec + soft punctuation breath
  const sec = charCount / 4.0 + punctuationCount * 0.14 + 0.35
  return Number(Math.max(1.8, Math.min(12, sec)).toFixed(2))
}

function makeLine(
  section: ScriptLine['section'],
  sectionLabel: string,
  speaker: SpeakerRole,
  text: string,
  emotion: ScriptLine['emotion'],
  pauseAfterMs: number,
  newsId?: string,
): ScriptLine {
  return {
    id: `line-${section}-${Math.random().toString(36).slice(2, 8)}`,
    section,
    sectionLabel,
    newsId,
    speaker,
    text: text.trim(),
    emotion,
    pauseAfterMs,
    estimatedSec: estimateLineDurationSec(text),
    ttsStatus: 'idle',
  }
}

function buildCuratedNewsDialogue(
  item: NewsItem,
  index: number,
): ScriptLine[] {
  const section = (`news-${index + 1}`) as 'news-1' | 'news-2' | 'news-3'
  const labelMap = {
    education: `第${index + 1}条 · 教育与成长`,
    'hot-kids-angle': `第${index + 1}条 · 大世界童趣看`,
    'campus-warm': `第${index + 1}条 · 暖心小日常`,
  } as const
  const sectionLabel = labelMap[item.slotType]

  // Handcrafted ultra-warm, zero-AI-flavor dialogues for default curated stories
  if (item.id === 'news-edu-recess') {
    return [
      makeLine(
        section,
        sectionLabel,
        'sister',
        '爸爸爸爸，我们班下周起课间变成十五分钟啦！多出来这五分钟，够不够下楼踢一次毽子呀？',
        '惊喜',
        180,
        item.id,
      ),
      makeLine(
        section,
        sectionLabel,
        'brother',
        '肯定够！而且老师说不能拖堂，操场边还画了新的跳房子格子呢。',
        '元气',
        200,
        item.id,
      ),
      makeLine(
        section,
        sectionLabel,
        'parent',
        '这可太棒了。现在好多城市的小学都在推广课间十五分钟，就是希望小眼睛离开黑板看看远处的绿树，晒晒太阳跑一跑，下一节课脑袋反而更亮堂。',
        '温柔',
        280,
        item.id,
      ),
    ]
  }

  if (item.id === 'news-hot-ai-dog') {
    return [
      makeLine(
        section,
        sectionLabel,
        'sister',
        '哥哥你看！图书馆里来了一只会爬楼梯的机器小狗，它还能帮小朋友背沉沉的绘本箱呢！',
        '好奇',
        180,
        item.id,
      ),
      makeLine(
        section,
        sectionLabel,
        'parent',
        '它呀，是国产新一代仿生机器狗，现在不光能帮忙搬重书，还会用甜甜的声音给小朋友指路、讲科普。',
        '温柔',
        200,
        item.id,
      ),
      makeLine(
        section,
        sectionLabel,
        'brother',
        '那它以后会不会代替我们写作文呀？',
        '好奇',
        160,
        item.id,
      ),
      makeLine(
        section,
        sectionLabel,
        'parent',
        '搬东西这种力气活交给它很省心，可画画时的奇思妙想、还有你和好朋友分享故事时的开心，机器狗可学不来，那是小朋友最珍贵的超能力。',
        '贴心',
        280,
        item.id,
      ),
    ]
  }

  if (item.id === 'news-warm-leaves') {
    return [
      makeLine(
        section,
        sectionLabel,
        'brother',
        '对了，放学路过公园的时候，发现金黄色的银杏叶铺了一整条小路，环卫阿姨特意留着没扫走！',
        '惊喜',
        180,
        item.id,
      ),
      makeLine(
        section,
        sectionLabel,
        'sister',
        '哇！踩上去一定咔嚓咔嚓响！我要捡两片最像小扇子的，夹进语文书里当书签！',
        '元气',
        190,
        item.id,
      ),
      makeLine(
        section,
        sectionLabel,
        'parent',
        '很多城市最近都开启了“落叶缓扫”，把最美的季节留在路边。今天放学咱们慢走五分钟，一起听听落叶唱歌吧。',
        '温柔',
        280,
        item.id,
      ),
    ]
  }

  if (item.id === 'news-edu-reading') {
    return [
      makeLine(
        section,
        sectionLabel,
        'sister',
        '爸爸，听说好多小学每周要设一天“无书面作业日”啦，不用写字的那天晚上干嘛呀？',
        '好奇',
        180,
        item.id,
      ),
      makeLine(
        section,
        sectionLabel,
        'parent',
        '这一天呀，是把宝贵的晚上还给亲子共读、散步和发呆。咱们每天窝在沙发里一起读十五分钟绘本，比多抄两遍生字更滋养小脑袋。',
        '温柔',
        220,
        item.id,
      ),
      makeLine(
        section,
        sectionLabel,
        'brother',
        '太好了！那今晚我想把那本太空探险故事书翻出来，给妹妹演里面的宇航员！',
        '贴心',
        260,
        item.id,
      ),
    ]
  }

  if (item.id === 'news-hot-space') {
    return [
      makeLine(
        section,
        sectionLabel,
        'sister',
        '哇，中国空间站里种出红彤彤的小番茄啦！可是太空里水都会飘起来，怎么给它浇水呀？',
        '好奇',
        180,
        item.id,
      ),
      makeLine(
        section,
        sectionLabel,
        'parent',
        '航天员叔叔阿姨用了特别的“海绵小床”和营养液，再配上柔和的植物小太阳灯，小番茄喝饱了水，照样能结出甜甜的果子。',
        '温柔',
        200,
        item.id,
      ),
      makeLine(
        section,
        sectionLabel,
        'brother',
        '等我长大了，我也想在窗台先种一盆小番茄，练好本领以后去太空种草莓！',
        '元气',
        260,
        item.id,
      ),
    ]
  }

  // Dynamic warm, bookish, anti-AI-flavor template for any custom or live-fetched news item
  const shortTitle = item.title.replace(/[“”"]/g, '').slice(0, 34)
  const cleanSummary = item.summary.replace(/据悉|值得注意的是|综上所述/g, '').slice(0, 56)

  if (item.slotType === 'education') {
    return [
      makeLine(
        section,
        sectionLabel,
        'sister',
        `爸爸，早饭桌上我听见一个和学校有关的新消息，说${shortTitle}，这是真的吗？`,
        '好奇',
        180,
        item.id,
      ),
      makeLine(
        section,
        sectionLabel,
        'parent',
        `是真的呀。${cleanSummary}，其实就是想让咱们小朋友每天上学更轻松、更有精神头。`,
        '温柔',
        200,
        item.id,
      ),
      makeLine(
        section,
        sectionLabel,
        'brother',
        '听起来真贴心！今天去学校我也要跟同桌分享这个好消息。',
        '贴心',
        260,
        item.id,
      ),
    ]
  }

  if (item.slotType === 'campus-warm') {
    return [
      makeLine(
        section,
        sectionLabel,
        'brother',
        `妹妹快听，今天还有一条特别暖心的事儿：${shortTitle}！`,
        '惊喜',
        180,
        item.id,
      ),
      makeLine(
        section,
        sectionLabel,
        'sister',
        '听着心里暖烘烘的！我也想亲眼去看看呀。',
        '元气',
        180,
        item.id,
      ),
      makeLine(
        section,
        sectionLabel,
        'parent',
        `是呀，${cleanSummary}。生活里这些小小的温柔，最适合装进口袋带去学校啦。`,
        '温柔',
        260,
        item.id,
      ),
    ]
  }

  return [
    makeLine(
      section,
      sectionLabel,
      'sister',
      `哥哥，大人们都在聊“${shortTitle}”，这件事和我们小朋友也有关系吗？`,
      '好奇',
      180,
      item.id,
    ),
    makeLine(
      section,
      sectionLabel,
      'parent',
      `当然有关呀。${cleanSummary}，等你们慢慢长大，这些新鲜变化就会变成身边的日常。`,
      '温柔',
      200,
      item.id,
    ),
    makeLine(
      section,
      sectionLabel,
      'brother',
      '怪不得这么热闹，原来外面的大世界每天都在偷偷升级呢！',
      '惊喜',
      260,
      item.id,
    ),
  ]
}

export function buildLocalWarmScript(
  selectedNews: NewsItem[],
  settings: StudioSettings,
): ScriptLine[] {
  const safeSelected = selectedNews.filter((n) => n.safetyPassed).slice(0, 3)
  const lines: ScriptLine[] = []

  // Opening: Daily warm quote & gentle greeting (strictly no "大家好，今天是X月X日" AI template)
  lines.push(
    makeLine(
      'opening',
      '早安暖心开场',
      'sister',
      `叮咚！扒开门缝看看谁起床啦？${settings.morningQuote}`,
      '元气',
      200,
    ),
  )
  lines.push(
    makeLine(
      'opening',
      '早安暖心开场',
      'parent',
      '刷完牙、喝口温水，听着小太阳晨间新闻，咱们边吃早饭边看看今天有哪些有趣又温暖的事儿。',
      '温柔',
      260,
    ),
  )

  safeSelected.forEach((item, idx) => {
    lines.push(...buildCuratedNewsDialogue(item, idx))
  })

  // Closing: gentle companionship send-off
  lines.push(
    makeLine(
      'closing',
      '暖心上学送别',
      'brother',
      '今天的三件晨间新鲜事听完啦，记得检查水壶和小手帕装进书包没有哦！',
      '贴心',
      180,
    ),
  )
  lines.push(
    makeLine(
      'closing',
      '暖心上学送别',
      'sister',
      '祝今天出门的每一位小朋友和大朋友，都像小太阳一样亮晶晶！明天早安见呀！',
      '元气',
      320,
    ),
  )

  return lines
}

export async function generateWarmKidsScript(
  selectedNews: NewsItem[],
  settings: StudioSettings,
): Promise<{ lines: ScriptLine[]; usedLlm: boolean; note: string }> {
  const safeSelected = selectedNews.filter((n) => n.safetyPassed).slice(0, 3)
  if (safeSelected.length === 0) {
    return {
      lines: buildLocalWarmScript([], settings),
      usedLlm: false,
      note: '当前未勾选有效新闻，已生成早安问候基础框架。',
    }
  }

  // Optional LLM call when user provides an OpenAI-compatible key
  if (settings.llm.enabled && settings.llm.apiKey.trim()) {
    try {
      const systemPrompt = `你是“小太阳早安新闻”金牌儿童播报编剧，面向6-10岁孩子和早上一起听的家长。
风格要求：温暖治愈、有书卷气、零说教、严禁AI腔！
严格禁用词：${BANNED_AI_WORDS.join('、')}。
角色设定：
- sister（朵朵妹妹，6岁）：天真好奇提问，联系书包/操场/生活。
- brother（乐乐哥哥，9岁）：贴心补充，懂校园细节。
- parent（温暖爸爸）：温和解答，用生活比喻讲透，不说教。
结构：
1. opening（2句，用今日寄语“${settings.morningQuote}”开场）
2. news-1 / news-2 / news-3（每条新闻3句自然对话）
3. closing（2句暖心上学送别）
只输出合法JSON数组，每项包含：section, sectionLabel, speaker(sister|brother|parent), text, emotion(元气|好奇|贴心|温柔|惊喜), pauseAfterMs(160-320), newsIndex(0|1|2或null)。`

      const userPrompt = safeSelected
        .map((n, i) => `新闻${i + 1} [${n.slotType}]：${n.title}\n摘要：${n.summary}\n切入提示：${n.kidsAngleHint}`)
        .join('\n\n')

      const res = await smartFetch(settings.llm.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.llm.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: settings.llm.model || 'gpt-4o-mini',
          temperature: 0.78,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        useLocalProxy: settings.useLocalProxy,
      })

      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      const rawContent = String(data?.choices?.[0]?.message?.content || '')
      const jsonMatch = rawContent.match(/\[[\s\S]*\]/)
      if (!jsonMatch) throw new Error('模型未返回 JSON 数组')

      const parsed = JSON.parse(jsonMatch[0]) as Array<{
        section: ScriptLine['section']
        sectionLabel: string
        speaker: SpeakerRole
        text: string
        emotion: ScriptLine['emotion']
        pauseAfterMs?: number
        newsIndex?: number | null
      }>

      const llmLines: ScriptLine[] = parsed
        .filter((p) => p?.text && ['sister', 'brother', 'parent'].includes(p.speaker))
        .map((p) => {
          const linkedNews =
            typeof p.newsIndex === 'number' && safeSelected[p.newsIndex]
              ? safeSelected[p.newsIndex].id
              : undefined
          return makeLine(
            p.section || 'opening',
            p.sectionLabel || '早安播报',
            p.speaker,
            p.text,
            p.emotion || '温柔',
            typeof p.pauseAfterMs === 'number' ? p.pauseAfterMs : 220,
            linkedNews,
          )
        })

      if (llmLines.length >= 4) {
        return {
          lines: llmLines,
          usedLlm: true,
          note: `已通过 ${settings.llm.model} 生成专属去 AI 味三角色剧本。`,
        }
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : '接口异常'
      return {
        lines: buildLocalWarmScript(safeSelected, settings),
        usedLlm: false,
        note: `大模型请求失败（${reason}），已自动回退至内置「温情去 AI 味绘本编剧引擎」。`,
      }
    }
  }

  return {
    lines: buildLocalWarmScript(safeSelected, settings),
    usedLlm: false,
    note: '已使用内置「温情绘本三角色编剧引擎」生成，0 条禁用 AI 腔。',
  }
}

export async function testLlmEndpoint(
  llm: ScriptLlmConfig,
  useLocalProxy: boolean,
): Promise<{ ok: boolean; message: string }> {
  if (!llm.baseUrl.trim()) return { ok: false, message: '请先填写接口地址' }
  if (!llm.apiKey.trim()) return { ok: false, message: '请先填写 API Key' }
  try {
    const res = await smartFetch(llm.baseUrl.trim(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${llm.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: llm.model || 'gpt-4o-mini',
        max_tokens: 16,
        messages: [{ role: 'user', content: '回复“早安”两个字即可。' }],
      }),
      useLocalProxy,
    })
    if (!res.ok) return { ok: false, message: `HTTP ${res.status}` }
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> }
    const reply = json.choices?.[0]?.message?.content?.trim()
    return reply
      ? { ok: true, message: `连接成功（模型回复：${reply.slice(0, 12)}）` }
      : { ok: false, message: '接口返回格式不含 choices' }
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : '连接失败' }
  }
}

function formatSrtTime(totalSeconds: number): string {
  const ms = Math.max(0, Math.round(totalSeconds * 1000))
  const hours = Math.floor(ms / 3600000)
  const mins = Math.floor((ms % 3600000) / 60000)
  const secs = Math.floor((ms % 60000) / 1000)
  const millis = ms % 1000
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(millis).padStart(3, '0')}`
}

export function buildSrtSubtitles(
  lines: ScriptLine[],
  showPeekingIntro: boolean,
  introDurationSec: number,
): string {
  let cursor = showPeekingIntro ? introDurationSec : 0
  const blocks: string[] = []

  lines.forEach((line, idx) => {
    const dur = line.audioDurationSec ?? line.estimatedSec
    const start = cursor
    const end = cursor + dur
    blocks.push(`${idx + 1}\n${formatSrtTime(start)} --> ${formatSrtTime(end)}\n${line.text}`)
    cursor = end + line.pauseAfterMs / 1000
  })

  return blocks.join('\n\n')
}
