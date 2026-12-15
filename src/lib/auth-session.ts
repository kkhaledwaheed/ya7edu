import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export const SESSION_COOKIE_NAME = 'ya7edu_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSessionSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET || process.env.SESSION_SECRET || 'ya7edu_fallback_dev_secret_change_me';
  return secret;
}

interface SessionPayload {
  uid: string;
  role: string;
  exp: number;
}

export function signSessionToken(userId: string, role: string): string {
  const payload: SessionPayload = {
    uid: userId,
    role,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [payloadB64, sig] = token.split('.', 2);
  if (!payloadB64 || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(payloadB64).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed?.uid || !parsed?.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: string, role: string, isHttps = false) {
  const token = signSessionToken(userId, role);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export function formatSafeUser(user: any) {
  let assignedGradeIds: string[] | undefined = undefined;
  let assignedSubjectIds: string[] | undefined = undefined;
  try {
    if (user.assignedGradeIdsJson) assignedGradeIds = JSON.parse(user.assignedGradeIdsJson);
    if (user.assignedSubjectIdsJson) assignedSubjectIds = JSON.parse(user.assignedSubjectIdsJson);
  } catch {}

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    username: user.username || undefined,
    phone: user.phone || undefined,
    role: user.role,
    status: user.status,
    avatar:
      user.avatar ||
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    headline: user.headline || undefined,
    bio: user.bio || undefined,
    gradeId: user.gradeId || undefined,
    gradeName: user.grade?.nameAr || undefined,
    validityType: user.validityType || 'LIFETIME',
    validityDurationLabel: user.validityDurationLabel || undefined,
    validityExpiresAt: user.validityExpiresAt ? new Date(user.validityExpiresAt).toISOString() : undefined,
    assignedGradeIds,
    assignedSubjectIds,
    mimiUsername: user.mimiUsername || undefined,
    joinedAt: user.joinedAt ? new Date(user.joinedAt).toISOString() : new Date().toISOString()
  };
}

export async function getAuthenticatedUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.uid },
    include: { grade: true, profile: true }
  });

  if (!user || user.status !== 'ACTIVE') return null;

  if (
    user.validityType === 'TIME_LIMITED' &&
    user.validityExpiresAt &&
    new Date(user.validityExpiresAt).getTime() < Date.now()
  ) {
    return null;
  }

  return user;
}

export async function requireRole(allowedRoles?: string[]) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { success: false, error: 'يجب تسجيل الدخول أولاً للوصول إلى هذا المورد' },
        { status: 401 }
      )
    };
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { success: false, error: 'غير مصرح لك بتنفيذ هذا الإجراء' },
        { status: 403 }
      )
    };
  }

  return { user, errorResponse: null };
}
