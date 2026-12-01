import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Code2,
  History,
  FileCode2,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  Loader2,
  Award,
  Sparkles,
  BarChart3,
  TrendingUp,
  FolderOpen,
  ShieldCheck,
  AlertCircle,
  Filter,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Check
} from 'lucide-react';
import AppHeader from '../layout/AppHeader';
import { useAuth } from '../../context/AuthContext';
import { getDashboardStats } from '../../services/dashboardApi';
import { getHistoryDetail } from '../../services/historyApi';
import { formatHistoryDate } from '../history/HistoryCard';
import QualityTrendChart from './QualityTrendChart';

/**
 * Dynamic singular/plural grammar helper.
 */
export const pluralize = (count, singular, plural = `${singular}s`) => {
  return `${count} ${count === 1 ? singular : plural}`;
};

/**
 * Formats recent analysis date and time with uppercase AM or PM.
 * E.g. "12 Nov 2026, 03:36 PM"
 */
export const formatRecentAnalysisDate = (isoString) => {
  if (!isoString) return 'Unknown date';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    const day = d.getDate();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[d.getMonth()];
    const year = d.getFullYear();
    let hours = d.getHours();
    const minutes = d.getMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours.toString().padStart(2, '0') : '12';
    return `${day} ${month} ${year}, ${hours}:${minutes} ${ampm}`;
  } catch {
    return isoString;
  }
};

/**
 * Dynamic quality rating label resolver for recent analyses.
 */
export const getRecentAnalysisRating = (item) => {
  if (!item) return null;
  if (item.quality_rating && item.quality_rating !== 'Unavailable') {
    if (item.quality_rating.toLowerCase().includes('need')) {
      return 'Needs Improvement';
    }
    return item.quality_rating;
  }
  if (typeof item.quality_score === 'number') {
    if (item.quality_score >= 90) return 'Excellent';
    if (item.quality_score >= 75) return 'Good';
    if (item.quality_score >= 60) return 'Needs Improvement';
    return 'Poor';
  }
  return null;
};

/**
 * Color styling for quality rating badges preserving existing thresholds.
 */
export const getRatingBadgeBg = (rating, score) => {
  const r = (rating || '').toLowerCase();
  if (r === 'excellent' || (typeof score === 'number' && score >= 90)) {
    return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
  }
  if (r === 'good' || (typeof score === 'number' && score >= 75)) {
    return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
  }
  if (r.includes('need') || r === 'poor' || (typeof score === 'number' && score < 75)) {
    return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
  }
  return 'bg-slate-800 text-slate-300 border-slate-700';
};

export const UserDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [loadingRecordId, setLoadingRecordId] = useState(null);

  // Interactive filter & sort states
  const [selectedCategory, setSelectedCategory] = useState(null); // 'excellent' | 'good' | 'needs_improvement' | 'syntax_errors' | null
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'oldest' | 'score_desc' | 'score_asc' | 'filename_asc'
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;

  const recentAnalysesRef = useRef(null);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getDashboardStats();
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load user dashboard statistics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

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

  const getScoreColor = (score) => {
    if (score === null || score === undefined) return 'text-slate-400';
    if (score >= 85) return 'text-emerald-400';
    if (score >= 65) return 'text-amber-400';
    return 'text-rose-400';
  };

  const getScoreBg = (score) => {
    if (score === null || score === undefined) return 'bg-slate-800 text-slate-300 border-slate-700';
    if (score >= 85) return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    if (score >= 65) return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
    return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
  };

  const getQualityRatingLabel = (score) => {
    if (score === null || score === undefined) return 'No scores';
    if (score >= 90) return 'Excellent';
    if (score >= 75) return 'Good';
    if (score >= 60) return 'Needs Improvement';
    return 'Poor';
  };

  const stats = data?.stats || {
    total_analyses: 0,
    average_score: null,
    valid_analyses: 0,
    syntax_errors: 0,
    rating_distribution: { excellent: 0, good: 0, needs_improvement: 0, poor: 0 },
  };

  const rawRecentActivity = data?.recent_activity || [];
  const qualityTrend = (data?.quality_trend && data.quality_trend.length > 0)
    ? data.quality_trend
    : rawRecentActivity
        .filter((r) => typeof r.quality_score === 'number' && !isNaN(r.quality_score))
        .map((r) => ({
          id: r.id,
          score: r.quality_score,
          created_at: r.created_at,
          filename: r.filename,
          quality_rating: r.quality_rating,
        }))
        .reverse();

  const total = stats.total_analyses || 0;
  const validPercent = total > 0 ? Math.round((stats.valid_analyses / total) * 100) : 0;

  const excellentCount = stats.rating_distribution?.excellent || 0;
  const goodCount = stats.rating_distribution?.good || 0;
  const needsImprovementCount = stats.rating_distribution?.needs_improvement || 0;
  const syntaxErrorCount = stats.syntax_errors || 0;

  const excellentPct = total > 0 ? Math.round((excellentCount / total) * 100) : 0;
  const goodPct = total > 0 ? Math.round((goodCount / total) * 100) : 0;
  const needsImprovementPct = total > 0 ? Math.round((needsImprovementCount / total) * 100) : 0;
  const syntaxErrorPct = total > 0 ? Math.round((syntaxErrorCount / total) * 100) : 0;

  // Toggle category filter and scroll down to Recent Analyses
  const handleCategoryClick = (categoryKey) => {
    setSelectedCategory((prev) => (prev === categoryKey ? null : categoryKey));
    setCurrentPage(1);

    // Smooth scroll down to Recent Analyses section
    if (recentAnalysesRef.current && typeof recentAnalysesRef.current.scrollIntoView === 'function') {
      recentAnalysesRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Filter recent activities based on selected category
  const filteredActivities = useMemo(() => {
    if (!selectedCategory) return rawRecentActivity;

    return rawRecentActivity.filter((item) => {
      const score = item.quality_score;
      const rating = (item.quality_rating || '').toLowerCase();
      const status = item.status || '';

      if (selectedCategory === 'excellent') {
        return (typeof score === 'number' && score >= 90) || rating === 'excellent';
      }
      if (selectedCategory === 'good') {
        return (typeof score === 'number' && score >= 75 && score < 90) || rating === 'good';
      }
      if (selectedCategory === 'needs_improvement') {
        return (
          (typeof score === 'number' && score < 75) ||
          rating.includes('need') ||
          rating === 'poor'
        );
      }
      if (selectedCategory === 'syntax_errors') {
        return status === 'syntax_error' || score === null || score === undefined;
      }
      return true;
    });
  }, [rawRecentActivity, selectedCategory]);

  // Sort activities
  const sortedActivities = useMemo(() => {
    const list = [...filteredActivities];
    list.sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      }
      if (sortBy === 'oldest') {
        return new Date(a.created_at || 0) - new Date(b.created_at || 0);
      }
      if (sortBy === 'score_desc') {
        const valA = typeof a.quality_score === 'number' ? a.quality_score : -1;
        const valB = typeof b.quality_score === 'number' ? b.quality_score : -1;
        return valB - valA;
      }
      if (sortBy === 'score_asc') {
        const valA = typeof a.quality_score === 'number' ? a.quality_score : 999;
        const valB = typeof b.quality_score === 'number' ? b.quality_score : 999;
        return valA - valB;
      }
      if (sortBy === 'filename_asc') {
        return (a.filename || 'untitled.py').localeCompare(b.filename || 'untitled.py');
      }
      return 0;
    });
    return list;
  }, [filteredActivities, sortBy]);

  // Pagination calculations
  const totalPages = Math.max(1, Math.ceil(sortedActivities.length / pageSize));
  const paginatedActivities = useMemo(() => {
    const startIdx = (currentPage - 1) * pageSize;
    return sortedActivities.slice(startIdx, startIdx + pageSize);
  }, [sortedActivities, currentPage, pageSize]);

  const handleSortChange = (e) => {
    setSortBy(e.target.value);
    setCurrentPage(1);
  };

  const getCategoryLabel = (key) => {
    switch (key) {
      case 'excellent':
        return 'Excellent (≥90)';
      case 'good':
        return 'Good (75–89)';
      case 'needs_improvement':
        return 'Needs Improvement (<75)';
      case 'syntax_errors':
        return 'Syntax Errors';
      default:
        return 'All';
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-dark-950 text-slate-100 font-sans dark:selection:bg-emerald-500/30 dark:selection:text-emerald-200 selection:bg-teal-700 selection:text-white">
      <AppHeader backendReady={true} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Dashboard Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <LayoutDashboard className="w-4 h-4" />
              </span>
              <span className="text-xs font-mono uppercase tracking-wider text-emerald-400 font-semibold">
                Developer Console
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Welcome back, {user?.display_name || 'Developer'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Here&apos;s an overview of your Python code quality and analysis activity.
            </p>
          </div>

          <div className="flex items-center flex-wrap gap-2.5 sm:gap-3">
            <button
              onClick={fetchStats}
              disabled={loading}
              title="Refresh dashboard metrics"
              aria-label="Refresh dashboard metrics"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-dark-850 hover:bg-dark-800 border border-dark-700/80 text-xs font-medium text-slate-300 hover:text-white transition-all cursor-pointer disabled:opacity-50 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
              <span>Refresh</span>
            </button>

            <Link
              to="/history"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-dark-850 hover:bg-dark-800 border border-dark-700/80 text-xs font-medium text-slate-300 hover:text-emerald-400 transition-all shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
            >
              <History className="w-3.5 h-3.5 text-emerald-400" />
              <span>View History</span>
            </Link>

            <Link
              to="/analyzer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-xs font-semibold text-white transition-all shadow-md shadow-emerald-950/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Analyze Code</span>
            </Link>
          </div>
        </div>

        {/* Error Alert State */}
        {error && (
          <div
            role="alert"
            className="mb-8 p-4 sm:p-5 rounded-2xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg animate-in fade-in duration-200"
          >
            <div className="flex items-start sm:items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5 sm:mt-0" />
              <div>
                <p className="font-semibold text-white">Failed to load dashboard data</p>
                <p className="text-rose-200/90 mt-0.5">{error}</p>
              </div>
            </div>
            <button
              onClick={fetchStats}
              disabled={loading}
              className="self-start sm:self-auto px-4 py-1.5 rounded-xl bg-rose-900/60 hover:bg-rose-800 text-white font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading Skeleton State */}
        {loading && !data && (
          <div className="space-y-8 animate-pulse" aria-busy="true" aria-label="Loading dashboard metrics">
            {/* KPI Cards Skeletons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="p-5 rounded-2xl bg-dark-900/80 border border-dark-750/70 h-32 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <div className="h-3 w-24 bg-dark-800 rounded" />
                    <div className="w-8 h-8 rounded-xl bg-dark-800" />
                  </div>
                  <div>
                    <div className="h-8 w-16 bg-dark-800 rounded mb-1.5" />
                    <div className="h-2.5 w-32 bg-dark-800/80 rounded" />
                  </div>
                </div>
              ))}
            </div>

            {/* Charts Row Skeleton */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="h-64 rounded-2xl bg-dark-900/80 border border-dark-750/70 p-6 flex flex-col justify-between">
                <div className="h-4 w-44 bg-dark-800 rounded" />
                <div className="h-4 w-full bg-dark-800 rounded-full my-auto" />
                <div className="h-3 w-3/4 bg-dark-800 rounded" />
              </div>
              <div className="h-64 rounded-2xl bg-dark-900/80 border border-dark-750/70 p-6 flex flex-col justify-between">
                <div className="h-4 w-36 bg-dark-800 rounded" />
                <div className="h-32 w-full bg-dark-800/50 rounded-xl my-auto" />
                <div className="h-3 w-1/2 bg-dark-800 rounded" />
              </div>
            </div>

            {/* Recent Activity Skeleton */}
            <div className="space-y-3">
              <div className="h-5 w-36 bg-dark-800 rounded" />
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 rounded-2xl bg-dark-900/80 border border-dark-750/70 p-4" />
              ))}
            </div>
          </div>
        )}

        {/* Dashboard Content */}
        {data && (
          <div className="space-y-8 animate-in fade-in duration-200">
            {/* KPI Cards Row with Subtle Hover Animation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {/* Card 1: Total Analyses */}
              <div className="p-5 rounded-2xl bg-dark-900 border border-dark-750/80 shadow-sm relative overflow-hidden group hover:border-emerald-500/30 hover:shadow-lg hover:shadow-emerald-950/20 hover:-translate-y-1 transition-all duration-300 ease-out">
                <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-500/0 to-transparent group-hover:via-emerald-500/40 transition-all duration-500 pointer-events-none" />
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-medium text-slate-400">Total Analyses</span>
                  <div className="p-2.5 rounded-xl bg-dark-850 text-emerald-400 border border-dark-700/80 shadow-sm group-hover:scale-110 group-hover:text-emerald-300 group-hover:border-emerald-500/40 transition-all duration-300 ease-out">
                    <FileCode2 className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-bold tracking-tight text-white font-sans">
                    {stats.total_analyses}
                  </span>
                  <span className="text-xs text-slate-400 font-mono">
                    {stats.total_analyses === 1 ? 'analysis' : 'analyses'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Analyses completed
                </p>
              </div>

              {/* Card 2: Average Quality */}
              <div className="p-5 rounded-2xl bg-dark-900 border border-dark-750/80 shadow-sm relative overflow-hidden group hover:border-emerald-500/30 hover:shadow-lg hover:shadow-emerald-950/20 hover:-translate-y-1 transition-all duration-300 ease-out">
                <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-500/0 to-transparent group-hover:via-emerald-500/40 transition-all duration-500 pointer-events-none" />
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-medium text-slate-400">Average Quality</span>
                  <div className="p-2.5 rounded-xl bg-dark-850 text-emerald-400 border border-dark-700/80 shadow-sm group-hover:scale-110 group-hover:text-emerald-300 group-hover:border-emerald-500/40 transition-all duration-300 ease-out">
                    <Award className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className={`text-3xl font-bold tracking-tight font-sans ${getScoreColor(stats.average_score)}`}>
                    {stats.average_score !== null && stats.average_score !== undefined ? `${stats.average_score}` : 'N/A'}
                  </span>
                  {stats.average_score !== null && stats.average_score !== undefined && (
                    <span className="text-xs text-slate-400 font-mono">/ 100</span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  <span className={`font-medium ${getScoreColor(stats.average_score)}`}>
                    {getQualityRatingLabel(stats.average_score)}
                  </span>
                </p>
              </div>

              {/* Card 3: Syntax Health */}
              <div className="p-5 rounded-2xl bg-dark-900 border border-dark-750/80 shadow-sm relative overflow-hidden group hover:border-emerald-500/30 hover:shadow-lg hover:shadow-emerald-950/20 hover:-translate-y-1 transition-all duration-300 ease-out">
                <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-500/0 to-transparent group-hover:via-emerald-500/40 transition-all duration-500 pointer-events-none" />
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-medium text-slate-400">Syntax Health</span>
                  <div className="p-2.5 rounded-xl bg-dark-850 text-emerald-400 border border-dark-700/80 shadow-sm group-hover:scale-110 group-hover:text-emerald-300 group-hover:border-emerald-500/40 transition-all duration-300 ease-out">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-bold tracking-tight text-white font-sans">
                    {total > 0 ? `${validPercent}%` : 'N/A'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  {total > 0
                    ? `${stats.valid_analyses} valid syntax ${stats.valid_analyses === 1 ? 'check' : 'checks'}`
                    : '0 valid syntax checks'}
                </p>
              </div>

              {/* Card 4: Quality Distribution */}
              <div className="p-5 rounded-2xl bg-dark-900 border border-dark-750/80 shadow-sm relative overflow-hidden group hover:border-emerald-500/30 hover:shadow-lg hover:shadow-emerald-950/20 hover:-translate-y-1 transition-all duration-300 ease-out">
                <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-500/0 to-transparent group-hover:via-emerald-500/40 transition-all duration-500 pointer-events-none" />
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-medium text-slate-400">Quality Distribution</span>
                  <div className="p-2.5 rounded-xl bg-dark-850 text-emerald-400 border border-dark-700/80 shadow-sm group-hover:scale-110 group-hover:text-emerald-300 group-hover:border-emerald-500/40 transition-all duration-300 ease-out">
                    <Sparkles className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-bold tracking-tight text-emerald-400 font-sans">
                    {total > 0 ? excellentCount : 'N/A'}
                  </span>
                  {total > 0 && (
                    <span className="text-xs text-slate-400 font-mono">Excellent</span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  {total > 0
                    ? `${goodCount} Good · ${needsImprovementCount} Needs Improvement`
                    : 'No quality ratings yet'}
                </p>
              </div>
            </div>

            {/* Quality Distribution & Quality Trend Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Section 5: Quality Rating Distribution with Clickable Filter Categories */}
              <div className="p-5 sm:p-6 rounded-2xl bg-dark-900 border border-dark-750/80 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
                    <div>
                      <div className="flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-emerald-400" />
                        <h2 className="text-base font-bold text-white tracking-tight">
                          Quality Rating Distribution
                        </h2>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Breakdown of saved Python analyses by code quality rating.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-400">
                        {total} evaluated {total === 1 ? 'script' : 'scripts'}
                      </span>
                      {selectedCategory && (
                        <button
                          type="button"
                          onClick={() => setSelectedCategory(null)}
                          title="Clear category filter"
                          className="text-[11px] text-emerald-400 hover:text-emerald-300 underline font-mono cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Progress Distribution Bar with Clickable Segments */}
                  <div
                    role="progressbar"
                    aria-label="Quality rating distribution"
                    aria-valuenow={excellentPct}
                    aria-valuemin="0"
                    aria-valuemax="100"
                    className="w-full h-3.5 rounded-full bg-dark-800 overflow-hidden flex gap-1 p-0.5 border border-dark-700"
                  >
                    {total === 0 && (
                      <div
                        className="h-full w-full bg-dark-750/50 rounded-full"
                        title="No evaluations yet"
                      />
                    )}
                    {excellentCount > 0 && (
                      <button
                        type="button"
                        onClick={() => handleCategoryClick('excellent')}
                        style={{ width: `${(excellentCount / total) * 100}%` }}
                        className={`h-full bg-emerald-500 rounded-full transition-all cursor-pointer hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                          selectedCategory === 'excellent' ? 'ring-2 ring-white scale-y-110' : ''
                        }`}
                        title={`Excellent (≥90): ${excellentCount} (${excellentPct}%) - Click to filter`}
                      />
                    )}
                    {goodCount > 0 && (
                      <button
                        type="button"
                        onClick={() => handleCategoryClick('good')}
                        style={{ width: `${(goodCount / total) * 100}%` }}
                        className={`h-full bg-amber-400 rounded-full transition-all cursor-pointer hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          selectedCategory === 'good' ? 'ring-2 ring-white scale-y-110' : ''
                        }`}
                        title={`Good (75–89): ${goodCount} (${goodPct}%) - Click to filter`}
                      />
                    )}
                    {needsImprovementCount > 0 && (
                      <button
                        type="button"
                        onClick={() => handleCategoryClick('needs_improvement')}
                        style={{ width: `${(needsImprovementCount / total) * 100}%` }}
                        className={`h-full bg-rose-500 rounded-full transition-all cursor-pointer hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
                          selectedCategory === 'needs_improvement' ? 'ring-2 ring-white scale-y-110' : ''
                        }`}
                        title={`Needs Improvement (<75): ${needsImprovementCount} (${needsImprovementPct}%) - Click to filter`}
                      />
                    )}
                    {syntaxErrorCount > 0 && (
                      <button
                        type="button"
                        onClick={() => handleCategoryClick('syntax_errors')}
                        style={{ width: `${(syntaxErrorCount / total) * 100}%` }}
                        className={`h-full bg-slate-600 rounded-full transition-all cursor-pointer hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
                          selectedCategory === 'syntax_errors' ? 'ring-2 ring-white scale-y-110' : ''
                        }`}
                        title={`Syntax Errors: ${syntaxErrorCount} (${syntaxErrorPct}%) - Click to filter`}
                      />
                    )}
                  </div>

                  {/* Clickable Legend Cards that filter recent analyses */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5 text-xs font-mono">
                    {/* Category 1: Excellent */}
                    <button
                      type="button"
                      onClick={() => handleCategoryClick('excellent')}
                      aria-pressed={selectedCategory === 'excellent'}
                      aria-label="Filter by Excellent rating"
                      title="Click to filter history by Excellent rating"
                      className={`flex items-center justify-between p-3.5 sm:p-4 min-h-[88px] sm:min-h-[90px] rounded-xl border transition-all text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                        selectedCategory === 'excellent'
                          ? 'bg-emerald-500/15 border-emerald-500/60 shadow-md shadow-emerald-950/30 ring-1 ring-emerald-500/40'
                          : 'bg-dark-850/60 border-dark-750/50 hover:border-dark-700 hover:bg-dark-800'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                        <div className="flex flex-col min-w-0">
                          <span className="text-slate-300 font-medium truncate">Excellent (≥90)</span>
                          <span className="text-[11px] sm:text-xs text-emerald-400 font-bold mt-1">{excellentCount} ({excellentPct}%)</span>
                        </div>
                      </div>
                      {selectedCategory === 'excellent' && (
                        <span className="p-1 rounded-md bg-emerald-500/20 text-emerald-400 shrink-0 ml-2">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </button>

                    {/* Category 2: Good */}
                    <button
                      type="button"
                      onClick={() => handleCategoryClick('good')}
                      aria-pressed={selectedCategory === 'good'}
                      aria-label="Filter by Good rating"
                      title="Click to filter history by Good rating"
                      className={`flex items-center justify-between p-3.5 sm:p-4 min-h-[88px] sm:min-h-[90px] rounded-xl border transition-all text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                        selectedCategory === 'good'
                          ? 'bg-amber-500/15 border-amber-500/60 shadow-md shadow-amber-950/30 ring-1 ring-amber-500/40'
                          : 'bg-dark-850/60 border-dark-750/50 hover:border-dark-700 hover:bg-dark-800'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0" />
                        <div className="flex flex-col min-w-0">
                          <span className="text-slate-300 font-medium truncate">Good (75–89)</span>
                          <span className="text-[11px] sm:text-xs text-amber-400 font-bold mt-1">{goodCount} ({goodPct}%)</span>
                        </div>
                      </div>
                      {selectedCategory === 'good' && (
                        <span className="p-1 rounded-md bg-amber-500/20 text-amber-400 shrink-0 ml-2">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </button>

                    {/* Category 3: Needs Improvement */}
                    <button
                      type="button"
                      onClick={() => handleCategoryClick('needs_improvement')}
                      aria-pressed={selectedCategory === 'needs_improvement'}
                      aria-label="Filter by Needs Improvement rating"
                      title="Click to filter history by Needs Improvement rating"
                      className={`flex items-center justify-between p-3.5 sm:p-4 min-h-[88px] sm:min-h-[90px] rounded-xl border transition-all text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
                        selectedCategory === 'needs_improvement'
                          ? 'bg-rose-500/15 border-rose-500/60 shadow-md shadow-rose-950/30 ring-1 ring-rose-500/40'
                          : 'bg-dark-850/60 border-dark-750/50 hover:border-dark-700 hover:bg-dark-800'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
                        <div className="flex flex-col min-w-0">
                          <span className="text-slate-300 font-medium truncate">Needs Improvement (&lt;75)</span>
                          <span className="text-[11px] sm:text-xs text-rose-400 font-bold mt-1">{needsImprovementCount} ({needsImprovementPct}%)</span>
                        </div>
                      </div>
                      {selectedCategory === 'needs_improvement' && (
                        <span className="p-1 rounded-md bg-rose-500/20 text-rose-400 shrink-0 ml-2">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </button>

                    {/* Category 4: Syntax Errors */}
                    <button
                      type="button"
                      onClick={() => handleCategoryClick('syntax_errors')}
                      aria-pressed={selectedCategory === 'syntax_errors'}
                      aria-label="Filter by Syntax Errors"
                      title="Click to filter history by Syntax Errors"
                      className={`flex items-center justify-between p-3.5 sm:p-4 min-h-[88px] sm:min-h-[90px] rounded-xl border transition-all text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 ${
                        selectedCategory === 'syntax_errors'
                          ? 'bg-slate-500/20 border-slate-500/70 shadow-md shadow-black/40 ring-1 ring-slate-400/40'
                          : 'bg-dark-850/60 border-dark-750/50 hover:border-dark-700 hover:bg-dark-800'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-slate-500 shrink-0" />
                        <div className="flex flex-col min-w-0">
                          <span className="text-slate-300 font-medium truncate">Syntax Errors</span>
                          <span className="text-[11px] sm:text-xs text-slate-400 font-bold mt-1">{syntaxErrorCount} ({syntaxErrorPct}%)</span>
                        </div>
                      </div>
                      {selectedCategory === 'syntax_errors' && (
                        <span className="p-1 rounded-md bg-slate-500/30 text-slate-300 shrink-0 ml-2">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                {/* Compact Excellent Quality Rate Summary at bottom of card */}
                <div className="pt-3.5 border-t border-dark-800/80 mt-5 flex items-center justify-between gap-3 text-xs font-mono">
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 shadow-[0_0_6px_rgba(16,185,129,0.4)]" />
                      <span className="font-semibold text-slate-200 truncate">Excellent Quality Rate</span>
                    </div>
                    <span className="text-[11px] text-slate-400 mt-0.5 truncate">
                      {excellentCount} of {total} {total === 1 ? 'analysis' : 'analyses'} rated Excellent
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-sm sm:text-base font-bold text-emerald-400 font-mono">
                      {total > 0 ? `${excellentPct}%` : '0%'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Section 6: Quality Trend Chart with interactive tooltips and 7D/30D/All filters */}
              <QualityTrendChart data={qualityTrend} />
            </div>

            {/* Section 7: Recent Analyses Activity with Sorting, Filtering, and Pagination */}
            <div ref={recentAnalysesRef} id="recent-analyses" className="scroll-mt-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white tracking-tight flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-emerald-400" />
                    Recent Analyses
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Your most recent Python code analyses and quality results.
                  </p>
                </div>

                <div className="flex items-center flex-wrap gap-2.5">
                  {/* Category Filter Active Indicator */}
                  {selectedCategory && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-dark-850 border border-emerald-500/30 text-xs font-mono text-emerald-400 shadow-sm animate-in fade-in duration-150">
                      <Filter className="w-3 h-3 text-emerald-400" />
                      <span>{getCategoryLabel(selectedCategory)}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedCategory(null)}
                        title="Remove category filter"
                        aria-label="Remove category filter"
                        className="p-0.5 rounded hover:bg-emerald-500/20 text-slate-400 hover:text-white transition-colors ml-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {/* Sort Selector */}
                  {rawRecentActivity.length > 0 && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-dark-850 border border-dark-700/80 text-xs text-slate-300 shadow-sm">
                      <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                      <label htmlFor="dashboard-sort-select" className="text-slate-400 font-mono sr-only">
                        Sort analyses by
                      </label>
                      <select
                        id="dashboard-sort-select"
                        value={sortBy}
                        onChange={handleSortChange}
                        aria-label="Sort recent analyses"
                        className="bg-transparent text-xs text-slate-200 font-mono focus:outline-none cursor-pointer pr-1"
                      >
                        <option value="newest" className="bg-dark-900 text-slate-200">Newest First</option>
                        <option value="oldest" className="bg-dark-900 text-slate-200">Oldest First</option>
                        <option value="score_desc" className="bg-dark-900 text-slate-200">Highest Score</option>
                        <option value="score_asc" className="bg-dark-900 text-slate-200">Lowest Score</option>
                        <option value="filename_asc" className="bg-dark-900 text-slate-200">Filename (A–Z)</option>
                      </select>
                    </div>
                  )}

                  {rawRecentActivity.length > 0 && (
                    <Link
                      to="/history"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors group focus-visible:outline-none focus-visible:underline"
                    >
                      <span>View all in History</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </Link>
                  )}
                </div>
              </div>

              {rawRecentActivity.length === 0 ? (
                /* Global Empty Dashboard State */
                <div className="p-8 sm:p-12 rounded-2xl bg-dark-900 border border-dark-750/80 text-center flex flex-col items-center shadow-sm">
                  <div className="p-4 rounded-2xl bg-dark-850 border border-dark-750 text-slate-400 mb-4 shadow-sm">
                    <FileCode2 className="w-8 h-8 text-emerald-400/80" />
                  </div>
                  <h3 className="text-base font-bold text-white mb-1.5">No Analyses Yet</h3>
                  <p className="text-xs sm:text-sm text-slate-400 max-w-md leading-relaxed mb-6 font-normal">
                    Your recent Python code analyses and quality scores will appear here.
                  </p>
                  <Link
                    to="/analyzer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-xs sm:text-sm font-semibold text-white transition-all shadow-md shadow-emerald-950/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                  >
                    <Code2 className="w-4 h-4" />
                    <span>Analyze Your First Script</span>
                  </Link>
                </div>
              ) : sortedActivities.length === 0 ? (
                /* Filter Result Empty State */
                <div className="p-8 sm:p-10 rounded-2xl bg-dark-900 border border-dark-750/80 text-center flex flex-col items-center shadow-sm">
                  <div className="p-3 rounded-2xl bg-dark-850 border border-dark-750 text-slate-400 mb-3 shadow-sm">
                    <Filter className="w-6 h-6 text-emerald-400/80" />
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-white mb-1">
                    No {getCategoryLabel(selectedCategory)} Analyses Found
                  </h3>
                  <p className="text-xs text-slate-400 max-w-sm leading-relaxed mb-5">
                    There are no recorded analyses matching this category filter in your recent history.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedCategory(null)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-dark-850 hover:bg-dark-800 border border-dark-700 text-xs font-semibold text-slate-200 hover:text-white transition-all shadow-sm cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Clear Category Filter</span>
                  </button>
                </div>
              ) : (
                /* Recent Activity Cards & Pagination */
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-3">
                    {paginatedActivities.map((item) => {
                      const hasValidAst = item.status === 'success' || (item.quality_score !== null && item.quality_score !== undefined);
                      const rating = getRecentAnalysisRating(item);

                      return (
                        <div
                          key={item.id}
                          className="p-4 sm:p-5 rounded-2xl bg-dark-900 border border-dark-750/80 hover:border-dark-700 hover:bg-dark-850/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="p-2.5 rounded-xl bg-dark-850 text-emerald-400 border border-dark-700/80 shrink-0 mt-0.5">
                              <Code2 className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="text-sm font-bold text-white truncate font-mono">
                                  {item.filename || 'untitled.py'}
                                </h3>
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${getScoreBg(
                                    item.quality_score
                                  )}`}
                                >
                                  {item.quality_score !== null && item.quality_score !== undefined
                                    ? `${item.quality_score}/100`
                                    : 'Syntax Error'}
                                </span>
                                {rating && (
                                  <span
                                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${getRatingBadgeBg(
                                      rating,
                                      item.quality_score
                                    )}`}
                                  >
                                    {rating}
                                  </span>
                                )}
                                {hasValidAst ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-400">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Valid AST
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-rose-400">
                                    <AlertCircle className="w-3 h-3" />
                                    Syntax Error
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2.5 text-xs text-slate-400 font-mono mt-1.5 flex-wrap">
                                <span>{formatRecentAnalysisDate(item.created_at)}</span>
                                {item.metrics?.total_lines !== undefined && (
                                  <span>• {pluralize(item.metrics.total_lines, 'line')}</span>
                                )}
                                {item.metrics?.functions !== undefined && (
                                  <span>• {pluralize(item.metrics.functions, 'function')}</span>
                                )}
                                {item.metrics?.classes !== undefined && (
                                  <span>• {pluralize(item.metrics.classes, 'class', 'classes')}</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                            <button
                              onClick={() => handleLoadRecord(item)}
                              disabled={loadingRecordId === item.id}
                              title="Load code in editor"
                              aria-label={`Load ${item.filename || 'untitled.py'} in editor`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-dark-850 hover:bg-dark-800 text-slate-300 hover:text-emerald-400 border border-dark-700/80 text-xs font-medium transition-all cursor-pointer disabled:opacity-50 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
                            >
                              {loadingRecordId === item.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                              ) : (
                                <FolderOpen className="w-3.5 h-3.5 text-emerald-400" />
                              )}
                              <span>Load in Editor</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Pagination Toolbar */}
                  {sortedActivities.length > pageSize && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 pb-1 border-t border-dark-800/80 text-xs font-mono">
                      <span className="text-slate-400">
                        Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, sortedActivities.length)} of {sortedActivities.length} {sortedActivities.length === 1 ? 'analysis' : 'analyses'}
                      </span>

                      <div className="flex items-center gap-1 self-start sm:self-auto" role="navigation" aria-label="Recent analyses pagination">
                        <button
                          type="button"
                          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                          disabled={currentPage === 1}
                          aria-label="Previous page"
                          className="inline-flex items-center justify-center p-1.5 rounded-lg bg-dark-850 hover:bg-dark-800 border border-dark-700/80 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        {Array.from({ length: totalPages }).map((_, idx) => {
                          const pageNum = idx + 1;
                          const isActive = pageNum === currentPage;
                          return (
                            <button
                              key={pageNum}
                              type="button"
                              onClick={() => setCurrentPage(pageNum)}
                              aria-current={isActive ? 'page' : undefined}
                              className={`w-7 h-7 rounded-lg text-xs font-mono font-medium transition-all ${
                                isActive
                                  ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-950/40'
                                  : 'bg-dark-850 hover:bg-dark-800 border border-dark-700/80 text-slate-300 hover:text-white'
                              }`}
                            >
                              {pageNum}
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                          disabled={currentPage === totalPages}
                          aria-label="Next page"
                          className="inline-flex items-center justify-center p-1.5 rounded-lg bg-dark-850 hover:bg-dark-800 border border-dark-700/80 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default UserDashboard;
