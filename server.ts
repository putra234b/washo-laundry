import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  BOOTSTRAP_SUPER_ADMIN_EMAIL,
  calculateOrderQuote,
  DEFAULT_SERVICES_CATALOG,
  FREE_DELIVERY_THRESHOLD_IDR,
  FULFILLMENT_METHODS,
  isValidWhatsapp,
  normalizeWhatsapp,
  PICKUP_WINDOWS,
  SERVICE_TIERS,
  STANDARD_DELIVERY_FEE_IDR,
  TAX_RATE_IDR,
  VALIDATION_LIMITS,
  VALIDATION_PATTERNS,
  type CatalogService,
} from './shared/domain.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadFirebaseProjectId(): string | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as { projectId?: string };
    if (!parsed.projectId || parsed.projectId === 'remixed-project-id') return null;
    return parsed.projectId;
  } catch {
    return null;
  }
}

const firebaseProjectId = loadFirebaseProjectId();
const adminApp =
  firebaseProjectId !== null
    ? getApps().length
      ? getApp()
      : initializeApp({ projectId: firebaseProjectId })
    : null;

interface RateBucket {
  timestamps: number[];
}
const rateBuckets = new Map<string, RateBucket>();

function consumeRateLimit(key: string, maxRequests: number, windowMs: number): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const bucket = rateBuckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    return { allowed: false, retryAfterSec };
  }

  bucket.timestamps.push(now);
  rateBuckets.set(key, bucket);

  if (rateBuckets.size > 5000) {
    for (const [k, b] of rateBuckets.entries()) {
      if (b.timestamps.every((t) => now - t >= windowMs)) {
        rateBuckets.delete(k);
      }
    }
  }

  return { allowed: true, retryAfterSec: 0 };
}

function createRateLimiter(bucketName: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const check = consumeRateLimit(`${bucketName}:${ip}`, maxRequests, windowMs);
    if (!check.allowed) {
      res.setHeader('Retry-After', String(check.retryAfterSec));
      res.status(429).json({
        error: 'Terlalu banyak permintaan. Silakan tunggu beberapa saat sebelum mencoba lagi.',
      });
      return;
    }
    next();
  };
}

const QuoteRequestSchema = z.object({
  items: z
    .array(
      z.object({
        serviceId: z.string().min(2).max(64).regex(VALIDATION_PATTERNS.id),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1)
    .max(VALIDATION_LIMITS.maxOrderLineItems),
  serviceTier: z.enum(SERVICE_TIERS),
  fulfillmentMethod: z.enum(FULFILLMENT_METHODS).optional().default('antar_jemput'),
  pickupDate: z.string().regex(VALIDATION_PATTERNS.date),
  pickupWindow: z.enum(PICKUP_WINDOWS).optional(),
  promoCode: z.string().max(VALIDATION_LIMITS.promoMax).optional().default(''),
  servicesOverride: z
    .array(
      z.object({
        id: z.string().min(2).max(64).regex(VALIDATION_PATTERNS.id),
        name: z.string().min(2).max(VALIDATION_LIMITS.serviceNameMax),
        category: z.enum(['wash_fold', 'dry_clean', 'footwear_leather', 'home_linens', 'commercial']),
        description: z.string().min(10).max(VALIDATION_LIMITS.serviceDescMax),
        unitLabel: z.string().min(2).max(VALIDATION_LIMITS.serviceUnitMax),
        priceCents: z.number().int().min(100).max(10000000),
        turnaroundHours: z.number().int().min(4).max(240),
        active: z.boolean(),
        sortOrder: z.number().int().min(0).max(1000),
      })
    )
    .max(30)
    .optional(),
});

const PostalCheckSchema = z.object({
  postalCode: z.string().trim().min(2).max(24).regex(VALIDATION_PATTERNS.postalCode),
});

const LookupGuardSchema = z.object({
  orderCode: z.string().trim().min(6).max(32),
  whatsapp: z.string().trim().min(5).max(32),
});

const AdminAuthSchema = z.object({
  username: z
    .string()
    .trim()
    .min(VALIDATION_LIMITS.adminUsernameMin)
    .max(VALIDATION_LIMITS.adminUsernameMax)
    .regex(VALIDATION_PATTERNS.adminUsername),
  password: z
    .string()
    .min(VALIDATION_LIMITS.adminPasswordMin)
    .max(VALIDATION_LIMITS.adminPasswordMax),
});

const AdminUpdateCredentialsSchema = z.object({
  currentPassword: z
    .string()
    .min(1)
    .max(VALIDATION_LIMITS.adminPasswordMax),
  newUsername: z
    .string()
    .trim()
    .min(VALIDATION_LIMITS.adminUsernameMin)
    .max(VALIDATION_LIMITS.adminUsernameMax)
    .regex(VALIDATION_PATTERNS.adminUsername),
  newPassword: z
    .string()
    .max(VALIDATION_LIMITS.adminPasswordMax)
    .optional()
    .default(''),
});

const AdminHydrateSchema = z.object({
  username: z
    .string()
    .trim()
    .min(VALIDATION_LIMITS.adminUsernameMin)
    .max(VALIDATION_LIMITS.adminUsernameMax)
    .regex(VALIDATION_PATTERNS.adminUsername),
  salt: z.string().regex(/^[a-f0-9]{32}$/),
  hash: z.string().regex(/^[a-f0-9]{128}$/),
});

interface AdminCredentialStore {
  username: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

const ADMIN_SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
let claimedAdminCred: AdminCredentialStore | null = null;
let adminCredVersion = 1;
const revokedAdminTokenIds = new Set<string>();

function getEnvAdminCredentials(): { username: string; password: string } | null {
  const username = process.env.ADMIN_USERNAME?.trim() ?? '';
  const password = process.env.ADMIN_PASSWORD ?? '';
  if (!username || !password) return null;
  return { username, password };
}

function hashAdminPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyAdminPasswordHash(password: string, saltHex: string, expectedHashHex: string): boolean {
  const derived = crypto.scryptSync(password, saltHex, 64);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function issueAdminSessionToken(username: string): string {
  const payload = {
    sub: 'admin',
    username,
    ver: adminCredVersion,
    jti: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + 12 * 3600 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', ADMIN_SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyAdminSessionToken(
  token: string
): { username: string; jti: string; ver: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', ADMIN_SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  if (!timingSafeStringEqual(sig, expectedSig)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as {
      sub?: string;
      username?: string;
      ver?: number;
      jti?: string;
      exp?: number;
    };
    if (decoded.sub !== 'admin' || !decoded.username || !decoded.jti) return null;
    if (typeof decoded.exp !== 'number' || decoded.exp < Date.now()) return null;
    if (decoded.ver !== adminCredVersion) return null;
    if (revokedAdminTokenIds.has(decoded.jti)) return null;
    return { username: decoded.username, jti: decoded.jti, ver: decoded.ver };
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string {
  const authHeader = req.headers.authorization ?? '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

function isDateWithinBookingHorizon(dateStr: string): boolean {
  const parsed = new Date(`${dateStr}T00:00:00+07:00`);
  if (Number.isNaN(parsed.getTime())) return false;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const maxDate = new Date(today.getTime() + 45 * 24 * 3600 * 1000);
  return (
    parsed.getTime() >= today.getTime() - 24 * 3600 * 1000 &&
    parsed.getTime() <= maxDate.getTime()
  );
}

async function startServer(): Promise<void> {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    next();
  });

  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'washo-laundry-platform',
      timezone: 'Asia/Jakarta',
      currency: 'IDR',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/catalog', createRateLimiter('catalog', 60, 60_000), (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json({
      services: DEFAULT_SERVICES_CATALOG,
      pickupWindows: PICKUP_WINDOWS,
      serviceTiers: SERVICE_TIERS,
      freeDeliveryThresholdIdr: FREE_DELIVERY_THRESHOLD_IDR,
      standardDeliveryFeeIdr: STANDARD_DELIVERY_FEE_IDR,
      taxRate: TAX_RATE_IDR,
      currency: 'IDR',
    });
  });

  app.get('/api/service-areas/check', createRateLimiter('postal', 40, 60_000), (req, res) => {
    const parsed = PostalCheckSchema.safeParse({ postalCode: String(req.query.postalCode ?? '') });
    if (!parsed.success) {
      res.status(400).json({ error: 'Masukkan kode pos yang valid (2-24 karakter).' });
      return;
    }

    const code = parsed.data.postalCode.toUpperCase();
    const firstChar = code[0] ?? '1';
    const hubMap: Record<string, { hub: string; sameDayCutoff: string }> = {
      '1': { hub: 'Atelier Pusat Menteng & Senopati', sameDayCutoff: '11:00 WIB' },
      '2': { hub: 'Hub Studio Kemang & Dharmawangsa', sameDayCutoff: '10:30 WIB' },
      '15': { hub: 'Hub Kurir BSD & Bintaro', sameDayCutoff: '10:30 WIB' },
      '16': { hub: 'Hub Depok & Cinere', sameDayCutoff: '10:30 WIB' },
    };
    const prefix2 = code.slice(0, 2);
    const assigned = hubMap[prefix2] ?? hubMap[firstChar] ?? {
      hub: 'Hub Kurir Jabodetabek',
      sameDayCutoff: '11:00 WIB',
    };

    res.json({
      serviceable: true,
      postalCode: code,
      hub: assigned.hub,
      sameDayCutoff: assigned.sameDayCutoff,
      availableWindows: PICKUP_WINDOWS,
    });
  });

  app.post('/api/orders/quote', createRateLimiter('quote', 45, 60_000), (req, res) => {
    const parsed = QuoteRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Pilihan pesanan tidak valid. Periksa jumlah, paket layanan, dan tanggal jemput.',
      });
      return;
    }

    const { items, serviceTier, fulfillmentMethod, pickupDate, promoCode, servicesOverride } =
      parsed.data;
    if (!isDateWithinBookingHorizon(pickupDate)) {
      res.status(400).json({
        error: 'Tanggal penjemputan harus antara hari ini hingga 45 hari ke depan.',
      });
      return;
    }

    const canonicalById = new Map(DEFAULT_SERVICES_CATALOG.map((s) => [s.id, s]));
    const trustedServices: CatalogService[] = DEFAULT_SERVICES_CATALOG.map((s) => ({ ...s }));

    if (servicesOverride) {
      for (const svc of servicesOverride) {
        if (!canonicalById.has(svc.id)) {
          trustedServices.push(svc);
        }
      }
    }

    try {
      const quote = calculateOrderQuote({
        items,
        services: trustedServices,
        serviceTier,
        fulfillmentMethod,
        pickupDate,
        promoCode,
      });

      if (quote.itemCount > VALIDATION_LIMITS.maxTotalItemQty) {
        res.status(400).json({
          error: `Satu pesanan maksimal ${VALIDATION_LIMITS.maxTotalItemQty} unit. Untuk jumlah besar, kirim permintaan kontrak komersial.`,
        });
        return;
      }

      res.json({ quote });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal menghitung estimasi biaya.',
      });
    }
  });

  // Pembatasan laju pencarian kode pesanan + validasi format kode & nomor WhatsApp
  app.post('/api/orders/lookup-guard', (req, res) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const ipCheck = consumeRateLimit(`lookup_ip:${ip}`, 10, 5 * 60_000);
    if (!ipCheck.allowed) {
      res.setHeader('Retry-After', String(ipCheck.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak percobaan pencarian kode pesanan. Silakan tunggu ${ipCheck.retryAfterSec} detik sebelum mencoba kembali.`,
      });
      return;
    }

    const parsed = LookupGuardSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Masukkan kode pesanan WASHŌ dan nomor WhatsApp yang valid.',
      });
      return;
    }

    const normalizedCode = parsed.data.orderCode.trim().toUpperCase();
    if (!VALIDATION_PATTERNS.orderCode.test(normalizedCode)) {
      res.status(400).json({
        error: 'Format kode pesanan tidak valid (contoh: WSH-2612-A8K9P2).',
      });
      return;
    }

    if (!isValidWhatsapp(parsed.data.whatsapp)) {
      res.status(400).json({
        error: 'Format nomor WhatsApp tidak valid. Masukkan minimal 8 digit angka.',
      });
      return;
    }

    const codeCheck = consumeRateLimit(`lookup_code:${normalizedCode}`, 8, 5 * 60_000);
    if (!codeCheck.allowed) {
      res.setHeader('Retry-After', String(codeCheck.retryAfterSec));
      res.status(429).json({
        error: `Batas percobaan untuk kode ${normalizedCode} tercapai. Coba lagi dalam ${codeCheck.retryAfterSec} detik.`,
      });
      return;
    }

    const normalizedWa = normalizeWhatsapp(parsed.data.whatsapp);
    const hash = crypto
      .createHash('sha256')
      .update(`${normalizedCode}:${normalizedWa}`)
      .digest('hex');

    res.json({
      allowed: true,
      orderCode: normalizedCode,
      lookupId: `trk_${hash}`,
    });
  });

  app.post('/api/auth/verify', createRateLimiter('auth_verify', 30, 60_000), async (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Token otorisasi tidak ditemukan.' });
      return;
    }

    if (!adminApp) {
      res.status(503).json({ error: 'Layanan verifikasi akun sedang tidak tersedia.' });
      return;
    }

    try {
      const decoded = await getAuth(adminApp).verifyIdToken(token);
      res.json({
        uid: decoded.uid,
        email: decoded.email ?? null,
        emailVerified: Boolean(decoded.email_verified),
        isBootstrapAdmin:
          Boolean(decoded.email_verified) && decoded.email === BOOTSTRAP_SUPER_ADMIN_EMAIL,
      });
    } catch {
      res.status(401).json({ error: 'Token sesi tidak valid atau telah kedaluwarsa.' });
    }
  });

  app.get('/api/admin/status', createRateLimiter('admin_status', 60, 60_000), (req, res) => {
    const envCred = getEnvAdminCredentials();
    const source = envCred ? 'env' : claimedAdminCred ? 'claimed' : 'unclaimed';
    const token = extractBearerToken(req);
    const session = token ? verifyAdminSessionToken(token) : null;
    res.json({
      configured: source !== 'unclaimed',
      source,
      authenticated: Boolean(session),
      username: session ? session.username : null,
    });
  });

  app.post('/api/admin/bootstrap', createRateLimiter('admin_auth', 10, 5 * 60_000), (req, res) => {
    if (getEnvAdminCredentials() || claimedAdminCred) {
      res.status(409).json({
        error: 'Username dan password admin sudah diatur. Silakan masuk menggunakan kredensial Anda.',
      });
      return;
    }

    const parsed = AdminAuthSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error:
          'Username harus 3–40 karakter (huruf, angka, titik, garis bawah, atau tanda hubung) dan password minimal 6 karakter.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashAdminPassword(parsed.data.password, salt);
    claimedAdminCred = {
      username: parsed.data.username,
      salt,
      hash,
      updatedAt: new Date().toISOString(),
    };
    adminCredVersion += 1;

    const token = issueAdminSessionToken(claimedAdminCred.username);
    res.status(201).json({
      token,
      username: claimedAdminCred.username,
      source: 'claimed',
      credentialPayload: {
        username: claimedAdminCred.username,
        salt: claimedAdminCred.salt,
        hash: claimedAdminCred.hash,
      },
    });
  });

  app.post('/api/admin/login', createRateLimiter('admin_auth', 10, 5 * 60_000), (req, res) => {
    const parsed = AdminAuthSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Masukkan username dan password admin yang valid.' });
      return;
    }

    const envCred = getEnvAdminCredentials();
    if (envCred) {
      const userOk = timingSafeStringEqual(
        parsed.data.username.toLowerCase(),
        envCred.username.toLowerCase()
      );
      const passOk = timingSafeStringEqual(parsed.data.password, envCred.password);
      if (!userOk || !passOk) {
        res.status(401).json({ error: 'Username atau password admin tidak sesuai.' });
        return;
      }
      const token = issueAdminSessionToken(envCred.username);
      res.json({ token, username: envCred.username, source: 'env' });
      return;
    }

    if (!claimedAdminCred) {
      res.status(409).json({
        error: 'Username dan password admin belum diatur. Silakan buat kredensial pertama Anda.',
      });
      return;
    }

    const userOk = timingSafeStringEqual(
      parsed.data.username.toLowerCase(),
      claimedAdminCred.username.toLowerCase()
    );
    const passOk = verifyAdminPasswordHash(
      parsed.data.password,
      claimedAdminCred.salt,
      claimedAdminCred.hash
    );

    if (!userOk || !passOk) {
      res.status(401).json({ error: 'Username atau password admin tidak sesuai.' });
      return;
    }

    const token = issueAdminSessionToken(claimedAdminCred.username);
    res.json({ token, username: claimedAdminCred.username, source: 'claimed' });
  });

  app.post('/api/admin/credentials', createRateLimiter('admin_auth', 10, 5 * 60_000), (req, res) => {
    const token = extractBearerToken(req);
    const session = token ? verifyAdminSessionToken(token) : null;
    if (!session) {
      res.status(401).json({ error: 'Sesi admin tidak valid atau sudah berakhir. Silakan masuk ulang.' });
      return;
    }

    if (getEnvAdminCredentials()) {
      res.status(400).json({
        error:
          'Username dan password admin saat ini dikunci oleh variabel lingkungan server (Secrets). Ubah melalui panel Secrets atau kosongkan ADMIN_USERNAME/ADMIN_PASSWORD untuk mengelola dari dasbor.',
      });
      return;
    }

    if (!claimedAdminCred) {
      res.status(409).json({ error: 'Kredensial admin belum diinisialisasi.' });
      return;
    }

    const parsed = AdminUpdateCredentialsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error:
          'Periksa format username baru (3–40 karakter alfanumerik/._-) dan panjang password minimal 6 karakter.',
      });
      return;
    }

    const currentValid = verifyAdminPasswordHash(
      parsed.data.currentPassword,
      claimedAdminCred.salt,
      claimedAdminCred.hash
    );
    if (!currentValid) {
      res.status(401).json({ error: 'Password saat ini tidak sesuai.' });
      return;
    }

    const nextPassword = parsed.data.newPassword;
    if (nextPassword && nextPassword.length < VALIDATION_LIMITS.adminPasswordMin) {
      res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
      return;
    }

    const nextSalt = nextPassword ? crypto.randomBytes(16).toString('hex') : claimedAdminCred.salt;
    const nextHash = nextPassword
      ? hashAdminPassword(nextPassword, nextSalt)
      : claimedAdminCred.hash;

    claimedAdminCred = {
      username: parsed.data.newUsername,
      salt: nextSalt,
      hash: nextHash,
      updatedAt: new Date().toISOString(),
    };
    adminCredVersion += 1;
    revokedAdminTokenIds.add(session.jti);

    const nextToken = issueAdminSessionToken(claimedAdminCred.username);
    res.json({
      token: nextToken,
      username: claimedAdminCred.username,
      source: 'claimed',
      credentialPayload: {
        username: claimedAdminCred.username,
        salt: claimedAdminCred.salt,
        hash: claimedAdminCred.hash,
      },
    });
  });

  app.post('/api/admin/hydrate', createRateLimiter('admin_hydrate', 15, 60_000), async (req, res) => {
    if (getEnvAdminCredentials()) {
      res.json({ hydrated: false, source: 'env' });
      return;
    }
    if (claimedAdminCred) {
      res.json({ hydrated: false, source: 'claimed' });
      return;
    }

    const fbToken = extractBearerToken(req);
    if (!fbToken || !adminApp) {
      res.status(401).json({ error: 'Otorisasi Firebase tidak valid.' });
      return;
    }

    try {
      const decoded = await getAuth(adminApp).verifyIdToken(fbToken);
      if (!decoded.email_verified || decoded.email !== BOOTSTRAP_SUPER_ADMIN_EMAIL) {
        res.status(403).json({ error: 'Hanya Super Admin terverifikasi yang dapat menyinkronkan kredensial.' });
        return;
      }
    } catch {
      res.status(401).json({ error: 'Token Firebase tidak valid.' });
      return;
    }

    const parsed = AdminHydrateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Payload kredensial terenkripsi tidak valid.' });
      return;
    }

    claimedAdminCred = {
      username: parsed.data.username,
      salt: parsed.data.salt,
      hash: parsed.data.hash,
      updatedAt: new Date().toISOString(),
    };
    res.json({ hydrated: true, source: 'claimed' });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = extractBearerToken(req);
    const session = token ? verifyAdminSessionToken(token) : null;
    if (session) {
      revokedAdminTokenIds.add(session.jti);
    }
    res.json({ ok: true });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '1d',
        index: false,
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled server error:', err instanceof Error ? err.message : err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Terjadi kesalahan pada server. Silakan coba kembali.' });
    }
  });

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server WASHŌ LAUNDRY aktif pada http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server WASHŌ LAUNDRY:', err);
  process.exit(1);
});
