import dotenv from 'dotenv';
import express from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load server-side environment variables (.env.local overrides .env)
dotenv.config({ path: path.resolve(__dirname, '.env.local') });
dotenv.config({ path: path.resolve(__dirname, '.env') });

const PORT = Number(process.env.PORT) || 3000;
const MAX_PDF_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_PDF_MIMES = new Set([
  'application/pdf',
  'application/x-pdf',
  'application/acrobat',
  'applications/vnd.pdf',
  'text/pdf',
  'text/x-pdf',
  'application/octet-stream',
  'binary/octet-stream',
  '',
]);

function isValidHttpUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getDifyApiBaseUrl() {
  const raw = (process.env.DIFY_API_BASE_URL || 'https://api.dify.ai/v1').trim();
  if (!isValidHttpUrl(raw)) {
    return 'https://api.dify.ai/v1';
  }
  const clean = raw.replace(/\/+$/, '');
  return clean.endsWith('/v1') ? clean : `${clean}/v1`;
}

function getDifyDatasetId() {
  const raw = (process.env.DIFY_DATASET_ID || '').trim();
  // Support single ID or comma/space-separated list; return first valid identifier
  const parts = raw
    .split(/[\s,]+|\band\b/i)
    .map((s) => s.trim())
    .filter((s) => /^[a-zA-Z0-9_-]{8,128}$/.test(s));
  return parts[0] || '';
}

function getDifyApiKey() {
  const key = (process.env.DIFY_API_KEY || '').trim();
  if (!key || isValidHttpUrl(key)) return '';
  return key;
}

function sanitizePdfFilename(originalName) {
  const base = path.basename(originalName || 'study_material.pdf');
  const cleaned = base.replace(/[^\w.\- ()]/g, '_').trim();
  if (!cleaned) return 'study_material.pdf';
  return cleaned.toLowerCase().endsWith('.pdf') ? cleaned : `${cleaned}.pdf`;
}

function hasPdfMagicHeader(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) return false;
  return buffer.subarray(0, 1024).includes('%PDF-');
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const lowerName = (file.originalname || '').trim().toLowerCase();
    const mime = (file.mimetype || '').trim().toLowerCase();

    if (!lowerName.endsWith('.pdf') || !ALLOWED_PDF_MIMES.has(mime)) {
      cb(new Error('Only PDF files (.pdf) are allowed.'));
      return;
    }
    cb(null, true);
  },
});

async function forwardPdfToDify({ baseUrl, datasetId, apiKey, buffer, filename, indexingTechnique }) {
  const formData = new FormData();
  const metadata = {
    indexing_technique: indexingTechnique,
    process_rule: {
      mode: 'automatic',
    },
  };

  formData.append('data', JSON.stringify(metadata));
  const pdfBlob = new Blob([new Uint8Array(buffer)], { type: 'application/pdf' });
  formData.append('file', pdfBlob, filename);

  const endpoint = `${baseUrl}/datasets/${encodeURIComponent(datasetId)}/document/create-by-file`;

  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  let payload = {};
  try {
    payload = await upstream.json();
  } catch {
    // Upstream returned non-JSON body
  }

  return { upstream, payload };
}

const app = express();

app.post('/api/documents/upload', (req, res) => {
  upload.single('file')(req, res, async (uploadErr) => {
    if (uploadErr) {
      if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({
          error: 'PDF file is too large. Maximum allowed size is 15 MB.',
        });
        return;
      }
      const message =
        uploadErr instanceof Error ? uploadErr.message : 'Invalid multipart file upload request.';
      res.status(400).json({ error: message });
      return;
    }

    const apiKey = getDifyApiKey();
    const datasetId = getDifyDatasetId();

    if (!apiKey || !datasetId) {
      const missing = [];
      if (!apiKey) missing.push('DIFY_API_KEY');
      if (!datasetId) missing.push('DIFY_DATASET_ID');
      res.status(503).json({
        error: `Server is missing required Dify upload configuration: ${missing.join(', ')}.`,
      });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'No PDF file provided in the "file" field.' });
      return;
    }

    if (file.size <= 0 || !hasPdfMagicHeader(file.buffer)) {
      res.status(400).json({
        error: 'Invalid PDF file. Please upload a valid, non-empty PDF document.',
      });
      return;
    }

    const safeFilename = sanitizePdfFilename(file.originalname);
    const baseUrl = getDifyApiBaseUrl();

    try {
      let result = await forwardPdfToDify({
        baseUrl,
        datasetId,
        apiKey,
        buffer: file.buffer,
        filename: safeFilename,
        indexingTechnique: 'high_quality',
      });

      // Fallback to economy indexing if the target dataset uses economy mode
      if (!result.upstream.ok && result.upstream.status === 400) {
        const msgLower = String(result.payload?.message || '').toLowerCase();
        if (
          msgLower.includes('indexing') ||
          msgLower.includes('embedding') ||
          msgLower.includes('model') ||
          msgLower.includes('economy')
        ) {
          result = await forwardPdfToDify({
            baseUrl,
            datasetId,
            apiKey,
            buffer: file.buffer,
            filename: safeFilename,
            indexingTechnique: 'economy',
          });
        }
      }

      if (!result.upstream.ok) {
        const upstreamMessage =
          result.payload?.message || 'Failed to forward PDF document to Dify.';
        res.status(result.upstream.status >= 500 ? 502 : result.upstream.status).json({
          error: upstreamMessage,
        });
        return;
      }

      const documentId = result.payload?.document?.id || '';
      const batch = result.payload?.batch || '';

      if (!documentId || !batch) {
        res.status(502).json({
          error: 'Unexpected response from Dify while creating the document.',
        });
        return;
      }

      res.status(201).json({
        documentId,
        batch,
        datasetId,
        name: result.payload?.document?.name || safeFilename,
        size: file.size,
        indexingStatus: result.payload?.document?.indexing_status || 'waiting',
      });
    } catch {
      res.status(502).json({
        error: 'Network error while forwarding PDF to Dify API.',
      });
    }
  });
});

app.use((err, _req, res, _next) => {
  const message = err instanceof Error ? err.message : 'Internal server error.';
  if (!res.headersSent) {
    res.status(500).json({ error: message });
  }
});

export { app };

const isDirectExecution =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Express document upload server listening on http://0.0.0.0:${PORT}`);
  });
}
