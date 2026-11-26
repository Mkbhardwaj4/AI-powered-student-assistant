import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AssistantConfigState,
  ResponseStylePreference,
  StudyPreferences,
} from '../types/assistant';
import { AppPage } from '../types/navigation';

interface SettingsPageProps {
  config: AssistantConfigState;
  preferences: StudyPreferences;
  onSavePreferences: (prefs: StudyPreferences) => void;
  onResetPreferences: () => void;
  onNavigate: (page: AppPage) => void;
}

const STYLE_OPTIONS: {
  id: ResponseStylePreference;
  label: string;
  description: string;
}[] = [
  {
    id: 'balanced',
    label: 'Balanced Academic',
    description: 'Standard explanation grounded directly in your uploaded study notes.',
  },
  {
    id: 'simple',
    label: 'Simple & Beginner-Friendly',
    description: 'Uses everyday language and step-by-step analogies for difficult topics.',
  },
  {
    id: 'exam',
    label: 'Exam-Focused Summary',
    description: 'Structures answers into concise key points suitable for exam revision.',
  },
];

export function SettingsPage({
  config,
  preferences,
  onSavePreferences,
  onResetPreferences,
  onNavigate,
}: SettingsPageProps) {
  const [responseStyle, setResponseStyle] = useState<ResponseStylePreference>(
    preferences.responseStyle
  );
  const [subjectFocus, setSubjectFocus] = useState(preferences.subjectFocus);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setResponseStyle(preferences.responseStyle);
    setSubjectFocus(preferences.subjectFocus);
  }, [preferences.responseStyle, preferences.subjectFocus]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSavePreferences({
      responseStyle,
      subjectFocus: subjectFocus.trim() || 'All Uploaded Study Materials',
    });
    setSavedNotice('Study preferences saved for this session.');
  };

  const handleReset = () => {
    onResetPreferences();
    setResponseStyle('balanced');
    setSubjectFocus('All Uploaded Study Materials');
    setSavedNotice('Preferences reset to defaults.');
  };

  return (
    <div className="space-y-7">
      {/* Study Assistant Preferences */}
      <section className="rounded-2xl border border-[#E6E4F4] bg-white p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4338CA]">
              <SlidersHorizontal className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#0F172A]">
                Study Assistant Preferences
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-[#475569]">
                Customize how the AI Study Assistant structures explanations when answering
                questions from your notes.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          <div>
            <p className="text-sm font-medium text-[#111836]">Explanation Style</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {STYLE_OPTIONS.map((opt) => {
                const selected = responseStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setResponseStyle(opt.id);
                      setSavedNotice(null);
                    }}
                    className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                      selected
                        ? 'border-[#4F46E5] bg-[#F4F2FF]'
                        : 'border-[#E6E4F4] bg-[#FAF9FF] hover:border-[#CFCBF0]'
                    }`}
                  >
                    <p className="font-display text-sm font-semibold text-[#111836]">
                      {opt.label}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
                      {opt.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="subject-focus"
              className="block text-sm font-medium text-[#111836]"
            >
              Active Subject Focus
            </label>
            <select
              id="subject-focus"
              value={subjectFocus}
              onChange={(e) => {
                setSubjectFocus(e.target.value);
                setSavedNotice(null);
              }}
              className="mt-2 w-full max-w-md rounded-xl border border-[#D8D5EE] bg-[#FAF9FF] px-4 py-2.5 text-sm text-[#111836] focus:border-[#4F46E5] focus:bg-white focus:outline-none"
            >
              <option value="All Uploaded Study Materials">
                All Uploaded Study Materials
              </option>
              <option value="Lecture Notes & Textbooks">
                Lecture Notes &amp; Textbooks
              </option>
              <option value="Exam Revision Guides">
                Exam Revision Guides
              </option>
            </select>
          </div>

          {savedNotice && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-2.5 text-sm text-[#166534]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:opacity-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>Save Preferences</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 rounded-xl border border-[#DFDCF4] bg-white px-4 py-2.5 text-sm font-medium text-[#334155] transition hover:bg-[#FAF9FF] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset Defaults</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#DFDCF4] bg-white px-4 py-2.5 text-sm font-medium text-[#111836] transition hover:bg-[#FAF9FF] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Open AI Study Assistant</span>
            </button>
          </div>
        </form>
      </section>

      {/* Backend Connection Status (Read-Only, No Secrets or Vendor Names) */}
      <section className="rounded-2xl border border-[#E6E4F4] bg-white p-7">
        <h3 className="font-display text-base font-semibold text-[#111836]">
          Knowledge Engine Connection
        </h3>
        <div className="mt-4 space-y-4">
          <div className="flex items-start gap-3">
            {config.mode === 'api' || config.mode === 'embed' ? (
              <>
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" />
                <div>
                  <p className="text-sm font-medium text-[#166534]">
                    Study Assistant Connected
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                    Student questions are connected securely to the StudyMate AI assistant for your
                    uploaded study materials.
                  </p>
                </div>
              </>
            ) : config.mode === 'loading' ? (
              <p className="text-sm text-[#64748B]">Checking backend connection...</p>
            ) : (
              <>
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
                <div>
                  <p className="text-sm font-medium text-[#92400E]">
                    Study Assistant Awaiting Server Configuration
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                    Configure the backend assistant credentials in your server environment variables
                    to enable live answers.
                  </p>
                </div>
              </>
            )}
          </div>

        </div>
      </section>
    </div>
  );
}
