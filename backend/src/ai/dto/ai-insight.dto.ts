export interface AiRecommendation {
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
}

export interface AiTechniqueSuggestion {
  name: string;
  reason: string;
  drill?: string;
}

export interface AiInsightResponse {
  summary: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: AiRecommendation[];
  technique_suggestions: AiTechniqueSuggestion[];
  weekly_focus: string;
  motivation: string;
}
