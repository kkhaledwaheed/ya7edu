import { NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { requireRole } from '@/lib/auth-session';

export const dynamic = 'force-dynamic';

const MAMI_API_URL =
  process.env.MAMI_API_URL || 'http://107.173.52.132/social/social1/mimi/api.php';

async function callMamiApi(payload?: Record<string, any>) {
  const adminSecret = process.env.MAMI_ADMIN_SECRET || '';
  let bridgeToken = '';
  if (payload) {
    try {
      bridgeToken = crypto.randomBytes(32).toString('hex');
      await prisma.$executeRaw`INSERT INTO SystemBridgeToken (token, expiresAt) VALUES (${bridgeToken}, DATE_ADD(NOW(3), INTERVAL 60 SECOND))`;
    } catch (e) {
      console.warn('Bridge token creation notice:', e);
      bridgeToken = '';
    }
  }
  const res = await fetch(
    MAMI_API_URL,
    payload
      ? {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(adminSecret ? { 'X-Admin-Secret': adminSecret } : {}),
            ...(bridgeToken ? { 'X-Bridge-Token': bridgeToken } : {})
          },
          body: JSON.stringify(payload),
          cache: 'no-store'
        }
      : { method: 'GET', cache: 'no-store' }
  );
  const raw = await res.text();
  let json: any = {};
  try {
    json = JSON.parse(raw);
  } catch {
    json = { error: raw };
  }
  return { ok: res.ok, status: res.status, data: json };
}

export async function GET() {
  const { errorResponse } = await requireRole(['ADMIN']);
  if (errorResponse) return errorResponse;
  try {
    const { ok, status, data } = await callMamiApi();
    if (!ok) {
      return NextResponse.json(
        { success: false, error: data?.error || 'تعذر الاتصال بالسيستم', mamiUsers: [], mamiAssistants: [] },
        { status: status || 502 }
      );
    }
    const allUsers = (Array.isArray(data?.users) ? data.users : []).filter((u: any) => !u.isSuperAdmin);
    const mamiTeachers = allUsers.filter((u: any) => u.role === 'admin');
    const mamiAssistants = allUsers.filter((u: any) => u.role === 'assistant');
    return NextResponse.json({
      success: true,
      mamiUsers: mamiTeachers,
      mamiAssistants,
      mamiAllUsers: allUsers
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'تعذر الاتصال بالسيستم', mamiUsers: [], mamiAssistants: [] },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const { errorResponse } = await requireRole(['ADMIN']);
  if (errorResponse) return errorResponse;
  try {
    const data = await request.json();
    const {
      name,
      email,
      phone = '01000000000',
      password = 'Password@123',
      avatar: rawAvatar,
      assignedGradeIds = ['grade_sec_3'],
      assignedSubjectIds = ['subj_g3_phys'],
      validityType = 'LIFETIME',
      validityDurationLabel = 'مفتوح مدى الحياة',
      validityExpiresAt = null,
      priceMonthly = 180,
      priceTerm = 450,
      priceYear = 800,
      targetMode = 'YA7EDU_ONLY',
      mimiSameCredentials = true,
      mimiUsername: rawMimiUsername,
      mimiPassword: rawMimiPassword,
      mimiValidityType,
      mimiValidityDurationLabel,
      mimiValidityExpiresAt,
      mimiAccountRole = 'admin',
      mimiTeacherUsername
    } = data;

    const cleanMonthly = Number(priceMonthly) > 0 ? Number(priceMonthly) : 180;
    const cleanTerm = Number(priceTerm) > 0 ? Number(priceTerm) : 450;
    const cleanYear = Number(priceYear) > 0 ? Number(priceYear) : 800;

    const includeYa7edu = targetMode === 'BOTH' || targetMode === 'YA7EDU_ONLY';
    const includeMami = targetMode === 'BOTH' || targetMode === 'MAMI_ONLY';

    if (!name || !String(name).trim()) {
      return NextResponse.json(
        { success: false, error: 'اسم المعلم مطلوب' },
        { status: 400 }
      );
    }

    if (includeYa7edu && (!email || !String(email).trim())) {
      return NextResponse.json(
        { success: false, error: 'البريد الإلكتروني مطلوب لحساب YA7EDU' },
        { status: 400 }
      );
    }

    const cleanEmail = String(email || '').trim().toLowerCase();

    if (includeYa7edu) {
      const existing = await prisma.user.findUnique({
        where: { email: cleanEmail }
      });

      if (existing) {
        return NextResponse.json(
          { success: false, error: 'البريد الإلكتروني مسجل بالفعل لمستخدم آخر في YA7EDU' },
          { status: 400 }
        );
      }
    }

    const resolvedMimiUsername = includeMami
      ? (mimiSameCredentials && includeYa7edu
          ? cleanEmail
          : String(rawMimiUsername || '').trim())
      : '';
    const resolvedMimiPassword = includeMami
      ? (mimiSameCredentials && includeYa7edu
          ? String(password || 'Password@123').trim()
          : String(rawMimiPassword || '').trim())
      : '';

    if (includeMami) {
      if (!resolvedMimiUsername || !resolvedMimiPassword) {
        return NextResponse.json(
          { success: false, error: 'اسم المستخدم وكلمة المرور للسيستم مطلوبان' },
          { status: 400 }
        );
      }
      if (resolvedMimiUsername.length > 50) {
        return NextResponse.json(
          {
            success: false,
            error:
              'اسم المستخدم في السيستم يجب ألا يتجاوز 50 حرفاً (استخدم بيانات منفصلة للسيستم إذا كان البريد طويلاً)'
          },
          { status: 400 }
        );
      }
      if (mimiAccountRole === 'assistant' && !String(mimiTeacherUsername || '').trim()) {
        return NextResponse.json(
          { success: false, error: 'يرجى اختيار المدرس المرتبط بحساب المساعد في السيستم' },
          { status: 400 }
        );
      }
    }

    const cleanAvatar =
      typeof rawAvatar === 'string' && rawAvatar.trim().length > 0
        ? rawAvatar.trim()
        : null;

    let createdMamiUser: any = null;
    if (includeMami) {
      const effectiveRole = mimiAccountRole === 'assistant' && !includeYa7edu ? 'assistant' : 'admin';
      const effectiveMimiValidityType = mimiValidityType || validityType;
      const effectiveMimiValidityLabel =
        mimiValidityDurationLabel !== undefined ? mimiValidityDurationLabel : validityDurationLabel;
      const effectiveMimiExpiresAt =
        mimiValidityExpiresAt !== undefined ? mimiValidityExpiresAt : validityExpiresAt;

      const mamiRes = await callMamiApi({
        action: 'createUser',
        username: resolvedMimiUsername,
        password: resolvedMimiPassword,
        name: String(name).trim(),
        role: effectiveRole,
        ...(effectiveRole === 'assistant' ? { teacherUsername: String(mimiTeacherUsername || '').trim() } : {}),
        profileImage: cleanAvatar,
        validityType: effectiveMimiValidityType,
        validityDurationLabel: effectiveMimiValidityLabel,
        validityExpiresAt: effectiveMimiValidityType === 'TIME_LIMITED' ? effectiveMimiExpiresAt : null
      });

      if (!mamiRes.ok || !mamiRes.data?.success) {
        return NextResponse.json(
          {
            success: false,
            error: mamiRes.data?.error || 'فشل إنشاء الحساب في السيستم'
          },
          { status: mamiRes.status >= 400 ? mamiRes.status : 400 }
        );
      }
      createdMamiUser = mamiRes.data.user;
    }

    if (!includeYa7edu) {
      return NextResponse.json({
        success: true,
        targetMode,
        mamiUser: createdMamiUser
      });
    }

    const newId = `inst_${Date.now()}`;
    const avatarList = [
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1537368910025-700350fe46c7?w=150&auto=format&fit=crop&q=80'
    ];
    const avatar =
      cleanAvatar || avatarList[Math.floor(Math.random() * avatarList.length)];
    const passwordHash = await bcrypt.hash(password || 'Password@123', 10);

    // Ensure valid gradeId FK if present
    let primaryGrade: string | null = assignedGradeIds[0] || null;
    if (primaryGrade) {
      const gradeExists = await prisma.academicGrade.findUnique({
        where: { id: primaryGrade },
        select: { id: true }
      });
      if (!gradeExists) {
        const firstGrade = await prisma.academicGrade.findFirst({ select: { id: true } });
        primaryGrade = firstGrade?.id || null;
      }
    }

    // 1. Create User in MySQL
    const newUser = await prisma.user.create({
      data: {
        id: newId,
        name: name.trim(),
        email: cleanEmail,
        phone: phone.trim(),
        role: 'INSTRUCTOR',
        status: 'ACTIVE',
        avatar,
        headline: 'معلم معتمد على منصة YA7EDU',
        bio: 'معلم معتمد لمناهج الثانوية العامة.',
        gradeId: primaryGrade,
        validityType,
        validityDurationLabel,
        validityExpiresAt: validityExpiresAt ? new Date(validityExpiresAt) : null,
        assignedGradeIdsJson: JSON.stringify(assignedGradeIds),
        assignedSubjectIdsJson: JSON.stringify(assignedSubjectIds),
        mimiUsername: includeMami ? resolvedMimiUsername : null,
        passwordHash
      }
    });

    // 2. Create InstructorContent records for assigned subjects
    const targetSubjects = assignedSubjectIds.length > 0 ? assignedSubjectIds : ['subj_g3_phys'];
    const createdContents: any[] = [];

    for (let i = 0; i < targetSubjects.length; i++) {
      const subId = targetSubjects[i];
      const subject =
        (await prisma.subject.findUnique({ where: { id: subId } })) ||
        (await prisma.subject.findFirst());
      if (!subject) continue;

      const contentId = i === 0 ? `content_${newId}` : `content_${newId}_${i}`;
      const newContent = await prisma.instructorContent.create({
        data: {
          id: contentId,
          instructorId: newId,
          instructorName: name.trim(),
          instructorTitle: `معلم مادة ${subject.nameAr}`,
          instructorAvatar: avatar,
          subjectId: subject.id,
          subjectName: subject.nameAr,
          gradeId: subject.gradeId,
          term: 'Full Year',
          priceMonthly: cleanMonthly,
          priceTerm: cleanTerm,
          priceYear: cleanYear,
          rating: 5.0,
          totalSubscribers: 0,
          bioAr: `المحتوى المعتمد للأستاذ ${name.trim()} على منصة YA7EDU.`
        }
      });

      const defaultChapter = await prisma.chapter.create({
        data: {
          id: `chap_${Date.now()}_${i + 1}`,
          contentId,
          chapterNumber: 1,
          titleAr: 'الباب الأول: التأسيس والمفاهيم الأولية',
          titleEn: 'Chapter 1: Fundamentals'
        }
      });

      createdContents.push({
        id: newContent.id,
        instructorId: newContent.instructorId,
        instructorName: newContent.instructorName,
        instructorAvatar: newContent.instructorAvatar,
        subjectId: newContent.subjectId,
        subjectName: newContent.subjectName,
        gradeId: newContent.gradeId,
        term: newContent.term,
        rating: newContent.rating,
        totalSubscribers: newContent.totalSubscribers,
        priceMonthly: newContent.priceMonthly,
        priceTerm: newContent.priceTerm,
        priceYear: newContent.priceYear,
        monthlyPrice: newContent.priceMonthly,
        bioAr: newContent.bioAr || '',
        chapters: [
          {
            id: defaultChapter.id,
            chapterNumber: defaultChapter.chapterNumber,
            titleAr: defaultChapter.titleAr,
            titleEn: defaultChapter.titleEn,
            lessons: []
          }
        ],
        booklets: [],
        revisions: [],
        ya7eduBooklets: []
      });
    }

    return NextResponse.json({
      success: true,
      instructor: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        phone: newUser.phone || undefined,
        role: newUser.role,
        status: newUser.status,
        avatar: newUser.avatar,
        headline: newUser.headline || undefined,
        bio: newUser.bio || undefined,
        gradeId: newUser.gradeId || undefined,
        assignedGradeIds,
        assignedSubjectIds,
        validityType: newUser.validityType,
        validityDurationLabel: newUser.validityDurationLabel || undefined,
        validityExpiresAt: newUser.validityExpiresAt ? newUser.validityExpiresAt.toISOString() : undefined,
        mimiUsername: newUser.mimiUsername || undefined,
        joinedAt: newUser.joinedAt.toISOString()
      },
      content: createdContents[0] || null,
      contents: createdContents,
      mamiUser: createdMamiUser
    });
  } catch (error: any) {
    console.error('Error creating instructor in DB:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'فشل في حفظ المعلم في قاعدة البيانات' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const { errorResponse } = await requireRole(['ADMIN']);
  if (errorResponse) return errorResponse;
  try {
    const data = await request.json();
    const {
      targetSystem,
      instructorId,
      avatar: rawAvatar,
      validityType,
      validityDurationLabel,
      validityExpiresAt,
      assignedGradeIds,
      assignedSubjectIds,
      status,
      priceMonthly,
      priceTerm,
      priceYear,
      syncToMami,
      addToMami,
      mimiUsername: rawMimiUsername,
      mimiPassword: rawMimiPassword,
      mimiStatus,
      mimiValidityType,
      mimiValidityDurationLabel,
      mimiValidityExpiresAt
    } = data;

    // Standalone System user update (for teachers or assistants in السيستم)
    if (targetSystem === 'MAMI_ONLY') {
      const targetMimiUser = String(rawMimiUsername || '').trim();
      if (!targetMimiUser) {
        return NextResponse.json(
          { success: false, error: 'اسم المستخدم في السيستم مطلوب' },
          { status: 400 }
        );
      }
      const mamiRes = await callMamiApi({
        action: 'updateUserSubscription',
        username: targetMimiUser,
        ...(mimiStatus || status ? { status: mimiStatus || status } : {}),
        ...(mimiValidityType || validityType ? { validityType: mimiValidityType || validityType } : {}),
        ...(mimiValidityDurationLabel !== undefined || validityDurationLabel !== undefined
          ? { validityDurationLabel: mimiValidityDurationLabel ?? validityDurationLabel }
          : {}),
        ...(mimiValidityExpiresAt !== undefined || validityExpiresAt !== undefined
          ? { validityExpiresAt: mimiValidityExpiresAt ?? validityExpiresAt }
          : {}),
        ...(rawMimiPassword && String(rawMimiPassword).trim() !== ''
          ? { password: String(rawMimiPassword).trim() }
          : {})
      });
      if (!mamiRes.ok || !mamiRes.data?.success) {
        return NextResponse.json(
          { success: false, error: mamiRes.data?.error || 'فشل تحديث البيانات في السيستم' },
          { status: mamiRes.status >= 400 ? mamiRes.status : 400 }
        );
      }
      return NextResponse.json({ success: true, mamiUser: mamiRes.data.user });
    }

    if (!instructorId) {
      return NextResponse.json(
        { success: false, error: 'معرّف المعلم مطلوب' },
        { status: 400 }
      );
    }

    const updateData: any = {};
    const cleanAvatar =
      typeof rawAvatar === 'string' && rawAvatar.trim().length > 0
        ? rawAvatar.trim()
        : undefined;
    if (cleanAvatar) updateData.avatar = cleanAvatar;
    if (status) updateData.status = status;
    if (validityType) {
      updateData.validityType = validityType;
      updateData.validityExpiresAt =
        validityType === 'LIFETIME'
          ? null
          : validityExpiresAt
          ? new Date(validityExpiresAt)
          : undefined;
    } else if (validityExpiresAt !== undefined) {
      updateData.validityExpiresAt = validityExpiresAt ? new Date(validityExpiresAt) : null;
    }
    if (validityDurationLabel) updateData.validityDurationLabel = validityDurationLabel;
    if (Array.isArray(assignedGradeIds)) {
      updateData.assignedGradeIdsJson = JSON.stringify(assignedGradeIds);
      if (assignedGradeIds.length > 0) {
        const gradeExists = await prisma.academicGrade.findUnique({
          where: { id: assignedGradeIds[0] },
          select: { id: true }
        });
        if (gradeExists) updateData.gradeId = assignedGradeIds[0];
      }
    }
    if (Array.isArray(assignedSubjectIds)) {
      updateData.assignedSubjectIdsJson = JSON.stringify(assignedSubjectIds);
    }

    const existingInstructor = await prisma.user.findUnique({
      where: { id: instructorId }
    });

    if (!existingInstructor) {
      return NextResponse.json(
        { success: false, error: 'المعلم غير موجود في قاعدة البيانات' },
        { status: 404 }
      );
    }

    let updatedMamiUser: any = null;
    const requestedMimiUsername =
      typeof rawMimiUsername === 'string' && rawMimiUsername.trim() !== ''
        ? rawMimiUsername.trim()
        : existingInstructor.mimiUsername || '';

    if (addToMami && !existingInstructor.mimiUsername) {
      if (!requestedMimiUsername || !rawMimiPassword || !String(rawMimiPassword).trim()) {
        return NextResponse.json(
          { success: false, error: 'أدخل اسم المستخدم وكلمة المرور لربط المدرس بالسيستم' },
          { status: 400 }
        );
      }
      if (requestedMimiUsername.length > 50) {
        return NextResponse.json(
          { success: false, error: 'اسم المستخدم في السيستم يجب ألا يتجاوز 50 حرفاً' },
          { status: 400 }
        );
      }
      const mamiCreate = await callMamiApi({
        action: 'createUser',
        username: requestedMimiUsername,
        password: String(rawMimiPassword).trim(),
        name: existingInstructor.name,
        role: 'admin',
        profileImage: cleanAvatar || existingInstructor.avatar || null,
        validityType: mimiValidityType || validityType || existingInstructor.validityType,
        validityDurationLabel:
          mimiValidityDurationLabel ?? validityDurationLabel ?? existingInstructor.validityDurationLabel,
        validityExpiresAt:
          (mimiValidityType || validityType || existingInstructor.validityType) === 'TIME_LIMITED'
            ? (mimiValidityExpiresAt ??
                validityExpiresAt ??
                (existingInstructor.validityExpiresAt ? existingInstructor.validityExpiresAt.toISOString() : null))
            : null
      });
      if (!mamiCreate.ok || !mamiCreate.data?.success) {
        return NextResponse.json(
          { success: false, error: mamiCreate.data?.error || 'فشل إضافة المدرس في السيستم' },
          { status: mamiCreate.status >= 400 ? mamiCreate.status : 400 }
        );
      }
      updatedMamiUser = mamiCreate.data.user;
      updateData.mimiUsername = requestedMimiUsername;
    } else if (syncToMami && requestedMimiUsername) {
      const mamiUpd = await callMamiApi({
        action: 'updateUserSubscription',
        username: requestedMimiUsername,
        ...(mimiStatus || status ? { status: mimiStatus || status } : {}),
        ...(mimiValidityType || validityType ? { validityType: mimiValidityType || validityType } : {}),
        ...(mimiValidityDurationLabel !== undefined || validityDurationLabel !== undefined
          ? { validityDurationLabel: mimiValidityDurationLabel ?? validityDurationLabel }
          : {}),
        ...(mimiValidityExpiresAt !== undefined || validityExpiresAt !== undefined
          ? { validityExpiresAt: mimiValidityExpiresAt ?? validityExpiresAt }
          : {}),
        ...(cleanAvatar ? { profileImage: cleanAvatar } : {}),
        ...(rawMimiPassword && String(rawMimiPassword).trim() !== ''
          ? { password: String(rawMimiPassword).trim() }
          : {})
      });
      if (mamiUpd.ok && mamiUpd.data?.success) {
        updatedMamiUser = mamiUpd.data.user;
      }
    }

    const updated = await prisma.user.update({
      where: { id: instructorId },
      data: updateData
    });

    // Update existing InstructorContent prices / avatar if provided
    const hasPriceUpdate =
      priceMonthly !== undefined || priceTerm !== undefined || priceYear !== undefined;
    if (hasPriceUpdate || cleanAvatar) {
      await prisma.instructorContent.updateMany({
        where: { instructorId },
        data: {
          ...(cleanAvatar ? { instructorAvatar: cleanAvatar } : {}),
          ...(priceMonthly !== undefined ? { priceMonthly: Number(priceMonthly) } : {}),
          ...(priceTerm !== undefined ? { priceTerm: Number(priceTerm) } : {}),
          ...(priceYear !== undefined ? { priceYear: Number(priceYear) } : {})
        }
      });
    }

    const cleanMonthly = priceMonthly !== undefined && Number(priceMonthly) > 0 ? Number(priceMonthly) : 180;
    const cleanTerm = priceTerm !== undefined && Number(priceTerm) > 0 ? Number(priceTerm) : 450;
    const cleanYear = priceYear !== undefined && Number(priceYear) > 0 ? Number(priceYear) : 800;

    // Ensure InstructorContent exists for newly assigned subjects
    const createdContents: any[] = [];
    if (Array.isArray(assignedSubjectIds)) {
      for (const subId of assignedSubjectIds) {
        const exists = await prisma.instructorContent.findFirst({
          where: { instructorId, subjectId: subId }
        });
        if (!exists) {
          const subject = await prisma.subject.findUnique({ where: { id: subId } });
          if (subject) {
            const contentId = `content_${instructorId}_${subId}_${Date.now()}`;
            const newContent = await prisma.instructorContent.create({
              data: {
                id: contentId,
                instructorId,
                instructorName: updated.name,
                instructorTitle: `معلم مادة ${subject.nameAr}`,
                instructorAvatar:
                  updated.avatar ||
                  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
                subjectId: subject.id,
                subjectName: subject.nameAr,
                gradeId: subject.gradeId,
                term: 'Full Year',
                priceMonthly: cleanMonthly,
                priceTerm: cleanTerm,
                priceYear: cleanYear,
                rating: 5.0,
                totalSubscribers: 0,
                bioAr: `المحتوى المعتمد للأستاذ ${updated.name} على منصة YA7EDU.`
              }
            });

            const defaultChapter = await prisma.chapter.create({
              data: {
                id: `chap_${Date.now()}_${subId}`,
                contentId,
                chapterNumber: 1,
                titleAr: 'الباب الأول: التأسيس والمفاهيم الأولية',
                titleEn: 'Chapter 1: Fundamentals'
              }
            });

            createdContents.push({
              id: newContent.id,
              instructorId: newContent.instructorId,
              instructorName: newContent.instructorName,
              instructorAvatar: newContent.instructorAvatar,
              subjectId: newContent.subjectId,
              subjectName: newContent.subjectName,
              gradeId: newContent.gradeId,
              term: newContent.term,
              rating: newContent.rating,
              totalSubscribers: newContent.totalSubscribers,
              priceMonthly: newContent.priceMonthly,
              priceTerm: newContent.priceTerm,
              priceYear: newContent.priceYear,
              monthlyPrice: newContent.priceMonthly,
              bioAr: newContent.bioAr || '',
              chapters: [
                {
                  id: defaultChapter.id,
                  chapterNumber: defaultChapter.chapterNumber,
                  titleAr: defaultChapter.titleAr,
                  titleEn: defaultChapter.titleEn,
                  lessons: []
                }
              ],
              booklets: [],
              revisions: [],
              ya7eduBooklets: []
            });
          }
        }
      }
    }

    let parsedGrades: string[] | undefined = undefined;
    let parsedSubjects: string[] | undefined = undefined;
    try {
      if (updated.assignedGradeIdsJson) parsedGrades = JSON.parse(updated.assignedGradeIdsJson);
    } catch {}
    try {
      if (updated.assignedSubjectIdsJson) parsedSubjects = JSON.parse(updated.assignedSubjectIdsJson);
    } catch {}

    return NextResponse.json({
      success: true,
      instructor: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        phone: updated.phone || undefined,
        role: updated.role,
        status: updated.status,
        avatar: updated.avatar,
        headline: updated.headline || undefined,
        bio: updated.bio || undefined,
        gradeId: updated.gradeId || undefined,
        assignedGradeIds: parsedGrades,
        assignedSubjectIds: parsedSubjects,
        validityType: updated.validityType,
        validityDurationLabel: updated.validityDurationLabel || undefined,
        validityExpiresAt: updated.validityExpiresAt ? updated.validityExpiresAt.toISOString() : undefined,
        mimiUsername: updated.mimiUsername || undefined,
        joinedAt: updated.joinedAt.toISOString()
      },
      createdContents,
      mamiUser: updatedMamiUser
    });
  } catch (error: any) {
    console.error('Error updating instructor in DB:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'فشل في تحديث بيانات المعلم في قاعدة البيانات' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const { errorResponse } = await requireRole(['ADMIN']);
  if (errorResponse) return errorResponse;
  try {
    const { searchParams } = new URL(request.url);
    const instructorId = searchParams.get('id');
    const mamiUsername = searchParams.get('mamiUsername');

    if (mamiUsername) {
      const mamiDel = await callMamiApi({
        action: 'deleteUser',
        username: mamiUsername.trim()
      });
      if (!mamiDel.ok || !mamiDel.data?.success) {
        return NextResponse.json(
          { success: false, error: mamiDel.data?.error || 'فشل حذف الحساب من السيستم' },
          { status: mamiDel.status >= 400 ? mamiDel.status : 400 }
        );
      }
      return NextResponse.json({ success: true, message: 'تم حذف الحساب من السيستم بنجاح' });
    }

    if (!instructorId) {
      return NextResponse.json(
        { success: false, error: 'معرّف المعلم مطلوب' },
        { status: 400 }
      );
    }

    await prisma.user.delete({
      where: { id: instructorId }
    });

    return NextResponse.json({ success: true, message: 'تم حذف المعلم بنجاح من قاعدة البيانات' });
  } catch (error: any) {
    console.error('Error deleting instructor from DB:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'فشل في حذف المعلم' },
      { status: 500 }
    );
  }
}
