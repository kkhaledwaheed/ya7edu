import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireRole } from '@/lib/auth-session';

export const dynamic = 'force-dynamic';

export async function PUT(request: Request) {
  const { errorResponse } = await requireRole(['ADMIN']);
  if (errorResponse) return errorResponse;
  try {
    const body = await request.json();
    const { userId, status, role, action } = body;

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'معرّف المستخدم مطلوب' },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { id: userId } });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'المستخدم غير موجود في قاعدة البيانات' },
        { status: 404 }
      );
    }

    let nextStatus = status || existing.status;
    let nextRole = role || existing.role;

    if (action === 'TOGGLE_STATUS') {
      nextStatus = existing.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    } else if (action === 'APPROVE_INSTRUCTOR') {
      nextRole = 'INSTRUCTOR';
      nextStatus = 'ACTIVE';
    } else if (action === 'CHANGE_ROLE' && role) {
      nextRole = role;
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        status: nextStatus,
        role: nextRole
      }
    });

    let createdContent = null;

    // Ensure any newly approved/promoted instructor has an InstructorContent workspace in DB
    if (nextRole === 'INSTRUCTOR') {
      const existingContent = await prisma.instructorContent.findFirst({
        where: { instructorId: userId }
      });

      if (!existingContent) {
        const defaultSubject =
          (await prisma.subject.findFirst({
            where: existing.gradeId ? { gradeId: existing.gradeId } : undefined
          })) || (await prisma.subject.findFirst());

        if (defaultSubject) {
          const contentId = `content_${userId}_${Date.now()}`;
          const newContent = await prisma.instructorContent.create({
            data: {
              id: contentId,
              instructorId: userId,
              instructorName: updated.name,
              instructorTitle: `معلم مادة ${defaultSubject.nameAr}`,
              instructorAvatar:
                updated.avatar ||
                'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
              subjectId: defaultSubject.id,
              subjectName: defaultSubject.nameAr,
              gradeId: defaultSubject.gradeId,
              term: 'Full Year',
              priceMonthly: 180,
              priceTerm: 450,
              priceYear: 800,
              rating: 5.0,
              totalSubscribers: 0,
              bioAr: `المحتوى المعتمد للأستاذ ${updated.name} على منصة YA7EDU.`
            }
          });

          const defaultChapter = await prisma.chapter.create({
            data: {
              id: `chap_${Date.now()}_1`,
              contentId,
              chapterNumber: 1,
              titleAr: 'الباب الأول: التأسيس والمفاهيم الأولية',
              titleEn: 'Chapter 1: Fundamentals'
            }
          });

          createdContent = {
            ...newContent,
            monthlyPrice: newContent.priceMonthly,
            chapters: [{ ...defaultChapter, lessons: [] }],
            booklets: [],
            revisions: [],
            ya7eduBooklets: []
          };
        }
      }
    }

    return NextResponse.json({
      success: true,
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        phone: updated.phone || undefined,
        role: updated.role,
        status: updated.status,
        avatar:
          updated.avatar ||
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        headline: updated.headline || undefined,
        bio: updated.bio || undefined,
        gradeId: updated.gradeId || undefined,
        validityType: updated.validityType,
        validityDurationLabel: updated.validityDurationLabel || undefined,
        validityExpiresAt: updated.validityExpiresAt ? updated.validityExpiresAt.toISOString() : undefined,
        joinedAt: updated.joinedAt.toISOString()
      },
      createdContent
    });
  } catch (error: any) {
    console.error('Error updating user in DB:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'فشل تحديث بيانات المستخدم في قاعدة البيانات' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const { errorResponse } = await requireRole(['ADMIN']);
  if (errorResponse) return errorResponse;
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('id');

    if (!userId) {
      return NextResponse.json({ success: false, error: 'معرّف المستخدم مطلوب' }, { status: 400 });
    }

    if (userId === 'user_admin_1') {
      return NextResponse.json(
        { success: false, error: 'لا يمكن حذف حساب المدير العام الأساسي للمنصة' },
        { status: 400 }
      );
    }

    await prisma.user.delete({ where: { id: userId } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting user in DB:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'فشل حذف المستخدم' },
      { status: 500 }
    );
  }
}
