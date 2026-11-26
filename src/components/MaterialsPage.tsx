import { ChangeEvent, DragEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FileUp,
  Loader2,
  MessageSquareText,
  RefreshCw,
  UploadCloud,
} from 'lucide-react';
import { KnowledgeBaseRemoteDocument } from '../types/assistant';
import { AppPage } from '../types/navigation';
import { apiUrl, parseApiResponse } from '../utils/api';

interface MaterialsPageProps {
  authToken?: string | null;
  onNavigate: (page: AppPage) => void;
}

interface UploadResultState {
  status: 'uploading' | 'success' | 'error';
  fileName: string;
  fileSize: number;
  progress: number;
  message?: string;
}

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

function formatBytes(bytes?: number): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function MaterialsPage({ authToken, onNavigate }: MaterialsPageProps) {
  const [remoteConfigured, setRemoteConfigured] = useState(false);
  const [remoteDocs, setRemoteDocs] = useState<KnowledgeBaseRemoteDocument[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [docsError, setDocsError] = useState<string | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [uploadState, setUploadState] = useState<UploadResultState | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadDocuments = useCallback(async () => {
    setLoadingDocs(true);
    setDocsError(null);
    try {
      const headers: HeadersInit = authToken
        ? { Authorization: `Bearer ${authToken}` }
        : {};
      const res = await fetch(apiUrl('/api/documents'), {
        headers,
        credentials: 'include',
      });
      const result = await parseApiResponse<{
        configured?: boolean;
        documents?: KnowledgeBaseRemoteDocument[];
        error?: string;
      }>(res);

      if (!result.ok && !result.data) {
        setDocsError(
          result.errorMessage || 'Unable to load uploaded study documents right now.'
        );
        setRemoteDocs([]);
        return;
      }

      const data = result.data || {};
      setRemoteConfigured(Boolean(data.configured));
      if (data.error || (!result.ok && result.errorMessage)) {
        setDocsError(data.error || result.errorMessage);
      }
      setRemoteDocs(Array.isArray(data.documents) ? data.documents : []);
    } catch {
      setDocsError('Unable to load uploaded study documents right now.');
    } finally {
      setLoadingDocs(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const startUpload = (file: File) => {
    setValidationError(null);

    const lowerName = file.name.toLowerCase();
    const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
    if (!isPdf) {
      setValidationError('Invalid file type. Please select a PDF document (.pdf).');
      return;
    }

    if (file.size <= 0) {
      setValidationError('The selected PDF file appears to be empty.');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setValidationError('File exceeds the 15 MB upload limit. Please select a smaller PDF.');
      return;
    }

    setUploadState({
      status: 'uploading',
      fileName: file.name,
      fileSize: file.size,
      progress: 0,
    });

    const formData = new FormData();
    formData.append('file', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', apiUrl('/api/documents/upload'), true);
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    if (authToken) {
      xhr.setRequestHeader('Authorization', `Bearer ${authToken}`);
    }

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      const percent = Math.min(100, Math.round((event.loaded / event.total) * 100));
      setUploadState((prev) => (prev ? { ...prev, progress: percent } : prev));
    };

    xhr.onload = () => {
      let parsed: { message?: string; error?: string; name?: string; size?: number } | null = null;
      try {
        parsed = JSON.parse(xhr.responseText || '{}');
      } catch {
        parsed = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && parsed) {
        setUploadState({
          status: 'success',
          fileName: parsed.name || file.name,
          fileSize: parsed.size || file.size,
          progress: 100,
          message: parsed.message || 'File uploaded successfully.',
        });
        void loadDocuments();
      } else {
        const rawText = (xhr.responseText || '').trim();
        const isHtml = rawText.startsWith('<');
        const fallbackError =
          !isHtml && rawText
            ? rawText.slice(0, 180)
            : `Failed to upload file (HTTP ${xhr.status}). Please try again.`;
        setUploadState({
          status: 'error',
          fileName: file.name,
          fileSize: file.size,
          progress: 0,
          message: parsed?.error || fallbackError,
        });
      }
    };

    xhr.onerror = () => {
      setUploadState({
        status: 'error',
        fileName: file.name,
        fileSize: file.size,
        progress: 0,
        message: 'Unable to reach the upload server. Please check your connection and try again.',
      });
    };

    xhr.send(formData);
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      startUpload(file);
    }
    e.target.value = '';
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      startUpload(file);
    }
  };

  const isUploading = uploadState?.status === 'uploading';

  return (
    <div className="space-y-7">
      {/* Header Summary */}
      <section className="rounded-2xl border border-[#E6E4F4] bg-white p-7">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#4338CA]">
              PDF-Based Study Workspace
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-bold text-[#0F172A]">
              Study Materials
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
              Upload PDF, ask doubts, and revise in an efficient manner to revise quickly with
              StudyMate AI.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('assistant')}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:opacity-95 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquareText className="h-4 w-4" />
            <span>Go to Chatbot &amp; Ask Questions</span>
          </button>
        </div>
      </section>

      {/* Simple PDF Upload Card */}
      <section className="rounded-2xl border border-[#E6E4F4] bg-white p-6 sm:p-7">
        <div>
          <p className="text-xs font-medium text-[#4338CA]">Upload Study Material</p>
          <h3 className="mt-1 font-display text-lg font-semibold text-[#111836]">
            Upload PDF Notes
          </h3>
          <p className="mt-1 text-sm text-[#475569]">
            Upload your PDF file below, then open the chatbot to ask questions and revise faster.
          </p>
        </div>

        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`mt-5 rounded-2xl border-2 border-dashed p-7 text-center transition-colors ${
            isDragging
              ? 'border-[#4F46E5] bg-[#EEF2FF]/70'
              : 'border-[#D5D1EE] bg-[#FAF9FF] hover:border-[#ABA3E8]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileInputChange}
            disabled={isUploading}
            className="hidden"
            aria-label="Choose a PDF file to upload"
          />

          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white text-[#4338CA] shadow-2xs">
            <UploadCloud className="h-6 w-6" />
          </div>

          <p className="mt-3 font-display text-sm font-semibold text-[#111836] sm:text-base">
            Drag and drop your PDF file here
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Accepted format: PDF (.pdf) · Maximum size: 15 MB
          </p>

          <div className="mt-5 flex justify-center">
            <button
              type="button"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:opacity-95 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isUploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileUp className="h-4 w-4" />
              )}
              <span>{isUploading ? 'Uploading...' : 'Browse PDF File'}</span>
            </button>
          </div>
        </div>

        {validationError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {uploadState && (
          <div className="mt-4">
            {uploadState.status === 'uploading' && (
              <div className="rounded-xl border border-[#E6E4F4] bg-[#FAF9FF] p-4">
                <div className="flex items-center justify-between text-xs text-[#475569]">
                  <span className="truncate font-medium text-[#111836]">
                    Uploading {uploadState.fileName}...
                  </span>
                  <span className="font-mono tabular-nums">{uploadState.progress}%</span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E6E4F4]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#6D28D9] transition-all duration-150"
                    style={{ width: `${uploadState.progress}%` }}
                  />
                </div>
              </div>
            )}

            {uploadState.status === 'success' && (
              <div
                role="status"
                className="flex flex-col justify-between gap-4 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" />
                  <div>
                    <p className="text-sm font-semibold text-[#166534]">
                      File uploaded successfully.
                    </p>
                    <p className="mt-0.5 text-xs text-[#15803D]">
                      {uploadState.fileName}
                      {formatBytes(uploadState.fileSize)
                        ? ` (${formatBytes(uploadState.fileSize)})`
                        : ''}{' '}
                      — You can now go to the chatbot and ask questions.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('assistant')}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:opacity-95 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageSquareText className="h-3.5 w-3.5" />
                  <span>Go to Chatbot</span>
                </button>
              </div>
            )}

            {uploadState.status === 'error' && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{uploadState.message}</span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Live Knowledge Base Document List */}
      <section className="overflow-hidden rounded-2xl border border-[#E6E4F4] bg-white">
        <div className="flex items-center justify-between gap-4 border-b border-[#ECEAF8] bg-[#FAF9FF] px-6 py-4">
          <h3 className="font-display text-base font-semibold text-[#111836]">
            Study Material Library
          </h3>

          <button
            type="button"
            onClick={() => void loadDocuments()}
            disabled={loadingDocs}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFDCF4] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] transition hover:bg-[#F4F2FF] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingDocs ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {loadingDocs ? (
          <div className="flex items-center gap-2.5 p-6 text-sm text-[#64748B]">
            <Loader2 className="h-4 w-4 animate-spin text-[#4338CA]" />
            <span>Loading study documents...</span>
          </div>
        ) : remoteConfigured && remoteDocs.length > 0 ? (
          <div className="divide-y divide-[#ECEAF8]">
            {remoteDocs.map((doc) => {
              const formattedSize = formatBytes(doc.sizeBytes);
              const isReady = doc.indexingStatus === 'completed';
              return (
                <div
                  key={doc.id}
                  className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4338CA]">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="font-display text-base font-semibold text-[#111836]">
                        {doc.name}
                      </h4>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                        <span>File Type: {doc.fileType}</span>
                        {formattedSize && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{formattedSize}</span>
                          </>
                        )}
                        {typeof doc.wordCount === 'number' && doc.wordCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {doc.wordCount.toLocaleString()} words
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div
                    className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                      isReady ? 'text-[#166534]' : 'text-[#4338CA]'
                    }`}
                  >
                    {isReady ? (
                      <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                    ) : (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    <span>{isReady ? 'Ready for Questions' : doc.displayStatus}</span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div>
            {docsError && (
              <div className="bg-[#FFFBEB] px-6 py-3 text-xs text-[#92400E]">
                {docsError}
              </div>
            )}
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4338CA]">
                <FileText className="h-5 w-5" />
              </div>
              <p className="mt-3 font-display text-sm font-semibold text-[#111836]">
                No PDFs uploaded yet
              </p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-[#64748B]">
                Upload a study PDF above to see it listed here and ask questions in the AI Study
                Assistant.
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
