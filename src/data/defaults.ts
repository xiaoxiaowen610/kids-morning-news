import type {
  NewsItem,
  SpeakerProfile,
  SpeakerRole,
  StudioSettings,
  WeatherCityItem,
} from '../types/news'

export const SPEAKER_PROFILES: Record<SpeakerRole, SpeakerProfile> = {
  sister: {
    id: 'sister',
    name: '朵朵妹妹',
    badge: '6岁 · 好奇提问',
    persona: '软萌爱发问，擅长把大人新闻换算成书包、操场和零花钱视角',
    accentBg: 'bg-[#FFF0F2]',
    accentText: 'text-[#C23B4D]',
    accentRing: 'ring-[#E86D7C]',
    hex: '#E05263',
    lightHex: '#FFF0F2',
    pitch: 1.38,
    rate: 1.04,
  },
  brother: {
    id: 'brother',
    name: '乐乐哥哥',
    badge: '9岁 · 贴心补充',
    persona: '暖心小大人，懂校园日常，帮妹妹接话并照顾大家的感受',
    accentBg: 'bg-[#E8F4FC]',
    accentText: 'text-[#1B5E8A]',
    accentRing: 'ring-[#4AA0D6]',
    hex: '#2176AE',
    lightHex: '#E8F4FC',
    pitch: 1.18,
    rate: 1.02,
  },
  parent: {
    id: 'parent',
    name: '温暖爸爸',
    badge: '温和解答',
    persona: '声音温柔有书卷气，像早饭桌边讲绘本一样把大事讲透，不说教',
    accentBg: 'bg-[#E7F6EE]',
    accentText: 'text-[#1D6B43]',
    accentRing: 'ring-[#49A674]',
    hex: '#237A4B',
    lightHex: '#E7F6EE',
    pitch: 0.92,
    rate: 0.96,
  },
}

export const MORNING_QUOTES: string[] = [
  '早安呀！每一个慢慢长大的清晨，都藏着一点点变勇敢的小魔法。',
  '早安！哪怕今天有小风小雨，背上书包出门的你，就已经超棒啦。',
  '早安呀！好奇心是最轻的小翅膀，今天也一起去发现世界的新鲜事吧。',
  '早安！慢慢来没关系，小树苗也是晒着每天的太阳，一点一点长高的呀。',
]

export const DEFAULT_WEATHER_CITIES: WeatherCityItem[] = [
  { id: 'bj', city: '北京', temp: '2°C', condition: 'sunny', kidTip: '戴围巾哟' },
  { id: 'sh', city: '上海', temp: '11°C', condition: 'cloudy', kidTip: '穿暖卫衣' },
  { id: 'gz', city: '广州', temp: '19°C', condition: 'sunny', kidTip: '舒服晴天' },
  { id: 'cd', city: '成都', temp: '10°C', condition: 'rain', kidTip: '带小雨伞' },
  { id: 'hz', city: '杭州', temp: '9°C', condition: 'cloudy', kidTip: '加件外套' },
  { id: 'heb', city: '哈尔滨', temp: '-12°C', condition: 'snow', kidTip: '穿厚羽绒' },
]

export const CURATED_DAILY_NEWS: NewsItem[] = [
  {
    id: 'news-edu-recess',
    title: '多地中小学明确推广“课间15分钟”，鼓励孩子走出教室晒太阳、做游戏',
    summary:
      '近日全国多个省市教育部门发布新学期作息优化通知，将义务教育阶段课间休息从10分钟延长至15分钟，严禁拖堂和变相限制学生出教室活动，同时增设跳房子、丢沙包等传统课间游戏区。',
    sourceName: '教育民生早报（天行主源示例）',
    publishedAt: '今日 06:30',
    slotType: 'education',
    kidsAngleHint: '多出来的5分钟够不够下楼跑一圈？眼睛放松了，上课反而更专心！',
    childImpactScore: 98,
    safetyPassed: true,
    safetyNote: '正能量校园政策，极高家长与孩子共鸣',
    illustrationId: 'campus-sun',
    tags: ['教育政策', '课间15分钟', '护眼成长'],
    selected: true,
  },
  {
    id: 'news-hot-ai-dog',
    title: '国产仿生机器狗走进社区图书馆与科技馆，帮小朋友背重书、讲绘本',
    summary:
      '随着具身智能技术快速落地，多地公共图书馆与科普馆近期引入新一代四足智能机器狗担任“小小图书管理员”，不仅能平稳爬楼梯运送绘本箱，还能用温和童声给小朋友指路和科普提问。',
    sourceName: '科技热搜精选（大热点转儿童视角）',
    publishedAt: '今日 06:45',
    slotType: 'hot-kids-angle',
    kidsAngleHint: '机器人帮搬重书包超酷，但陪我们一起想出奇妙故事的，还是小朋友自己的小脑袋！',
    childImpactScore: 95,
    safetyPassed: true,
    safetyNote: '全网科技热点，天然契合儿童好奇心',
    illustrationId: 'robot-planet',
    tags: ['全网科技热点', '机器人', '儿童视角'],
    selected: true,
  },
  {
    id: 'news-warm-leaves',
    title: '多座城市公园开启“落叶缓扫”模式，为孩子们留住一条金色松脆的秋冬季散步路',
    summary:
      '为了保留自然季节之美，杭州、北京、南京等多座城市宣布在公园与校园周边林荫道实行“落叶缓扫”，让银杏叶和梧桐叶自然铺满小路，方便亲子家庭收集树叶做手工标本、感受季节变化。',
    sourceName: '温暖城市日报（校园/自然暖闻）',
    publishedAt: '今日 07:00',
    slotType: 'campus-warm',
    kidsAngleHint: '放学路上踩着咔嚓咔嚓的银杏叶，还能捡两片夹进语文书里当书签！',
    childImpactScore: 93,
    safetyPassed: true,
    safetyNote: '治愈系自然生活暖闻，拉满早安好心情',
    illustrationId: 'warm-nature',
    tags: ['落叶缓扫', '自然美育', '暖心日常'],
    selected: true,
  },
  {
    id: 'news-edu-reading',
    title: '教育部等部门倡导“每天亲子共读15分钟”，多地小学试点无书面作业日',
    summary:
      '新发布的家庭阅读指导方案鼓励小学低年级每周设立一天“无书面作业日”，把晚间时间还给亲子阅读、家务体验和户外散步，帮助孩子在轻松氛围里养成终身阅读习惯。',
    sourceName: '育儿观察（备选教育选题）',
    publishedAt: '今日 06:20',
    slotType: 'education',
    kidsAngleHint: '不用写字的那天晚上，最想听爸爸妈妈读哪一本绘本呀？',
    childImpactScore: 94,
    safetyPassed: true,
    safetyNote: '减负与亲子阅读，家长高转发选题',
    illustrationId: 'book-morning',
    tags: ['亲子阅读', '双减', '育儿共鸣'],
    selected: false,
  },
  {
    id: 'news-hot-space',
    title: '我国航天员在空间站分享“太空种菜日记”，太空小番茄结出红彤彤的果实',
    summary:
      '中国空间站近日回传最新微重力植物栽培画面，航天员细心照料的矮生小番茄和生菜长势喜人，太空里的植物不用泥土，而是靠柔和灯光和营养液慢慢长大。',
    sourceName: '科普中国（备选科普热点）',
    publishedAt: '今日 06:50',
    slotType: 'hot-kids-angle',
    kidsAngleHint: '在飘来飘去的太空里浇水不会飞得到处都是吗？',
    childImpactScore: 96,
    safetyPassed: true,
    safetyNote: '航天科普热闻，激发探索欲',
    illustrationId: 'robot-planet',
    tags: ['中国航天', '太空种菜', '科普'],
    selected: false,
  },
  {
    id: 'news-blocked-accident',
    title: '某地高速凌晨发生多车追尾事故并引发严重拥堵与冲突（已触发防吓人过滤）',
    summary:
      '凌晨时段因大雾天气导致高速路段发生严重追尾碰撞，现场画面较为惊险，相关部门正紧急处置中。',
    sourceName: '社会突发源（示例拦截项）',
    publishedAt: '今日 05:40',
    slotType: 'hot-kids-angle',
    kidsAngleHint: '含事故/冲突关键词，儿童安全过滤器已自动屏蔽，不建议进入晨间播报。',
    childImpactScore: 18,
    safetyPassed: false,
    safetyNote: '触发「防吓人安全过滤」：含事故/冲突类负面词，已自动拦截',
    illustrationId: 'campus-sun',
    tags: ['已自动拦截', '负面过滤演示'],
    selected: false,
  },
]

export function formatTodayLabel(date = new Date()): string {
  const month = date.getMonth() + 1
  const day = date.getDate()
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
  return `${month}月${day}日 ${weekdays[date.getDay()]}`
}

export function formatTodayYmd(date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const DEFAULT_STUDIO_SETTINGS: StudioSettings = {
  news: {
    primary: {
      enabled: true,
      providerName: '天聚数行 TianAPI（包月主源）',
      endpointUrl: 'https://apis.tianapi.com/generalnews/index',
      apiKey: '',
      billingNote: '按月包月 · 稳定日更主力',
    },
    backup: {
      enabled: true,
      providerName: '聚合数据 / 极速数据（按量兜底）',
      endpointUrl: 'https://v.juhe.cn/toutiao/index',
      apiKey: '',
      billingNote: '按量付费 · 主源异常自动切换',
    },
  },
  tts: {
    primary: {
      enabled: true,
      providerName: 'Fish Audio（包月主源）',
      baseUrl: 'https://api.fish.audio/v1/tts',
      apiKey: '',
      model: 's2-pro',
      voices: {
        sister: 'd7fed210dc044f98931eb64586fa5cae',
        brother: 'a70777dbccd044f5afe0fcff32096077',
        parent: 'd99547e2dad64ce0aa085319a3c9cc56',
      },
      billingNote: '按月套餐 · 情感表现力最强',
    },
    backup: {
      enabled: true,
      providerName: 'MiniMax / 豆包语音（按量兜底）',
      baseUrl: 'https://api.minimax.chat/v1/t2a_v2',
      apiKey: '',
      groupId: '',
      model: 'speech-02-hd',
      voices: {
        sister: 'cute_girl_cn',
        brother: 'bright_boy_cn',
        parent: 'warm_father_cn',
      },
      billingNote: '按量计费 · 单句失败毫秒级兜底',
    },
  },
  llm: {
    enabled: false,
    baseUrl: 'https://api.openai.com/v1/chat/completions',
    apiKey: '',
    model: 'gpt-4o-mini',
  },
  useLocalProxy: true,
  showWeatherBar: true,
  showPeekingIntro: true,
  introDurationSec: 3.2,
  morningQuote: MORNING_QUOTES[0],
  showTitle: '小太阳早安新闻',
  episodeDateLabel: formatTodayLabel(),
  episodeDateYmd: formatTodayYmd(),
  weatherCities: DEFAULT_WEATHER_CITIES,
  exportResolution: '1080x1920',
  exportFormat: 'auto',
  bgmEnabled: true,
  bgmVolume: 35,
}
