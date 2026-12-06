import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const { userId, actorName, actorRole, action, details, entityType = 'PLATFORM', entityId } =
      await request.json();

    if (!action || !details) {
      return NextResponse.json({ success: false, error: 'Missing audit fields' }, { status: 400 });
    }

    // Verify userId exists if provided, to prevent FK failure
    let validUserId: string | null = null;
    if (userId) {
      const u = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
      if (u) validUserId = u.id;
    }

    const log = await prisma.auditLog.create({
      data: {
        userId: validUserId,
        action,
        entityType,
        entityId: entityId || null,
        metadata: JSON.stringify({
          actorName: actorName || 'النظام',
          actorRole: actorRole || 'ADMIN',
          details
        })
      }
    });

    return NextResponse.json({
      success: true,
      log: {
        id: log.id,
        actorName: actorName || 'النظام',
        actorRole: actorRole || 'ADMIN',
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
