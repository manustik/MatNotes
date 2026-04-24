export interface AreaTrained {
  category: string;
  count: number;
}

export interface SparringRecord {
  wins: number;
  losses: number;
  draws: number;
}

export interface WeeklySummaryResponse {
  period: string;
  sessions_count: number;
  total_duration_minutes: number;
  highlights: string[];
  areas_trained: AreaTrained[];
  sparring_record: SparringRecord;
  progress_notes: string;
  next_week_plan: string;
  coach_message: string;
}
