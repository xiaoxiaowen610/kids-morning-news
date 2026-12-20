import avatarBrother from '../assets/art/avatar-brother.jpg'
import avatarParent from '../assets/art/avatar-parent.jpg'
import avatarSister from '../assets/art/avatar-sister.jpg'
import sceneBookMorning from '../assets/art/scene-book-morning.jpg'
import sceneBreakfastTable from '../assets/art/scene-breakfast-table.jpg'
import scenePeekingDoor from '../assets/art/scene-peeking-door.jpg'
import type { NewsSlotType, SpeakerRole } from '../types/news'

/**
 * V4 Window Radio (窗边电台) real artwork assets.
 * Unified Ghibli-inspired breakfast table opening + sunlit morning window backdrop
 * + matching portraits for all three hosts (with optional user-uploaded news photos).
 */
export const STORYBOOK_SCENES: Record<string, { label: string; url: string }> = {
  'breakfast-table': {
    label: 'V4 早餐圆桌开场',
    url: sceneBreakfastTable,
  },
  'peeking-door': {
    label: '温馨扒门槛开场',
    url: scenePeekingDoor,
  },
  'book-morning': {
    label: '方案 C 晨间窗台演播室',
    url: sceneBookMorning,
  },
  'campus-sun': {
    label: '教育与成长演播室',
    url: sceneBookMorning,
  },
  'robot-planet': {
    label: '大世界童趣演播室',
    url: sceneBookMorning,
  },
  'warm-nature': {
    label: '暖心日常演播室',
    url: sceneBookMorning,
  },
}

export interface SlotStudioTheme {
  kicker: string
  badgeFrom: string
  badgeTo: string
  glazeTop: string
  glazeBottom: string
  accentGold: string
}

export const SLOT_STUDIO_THEMES: Record<NewsSlotType, SlotStudioTheme> = {
  education: {
    kicker: '教育与成长',
    badgeFrom: '#E85D4A',
    badgeTo: '#D6453A',
    glazeTop: 'rgba(24, 58, 86, 0.56)',
    glazeBottom: 'rgba(34, 24, 16, 0.84)',
    accentGold: '#FFD166',
  },
  'hot-kids-angle': {
    kicker: '大世界童趣看',
    badgeFrom: '#2176AE',
    badgeTo: '#1B5E8A',
    glazeTop: 'rgba(20, 48, 78, 0.58)',
    glazeBottom: 'rgba(22, 32, 48, 0.86)',
    accentGold: '#9CD5F8',
  },
  'campus-warm': {
    kicker: '暖心小日常',
    badgeFrom: '#237A4B',
    badgeTo: '#1A5E39',
    glazeTop: 'rgba(28, 62, 46, 0.54)',
    glazeBottom: 'rgba(34, 28, 18, 0.84)',
    accentGold: '#FFE08A',
  },
}

export const SPEAKER_AVATARS: Record<SpeakerRole, string> = {
  sister: avatarSister,
  brother: avatarBrother,
  parent: avatarParent,
}

export function getSpeakerAvatar(
  role: SpeakerRole,
  customAvatars?: Partial<Record<SpeakerRole, string>>,
): string {
  return customAvatars?.[role] || SPEAKER_AVATARS[role]
}
