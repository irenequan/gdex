import AsyncStorage from '@react-native-async-storage/async-storage'
import Constants from 'expo-constants'
import { Platform } from 'react-native'

export type Status = 'pending' | 'open' | 'verified' | 'teaching'

export interface User {
  id: string
  name: string
  roles: string[]
  institution: string
  region: string
  tokens: number
  canVerify: boolean
  canAccept: boolean
}

export interface LedgerEntry { id: string; amount: number; reason: string; caseId: string | null; at: string }

export interface Me extends User {
  stats: { submitted: number; reviews: number; matched: number; scored: number }
  ledger: LedgerEntry[]
}

export interface ProfileInput { name: string; roles: string[]; institution: string; region: string }

export interface CaseSummary {
  id: string
  title: string
  category: string
  fitzpatrick: string
  status: Status
  site: string
  region: string
  ageRange: string
  sex: string
  dermoscopy: boolean
  reviewCount: number
  colors: { clin: string; he: string }
  program: string
  source: { label: string; url: string } | null
  thumb: { clinical: string | null; histo: string | null }
  createdAt: string
}

export interface Review {
  id: string
  reviewer: string
  createdAt: string
  hidden?: boolean
  reviewingAs?: string
  pattern?: string
  findings?: string
  stains?: string[]
  diagnosis?: string
  differential?: string
  teachingPoint?: string
  confidence?: number
  matched?: boolean
}

export interface CaseDetail extends CaseSummary {
  history: string
  distribution: string[]
  clinicalImages: string[]
  histoImages: string[]
  captions: Record<string, string>
  imageCredit: string
  wsiLink: string
  stains: string
  differential: string
  question: string
  submitter: { id: string; name: string; role: string; institution: string } | null
  verified: { diagnosis: string; teachingPoint: string; by: string; at: string } | null
  answerHidden: boolean
  practice: boolean
  daily: boolean
  reviewsVisible: boolean
  myReviewId: string | null
  revealed: boolean
  reviews: Review[]
}

export interface Reward { id: string; title: string; description: string; cost: number }
export interface Facet { value: string; count: number }
export type Facets = Record<string, Facet[]>

export const TOKENS = { caseAccepted: 5, review: 3, practice: 1, match: 2, verify: 5, grandRounds: 2, daily: 2, streakWeek: 5 }

export interface Daily {
  date: string
  case: CaseSummary
  status: 'todo' | 'answered' | 'reviewed-before' | 'revealed'
  matched: boolean | null
  streak: number
  best: number
  week: { date: string; answered: boolean; matched: boolean | null }[]
  players: number
  matchedPct: number | null
  leaderboard: { id: string; name: string; institution: string; streak: number }[]
  nextAt: string
}

export const ROLES = [
  'Medical student', 'Dermatology resident', 'Pathology resident', 'Dermatopathology fellow',
  'Dermatopathology attending', 'Dermatologist', 'Pathologist', 'Clinician', 'Editor',
]


/**
 * Where the API lives. On a phone running Expo Go, "localhost" is the phone,
 * so reuse the LAN address of the computer Metro is served from.
 */
function resolveBase(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL
  if (fromEnv) return fromEnv.replace(/\/$/, '')
  if (Platform.OS === 'web' && typeof window !== 'undefined') return `${window.location.protocol}//${window.location.hostname}:4000`
  const host = Constants.expoConfig?.hostUri?.split(':')[0]
  if (host) return `http://${host}:4000`
  return Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000'
}
export const API_BASE = resolveBase()
export const assetUrl = (u: string | null | undefined) => (!u ? null : u.startsWith('/') ? `${API_BASE}${u}` : u)

const USER_KEY = 'dpx.userId'
let userId: string | null = null
export async function loadUserId() {
  userId = await AsyncStorage.getItem(USER_KEY)
  return userId
}
export async function saveUserId(id: string | null) {
  userId = id
  if (id) await AsyncStorage.setItem(USER_KEY, id)
  else await AsyncStorage.removeItem(USER_KEY)
}

async function request<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (userId) headers['X-User-Id'] = userId
  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: init?.method ?? 'GET',
      headers,
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    })
  } catch {
    throw Object.assign(new Error('Can’t reach Global Dermatology Exchange. Check your connection and try again.'), { status: 0 })
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error ?? `Request failed (${res.status})`), { status: res.status })
  return data as T
}

export interface ForumAuthor { id: string; name: string; role: string; institution: string }
export interface ForumPostSummary {
  id: string
  title: string
  topic: string
  excerpt: string
  author: ForumAuthor
  createdAt: string
  lastActivity: string
  commentCount: number
  case: { id: string; title: string; practice: boolean; solved: boolean } | null
}
export interface ForumComment { id: string; body: string; createdAt: string; author: ForumAuthor; canDelete: boolean }
export interface ForumPost extends ForumPostSummary { body: string; canDelete: boolean; comments: ForumComment[] }
export interface ForumList { topics: string[]; counts: Record<string, number>; total: number; posts: ForumPostSummary[] }
export interface NewPost { title: string; body: string; topic: string; caseId?: string }

export const api = {
  users: () => request<User[]>('/api/users'),
  register: (p: ProfileInput) => request<User>('/api/users', { method: 'POST', body: p }),
  me: () => request<Me>('/api/me'),
  updateMe: (p: ProfileInput) => request<User>('/api/me', { method: 'POST', body: p }),
  rewards: () => request<Reward[]>('/api/rewards'),
  cases: (params: Record<string, string>) => {
    const qs = Object.entries(params).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')
    return request<{ total: number; sites: number; facets: Facets; cases: CaseSummary[] }>(`/api/cases?${qs}`)
  },
  daily: () => request<Daily>('/api/daily'),
  reviewQueue: () => request<{ cases: CaseSummary[]; practice: CaseSummary[]; pendingAcceptance: CaseSummary[] }>('/api/review-queue'),
  getCase: (id: string) => request<CaseDetail>(`/api/cases/${id}`),
  submitCase: (body: unknown) => request<CaseDetail>('/api/cases', { method: 'POST', body }),
  acceptCase: (id: string) => request<CaseDetail>(`/api/cases/${id}/accept`, { method: 'POST' }),
  submitReview: (id: string, body: unknown) => request<CaseDetail>(`/api/cases/${id}/reviews`, { method: 'POST', body }),
  reveal: (id: string) => request<CaseDetail>(`/api/cases/${id}/reveal`, { method: 'POST' }),
  verifyCase: (id: string, body: unknown) => request<CaseDetail>(`/api/cases/${id}/verify`, { method: 'POST', body }),
  grandRounds: (id: string) => request<CaseDetail>(`/api/cases/${id}/grand-rounds`, { method: 'POST' }),
  redeem: (rewardId: string) => request<User>('/api/redeem', { method: 'POST', body: { rewardId } }),
  forum: (params: { topic?: string; q?: string }) => {
    const qs = Object.entries(params).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v as string)}`).join('&')
    return request<ForumList>(`/api/forum?${qs}`)
  },
  forumPost: (id: string) => request<ForumPost>(`/api/forum/${id}`),
  createPost: (body: NewPost) => request<ForumPost>('/api/forum', { method: 'POST', body }),
  addComment: (id: string, body: string) => request<ForumPost>(`/api/forum/${id}/comments`, { method: 'POST', body: { body } }),
  deletePost: (id: string) => request<{ ok: true }>(`/api/forum/${id}/delete`, { method: 'POST' }),
  deleteComment: (id: string, commentId: string) => request<ForumPost>(`/api/forum/${id}/comments/${commentId}/delete`, { method: 'POST' }),
  upload: (dataUrl: string) => request<{ url: string }>('/api/uploads', { method: 'POST', body: { dataUrl } }),
}

export const STATUS: Record<Status, { label: string; bg: string; fg: string }> = {
  pending: { label: 'Editor check', bg: '#fbf0dc', fg: '#7a4b00' },
  open: { label: 'Open for review', bg: '#e8e9f8', fg: '#464b8c' },
  verified: { label: 'Verified', bg: '#e3f3ee', fg: '#1d6b5a' },
  teaching: { label: 'Teaching file', bg: '#f1e9f5', fg: '#6b3f7d' },
}

export const CATEGORIES = ['Infectious', 'Tropical / NTD', 'HIV-associated', 'Inflammatory', 'Neoplastic', 'Pigmentary', 'Envenomation / bites']
export const FITZ = ['Not stated', 'I', 'II', 'III', 'IV', 'V', 'VI']
export const AGES = ['0–17', '18–39', '40–64', '65+']
export const SEXES = ['Male', 'Female', 'Not stated']
export const PATTERNS = ['Granulomatous', 'Interface', 'Spongiotic', 'Psoriasiform', 'Vasculopathic', 'Neoplastic', 'Bullous', 'Infiltrative']
export const REVIEW_STAINS = ['Fite-Faraco', 'S-100', 'PAS', 'GMS', 'AFB', 'Giemsa', 'CK20', 'HHV-8']
export const DISTRIBUTION = ['Face', 'Scalp', 'Mucosa', 'Trunk', 'Upper limbs', 'Hands & feet', 'Lower limbs', 'Genital']

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')

/** "just now", "5 min ago", "3 h ago", "2 d ago", then a short date. */
export function timeAgo(iso: string, now = Date.now()) {
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
