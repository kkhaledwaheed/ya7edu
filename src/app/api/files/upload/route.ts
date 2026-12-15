import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { requireRole } from '@/lib/auth-session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireRole(['ADMIN', 'INSTRUCTOR', 'STUDENT']);
  if (errorResponse) return errorResponse;
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const rawFolder = String(formData.get('folder') || 'booklets');
    const folder = rawFolder === 'avatars' ? 'avatars' : 'booklets';

    if (!file) {
      return NextResponse.json({ success: false, error: 'لم يتم إرفاق ملف' }, { status: 400 });
    }

    const baseName = path.basename(file.name || 'upload.bin');
    const ext = path.extname(baseName).toLowerCase();
    const allowedExts = ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.doc', '.docx', '.ppt', '.pptx'];
    if (!allowedExts.includes(ext)) {
      return NextResponse.json(
        { success: false, error: 'نوع الملف غير مسموح به' },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const sizeMB = (file.size / (1024 * 1024)).toFixed(1);

    const safeFileName = baseName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const prefix = folder === 'avatars' ? 'avatar' : 'doc';
    const uniqueName = `${prefix}_${Date.now()}_${safeFileName}`;

    try {
      const uploadDir = path.join(process.cwd(), 'public', 'uploads', folder);
      await mkdir(uploadDir, { recursive: true });
      const filePath = path.join(uploadDir, uniqueName);
      await writeFile(filePath, buffer);

      return NextResponse.json({
        success: true,
        url: `/uploads/${folder}/${uniqueName}`,
        fileSize: `${sizeMB} MB`,
        fileName: file.name
      });
    } catch (fsErr: any) {
      // On read-only serverless environments (like Vercel), fallback to data URL for files <= 3.5 MB
      if (file.size <= 3.5 * 1024 * 1024) {
        const mime = file.type || (folder === 'avatars' ? 'image/jpeg' : 'application/pdf');
        const dataUrl = `data:${mime};base64,${buffer.toString('base64')}`;
        return NextResponse.json({
          success: true,
          url: dataUrl,
          fileSize: `${sizeMB} MB`,
          fileName: file.name
        });
      }
      return NextResponse.json(
        {
          success: false,
          error:
            'بيئة الاستضافة الحالية لا تسمح بحفظ ملفات أكبر من 3.5 ميجابايت محلياً: ' +
            fsErr.message
        },
        { status: 500 }
      );
    }
  } catch (error: any) {
    console.error('File upload error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'فشل رفع الملف' },
      { status: 500 }
    );
  }
}
