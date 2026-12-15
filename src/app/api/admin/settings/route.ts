import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireRole } from '@/lib/auth-session';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    let config = await prisma.systemConfig.findFirst();

    if (!config) {
      config = await prisma.systemConfig.create({
        data: {
          id: 'default',
          platformCommissionRate: 15.0,
          payoutMinimumThreshold: 50.0,
          bannerAnnouncement: '🚀 مرحباً بكم في منصة YA7EDU الرقمية الذكية - العام الدراسي 2026',
          bannerEnabled: true,
          isMaintenanceMode: false
        }
      });
    }

    return NextResponse.json({
      success: true,
      config: {
        commissionRate: config.platformCommissionRate,
        minPayoutThreshold: config.payoutMinimumThreshold,
        bannerText: config.bannerAnnouncement || '',
        bannerEnabled: Boolean(config.bannerEnabled),
        maintenanceMode: Boolean(config.isMaintenanceMode)
      }
    });
  } catch (error: any) {
    console.error('Error fetching platform settings:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const { errorResponse } = await requireRole(['ADMIN']);
  if (errorResponse) return errorResponse;
  try {
    const body = await request.json();
    const {
      commissionRate,
      minPayoutThreshold,
      bannerText,
      bannerEnabled,
      maintenanceMode
    } = body;

    const rate = commissionRate !== undefined && !Number.isNaN(Number(commissionRate)) ? Number(commissionRate) : 15;
    const minThresh =
      minPayoutThreshold !== undefined && !Number.isNaN(Number(minPayoutThreshold))
        ? Number(minPayoutThreshold)
        : 50;
    const enabled = bannerEnabled !== undefined ? Boolean(bannerEnabled) : true;
    const text = bannerText !== undefined ? String(bannerText) : '';

    const updated = await prisma.systemConfig.upsert({
      where: { id: 'default' },
      update: {
        platformCommissionRate: rate,
        payoutMinimumThreshold: minThresh,
        bannerAnnouncement: text,
        bannerEnabled: enabled,
        isMaintenanceMode: Boolean(maintenanceMode)
      },
      create: {
        id: 'default',
        platformCommissionRate: rate,
        payoutMinimumThreshold: minThresh,
        bannerAnnouncement: text,
        bannerEnabled: enabled,
        isMaintenanceMode: Boolean(maintenanceMode)
      }
    });

    return NextResponse.json({
      success: true,
      config: {
        commissionRate: updated.platformCommissionRate,
        minPayoutThreshold: updated.payoutMinimumThreshold,
        bannerText: updated.bannerAnnouncement || '',
        bannerEnabled: Boolean(updated.bannerEnabled),
        maintenanceMode: Boolean(updated.isMaintenanceMode)
      }
    });
  } catch (error: any) {
    console.error('Error updating platform settings:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
