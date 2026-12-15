import type { SpeakerRole } from '../types/news'

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`
}

/**
 * Charming modern flat picture-book SVG scenes (rendered crisp in both React UI and Canvas video export).
 */
export const STORYBOOK_SCENES: Record<string, { label: string; url: string }> = {
  'peeking-door': {
    label: '温馨扒门槛开场',
    url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 540">
        <defs>
          <linearGradient id="bg1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#FFF5D6"/>
            <stop offset="100%" stop-color="#FFE4B5"/>
          </linearGradient>
          <linearGradient id="wood" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#B46936"/>
            <stop offset="100%" stop-color="#D4884E"/>
          </linearGradient>
        </defs>
        <rect width="540" height="540" fill="url(#bg1)"/>
        <!-- Sunbeams -->
        <circle cx="430" cy="105" r="56" fill="#FDE047" opacity="0.75"/>
        <circle cx="430" cy="105" r="82" fill="#FEF08A" opacity="0.32"/>
        <!-- Cozy cream room wall & floating clouds -->
        <ellipse cx="320" cy="145" rx="54" ry="22" fill="#FFFFFF" opacity="0.75"/>
        <ellipse cx="350" cy="138" rx="34" ry="18" fill="#FFFFFF" opacity="0.85"/>
        <!-- Peeking Parent (top) -->
        <g transform="translate(115, 118)">
          <circle cx="66" cy="52" r="46" fill="#FCD5B5"/>
          <path d="M22 46 C22 10, 110 8, 112 46 C96 28, 38 28, 22 46 Z" fill="#4A3728"/>
          <circle cx="52" cy="54" r="4.5" fill="#2A221B"/>
          <circle cx="80" cy="54" r="4.5" fill="#2A221B"/>
          <path d="M56 70 Q66 79 76 70" stroke="#C26D4A" stroke-width="3.5" fill="none" stroke-linecap="round"/>
          <circle cx="38" cy="64" r="7" fill="#FCA5A5" opacity="0.5"/>
          <circle cx="94" cy="64" r="7" fill="#FCA5A5" opacity="0.5"/>
          <rect x="26" y="92" width="80" height="54" rx="26" fill="#10B981"/>
        </g>
        <!-- Peeking Brother (middle) -->
        <g transform="translate(132, 232)">
          <circle cx="58" cy="46" r="40" fill="#FDE0C6"/>
          <path d="M18 42 C22 6, 96 6, 98 42 C82 26, 36 26, 18 42 Z" fill="#3B2A1E"/>
          <circle cx="46" cy="48" r="4" fill="#2A221B"/>
          <circle cx="71" cy="48" r="4" fill="#2A221B"/>
          <path d="M50 61 Q58 69 67 61" stroke="#C26D4A" stroke-width="3.2" fill="none" stroke-linecap="round"/>
          <circle cx="35" cy="56" r="6" fill="#FCA5A5" opacity="0.55"/>
          <circle cx="82" cy="56" r="6" fill="#FCA5A5" opacity="0.55"/>
          <rect x="24" y="80" width="68" height="50" rx="22" fill="#0EA5E9"/>
        </g>
        <!-- Peeking Little Sister (bottom, twin hair buns) -->
        <g transform="translate(148, 342)">
          <circle cx="20" cy="24" r="14" fill="#3B2A1E"/>
          <circle cx="88" cy="24" r="14" fill="#3B2A1E"/>
          <circle cx="54" cy="44" r="36" fill="#FFE4CE"/>
          <path d="M18 40 C22 10, 88 10, 90 40 C74 26, 34 26, 18 40 Z" fill="#3B2A1E"/>
          <circle cx="43" cy="46" r="4" fill="#2A221B"/>
          <circle cx="66" cy="46" r="4" fill="#2A221B"/>
          <path d="M47 58 Q54 66 62 58" stroke="#E11D48" stroke-width="3" fill="none" stroke-linecap="round"/>
          <circle cx="32" cy="54" r="6" fill="#FDA4AF" opacity="0.65"/>
          <circle cx="76" cy="54" r="6" fill="#FDA4AF" opacity="0.65"/>
          <rect x="24" y="75" width="60" height="48" rx="20" fill="#FB7185"/>
        </g>
        <!-- Wooden Door Frame on Left -->
        <rect x="0" y="0" width="136" height="540" fill="url(#wood)"/>
        <rect x="122" y="0" width="18" height="540" fill="#9A5427"/>
        <!-- Little hands gripping the door edge -->
        <ellipse cx="136" cy="186" rx="14" ry="10" fill="#FCD5B5"/>
        <ellipse cx="138" cy="296" rx="12" ry="9" fill="#FDE0C6"/>
        <ellipse cx="138" cy="402" rx="11" ry="8" fill="#FFE4CE"/>
        <!-- Speech bubble -->
        <g transform="translate(272, 224)">
          <rect x="0" y="0" width="224" height="106" rx="28" fill="#FFFFFF"/>
          <path d="M18 68 L-14 82 L26 88 Z" fill="#FFFFFF"/>
          <text x="112" y="46" text-anchor="middle" font-family="sans-serif" font-size="24" font-weight="700" fill="#EA580C">早安呀！</text>
          <text x="112" y="78" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="600" fill="#6B5E52">小太阳晨间新闻开播啦</text>
        </g>
      </svg>
    `),
  },
  'campus-sun': {
    label: '阳光校园操场',
    url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 360">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#BAE6FD"/>
            <stop offset="100%" stop-color="#FEF3C7"/>
          </linearGradient>
        </defs>
        <rect width="540" height="360" fill="url(#sky)"/>
        <circle cx="445" cy="72" r="38" fill="#FBBF24"/>
        <ellipse cx="120" cy="74" rx="48" ry="18" fill="#FFFFFF" opacity="0.9"/>
        <ellipse cx="152" cy="68" rx="30" ry="16" fill="#FFFFFF" opacity="0.95"/>
        <ellipse cx="320" cy="96" rx="38" ry="14" fill="#FFFFFF" opacity="0.82"/>
        <!-- Rolling green playground hill -->
        <path d="M0 265 Q160 218 320 258 T540 245 L540 360 L0 360 Z" fill="#86EFAC"/>
        <path d="M0 296 Q240 262 540 292 L540 360 L0 360 Z" fill="#34D399"/>
        <!-- Warm storybook school building -->
        <rect x="135" y="136" width="240" height="128" rx="14" fill="#FFF7ED" stroke="#F59E0B" stroke-width="4"/>
        <polygon points="118,142 255,78 392,142" fill="#FB923C"/>
        <circle cx="255" cy="116" r="14" fill="#FFFBEB" stroke="#EA580C" stroke-width="3"/>
        <line x1="255" y1="116" x2="255" y2="108" stroke="#EA580C" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="255" y1="116" x2="262" y2="116" stroke="#EA580C" stroke-width="2.5" stroke-linecap="round"/>
        <!-- Windows & Door -->
        <rect x="165" y="168" width="44" height="38" rx="8" fill="#7DD3FC"/>
        <rect x="301" y="168" width="44" height="38" rx="8" fill="#7DD3FC"/>
        <rect x="230" y="190" width="50" height="74" rx="10" fill="#F59E0B"/>
        <!-- Trees -->
        <rect x="64" y="218" width="12" height="44" rx="4" fill="#92400E"/>
        <circle cx="70" cy="204" r="28" fill="#22C55E"/>
        <rect x="444" y="212" width="12" height="44" rx="4" fill="#92400E"/>
        <circle cx="450" cy="196" r="30" fill="#16A34A"/>
      </svg>
    `),
  },
  'robot-planet': {
    label: '科创好奇星球',
    url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 360">
        <defs>
          <linearGradient id="space" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#DBEAFE"/>
            <stop offset="100%" stop-color="#E0F2FE"/>
          </linearGradient>
        </defs>
        <rect width="540" height="360" fill="url(#space)"/>
        <circle cx="110" cy="84" r="36" fill="#FDE68A"/>
        <ellipse cx="110" cy="84" rx="58" ry="12" fill="none" stroke="#F59E0B" stroke-width="4" transform="rotate(-14 110 84)"/>
        <circle cx="445" cy="94" r="10" fill="#FB7185"/>
        <circle cx="410" cy="64" r="6" fill="#38BDF8"/>
        <circle cx="472" cy="140" r="7" fill="#F59E0B"/>
        <!-- Cute friendly storybook helper robot -->
        <g transform="translate(185, 86)">
          <line x1="85" y1="0" x2="85" y2="26" stroke="#0284C7" stroke-width="6" stroke-linecap="round"/>
          <circle cx="85" cy="0" r="10" fill="#F59E0B"/>
          <rect x="26" y="26" width="118" height="86" rx="28" fill="#FFFFFF" stroke="#38BDF8" stroke-width="5"/>
          <rect x="44" y="44" width="82" height="48" rx="18" fill="#1E293B"/>
          <circle cx="68" cy="68" r="8" fill="#38BDF8"/>
          <circle cx="102" cy="68" r="8" fill="#38BDF8"/>
          <path d="M75 80 Q85 88 95 80" stroke="#34D399" stroke-width="3.5" fill="none" stroke-linecap="round"/>
          <rect x="42" y="122" width="86" height="90" rx="24" fill="#38BDF8"/>
          <rect x="62" y="142" width="46" height="34" rx="10" fill="#FEF3C7"/>
          <circle cx="85" cy="159" r="9" fill="#F59E0B"/>
          <!-- Waving arms -->
          <path d="M42 146 Q10 132 6 104" stroke="#0284C7" stroke-width="14" fill="none" stroke-linecap="round"/>
          <path d="M128 146 Q160 132 164 104" stroke="#0284C7" stroke-width="14" fill="none" stroke-linecap="round"/>
        </g>
        <ellipse cx="270" cy="316" rx="105" ry="16" fill="#93C5FD" opacity="0.45"/>
      </svg>
    `),
  },
  'warm-nature': {
    label: '暖心自然趣闻',
    url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 360">
        <defs>
          <linearGradient id="warm" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FEF3C7"/>
            <stop offset="100%" stop-color="#FFEDD5"/>
          </linearGradient>
        </defs>
        <rect width="540" height="360" fill="url(#warm)"/>
        <circle cx="115" cy="86" r="42" fill="#FDBA74" opacity="0.8"/>
        <path d="M0 265 Q180 220 360 264 T540 250 L540 360 L0 360 Z" fill="#A7F3D0"/>
        <path d="M0 295 Q270 266 540 296 L540 360 L0 360 Z" fill="#6EE7B7"/>
        <!-- Cute cozy bookstore/park bench + autumn leaves -->
        <circle cx="165" cy="175" r="56" fill="#FB923C" opacity="0.9"/>
        <circle cx="215" cy="152" r="44" fill="#F59E0B" opacity="0.9"/>
        <rect x="176" y="210" width="18" height="62" rx="6" fill="#92400E"/>
        <!-- Friendly little cat / bird on bench -->
        <rect x="278" y="218" width="154" height="16" rx="6" fill="#B45309"/>
        <rect x="296" y="234" width="12" height="36" rx="4" fill="#78350F"/>
        <rect x="402" y="234" width="12" height="36" rx="4" fill="#78350F"/>
        <g transform="translate(322, 152)">
          <ellipse cx="36" cy="48" rx="30" ry="22" fill="#FDBA74"/>
          <circle cx="36" cy="24" r="22" fill="#FDBA74"/>
          <polygon points="18,12 24,-4 34,8" fill="#FDBA74"/>
          <polygon points="54,12 48,-4 38,8" fill="#FDBA74"/>
          <circle cx="29" cy="24" r="3" fill="#2A221B"/>
          <circle cx="43" cy="24" r="3" fill="#2A221B"/>
          <path d="M32 32 Q36 36 40 32" stroke="#9A3412" stroke-width="2.5" fill="none" stroke-linecap="round"/>
          <!-- Cozy red scarf -->
          <rect x="18" y="40" width="36" height="10" rx="5" fill="#F43F5E"/>
        </g>
        <!-- Drifting leaves -->
        <ellipse cx="305" cy="95" rx="10" ry="6" fill="#EA580C" transform="rotate(-25 305 95)"/>
        <ellipse cx="430" cy="122" rx="9" ry="5" fill="#F59E0B" transform="rotate(20 430 122)"/>
      </svg>
    `),
  },
  'book-morning': {
    label: '早安绘本餐桌',
    url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 360">
        <rect width="540" height="360" fill="#FFF7ED"/>
        <circle cx="430" cy="78" r="44" fill="#FDE047" opacity="0.75"/>
        <rect x="0" y="246" width="540" height="114" fill="#FDE68A"/>
        <!-- Open storybook -->
        <path d="M120 264 Q195 236 270 262 L270 154 Q195 130 120 156 Z" fill="#FFFFFF" stroke="#F59E0B" stroke-width="4"/>
        <path d="M270 262 Q345 236 420 264 L420 156 Q345 130 270 154 Z" fill="#FFFBEB" stroke="#F59E0B" stroke-width="4"/>
        <line x1="150" y1="186" x2="236" y2="180" stroke="#FDBA74" stroke-width="6" stroke-linecap="round"/>
        <line x1="150" y1="208" x2="224" y2="202" stroke="#FDE68A" stroke-width="6" stroke-linecap="round"/>
        <circle cx="346" cy="202" r="24" fill="#38BDF8" opacity="0.8"/>
        <circle cx="346" cy="202" r="12" fill="#FDE047"/>
      </svg>
    `),
  },
}

export const SPEAKER_AVATARS: Record<SpeakerRole, string> = {
  sister: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <circle cx="60" cy="60" r="58" fill="#FFE4E6"/>
      <circle cx="28" cy="36" r="14" fill="#3B2A1E"/>
      <circle cx="92" cy="36" r="14" fill="#3B2A1E"/>
      <circle cx="60" cy="60" r="34" fill="#FFE4CE"/>
      <path d="M26 56 C30 24, 90 24, 94 56 C78 40, 42 40, 26 56 Z" fill="#3B2A1E"/>
      <circle cx="48" cy="62" r="4" fill="#2A221B"/>
      <circle cx="72" cy="62" r="4" fill="#2A221B"/>
      <path d="M52 74 Q60 82 68 74" stroke="#E11D48" stroke-width="3.2" fill="none" stroke-linecap="round"/>
      <circle cx="38" cy="70" r="5.5" fill="#FDA4AF" opacity="0.7"/>
      <circle cx="82" cy="70" r="5.5" fill="#FDA4AF" opacity="0.7"/>
      <path d="M30 112 C34 90, 86 90, 90 112 Z" fill="#FB7185"/>
    </svg>
  `),
  brother: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <circle cx="60" cy="60" r="58" fill="#E0F2FE"/>
      <circle cx="60" cy="60" r="35" fill="#FDE0C6"/>
      <path d="M25 56 C28 20, 94 20, 95 56 C78 38, 40 38, 25 56 Z" fill="#3B2A1E"/>
      <circle cx="48" cy="62" r="4" fill="#2A221B"/>
      <circle cx="72" cy="62" r="4" fill="#2A221B"/>
      <path d="M52 74 Q60 81 68 74" stroke="#C26D4A" stroke-width="3.2" fill="none" stroke-linecap="round"/>
      <circle cx="38" cy="70" r="5.5" fill="#FCA5A5" opacity="0.55"/>
      <circle cx="82" cy="70" r="5.5" fill="#FCA5A5" opacity="0.55"/>
      <path d="M28 112 C34 90, 86 90, 92 112 Z" fill="#0EA5E9"/>
    </svg>
  `),
  parent: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <circle cx="60" cy="60" r="58" fill="#DCFCE7"/>
      <circle cx="60" cy="58" r="36" fill="#FCD5B5"/>
      <path d="M24 54 C24 18, 96 16, 96 54 C80 36, 40 36, 24 54 Z" fill="#4A3728"/>
      <circle cx="48" cy="60" r="4" fill="#2A221B"/>
      <circle cx="72" cy="60" r="4" fill="#2A221B"/>
      <path d="M51 73 Q60 81 69 73" stroke="#B45309" stroke-width="3.2" fill="none" stroke-linecap="round"/>
      <circle cx="38" cy="68" r="5.5" fill="#FCA5A5" opacity="0.5"/>
      <circle cx="82" cy="68" r="5.5" fill="#FCA5A5" opacity="0.5"/>
      <path d="M24 112 C30 88, 90 88, 96 112 Z" fill="#10B981"/>
    </svg>
  `),
}
