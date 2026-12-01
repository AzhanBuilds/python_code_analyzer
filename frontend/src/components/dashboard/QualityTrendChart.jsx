import React, { useState, useMemo } from 'react';
import { TrendingUp, Calendar, FileCode2 } from 'lucide-react';

export const TREND_FILTERS = [
  { label: '7D', value: '7d', days: 7 },
  { label: '30D', value: '30d', days: 30 },
  { label: '90D', value: '90d', days: 90 },
  { label: 'All', value: 'all', days: null },
];

export const QualityTrendChart = ({ data = [] }) => {
  const [activeFilter, setActiveFilter] = useState('all');
  const [hoveredPoint, setHoveredPoint] = useState(null);

  // 1. Filter valid scored records and sort chronologically (oldest to newest)
  const sortedValidPoints = useMemo(() => {
    return (data || [])
      .filter((d) => d && typeof d.score === 'number' && !isNaN(d.score))
      .slice()
      .sort((a, b) => {
        const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
        if (timeA !== timeB) return timeA - timeB;
        return (a.id || 0) - (b.id || 0);
      });
  }, [data]);

  // 2. Filter points based on selected date filter window
  const filteredPoints = useMemo(() => {
    if (activeFilter === 'all') return sortedValidPoints;
    const filterConfig = TREND_FILTERS.find((f) => f.value === activeFilter);
    if (!filterConfig || !filterConfig.days) return sortedValidPoints;

    const cutoff = new Date(Date.now() - filterConfig.days * 24 * 60 * 60 * 1000);
    return sortedValidPoints.filter((d) => {
      if (!d.created_at) return true;
      const pointTime = new Date(d.created_at);
      return !isNaN(pointTime.getTime()) && pointTime >= cutoff;
    });
  }, [sortedValidPoints, activeFilter]);

  const count = filteredPoints.length;

  // Chart dimensions in SVG coordinate space
  const svgWidth = 600;
  const svgHeight = 220;
  const padLeft = 45;
  const padRight = 30;
  const padTop = 30;
  const padBottom = 35;
  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;

  const getX = (index) => {
    if (count <= 1) return padLeft + plotWidth / 2;
    return padLeft + (index / (count - 1)) * plotWidth;
  };

  const getY = (score) => {
    const clamped = Math.max(0, Math.min(100, score));
    return padTop + plotHeight - (clamped / 100) * plotHeight;
  };

  const pointsCoords = filteredPoints.map((d, i) => ({
    x: getX(i),
    y: getY(d.score),
    data: d,
    index: i,
  }));

  // Build line & area path for 2+ points
  const linePath = count >= 2
    ? pointsCoords.reduce((acc, pt, i) => {
        if (i === 0) return `M ${pt.x} ${pt.y}`;
        return `${acc} L ${pt.x} ${pt.y}`;
      }, '')
    : '';

  const areaPath = count >= 2
    ? `${linePath} L ${pointsCoords[pointsCoords.length - 1].x} ${padTop + plotHeight} L ${pointsCoords[0].x} ${padTop + plotHeight} Z`
    : '';

  // Summary stats for current filtered selection
  const latestScore = count > 0 ? filteredPoints[count - 1].score : null;
  const firstScore = count > 0 ? filteredPoints[0].score : null;
  const delta = (latestScore !== null && firstScore !== null && count >= 2) ? latestScore - firstScore : null;

  // Determine if all points span across the same calendar day
  const isSameDaySpan = useMemo(() => {
    if (count <= 1) return false;
    const first = new Date(filteredPoints[0].created_at);
    const last = new Date(filteredPoints[count - 1].created_at);
    if (isNaN(first.getTime()) || isNaN(last.getTime())) return false;
    return (
      first.getFullYear() === last.getFullYear() &&
      first.getMonth() === last.getMonth() &&
      first.getDate() === last.getDate()
    );
  }, [filteredPoints, count]);

  const formatXLabel = (isoString) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return '';
      if (isSameDaySpan) {
        let hours = d.getHours();
        const minutes = d.getMinutes().toString().padStart(2, '0');
        const ampm = hours >= 12 ? 'pm' : 'am';
        hours = hours % 12 || 12;
        return `${hours}:${minutes} ${ampm}`;
      }
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${months[d.getMonth()]} ${d.getDate()}`;
    } catch {
      return '';
    }
  };

  const formatDateFull = (isoString) => {
    if (!isoString) return 'Recent';
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return isoString;
      const day = d.getDate();
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      let hours = d.getHours();
      const minutes = d.getMinutes().toString().padStart(2, '0');
      const ampm = hours >= 12 ? 'pm' : 'am';
      hours = hours % 12 || 12;
      return `${day} ${months[d.getMonth()]} ${d.getFullYear()}, ${hours}:${minutes} ${ampm}`;
    } catch {
      return isoString;
    }
  };

  const getScoreColor = (score) => {
    if (score === null || score === undefined) return 'text-slate-400';
    if (score >= 85) return 'text-emerald-400';
    if (score >= 65) return 'text-amber-400';
    return 'text-rose-400';
  };

  const getScoreBadgeBg = (score) => {
    if (score >= 85) return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    if (score >= 65) return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
    return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
  };

  const handleSvgMouseMove = (e) => {
    if (count === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const svgX = (clientX / rect.width) * svgWidth;

    if (count === 1) {
      setHoveredPoint(pointsCoords[0]);
      return;
    }

    // Find closest point by horizontal proximity
    let closest = pointsCoords[0];
    let minDist = Math.abs(svgX - pointsCoords[0].x);

    for (let i = 1; i < pointsCoords.length; i++) {
      const dist = Math.abs(svgX - pointsCoords[i].x);
      if (dist < minDist) {
        minDist = dist;
        closest = pointsCoords[i];
      }
    }

    setHoveredPoint(closest);
  };

  const handleSvgMouseLeave = () => {
    setHoveredPoint(null);
  };

  const handleFilterChange = (filterValue) => {
    setActiveFilter(filterValue);
    setHoveredPoint(null);
  };

  return (
    <div className="rounded-2xl bg-dark-900 border border-dark-750/80 p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-4">
      {/* 1. Header: Title and Description */}
      <div>
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-emerald-400" />
          <h2 className="text-base font-bold text-white tracking-tight">
            Code Quality Trend
          </h2>
        </div>
        <p className="text-xs text-slate-400 mt-0.5">
          Historical quality score progression from saved Python analyses
        </p>
      </div>

      {/* 2. Second Row: Compact Date Filters (Left) & Latest Score Indicator (Right) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Left: Compact date filter buttons — 7D, 30D, 90D, All */}
        <div
          className="inline-flex items-center p-0.5 rounded-lg bg-dark-850 border border-dark-700/80 shadow-xs self-start"
          role="group"
          aria-label="Quality trend date filters"
        >
          {TREND_FILTERS.map((opt) => {
            const isActive = activeFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleFilterChange(opt.value)}
                className={`px-2.5 py-1 text-xs font-mono rounded-md transition-all cursor-pointer ${
                  isActive
                    ? 'bg-emerald-600 text-white font-semibold shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-dark-800'
                }`}
                aria-pressed={isActive}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Right: Latest score indicator with score out of 100 and small net-change badge */}
        {count > 0 && (
          <div className="flex items-center gap-2 font-mono text-xs self-start sm:self-auto shrink-0">
            <span className="text-slate-400 text-xs">Latest:</span>
            <span className={`font-bold ${getScoreColor(latestScore)}`}>
              {latestScore}/100
            </span>
            {delta !== null && delta !== 0 && (
              <span
                className={`text-[11px] px-1.5 py-0.5 rounded border font-medium ${
                  delta > 0
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                    : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                }`}
              >
                {delta > 0 ? `+${delta}` : delta} {count === 2 ? 'vs previous' : 'net'}
              </span>
            )}
          </div>
        )}
      </div>

      {/* 3. Main Content: Line Chart or Empty State */}
      <div className="flex-1 flex flex-col justify-center min-h-[220px]">
        {sortedValidPoints.length === 0 ? (
          /* Empty / Zero Analyses State */
          <div className="py-12 px-4 rounded-xl bg-dark-850/60 border border-dark-750/70 text-center flex flex-col items-center justify-center my-auto min-h-[190px]">
            <div className="p-3 rounded-xl bg-dark-850 border border-dark-750 text-slate-400 mb-3 shadow-sm">
              <TrendingUp className="w-5 h-5 text-emerald-400/80" />
            </div>
            <h3 className="text-sm font-semibold text-white mb-1">
              No Quality Data Yet
            </h3>
            <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
              Your code quality trend will appear here once you save your first analysis.
            </p>
          </div>
        ) : count === 0 ? (
          /* Filter Window Has No Analyses */
          <div className="py-12 px-4 rounded-xl bg-dark-850/60 border border-dark-750/70 text-center flex flex-col items-center justify-center my-auto min-h-[190px]">
            <div className="p-3 rounded-xl bg-dark-800 border border-dark-700 text-slate-400 mb-3">
              <Calendar className="w-5 h-5 text-emerald-400/80" />
            </div>
            <h3 className="text-sm font-semibold text-white mb-1">
              No Analyses in Selected Period
            </h3>
            <p className="text-xs text-slate-400 max-w-sm leading-relaxed mb-3">
              No saved analyses found within this time window. Try selecting a broader range like All.
            </p>
            <button
              type="button"
              onClick={() => handleFilterChange('all')}
              className="px-3 py-1.5 rounded-lg bg-dark-800 hover:bg-dark-750 text-emerald-400 hover:text-emerald-300 border border-dark-700 text-xs font-mono transition-colors cursor-pointer"
            >
              Reset to All
            </button>
          </div>
        ) : (
          /* SVG Interactive Chart */
          <div className="relative w-full h-[220px] select-none">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-full overflow-visible cursor-crosshair"
            role="img"
            aria-label="Quality score trend over time"
            onMouseMove={handleSvgMouseMove}
            onMouseLeave={handleSvgMouseLeave}
            onTouchMove={handleSvgMouseMove}
          >
            <defs>
              <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.30" />
                <stop offset="85%" stopColor="#10b981" stopOpacity="0.04" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.00" />
              </linearGradient>

              <linearGradient id="trendStroke" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#34d399" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
            </defs>

            {/* Horizontal Gridlines & Y-Axis Labels (0 to 100) */}
            {[100, 75, 50, 25, 0].map((score) => {
              const y = getY(score);
              return (
                <g key={score}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={svgWidth - padRight}
                    y2={y}
                    stroke="#1e2c3a"
                    strokeWidth="1"
                    strokeDasharray={score === 0 || score === 100 ? 'none' : '3 3'}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fill="#64748b"
                    className="font-mono text-[10px]"
                  >
                    {score}
                  </text>
                </g>
              );
            })}

            {/* Quality Threshold Benchmark Line at 85 */}
            <line
              x1={padLeft}
              y1={getY(85)}
              x2={svgWidth - padRight}
              y2={getY(85)}
              stroke="#10b981"
              strokeWidth="0.8"
              strokeDasharray="2 4"
              strokeOpacity="0.4"
            />

            {/* Area fill for 2+ points */}
            {areaPath && (
              <path d={areaPath} fill="url(#trendGradient)" />
            )}

            {/* Stroke line for 2+ points */}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="url(#trendStroke)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Single point guideline if exactly 1 point */}
            {count === 1 && (
              <line
                x1={padLeft}
                y1={pointsCoords[0].y}
                x2={svgWidth - padRight}
                y2={pointsCoords[0].y}
                stroke="#10b981"
                strokeWidth="1.5"
                strokeDasharray="4 4"
                strokeOpacity="0.5"
              />
            )}

            {/* Vertical crosshair guide on hover */}
            {hoveredPoint && (
              <line
                x1={hoveredPoint.x}
                y1={padTop}
                x2={hoveredPoint.x}
                y2={padTop + plotHeight}
                stroke="#34d399"
                strokeWidth="1.2"
                strokeDasharray="3 3"
                strokeOpacity="0.8"
              />
            )}

            {/* Interactive Data Points (one per analysis, ordered chronologically) */}
            {pointsCoords.map((pt, i) => {
              const isHovered = hoveredPoint && hoveredPoint.index === i;
              return (
                <g key={`point-${pt.data.id || i}`}>
                  {/* Invisible larger hit target */}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="18"
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredPoint(pt)}
                    tabIndex="0"
                    role="button"
                    aria-label={`Score ${pt.data.score} for ${pt.data.filename}`}
                  />
                  {/* Outer glow ring on hover */}
                  {isHovered && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="10"
                      fill="#10b981"
                      fillOpacity="0.3"
                    />
                  )}
                  {/* Visual Circle */}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={count === 1 ? '6' : isHovered ? '6' : '4'}
                    fill={isHovered ? '#10b981' : '#0b1116'}
                    stroke={isHovered ? '#ffffff' : '#10b981'}
                    strokeWidth={isHovered ? '2.5' : '2'}
                    className="transition-all duration-150 pointer-events-none"
                  />
                </g>
              );
            })}

            {/* X-Axis Date/Time Labels */}
            {pointsCoords.map((pt, i) => {
              if (count === 1) {
                return (
                  <text
                    key={`label-${i}`}
                    x={pt.x}
                    y={svgHeight - 10}
                    textAnchor="middle"
                    fill="#64748b"
                    className="font-mono text-[10px]"
                  >
                    {formatXLabel(pt.data.created_at) || 'Latest'}
                  </text>
                );
              }

              const total = pointsCoords.length;
              // Distribute visible date labels cleanly to prevent overlapping
              const shouldShow =
                i === 0 ||
                i === total - 1 ||
                (total > 5 && i % Math.ceil(total / 4) === 0);

              if (!shouldShow) return null;

              return (
                <text
                  key={`label-${i}`}
                  x={pt.x}
                  y={svgHeight - 10}
                  textAnchor={i === 0 ? 'start' : i === total - 1 ? 'end' : 'middle'}
                  fill="#64748b"
                  className="font-mono text-[10px]"
                >
                  {formatXLabel(pt.data.created_at)}
                </text>
              );
            })}
          </svg>

          {/* Floating Hover Details Card */}
          {hoveredPoint && (
            <div
              style={{
                left: `${(hoveredPoint.x / svgWidth) * 100}%`,
                top: `${(hoveredPoint.y / svgHeight) * 100}%`,
              }}
              className={`absolute pointer-events-none z-30 transition-all duration-75 ${
                hoveredPoint.y < 90 ? 'translate-y-4' : '-translate-y-full -mt-3'
              } ${
                hoveredPoint.x < 120
                  ? 'translate-x-0'
                  : hoveredPoint.x > svgWidth - 120
                  ? '-translate-x-full'
                  : '-translate-x-1/2'
              }`}
            >
              <div className="p-3 rounded-xl bg-dark-950/98 border border-dark-700/90 shadow-2xl shadow-black/90 backdrop-blur-md text-xs font-sans whitespace-nowrap animate-in fade-in zoom-in-95 duration-100 min-w-[190px]">
                {/* Filename & Run Number */}
                <div className="flex items-center justify-between gap-3 mb-1.5 pb-1 border-b border-dark-800">
                  <div className="flex items-center gap-1.5 font-bold text-white min-w-0">
                    <FileCode2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate max-w-[140px] font-mono text-[11px]">
                      {hoveredPoint.data.filename || 'untitled.py'}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 shrink-0">
                    #{hoveredPoint.index + 1} of {count}
                  </span>
                </div>

                {/* Score & Rating Badge */}
                <div className="flex items-center justify-between gap-2 font-mono text-xs my-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-400">Score:</span>
                    <span className={`font-bold ${getScoreColor(hoveredPoint.data.score)}`}>
                      {hoveredPoint.data.score}/100
                    </span>
                  </div>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold border ${getScoreBadgeBg(hoveredPoint.data.score)}`}>
                    {hoveredPoint.data.quality_rating || (hoveredPoint.data.score >= 90 ? 'Excellent' : hoveredPoint.data.score >= 75 ? 'Good' : 'Needs Improvement')}
                  </span>
                </div>

                {/* Timestamp */}
                <div className="text-[10px] text-slate-400 mt-1.5 pt-1 border-t border-dark-850 flex items-center gap-1.5">
                  <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="font-mono">{formatDateFull(hoveredPoint.data.created_at)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>

      {/* 4. Footer: Legend (Left) & Data Attribution (Right) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-dark-800/80 text-[11px] font-mono text-slate-400">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
          <span>Quality score (0–100)</span>
        </div>
        <span className="text-slate-500 text-[10px] sm:text-[11px]">
          Based on saved analyses
        </span>
      </div>
    </div>
  );
};

export default QualityTrendChart;
