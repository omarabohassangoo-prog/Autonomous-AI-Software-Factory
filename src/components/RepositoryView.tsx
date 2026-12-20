import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, FileCode2, Lock, Search, X } from 'lucide-react';
import type { RepoModuleCatalogItem, RepositorySpecRecord } from '../types/factory';

interface RepoLibraryBatchSummary {
  batch: number;
  labelAr: string;
  fileCount: number;
}

interface RepoLibraryFileMeta {
  path: string;
  batch: number;
  batchLabelAr: string;
  sizeBytes: number;
  lineCount: number;
  sha256: string;
}

interface RepoLibraryCatalog {
  totalFiles: number;
  totalBytes: number;
  batches: RepoLibraryBatchSummary[];
  files: RepoLibraryFileMeta[];
}

interface RepoLibraryFileContent {
  path: string;
  content: string;
  sizeBytes: number;
  lineCount: number;
  sha256: string;
}

interface RepositoryViewProps {
  modules: RepoModuleCatalogItem[];
  repositorySpecs: RepositorySpecRecord[];
  annexBundleVersion: string;
  annexBundleSha256: string;
}

type RepoTab = 'templates' | 'annex' | 'library';
type SpecInspectorSubTab = 'contract' | 'rules';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function RepositoryView({
  modules,
  repositorySpecs,
  annexBundleVersion,
  annexBundleSha256,
}: RepositoryViewProps) {
  const [activeTab, setActiveTab] = useState<RepoTab>('templates');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | RepoModuleCatalogItem['category']>('ALL');
  const [selectedSpec, setSelectedSpec] = useState<RepositorySpecRecord | null>(null);
  const [specSubTab, setSpecSubTab] = useState<SpecInspectorSubTab>('contract');
  const [copiedBundleHash, setCopiedBundleHash] = useState(false);

  // Code library browser state (lazy-fetched from /api/repo-library)
  const [libraryCatalog, setLibraryCatalog] = useState<RepoLibraryCatalog | null>(null);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [selectedBatch, setSelectedBatch] = useState<'ALL' | number>('ALL');
  const [libraryQuery, setLibraryQuery] = useState('');
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<RepoLibraryFileContent | null>(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (activeTab !== 'library' || libraryCatalog || libraryLoading) return;
    let cancelled = false;
    setLibraryLoading(true);
    setLibraryError(null);
    fetch('/api/repo-library')
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load repository library');
        return (await res.json()) as RepoLibraryCatalog;
      })
      .then((data) => {
        if (cancelled) return;
        setLibraryCatalog(data);
        if (data.files.length > 0) {
          setSelectedFilePath(data.files[0].path);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLibraryError('تعذر تحميل فهرس مكتبة الكود الجاهزة. يرجى المحاولة مرة أخرى.');
        }
      })
      .finally(() => {
        if (!cancelled) setLibraryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, libraryCatalog, libraryLoading]);

  useEffect(() => {
    if (activeTab !== 'library' || !selectedFilePath) return;
    let cancelled = false;
    setFileLoading(true);
    setFileError(null);
    setCopiedCode(false);
    fetch(`/api/repo-library/file?path=${encodeURIComponent(selectedFilePath)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load file content');
        return (await res.json()) as RepoLibraryFileContent;
      })
      .then((data) => {
        if (!cancelled) setFileContent(data);
      })
      .catch(() => {
        if (!cancelled) {
          setFileError('تعذر قراءة محتوى هذا الملف.');
          setFileContent(null);
        }
      })
      .finally(() => {
        if (!cancelled) setFileLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, selectedFilePath]);

  const filtered =
    categoryFilter === 'ALL' ? modules : modules.filter((m) => m.category === categoryFilter);

  const filteredLibraryFiles = useMemo(() => {
    if (!libraryCatalog) return [];
    const q = libraryQuery.trim().toLowerCase();
    return libraryCatalog.files.filter((file) => {
      if (selectedBatch !== 'ALL' && file.batch !== selectedBatch) return false;
      if (q && !file.path.toLowerCase().includes(q) && !file.batchLabelAr.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [libraryCatalog, selectedBatch, libraryQuery]);

  const copyBundleHash = () => {
    void navigator.clipboard.writeText(annexBundleSha256);
    setCopiedBundleHash(true);
    setTimeout(() => setCopiedBundleHash(false), 2000);
  };

  const copyActiveCode = () => {
    if (!fileContent) return;
    void navigator.clipboard.writeText(fileContent.content);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">المخزن البرمجي وملحق المواصفات الإلزامية</h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            يجمع هذا المخزن {modules.length} حزم قوالب برمجية جاهزة وملحق المواصفات الإلزامية ({repositorySpecs.length}) المحقونة والمفحوصة تلقائياً داخل كل مشروع جديد.
          </p>
        </div>

        <button
          type="button"
          onClick={copyBundleHash}
          className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50"
        >
          <Copy className="h-3.5 w-3.5 text-indigo-700" />
          <bdi dir="ltr" className="font-code">
            {copiedBundleHash
              ? 'SHA-256 Copied'
              : `${annexBundleVersion} · ${annexBundleSha256.slice(0, 16)}...`}
          </bdi>
        </button>
      </div>

      {/* Primary Repo Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('templates')}
          className={`whitespace-nowrap rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'templates'
              ? 'bg-white text-indigo-800 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          القوالب البرمجية الجاهزة ({modules.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('annex')}
          className={`whitespace-nowrap rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'annex'
              ? 'bg-white text-indigo-800 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          ملحق المواصفات الإلزامية ({repositorySpecs.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('library')}
          className={`whitespace-nowrap rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'library'
              ? 'bg-white text-indigo-800 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          مكتبة الكود الجاهزة (TS/TSX)
          {libraryCatalog ? ` (${libraryCatalog.totalFiles})` : ''}
        </button>
      </div>

      {activeTab === 'templates' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setCategoryFilter('ALL')}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                categoryFilter === 'ALL'
                  ? 'bg-white text-indigo-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              الكل ({modules.length})
            </button>
            {modules.map((m) => (
              <button
                key={m.moduleKey}
                type="button"
                onClick={() => setCategoryFilter(m.category)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  categoryFilter === m.category
                    ? 'bg-white text-indigo-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m.categoryLabelAr}
              </button>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((mod) => (
              <div key={mod.moduleKey} className="flex flex-col justify-between border border-slate-200 bg-white p-5">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-indigo-700">{mod.categoryLabelAr}</p>
                      <h3 className="mt-0.5 text-base font-bold text-slate-900">{mod.displayNameAr}</h3>
                    </div>
                    <span className="shrink-0 font-code text-xs text-slate-500">v{mod.version}</span>
                  </div>

                  <p className="text-sm leading-6 text-slate-600">{mod.descriptionAr}</p>

                  <div className="space-y-1 border-t border-slate-100 pt-3">
                    <p className="text-xs font-semibold text-slate-700">الصفحات والمكونات المضمّنة:</p>
                    <p className="text-xs leading-6 text-slate-600">{mod.pagesAr.join(' · ')}</p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <bdi dir="ltr" className="font-code text-[11px]">
                    {mod.placeholders.join(' ')}
                  </bdi>
                  <span className="font-medium text-emerald-700">
                    {mod.rtlCompliant ? 'متوافق RTL' : 'يحتاج مراجعة'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'annex' && (
        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {repositorySpecs.map((spec) => (
              <div
                key={spec.specCode}
                className="flex flex-col justify-between border border-slate-200 bg-white p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-indigo-700 tabular-nums">
                        {String(spec.sortOrder).padStart(2, '0')} ·{' '}
                        <bdi dir="ltr" className="font-code">v{spec.version}</bdi>
                      </p>
                      <h3 className="mt-1 text-sm font-bold leading-6 text-slate-900">
                        {spec.titleAr}
                      </h3>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-emerald-700">
                      <Lock className="h-3 w-3" />
                      <span>إلزامية</span>
                    </span>
                  </div>

                  <p className="text-xs leading-6 text-slate-600">{spec.summaryAr}</p>

                  <div className="space-y-1 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                    <p className="font-medium text-slate-700">الوكلاء المالكون للمواصفة:</p>
                    <p className="font-code text-[10px] leading-5 text-slate-500">
                      {spec.owningAgents.join(' · ')}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <bdi dir="ltr" className="truncate font-code text-[10px] text-slate-500">
                    {spec.specSha256.slice(0, 20)}...
                  </bdi>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSpec(spec);
                      setSpecSubTab('contract');
                    }}
                    className="shrink-0 whitespace-nowrap text-xs font-semibold text-indigo-700 hover:underline"
                  >
                    فحص العقد والقواعد
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'library' && (
        <div className="space-y-4">
          {libraryLoading && (
            <div className="border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              جارٍ تحميل فهرس مكتبة الكود الجاهزة...
            </div>
          )}

          {libraryError && (
            <div className="border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
              {libraryError}
            </div>
          )}

          {libraryCatalog && (
            <>
              <div className="flex flex-col gap-3 border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setSelectedBatch('ALL')}
                    className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      selectedBatch === 'ALL'
                        ? 'bg-white text-indigo-800 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    الكل ({libraryCatalog.totalFiles})
                  </button>
                  {libraryCatalog.batches.map((batch) => (
                    <button
                      key={batch.batch}
                      type="button"
                      onClick={() => setSelectedBatch(batch.batch)}
                      className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                        selectedBatch === batch.batch
                          ? 'bg-white text-indigo-800 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      الدفعة {batch.batch} ({batch.fileCount})
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  <span className="shrink-0 text-xs text-slate-500 tabular-nums">
                    الحجم الكلي: {formatBytes(libraryCatalog.totalBytes)}
                  </span>
                  <div className="relative w-full sm:w-56">
                    <Search className="pointer-events-none absolute top-1/2 start-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={libraryQuery}
                      onChange={(e) => setLibraryQuery(e.target.value)}
                      placeholder="ابحث بمسار الملف..."
                      className="w-full rounded-md border border-slate-200 bg-white py-1.5 ps-8 pe-3 text-xs text-slate-900 outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-12">
                {/* File Tree Sidebar */}
                <aside className="flex max-h-[620px] flex-col border border-slate-200 bg-white lg:col-span-4">
                  <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700">
                    <span>الملفات المصدرية ({filteredLibraryFiles.length})</span>
                    <span className="font-code text-[10px] text-slate-500">template-library/</span>
                  </div>
                  <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
                    {filteredLibraryFiles.length === 0 ? (
                      <p className="p-6 text-center text-xs text-slate-500">
                        لا توجد ملفات مطابقة لخيار البحث.
                      </p>
                    ) : (
                      filteredLibraryFiles.map((file) => {
                        const isSelected = selectedFilePath === file.path;
                        return (
                          <button
                            key={file.path}
                            type="button"
                            onClick={() => setSelectedFilePath(file.path)}
                            className={`flex w-full items-start gap-2.5 px-3.5 py-2.5 text-start transition-colors ${
                              isSelected
                                ? 'bg-indigo-50 text-indigo-900'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <FileCode2
                              className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                                isSelected ? 'text-indigo-700' : 'text-slate-400'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <p
                                dir="ltr"
                                className="truncate text-end font-code text-[11px] font-medium"
                              >
                                {file.path}
                              </p>
                              <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-slate-500 tabular-nums">
                                <span>الدفعة {file.batch}</span>
                                <span>
                                  {file.lineCount} سطر · {formatBytes(file.sizeBytes)}
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </aside>

                {/* Live Code Viewer */}
                <section className="flex max-h-[620px] min-h-[380px] flex-col border border-slate-200 bg-white lg:col-span-8">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                    <div className="min-w-0">
                      <p dir="ltr" className="truncate font-code text-xs font-semibold text-slate-900">
                        {selectedFilePath ?? 'اختر ملفًا للمعاينة'}
                      </p>
                      {fileContent && (
                        <p className="mt-0.5 text-[10px] text-slate-500 tabular-nums">
                          {fileContent.lineCount} سطر · {formatBytes(fileContent.sizeBytes)} ·{' '}
                          <bdi dir="ltr" className="font-code">
                            {fileContent.sha256.slice(0, 18)}...
                          </bdi>
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={copyActiveCode}
                      disabled={!fileContent}
                      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-indigo-700" />
                          <span>نسخ الكود</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex-1 overflow-auto bg-slate-950 p-4">
                    {fileLoading && (
                      <p className="text-center text-xs text-slate-400">جارٍ قراءة الملف...</p>
                    )}
                    {!fileLoading && fileError && (
                      <p className="text-center text-xs text-red-400">{fileError}</p>
                    )}
                    {!fileLoading && !fileError && fileContent && (
                      <pre
                        dir="ltr"
                        className="font-code whitespace-pre text-start text-xs leading-6 text-slate-100"
                      >
                        {fileContent.content}
                      </pre>
                    )}
                    {!fileLoading && !fileError && !fileContent && (
                      <p className="text-center text-xs text-slate-400">
                        اختر ملفًا من القائمة الجانبية لعرض الكود المصدري الكامل.
                      </p>
                    )}
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      )}

      {/* Spec Contract & Gate Rules Inspector Drawer/Modal */}
      {selectedSpec && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <div className="min-w-0">
                <p className="font-code text-xs font-medium text-indigo-700">
                  {selectedSpec.specCode} · v{selectedSpec.version}
                </p>
                <h3 className="mt-0.5 text-base font-bold text-slate-900">
                  {selectedSpec.titleAr}
                </h3>
                <p className="mt-0.5 font-code text-[11px] text-slate-500">
                  {selectedSpec.specSha256}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSpec(null)}
                aria-label="إغلاق المعاينة"
                className="shrink-0 rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 border-b border-slate-200 bg-slate-50 px-6 py-2">
              <button
                type="button"
                onClick={() => setSpecSubTab('contract')}
                className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold ${
                  specSubTab === 'contract'
                    ? 'bg-white text-indigo-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                العقد البرمجي JSON
              </button>
              <button
                type="button"
                onClick={() => setSpecSubTab('rules')}
                className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold ${
                  specSubTab === 'rules'
                    ? 'bg-white text-indigo-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                قواعد التحقق الآلي ({selectedSpec.validationRules.length})
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {specSubTab === 'contract' ? (
                <pre className="font-code overflow-x-auto bg-slate-950 p-4 text-xs leading-6 text-slate-100">
                  {JSON.stringify(selectedSpec.contractJson, null, 2)}
                </pre>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm leading-7 text-slate-700">{selectedSpec.summaryAr}</p>
                  <div className="divide-y divide-slate-200 border border-slate-200">
                    {selectedSpec.validationRules.map((rule, idx) => (
                      <div key={rule} className="flex items-center justify-between gap-4 px-4 py-3 text-xs">
                        <span className="font-medium text-slate-600 tabular-nums">
                          قاعدة {String(idx + 1).padStart(2, '0')}
                        </span>
                        <bdi dir="ltr" className="font-code font-medium text-slate-900">
                          {rule}
                        </bdi>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
