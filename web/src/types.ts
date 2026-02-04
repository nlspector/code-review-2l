/**
 * Shared types for the code review web interface
 */

export interface ReviewState {
  reviewModeActive: boolean;
  currentSection: string | null;
  planFilePath: string | null;
  sessionId: string;
  lastUpdated: string;
}

export interface ChatRecord {
  id: string;
  timestamp: string;
  section: string;
  sessionId: string;
  role: 'user' | 'assistant' | 'unknown';
  content: string;
  toolCalls: string[];
}
