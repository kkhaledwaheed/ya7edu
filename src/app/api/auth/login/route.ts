import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { formatSafeUser, setSessionCookie } from '@/lib/auth-session';

export async function POST(request: Request) {
  try {
    const { identifier, password } = await request.json();

    if (!identifier || !password) {
      return NextResponse.json(
        { success: false, error: 'يرجى إدخال البريد الإلكتروني/رقم الهاتف وكلمة المرور' },
        { status: 400 }
      );
    }

    const cleanInput = identifier.trim().toLowerCase();
    const rawUsername = identifier.trim();
    const phoneInput = identifier.trim().replace(/\s+/g, '');

    // 1. Find user in real database by username, email, or phone
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { username: rawUsername },
          { username: cleanInput },
          { email: cleanInput },
          { phone: phoneInput },
          { phone: cleanInput }
        ]
      },
      include: {
        grade: true,
        profile: true
      }
    });

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'بيانات الدخول غير صحيحة. لم يتم العثور على حساب بهذا البريد أو الهاتف.' },
        { status: 401 }
      );
    }

    if (user.status === 'SUSPENDED') {
      return NextResponse.json(
        { success: false, error: 'تم تجميد هذا الحساب مؤقتاً. يرجى التواصل مع إدارة منصة YA7EDU.' },
        { status: 403 }
      );
    }

    if (user.status === 'PENDING_APPROVAL') {
      return NextResponse.json(
        { success: false, error: 'حسابك كمعلم قيد المراجعة والاعتماد من قبل إدارة المنصة.' },
        { status: 403 }
      );
    }

    // Check subscription expiry (for time-limited accounts, e.g. instructors)
    if (
      user.validityType === 'TIME_LIMITED' &&
      user.validityExpiresAt &&
      new Date(user.validityExpiresAt).getTime() < Date.now()
    ) {
      const expDateStr = new Date(user.validityExpiresAt).toLocaleDateString('ar-EG');
      return NextResponse.json(
        {
          success: false,
          expired: true,
          validityExpiresAt: user.validityExpiresAt.toISOString(),
          error: `انتهت مدة اشتراكك في منصة YA7EDU بتاريخ ${expDateStr}. يرجى التواصل مع الإدارة لتجديد الاشتراك.`
        },
        { status: 403 }
      );
    }

    // 2. Verify password strictly with bcrypt (no backdoor fallbacks)
    if (!user.passwordHash) {
      return NextResponse.json(
        { success: false, error: 'الحساب غير مفعّل بكلمة مرور صالحة. يرجى التواصل مع الإدارة.' },
        { status: 401 }
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return NextResponse.json(
        { success: false, error: 'كلمة المرور غير صحيحة. يرجى التأكد وإعادة المحاولة.' },
        { status: 401 }
      );
    }

    // 3. Issue HttpOnly signed session cookie & return safe user
    const isHttps =
      request.url.startsWith('https://') ||
      request.headers.get('x-forwarded-proto') === 'https';
    await setSessionCookie(user.id, user.role, isHttps);

    const safeUser = formatSafeUser(user);

    return NextResponse.json({
      success: true,
      message: 'تم تسجيل الدخول بنجاح عبر قاعدة بيانات المنصة على الـ VPS',
      user: safeUser
    });
  } catch (error: any) {
    console.error('Login API error:', error);
    return NextResponse.json(
      { success: false, error: 'حدث خطأ في الخادم أثناء الاتصال بقاعدة البيانات: ' + error.message },
      { status: 500 }
    );
  }
}
