export interface SubtitleToken {
  text: string
  highlight: boolean
}

const HIGHLIGHT_REGEX = /(「[^」]{1,18}」|“[^”]{1,18}”|小太阳早安新闻|小太阳晨间新闻|课间十五分钟|课间15分钟|落叶缓扫|无书面作业日|亲子共读)/g

/**
 * Splits a Chinese broadcast line into normal & sunlit-gold highlighted tokens
 * so both React preview and 1080P Canvas export emphasize key phrases consistently.
 */
export function tokenizeSubtitleHighlights(text: string): SubtitleToken[] {
  if (!text) return []
  const tokens: SubtitleToken[] = []
  let lastIdx = 0
  HIGHLIGHT_REGEX.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = HIGHLIGHT_REGEX.exec(text)) !== null) {
    if (match.index > lastIdx) {
      tokens.push({ text: text.slice(lastIdx, match.index), highlight: false })
    }
    tokens.push({ text: match[0], highlight: true })
    lastIdx = match.index + match[0].length
  }
  if (lastIdx < text.length) {
    tokens.push({ text: text.slice(lastIdx), highlight: false })
  }
  return tokens
}

export interface HighlightChar {
  ch: string
  highlight: boolean
}

export function flattenHighlightChars(text: string): HighlightChar[] {
  const out: HighlightChar[] = []
  for (const tok of tokenizeSubtitleHighlights(text)) {
    for (const ch of tok.text) {
      out.push({ ch, highlight: tok.highlight })
    }
  }
  return out
}
