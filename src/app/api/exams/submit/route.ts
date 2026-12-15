import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireRole } from '@/lib/auth-session';

export async function POST(request: Request) {
  const { user: authUser, errorResponse } = await requireRole(['STUDENT', 'ADMIN']);
  if (errorResponse) return errorResponse;
  try {
    const body = await request.json();
    const { examId, studentId: rawStudentId, studentName, answers, totalScore, maxScore, scorePercent, passed, isUnlocked } = body;
    const studentId = authUser!.role === 'ADMIN' ? (rawStudentId || authUser!.id) : authUser!.id;

    const attempt = await prisma.studentExamAttempt.upsert({
      where: {
        id: `attempt_${studentId}_${examId}`
      },
      update: {
        answers: JSON.stringify(answers),
        totalScore,
        maxScore,
        scorePercent,
        passed,
        isUnlocked,
        submittedAt: new Date()
      },
      create: {
        id: `attempt_${studentId}_${examId}`,
        examId,
        studentId,
        studentName,
        answers: JSON.stringify(answers),
        totalScore,
        maxScore,
        scorePercent,
        passed,
        isUnlocked,
        submittedAt: new Date()
      }
    });

    return NextResponse.json({ success: true, attempt });
  } catch (error: any) {
    console.error('Exam submit error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

