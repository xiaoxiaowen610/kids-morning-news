import avatarBrother from '../assets/art/avatar-brother.jpg'
import avatarParent from '../assets/art/avatar-parent.jpg'
import avatarSister from '../assets/art/avatar-sister.jpg'
import sceneBookMorning from '../assets/art/scene-book-morning.jpg'
import scenePeekingDoor from '../assets/art/scene-peeking-door.jpg'
import type { NewsSlotType, SpeakerRole } from '../types/news'

/**
 * Style C (Ghibli-inspired luminous morning studio) real artwork assets.
 * All legacy geometric SVGs have been removed in favor of narration-driven
 * studio headline cards backed by our sunlit morning studio atmosphere
 * (with optional user-uploaded real photos/illustrations per news item).
 */
export const STORYBOOK_SCENES: Record<string, { label: string; url: string }> = {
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
