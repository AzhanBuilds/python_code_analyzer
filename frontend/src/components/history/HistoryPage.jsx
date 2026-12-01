import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  History,
  ArrowLeft,
  RefreshCw,
  Loader2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  Trash2,
  Search,
  X,
  SlidersHorizontal,
  ArrowUpDown,
  ShieldCheck,
} from 'lucide-react';
import AppHeader from '../layout/AppHeader';
import HistoryCard from './HistoryCard';
import DeleteRecordConfirmModal from './DeleteRecordConfirmModal';
import { getHistory, getHistoryDetail, deleteHistory } from '../../services/historyApi';

const SORT_OPTIONS = [
  { value: 'newest',     label: 'Newest first' },
  { value: 'oldest',     label: 'Oldest first' },
  { value: 'score_desc', label: 'Score: high → low' },
  { value: 'score_asc',  label: 'Score: low → high' },
];

const QUALITY_FILTERS = [
  { value: '',              label: 'All ratings' },
  { value: 'excellent',     label: 'Excellent (≥90)' },
  { value: 'good',          label: 'Good (75–89)' },
  { value: 'needs_improvement', label: 'Needs Improvement (<75)' },
];

const PER_PAGE = 8;

export const HistoryPage = () => {
  const navigate = useNavigate();

  // Filter / sort state
  const [searchQuery, setSearchQuery]   = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [category, setCategory]         = useState('');
  const [sort, setSort]                 = useState('newest');

  // Pagination & data
  const [historyItems, setHistoryItems] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    per_page: PER_PAGE,
    total_records: 0,
    total_pages: 1,
    has_next: false,
    has_prev: false,
  });
  const [loading, setLoading]           = useState(false);
  const [loadingRecordId, setLoadingRecordId] = useState(null);
  const [error, setError]               = useState(null);
  const [recordToDelete, setRecordToDelete] = useState(null);
  const [deleting, setDeleting]         = useState(false);

  // Debounce search input
  const debounceTimer = useRef(null);
  const handleSearchChange = (val) => {
    setSearchQuery(val);
    clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      setDebouncedQuery(val);
    }, 350);
  };

  // Reset to page 1 when filters/sort change
  const [currentPage, setCurrentPage] = useState(1);
  useEffect(() => { setCurrentPage(1); }, [debouncedQuery, category, sort]);

  const fetchHistory = useCallback(async (page = 1, scrollTop = false) => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, perPage: PER_PAGE, sort };
      if (category) params.category = category;
      if (debouncedQuery.trim()) params.search = debouncedQuery.trim();
      const data = await getHistory(params);
      setHistoryItems(data.history || []);
      if (data.pagination) setPagination(data.pagination);
      if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message || 'Failed to load analysis history.');
    } finally {
      setLoading(false);
    }
  }, [sort, category, debouncedQuery]);

  useEffect(() => {
    fetchHistory(currentPage);
  }, [fetchHistory, currentPage]);

  const goToPage = (page, scrollTop = true) => {
    setCurrentPage(page);
    if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoadRecord = async (item) => {
    setLoadingRecordId(item.id);
    try {
      const fullRecord = await getHistoryDetail(item.id);
      navigate('/', { state: { loadRecord: fullRecord || item } });
    } catch (err) {
      alert(`Could not load record: ${err.message}`);
    } finally {
      setLoadingRecordId(null);
    }
  };

  const confirmDelete = async () => {
    if (!recordToDelete) return;
    setDeleting(true);
    try {
      await deleteHistory(recordToDelete.id);
      setRecordToDelete(null);
      const targetPage =
        historyItems.length === 1 && pagination.page > 1
          ? pagination.page - 1
          : pagination.page;
      fetchHistory(targetPage);
    } catch (err) {
      alert(`Delete failed: ${err.message}`);
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveFilters = !!category || !!debouncedQuery;
  const isControlsDisabled = pagination.total_records === 0 && !hasActiveFilters;

  // Escape key listener for delete confirmation modal
  useEffect(() => {
    if (!recordToDelete) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !deleting) {
        setRecordToDelete(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [recordToDelete, deleting]);

  return (
    <div className="min-h-screen flex flex-col bg-dark-950 text-slate-100 font-sans dark:selection:bg-emerald-500/30 dark:selection:text-emerald-200 selection:bg-teal-700 selection:text-white">
      <AppHeader backendReady={true} />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <Link
              to="/analyzer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-emerald-400 transition-colors mb-2 group"
            >
              <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
              <span>Back to Code Analyzer</span>
            </Link>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-white">Analysis History</h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                {pagination.total_records} {pagination.total_records === 1 ? 'Record' : 'Records'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              View and manage your saved Python code analyses, quality scores, and reports.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchHistory(currentPage)}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-dark-850 hover:bg-dark-800 border border-dark-700/80 text-xs font-medium text-slate-300 hover:text-white transition-all cursor-pointer disabled:opacity-50 shadow-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
              <span>Refresh</span>
            </button>
            <Link
              to="/analyzer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-all shadow-md shadow-emerald-950/40"
            >
              <span>New Analysis</span>
            </Link>
          </div>
        </div>

        {/* Filter / Search Bar */}
        <div className="flex flex-col sm:flex-row gap-2.5 mb-6">
          {/* Filename search */}
          <div className="relative flex-1">
            <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none transition-colors ${isControlsDisabled ? 'text-slate-600' : 'text-slate-500'}`} />
            <input
              type="text"
              placeholder="Search by filename…"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              disabled={isControlsDisabled}
              aria-label="Search by filename"
              className={`w-full pl-8 pr-8 py-2 rounded-xl bg-dark-850 border border-dark-700/80 text-xs transition-all ${
                isControlsDisabled
                  ? 'opacity-50 cursor-not-allowed text-slate-500 placeholder-slate-600 bg-dark-900/40 border-dark-800'
                  : 'text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/20'
              }`}
            />
            {searchQuery && !isControlsDisabled && (
              <button
                type="button"
                onClick={() => { setSearchQuery(''); setDebouncedQuery(''); }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quality rating filter */}
          <div className="relative">
            <SlidersHorizontal className={`absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none transition-colors ${isControlsDisabled ? 'text-slate-600' : 'text-slate-500'}`} />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={isControlsDisabled}
              aria-label="Filter by quality rating"
              className={`appearance-none pl-8 pr-8 py-2 rounded-xl bg-dark-850 border border-dark-700/80 text-xs transition-all min-w-[170px] ${
                isControlsDisabled
                  ? 'opacity-50 cursor-not-allowed text-slate-500 bg-dark-900/40 border-dark-800'
                  : 'text-slate-200 focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/20 cursor-pointer'
              }`}
            >
              {QUALITY_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </select>
          </div>

          {/* Sort */}
          <div className="relative">
            <ArrowUpDown className={`absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none transition-colors ${isControlsDisabled ? 'text-slate-600' : 'text-slate-500'}`} />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              disabled={isControlsDisabled}
              aria-label="Sort analyses"
              className={`appearance-none pl-8 pr-8 py-2 rounded-xl bg-dark-850 border border-dark-700/80 text-xs transition-all min-w-[170px] ${
                isControlsDisabled
                  ? 'opacity-50 cursor-not-allowed text-slate-500 bg-dark-900/40 border-dark-800'
                  : 'text-slate-200 focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/20 cursor-pointer'
              }`}
            >
              {SORT_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>

          {/* Clear filters */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => { setCategory(''); setSearchQuery(''); setDebouncedQuery(''); }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-rose-400 border border-dark-700/80 hover:border-rose-500/30 bg-dark-850 transition-all cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {/* Content */}
        {loading && historyItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-slate-400">
            <Loader2 className="w-9 h-9 animate-spin text-emerald-400 mb-3" />
            <p className="text-xs font-mono">Loading analysis records…</p>
          </div>
        ) : error ? (
          <div className="p-5 rounded-2xl bg-rose-950/30 border border-rose-900/50 text-rose-300 text-xs flex flex-col gap-2">
            <div className="flex items-center gap-2 font-semibold text-sm">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <span>Failed to load history</span>
            </div>
            <p className="text-slate-300">{error}</p>
            <button
              onClick={() => fetchHistory(currentPage)}
              className="self-start mt-2 px-3.5 py-1.5 rounded-lg bg-rose-900/60 hover:bg-rose-800 text-white font-medium transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : historyItems.length === 0 ? (
          <div className="rounded-2xl border border-dark-800 bg-dark-900/50 p-12 text-center max-w-lg mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-dark-800 border border-dark-750 text-slate-400 flex items-center justify-center mx-auto mb-4">
              <FileCode2 className="w-6 h-6" />
            </div>
            {hasActiveFilters ? (
              <>
                <h2 className="text-base font-bold text-white mb-1">No Records Match</h2>
                <p className="text-xs text-slate-400 leading-relaxed mb-6">
                  No analysis records match your current search or filter criteria.
                </p>
                <button
                  onClick={() => { setCategory(''); setSearchQuery(''); setDebouncedQuery(''); }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-dark-800 hover:bg-dark-700 text-xs font-semibold text-slate-300 transition-all border border-dark-700"
                >
                  Clear filters
                </button>
              </>
            ) : (
              <>
                <h2 className="text-base font-bold text-white mb-1">No Analyses Yet</h2>
                <p className="text-xs text-slate-400 leading-relaxed mb-6">
                  Your saved Python code analyses will appear here. Go to the code editor to run your first analysis.
                </p>
                <Link
                  to="/analyzer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-all shadow-md shadow-emerald-950/40"
                >
                  Go to Code Editor
                </Link>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {/* Loading overlay on top of existing items */}
            {loading && (
              <div className="flex items-center gap-2 text-xs font-mono text-slate-400 mb-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                <span>Refreshing…</span>
              </div>
            )}
            {historyItems.map((item) => (
              <HistoryCard
                key={item.id}
                item={item}
                onLoad={handleLoadRecord}
                onDelete={(target) => setRecordToDelete(target)}
                isLoading={loadingRecordId === item.id}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {pagination.total_pages > 1 && (
          <div className="flex items-center justify-between border-t border-dark-800/80 pt-6 mt-8 text-xs font-mono">
            <span className="text-slate-400">
              Page {pagination.page} of {pagination.total_pages} &bull; {pagination.total_records} total
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => goToPage(1)}
                disabled={!pagination.has_prev || loading}
                className="px-2 py-1.5 rounded-lg bg-dark-850 hover:bg-dark-800 border border-dark-700 text-slate-400 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                title="First page"
              >
                «
              </button>
              <button
                onClick={() => goToPage(pagination.page - 1)}
                disabled={!pagination.has_prev || loading}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-dark-850 hover:bg-dark-800 border border-dark-700 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>

              {/* Page number pills */}
              {Array.from({ length: pagination.total_pages }, (_, i) => i + 1)
                .filter((p) => {
                  const cur = pagination.page;
                  return p === 1 || p === pagination.total_pages || Math.abs(p - cur) <= 1;
                })
                .reduce((acc, p, i, arr) => {
                  if (i > 0 && arr[i - 1] !== p - 1) acc.push('…');
                  acc.push(p);
                  return acc;
                }, [])
                .map((item, i) =>
                  item === '…' ? (
                    <span key={`ellipsis-${i}`} className="px-1 text-slate-500">…</span>
                  ) : (
                    <button
                      key={item}
                      onClick={() => goToPage(item)}
                      disabled={loading}
                      className={`w-7 h-7 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                        item === pagination.page
                          ? 'bg-emerald-600 border-emerald-500 text-white'
                          : 'bg-dark-850 hover:bg-dark-800 border-dark-700 text-slate-300 hover:text-white'
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}

              <button
                onClick={() => goToPage(pagination.page + 1)}
                disabled={!pagination.has_next || loading}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-dark-850 hover:bg-dark-800 border border-dark-700 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => goToPage(pagination.total_pages)}
                disabled={!pagination.has_next || loading}
                className="px-2 py-1.5 rounded-lg bg-dark-850 hover:bg-dark-800 border border-dark-700 text-slate-400 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                title="Last page"
              >
                »
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Delete Confirmation Modal */}
      <DeleteRecordConfirmModal
        isOpen={Boolean(recordToDelete)}
        filename={recordToDelete?.filename}
        onClose={() => setRecordToDelete(null)}
        onConfirm={confirmDelete}
        isDeleting={deleting}
      />

      {/* Footer */}
      <footer className="mt-auto border-t border-dark-800/80 bg-dark-900/60 py-3.5 px-4 text-center text-xs text-slate-400 font-mono">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Python Code Analyzer • v1.0</span>
          <span className="inline-flex items-center gap-1.5 text-emerald-400/80">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
            <span>Static Analysis • No Code Execution</span>
          </span>
        </div>
      </footer>
    </div>
  );
};

export default HistoryPage;
