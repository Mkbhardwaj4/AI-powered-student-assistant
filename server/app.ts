import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');

// Load .env.local first if present, then .env (without throwing if absent on Vercel)
dotenv.config({ path: path.resolve(PROJECT_ROOT, '.env.local') });
dotenv.config({ path: path.resolve(PROJECT_ROOT, '.env') });

const MAX_PDF_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB strict upload limit
const SESSION_COOKIE_NAME = 'studymate_session';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const SESSION_SIGNING_SECRET =
  (process.env.AUTH_SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

const revokedTokenIds = new Set<string>();

// Optional REST KV persistence for serverless platforms like Vercel (KV / Upstash Redis)
const KV_REST_URL = (
  process.env.KV_REST_API_URL ||
  process.env.UPSTASH_REDIS_REST_URL ||
  ''
).trim();
const KV_REST_TOKEN = (
  process.env.KV_REST_API_TOKEN ||
  process.env.UPSTASH_REDIS_REST_TOKEN ||
  ''
).trim();
const HAS_REMOTE_KV = Boolean(KV_REST_URL && KV_REST_TOKEN);

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

export interface StoredUploadRecord {
  id: string;
  name: string;
  fileType: string;
  sizeBytes: number;
  storedFilename: string;
  ownerEmail: string;
  createdAt: number;
}

// In-memory cache synced with storage so reads stay fast and resilient
let memoryUsersCache: StoredUser[] | null = null;
let memoryUploadsCache: StoredUploadRecord[] | null = null;
let resolvedDataDir: string | null = null;

function getWritableDataDir(): string {
  if (resolvedDataDir) return resolvedDataDir;

  const isVercel = Boolean(process.env.VERCEL);
  const candidates = isVercel
    ? [path.join(os.tmpdir(), 'studymate-data')]
    : [
        path.resolve(PROJECT_ROOT, '.studymate-data'),
        path.join(os.tmpdir(), 'studymate-data'),
      ];

  for (const candidate of candidates) {
    try {
      const pdfDir = path.resolve(candidate, 'pdfs');
      fs.mkdirSync(pdfDir, { recursive: true });
      const probe = path.resolve(candidate, `.write-test-${process.pid}`);
      fs.writeFileSync(probe, 'ok');
      fs.unlinkSync(probe);
      resolvedDataDir = candidate;
      return candidate;
    } catch {
      // Try next writable location
    }
  }

  const fallback = path.join(os.tmpdir(), 'studymate-data');
  resolvedDataDir = fallback;
  return fallback;
}

function getStoragePaths() {
  const baseDir = getWritableDataDir();
  return {
    baseDir,
    pdfDir: path.resolve(baseDir, 'pdfs'),
    usersFile: path.resolve(baseDir, 'users.json'),
    uploadsFile: path.resolve(baseDir, 'uploads.json'),
  };
}

function resolveConfinedPath(baseDir: string, filename: string): string {
  const safeBase = path.resolve(baseDir);
  const target = path.resolve(safeBase, filename);
  if (!target.startsWith(safeBase + path.sep)) {
    throw new Error('Invalid storage path.');
  }
  return target;
}

function readLocalJsonStore<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJsonStore(filePath: string, data: unknown) {
  const { pdfDir } = getStoragePaths();
  fs.mkdirSync(pdfDir, { recursive: true });
  const tmpPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

async function kvGetJson<T>(key: string): Promise<T | null> {
  if (!HAS_REMOTE_KV) return null;
  try {
    const res = await fetch(`${KV_REST_URL.replace(/\/+$/, '')}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${KV_REST_TOKEN}` },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { result?: string | null };
    if (!body.result) return null;
    return JSON.parse(body.result) as T;
  } catch {
    return null;
  }
}

async function kvSetJson(key: string, value: unknown): Promise<boolean> {
  if (!HAS_REMOTE_KV) return false;
  try {
    const res = await fetch(`${KV_REST_URL.replace(/\/+$/, '')}/set/${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${KV_REST_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(JSON.stringify(value)),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function loadUsers(): Promise<StoredUser[]> {
  if (HAS_REMOTE_KV) {
    const remote = await kvGetJson<StoredUser[]>('studymate:users');
    if (Array.isArray(remote)) {
      memoryUsersCache = remote;
      return [...remote];
    }
  }
  const { usersFile } = getStoragePaths();
  const diskUsers = readLocalJsonStore<StoredUser[]>(usersFile, []);
  if (diskUsers.length > 0) {
    memoryUsersCache = diskUsers;
    return [...diskUsers];
  }
  return memoryUsersCache ? [...memoryUsersCache] : [];
}

async function saveUsers(users: StoredUser[]): Promise<void> {
  memoryUsersCache = [...users];
  if (HAS_REMOTE_KV) {
    await kvSetJson('studymate:users', users);
  }
  try {
    const { usersFile } = getStoragePaths();
    writeLocalJsonStore(usersFile, users);
  } catch {
    // Keep memory/KV copy intact even if filesystem write fails
  }
}

async function loadUploads(): Promise<StoredUploadRecord[]> {
  if (HAS_REMOTE_KV) {
    const remote = await kvGetJson<StoredUploadRecord[]>('studymate:uploads');
    if (Array.isArray(remote)) {
      memoryUploadsCache = remote;
      return [...remote];
    }
  }
  const { uploadsFile } = getStoragePaths();
  const diskUploads = readLocalJsonStore<StoredUploadRecord[]>(uploadsFile, []);
  if (diskUploads.length > 0) {
    memoryUploadsCache = diskUploads;
    return [...diskUploads];
  }
  return memoryUploadsCache ? [...memoryUploadsCache] : [];
}

async function saveUploads(records: StoredUploadRecord[]): Promise<void> {
  memoryUploadsCache = [...records];
  if (HAS_REMOTE_KV) {
    await kvSetJson('studymate:uploads', records);
  }
  try {
    const { uploadsFile } = getStoragePaths();
    writeLocalJsonStore(uploadsFile, records);
  } catch {
    // Keep memory/KV copy intact
  }
}

function normalizeInputEmail(raw: unknown): string {
  const cleaned = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (!cleaned) return 'student@studymate.ai';
  return cleaned.slice(0, 254);
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function signAuthToken(user: StoredUser): string {
  const payload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    jti: crypto.randomUUID(),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifyAuthToken(
  token: string
): { sub: string; email: string; name?: string; jti: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as {
      sub?: string;
      email?: string;
      name?: string;
      jti?: string;
      exp?: number;
    };
    if (
      !parsed.sub ||
      !parsed.email ||
      !parsed.jti ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now() ||
      revokedTokenIds.has(parsed.jti)
    ) {
      return null;
    }
    return { sub: parsed.sub, email: parsed.email, name: parsed.name, jti: parsed.jti };
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie || '';
  const result: Record<string, string> = {};
  if (!header) return result;

  for (const part of header.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function extractTokenFromRequest(req: Request): { token: string; source: 'bearer' | 'cookie' } | null {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, source: 'bearer' };
  }
  const cookies = parseCookies(req);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    return { token: cookieToken, source: 'cookie' };
  }
  return null;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || forwardedProto.includes('https');
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const https = isHttpsRequest(req);
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (https) {
    attrs.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response) {
  const https = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (https) {
    attrs.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function isSameOriginOrCustomHeader(req: Request): boolean {
  if (req.headers['x-requested-with']) return true;
  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').trim();
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function getAuthenticatedUserFromRequest(
  req: Request
): Promise<{ user: StoredUser; token: string; source: 'bearer' | 'cookie' } | null> {
  const extracted = extractTokenFromRequest(req);
  if (!extracted) return null;

  const claims = verifyAuthToken(extracted.token);
  if (!claims) return null;

  const users = await loadUsers();
  const matched = users.find((u) => u.id === claims.sub && u.email === claims.email);
  if (!matched) return null;

  return { user: matched, token: extracted.token, source: extracted.source };
}

function isAllowedCorsOrigin(req: Request, origin: string): boolean {
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;

    const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').trim();
    if (reqHost && parsed.host === reqHost) return true;

    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') return true;
    if (parsed.hostname.endsWith('.vercel.app') || parsed.hostname.endsWith('.run.app')) {
      return true;
    }

    const extraOrigins = (process.env.CORS_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return extraOrigins.includes(origin);
  } catch {
    return false;
  }
}

function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getConfiguredChatbotEmbedUrl(): string {
  const candidates = [
    process.env.DIFY_CHATBOT_URL,
    process.env.VITE_DIFY_CHATBOT_URL,
    process.env.DIFY_API_BASE_URL,
    process.env.DIFY_BASE_URL,
    process.env.DIFY_API_KEY,
  ];

  for (const candidate of candidates) {
    const trimmed = (candidate || '').trim();
    if (!trimmed || !isValidHttpUrl(trimmed)) continue;
    if (
      trimmed === (process.env.DIFY_CHATBOT_URL || '').trim() ||
      trimmed === (process.env.VITE_DIFY_CHATBOT_URL || '').trim() ||
      trimmed.includes('/chatbot/')
    ) {
      return trimmed;
    }
  }
  return '';
}

function getDifyApiBaseUrl(): string {
  const raw = (
    process.env.DIFY_API_BASE_URL ||
    process.env.DIFY_BASE_URL ||
    'https://api.dify.ai/v1'
  ).trim();

  if (!raw || raw.includes('/chatbot/')) {
    return 'https://api.dify.ai/v1';
  }

  try {
    const parsed = new URL(raw);
    if (parsed.hostname === 'cloud.dify.ai' || parsed.hostname === 'udify.app') {
      return 'https://api.dify.ai/v1';
    }
  } catch {
    return 'https://api.dify.ai/v1';
  }

  const clean = raw.replace(/\/+$/, '');
  return clean.endsWith('/v1') ? clean : `${clean}/v1`;
}

const USER_PROVIDED_DATASET_IDS = [
  '3d4b2ce8-364d-4a88-a17d-fb9b34e5d957',
  '6634c2ff-9863-4d60-9b40-12dc5998cfce',
];

function getDifyDatasetIds(): string[] {
  const raw = (
    process.env.DIFY_DATASET_ID ||
    process.env.DIFY_DATASET_IDS ||
    process.env.DATASET_ID ||
    ''
  ).trim();
  if (!raw) return USER_PROVIDED_DATASET_IDS;

  const parts = raw
    .split(/[\s,]+|\band\b/i)
    .map((s) => s.trim())
    .filter((s) => /^[a-zA-Z0-9_-]{8,128}$/.test(s));

  return parts.length > 0 ? Array.from(new Set(parts)) : USER_PROVIDED_DATASET_IDS;
}

function getDifyDatasetApiKey(): string {
  const key = (process.env.DIFY_DATASET_API_KEY || process.env.DIFY_API_KEY || '').trim();
  if (!key || isValidHttpUrl(key)) return '';
  return key;
}

function getDifyChatApiKey(): string {
  const explicitAppKey = (process.env.DIFY_APP_API_KEY || '').trim();
  if (explicitAppKey && !isValidHttpUrl(explicitAppKey)) return explicitAppKey;
  const fallbackKey = (process.env.DIFY_API_KEY || '').trim();
  if (fallbackKey && !isValidHttpUrl(fallbackKey) && !fallbackKey.startsWith('dataset-')) {
    return fallbackKey;
  }
  return '';
}

function getAssistantMode(): {
  mode: 'api' | 'embed' | 'unconfigured';
  embedUrl?: string;
  uploadConfigured: boolean;
  datasetCount: number;
} {
  const datasetIds = getDifyDatasetIds();
  const uploadConfigured = Boolean(getDifyDatasetApiKey() && datasetIds.length > 0);

  const embedUrl = getConfiguredChatbotEmbedUrl();
  if (embedUrl) {
    return { mode: 'embed', embedUrl, uploadConfigured, datasetCount: datasetIds.length };
  }

  const chatApiKey = getDifyChatApiKey();
  if (chatApiKey) {
    return { mode: 'api', uploadConfigured, datasetCount: datasetIds.length };
  }

  return { mode: 'unconfigured', uploadConfigured, datasetCount: datasetIds.length };
}

function sanitizePdfFilename(originalName: string): string {
  const base = path.basename(originalName || 'study_material.pdf');
  const cleaned = base.replace(/[^\w.\- ()]/g, '_').trim();
  if (!cleaned) return 'study_material.pdf';
  return cleaned.toLowerCase().endsWith('.pdf') ? cleaned : `${cleaned}.pdf`;
}

function isPdfMagicHeader(buffer: Buffer): boolean {
  if (!buffer || buffer.length < 5) return false;
  return buffer.subarray(0, 1024).includes('%PDF-');
}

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

const pdfUpload = multer({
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

interface ChatRequestBody {
  query?: unknown;
  conversationId?: unknown;
  responseStyle?: unknown;
  userId?: unknown;
}

interface DifyRetrieverResource {
  document_name?: string;
  segment_id?: string;
  score?: number;
  content?: string;
}

interface DifyStreamEvent {
  event?: string;
  answer?: string;
  conversation_id?: string;
  message_id?: string;
  message?: string;
  data?: {
    outputs?: {
      answer?: string;
      text?: string;
    };
  };
  metadata?: {
    retriever_resources?: DifyRetrieverResource[];
  };
}

interface DifyDocumentCreateResponse {
  document?: {
    id?: string;
    name?: string;
    indexing_status?: string;
  };
  batch?: string;
  message?: string;
}

interface DifyIndexingStatusItem {
  id?: string;
  indexing_status?: string;
  error?: string | null;
  completed_segments?: number;
  total_segments?: number;
}

interface DifyIndexingStatusResponse {
  data?: DifyIndexingStatusItem[];
  message?: string;
}

interface DifyDocumentListItem {
  id?: string;
  name?: string;
  word_count?: number;
  indexing_status?: string;
  display_status?: string;
  created_at?: number;
  data_source_detail_dict?: {
    upload_file?: {
      name?: string;
      size?: number;
      extension?: string;
    };
  };
}

function mapDifyIndexingPhase(
  status: string | undefined
): 'processing' | 'indexing' | 'ready' | 'error' {
  switch ((status || '').toLowerCase()) {
    case 'completed':
      return 'ready';
    case 'error':
    case 'paused':
      return 'error';
    case 'splitting':
    case 'indexing':
      return 'indexing';
    case 'waiting':
    case 'parsing':
    case 'cleaning':
    default:
      return 'processing';
  }
}

export function createExpressApp() {
  const app = express();
  app.set('trust proxy', 1);

  // Scoped CORS & preflight handling for /api/* routes
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin && isAllowedCorsOrigin(req, origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With'
      );
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  });

  app.use(express.json({ limit: '1mb' }));

  // Return clean JSON error if malformed JSON payload is sent
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && req.path.startsWith('/api')) {
      res.status(400).json({ error: 'Invalid JSON payload.' });
      return;
    }
    next(err);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const state = getAssistantMode();
    res.json({
      ok: true,
      connected: state.mode !== 'unconfigured',
      mode: state.mode,
      uploadConfigured: state.uploadConfigured,
      datasetCount: state.datasetCount,
    });
  });

  app.get('/api/config', (_req: Request, res: Response) => {
    const state = getAssistantMode();
    res.json(state);
  });

  // Shared workspace session resolver so entering a name creates or loads a session cleanly
  async function resolveOrCreateWorkspaceUser(body: {
    name?: unknown;
    email?: unknown;
    password?: unknown;
  }): Promise<StoredUser> {
    const rawName = typeof body.name === 'string' ? body.name.trim() : '';
    const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const nameSlug = rawName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.+|\.+$/g, '');
    const email = rawEmail
      ? normalizeInputEmail(rawEmail)
      : nameSlug
        ? `${nameSlug.slice(0, 120)}@studymate.local`
        : 'student@studymate.ai';

    const password =
      typeof body.password === 'string' && body.password.length > 0
        ? body.password.slice(0, 128)
        : 'studymate-session';
    const fallbackName = email.split('@')[0] || 'Student';
    const safeName = (rawName || fallbackName).slice(0, 80);

    const users = await loadUsers();
    const existing = users.find((u) => u.email === email);
    if (existing) {
      if (rawName && existing.name !== safeName) {
        existing.name = safeName;
        await saveUsers(users);
      }
      return existing;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(password, salt);
    const newUser: StoredUser = {
      id: `usr-${crypto.randomUUID()}`,
      name: safeName,
      email,
      salt,
      passwordHash,
      createdAt: new Date().toISOString(),
    };

    users.push(newUser);
    await saveUsers(users);
    return newUser;
  }

  // Student Sign Up
  app.post('/api/auth/signup', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as {
        name?: unknown;
        email?: unknown;
        password?: unknown;
      };

      const user = await resolveOrCreateWorkspaceUser(body);
      const token = signAuthToken(user);
      setSessionCookie(req, res, token);

      res.status(201).json({
        token,
        message: 'Successfully loaded',
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create account right now.';
      res.status(500).json({ error: msg });
    }
  });

  // Student Login
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as {
        name?: unknown;
        email?: unknown;
        password?: unknown;
      };

      const user = await resolveOrCreateWorkspaceUser(body);
      const token = signAuthToken(user);
      setSessionCookie(req, res, token);

      res.json({
        token,
        message: 'Successfully loaded',
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      res.status(500).json({ error: msg });
    }
  });

  // Verify active authenticated session (supports Bearer token or HttpOnly session cookie)
  app.get('/api/auth/me', async (req: Request, res: Response) => {
    try {
      const auth = await getAuthenticatedUserFromRequest(req);
      if (!auth) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      res.json({
        token: auth.token,
        user: {
          id: auth.user.id,
          name: auth.user.name,
          email: auth.user.email,
          createdAt: auth.user.createdAt,
        },
      });
    } catch {
      res.status(500).json({ error: 'Unable to verify session.' });
    }
  });

  // Revoke active session token and clear cookie on logout
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const extracted = extractTokenFromRequest(req);
    if (extracted?.source === 'cookie' && !isSameOriginOrCustomHeader(req)) {
      res.status(403).json({ error: 'Cross-site logout request rejected.' });
      return;
    }

    if (extracted?.token) {
      const claims = verifyAuthToken(extracted.token);
      if (claims?.jti) {
        revokedTokenIds.add(claims.jti);
      }
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // List documents currently stored across Knowledge Base datasets and local uploads
  app.get('/api/documents', async (req: Request, res: Response) => {
    const apiKey = getDifyDatasetApiKey();
    const datasetIds = getDifyDatasetIds();
    const auth = await getAuthenticatedUserFromRequest(req);
    const allLocalUploads = await loadUploads();

    const visibleLocalUploads = allLocalUploads
      .filter((item) =>
        auth
          ? item.ownerEmail === auth.user.email || item.ownerEmail === 'shared'
          : item.ownerEmail === 'shared'
      )
      .map((item) => ({
        id: item.id,
        name: item.name,
        fileType: item.fileType,
        sizeBytes: item.sizeBytes,
        indexingStatus: 'completed',
        displayStatus: 'Uploaded',
        createdAt: Math.floor(item.createdAt / 1000),
      }));

    if (!apiKey || datasetIds.length === 0) {
      res.json({
        configured: visibleLocalUploads.length > 0,
        documents: visibleLocalUploads,
      });
      return;
    }

    try {
      const results = await Promise.all(
        datasetIds.map(async (dsId) => {
          const endpoint = `${getDifyApiBaseUrl()}/datasets/${encodeURIComponent(dsId)}/documents?page=1&limit=50`;
          const upstream = await fetch(endpoint, {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${apiKey}`,
            },
          });
          if (!upstream.ok) {
            return { ok: false, docs: [] as DifyDocumentListItem[] };
          }
          const payload = (await upstream.json()) as { data?: DifyDocumentListItem[] };
          return { ok: true, docs: payload.data || [] };
        })
      );

      const allFailed = results.every((r) => !r.ok);
      if (allFailed) {
        res.status(502).json({
          configured: true,
          error: 'Unable to fetch documents from the Knowledge Base. Verify your Dataset API key.',
          documents: visibleLocalUploads,
        });
        return;
      }

      const seenIds = new Set<string>();
      const remoteDocs = results
        .flatMap((r) => r.docs)
        .filter((doc) => {
          if (!doc.id || seenIds.has(doc.id)) return false;
          seenIds.add(doc.id);
          return true;
        })
        .map((doc) => ({
          id: doc.id || '',
          name: doc.name || doc.data_source_detail_dict?.upload_file?.name || 'Study Document',
          fileType: (doc.data_source_detail_dict?.upload_file?.extension || 'pdf').toUpperCase(),
          sizeBytes: doc.data_source_detail_dict?.upload_file?.size,
          wordCount: doc.word_count,
          indexingStatus: doc.indexing_status || 'completed',
          displayStatus: doc.display_status || doc.indexing_status || 'available',
          createdAt: doc.created_at,
        }));

      res.json({
        configured: true,
        documents: [...visibleLocalUploads, ...remoteDocs],
      });
    } catch {
      res.status(502).json({
        configured: true,
        error: 'Network error while retrieving Knowledge Base documents.',
        documents: visibleLocalUploads,
      });
    }
  });

  // Upload a student PDF
  app.post('/api/documents/upload', (req: Request, res: Response) => {
    pdfUpload.single('file')(req, res, async (uploadErr: unknown) => {
      if (uploadErr) {
        if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            error: 'PDF file is too large. Maximum allowed size is 15 MB.',
          });
          return;
        }
        const msg =
          uploadErr instanceof Error ? uploadErr.message : 'Invalid file upload request.';
        res.status(400).json({ error: msg });
        return;
      }

      const apiKey = getDifyDatasetApiKey();
      const datasetIds = getDifyDatasetIds();
      const auth = await getAuthenticatedUserFromRequest(req);

      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select a PDF file to upload.' });
        return;
      }

      if (file.size <= 0 || !isPdfMagicHeader(file.buffer)) {
        res.status(400).json({
          error: 'Invalid PDF file. Please upload a valid, non-empty PDF document.',
        });
        return;
      }

      const safeFilename = sanitizePdfFilename(file.originalname);

      const saveLocalUploadRecord = async () => {
        const storedFilename = `${crypto.randomUUID()}.pdf`;
        try {
          const { pdfDir } = getStoragePaths();
          fs.mkdirSync(pdfDir, { recursive: true });
          const targetPath = resolveConfinedPath(pdfDir, storedFilename);
          fs.writeFileSync(targetPath, file.buffer, { mode: 0o600 });
        } catch {
          // Even if temp file storage is unavailable, keep metadata record
        }

        const docId = `local-${crypto.randomUUID()}`;
        const records = await loadUploads();
        records.unshift({
          id: docId,
          name: safeFilename,
          fileType: 'PDF',
          sizeBytes: file.size,
          storedFilename,
          ownerEmail: auth ? auth.user.email : 'shared',
          createdAt: Date.now(),
        });
        await saveUploads(records);
        return docId;
      };

      if (!apiKey || datasetIds.length === 0) {
        const localDocId = await saveLocalUploadRecord();
        res.status(201).json({
          ok: true,
          documentId: localDocId,
          name: safeFilename,
          size: file.size,
          indexingStatus: 'completed',
          phase: 'ready',
          syncedToKnowledgeBase: false,
          message: 'File uploaded successfully.',
        });
        return;
      }

      const requestedDataset =
        typeof req.body?.datasetId === 'string' ? req.body.datasetId.trim() : '';
      const candidateDatasets =
        requestedDataset && datasetIds.includes(requestedDataset)
          ? [requestedDataset]
          : datasetIds;

      const attemptDatasetUpload = async (
        dsId: string,
        indexingTechnique: 'high_quality' | 'economy'
      ) => {
        const formData = new FormData();
        const indexingConfig = {
          indexing_technique: indexingTechnique,
          process_rule: {
            mode: 'automatic',
          },
        };
        formData.append('data', JSON.stringify(indexingConfig));
        const pdfBlob = new Blob([new Uint8Array(file.buffer)], { type: 'application/pdf' });
        formData.append('file', pdfBlob, safeFilename);

        const endpoint = `${getDifyApiBaseUrl()}/datasets/${encodeURIComponent(dsId)}/document/create-by-file`;
        const upstream = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
          },
          body: formData,
        });

        let responseJson: DifyDocumentCreateResponse = {};
        try {
          responseJson = (await upstream.json()) as DifyDocumentCreateResponse;
        } catch {
          // Non-JSON response handled below
        }

        return { upstream, responseJson, datasetId: dsId };
      };

      try {
        let finalResult: {
          upstream: globalThis.Response;
          responseJson: DifyDocumentCreateResponse;
          datasetId: string;
        } | null = null;

        for (const dsId of candidateDatasets) {
          let result = await attemptDatasetUpload(dsId, 'high_quality');

          if (!result.upstream.ok && result.upstream.status === 400) {
            const msgLower = (result.responseJson?.message || '').toLowerCase();
            if (
              msgLower.includes('indexing') ||
              msgLower.includes('embedding') ||
              msgLower.includes('model') ||
              msgLower.includes('economy')
            ) {
              result = await attemptDatasetUpload(dsId, 'economy');
            }
          }

          finalResult = result;

          if (result.upstream.ok) {
            break;
          }

          if (result.upstream.status !== 404) {
            break;
          }
        }

        if (!finalResult || !finalResult.upstream.ok) {
          const status = finalResult?.upstream.status ?? 502;
          const upstreamMessage =
            finalResult?.responseJson?.message ||
            'Failed to upload document to the Knowledge Base.';
          res.status(status >= 500 ? 502 : status).json({
            error: upstreamMessage,
          });
          return;
        }

        const documentId = finalResult.responseJson.document?.id || '';
        const batch = finalResult.responseJson.batch || '';

        if (!documentId || !batch) {
          res.status(502).json({
            error: 'Unexpected response from Knowledge Base while registering the document.',
          });
          return;
        }

        res.status(201).json({
          ok: true,
          documentId,
          batch,
          datasetId: finalResult.datasetId,
          name: finalResult.responseJson.document?.name || safeFilename,
          size: file.size,
          indexingStatus: finalResult.responseJson.document?.indexing_status || 'waiting',
          phase: mapDifyIndexingPhase(finalResult.responseJson.document?.indexing_status),
          syncedToKnowledgeBase: true,
          message: 'File uploaded successfully.',
        });
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Network error forwarding PDF to the Knowledge Base.';
        res.status(502).json({ error: msg });
      }
    });
  });

  // Check real document indexing status using the Dify indexing-status API
  app.get('/api/documents/indexing-status/:batch', async (req: Request, res: Response) => {
    const rawBatch = req.params.batch;
    const batch = typeof rawBatch === 'string' ? rawBatch.trim() : '';
    if (!batch || !/^[a-zA-Z0-9_-]{1,128}$/.test(batch)) {
      res.status(400).json({ error: 'Invalid indexing batch identifier.' });
      return;
    }

    const apiKey = getDifyDatasetApiKey();
    const datasetIds = getDifyDatasetIds();

    if (!apiKey || datasetIds.length === 0) {
      res.status(503).json({
        error: 'Knowledge Base indexing check is not configured on the server.',
      });
      return;
    }

    const queryDataset =
      typeof req.query.datasetId === 'string' ? req.query.datasetId.trim() : '';
    const orderedDatasets =
      queryDataset && datasetIds.includes(queryDataset)
        ? [queryDataset, ...datasetIds.filter((id) => id !== queryDataset)]
        : datasetIds;

    try {
      let lastStatus = 502;
      let lastError = 'Unable to check document indexing status.';

      for (const dsId of orderedDatasets) {
        const endpoint = `${getDifyApiBaseUrl()}/datasets/${encodeURIComponent(dsId)}/documents/${encodeURIComponent(batch)}/indexing-status`;
        const upstream = await fetch(endpoint, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${apiKey}`,
          },
        });

        let payload: DifyIndexingStatusResponse = {};
        try {
          payload = (await upstream.json()) as DifyIndexingStatusResponse;
        } catch {
          // Non-JSON handled below
        }

        if (upstream.ok) {
          const items = payload.data || [];
          const first = items[0];
          const rawStatus = first?.indexing_status || 'waiting';
          const phase = mapDifyIndexingPhase(rawStatus);

          res.json({
            batch,
            datasetId: dsId,
            indexingStatus: rawStatus,
            phase,
            completedSegments: first?.completed_segments ?? 0,
            totalSegments: first?.total_segments ?? 0,
            error: first?.error || null,
          });
          return;
        }

        lastStatus = upstream.status;
        lastError = payload?.message || lastError;
        if (upstream.status !== 404) {
          break;
        }
      }

      res.status(lastStatus >= 500 ? 502 : lastStatus).json({
        error: lastError,
      });
    } catch {
      res.status(502).json({
        error: 'Network error checking Knowledge Base indexing status.',
      });
    }
  });

  // Secure server-side proxy to the connected RAG chat API (used when in API chat mode)
  app.post('/api/chat', async (req: Request, res: Response) => {
    const apiKey = getDifyChatApiKey();
    if (!apiKey) {
      res.status(503).json({
        error:
          'The Knowledge Engine chat API is not connected yet because server credentials have not been configured.',
      });
      return;
    }

    const body = (req.body || {}) as ChatRequestBody;
    const rawQuery = typeof body.query === 'string' ? body.query.trim() : '';
    if (!rawQuery) {
      res.status(400).json({ error: 'Please enter a study question before sending.' });
      return;
    }
    if (rawQuery.length > 4000) {
      res.status(400).json({ error: 'Question is too long. Please keep it under 4,000 characters.' });
      return;
    }

    const conversationId =
      typeof body.conversationId === 'string' ? body.conversationId.trim() : '';
    const userId =
      typeof body.userId === 'string' && body.userId.trim()
        ? body.userId.trim().slice(0, 64)
        : 'studymate-student';
    const responseStyle =
      typeof body.responseStyle === 'string' ? body.responseStyle.trim() : 'balanced';

    let finalQuery = rawQuery;
    if (responseStyle === 'simple') {
      finalQuery = `${rawQuery}\n\n(Please explain in simple, beginner-friendly language with clear examples.)`;
    } else if (responseStyle === 'exam') {
      finalQuery = `${rawQuery}\n\n(Please structure this concisely for university exam preparation with key points.)`;
    }

    const endpoint = `${getDifyApiBaseUrl()}/chat-messages`;

    try {
      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          inputs: {},
          query: finalQuery,
          response_mode: 'streaming',
          conversation_id: conversationId || '',
          user: userId,
        }),
      });

      if (!upstream.ok) {
        let detail = `Knowledge Engine returned HTTP ${upstream.status}.`;
        try {
          const rawErr = await upstream.text();
          if (rawErr) {
            try {
              const errJson = JSON.parse(rawErr) as { message?: string; code?: string };
              detail = errJson.message || errJson.code || detail;
            } catch {
              const isHtml = /^\s*</.test(rawErr);
              if (!isHtml) {
                detail = `${detail} (${rawErr.slice(0, 120).replace(/\s+/g, ' ')})`;
              }
            }
          }
        } catch {
          // Ignore body read error
        }
        res.status(upstream.status >= 500 ? 502 : upstream.status).json({
          error: detail,
        });
        return;
      }

      const contentType = upstream.headers.get('content-type') || '';

      if (contentType.includes('application/json')) {
        const data = (await upstream.json()) as DifyStreamEvent;
        res.json({
          answer: data.answer || '',
          conversationId: data.conversation_id || conversationId,
          messageId: data.message_id || '',
          sources:
            data.metadata?.retriever_resources?.map((r) => ({
              documentName: r.document_name || 'Study Material',
              score: typeof r.score === 'number' ? r.score : undefined,
              excerpt: r.content ? r.content.slice(0, 220) : undefined,
            })) || [],
        });
        return;
      }

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');

      if (!upstream.body) {
        res.write(`data: ${JSON.stringify({ type: 'error', message: 'Empty response stream.' })}\n\n`);
        res.end();
        return;
      }

      const reader = upstream.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let sentAnyText = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;

          try {
            const parsed = JSON.parse(payload) as DifyStreamEvent;
            if (parsed.event === 'message' || parsed.event === 'agent_message') {
              if (parsed.answer) sentAnyText = true;
              res.write(
                `data: ${JSON.stringify({
                  type: 'chunk',
                  text: parsed.answer || '',
                  conversationId: parsed.conversation_id || conversationId,
                  messageId: parsed.message_id || '',
                })}\n\n`
              );
            } else if (parsed.event === 'message_replace' && parsed.answer) {
              sentAnyText = true;
              res.write(
                `data: ${JSON.stringify({
                  type: 'replace',
                  text: parsed.answer,
                  conversationId: parsed.conversation_id || conversationId,
                  messageId: parsed.message_id || '',
                })}\n\n`
              );
            } else if (parsed.event === 'workflow_finished' && !sentAnyText) {
              const fallbackText =
                parsed.data?.outputs?.answer || parsed.data?.outputs?.text || '';
              if (fallbackText) {
                sentAnyText = true;
                res.write(
                  `data: ${JSON.stringify({
                    type: 'chunk',
                    text: fallbackText,
                    conversationId: parsed.conversation_id || conversationId,
                    messageId: parsed.message_id || '',
                  })}\n\n`
                );
              }
            } else if (parsed.event === 'message_end') {
              const sources =
                parsed.metadata?.retriever_resources?.map((r) => ({
                  documentName: r.document_name || 'Study Material',
                  score: typeof r.score === 'number' ? r.score : undefined,
                  excerpt: r.content ? r.content.slice(0, 220) : undefined,
                })) || [];
              res.write(
                `data: ${JSON.stringify({
                  type: 'done',
                  conversationId: parsed.conversation_id || conversationId,
                  messageId: parsed.message_id || '',
                  sources,
                })}\n\n`
              );
            } else if (parsed.event === 'error') {
              res.write(
                `data: ${JSON.stringify({
                  type: 'error',
                  message: parsed.message || 'An error occurred while generating the answer.',
                })}\n\n`
              );
            }
          } catch {
            // Skip malformed SSE lines
          }
        }
      }

      res.write(`data: ${JSON.stringify({ type: 'end' })}\n\n`);
      res.end();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Network error connecting to knowledge engine.';
      if (!res.headersSent) {
        res.status(502).json({ error: msg });
      } else {
        res.write(`data: ${JSON.stringify({ type: 'error', message: msg })}\n\n`);
        res.end();
      }
    }
  });

  // Always return JSON 404 for unmatched /api/* routes instead of HTML fallback
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler fallback so unexpected middleware errors stay safe JSON
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error.';
    if (!res.headersSent) {
      res.status(500).json({ error: message });
    }
  });

  return app;
}
