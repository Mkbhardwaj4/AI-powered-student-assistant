export interface SuggestedPromptItem {
  id: string;
  prompt: string;
  category: string;
}

export const ASSISTANT_WELCOME_MESSAGE =
  "Hello! I'm your StudyMate AI assistant. Ask me anything about your uploaded study materials. I'll help you understand concepts in simple language.";

export const ASSISTANT_SUGGESTED_PROMPTS: SuggestedPromptItem[] = [
  {
    id: 'simple',
    prompt: 'Explain a topic in simple words.',
    category: 'Concept Clarity',
  },
  {
    id: 'summarize',
    prompt: 'Summarize my study notes.',
    category: 'Revision',
  },
  {
    id: 'example',
    prompt: 'Give an example of this concept.',
    category: 'Applied Learning',
  },
  {
    id: 'compare',
    prompt: 'Compare two concepts.',
    category: 'Analytical',
  },
  {
    id: 'exam',
    prompt: 'Help me prepare for my examination.',
    category: 'Exam Prep',
  },
];

export const DASHBOARD_SUGGESTED_QUESTIONS: string[] = [
  'Summarize the key concepts from my uploaded PDF study material.',
  'Explain a difficult topic from my study notes in simple words.',
  'Compare two important concepts from my study notes with examples.',
  'List high-yield revision points and definitions for quick exam review.',
  'Generate practice questions based on my uploaded study materials.',
];
