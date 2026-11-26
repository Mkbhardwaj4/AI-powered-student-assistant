export type AssistantBackendMode = 'api' | 'embed' | 'unconfigured' | 'loading';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
}

export interface AssistantConfigState {
  mode: AssistantBackendMode;
  embedUrl?: string;
  uploadConfigured?: boolean;
}

export interface RetrievedSource {
  documentName: string;
  score?: number;
  excerpt?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  sources?: RetrievedSource[];
  isError?: boolean;
}

export type ResponseStylePreference = 'balanced' | 'simple' | 'exam';

export interface StudyPreferences {
  responseStyle: ResponseStylePreference;
  subjectFocus: string;
}

export interface KnowledgeBaseRemoteDocument {
  id: string;
  name: string;
  fileType: string;
  sizeBytes?: number;
  wordCount?: number;
  indexingStatus: string;
  displayStatus: string;
  createdAt?: number;
}
