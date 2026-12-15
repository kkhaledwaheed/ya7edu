import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireRole } from '@/lib/auth-session';

export async function GET() {
  try {
    const subjects = await prisma.subject.findMany({
      include: { grade: true },
      orderBy: { id: 'asc' }
    });
    return NextResponse.json({ success: true, subjects });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { errorResponse } = await requireRole(['ADMIN']);
  if (errorResponse) return errorResponse;
  try {
    const { id: providedId, nameAr, nameEn, gradeId, icon = 'BookOpen', color = '#2563eb', description = '' } = await request.json();
    if (!nameAr || !gradeId) {
      return NextResponse.json({ success: false, error: 'اسم المادة والصف الدراسي مطلوبان' }, { status: 400 });
    }
    const id = providedId || `subj_${Date.now()}`;

    const newSubj = await prisma.subject.create({
      data: {
        id,
        nameAr: String(nameAr).trim(),
        nameEn: (nameEn || nameAr).trim(),
        gradeId,
        icon,
        color,
        description
      }
    });

    return NextResponse.json({ success: true, subject: newSubj });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const { errorResponse } = await requireRole(['ADMIN']);
  if (errorResponse) return errorResponse;
  try {
    const { id, nameAr, nameEn, gradeId, icon, color, description } = await request.json();
    if (!id) return NextResponse.json({ success: false, error: 'Missing subject id' }, { status: 400 });

    const updated = await prisma.subject.update({
      where: { id },
      data: {
        nameAr: nameAr || undefined,
        nameEn: nameEn || undefined,
        gradeId: gradeId || undefined,
        icon: icon || undefined,
        color: color || undefined,
        description: description !== undefined ? description : undefined
      }
    });

    return NextResponse.json({ success: true, subject: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { errorResponse } = await requireRole(['ADMIN']);
  if (errorResponse) return errorResponse;
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ success: false, error: 'Missing subject id' }, { status: 400 });

    await prisma.subject.delete({
      where: { id }
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

