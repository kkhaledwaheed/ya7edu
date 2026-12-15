import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireRole } from '@/lib/auth-session';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const { user: authUser, errorResponse } = await requireRole(['ADMIN', 'INSTRUCTOR', 'STUDENT']);
  if (errorResponse) return errorResponse;
  try {
    const { actorName, action, details, entityType = 'PLATFORM', entityId } =
      await request.json();
    const validUserId = authUser!.id;
    const actorRole = authUser!.role;

    if (!action || !details) {
      return NextResponse.json({ success: false, error: 'Missing audit fields' }, { status: 400 });
    }

    const log = await prisma.auditLog.create({
      data: {
        userId: validUserId,
        action,
        entityType,
        entityId: entityId || null,
        metadata: JSON.stringify({
          actorName: actorName || authUser!.name || 'النظام',
          actorRole,
          details
        })
      }
    });

    return NextResponse.json({
      success: true,
      log: {
        id: log.id,
        actorName: actorName || authUser!.name || 'النظام',
        actorRole,
        action: log.action,
        details,
        timestamp: log.createdAt.toISOString()
      }
    });
  } catch (error: any) {
    console.error('Audit log error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
