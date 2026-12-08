import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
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
      priceYear = 800
    } = data;

    const cleanMonthly = Number(priceMonthly) > 0 ? Number(priceMonthly) : 180;
    const cleanTerm = Number(priceTerm) > 0 ? Number(priceTerm) : 450;
    const cleanYear = Number(priceYear) > 0 ? Number(priceYear) : 800;

    if (!name || !email) {
      return NextResponse.json(
        { success: false, error: 'الاسم والبريد الإلكتروني مطلوبان' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({
      where: { email: cleanEmail }
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: 'البريد الإلكتروني مسجل بالفعل لمستخدم آخر' },
        { status: 400 }
      );
    }

    const newId = `inst_${Date.now()}`;
    const cleanAvatar =
      typeof rawAvatar === 'string' && rawAvatar.trim().length > 0
        ? rawAvatar.trim()
        : null;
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
        joinedAt: newUser.joinedAt.toISOString()
      },
      content: createdContents[0] || null,
      contents: createdContents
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
  try {
    const data = await request.json();
    const {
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
      priceYear
    } = data;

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
        joinedAt: updated.joinedAt.toISOString()
      },
      createdContents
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
  try {
    const { searchParams } = new URL(request.url);
    const instructorId = searchParams.get('id');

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
