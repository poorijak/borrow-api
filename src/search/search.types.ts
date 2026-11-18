export interface ChatHistoryMessage {
  role: 'USER' | 'ASSISTANT';
  content: string;
}

export interface SearchMatch {
  chunkId: string;
  documentId: string;
  filename: string;
  content: string;
  pageStart: number;
  pageEnd: number;
  score: number;
}

export interface SearchPlan {
  intent: 'SEARCH' | 'COMPARE' | 'CLARIFY';
  devices: string[];
  rewrittenQuestion: string;
  topics: string[];
  clarificationQuestion: string | null;
  historySummary: string;
}

export interface Comparison {
  devices: string[];
  topics: string[];
  groups: { device: string; matches: SearchMatch[] }[];
}
