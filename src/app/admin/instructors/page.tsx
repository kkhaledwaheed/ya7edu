'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useLMS } from '@/context/lms-context';
import { User, AcademicGradeId, PlatformValidityType, UserStatus } from '@/lib/types';
import { mockAcademicGrades, mockSubjects } from '@/lib/mock-data/grades-subjects';
import {
  GraduationCap,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Calendar,
  Phone,
  Mail,
  ShieldCheck,
  Edit3,
  RotateCcw,
  Ban,
  UserCheck,
  X,
  Sparkles,
  Layers,
  BookOpen,
  ArrowRight,
  MessageCircle,
  Camera,
  UploadCloud,
  Loader2
} from 'lucide-react';
import confetti from 'canvas-confetti';

export default function AdminInstructorsPage() {
  const router = useRouter();
  const {
    users,
    createInstructor,
    updateInstructorSubscription,
    impersonateUser,
    academicGrades,
    allSubjects,
    instructorContents
  } = useLMS();

  // تصفية المعلمين فقط
  const instructors = users.filter(u => u.role === 'INSTRUCTOR');

  const [searchQuery, setSearchQuery] = useState('');
  const [filterValidity, setFilterValidity] = useState<string>('ALL');
  const [notification, setNotification] = useState<string | null>(null);

  // بيانات السيستم (نظام الحضور والسناتر)
  type MamiTeacher = {
    username: string;
    name: string;
    role: string;
    teacherUsername?: string | null;
    status?: 'ACTIVE' | 'SUSPENDED';
    validityType?: 'LIFETIME' | 'TIME_LIMITED';
    validityDurationLabel?: string | null;
    validityExpiresAt?: string | null;
    remainingDays?: number | null;
    isExpired?: boolean;
    linkedCenter?: string | null;
    profileImage?: string | null;
  };
  const [mamiUsers, setMamiUsers] = useState<MamiTeacher[]>([]);
  const [mamiAssistants, setMamiAssistants] = useState<MamiTeacher[]>([]);
  const [mamiLoading, setMamiLoading] = useState(false);

  const refreshMamiUsers = async () => {
    try {
      setMamiLoading(true);
      const res = await fetch('/api/admin/instructors', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.success) {
        if (Array.isArray(data.mamiUsers)) setMamiUsers(data.mamiUsers);
        if (Array.isArray(data.mamiAssistants)) setMamiAssistants(data.mamiAssistants);
      }
    } catch {
      // Ignore transient system fetch errors
    } finally {
      setMamiLoading(false);
    }
  };

  // حالة نافذة إضافة معلم أو مساعد جديد
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [targetMode, setTargetMode] = useState<'BOTH' | 'YA7EDU_ONLY' | 'MAMI_ONLY'>('BOTH');
  const [mimiAccountRole, setMimiAccountRole] = useState<'admin' | 'assistant'>('admin');
  const [mimiTeacherUsername, setMimiTeacherUsername] = useState('');
  const [mimiSameCredentials, setMimiSameCredentials] = useState(true);
  const [mimiUsername, setMimiUsername] = useState('');
  const [mimiPassword, setMimiPassword] = useState('Password@123');
  const [mimiSeparateValidity, setMimiSeparateValidity] = useState(false);
  const [mimiValidityType, setMimiValidityType] = useState<PlatformValidityType>('TIME_LIMITED');
  const [mimiDurationPreset, setMimiDurationPreset] = useState<'1_MONTH' | 'FULL_TERM' | 'FULL_YEAR' | 'CUSTOM'>('FULL_YEAR');
  const [mimiCustomDate, setMimiCustomDate] = useState('2027-06-30');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('Password@123');
  const [newPhone, setNewPhone] = useState('');
  const [newAvatar, setNewAvatar] = useState('');
  const [isUploadingNewAvatar, setIsUploadingNewAvatar] = useState(false);
  const [newAvatarError, setNewAvatarError] = useState<string | null>(null);
  const [selectedGrades, setSelectedGrades] = useState<AcademicGradeId[]>(['grade_sec_3']);
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(['subj_g3_phys']);
  const [newValidityType, setNewValidityType] = useState<PlatformValidityType>('TIME_LIMITED');
  const [newDurationPreset, setNewDurationPreset] = useState<'1_MONTH' | 'FULL_TERM' | 'FULL_YEAR' | 'CUSTOM'>('FULL_YEAR');
  const [newCustomDate, setNewCustomDate] = useState('2027-06-30');
  const [newPriceMonthly, setNewPriceMonthly] = useState<number>(180);
  const [newPriceTerm, setNewPriceTerm] = useState<number>(450);
  const [newPriceYear, setNewPriceYear] = useState<number>(800);

  // حالة نافذة تمديد/تعديل اشتراك المعلم
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedInstructorForEdit, setSelectedInstructorForEdit] = useState<User | null>(null);
  const [editSyncToMami, setEditSyncToMami] = useState(true);
  const [editAddToMami, setEditAddToMami] = useState(false);
  const [editMimiUsername, setEditMimiUsername] = useState('');
  const [editMimiPassword, setEditMimiPassword] = useState('');

  // نافذة تعديل/تمديد حساب MAMI فقط
  const [mamiEditUser, setMamiEditUser] = useState<MamiTeacher | null>(null);
  const [mamiEditValidityType, setMamiEditValidityType] = useState<PlatformValidityType>('TIME_LIMITED');
  const [mamiEditPreset, setMamiEditPreset] = useState<'1_MONTH' | 'FULL_TERM' | 'FULL_YEAR' | 'CUSTOM'>('FULL_YEAR');
  const [mamiEditCustomDate, setMamiEditCustomDate] = useState('2027-06-30');
  const [mamiEditStatus, setMamiEditStatus] = useState<'ACTIVE' | 'SUSPENDED'>('ACTIVE');
  const [mamiEditSaving, setMamiEditSaving] = useState(false);
  const [editAvatar, setEditAvatar] = useState('');
  const [isUploadingEditAvatar, setIsUploadingEditAvatar] = useState(false);
  const [editValidityType, setEditValidityType] = useState<PlatformValidityType>('TIME_LIMITED');
  const [editDurationPreset, setEditDurationPreset] = useState<'1_MONTH' | 'FULL_TERM' | 'FULL_YEAR' | 'LIFETIME' | 'CUSTOM'>('FULL_TERM');
  const [editCustomDate, setEditCustomDate] = useState('2027-06-30');
  const [editGrades, setEditGrades] = useState<AcademicGradeId[]>([]);
  const [editSubjects, setEditSubjects] = useState<string[]>([]);
  const [editPriceMonthly, setEditPriceMonthly] = useState<number>(180);
  const [editPriceTerm, setEditPriceTerm] = useState<number>(450);
  const [editPriceYear, setEditPriceYear] = useState<number>(800);

  const [mountedTime, setMountedTime] = useState<number | null>(null);

  useEffect(() => {
    setMountedTime(Date.now());
    refreshMamiUsers();
  }, []);

  // دوال التحقق من الصلاحية
  const isInstructorExpired = (instructor: User) => {
    if (instructor.validityType === 'LIFETIME') return false;
    if (!instructor.validityExpiresAt) return false;
    if (!mountedTime) return false;
    return new Date(instructor.validityExpiresAt).getTime() < mountedTime;
  };

  const getRemainingDays = (instructor: User) => {
    if (instructor.validityType === 'LIFETIME') return null;
    if (!instructor.validityExpiresAt) return null;
    if (!mountedTime) return null;
    const diff = new Date(instructor.validityExpiresAt).getTime() - mountedTime;
    return Math.max(0, Math.ceil(diff / (1000 * 3600 * 24)));
  };

  // تصفية القائمة
  const filteredInstructors = instructors.filter(inst => {
    const matchesSearch =
      inst.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inst.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (inst.phone || '').includes(searchQuery);
    if (!matchesSearch) return false;

    if (filterValidity === 'LIFETIME' && inst.validityType !== 'LIFETIME') return false;
    if (filterValidity === 'EXPIRED' && !isInstructorExpired(inst)) return false;
    if (filterValidity === 'ACTIVE' && (isInstructorExpired(inst) || inst.status !== 'ACTIVE')) return false;

    return true;
  });

  // ضغط ورفع صورة المدرس إلى الخادم
  const compressAndUploadTeacherPhoto = async (
    file: File,
    setBusy: (busy: boolean) => void,
    onSuccess: (url: string) => void,
    onError: (msg: string) => void
  ) => {
    if (!file.type.startsWith('image/')) {
      onError('يرجى اختيار ملف صورة صالح (JPG, PNG, WebP).');
      return;
    }

    setBusy(true);
    onError('');

    try {
      const processedFile: File = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result !== 'string') {
            resolve(file);
            return;
          }
          const img = new window.Image();
          img.onload = () => {
            const maxDim = 420;
            const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
            const w = Math.max(1, Math.round(img.width * scale));
            const h = Math.max(1, Math.round(img.height * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(file);
              return;
            }
            ctx.drawImage(img, 0, 0, w, h);
            canvas.toBlob(
              (blob) => {
                if (blob) {
                  resolve(new File([blob], `teacher_${Date.now()}.jpg`, { type: 'image/jpeg' }));
                } else {
                  resolve(file);
                }
              },
              'image/jpeg',
              0.86
            );
          };
          img.onerror = () => resolve(file);
          img.src = reader.result;
        };
        reader.onerror = () => resolve(file);
        reader.readAsDataURL(file);
      });

      const formData = new FormData();
      formData.append('file', processedFile);
      formData.append('folder', 'avatars');

      const res = await fetch('/api/files/upload', {
        method: 'POST',
        body: formData
      });
      const result = await res.json();

      if (res.ok && result.success && result.url) {
        onSuccess(result.url);
      } else {
        onError(result?.error || 'تعذر رفع صورة المدرس');
      }
    } catch (err: any) {
      onError(err?.message || 'حدث خطأ أثناء رفع صورة المدرس');
    } finally {
      setBusy(false);
    }
  };

  const computeValidityRange = (
    vType: PlatformValidityType,
    preset: '1_MONTH' | 'FULL_TERM' | 'FULL_YEAR' | 'CUSTOM',
    customDate: string
  ) => {
    let validityLabel = 'مفتوح مدى الحياة';
    let expiresAt: string | undefined = undefined;
    if (vType === 'TIME_LIMITED') {
      const targetDate = new Date();
      if (preset === '1_MONTH') {
        targetDate.setDate(targetDate.getDate() + 30);
        validityLabel = 'شهر واحد';
      } else if (preset === 'FULL_TERM') {
        targetDate.setDate(targetDate.getDate() + 120);
        validityLabel = 'فصل دراسي (ترم)';
      } else if (preset === 'FULL_YEAR') {
        targetDate.setDate(targetDate.getDate() + 365);
        validityLabel = 'سنة دراسية كاملة';
      } else {
        targetDate.setTime(new Date(`${customDate}T23:59:59`).getTime());
        validityLabel = `محدد حتى ${new Date(customDate).toLocaleDateString('ar-EG')}`;
      }
      expiresAt = targetDate.toISOString();
    }
    return { validityLabel, expiresAt };
  };

  // إضافة معلم جديد
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const includeYa7edu = targetMode === 'BOTH' || targetMode === 'YA7EDU_ONLY';
    const includeMami = targetMode === 'BOTH' || targetMode === 'MAMI_ONLY';

    if (includeYa7edu && !newAvatar.trim()) {
      setNewAvatarError('يرجى رفع صورة شخصية للمدرس أولاً قبل إنشاء الحساب.');
      return;
    }
    if (!newName.trim()) {
      alert('يرجى إدخال اسم المعلم.');
      return;
    }
    if (includeYa7edu && !newEmail.trim()) {
      alert('يرجى إدخال البريد الإلكتروني للمعلم في YA7EDU.');
      return;
    }
    if (includeMami) {
      const targetMimiUser =
        mimiSameCredentials && includeYa7edu ? newEmail.trim().toLowerCase() : mimiUsername.trim();
      const targetMimiPass =
        mimiSameCredentials && includeYa7edu ? newPassword.trim() : mimiPassword.trim();
      if (!targetMimiUser || !targetMimiPass) {
        alert('يرجى إدخال اسم المستخدم وكلمة المرور الخاصة بالسيستم.');
        return;
      }
      if (targetMimiUser.length > 50) {
        alert('اسم المستخدم في السيستم يجب ألا يتجاوز 50 حرفاً. اختر "بيانات منفصلة" وأدخل اسماً أقصر.');
        return;
      }
      if (targetMode === 'MAMI_ONLY' && mimiAccountRole === 'assistant' && !mimiTeacherUsername.trim()) {
        alert('يرجى اختيار المدرس المرتبط بحساب المساعد في السيستم.');
        return;
      }
    }

    const { validityLabel, expiresAt } = computeValidityRange(
      newValidityType,
      newDurationPreset,
      newCustomDate
    );

    const mimiValidity =
      targetMode === 'BOTH' && mimiSeparateValidity
        ? computeValidityRange(mimiValidityType, mimiDurationPreset, mimiCustomDate)
        : { validityLabel, expiresAt };

    const res = await createInstructor({
      name: newName,
      email: newEmail,
      phone: newPhone,
      password: newPassword,
      avatar: newAvatar,
      assignedGradeIds: selectedGrades,
      assignedSubjectIds: selectedSubjects,
      validityType: newValidityType,
      validityDurationLabel: validityLabel,
      validityExpiresAt: expiresAt,
      priceMonthly: newPriceMonthly,
      priceTerm: newPriceTerm,
      priceYear: newPriceYear,
      targetMode,
      mimiSameCredentials: includeYa7edu ? mimiSameCredentials : false,
      mimiUsername: mimiSameCredentials && includeYa7edu ? newEmail.trim().toLowerCase() : mimiUsername.trim(),
      mimiPassword: mimiSameCredentials && includeYa7edu ? newPassword.trim() : mimiPassword.trim(),
      mimiValidityType:
        targetMode === 'BOTH' && mimiSeparateValidity ? mimiValidityType : newValidityType,
      mimiValidityDurationLabel: mimiValidity.validityLabel,
      mimiValidityExpiresAt: mimiValidity.expiresAt ?? null,
      mimiAccountRole: targetMode === 'MAMI_ONLY' ? mimiAccountRole : 'admin',
      mimiTeacherUsername: targetMode === 'MAMI_ONLY' && mimiAccountRole === 'assistant' ? mimiTeacherUsername.trim() : undefined
    });

    if (!res.success) {
      alert(res.error || 'تعذر حفظ الحساب في قاعدة البيانات');
      return;
    }

    if (includeMami) {
      await refreshMamiUsers();
    }

    setCreateModalOpen(false);
    const targetSummary =
      targetMode === 'BOTH'
        ? 'في YA7EDU و السيستم'
        : targetMode === 'MAMI_ONLY'
        ? (mimiAccountRole === 'assistant' ? 'كحساب مساعد في السيستم' : 'في السيستم فقط')
        : 'في YA7EDU فقط';
    setNotification(`تم إنشاء وتفعيل حساب "${newName}" (${targetSummary}) بنجاح!`);
    confetti({ particleCount: 90, spread: 60, origin: { y: 0.6 } });

    // إعادة تعيين الحقول
    setNewName('');
    setNewEmail('');
    setNewPhone('');
    setNewAvatar('');
    setNewAvatarError(null);
    setMimiAccountRole('admin');
    setMimiTeacherUsername('');
    setMimiUsername('');
    setMimiUsername('');
    setMimiPassword('Password@123');
    setMimiSameCredentials(true);
    setMimiSeparateValidity(false);
    setNewPriceMonthly(180);
    setNewPriceTerm(450);
    setNewPriceYear(800);
  };

  // فتح نافذة تعديل وتمديد الصلاحية
  const handleOpenEdit = (inst: User) => {
    setSelectedInstructorForEdit(inst);
    setEditAvatar(inst.avatar || '');
    setEditValidityType(inst.validityType || 'TIME_LIMITED');
    setEditGrades(inst.assignedGradeIds || ['grade_sec_3']);
    setEditSubjects(inst.assignedSubjectIds || ['subj_g3_phys']);
    setEditSyncToMami(Boolean(inst.mimiUsername));
    setEditAddToMami(false);
    setEditMimiUsername(inst.mimiUsername || inst.email);
    setEditMimiPassword('');
    const existingContent = instructorContents.find(c => c.instructorId === inst.id);
    setEditPriceMonthly(existingContent?.priceMonthly ?? 180);
    setEditPriceTerm(existingContent?.priceTerm ?? 450);
    setEditPriceYear(existingContent?.priceYear ?? 800);
    setEditCustomDate(
      inst.validityExpiresAt ? new Date(inst.validityExpiresAt).toISOString().split('T')[0] : '2027-06-30'
    );
    setEditModalOpen(true);
  };

  // حفظ التعديلات والتمديد
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInstructorForEdit) return;

    const { validityLabel, expiresAt } = computeValidityRange(
      editValidityType,
      editDurationPreset === 'LIFETIME' ? 'FULL_TERM' : editDurationPreset,
      editCustomDate
    );

    const res = await updateInstructorSubscription(selectedInstructorForEdit.id, {
      avatar:
        editAvatar && editAvatar !== selectedInstructorForEdit.avatar
          ? editAvatar
          : undefined,
      validityType: editValidityType,
      validityDurationLabel: validityLabel,
      validityExpiresAt: expiresAt,
      assignedGradeIds: editGrades,
      assignedSubjectIds: editSubjects,
      status: 'ACTIVE', // إعادة التنشيط في حال كان منتهي الصلاحية
      priceMonthly: editPriceMonthly,
      priceTerm: editPriceTerm,
      priceYear: editPriceYear,
      syncToMami: Boolean(selectedInstructorForEdit.mimiUsername) && editSyncToMami,
      addToMami: !selectedInstructorForEdit.mimiUsername && editAddToMami,
      mimiUsername: editMimiUsername.trim(),
      mimiPassword: editMimiPassword.trim() || undefined,
      mimiStatus: 'ACTIVE'
    });

    if (!res.success) {
      alert(res.error || 'تعذر تحديث بيانات المعلم في قاعدة البيانات');
      return;
    }

    if (selectedInstructorForEdit.mimiUsername || editAddToMami) {
      await refreshMamiUsers();
    }

    setEditModalOpen(false);
    setNotification(`تم تحديث وتمديد اشتراك وصلاحيات المعلم "${selectedInstructorForEdit.name}" وحفظها في قاعدة البيانات بنجاح!`);
    confetti({ particleCount: 70, spread: 50, origin: { y: 0.6 } });
  };

  // إيقاف مؤقت أو إعادة تفعيل المعلم
  const handleToggleStatus = async (inst: User) => {
    const nextStatus: UserStatus = inst.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    const res = await updateInstructorSubscription(inst.id, {
      status: nextStatus,
      syncToMami: Boolean(inst.mimiUsername),
      mimiStatus: nextStatus
    });
    if (!res.success) {
      alert(res.error || 'تعذر تغيير حالة المعلم في قاعدة البيانات');
      return;
    }
    if (inst.mimiUsername) {
      await refreshMamiUsers();
    }
    setNotification(
      nextStatus === 'SUSPENDED'
        ? `تم إيقاف حساب المعلم "${inst.name}" مؤقتاً في قاعدة البيانات.`
        : `تم إعادة تفعيل حساب المعلم "${inst.name}" في قاعدة البيانات.`
    );
  };

  const handleOpenMamiEdit = (mUser: MamiTeacher) => {
    setMamiEditUser(mUser);
    setMamiEditValidityType(mUser.validityType === 'TIME_LIMITED' ? 'TIME_LIMITED' : 'LIFETIME');
    setMamiEditPreset('FULL_YEAR');
    setMamiEditCustomDate(
      mUser.validityExpiresAt ? new Date(mUser.validityExpiresAt).toISOString().split('T')[0] : '2027-06-30'
    );
    setMamiEditStatus(mUser.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE');
  };

  const handleMamiEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mamiEditUser) return;
    setMamiEditSaving(true);
    try {
      const { validityLabel, expiresAt } = computeValidityRange(
        mamiEditValidityType,
        mamiEditPreset,
        mamiEditCustomDate
      );
      const res = await fetch('/api/admin/instructors', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetSystem: 'MAMI_ONLY',
          mimiUsername: mamiEditUser.username,
          status: mamiEditStatus,
          validityType: mamiEditValidityType,
          validityDurationLabel: validityLabel,
          validityExpiresAt: expiresAt ?? null
        })
      });
      const result = await res.json();
      if (!res.ok || !result.success) {
        alert(result?.error || 'تعذر تحديث حساب السيستم');
        return;
      }
      await refreshMamiUsers();
      setMamiEditUser(null);
      setNotification(`تم تحديث اشتراك حساب السيستم "${mamiEditUser.name}" بنجاح.`);
    } finally {
      setMamiEditSaving(false);
    }
  };

  const handleToggleMamiOnlyStatus = async (mUser: MamiTeacher) => {
    const nextStatus = mUser.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    const res = await fetch('/api/admin/instructors', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetSystem: 'MAMI_ONLY',
        mimiUsername: mUser.username,
        status: nextStatus
      })
    });
    const result = await res.json();
    if (!res.ok || !result.success) {
      alert(result?.error || 'تعذر تغيير حالة الحساب في السيستم');
      return;
    }
    await refreshMamiUsers();
    setNotification(
      nextStatus === 'SUSPENDED'
        ? `تم إيقاف حساب السيستم "${mUser.name}"`
        : `تم تفعيل حساب السيستم "${mUser.name}"`
    );
  };

  const handleDeleteMamiUser = async (mUser: MamiTeacher) => {
    if (!confirm(`هل أنت متأكد من حذف حساب "${mUser.name}" (${mUser.username}) من السيستم؟`)) return;
    try {
      const res = await fetch(`/api/admin/instructors?mamiUsername=${encodeURIComponent(mUser.username)}`, {
        method: 'DELETE'
      });
      const result = await res.json();
      if (!res.ok || !result?.success) {
        alert(result?.error || 'تعذر حذف الحساب من السيستم');
        return;
      }
      await refreshMamiUsers();
      setNotification(`تم حذف حساب "${mUser.name}" من السيستم بنجاح.`);
    } catch {
      alert('حدث خطأ أثناء الحذف من السيستم');
    }
  };

  const handleOpenCreateAssistant = (teacherUsername: string) => {
    setTargetMode('MAMI_ONLY');
    setMimiAccountRole('assistant');
    setMimiTeacherUsername(teacherUsername);
    setMimiSameCredentials(false);
    setNewName('');
    setMimiUsername('');
    setMimiPassword('Password@123');
    setCreateModalOpen(true);
  };

  // تسجيل الدخول كمعلم (انتحال الهوية)
  const handleImpersonate = (inst: User) => {
    impersonateUser(inst.id);
    router.push('/instructor');
  };

  return (
    <div className="space-y-8 font-sans text-right">
      {/* رأس الصفحة والإجراءات */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold mb-2">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>حوكمة المعلمين وإدارة اشتراكات المنصة</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            إنشاء وإدارة اشتراكات المعلمين
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            التسجيل المباشر للمعلمين محظور للعامة ومحصور بالإدارة؛ أنشئ حسابات المدرسين، حدد المواد والصفوف المسندة، واضبط فترات الصلاحية (مفتوح مدى الحياة أو محدد المدة).
          </p>
        </div>

        <button
          onClick={() => setCreateModalOpen(true)}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-slate-900 font-bold text-xs flex items-center gap-2 shadow-lg shadow-cyan-600/30 transition shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة معلم جديد وتحديد الصلاحية</span>
        </button>
      </div>

      {notification && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-xs font-semibold text-emerald-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notification}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-emerald-400 hover:text-slate-900">
            إغلاق
          </button>
        </div>
      )}

      {/* بطاقات الإحصائيات السريعة */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500">إجمالي المعلمين المعتمدين</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{instructors.length} معلم</div>
          <div className="text-[11px] text-blue-600 mt-0.5">حصرياً عبر الإدارة</div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500">اشتراكات مدى الحياة</div>
          <div className="text-2xl font-extrabold text-emerald-400 mt-1">
            {instructors.filter(i => i.validityType === 'LIFETIME').length}
          </div>
          <div className="text-[11px] text-emerald-400/80 mt-0.5">صلاحية دائمة بدون انتهاء</div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500">اشتراكات محددة المدة</div>
          <div className="text-2xl font-extrabold text-blue-700 mt-1">
            {instructors.filter(i => i.validityType === 'TIME_LIMITED' && !isInstructorExpired(i)).length}
          </div>
          <div className="text-[11px] text-blue-700/80 mt-0.5">تجديد فصلي وسنوي</div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500">منتهي الصلاحية / معلق</div>
          <div className="text-2xl font-extrabold text-blue-600 mt-1">
            {instructors.filter(i => isInstructorExpired(i) || i.status === 'SUSPENDED').length}
          </div>
          <div className="text-[11px] text-blue-600/80 mt-0.5">يتطلب تمديد أو مراجعة</div>
        </div>
      </div>

      {/* شريط البحث والتصفية */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="بحث بالاسم، البريد الإلكتروني، أو رقم الهاتف..."
            className="w-full bg-white border border-slate-200 rounded-xl pr-9 pl-4 py-2 text-xs text-slate-800 placeholder-gray-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Filter className="w-3.5 h-3.5" />
          <span>تصفية الصلاحية:</span>
          <select
            value={filterValidity}
            onChange={e => setFilterValidity(e.target.value)}
            className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
          >
            <option value="ALL">جميع المعلمين</option>
            <option value="ACTIVE">نشط وساري الصلاحية</option>
            <option value="LIFETIME">مفتوح مدى الحياة فقط</option>
            <option value="EXPIRED">منتهي الصلاحية</option>
          </select>
        </div>
      </div>

      {/* جدول المعلمين وصلاحياتهم */}
      <div className="rounded-3xl bg-white border border-slate-200 shadow-sm overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-white/80 text-slate-500 uppercase tracking-wider text-[10px] border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">المعلم</th>
                <th className="py-3.5 px-4">المواد المسندة</th>
                <th className="py-3.5 px-4">أسعار الاشتراك</th>
                <th className="py-3.5 px-4">الصفوف الدراسية</th>
                <th className="py-3.5 px-4">نوع الصلاحية</th>
                <th className="py-3.5 px-4">حالة الحساب وتاريخ الانتهاء</th>
                <th className="py-3.5 px-4">حساب السيستم والمتبقي</th>
                <th className="py-3.5 px-4 text-left">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800 text-slate-700">
              {filteredInstructors.map(inst => {
                const isLifetime = inst.validityType === 'LIFETIME';
                const isExpired = isInstructorExpired(inst);
                const remaining = getRemainingDays(inst);
                const isSuspended = inst.status === 'SUSPENDED';
                const instContent = instructorContents.find(c => c.instructorId === inst.id);

                return (
                  <tr key={inst.id} className="hover:bg-slate-50 transition">
                    <td suppressHydrationWarning className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={inst.avatar}
                          alt={inst.name}
                          className="w-10 h-10 rounded-2xl object-cover ring-2 ring-gray-700 shrink-0"
                        />
                        <div>
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            <span>{inst.name}</span>
                            {isSuspended && (
                              <span className="text-[9px] bg-rose-500/20 text-blue-700 px-1.5 py-0.2 rounded font-bold">
                                موقوف
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                            <span className="font-mono">{inst.email}</span>
                            {inst.phone && (
                              <span className="text-blue-600 font-mono flex items-center gap-1">
                                <Phone className="w-3 h-3" />
                                <span>{inst.phone}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td suppressHydrationWarning className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1">
                        {inst.assignedSubjectIds && inst.assignedSubjectIds.length > 0 ? (
                          inst.assignedSubjectIds.map(subId => {
                            const sub = (allSubjects || mockSubjects).find(s => s.id === subId);
                            return (
                              <span
                                key={subId}
                                className="text-[10px] font-bold px-2 py-0.5 rounded bg-cyan-500/15 text-blue-700 border border-cyan-500/30"
                              >
                                {sub?.nameAr || subId}
                              </span>
                            );
                          })
                        ) : (
                          <span className="text-gray-500">الفيزياء</span>
                        )}
                      </div>
                    </td>

                    <td suppressHydrationWarning className="py-3.5 px-4">
                      <div className="space-y-0.5 font-mono">
                        <span className="text-xs font-extrabold text-blue-700 block">
                          {instContent?.priceMonthly ?? 180} ج.م <span className="text-[10px] font-sans font-normal text-slate-500">/ شهر</span>
                        </span>
                        <span className="text-[10px] text-slate-500 block">
                          ترم: {instContent?.priceTerm ?? 450} • سنة: {instContent?.priceYear ?? 800}
                        </span>
                      </div>
                    </td>

                    <td suppressHydrationWarning className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1">
                        {inst.assignedGradeIds && inst.assignedGradeIds.length > 0 ? (
                          inst.assignedGradeIds.map(gid => {
                            const g = (academicGrades || mockAcademicGrades).find(gr => gr.id === gid);
                            return (
                              <span
                                key={gid}
                                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200"
                              >
                                {g?.nameAr || gid}
                              </span>
                            );
                          })
                        ) : (
                          <span className="text-gray-500">الصف الثالث</span>
                        )}
                      </div>
                    </td>

                    <td suppressHydrationWarning className="py-3.5 px-4">
                      {isLifetime ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
                          <Sparkles className="w-3 h-3 text-emerald-400" />
                          <span>دائم (مدى الحياة)</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-500/20 text-blue-700 text-[10px] font-bold border border-cyan-500/30">
                          <Clock className="w-3 h-3 text-blue-600" />
                          <span>{inst.validityDurationLabel || 'محدد المدة'}</span>
                        </span>
                      )}
                    </td>

                    <td suppressHydrationWarning className="py-3.5 px-4">
                      {isLifetime ? (
                        <div>
                          <span className="text-xs text-emerald-400 font-bold block">نشط دائم (مدى الحياة)</span>
                          <span className="text-[10px] text-slate-500 font-mono block mt-0.5">
                            مشترك منذ: {Math.max(1, Math.floor(((mountedTime || new Date(inst.joinedAt || '2023-01-01').getTime()) - new Date(inst.joinedAt || '2023-01-01').getTime()) / (1000 * 3600 * 24 * 30)))} شهر
                          </span>
                        </div>
                      ) : isExpired ? (
                        <div>
                          <div className="text-blue-600 font-bold text-xs flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>منتهي الصلاحية</span>
                          </div>
                          <span className="text-[10px] text-gray-500 font-mono block mt-0.5">
                            كان مشتركاً منذ {Math.max(1, Math.floor(((mountedTime || new Date(inst.joinedAt || '2023-01-01').getTime()) - new Date(inst.joinedAt || '2023-01-01').getTime()) / (1000 * 3600 * 24 * 30)))} شهر
                          </span>
                        </div>
                      ) : (
                        <div>
                          <div className="text-xs font-bold text-slate-900 flex items-center gap-1 font-mono">
                            <Calendar className="w-3.5 h-3.5 text-blue-600" />
                            <span>
                              ينتهي في: {inst.validityExpiresAt
                                ? new Date(inst.validityExpiresAt).toLocaleDateString('ar-EG')
                                : 'محدد'}
                            </span>
                          </div>
                          {remaining !== null && (
                            <div className="inline-block text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md font-mono font-bold mt-1">
                              متبقي: {remaining} يوم
                            </div>
                          )}
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                            مشترك منذ: {Math.max(1, Math.floor(((mountedTime || new Date(inst.joinedAt || '2023-01-01').getTime()) - new Date(inst.joinedAt || '2023-01-01').getTime()) / (1000 * 3600 * 24 * 30)))} شهر
                          </div>
                        </div>
                      )}
                    </td>

                    <td suppressHydrationWarning className="py-3.5 px-4">
                      {(() => {
                        const linkedMami = inst.mimiUsername
                          ? mamiUsers.find(m => m.username === inst.mimiUsername)
                          : undefined;
                        if (!inst.mimiUsername) {
                          return (
                            <span className="text-[11px] text-slate-400">
                              غير مضاف في السيستم
                            </span>
                          );
                        }
                        if (!linkedMami) {
                          return (
                            <div className="space-y-0.5">
                              <span className="font-mono text-[11px] font-bold text-slate-700 block">
                                {inst.mimiUsername}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {mamiLoading ? 'جاري التحميل...' : 'مربوط'}
                              </span>
                            </div>
                          );
                        }
                        return (
                          <div className="space-y-1">
                            <div className="font-mono text-[11px] font-bold text-slate-900">
                              {linkedMami.username}
                            </div>
                            {linkedMami.status === 'SUSPENDED' ? (
                              <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                                السيستم موقوف
                              </span>
                            ) : linkedMami.validityType === 'TIME_LIMITED' ? (
                              linkedMami.isExpired ? (
                                <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                                  السيستم منتهي
                                </span>
                              ) : (
                                <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 font-mono">
                                  متبقي: {linkedMami.remainingDays ?? 0} يوم
                                </span>
                              )
                            ) : (
                              <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                                السيستم مدى الحياة
                              </span>
                            )}
                            <div>
                              <button
                                type="button"
                                onClick={() => handleOpenCreateAssistant(linkedMami.username)}
                                className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-50 hover:bg-violet-600 text-violet-700 hover:text-white border border-violet-200 text-[10px] font-bold transition"
                              >
                                + إضافة مساعد
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                    </td>

                    <td className="py-3.5 px-4 text-left">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(inst)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-slate-900 border border-indigo-500/30 text-[11px] font-bold transition flex items-center gap-1"
                          title="تمديد أو تعديل الصلاحية"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>تجديد/تعديل</span>
                        </button>

                        <button
                          onClick={() => handleToggleStatus(inst)}
                          className={`p-1.5 rounded-lg border text-[11px] transition ${
                            isSuspended
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/30'
                              : 'bg-amber-500/20 text-amber-300 border-amber-500/30 hover:bg-amber-500/30'
                          }`}
                          title={isSuspended ? 'إعادة التفعيل' : 'إيقاف مؤقت'}
                        >
                          {isSuspended ? <UserCheck className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                        </button>

                        <button
                          onClick={() => handleImpersonate(inst)}
                          className="px-2.5 py-1 rounded-lg bg-gray-800 hover:bg-cyan-600 text-slate-700 hover:text-slate-900 text-[11px] font-bold transition"
                          title="تسجيل الدخول كمعلم"
                        >
                          <span>دخول كمعلم</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* حسابات السيستم المنفصلة والمساعدين */}
      {(() => {
        const linkedMamiSet = new Set(
          instructors.map(i => i.mimiUsername).filter(Boolean) as string[]
        );
        const standaloneTeachers = mamiUsers.filter(m => !linkedMamiSet.has(m.username));
        const allSystemDisplay = [
          ...standaloneTeachers.map(t => ({ ...t, _displayType: 'teacher' as const })),
          ...mamiAssistants.map(a => ({ ...a, _displayType: 'assistant' as const }))
        ];
        if (allSystemDisplay.length === 0) return null;
        return (
          <div className="rounded-3xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2 bg-slate-50/60">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                  حسابات السيستم (المدرسون المنفصلون والمساعدون)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  متابعة المدرسين المضافين في السيستم وحسابات المساعدين المرتبطين بهم والأيام المتبقية على الاشتراك.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenCreateAssistant(mamiUsers[0]?.username || '')}
                  className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold transition shadow-sm"
                >
                  + إضافة حساب مساعد للسيستم
                </button>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  {allSystemDisplay.length} حساب
                </span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-white/80 text-slate-500 text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">الاسم والدور</th>
                    <th className="py-3 px-4">اسم المستخدم (Username)</th>
                    <th className="py-3 px-4">المدرس المرتبط / السنتر</th>
                    <th className="py-3 px-4">الاشتراك والمتبقي</th>
                    <th className="py-3 px-4 text-left">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {allSystemDisplay.map(m => (
                    <tr key={m.username} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{m.name}</div>
                        <span className={`inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded ${
                          m.role === 'assistant'
                            ? 'bg-violet-50 text-violet-700 border border-violet-200'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}>
                          {m.role === 'assistant' ? 'مساعد مدرس / سنتر' : 'مدرس'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">{m.username}</td>
                      <td className="py-3 px-4 text-slate-500">
                        {m.role === 'assistant' ? (
                          <span className="font-mono text-violet-700 font-semibold">
                            تابع للمدرس: {m.teacherUsername || 'غير محدد'}
                          </span>
                        ) : (
                          m.linkedCenter || '—'
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {m.status === 'SUSPENDED' ? (
                          <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                            موقوف مؤقتاً
                          </span>
                        ) : m.validityType === 'TIME_LIMITED' ? (
                          m.isExpired ? (
                            <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                              منتهي الصلاحية {m.validityExpiresAt ? `(${new Date(m.validityExpiresAt).toLocaleDateString('ar-EG')})` : ''}
                            </span>
                          ) : (
                            <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 font-mono">
                              متبقي: {m.remainingDays ?? 0} يوم {m.validityExpiresAt ? `• حتى ${new Date(m.validityExpiresAt).toLocaleDateString('ar-EG')}` : ''}
                            </span>
                          )
                        ) : (
                          <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {m.role === 'assistant' ? 'تابع لاشتراك المدرس' : 'مدى الحياة'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-left">
                        <div className="flex items-center justify-end gap-1.5">
                          {m.role === 'admin' && (
                            <button
                              onClick={() => handleOpenCreateAssistant(m.username)}
                              className="px-2.5 py-1 rounded-lg bg-violet-50 hover:bg-violet-600 text-violet-700 hover:text-white border border-violet-200 text-[11px] font-bold transition"
                            >
                              + مساعد
                            </button>
                          )}
                          <button
                            onClick={() => handleOpenMamiEdit(m)}
                            className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white border border-indigo-200 text-[11px] font-bold transition"
                          >
                            تجديد/تعديل
                          </button>
                          <button
                            onClick={() => handleToggleMamiOnlyStatus(m)}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition ${
                              m.status === 'SUSPENDED'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                            }`}
                          >
                            {m.status === 'SUSPENDED' ? 'تفعيل' : 'إيقاف'}
                          </button>
                          <button
                            onClick={() => handleDeleteMamiUser(m)}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 text-[11px] font-bold transition"
                          >
                            حذف
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* نافذة إنشاء معلم جديد (Admin Only) */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-xl rounded-3xl bg-white border border-slate-200 shadow-sm border border-cyan-500/40 p-6 sm:p-7 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setCreateModalOpen(false)}
              className="absolute top-4 left-4 p-2 rounded-xl bg-gray-800 text-slate-500 hover:text-slate-900"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-5 pl-8">
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 text-blue-600 flex items-center justify-center shrink-0">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">إضافة معلم جديد وتحديد مدة الاشتراك</h2>
                <p className="text-xs text-slate-500">التسجيل محصور بالإدارة؛ لن يتمكن المعلم من الدخول إلا بالبيانات التي تنشئها هنا.</p>
              </div>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
              {/* اختيار النظام المستهدف */}
              <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3">
                <label className="text-slate-900 font-bold block">
                  إضافة المدرس إلى أي نظام؟
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'BOTH', title: 'الاثنين معاً', desc: 'YA7EDU + السيستم' },
                    { id: 'YA7EDU_ONLY', title: 'YA7EDU فقط', desc: 'منصة الدروس فقط' },
                    { id: 'MAMI_ONLY', title: 'السيستم فقط', desc: 'نظام الحضور والسناتر' }
                  ].map(opt => (
                    <button
                      type="button"
                      key={opt.id}
                      onClick={() => setTargetMode(opt.id as any)}
                      className={`p-2.5 rounded-xl border text-right transition cursor-pointer ${
                        targetMode === opt.id
                          ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300'
                      }`}
                    >
                      <div className="font-bold text-xs">{opt.title}</div>
                      <div className={`text-[10px] mt-0.5 ${targetMode === opt.id ? 'text-blue-100' : 'text-slate-500'}`}>
                        {opt.desc}
                      </div>
                    </button>
                  ))}
                </div>
                {targetMode === 'MAMI_ONLY' && (
                  <div className="pt-2 border-t border-indigo-200 space-y-2">
                    <label className="text-slate-900 font-bold block text-[11px]">
                      نوع الحساب في السيستم:
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setMimiAccountRole('admin')}
                        className={`p-2 rounded-xl border text-xs font-bold transition ${
                          mimiAccountRole === 'admin'
                            ? 'bg-indigo-600 border-indigo-600 text-white'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        🏫 مدرس (مدير حساب)
                      </button>
                      <button
                        type="button"
                        onClick={() => setMimiAccountRole('assistant')}
                        className={`p-2 rounded-xl border text-xs font-bold transition ${
                          mimiAccountRole === 'assistant'
                            ? 'bg-violet-600 border-violet-600 text-white'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        👤 مساعد للمدرس / السنتر
                      </button>
                    </div>
                    {mimiAccountRole === 'assistant' && (
                      <div>
                        <label className="text-[11px] font-bold text-slate-800 block mb-1">
                          اختر المدرس التابع له هذا المساعد *
                        </label>
                        <select
                          value={mimiTeacherUsername}
                          onChange={e => setMimiTeacherUsername(e.target.value)}
                          required
                          className="w-full bg-white border border-violet-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-violet-600"
                        >
                          <option value="">-- اختر المدرس في السيستم --</option>
                          {mamiUsers.map(t => (
                            <option key={t.username} value={t.username}>
                              {t.name} ({t.username})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* رفع صورة المدرس الشخصية (مطلوب لـ YA7EDU واختياري للسيستم فقط) */}
              {targetMode !== 'MAMI_ONLY' && (
              <div
                className={`p-4 rounded-2xl border transition ${
                  newAvatarError
                    ? 'bg-rose-50/70 border-rose-300'
                    : newAvatar
                    ? 'bg-emerald-50/60 border-emerald-200'
                    : 'bg-blue-50/60 border-blue-200 border-dashed'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    {newAvatar ? (
                      <img
                        src={newAvatar}
                        alt="معاينة صورة المدرس"
                        className="w-16 h-16 rounded-2xl object-cover ring-2 ring-blue-500 shadow-sm shrink-0 bg-white"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-2xl bg-white border border-blue-200 text-blue-600 flex items-center justify-center shrink-0">
                        {isUploadingNewAvatar ? (
                          <Loader2 className="w-6 h-6 animate-spin" />
                        ) : (
                          <Camera className="w-6 h-6" />
                        )}
                      </div>
                    )}

                    <div className="space-y-1">
                      <label className="text-slate-900 font-bold block text-xs">
                        صورة المدرس الشخصية *
                      </label>
                      <p className="text-[11px] text-slate-600">
                        {newAvatar
                          ? 'تم رفع الصورة بنجاح وستظهر للطلاب في صفحة المدرس والمقررات.'
                          : 'مطلوب رفع صورة واضحة للمدرس (JPG, PNG, WebP) قبل إنشاء الحساب.'}
                      </p>
                      {newAvatarError && (
                        <p className="text-[11px] font-bold text-rose-600">
                          {newAvatarError}
                        </p>
                      )}
                    </div>
                  </div>

                  <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition cursor-pointer shrink-0">
                    {isUploadingNewAvatar ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>جاري الرفع...</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-4 h-4" />
                        <span>{newAvatar ? 'تغيير الصورة' : 'رفع صورة المدرس'}</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isUploadingNewAvatar}
                      className="hidden"
                      onChange={e => {
                        const f = e.target.files?.[0];
                        if (f) {
                          compressAndUploadTeacherPhoto(
                            f,
                            setIsUploadingNewAvatar,
                            url => {
                              setNewAvatar(url);
                              setNewAvatarError(null);
                            },
                            msg => setNewAvatarError(msg || null)
                          );
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-slate-700 font-semibold block mb-1">اسم المعلم بالكامل *</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={e => setNewName(e.target.value)}
                    placeholder="مثال: الأستاذ طارق علام"
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                </div>

                {targetMode !== 'MAMI_ONLY' && (
                <div>
                  <label className="text-slate-700 font-semibold block mb-1">البريد الإلكتروني المهني (YA7EDU) *</label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={e => setNewEmail(e.target.value)}
                    placeholder="tarek.allam@ya7edu.com"
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-slate-900 font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>
                )}
              </div>

              {targetMode !== 'MAMI_ONLY' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-slate-700 font-semibold block mb-1">رقم الهاتف / الواتساب</label>
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={e => setNewPhone(e.target.value)}
                    placeholder="010xxxxxxxx"
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-slate-900 font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="text-slate-700 font-semibold block mb-1">كلمة المرور الابتدائية (YA7EDU) *</label>
                  <input
                    type="text"
                    required
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-slate-900 font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
              )}

              {/* بيانات حساب السيستم */}
              {(targetMode === 'BOTH' || targetMode === 'MAMI_ONLY') && (
                <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-slate-900 font-bold block">
                      {targetMode === 'MAMI_ONLY' && mimiAccountRole === 'assistant'
                        ? 'بيانات دخول المساعد في السيستم (الحضور والسناتر):'
                        : 'بيانات دخول المدرس في السيستم (الحضور والسناتر):'}
                    </label>
                    {targetMode === 'BOTH' && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setMimiSameCredentials(true)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                            mimiSameCredentials
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white border border-slate-200 text-slate-600'
                          }`}
                        >
                          نفس البيانات
                        </button>
                        <button
                          type="button"
                          onClick={() => setMimiSameCredentials(false)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                            !mimiSameCredentials
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white border border-slate-200 text-slate-600'
                          }`}
                        >
                          بيانات منفصلة
                        </button>
                      </div>
                    )}
                  </div>

                  {targetMode === 'BOTH' && mimiSameCredentials ? (
                    <div className="p-3 rounded-xl bg-white border border-emerald-200 text-[11px] text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span>
                        سيتم استخدام نفس اسم المستخدم (<strong className="font-mono text-emerald-700">{newEmail.trim().toLowerCase() || '—'}</strong>) ونفس كلمة المرور في النظامين.
                      </span>
                      {newEmail.trim().length > 50 && (
                        <span className="text-rose-600 font-bold">تنبيه: تجاوز 50 حرفاً، استخدم بيانات منفصلة</span>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-semibold text-slate-700 block mb-1">اسم المستخدم في السيستم *</label>
                        <input
                          type="text"
                          required
                          maxLength={50}
                          dir="ltr"
                          value={mimiUsername}
                          onChange={e => setMimiUsername(e.target.value)}
                          placeholder="teacher_username"
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-mono focus:outline-none focus:border-emerald-500 text-left"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-slate-700 block mb-1">كلمة المرور في السيستم *</label>
                        <input
                          type="text"
                          required
                          dir="ltr"
                          value={mimiPassword}
                          onChange={e => setMimiPassword(e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-mono focus:outline-none focus:border-emerald-500 text-left"
                        />
                      </div>
                    </div>
                  )}

                  {targetMode === 'BOTH' && (
                    <div className="pt-2 border-t border-emerald-200/80 space-y-2">
                      <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={mimiSeparateValidity}
                          onChange={e => setMimiSeparateValidity(e.target.checked)}
                          className="rounded border-slate-300"
                        />
                        <span>تحديد مدة اشتراك مختلفة للسيستم (الافتراضي نفس مدة YA7EDU)</span>
                      </label>
                      {mimiSeparateValidity && (
                        <div className="p-3 rounded-xl bg-white border border-emerald-200 space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setMimiValidityType('LIFETIME')}
                              className={`p-2 rounded-lg border text-[11px] font-bold ${
                                mimiValidityType === 'LIFETIME'
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-slate-50 text-slate-600 border-slate-200'
                              }`}
                            >
                              السيستم: مدى الحياة
                            </button>
                            <button
                              type="button"
                              onClick={() => setMimiValidityType('TIME_LIMITED')}
                              className={`p-2 rounded-lg border text-[11px] font-bold ${
                                mimiValidityType === 'TIME_LIMITED'
                                  ? 'bg-blue-600 text-white border-blue-600'
                                  : 'bg-slate-50 text-slate-600 border-slate-200'
                              }`}
                            >
                              السيستم: محدد المدة
                            </button>
                          </div>
                          {mimiValidityType === 'TIME_LIMITED' && (
                            <div className="grid grid-cols-4 gap-1.5">
                              {[
                                { id: '1_MONTH', label: 'شهر' },
                                { id: 'FULL_TERM', label: 'ترم' },
                                { id: 'FULL_YEAR', label: 'سنة' },
                                { id: 'CUSTOM', label: 'تاريخ' }
                              ].map(p => (
                                <button
                                  type="button"
                                  key={p.id}
                                  onClick={() => setMimiDurationPreset(p.id as any)}
                                  className={`py-1 rounded-lg text-[11px] font-bold ${
                                    mimiDurationPreset === p.id
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  {p.label}
                                </button>
                              ))}
                            </div>
                          )}
                          {mimiValidityType === 'TIME_LIMITED' && mimiDurationPreset === 'CUSTOM' && (
                            <input
                              type="date"
                              value={mimiCustomDate}
                              onChange={e => setMimiCustomDate(e.target.value)}
                              className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* الصفوف الدراسية والمواد وأسعار الطلاب (لـ YA7EDU فقط) */}
              {targetMode !== 'MAMI_ONLY' && (
              <>
              {/* الصفوف الدراسية المسندة */}
              <div>
                <label className="text-slate-700 font-semibold block mb-1.5">
                  الصفوف الدراسية المصرح للمعلم بالتدريس لها:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(academicGrades || mockAcademicGrades).map(g => {
                    const isChecked = selectedGrades.includes(g.id as AcademicGradeId);
                    return (
                      <button
                        type="button"
                        key={g.id}
                        onClick={() => {
                          if (isChecked) {
                            if (selectedGrades.length > 1) {
                              setSelectedGrades(selectedGrades.filter(x => x !== g.id));
                            }
                          } else {
                            setSelectedGrades([...selectedGrades, g.id as AcademicGradeId]);
                          }
                        }}
                        className={`p-2 rounded-xl border text-center transition font-bold ${
                          isChecked
                            ? 'bg-cyan-500/20 border-cyan-400 text-slate-900'
                            : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        {g.nameAr}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* المواد المسندة */}
              <div>
                <label className="text-slate-700 font-semibold block mb-1.5">المواد التخصصية المسندة للمعلم:</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(allSubjects || mockSubjects).map(sub => {
                    const isChecked = selectedSubjects.includes(sub.id);
                    return (
                      <button
                        type="button"
                        key={sub.id}
                        onClick={() => {
                          if (isChecked) {
                            if (selectedSubjects.length > 1) {
                              setSelectedSubjects(selectedSubjects.filter(s => s !== sub.id));
                            }
                          } else {
                            setSelectedSubjects([...selectedSubjects, sub.id]);
                          }
                        }}
                        className={`p-2 rounded-xl border text-center transition font-semibold ${
                          isChecked
                            ? 'bg-indigo-600/30 border-indigo-400 text-slate-900'
                            : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        {sub.nameAr}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* تحديد أسعار باقات الاشتراك للطالب مع المعلم */}
              <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-3">
                <label className="text-slate-900 font-bold block">
                  قيمة وأسعار اشتراك الطلاب مع هذا المعلم (بالجنيه المصري):
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-700 block mb-1">الاشتراك الشهري (ج.م) *</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={newPriceMonthly}
                      onChange={e => setNewPriceMonthly(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono font-bold focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-700 block mb-1">اشتراك الترم (ج.م) *</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={newPriceTerm}
                      onChange={e => setNewPriceTerm(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono font-bold focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-700 block mb-1">اشتراك العام كاملاً (ج.م) *</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={newPriceYear}
                      onChange={e => setNewPriceYear(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono font-bold focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>
              </>
              )}

              {/* نوع وصلاحية اشتراك المعلم في المنصة */}
              <div className="p-4 rounded-2xl bg-white/80 border border-slate-200 space-y-3">
                <label className="text-slate-900 font-bold block">
                  صلاحية حساب المعلم على منصة YA7EDU:
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setNewValidityType('LIFETIME')}
                    className={`p-3 rounded-xl border text-right transition ${
                      newValidityType === 'LIFETIME'
                        ? 'bg-emerald-500/20 border-emerald-400 text-slate-900 font-bold'
                        : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <div className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>مفتوح مدى الحياة</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1">صلاحية غير مقيدة بتاريخ انتهاء</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNewValidityType('TIME_LIMITED')}
                    className={`p-3 rounded-xl border text-right transition ${
                      newValidityType === 'TIME_LIMITED'
                        ? 'bg-cyan-500/20 border-cyan-400 text-slate-900 font-bold'
                        : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <div className="text-xs font-bold text-blue-600 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>محدد المدة (اشتراك ساري)</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1">شهر / ترم / سنة دراسية</div>
                  </button>
                </div>

                {newValidityType === 'TIME_LIMITED' && (
                  <div className="pt-2 border-t border-slate-200/80 space-y-2">
                    <label className="text-slate-700 font-semibold block text-[11px]">مدة الصلاحية الابتدائية:</label>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { id: '1_MONTH', label: 'شهر' },
                        { id: 'FULL_TERM', label: 'ترم كامل' },
                        { id: 'FULL_YEAR', label: 'سنة دراسية' },
                        { id: 'CUSTOM', label: 'تاريخ مخصص' }
                      ].map(item => (
                        <button
                          type="button"
                          key={item.id}
                          onClick={() => setNewDurationPreset(item.id as any)}
                          className={`py-1.5 px-2 rounded-lg text-center font-bold text-[11px] transition ${
                            newDurationPreset === item.id
                              ? 'bg-blue-600 text-slate-900 shadow-md'
                              : 'bg-gray-800 text-slate-700 hover:bg-gray-700'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>

                    {newDurationPreset === 'CUSTOM' && (
                      <div className="pt-2">
                        <label className="text-slate-500 text-[10px] block mb-1">حدد تاريخ انتهاء الصلاحية:</label>
                        <input
                          type="date"
                          value={newCustomDate}
                          onChange={e => setNewCustomDate(e.target.value)}
                          className="w-full bg-white border border-gray-700 rounded-xl px-3 py-1.5 text-slate-900 font-mono text-xs focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold hover:bg-slate-200 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold shadow-lg shadow-blue-600/30 cursor-pointer"
                >
                  إنشاء حساب المعلم واعتماده
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* نافذة تعديل وتمديد الصلاحية للمعلم (Edit / Renew) */}
      {editModalOpen && selectedInstructorForEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 shadow-sm border border-indigo-500/40 p-6 sm:p-7 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setEditModalOpen(false)}
              className="absolute top-4 left-4 p-2 rounded-xl bg-gray-800 text-slate-500 hover:text-slate-900"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center justify-between gap-3 mb-5 pl-8">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={editAvatar || selectedInstructorForEdit.avatar}
                  alt={selectedInstructorForEdit.name}
                  className="w-14 h-14 rounded-2xl object-cover ring-2 ring-indigo-500/40 shrink-0 bg-slate-100"
                />
                <div className="min-w-0">
                  <h2 className="text-base font-extrabold text-slate-900 truncate">
                    تجديد صلاحية وتعديل اشتراك: {selectedInstructorForEdit.name}
                  </h2>
                  <p className="text-xs text-slate-500 font-mono truncate">{selectedInstructorForEdit.email}</p>
                </div>
              </div>

              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 font-bold text-[11px] cursor-pointer shrink-0 transition">
                {isUploadingEditAvatar ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
                <span>{isUploadingEditAvatar ? 'جاري الرفع...' : 'تغيير الصورة'}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={isUploadingEditAvatar}
                  className="hidden"
                  onChange={e => {
                    const f = e.target.files?.[0];
                    if (f) {
                      compressAndUploadTeacherPhoto(
                        f,
                        setIsUploadingEditAvatar,
                        url => setEditAvatar(url),
                        msg => {
                          if (msg) alert(msg);
                        }
                      );
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 text-xs">
              <div className="p-4 rounded-2xl bg-white/80 border border-slate-200 space-y-3">
                <label className="text-slate-900 font-bold block">اختر نوع الصلاحية المحدثة:</label>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setEditValidityType('LIFETIME')}
                    className={`p-3 rounded-xl border text-right transition ${
                      editValidityType === 'LIFETIME'
                        ? 'bg-emerald-500/20 border-emerald-400 text-slate-900 font-bold'
                        : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <div className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>ترقية لمدى الحياة</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1">بدون تاريخ انتهاء</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditValidityType('TIME_LIMITED')}
                    className={`p-3 rounded-xl border text-right transition ${
                      editValidityType === 'TIME_LIMITED'
                        ? 'bg-cyan-500/20 border-cyan-400 text-slate-900 font-bold'
                        : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <div className="text-xs font-bold text-blue-600 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>تمديد محدد المدة</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1">إضافة شهر / ترم / سنة</div>
                  </button>
                </div>

                {editValidityType === 'TIME_LIMITED' && (
                  <div className="pt-2 border-t border-slate-200/80 space-y-2">
                    <label className="text-slate-700 font-semibold block text-[11px]">فترة التمديد:</label>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { id: '1_MONTH', label: '+ شهر' },
                        { id: 'FULL_TERM', label: '+ ترم' },
                        { id: 'FULL_YEAR', label: '+ سنة' },
                        { id: 'CUSTOM', label: 'تاريخ مخصص' }
                      ].map(item => (
                        <button
                          type="button"
                          key={item.id}
                          onClick={() => setEditDurationPreset(item.id as any)}
                          className={`py-1.5 px-2 rounded-lg text-center font-bold text-[11px] transition ${
                            editDurationPreset === item.id
                              ? 'bg-blue-600 text-slate-900 shadow-md'
                              : 'bg-gray-800 text-slate-700 hover:bg-gray-700'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>

                    {editDurationPreset === 'CUSTOM' && (
                      <div className="pt-2">
                        <label className="text-slate-500 text-[10px] block mb-1">حدد تاريخ الانتهاء الجديد:</label>
                        <input
                          type="date"
                          value={editCustomDate}
                          onChange={e => setEditCustomDate(e.target.value)}
                          className="w-full bg-white border border-gray-700 rounded-xl px-3 py-1.5 text-slate-900 font-mono text-xs focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* تعديل أسعار اشتراك الطلاب مع المعلم */}
              <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-3">
                <label className="text-slate-900 font-bold block">
                  تعديل قيمة وأسعار اشتراك الطلاب مع المعلم (ج.م):
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-700 block mb-1">شهري (ج.م)</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={editPriceMonthly}
                      onChange={e => setEditPriceMonthly(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono font-bold focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-700 block mb-1">ترم (ج.م)</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={editPriceTerm}
                      onChange={e => setEditPriceTerm(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono font-bold focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-700 block mb-1">سنة كاملة (ج.م)</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={editPriceYear}
                      onChange={e => setEditPriceYear(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono font-bold focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* تعديل الصفوف */}
              <div>
                <label className="text-slate-700 font-semibold block mb-1.5">الصفوف الدراسية المصرحة:</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(academicGrades || mockAcademicGrades).map(g => {
                    const isChecked = editGrades.includes(g.id as AcademicGradeId);
                    return (
                      <button
                        type="button"
                        key={g.id}
                        onClick={() => {
                          if (isChecked) {
                            if (editGrades.length > 1) {
                              setEditGrades(editGrades.filter(x => x !== g.id));
                            }
                          } else {
                            setEditGrades([...editGrades, g.id as AcademicGradeId]);
                          }
                        }}
                        className={`p-2 rounded-xl border text-center transition font-bold ${
                          isChecked
                            ? 'bg-cyan-500/20 border-cyan-400 text-slate-900'
                            : 'bg-white border-slate-200 text-slate-500'
                        }`}
                      >
                        {g.nameAr}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ربط أو مزامنة مع السيستم */}
              <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2.5">
                {selectedInstructorForEdit.mimiUsername ? (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">
                        مربوط في السيستم بـ: <span className="font-mono text-emerald-700">{selectedInstructorForEdit.mimiUsername}</span>
                      </span>
                    </div>
                    <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editSyncToMami}
                        onChange={e => setEditSyncToMami(e.target.checked)}
                      />
                      <span>تطبيق نفس التمديد وحالة الاشتراك على السيستم أيضاً</span>
                    </label>
                    {editSyncToMami && (
                      <div>
                        <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                          تغيير كلمة مرور السيستم (اختياري):
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={editMimiPassword}
                          onChange={e => setEditMimiPassword(e.target.value)}
                          placeholder="اتركه فارغاً للإبقاء على الحالية"
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-mono text-left"
                        />
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editAddToMami}
                        onChange={e => setEditAddToMami(e.target.checked)}
                      />
                      <span>إضافة وربط هذا المدرس بالسيستم الآن</span>
                    </label>
                    {editAddToMami && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        <input
                          type="text"
                          maxLength={50}
                          dir="ltr"
                          value={editMimiUsername}
                          onChange={e => setEditMimiUsername(e.target.value)}
                          placeholder="اسم المستخدم في السيستم"
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-mono text-left"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={editMimiPassword}
                          onChange={e => setEditMimiPassword(e.target.value)}
                          placeholder="كلمة المرور في السيستم"
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-mono text-left"
                        />
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* رقم الواتساب المعتمد لتجديد الاشتراكات */}
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-300">
                  <MessageCircle className="w-4 h-4 text-emerald-400" />
                  <span>خط واتساب التجديد المعتمد للمنصة:</span>
                  <strong className="font-mono text-slate-900 text-xs">01090138676</strong>
                </div>
                <a
                  href={`https://wa.me/201090138676?text=${encodeURIComponent(`تجديد اشتراك المعلم: ${selectedInstructorForEdit.name} (${selectedInstructorForEdit.email})`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-900 font-bold text-[11px] flex items-center gap-1 transition"
                >
                  <MessageCircle className="w-3 h-3" />
                  <span>فتح محادثة واتساب</span>
                </a>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold hover:bg-slate-200 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-lg shadow-blue-600/30 cursor-pointer"
                >
                  حفظ وتطبيق التمديد
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* نافذة تعديل اشتراك حساب السيستم منفصل */}
      {mamiEditUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 p-6 shadow-2xl relative">
            <button
              onClick={() => setMamiEditUser(null)}
              className="absolute top-4 left-4 p-2 rounded-xl bg-slate-100 text-slate-500 hover:text-slate-900"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-base font-extrabold text-slate-900 mb-1">
              تجديد وتعديل اشتراك السيستم
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              {mamiEditUser.name} — <span className="font-mono">{mamiEditUser.username}</span>
            </p>
            <form onSubmit={handleMamiEditSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMamiEditStatus('ACTIVE')}
                  className={`p-2.5 rounded-xl border font-bold ${
                    mamiEditStatus === 'ACTIVE'
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  حساب نشط
                </button>
                <button
                  type="button"
                  onClick={() => setMamiEditStatus('SUSPENDED')}
                  className={`p-2.5 rounded-xl border font-bold ${
                    mamiEditStatus === 'SUSPENDED'
                      ? 'bg-rose-50 border-rose-400 text-rose-700'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  موقوف مؤقتاً
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMamiEditValidityType('LIFETIME')}
                  className={`p-2.5 rounded-xl border font-bold ${
                    mamiEditValidityType === 'LIFETIME'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  مدى الحياة
                </button>
                <button
                  type="button"
                  onClick={() => setMamiEditValidityType('TIME_LIMITED')}
                  className={`p-2.5 rounded-xl border font-bold ${
                    mamiEditValidityType === 'TIME_LIMITED'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  محدد المدة
                </button>
              </div>
              {mamiEditValidityType === 'TIME_LIMITED' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { id: '1_MONTH', label: '+ شهر' },
                      { id: 'FULL_TERM', label: '+ ترم' },
                      { id: 'FULL_YEAR', label: '+ سنة' },
                      { id: 'CUSTOM', label: 'تاريخ' }
                    ].map(p => (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() => setMamiEditPreset(p.id as any)}
                        className={`py-1.5 rounded-lg font-bold ${
                          mamiEditPreset === p.id
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  {mamiEditPreset === 'CUSTOM' && (
                    <input
                      type="date"
                      value={mamiEditCustomDate}
                      onChange={e => setMamiEditCustomDate(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-1.5 font-mono"
                    />
                  )}
                </div>
              )}
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMamiEditUser(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={mamiEditSaving}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
                >
                  {mamiEditSaving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
