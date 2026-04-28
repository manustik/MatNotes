export type BeltRank = 'white' | 'blue' | 'purple' | 'brown' | 'black'
export type Theme = 'dark' | 'light'
export type TechniqueCategory = 'guard' | 'passes' | 'sweeps' | 'takedowns' | 'submissions' | 'escapes' | 'positions' | 'transitions'

export interface Profile {
  id: string
  display_name: string | null
  avatar_url: string | null
  belt_rank: BeltRank
  belt_degrees: number
  weekly_goal: number
  ai_frequency: number
  theme: Theme
  language: string | null
  onboarding_completed: boolean
  subscription_tier: 'free' | 'pro'
  ai_uses_this_month: number
  username: string | null
  country: string | null
  city: string | null
  bio: string | null
  is_public: boolean
  created_at: string
  updated_at: string
}

export interface Technique {
  id: string
  name: string
  category: TechniqueCategory
  icon_slug: string | null
  is_default: boolean
  created_by: string | null
}

export interface Session {
  id: string
  user_id: string
  date: string
  notes: string | null
  rating: number | null
  rating_fun: number | null
  rating_effort: number | null
  rating_effectiveness: number | null
  gi_type: GiType | null
  session_type: SessionType | null
  duration_minutes: number | null
  is_shared: boolean
  created_at: string
  updated_at: string
  techniques?: Technique[]
  photos?: Photo[]
  sparring_rounds?: SparringRound[]
}

export interface DiscoverFeedItem {
  session_id: string
  session_date: string
  session_notes: string | null
  session_rating: number | null
  session_gi_type: GiType | null
  session_type: SessionType | null
  session_duration: number | null
  user_id: string
  display_name: string | null
  username: string | null
  avatar_url: string | null
  belt_rank: BeltRank
  country: string | null
  city: string | null
  likes_count?: number
  comments_count?: number
}

export interface Photo {
  id: string
  session_id: string
  storage_path: string
  caption: string | null
  sort_order: number
  created_at: string
}

export interface AiSummary {
  id: string
  user_id: string
  period_start: string
  period_end: string
  content: AiSummaryContent
  created_at: string
}

export interface AiSummaryContent {
  most_trained: { category: string; count: number }[]
  strengths: string[]
  areas_to_improve: string[]
  suggestions: string[]
  trends: string
}

export interface CreateSessionDto {
  date?: string
  notes?: string
  rating?: number
  technique_ids: string[]
  gi_type?: GiType
  session_type?: SessionType
  duration_minutes?: number
  is_shared?: boolean
}

export const CATEGORY_LABELS: Record<TechniqueCategory, string> = {
  guard: 'Guard',
  passes: 'Passes',
  sweeps: 'Sweeps',
  takedowns: 'Takedowns',
  submissions: 'Submissions',
  escapes: 'Escapes',
  positions: 'Positions',
  transitions: 'Transitions',
}

export const CATEGORY_COLORS: Record<TechniqueCategory, string> = {
  guard: '#4D8EF8',
  passes: '#F5A623',
  sweeps: '#34D399',
  takedowns: '#F06060',
  submissions: '#A78BFA',
  escapes: '#6EE7B7',
  positions: '#FB923C',
  transitions: '#67E8F9',
}

export type GiType = 'gi' | 'nogi' | 'both'
export type SessionType = 'drilling' | 'sparring' | 'open_mat' | 'competition' | 'private'
export type SparringResult = 'submission' | 'submitted' | 'positional_win' | 'positional_loss' | 'draw' | 'reset'

export interface SparringRound {
  id: string
  session_id: string
  partner_name: string
  result: SparringResult | null
  submission_used: string | null
  notes: string | null
  round_number: number
  created_at: string
}

/** @deprecated Use GiType with 'both' instead */
export type GiTypeCompat = 'gi' | 'nogi'

export type MatchResult = 'win_submission' | 'win_points' | 'win_advantage' | 'win_decision' | 'win_dq' | 'loss_submission' | 'loss_points' | 'loss_advantage' | 'loss_decision' | 'loss_dq' | 'draw'

export interface WeightEntry {
  id: string
  user_id: string
  weight_kg: number
  date: string
  notes: string | null
  created_at: string
}

export interface Competition {
  id: string
  user_id: string
  name: string
  date: string
  location: string | null
  weight_class: string | null
  gi_nogi: GiType | null
  notes: string | null
  created_at: string
  updated_at: string
  matches?: CompetitionMatch[]
}

export interface CompetitionMatch {
  id: string
  competition_id: string
  opponent_name: string
  result: MatchResult | null
  submission_used: string | null
  match_number: number
  notes: string | null
  created_at: string
}

export const MATCH_RESULT_LABELS: Record<MatchResult, string> = {
  win_submission: 'Win by Sub',
  win_points: 'Win by Points',
  win_advantage: 'Win by Advantage',
  win_decision: 'Win by Decision',
  win_dq: 'Win by DQ',
  loss_submission: 'Loss by Sub',
  loss_points: 'Loss by Points',
  loss_advantage: 'Loss by Advantage',
  loss_decision: 'Loss by Decision',
  loss_dq: 'Loss by DQ',
  draw: 'Draw',
}

export const GI_TYPE_LABELS: Record<GiType, string> = { gi: 'Gi', nogi: 'No-Gi', both: 'Both' }
export const SESSION_TYPE_LABELS: Record<SessionType, string> = { drilling: 'Drilling', sparring: 'Sparring', open_mat: 'Open Mat', competition: 'Competition', private: 'Private' }
export const SPARRING_RESULT_LABELS: Record<SparringResult, string> = { submission: 'Submission', submitted: 'Got submitted', positional_win: 'Positional win', positional_loss: 'Positional loss', draw: 'Draw', reset: 'Reset' }

export interface GamePlan {
  id: string
  user_id: string
  name: string
  position: string | null
  notes: string | null
  sort_order: number
  created_at: string
  updated_at: string
  techniques?: GamePlanTechnique[]
}

export interface GamePlanTechnique {
  game_plan_id: string
  technique_id: string
  priority: number // 1=A-game, 2=B-game, 3=developing
  technique?: Technique
}

export interface BeltCurriculumEntry {
  id: string
  user_id: string
  technique_id: string
  belt_level: BeltRank
  completed: boolean
  completed_at: string | null
  created_at: string
}

// ----------------------
// Social types
// ----------------------

export type SocialPlatform = 'instagram' | 'x' | 'facebook' | 'youtube' | 'tiktok' | 'linkedin' | 'website'

export interface SocialLink {
  id: string
  user_id: string
  platform: SocialPlatform
  url: string
  created_at: string
}

export const SOCIAL_PLATFORM_LABELS: Record<SocialPlatform, string> = {
  instagram: 'Instagram',
  x: 'X (Twitter)',
  facebook: 'Facebook',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  linkedin: 'LinkedIn',
  website: 'Website',
}
