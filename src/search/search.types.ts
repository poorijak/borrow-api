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
  equipmentId: string | null;
}

export interface SearchPlan {
  intent: 'SEARCH' | 'COMPARE' | 'CLARIFY' | 'TOOLS';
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
