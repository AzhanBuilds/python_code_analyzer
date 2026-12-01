import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  History,
  X,
  ExternalLink,
  AlertTriangle,
  Trash2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Loader2,
  FileCode2
} from 'lucide-react';
import HistoryCard from './HistoryCard';
import DeleteRecordConfirmModal from './DeleteRecordConfirmModal';
import { getHistory, getHistoryDetail, deleteHistory } from '../../services/historyApi';

export const HistoryDrawer = ({ isOpen, onClose, onLoadRecord }) => {
  const drawerContentRef = useRef(null);
  const [historyItems, setHistoryItems] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    per_page: 8,
    total_records: 0,
    total_pages: 1,
    has_next: false,
    has_prev: false,
  });
  const [loading, setLoading] = useState(false);
  const [loadingRecordId, setLoadingRecordId] = useState(null);
  const [error, setError] = useState(null);
  const [recordToDelete, setRecordToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchHistory = useCallback(async (page = 1, shouldScrollTop = false) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getHistory({ page, perPage: 8 });
      setHistoryItems(data.history || []);
      if (data.pagination) {
        setPagination(data.pagination);
      }
      if (shouldScrollTop && drawerContentRef.current) {
        drawerContentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err) {
      setError(err.message || 'Failed to load analysis history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchHistory(pagination.page);
    }
  }, [isOpen, fetchHistory, pagination.page]);

  const handleSelectRecord = async (item) => {
    setLoadingRecordId(item.id);
    try {
      const fullRecord = await getHistoryDetail(item.id);
      if (onLoadRecord) {
        onLoadRecord(fullRecord || item);
      }
      onClose();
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
      const targetPage = historyItems.length === 1 && pagination.page > 1
        ? pagination.page - 1
        : pagination.page;
      fetchHistory(targetPage);
    } catch (err) {
      alert(`Delete failed: ${err.message}`);
    } finally {
      setDeleting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-sm flex justify-end transition-opacity">
      {/* Drawer Container */}
      <div className="w-full max-w-lg bg-dark-900 border-l border-dark-700/80 shadow-2xl flex flex-col h-full animate-in slide-in-from-right duration-300">
        
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-dark-800 flex items-center justify-between bg-dark-850/90">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-950/60 border border-emerald-500/30 text-emerald-400">
              <History className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-white tracking-wide">Analysis History</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-dark-750 text-slate-300 border border-dark-700">
                  {pagination.total_records} {pagination.total_records === 1 ? 'record' : 'records'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Quickly access and reload your saved Python code analyses.
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <Link
              to="/history"
              onClick={onClose}
              title="Open full history page"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-dark-800 hover:bg-dark-750 border border-dark-700 text-xs text-slate-300 hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0"
            >
              <span>View All</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
            <button
              onClick={() => fetchHistory(pagination.page)}
              disabled={loading}
              title="Refresh list"
              className="p-1.5 rounded-md hover:bg-dark-750 text-slate-400 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-md hover:bg-dark-750 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Drawer Content */}
        <div ref={drawerContentRef} className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {loading && historyItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-400 mb-3" />
              <p className="text-xs font-mono">Loading history records...</p>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-rose-950/30 border border-rose-900/50 text-rose-300 text-xs flex flex-col gap-2">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                <span>Failed to load history</span>
              </div>
              <p className="text-slate-300">{error}</p>
              <button
                onClick={() => fetchHistory(pagination.page)}
                className="self-start mt-1 px-3 py-1 rounded bg-rose-900/60 hover:bg-rose-800 text-white font-medium transition-colors"
              >
                Retry
              </button>
            </div>
          ) : historyItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
              <div className="p-4 rounded-2xl bg-dark-800 border border-dark-750 text-slate-500 mb-3">
                <FileCode2 className="w-8 h-8" />
              </div>
              <h3 className="text-sm font-semibold text-slate-200 mb-1">No Analyses Yet</h3>
              <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
                Your saved Python code analyses will appear here once you run your first analysis.
              </p>
            </div>
          ) : (
            historyItems.map((item) => (
              <HistoryCard
                key={item.id}
                item={item}
                isDrawer={true}
                onLoad={handleSelectRecord}
                onDelete={(target) => setRecordToDelete(target)}
                isLoading={loadingRecordId === item.id}
              />
            ))
          )}
        </div>

        {/* Drawer Footer: Pagination */}
        {pagination.total_pages > 1 && (
          <div className="px-5 py-3 border-t border-dark-800 bg-dark-850/80 flex items-center justify-between text-xs font-mono">
            <span className="text-slate-400">
              Page {pagination.page} of {pagination.total_pages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => fetchHistory(pagination.page - 1, true)}
                disabled={!pagination.has_prev || loading}
                className="p-1.5 rounded-md bg-dark-800 hover:bg-dark-750 border border-dark-700 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                title="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => fetchHistory(pagination.page + 1, true)}
                disabled={!pagination.has_next || loading}
                className="p-1.5 rounded-md bg-dark-800 hover:bg-dark-750 border border-dark-700 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                title="Next page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

      </div>

      {/* Delete Confirmation Modal */}
      <DeleteRecordConfirmModal
        isOpen={Boolean(recordToDelete)}
        filename={recordToDelete?.filename}
        onClose={() => setRecordToDelete(null)}
        onConfirm={confirmDelete}
        isDeleting={deleting}
      />
    </div>
  );
};

export default HistoryDrawer;
