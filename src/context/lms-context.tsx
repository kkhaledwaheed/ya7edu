'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  User,
  UserRole,
  UserStatus,
  PlatformValidityType,
  AcademicGradeId,
  AcademicGrade,
  Subject,
  VoucherCode,
  VoucherDuration,
  TeacherSubscription,
  InstructorContent,
  Chapter,
  LessonVideo,
  BookletItem,
  Course,
  CourseStatus,
  Enrollment,
  PayoutRequest,
  PlatformTransaction,
  AuditLogItem,
  PlatformConfig,
  InstructorExam,
  StudentExamAttempt,
  InstructorExamQuestion,
  LiveSession
} from '@/lib/types';
import {
  mockUsers,
  mockCourses,
  mockEnrollments,
  mockPayoutRequests,
  mockTransactions,
  mockAuditLogs,
  initialPlatformConfig,
  mockAcademicGrades,
  mockSubjects,
  mockVouchers,
  mockInstructorContents,
  mockSubscriptions,
  mockInstructorExams,
  mockStudentExamAttempts
} from '@/lib/mock-data';
import { getExamEndDeadlineMs, isExamResultEmbargoed } from '@/lib/exam-utils';


interface LMSContextType {
  currentUser: User;
  impersonatedByAdmin: boolean;
  switchRole: (role: UserRole) => void;
  impersonateUser: (userId: string) => void;
  stopImpersonating: () => void;
  loginUser: (user: User) => void;
  logout: () => void;
  isLoadingLiveDb: boolean;
  isLiveDbReady: boolean;
  dbError: string | null;
  refreshLMSData: () => Promise<void>;
  isHydrated: boolean;
  
  // Grade-Locked Student Architecture & Admin Grade Management
  studentGradeId: AcademicGradeId;
  setStudentGradeId: (gradeId: AcademicGradeId) => void;
  activeGradeDetails: AcademicGrade;
  gradeSubjects: Subject[];
  academicGrades: AcademicGrade[];
  allSubjects: Subject[];
  addGrade: (grade: { nameAr: string; nameEn?: string; stage?: string; description?: string }) => Promise<AcademicGrade | null>;
  updateGrade: (id: string, updates: Partial<AcademicGrade>) => Promise<boolean>;
  deleteGrade: (id: string) => Promise<boolean>;
  addSubject: (subject: { nameAr: string; nameEn?: string; gradeId: string; icon?: string; color?: string; description?: string }) => Promise<Subject | null>;
  updateSubject: (id: string, updates: Partial<Subject>) => Promise<boolean>;
  deleteSubject: (id: string) => Promise<boolean>;

  // Subscriptions & Voucher Engine
  subscriptions: TeacherSubscription[];
  vouchers: VoucherCode[];
  liveSessions: LiveSession[];
  addLiveSession: (payload: {
    subjectId?: string;
    gradeId?: string;
    title: string;
    description?: string;
    meetUrl: string;
    scheduledAt: string;
    durationMinutes?: number;
  }) => Promise<{ success: boolean; liveSession?: LiveSession; error?: string }>;
  deleteLiveSession: (id: string) => Promise<boolean>;
  isSubscribedToInstructor: (instructorId: string, subjectId: string) => boolean;
  getSubscription: (instructorId: string, subjectId: string) => TeacherSubscription | undefined;
  subscribeWithPayment: (
    instructorId: string,
    subjectId: string,
    duration: VoucherDuration,
    method: 'CREDIT_CARD' | 'DIGITAL_WALLET'
  ) => TeacherSubscription;
  redeemVoucher: (code: string) => { success: boolean; message: string; subscription?: TeacherSubscription };
  adminActivateSubscription: (data: {
    studentId: string;
    instructorId: string;
    subjectId: string;
    duration: VoucherDuration;
    notes?: string;
  }) => Promise<{ success: boolean; message: string; subscription?: TeacherSubscription }>;
  generateVouchers: (
    instructorId: string,
    subjectId: string,
    gradeId: AcademicGradeId,
    duration: VoucherDuration,
    count: number,
    priceLabel?: string
  ) => Promise<VoucherCode[]>;

  // Admin Instructor Management
  createInstructor: (data: {
    name: string;
    email: string;
    phone?: string;
    password?: string;
    avatar?: string;
    assignedGradeIds: AcademicGradeId[];
    assignedSubjectIds: string[];
    validityType: PlatformValidityType;
    validityDurationLabel: string;
    validityExpiresAt?: string;
    priceMonthly?: number;
    priceTerm?: number;
    priceYear?: number;
    targetMode?: 'YA7EDU_ONLY' | 'MAMI_ONLY' | 'BOTH';
    mimiSameCredentials?: boolean;
    mimiUsername?: string;
    mimiPassword?: string;
    mimiValidityType?: PlatformValidityType;
    mimiValidityDurationLabel?: string;
    mimiValidityExpiresAt?: string | null;
    mimiAccountRole?: 'admin' | 'assistant';
    mimiTeacherUsername?: string;
  }) => Promise<{ success: boolean; user?: User; mamiUser?: any; error?: string }>;
  updateInstructorSubscription: (
    instructorId: string,
    updates: {
      avatar?: string;
      validityType?: PlatformValidityType;
      validityDurationLabel?: string;
      validityExpiresAt?: string;
      assignedGradeIds?: AcademicGradeId[];
      assignedSubjectIds?: string[];
      status?: UserStatus;
      priceMonthly?: number;
      priceTerm?: number;
      priceYear?: number;
      syncToMami?: boolean;
      addToMami?: boolean;
      mimiUsername?: string;
      mimiPassword?: string;
      mimiStatus?: UserStatus;
      mimiValidityType?: PlatformValidityType;
      mimiValidityDurationLabel?: string;
      mimiValidityExpiresAt?: string | null;
    }
  ) => Promise<{ success: boolean; mamiUser?: any; error?: string }>;

  // 4-Tab Instructor Content & Course Player State
  instructorContents: InstructorContent[];
  getInstructorContent: (instructorId: string, subjectId: string) => InstructorContent | undefined;
  toggleLessonProgress: (contentId: string, lessonId: string) => void;
  addChapter: (contentId: string, titleEn: string, titleAr: string) => void;
  updateChapter: (contentId: string, chapterId: string, titleAr: string, titleEn?: string) => Promise<boolean>;
  deleteChapter: (contentId: string, chapterId: string) => Promise<boolean>;
  addLessonToChapter: (contentId: string, chapterId: string, lesson: Partial<LessonVideo>) => void;
  deleteLessonFromChapter: (contentId: string, chapterId: string, lessonId: string) => void;
  addBookletItem: (contentId: string, item: Partial<BookletItem>) => void;
  deleteBookletItem: (contentId: string, itemId: string) => void;

  // Instructor Exams & Embargoed Submissions
  instructorExams: InstructorExam[];
  studentExamAttempts: StudentExamAttempt[];
  createInstructorExam: (examData: Omit<InstructorExam, 'id' | 'createdAt'>) => InstructorExam;
  updateInstructorExam: (examId: string, updates: Partial<InstructorExam>) => void;
  deleteInstructorExam: (examId: string) => void;
  startExamAttempt: (examId: string) => StudentExamAttempt;
  submitExamAttempt: (attemptId: string, answers: Record<string, number>) => StudentExamAttempt;
  unlockExamAttempt: (attemptId: string) => void;
  getExamAttempt: (examId: string, studentId?: string) => StudentExamAttempt | undefined;
  getExamSubmissions: (examId: string) => StudentExamAttempt[];

  // Global collections
  users: User[];
  courses: Course[];
  enrollments: Enrollment[];
  payoutRequests: PayoutRequest[];
  transactions: PlatformTransaction[];
  auditLogs: AuditLogItem[];
  platformConfig: PlatformConfig;

  // Actions
  toggleLessonComplete: (courseId: string, lessonId: string) => void;
  submitQuiz: (courseId: string, lessonId: string, scorePercent: number) => { passed: boolean; score: number };
  updateCourseStatus: (courseId: string, status: CourseStatus, rejectionReason?: string) => Promise<boolean>;
  saveCourse: (course: Partial<Course> & { id?: string }) => Course;
  toggleUserStatus: (userId: string) => Promise<boolean>;
  approveInstructorOnboarding: (userId: string) => Promise<boolean>;
  changeUserRole: (userId: string, role: UserRole) => Promise<boolean>;
  approvePayout: (payoutId: string) => Promise<boolean>;
  rejectPayout: (payoutId: string) => Promise<boolean>;
  requestInstructorPayout: (amount: number, method: string, account: string) => Promise<boolean>;
  updatePlatformConfig: (config: Partial<PlatformConfig>) => Promise<boolean>;
  replyToReview: (courseId: string, reviewId: string, replyText: string) => void;
}

const LMSContext = createContext<LMSContextType | undefined>(undefined);

const GUEST_USER: User = {
  id: 'guest',
  name: 'زائر',
  email: '',
  role: 'STUDENT',
  status: 'ACTIVE',
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  joinedAt: new Date(0).toISOString()
};

export function LMSProvider({ children }: { children: React.ReactNode }) {
  // Current user state (never default to ADMIN before server-side session verification)
  const [currentUser, setCurrentUser] = useState<User>(GUEST_USER);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [impersonatedByAdmin, setImpersonatedByAdmin] = useState(false);
  const [isLoadingLiveDb, setIsLoadingLiveDb] = useState(true);
  const [isLiveDbReady, setIsLiveDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);

  // Grade-Locked Student Architecture (Grade 3 Secondary Thanawya Amma by default)
  const [studentGradeId, setStudentGradeIdState] = useState<AcademicGradeId>('grade_sec_3');

  // Subscriptions & Vouchers
  const [subscriptions, setSubscriptions] = useState<TeacherSubscription[]>(mockSubscriptions);
  const [vouchers, setVouchers] = useState<VoucherCode[]>(mockVouchers);
  const [instructorContents, setInstructorContents] = useState<InstructorContent[]>(mockInstructorContents);
  const [instructorExams, setInstructorExams] = useState<InstructorExam[]>(mockInstructorExams);
  const [studentExamAttempts, setStudentExamAttempts] = useState<StudentExamAttempt[]>(mockStudentExamAttempts);

  // Standard platform collections
  const [users, setUsers] = useState<User[]>(mockUsers);
  const [courses, setCourses] = useState<Course[]>(mockCourses);
  const [enrollments, setEnrollments] = useState<Enrollment[]>(mockEnrollments);
  const [payoutRequests, setPayoutRequests] = useState<PayoutRequest[]>(mockPayoutRequests);
  const [transactions, setTransactions] = useState<PlatformTransaction[]>(mockTransactions);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(mockAuditLogs);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(initialPlatformConfig);
  const [liveSessions, setLiveSessions] = useState<LiveSession[]>([]);

  // Dynamic Academic Grades & Subjects (Admin controllable)
  const [academicGrades, setAcademicGrades] = useState<AcademicGrade[]>(mockAcademicGrades);
  const [allSubjects, setAllSubjects] = useState<Subject[]>(mockSubjects);

  // Verify real HttpOnly session cookie on mount via /api/auth/me
  useEffect(() => {
    let active = true;
    const hydrateSession = async () => {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        const data = await res.json();
        if (!active) return;
        if (res.ok && data?.authenticated && data?.user?.id) {
          setCurrentUser(data.user);
          setIsAuthenticated(true);
          try {
            localStorage.setItem('ya7edu_session_user', JSON.stringify(data.user));
          } catch {}
          if (data.user.gradeId) {
            setStudentGradeIdState(data.user.gradeId);
          }
        } else {
          setCurrentUser(GUEST_USER);
          setIsAuthenticated(false);
          try {
            localStorage.removeItem('ya7edu_session_user');
          } catch {}
        }
      } catch (e) {
        console.warn('Session verification error:', e);
        if (active) {
          setCurrentUser(GUEST_USER);
          setIsAuthenticated(false);
        }
      } finally {
        if (active) setIsHydrated(true);
      }
    };
    hydrateSession();
    return () => {
      active = false;
    };
  }, []);

  // Fetch live data directly from VPS MySQL via Next.js bootstrap API
  const refreshLMSData = async () => {
    try {
      setIsLoadingLiveDb(true);
      setDbError(null);
      const res = await fetch(`/api/lms/bootstrap?t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      if (data.grades) setAcademicGrades(data.grades);
      if (data.subjects) setAllSubjects(data.subjects);
      if (data.users) {
        setUsers(data.users);
        // Refresh active session profile if user is authenticated
        setCurrentUser(prev => {
          if (prev.id === 'guest') return prev;
          const matched = data.users.find((u: User) => u.id === prev.id);
          if (matched) {
            try {
              localStorage.setItem('ya7edu_session_user', JSON.stringify(matched));
            } catch {}
            return matched;
          }
          return prev;
        });
      }
      if (data.instructorContents) setInstructorContents(data.instructorContents);
      if (data.vouchers) setVouchers(data.vouchers);
      if (data.instructorExams) setInstructorExams(data.instructorExams);
      if (data.subscriptions) setSubscriptions(data.subscriptions);
      if (data.courses) setCourses(data.courses);
      if (data.payoutRequests) setPayoutRequests(data.payoutRequests);
      if (data.platformConfig) setPlatformConfig(data.platformConfig);
      if (data.studentExamAttempts) setStudentExamAttempts(data.studentExamAttempts);
      if (data.auditLogs && data.auditLogs.length > 0) setAuditLogs(data.auditLogs);
      if (Array.isArray(data.liveSessions)) setLiveSessions(data.liveSessions);
    } catch (err: any) {
      console.error('LMS live DB bootstrap error:', err);
      setDbError(err?.message || 'تعذر الاتصال بقاعدة البيانات');
    } finally {
      setIsLoadingLiveDb(false);
      setIsLiveDbReady(true);
    }
  };

  useEffect(() => {
    refreshLMSData();
  }, []);

  // Sync grade with localStorage or profile
  useEffect(() => {
    try {
      const storedGrade = localStorage.getItem('ya7edu_student_grade') as AcademicGradeId;
      if (storedGrade) {
        setStudentGradeIdState(storedGrade);
      }
    } catch {}
  }, []);

  const loginUser = (user: User) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
    setUsers(prev => {
      const exists = prev.some(u => u.id === user.id || u.email === user.email);
      if (!exists) return [user, ...prev];
      return prev.map(u => (u.id === user.id ? user : u));
    });
    try {
      localStorage.setItem('ya7edu_session_user', JSON.stringify(user));
      if (user.gradeId) {
        setStudentGradeIdState(user.gradeId as AcademicGradeId);
        localStorage.setItem('ya7edu_student_grade', user.gradeId);
      }
    } catch {}
    refreshLMSData();
  };

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      localStorage.removeItem('ya7edu_session_user');
    } catch {}
    setIsAuthenticated(false);
    setCurrentUser(GUEST_USER);
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  };

  const setStudentGradeId = (gradeId: AcademicGradeId) => {
    setStudentGradeIdState(gradeId);
    try {
      localStorage.setItem('ya7edu_student_grade', gradeId);
    } catch {}
    // Update current user profile if student
    if (currentUser.role === 'STUDENT') {
      setCurrentUser(prev => ({ ...prev, gradeId }));
      setUsers(prev => prev.map(u => (u.id === currentUser.id ? { ...u, gradeId } : u)));
    }
  };

  const activeGradeDetails =
    academicGrades.find(g => g.id === studentGradeId) || academicGrades[0] || mockAcademicGrades[0];
  const gradeSubjects = allSubjects.filter(s => s.gradeId === studentGradeId);

  const addGrade = async (newGrade: { nameAr: string; nameEn?: string; stage?: string; description?: string }): Promise<AcademicGrade | null> => {
    const id = `grade_sec_${Date.now()}`;
    const grade: AcademicGrade = {
      id,
      nameAr: newGrade.nameAr,
      nameEn: newGrade.nameEn || newGrade.nameAr,
      stage: newGrade.stage || 'المرحلة الدراسية',
      description: newGrade.description || 'مقررات ومناهج تعليمية معتمدة'
    };

    try {
      const res = await fetch('/api/grades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...newGrade })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.grade) {
        alert(data?.error || 'فشل حفظ الصف الدراسي في قاعدة البيانات');
        return null;
      }
      setAcademicGrades(prev => [...prev, data.grade]);
      logAudit('CREATE_GRADE', `إضافة صف دراسي جديد: ${grade.nameAr}`);
      return data.grade;
    } catch (err: any) {
      console.error('Failed to persist grade to VPS:', err);
      alert('تعذر الاتصال بقاعدة البيانات لحفظ الصف الدراسي');
      return null;
    }
  };

  const updateGrade = async (id: string, updates: Partial<AcademicGrade>): Promise<boolean> => {
    const prevGrades = academicGrades;
    setAcademicGrades(prev => prev.map(g => (g.id === id ? { ...g, ...updates } : g)));

    try {
      const res = await fetch('/api/grades', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...updates })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAcademicGrades(prevGrades);
        alert(data?.error || 'فشل تحديث الصف الدراسي في قاعدة البيانات');
        return false;
      }
      logAudit('UPDATE_GRADE', `تعديل بيانات الصف الدراسي: ${id}`);
      return true;
    } catch (err) {
      setAcademicGrades(prevGrades);
      console.error('Failed to update grade on VPS:', err);
      alert('تعذر الاتصال بقاعدة البيانات لتحديث الصف الدراسي');
      return false;
    }
  };

  const deleteGrade = async (id: string): Promise<boolean> => {
    const prevGrades = academicGrades;
    const prevSubjects = allSubjects;
    setAcademicGrades(prev => prev.filter(g => g.id !== id));
    setAllSubjects(prev => prev.filter(s => s.gradeId !== id));

    try {
      const res = await fetch(`/api/grades?id=${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAcademicGrades(prevGrades);
        setAllSubjects(prevSubjects);
        alert(data?.error || 'فشل حذف الصف الدراسي من قاعدة البيانات');
        return false;
      }
      logAudit('DELETE_GRADE', `حذف الصف الدراسي وكافة مواده المرتبطة: ${id}`);
      return true;
    } catch (err) {
      setAcademicGrades(prevGrades);
      setAllSubjects(prevSubjects);
      console.error('Failed to delete grade from VPS:', err);
      alert('تعذر الاتصال بقاعدة البيانات لحذف الصف الدراسي');
      return false;
    }
  };

  const addSubject = async (newSubject: {
    nameAr: string;
    nameEn?: string;
    gradeId: string;
    icon?: string;
    color?: string;
    description?: string;
  }): Promise<Subject | null> => {
    const id = `subj_${Date.now()}`;
    try {
      const res = await fetch('/api/subjects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...newSubject })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.subject) {
        alert(data?.error || 'فشل حفظ المادة الدراسية في قاعدة البيانات');
        return null;
      }
      setAllSubjects(prev => [...prev, data.subject]);
      logAudit('CREATE_SUBJECT', `إضافة مادة جديدة: ${data.subject.nameAr}`);
      return data.subject;
    } catch (err) {
      console.error('Failed to persist subject to VPS:', err);
      alert('تعذر الاتصال بقاعدة البيانات لحفظ المادة الدراسية');
      return null;
    }
  };

  const updateSubject = async (id: string, updates: Partial<Subject>): Promise<boolean> => {
    const prevSubjects = allSubjects;
    setAllSubjects(prev => prev.map(s => (s.id === id ? { ...s, ...updates } : s)));

    try {
      const res = await fetch('/api/subjects', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...updates })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAllSubjects(prevSubjects);
        alert(data?.error || 'فشل تحديث المادة في قاعدة البيانات');
        return false;
      }
      logAudit('UPDATE_SUBJECT', `تعديل المادة الدراسية: ${id}`);
      return true;
    } catch (err) {
      setAllSubjects(prevSubjects);
      console.error('Failed to update subject on VPS:', err);
      alert('تعذر الاتصال بقاعدة البيانات لتحديث المادة');
      return false;
    }
  };

  const deleteSubject = async (id: string): Promise<boolean> => {
    const prevSubjects = allSubjects;
    setAllSubjects(prev => prev.filter(s => s.id !== id));

    try {
      const res = await fetch(`/api/subjects?id=${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAllSubjects(prevSubjects);
        alert(data?.error || 'فشل حذف المادة من قاعدة البيانات');
        return false;
      }
      logAudit('DELETE_SUBJECT', `حذف المادة الدراسية: ${id}`);
      return true;
    } catch (err) {
      setAllSubjects(prevSubjects);
      console.error('Failed to delete subject from VPS:', err);
      alert('تعذر الاتصال بقاعدة البيانات لحذف المادة');
      return false;
    }
  };

  const logAudit = (action: string, details: string, actorName = currentUser.name, actorRole = currentUser.role) => {
    const newLog: AuditLogItem = {
      id: `log_${Date.now()}`,
      actorName,
      actorRole,
      action,
      details,
      timestamp: new Date().toISOString()
    };
    setAuditLogs(prev => [newLog, ...prev]);

    fetch('/api/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: currentUser?.id,
        actorName,
        actorRole,
        action,
        details
      })
    }).catch(() => {});
  };

  const switchRole = (role: UserRole) => {
    if (!isAuthenticated || currentUser.role !== 'ADMIN') return;
    setImpersonatedByAdmin(false);
    const target = users.find(u => u.role === role && u.status === 'ACTIVE');
    if (target) {
      setCurrentUser(target);
      if (target.gradeId) {
        setStudentGradeIdState(target.gradeId);
      }
    }
  };

  const impersonateUser = (userId: string) => {
    if (!isAuthenticated || currentUser.role !== 'ADMIN') return;
    const target = users.find(u => u.id === userId);
    if (target) {
      setCurrentUser(target);
      setImpersonatedByAdmin(true);
      if (target.gradeId) setStudentGradeIdState(target.gradeId);
      logAudit('ADMIN_IMPERSONATION', `Admin impersonated user: ${target.name} (${target.email})`);
    }
  };

  const stopImpersonating = () => {
    const admin = users.find(u => u.role === 'ADMIN');
    if (admin) {
      setCurrentUser(admin);
    }
    setImpersonatedByAdmin(false);
    if (admin) {
      logAudit('IMPERSONATION_ENDED', `Admin returned to active session as ${admin.name}`);
    }
  };

  // Subscriptions logic
  const isSubscribedToInstructor = (instructorId: string, subjectId: string) => {
    return subscriptions.some(
      s =>
        s.studentId === currentUser.id &&
        s.instructorId === instructorId &&
        s.subjectId === subjectId &&
        s.status === 'ACTIVE'
    );
  };

  const getSubscription = (instructorId: string, subjectId: string) => {
    return subscriptions.find(
      s =>
        s.studentId === currentUser.id &&
        s.instructorId === instructorId &&
        s.subjectId === subjectId &&
        s.status === 'ACTIVE'
    );
  };

  const subscribeWithPayment = (
    instructorId: string,
    subjectId: string,
    duration: VoucherDuration,
    method: 'CREDIT_CARD' | 'DIGITAL_WALLET'
  ) => {
    const content = instructorContents.find(c => c.instructorId === instructorId && c.subjectId === subjectId);
    const durationMap: Record<VoucherDuration, { days: number; label: string }> = {
      '1_MONTH': { days: 30, label: '1 Month Access (اشتراك شهر)' },
      '3_MONTHS': { days: 90, label: '3 Months Access (اشتراك 3 أشهر)' },
      'FULL_TERM': { days: 120, label: 'Full Term Access (اشتراك الترم كاملاً)' },
      'FULL_YEAR': { days: 300, label: 'Full Academic Year Access (اشتراك العام كاملاً)' },
    };

    const expDate = new Date();
    expDate.setDate(expDate.getDate() + durationMap[duration].days);

    const newSub: TeacherSubscription = {
      id: `sub_${Date.now()}`,
      studentId: currentUser.id,
      instructorId,
      instructorName: content?.instructorName || 'Teacher',
      instructorAvatar: content?.instructorAvatar || currentUser.avatar,
      subjectId,
      subjectName: content?.subjectName || 'Subject',
      gradeId: studentGradeId,
      activatedAt: new Date().toISOString(),
      expiresAt: expDate.toISOString(),
      durationLabel: durationMap[duration].label,
      paymentMethod: method,
      status: 'ACTIVE'
    };

    setSubscriptions(prev => [newSub, ...prev]);

    fetch('/api/subscriptions/admin-activate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId: currentUser.id,
        instructorId,
        subjectId,
        duration,
        paymentMethod: method,
        notes: 'Online direct card / wallet subscription'
      })
    }).catch(err => console.error('Direct subscription persist error:', err));

    logAudit(
      'DIRECT_SUBSCRIPTION_PURCHASED',
      `Student ${currentUser.name} purchased ${durationMap[duration].label} for ${newSub.instructorName} via ${method}`
    );
    return newSub;
  };

  // Scratch Card Voucher Redemption Engine
  const redeemVoucher = (inputCode: string) => {
    const cleanCode = inputCode.trim().toUpperCase();
    const targetVoucher = vouchers.find(v => v.code.toUpperCase() === cleanCode);

    if (!targetVoucher) {
      return { success: false, message: 'Invalid voucher code. Please check the code on your card.' };
    }

    if (targetVoucher.status === 'EXPIRED' || new Date(targetVoucher.expiresAt) < new Date()) {
      return { success: false, message: 'This scratch card code has expired.' };
    }

    if (targetVoucher.status === 'REDEEMED') {
      return { success: false, message: 'This scratch card has already been redeemed.' };
    }

    // Valid voucher! Create subscription
    const durationMap: Record<VoucherDuration, { days: number; label: string }> = {
      '1_MONTH': { days: 30, label: '1 Month Access (كارت شهر)' },
      '3_MONTHS': { days: 90, label: '3 Months Access (كارت 3 أشهر)' },
      'FULL_TERM': { days: 120, label: 'Full Term Access (كارت الترم كاملاً)' },
      'FULL_YEAR': { days: 300, label: 'Full Academic Year Access (كارت العام كاملاً)' },
    };

    const expDate = new Date();
    expDate.setDate(expDate.getDate() + durationMap[targetVoucher.duration].days);

    const newSub: TeacherSubscription = {
      id: `sub_vch_${Date.now()}`,
      studentId: currentUser.id,
      instructorId: targetVoucher.instructorId,
      instructorName: targetVoucher.instructorName,
      instructorAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      subjectId: targetVoucher.subjectId,
      subjectName: targetVoucher.subjectName,
      gradeId: targetVoucher.gradeId,
      activatedAt: new Date().toISOString(),
      expiresAt: expDate.toISOString(),
      durationLabel: durationMap[targetVoucher.duration].label,
      paymentMethod: 'VOUCHER_CARD',
      voucherCodeUsed: targetVoucher.code,
      status: 'ACTIVE'
    };

    // Update voucher status
    setVouchers(prev =>
      prev.map(v =>
        v.code.toUpperCase() === cleanCode
          ? { ...v, status: 'REDEEMED', redeemedByUserId: currentUser.id, redeemedAt: new Date().toISOString() }
          : v
      )
    );

    // Save subscription
    setSubscriptions(prev => [newSub, ...prev]);

    // Dispatch background sync to VPS MySQL database
    fetch('/api/vouchers/redeem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: cleanCode,
        studentId: currentUser.id,
        instructorId: targetVoucher.instructorId,
        subjectId: targetVoucher.subjectId
      })
    }).catch(err => console.warn('VPS voucher sync notice:', err));

    logAudit(
      'VOUCHER_REDEEMED',
      `Student ${currentUser.name} redeemed scratch card ${targetVoucher.code} for ${targetVoucher.instructorName} (${targetVoucher.durationLabelEn})`
    );

    return {
      success: true,
      message: `Card redeemed successfully! Unlocked ${targetVoucher.durationLabelAr} with ${targetVoucher.instructorName}.`,
      subscription: newSub
    };
  };

  const adminActivateSubscription = async (data: {
    studentId: string;
    instructorId: string;
    subjectId: string;
    duration: VoucherDuration;
    notes?: string;
  }) => {
    try {
      const res = await fetch('/api/subscriptions/admin-activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const result = await res.json();
      if (result.success && result.subscription) {
        setSubscriptions(prev => {
          const filtered = prev.filter(s => s.id !== result.subscription.id);
          return [result.subscription, ...filtered];
        });
        logAudit(
          'ADMIN_ACTIVATED_SUBSCRIPTION',
          `Admin activated subscription for student ${result.subscription.studentId} with ${result.subscription.instructorName} (${result.subscription.durationLabel})`
        );
        return { success: true, message: result.message, subscription: result.subscription };
      }
      return { success: false, message: result.error || 'تعذر تفعيل الاشتراك' };
    } catch (err: any) {
      return { success: false, message: err.message };
    }
  };

  // Admin Batch Voucher Generator
  const generateVouchers = async (
    instructorId: string,
    subjectId: string,
    gradeId: AcademicGradeId,
    duration: VoucherDuration,
    count: number,
    priceLabel?: string
  ): Promise<VoucherCode[]> => {
    const instructor = users.find(u => u.id === instructorId);
    try {
      const res = await fetch('/api/vouchers/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instructorId,
          subjectId,
          gradeId,
          duration,
          count,
          priceLabel: priceLabel || '180 ج.م'
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !Array.isArray(data.vouchers)) {
        alert(data?.error || 'فشل توليد وحفظ كروت الشحن في قاعدة البيانات');
        return [];
      }
      setVouchers(prev => [...data.vouchers, ...prev]);
      logAudit(
        'VOUCHERS_GENERATED',
        `Admin generated batch of ${data.vouchers.length} voucher cards (${duration}, ${priceLabel || '180 ج.م'}) for ${instructor?.name || instructorId}`
      );
      return data.vouchers;
    } catch (err: any) {
      console.error('VPS voucher generate error:', err);
      alert('تعذر الاتصال بقاعدة البيانات لتوليد كروت الشحن');
      return [];
    }
  };

  // Admin Instructor Creation & Subscription Engine
  const createInstructor = async (data: {
    name: string;
    email: string;
    phone?: string;
    password?: string;
    avatar?: string;
    assignedGradeIds: AcademicGradeId[];
    assignedSubjectIds: string[];
    validityType: PlatformValidityType;
    validityDurationLabel: string;
    validityExpiresAt?: string;
    priceMonthly?: number;
    priceTerm?: number;
    priceYear?: number;
    targetMode?: 'YA7EDU_ONLY' | 'MAMI_ONLY' | 'BOTH';
    mimiSameCredentials?: boolean;
    mimiUsername?: string;
    mimiPassword?: string;
    mimiValidityType?: PlatformValidityType;
    mimiValidityDurationLabel?: string;
    mimiValidityExpiresAt?: string | null;
    mimiAccountRole?: 'admin' | 'assistant';
    mimiTeacherUsername?: string;
  }): Promise<{ success: boolean; user?: User; mamiUser?: any; error?: string }> => {
    try {
      const res = await fetch('/api/admin/instructors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const result = await res.json();
      if (!res.ok || !result.success) {
        return { success: false, error: result?.error || 'فشل حفظ المعلم في قاعدة البيانات' };
      }

      if (data.targetMode === 'MAMI_ONLY') {
        logAudit(
          'INSTRUCTOR_CREATED_BY_ADMIN',
          `Admin created MAMI-only teacher ${data.name} (${data.mimiUsername || data.email})`
        );
        return { success: true, mamiUser: result.mamiUser };
      }

      if (!result.instructor) {
        return { success: false, error: result?.error || 'فشل حفظ المعلم في قاعدة البيانات' };
      }

      setUsers(prev => [result.instructor, ...prev]);
      if (Array.isArray(result.contents) && result.contents.length > 0) {
        setInstructorContents(prev => [...result.contents, ...prev]);
      } else if (result.content) {
        setInstructorContents(prev => [result.content, ...prev]);
      }

      logAudit(
        'INSTRUCTOR_CREATED_BY_ADMIN',
        `Admin created instructor ${data.name} with validity ${data.validityDurationLabel} (${data.validityType}) [mode=${data.targetMode || 'YA7EDU_ONLY'}]`
      );

      return { success: true, user: result.instructor, mamiUser: result.mamiUser };
    } catch (err: any) {
      console.error('Failed to persist instructor to VPS:', err);
      return { success: false, error: err?.message || 'تعذر الاتصال بقاعدة البيانات' };
    }
  };

  const updateInstructorSubscription = async (
    instructorId: string,
    updates: {
      avatar?: string;
      validityType?: PlatformValidityType;
      validityDurationLabel?: string;
      validityExpiresAt?: string;
      assignedGradeIds?: AcademicGradeId[];
      assignedSubjectIds?: string[];
      status?: UserStatus;
      priceMonthly?: number;
      priceTerm?: number;
      priceYear?: number;
      syncToMami?: boolean;
      addToMami?: boolean;
      mimiUsername?: string;
      mimiPassword?: string;
      mimiStatus?: UserStatus;
      mimiValidityType?: PlatformValidityType;
      mimiValidityDurationLabel?: string;
      mimiValidityExpiresAt?: string | null;
    }
  ): Promise<{ success: boolean; mamiUser?: any; error?: string }> => {
    const prevUsers = users;
    setUsers(prev =>
      prev.map(u => (u.id === instructorId ? { ...u, ...updates } : u))
    );

    try {
      const res = await fetch('/api/admin/instructors', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instructorId, ...updates })
      });
      const result = await res.json();
      if (!res.ok || !result.success) {
        setUsers(prevUsers);
        return { success: false, error: result?.error || 'فشل تحديث بيانات المعلم في قاعدة البيانات' };
      }

      if (result.instructor) {
        setUsers(prev =>
          prev.map(u => (u.id === instructorId ? result.instructor : u))
        );
      }
      if (Array.isArray(result.createdContents) && result.createdContents.length > 0) {
        setInstructorContents(prev => [...result.createdContents, ...prev]);
      }
      if (
        updates.avatar !== undefined ||
        updates.priceMonthly !== undefined ||
        updates.priceTerm !== undefined ||
        updates.priceYear !== undefined
      ) {
        setInstructorContents(prev =>
          prev.map(c =>
            c.instructorId === instructorId
              ? {
                  ...c,
                  instructorAvatar: updates.avatar ?? c.instructorAvatar,
                  priceMonthly: updates.priceMonthly ?? c.priceMonthly,
                  priceTerm: updates.priceTerm ?? c.priceTerm,
                  priceYear: updates.priceYear ?? c.priceYear
                }
              : c
          )
        );
      }

      logAudit(
        'INSTRUCTOR_SUBSCRIPTION_UPDATED',
        `Admin updated subscription/validity for instructor ${instructorId}: ${updates.validityDurationLabel || updates.status}`
      );
      return { success: true, mamiUser: result.mamiUser };
    } catch (err: any) {
      setUsers(prevUsers);
      console.error('Failed to update instructor validity in VPS:', err);
      return { success: false, error: err?.message || 'تعذر الاتصال بقاعدة البيانات' };
    }
  };

  // 4-Tab Content state management
  const getInstructorContent = (instructorId: string, subjectId: string) => {
    return (
      instructorContents.find(
        c => c.instructorId === instructorId && (c.subjectId === subjectId || subjectId === '')
      ) ||
      instructorContents.find(c => c.instructorId === instructorId) ||
      instructorContents[0]
    );
  };

  const toggleLessonProgress = (contentId: string, lessonId: string) => {
    setInstructorContents(prev =>
      prev.map(c => {
        if (c.id === contentId) {
          return {
            ...c,
            chapters: c.chapters.map(chap => ({
              ...chap,
              lessons: chap.lessons.map(les =>
                les.id === lessonId ? { ...les, isCompleted: !les.isCompleted } : les
              )
            }))
          };
        }
        return c;
      })
    );
  };

  const addChapter = async (contentId: string, titleEn: string, titleAr: string) => {
    const tempId = `chap_${Date.now()}`;
    const newChap: Chapter = {
      id: tempId,
      chapterNumber: 99,
      titleEn: titleEn || titleAr,
      titleAr,
      lessons: []
    };

    setInstructorContents(prev =>
      prev.map(c => {
        if (c.id === contentId) {
          return { ...c, chapters: [...c.chapters, { ...newChap, chapterNumber: c.chapters.length + 1 }] };
        }
        return c;
      })
    );

    try {
      const res = await fetch('/api/instructor/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ADD_CHAPTER',
          contentId,
          titleAr,
          titleEn
        })
      });
      const data = await res.json();
      if (data.success && data.chapter) {
        setInstructorContents(prev =>
          prev.map(c => {
            if (c.id === contentId) {
              return {
                ...c,
                chapters: c.chapters.map(ch => (ch.id === tempId ? { ...ch, id: data.chapter.id } : ch))
              };
            }
            return c;
          })
        );
      }
    } catch (err) {
      console.error('Failed to persist chapter to VPS:', err);
    }

    logAudit('CHAPTER_ADDED', `Instructor added new chapter: ${titleEn} (${titleAr})`);
  };

  const addLessonToChapter = async (contentId: string, chapterId: string, lessonData: Partial<LessonVideo>) => {
    const tempId = `les_${Date.now()}`;
    const newLesson: LessonVideo = {
      id: tempId,
      titleEn: lessonData.titleEn || 'New Lecture',
      titleAr: lessonData.titleAr || 'محاضرة جديدة',
      durationMinutes: lessonData.durationMinutes || 45,
      videoUrl: lessonData.videoUrl || '',
      order: 99,
      notes: lessonData.notes,
      isFree: Boolean(lessonData.isFree)
    };

    // Optimistic local update
    setInstructorContents(prev =>
      prev.map(c => {
        if (c.id === contentId) {
          return {
            ...c,
            chapters: c.chapters.map(chap => {
              if (chap.id === chapterId) {
                return { ...chap, lessons: [...chap.lessons, { ...newLesson, order: chap.lessons.length + 1 }] };
              }
              return chap;
            })
          };
        }
        return c;
      })
    );

    // Persist to VPS database
    try {
      const res = await fetch('/api/instructor/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ADD_LESSON',
          contentId,
          chapterId,
          lesson: {
            titleAr: lessonData.titleAr,
            titleEn: lessonData.titleEn,
            durationMinutes: lessonData.durationMinutes,
            videoUrl: lessonData.videoUrl,
            isFree: lessonData.isFree,
            notes: lessonData.notes
          }
        })
      });
      const data = await res.json();
      if (data.success && data.lesson) {
        setInstructorContents(prev =>
          prev.map(c => {
            if (c.id === contentId) {
              return {
                ...c,
                chapters: c.chapters.map(chap => {
                  if (chap.id === chapterId) {
                    return {
                      ...chap,
                      lessons: chap.lessons.map(l => (l.id === tempId ? { ...l, id: data.lesson.id } : l))
                    };
                  }
                  return chap;
                })
              };
            }
            return c;
          })
        );
      }
    } catch (err) {
      console.error('Failed to persist lesson to VPS:', err);
    }
  };

  const deleteLessonFromChapter = async (contentId: string, chapterId: string, lessonId: string) => {
    setInstructorContents(prev =>
      prev.map(c => {
        if (c.id === contentId) {
          return {
            ...c,
            chapters: c.chapters.map(chap => {
              if (chap.id === chapterId) {
                return {
                  ...chap,
                  lessons: chap.lessons.filter(l => l.id !== lessonId)
                };
              }
              return chap;
            })
          };
        }
        return c;
      })
    );

    try {
      await fetch('/api/instructor/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'DELETE_LESSON',
          lessonId
        })
      });
    } catch (err) {
      console.error('Failed to delete lesson from VPS:', err);
    }
  };

  const updateChapter = async (
    contentId: string,
    chapterId: string,
    titleAr: string,
    titleEn?: string
  ): Promise<boolean> => {
    try {
      const res = await fetch('/api/instructor/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_CHAPTER',
          chapterId,
          titleAr,
          titleEn: titleEn || titleAr
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data?.error || 'فشل تعديل اسم الباب');
        return false;
      }
      setInstructorContents(prev =>
        prev.map(c =>
          c.id === contentId
            ? {
                ...c,
                chapters: c.chapters.map(ch =>
                  ch.id === chapterId
                    ? { ...ch, titleAr: data.chapter.titleAr, titleEn: data.chapter.titleEn }
                    : ch
                )
              }
            : c
        )
      );
      return true;
    } catch {
      alert('تعذر الاتصال بالخادم لتعديل الباب');
      return false;
    }
  };

  const deleteChapter = async (contentId: string, chapterId: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/instructor/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'DELETE_CHAPTER',
          chapterId
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data?.error || 'فشل حذف الباب');
        return false;
      }
      setInstructorContents(prev =>
        prev.map(c =>
          c.id === contentId
            ? { ...c, chapters: c.chapters.filter(ch => ch.id !== chapterId) }
            : c
        )
      );
      return true;
    } catch {
      alert('تعذر الاتصال بالخادم لحذف الباب');
      return false;
    }
  };

  const addBookletItem = async (contentId: string, itemData: Partial<BookletItem>) => {
    const tempId = `bk_${Date.now()}`;
    const newItem: BookletItem = {
      id: tempId,
      titleEn: itemData.titleEn || 'New Material',
      titleAr: itemData.titleAr || 'ملف جديد',
      chapterTitle: itemData.chapterTitle,
      pageCount: itemData.pageCount || (itemData.format === 'INTERACTIVE_PRACTICE' ? itemData.questions?.length || 10 : 20),
      fileSize: itemData.fileSize || (itemData.format === 'VIDEO' ? '75 MB' : '3.5 MB'),
      downloadUrl: itemData.downloadUrl || '#',
      type: itemData.type || 'BOOKLET',
      uploadDate: new Date().toISOString().split('T')[0],
      isExclusive: itemData.isExclusive,
      isFree: itemData.isFree,
      format: itemData.format || 'PDF',
      questions: itemData.questions,
      videoUrl: itemData.videoUrl,
      durationMinutes: itemData.durationMinutes
    };

    setInstructorContents(prev =>
      prev.map(c => {
        if (c.id === contentId) {
          if (newItem.type === 'BOOKLET') {
            return { ...c, booklets: [...c.booklets, newItem] };
          } else if (newItem.type === 'REVISION') {
            return { ...c, revisions: [...c.revisions, newItem] };
          } else {
            return { ...c, ya7eduBooklets: [...c.ya7eduBooklets, newItem] };
          }
        }
        return c;
      })
    );

    try {
      const res = await fetch('/api/instructor/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ADD_BOOKLET',
          contentId,
          item: itemData
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.item) {
        alert(data?.error || 'فشل حفظ المذكرة في قاعدة البيانات');
        await refreshLMSData();
        return;
      }
      setInstructorContents(prev =>
        prev.map(c => {
          if (c.id === contentId) {
            const swapId = (list: BookletItem[]) =>
              list.map(b => (b.id === tempId ? { ...b, id: data.item.id } : b));
            return {
              ...c,
              booklets: swapId(c.booklets),
              revisions: swapId(c.revisions),
              ya7eduBooklets: swapId(c.ya7eduBooklets)
            };
          }
          return c;
        })
      );
    } catch (err) {
      console.error('Failed to persist booklet to VPS:', err);
      alert('تعذر الاتصال بقاعدة البيانات لحفظ المذكرة');
    }
  };

  const deleteBookletItem = async (contentId: string, itemId: string) => {
    setInstructorContents(prev =>
      prev.map(c => {
        if (c.id === contentId) {
          return {
            ...c,
            booklets: c.booklets.filter(b => b.id !== itemId),
            revisions: c.revisions.filter(r => r.id !== itemId),
            ya7eduBooklets: c.ya7eduBooklets.filter(y => y.id !== itemId)
          };
        }
        return c;
      })
    );

    try {
      const res = await fetch('/api/instructor/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'DELETE_BOOKLET',
          itemId
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data?.error || 'فشل حذف المذكرة من قاعدة البيانات');
        await refreshLMSData();
      }
    } catch (err) {
      console.error('Failed to delete booklet from VPS:', err);
      alert('تعذر الاتصال بقاعدة البيانات لحذف المذكرة');
    }
  };

  // Instructor Exams Management & Embargo Logic
  const createInstructorExam = (examData: Omit<InstructorExam, 'id' | 'createdAt'>): InstructorExam => {
    const tempId = `exam_${Date.now()}`;
    const newExam: InstructorExam = {
      ...examData,
      id: tempId,
      createdAt: new Date().toISOString()
    };
    setInstructorExams(prev => [newExam, ...prev]);
    setInstructorContents(prev =>
      prev.map(c => {
        if (c.instructorId === examData.instructorId) {
          return {
            ...c,
            exams: [newExam, ...(c.exams || [])]
          };
        }
        return c;
      })
    );

    // Persist to VPS database
    fetch('/api/instructor/content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'CREATE_EXAM',
        exam: examData
      })
    }).then(r => r.json()).then(data => {
      if (data.success && data.examId) {
        setInstructorExams(prev =>
          prev.map(ex => (ex.id === tempId ? { ...ex, id: data.examId } : ex))
        );
      }
    }).catch(err => {
      console.error('Failed to persist exam to VPS:', err);
    });

    logAudit(
      'EXAM_CREATED',
      `Instructor ${examData.instructorName} created exam: ${examData.title} (${examData.durationMinutes} min, Hide result: ${examData.hideResultUntilDurationEnds ? 'Yes' : 'No'})`
    );
    return newExam;
  };

  const updateInstructorExam = (examId: string, updates: Partial<InstructorExam>) => {
    setInstructorExams(prev =>
      prev.map(ex => (ex.id === examId ? { ...ex, ...updates } : ex))
    );
    setInstructorContents(prev =>
      prev.map(c => ({
        ...c,
        exams: c.exams?.map(ex => (ex.id === examId ? { ...ex, ...updates } : ex))
      }))
    );
    logAudit('EXAM_UPDATED', `Exam ${examId} updated`);

    fetch('/api/instructor/content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'UPDATE_EXAM', examId, updates })
    }).catch(err => console.error('Failed to update exam on VPS:', err));
  };

  const deleteInstructorExam = (examId: string) => {
    setInstructorExams(prev => prev.filter(ex => ex.id !== examId));
    setInstructorContents(prev =>
      prev.map(c => ({
        ...c,
        exams: c.exams?.filter(ex => ex.id !== examId)
      }))
    );
    logAudit('EXAM_DELETED', `Exam ${examId} deleted`);

    fetch('/api/instructor/content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'DELETE_EXAM', examId })
    }).catch(err => console.error('Failed to delete exam from VPS:', err));
  };

  const startExamAttempt = (examId: string): StudentExamAttempt => {
    const existing = studentExamAttempts.find(
      a => a.examId === examId && a.studentId === currentUser.id
    );
    if (existing) return existing;

    const newAttempt: StudentExamAttempt = {
      id: `att_${Date.now()}`,
      examId,
      studentId: currentUser.id,
      studentName: currentUser.name,
      startedAt: new Date().toISOString(),
      answers: {},
      scorePercent: 0,
      totalScore: 0,
      maxScore: 0,
      passed: false,
      isUnlocked: false
    };

    setStudentExamAttempts(prev => [newAttempt, ...prev]);
    return newAttempt;
  };

  const submitExamAttempt = (attemptId: string, answers: Record<string, number>): StudentExamAttempt => {
    const attempt = studentExamAttempts.find(a => a.id === attemptId);
    const exam = instructorExams.find(e => e.id === attempt?.examId);

    if (!attempt || !exam) {
      throw new Error('Attempt or Exam not found');
    }

    const now = new Date();
    let totalScore = 0;
    const maxScore = exam.totalMarks;

    exam.questions.forEach(q => {
      if (answers[q.id] === q.correctOptionIndex) {
        totalScore += q.marks;
      }
    });

    const scorePercent = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
    const passed = scorePercent >= exam.passingPercent;

    // Check embargo rule:
    // The result remains hidden until the official end date and time of the exam expires.
    const deadlineMs = getExamEndDeadlineMs(exam, attempt.startedAt);
    const isDeadlinePassed = now.getTime() >= deadlineMs;
    const isUnlocked = isDeadlinePassed;


    const updatedAttempt: StudentExamAttempt = {
      ...attempt,
      submittedAt: now.toISOString(),
      answers,
      totalScore,
      maxScore,
      scorePercent,
      passed,
      isUnlocked
    };

    setStudentExamAttempts(prev =>
      prev.map(a => (a.id === attemptId ? updatedAttempt : a))
    );

    fetch('/api/exams/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        examId: exam.id,
        studentId: currentUser.id,
        studentName: currentUser.name,
        answers,
        totalScore,
        maxScore,
        scorePercent,
        passed,
        isUnlocked
      })
    }).catch(err => console.error('Failed to submit exam attempt to VPS:', err));

    logAudit(
      'EXAM_SUBMITTED',
      `Student ${currentUser.name} submitted exam ${exam.title} (${scorePercent}% - Result Unlocked: ${isUnlocked ? 'Yes' : 'Hidden until time ends'})`
    );

    return updatedAttempt;
  };

  const unlockExamAttempt = (attemptId: string) => {
    setStudentExamAttempts(prev =>
      prev.map(a => (a.id === attemptId ? { ...a, isUnlocked: true } : a))
    );
    logAudit('EXAM_RESULT_UNLOCKED', `Exam attempt ${attemptId} results revealed`);
  };

  const getExamAttempt = (examId: string, studentId = currentUser.id) => {
    return studentExamAttempts.find(
      a => a.examId === examId && a.studentId === studentId
    );
  };

  const getExamSubmissions = (examId: string) => {
    return studentExamAttempts.filter(a => a.examId === examId);
  };

  // Backwards compatibility handlers
  const toggleLessonComplete = (courseId: string, lessonId: string) => {
    toggleLessonProgress(courseId, lessonId);
  };

  const submitQuiz = (courseId: string, lessonId: string, scorePercent: number) => {
    const passed = scorePercent >= 80;
    if (passed) toggleLessonComplete(courseId, lessonId);
    return { passed, score: scorePercent };
  };

  const updateCourseStatus = async (courseId: string, status: CourseStatus, rejectionReason?: string): Promise<boolean> => {
    const prevCourses = courses;
    setCourses(prev =>
      prev.map(c => (c.id === courseId ? { ...c, status, rejectionReason } : c))
    );

    try {
      const res = await fetch('/api/admin/courses', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId, status, rejectionReason })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setCourses(prevCourses);
        alert(data?.error || 'فشل تحديث حالة المنهج في قاعدة البيانات');
        return false;
      }
      logAudit('COURSE_REVIEW_UPDATED', `تم تحديث حالة المنهج ${courseId} إلى ${status}`);
      return true;
    } catch (err) {
      setCourses(prevCourses);
      console.error('Failed to update course status on VPS:', err);
      alert('تعذر الاتصال بقاعدة البيانات لتحديث حالة المنهج');
      return false;
    }
  };

  const saveCourse = (courseData: Partial<Course> & { id?: string }) => {
    const target = courses[0];
    return target;
  };

  const toggleUserStatus = async (userId: string): Promise<boolean> => {
    const prevUsers = users;
    const target = users.find(u => u.id === userId);
    const nextStatus = target?.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';

    setUsers(prev =>
      prev.map(u => (u.id === userId ? { ...u, status: nextStatus } : u))
    );

    try {
      const res = await fetch('/api/admin/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, action: 'TOGGLE_STATUS' })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setUsers(prevUsers);
        alert(data?.error || 'فشل تحديث حالة المستخدم في قاعدة البيانات');
        return false;
      }
      if (data.user) {
        setUsers(prev => prev.map(u => (u.id === userId ? { ...u, ...data.user } : u)));
      }
      logAudit('USER_STATUS_UPDATED', `تم تغيير حالة المستخدم (${target?.name || userId}) إلى ${nextStatus}`);
      return true;
    } catch (err) {
      setUsers(prevUsers);
      console.error('Failed to toggle user status on VPS:', err);
      alert('تعذر الاتصال بقاعدة البيانات لتحديث حالة الحساب');
      return false;
    }
  };

  const approveInstructorOnboarding = async (userId: string): Promise<boolean> => {
    const prevUsers = users;
    const target = users.find(u => u.id === userId);
    setUsers(prev =>
      prev.map(u => (u.id === userId ? { ...u, role: 'INSTRUCTOR', status: 'ACTIVE' } : u))
    );

    try {
      const res = await fetch('/api/admin/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, action: 'APPROVE_INSTRUCTOR' })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setUsers(prevUsers);
        alert(data?.error || 'فشل اعتماد المعلم في قاعدة البيانات');
        return false;
      }
      if (data.user) {
        setUsers(prev => prev.map(u => (u.id === userId ? { ...u, ...data.user } : u)));
      }
      if (data.createdContent) {
        setInstructorContents(prev => [data.createdContent, ...prev]);
      }
      logAudit('INSTRUCTOR_APPROVED', `تم اعتماد انضمام المعلم: ${target?.name || userId}`);
      return true;
    } catch (err) {
      setUsers(prevUsers);
      console.error('Failed to approve instructor on VPS:', err);
      alert('تعذر الاتصال بقاعدة البيانات لاعتماد المعلم');
      return false;
    }
  };

  const changeUserRole = async (userId: string, role: UserRole): Promise<boolean> => {
    const prevUsers = users;
    const target = users.find(u => u.id === userId);
    setUsers(prev => prev.map(u => (u.id === userId ? { ...u, role } : u)));

    try {
      const res = await fetch('/api/admin/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, action: 'CHANGE_ROLE', role })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setUsers(prevUsers);
        alert(data?.error || 'فشل تغيير صلاحية المستخدم في قاعدة البيانات');
        return false;
      }
      if (data.user) {
        setUsers(prev => prev.map(u => (u.id === userId ? { ...u, ...data.user } : u)));
      }
      if (data.createdContent) {
        setInstructorContents(prev => [data.createdContent, ...prev]);
      }
      logAudit('USER_ROLE_CHANGED', `تم تغيير صلاحية (${target?.name || userId}) إلى ${role}`);
      return true;
    } catch (err) {
      setUsers(prevUsers);
      console.error('Failed to change user role on VPS:', err);
      alert('تعذر الاتصال بقاعدة البيانات لتغيير الصلاحية');
      return false;
    }
  };

  const approvePayout = async (payoutId: string): Promise<boolean> => {
    const prevPayouts = payoutRequests;
    setPayoutRequests(prev =>
      prev.map(p => (p.id === payoutId ? { ...p, status: 'PAID' } : p))
    );

    try {
      const res = await fetch('/api/instructor/payouts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: payoutId, status: 'PAID' })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setPayoutRequests(prevPayouts);
        alert(data?.error || 'فشل اعتماد طلب السحب في قاعدة البيانات');
        return false;
      }
      logAudit('PAYOUT_APPROVED', `تمت الموافقة وصرف طلب السحب: ${payoutId}`);
      return true;
    } catch (err) {
      setPayoutRequests(prevPayouts);
      console.error('Failed to approve payout on VPS:', err);
      alert('تعذر الاتصال بقاعدة البيانات لاعتماد طلب السحب');
      return false;
    }
  };

  const rejectPayout = async (payoutId: string): Promise<boolean> => {
    const prevPayouts = payoutRequests;
    setPayoutRequests(prev =>
      prev.map(p => (p.id === payoutId ? { ...p, status: 'REJECTED' } : p))
    );

    try {
      const res = await fetch('/api/instructor/payouts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: payoutId, status: 'REJECTED' })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setPayoutRequests(prevPayouts);
        alert(data?.error || 'فشل رفض طلب السحب في قاعدة البيانات');
        return false;
      }
      logAudit('PAYOUT_REJECTED', `تم رفض طلب السحب: ${payoutId}`);
      return true;
    } catch (err) {
      setPayoutRequests(prevPayouts);
      console.error('Failed to reject payout on VPS:', err);
      alert('تعذر الاتصال بقاعدة البيانات لرفض طلب السحب');
      return false;
    }
  };

  const requestInstructorPayout = async (amount: number, method: string, account: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/instructor/payouts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instructorId: currentUser.id,
          amount,
          method,
          account
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.payout) {
        alert(data?.error || 'فشل إرسال طلب السحب إلى قاعدة البيانات');
        return false;
      }
      setPayoutRequests(prev => [data.payout, ...prev]);
      logAudit('PAYOUT_REQUESTED', `طلب سحب أرباح بمبلغ ${amount} ج.م عبر ${method}`);
      return true;
    } catch (err) {
      console.error('Failed to persist payout request on VPS:', err);
      alert('تعذر الاتصال بقاعدة البيانات لإرسال طلب السحب');
      return false;
    }
  };

  const updatePlatformConfig = async (newConfig: Partial<PlatformConfig>): Promise<boolean> => {
    const prevConfig = platformConfig;
    const updated = { ...platformConfig, ...newConfig };
    setPlatformConfig(updated);

    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setPlatformConfig(prevConfig);
        alert(data?.error || 'فشل حفظ إعدادات المنصة في قاعدة البيانات');
        return false;
      }
      if (data.config) setPlatformConfig(data.config);
      logAudit('PLATFORM_CONFIG_UPDATED', `تحديث سياسات المنصة (العمولة: ${updated.commissionRate}%، الحد الأدنى: ${updated.minPayoutThreshold} ج.م)`);
      return true;
    } catch (err) {
      setPlatformConfig(prevConfig);
      console.error('Failed to persist platform settings to VPS:', err);
      alert('تعذر الاتصال بقاعدة البيانات لحفظ الإعدادات');
      return false;
    }
  };

  const replyToReview = () => {};

  const addLiveSession = async (payload: {
    subjectId?: string;
    gradeId?: string;
    title: string;
    description?: string;
    meetUrl: string;
    scheduledAt: string;
    durationMinutes?: number;
  }): Promise<{ success: boolean; liveSession?: LiveSession; error?: string }> => {
    try {
      const res = await fetch('/api/instructor/lives', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.liveSession) {
        return { success: false, error: data?.error || 'فشل إضافة اللايف' };
      }
      setLiveSessions(prev =>
        [...prev, data.liveSession].sort(
          (a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
        )
      );
      logAudit('LIVE_SESSION_CREATED', `جدولة لايف جديد: ${data.liveSession.title}`);
      return { success: true, liveSession: data.liveSession };
    } catch (err: any) {
      return { success: false, error: err?.message || 'تعذر الاتصال بالخادم' };
    }
  };

  const deleteLiveSession = async (id: string): Promise<boolean> => {
    try {
      const res = await fetch(`/api/instructor/lives?id=${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data?.error || 'فشل حذف اللايف');
        return false;
      }
      setLiveSessions(prev => prev.filter(l => l.id !== id));
      return true;
    } catch {
      alert('تعذر الاتصال بالخادم لحذف اللايف');
      return false;
    }
  };

  return (
    <LMSContext.Provider
      value={{
        currentUser,
        isHydrated,
        impersonatedByAdmin,
        switchRole,
        impersonateUser,
        stopImpersonating,
        loginUser,
        logout,
        isLoadingLiveDb,
        isLiveDbReady,
        dbError,
        refreshLMSData,
        studentGradeId,
        setStudentGradeId,
        activeGradeDetails,
        gradeSubjects,
        academicGrades,
        allSubjects,
        addGrade,
        updateGrade,
        deleteGrade,
        addSubject,
        updateSubject,
        deleteSubject,
        subscriptions,
        vouchers,
        isSubscribedToInstructor,
        getSubscription,
        subscribeWithPayment,
        redeemVoucher,
        adminActivateSubscription,
        generateVouchers,
        createInstructor,
        updateInstructorSubscription,
        instructorContents,
        getInstructorContent,
        toggleLessonProgress,
        addChapter,
        updateChapter,
        deleteChapter,
        addLessonToChapter,
        deleteLessonFromChapter,
        addBookletItem,
        deleteBookletItem,
        instructorExams,
        studentExamAttempts,
        createInstructorExam,
        updateInstructorExam,
        deleteInstructorExam,
        startExamAttempt,
        submitExamAttempt,
        unlockExamAttempt,
        getExamAttempt,
        getExamSubmissions,
        users,
        courses,
        enrollments,
        payoutRequests,
        transactions,
        auditLogs,
        platformConfig,
        toggleLessonComplete,
        submitQuiz,
        updateCourseStatus,
        saveCourse,
        toggleUserStatus,
        approveInstructorOnboarding,
        changeUserRole,
        approvePayout,
        rejectPayout,
        requestInstructorPayout,
        updatePlatformConfig,
        replyToReview,
        liveSessions,
        addLiveSession,
        deleteLiveSession
      }}
    >
      {children}
    </LMSContext.Provider>
  );
}

export function useLMS() {
  const context = useContext(LMSContext);
  if (!context) throw new Error('useLMS must be used within an LMSProvider');
  return context;
}
