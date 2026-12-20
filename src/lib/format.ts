import type { DataScope, ProjectLifecycle, ProjectScale, TaskStatus } from '../types/factory';

export const SCALE_LABELS_AR: Record<ProjectScale, string> = {
  SMALL: 'صغير',
  MEDIUM: 'متوسط',
  LARGE: 'كبير',
  ENTERPRISE_GIANT: 'عملاق (مؤسسي)',
};

export const LIFECYCLE_LABELS_AR: Record<ProjectLifecycle, string> = {
  DRAFT: 'مسودة',
  ACTIVE_PIPELINE: 'قيد التنفيذ',
  PAUSED_QUOTA_WAIT: 'بانتظار الحصة',
  ESCALATED_HITL: 'يتطلب مراجعة بشرية',
  paused_at_fault: 'متوقف عند نقطة خطأ (جاهز للاستئناف)',
  blocked_cohesion_repair: 'محظور الترابط (بعد محاولات الإصلاح)',
  COMPLETED: 'مكتمل وجاهز للتنزيل',
  FAILED: 'تعثر التنفيذ',
};

export const TASK_STATUS_LABELS_AR: Record<TaskStatus, string> = {
  PENDING: 'في الانتظار',
  QUEUED: 'مجدول',
  RUNNING: 'قيد التنفيذ',
  CHECKPOINTED: 'تم حفظ النقطة',
  FAILOVER_RESUMING: 'جاري الاستئناف بعد التبديل',
  PAUSED_QUOTA_WAIT: 'موقوف مؤقتاً للحصة',
  RETRYING: 'إعادة محاولة',
  PASSED: 'ناجح',
  FAILED_RETRYABLE: 'فشل قابل للإصلاح',
  FAILED_FATAL: 'فشل حرج',
  ESCALATED_HITL: 'تصعيد بشري',
};

export const SCOPE_LABELS_AR: Record<DataScope, string> = {
  ALL: 'جميع البيانات',
  TEAM: 'الفريق فقط',
  ASSIGNED: 'المسندة فقط',
  LINKED: 'المرتبطة فقط',
  OWN: 'بياناته فقط',
  NONE: 'ممنوع',
};

export const TECH_STACK_OPTIONS = [
  { value: 'typescript-node-react', labelAr: 'TypeScript (TS/TSX) + Node.js' },
  { value: 'php-8.3', labelAr: 'PHP 8.3 (Laravel / Modular)' },
  { value: 'nodejs-express', labelAr: 'Node.js + Express REST API' },
  { value: 'python-fastapi', labelAr: 'Python 3.12 + FastAPI' },
];

export const DATABASE_OPTIONS = [
  { value: 'postgresql', labelAr: 'PostgreSQL 16' },
  { value: 'mysql', labelAr: 'MySQL 8.4' },
  { value: 'mariadb', labelAr: 'MariaDB 11' },
  { value: 'sqlite', labelAr: 'SQLite (محلي / خفيف)' },
];

export const ARCHITECTURE_OPTIONS = [
  { value: 'clean_architecture', labelAr: 'Clean Architecture' },
  { value: 'modular_monolith', labelAr: 'Modular Monolith' },
  { value: 'microservices', labelAr: 'Microservices' },
  { value: 'mvc_multilayer', labelAr: 'MVC / Multi-layered' },
];

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateTimeAr(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('ar', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function statusTextTone(status: TaskStatus | ProjectLifecycle): string {
  switch (status) {
    case 'PASSED':
    case 'COMPLETED':
      return 'text-emerald-700';
    case 'RUNNING':
    case 'ACTIVE_PIPELINE':
      return 'text-indigo-700';
    case 'CHECKPOINTED':
    case 'FAILOVER_RESUMING':
    case 'PAUSED_QUOTA_WAIT':
    case 'RETRYING':
      return 'text-amber-700';
    case 'ESCALATED_HITL':
    case 'paused_at_fault':
    case 'blocked_cohesion_repair':
    case 'FAILED':
    case 'FAILED_FATAL':
    case 'FAILED_RETRYABLE':
      return 'text-rose-700';
    default:
      return 'text-slate-500';
  }
}

export function statusSurfaceTone(status: TaskStatus): string {
  switch (status) {
    case 'PASSED':
      return 'bg-emerald-50 border-emerald-200 text-emerald-900';
    case 'RUNNING':
      return 'bg-indigo-50 border-indigo-300 text-indigo-950';
    case 'CHECKPOINTED':
    case 'FAILOVER_RESUMING':
    case 'PAUSED_QUOTA_WAIT':
    case 'RETRYING':
      return 'bg-amber-50 border-amber-300 text-amber-950';
    case 'ESCALATED_HITL':
    case 'FAILED_FATAL':
    case 'FAILED_RETRYABLE':
      return 'bg-rose-50 border-rose-300 text-rose-950';
    default:
      return 'bg-white border-slate-200 text-slate-700';
  }
}
