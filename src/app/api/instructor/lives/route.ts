import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireRole } from '@/lib/auth-session';

export const dynamic = 'force-dynamic';

function isValidMeetUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function GET() {
  const { user: authUser, errorResponse } = await requireRole(['ADMIN', 'INSTRUCTOR', 'STUDENT']);
  if (errorResponse) return errorResponse;

  try {
    if (authUser!.role === 'ADMIN') {
      const lives = await prisma.liveSession.findMany({ orderBy: { scheduledAt: 'asc' } });
      return NextResponse.json({
        success: true,
        liveSessions: lives.map(l => ({
          ...l,
          description: l.description || undefined,
          scheduledAt: l.scheduledAt.toISOString(),
          createdAt: l.createdAt.toISOString()
        }))
      });
    }

    if (authUser!.role === 'INSTRUCTOR') {
      const lives = await prisma.liveSession.findMany({
        where: { instructorId: authUser!.id },
        orderBy: { scheduledAt: 'asc' }
      });
      return NextResponse.json({
        success: true,
        liveSessions: lives.map(l => ({
          ...l,
          description: l.description || undefined,
          scheduledAt: l.scheduledAt.toISOString(),
          createdAt: l.createdAt.toISOString()
        }))
      });
    }

    // STUDENT: only live sessions of instructors they have an ACTIVE subscription with
    const activeSubs = await prisma.teacherSubscription.findMany({
      where: { studentId: authUser!.id, status: 'ACTIVE' },
      select: { instructorId: true, subjectId: true }
    });

    if (activeSubs.length === 0) {
      return NextResponse.json({ success: true, liveSessions: [] });
    }

    const lives = await prisma.liveSession.findMany({
      where: {
        OR: activeSubs.map(s => ({
          instructorId: s.instructorId,
          subjectId: s.subjectId
        }))
      },
      orderBy: { scheduledAt: 'asc' }
    });

    return NextResponse.json({
      success: true,
      liveSessions: lives.map(l => ({
        ...l,
        description: l.description || undefined,
        scheduledAt: l.scheduledAt.toISOString(),
        createdAt: l.createdAt.toISOString()
      }))
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { user: authUser, errorResponse } = await requireRole(['ADMIN', 'INSTRUCTOR']);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const {
      instructorId: rawInstructorId,
      subjectId,
      gradeId,
      title,
      description,
      meetUrl,
      scheduledAt,
      durationMinutes = 60
    } = body;

    const targetInstructorId =
      authUser!.role === 'ADMIN' && rawInstructorId ? String(rawInstructorId) : authUser!.id;

    if (!title || !String(title).trim()) {
      return NextResponse.json({ success: false, error: 'عنوان البث المباشر (اللايف) مطلوب' }, { status: 400 });
    }

    if (!meetUrl || !isValidMeetUrl(String(meetUrl))) {
      return NextResponse.json(
        { success: false, error: 'يرجى إدخال رابط Google Meet صحيح يبدأ بـ https://' },
        { status: 400 }
      );
    }

    if (!scheduledAt) {
      return NextResponse.json({ success: false, error: 'موعد بداية اللايف مطلوب' }, { status: 400 });
    }

    const parsedDate = new Date(scheduledAt);
    if (Number.isNaN(parsedDate.getTime())) {
      return NextResponse.json({ success: false, error: 'صيغة تاريخ ووقت البداية غير صالحة' }, { status: 400 });
    }

    const instructor = await prisma.user.findUnique({ where: { id: targetInstructorId } });
    if (!instructor) {
      return NextResponse.json({ success: false, error: 'المعلم غير موجود' }, { status: 404 });
    }

    let resolvedSubjectId = subjectId ? String(subjectId) : '';
    let resolvedSubjectName = 'المادة الدراسية';
    let resolvedGradeId = gradeId ? String(gradeId) : instructor.gradeId || 'grade_sec_3';

    if (resolvedSubjectId) {
      const subj = await prisma.subject.findUnique({ where: { id: resolvedSubjectId } });
      if (subj) {
        resolvedSubjectName = subj.nameAr;
        resolvedGradeId = subj.gradeId;
      }
    } else {
      const content = await prisma.instructorContent.findFirst({ where: { instructorId: targetInstructorId } });
      if (content) {
        resolvedSubjectId = content.subjectId;
        resolvedSubjectName = content.subjectName;
        resolvedGradeId = content.gradeId;
      }
    }

    const id = `live_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const created = await prisma.liveSession.create({
      data: {
        id,
        instructorId: instructor.id,
        instructorName: instructor.name,
        subjectId: resolvedSubjectId || 'subj_general',
        subjectName: resolvedSubjectName,
        gradeId: resolvedGradeId,
        title: String(title).trim(),
        description: description ? String(description).trim() : null,
        meetUrl: String(meetUrl).trim(),
        scheduledAt: parsedDate,
        durationMinutes: Math.max(15, Math.min(300, Number(durationMinutes) || 60))
      }
    });

    return NextResponse.json({
      success: true,
      liveSession: {
        id: created.id,
        instructorId: created.instructorId,
        instructorName: created.instructorName,
        subjectId: created.subjectId,
        subjectName: created.subjectName,
        gradeId: created.gradeId,
        title: created.title,
        description: created.description || undefined,
        meetUrl: created.meetUrl,
        scheduledAt: created.scheduledAt.toISOString(),
        durationMinutes: created.durationMinutes,
        createdAt: created.createdAt.toISOString()
      }
    });
  } catch (error: any) {
    console.error('Create live session error:', error);
    return NextResponse.json({ success: false, error: error.message || 'فشل إنشاء اللايف' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { user: authUser, errorResponse } = await requireRole(['ADMIN', 'INSTRUCTOR']);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'معرّف اللايف مطلوب' }, { status: 400 });
    }

    const existing = await prisma.liveSession.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'اللايف غير موجود' }, { status: 404 });
    }

    if (authUser!.role !== 'ADMIN' && existing.instructorId !== authUser!.id) {
      return NextResponse.json({ success: false, error: 'غير مصرح لك بحذف هذا اللايف' }, { status: 403 });
    }

    await prisma.liveSession.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'فشل حذف اللايف' }, { status: 500 });
  }
}
