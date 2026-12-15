import type { ScriptLine, StudioSettings } from '../types/news'

export interface PreviewSegment {
  kind: 'intro' | 'line'
  startSec: number
  endSec: number
  lineIndex: number
}

export function buildPreviewTimeline(
  lines: ScriptLine[],
  settings: StudioSettings,
): { segments: PreviewSegment[]; totalSec: number } {
  const segments: PreviewSegment[] = []
  let cursor = 0
  if (settings.showPeekingIntro) {
    const introDur = Math.max(1.8, settings.introDurationSec || 3.2)
    segments.push({ kind: 'intro', startSec: 0, endSec: introDur, lineIndex: -1 })
    cursor = introDur
  }
  lines.forEach((line, idx) => {
    const dur = line.audioDurationSec ?? line.estimatedSec
    segments.push({ kind: 'line', startSec: cursor, endSec: cursor + dur, lineIndex: idx })
    cursor += dur + line.pauseAfterMs / 1000
  })
  return { segments, totalSec: Math.max(1, cursor + 0.6) }
}

export function findSegmentAt(segments: PreviewSegment[], t: number): PreviewSegment | null {
  let found: PreviewSegment | null = null
  for (const seg of segments) {
    if (t >= seg.startSec) found = seg
    else break
  }
  return found
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
