import React from 'react';
import MetricCard from './MetricCard';
import {
  FileText,
  Boxes,
  Layers,
  ArrowDownLeft,
  Repeat,
  GitFork,
  MessageSquare,
  Activity,
} from 'lucide-react';

export const MetricsGrid = ({ metrics, displayComplexityMetrics = true }) => {
  const m = metrics || {};

  const items = [
    {
      label: 'Total Lines',
      value: m.total_lines,
      icon: FileText,
      description: 'Physical source lines',
      tooltip: 'The total number of physical lines in the source file, including blank lines and comments. Does not count logical lines.',
    },
    {
      label: 'Functions',
      value: m.functions,
      icon: Boxes,
      description: 'Sync & async definitions',
      tooltip: 'Count of all function and async function definitions (def / async def) detected in the AST. Includes methods inside classes.',
    },
    {
      label: 'Classes',
      value: m.classes,
      icon: Layers,
      description: 'Class structures',
      tooltip: 'Number of class definitions (class keyword) found. Nested classes are each counted individually.',
    },
    {
      label: 'Imports',
      value: m.imports,
      icon: ArrowDownLeft,
      description: 'Import statements',
      tooltip: 'Total import statements — both "import X" and "from X import Y" forms — counted at all nesting levels.',
    },
    {
      label: 'Loops',
      value: m.loops,
      icon: Repeat,
      description: 'For, AsyncFor & While',
      tooltip: 'Counts all loop constructs: for, async for, and while statements. Nested loops are counted independently.',
    },
    {
      label: 'Conditions',
      value: m.conditions,
      icon: GitFork,
      description: 'If & ternary branches',
      tooltip: 'Number of if-statements and ternary (conditional) expressions. Each elif clause is also counted as a separate decision point.',
    },
    {
      label: 'Comments',
      value: m.comments,
      icon: MessageSquare,
      description: 'Tokenized comments',
      tooltip: 'Count of Python comment tokens (lines starting with #). Docstrings are counted separately as string literals, not here.',
    },
    {
      label: 'Cyclomatic Complexity',
      value: m.cyclomatic_complexity,
      icon: Activity,
      description: 'Decision path complexity',
      tooltip: 'McCabe\'s Cyclomatic Complexity — the number of linearly independent paths through the code. Score ≤ 5 is simple; 6–10 is moderate; > 10 is complex and may need refactoring.',
      colorHint: 'complexity',
    },
  ];

  const visibleItems = displayComplexityMetrics
    ? items
    : items.filter((item) => item.colorHint !== 'complexity');

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          Code Metrics
        </h3>
        <span className="text-[10px] font-mono text-slate-400">
          {visibleItems.length} AST attributes · hover <span className="text-emerald-400">ⓘ</span> for details
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {visibleItems.map((item, index) => {
          // Align tooltip to prevent boundary clipping on mobile (2 cols) and desktop (4 cols)
          const isMobileCol1 = index % 2 === 0;
          const isDesktopCol1Or2 = index % 4 === 0 || index % 4 === 1;
          const tooltipAlign =
            isMobileCol1 && isDesktopCol1Or2
              ? 'left-0 right-auto'
              : !isMobileCol1 && isDesktopCol1Or2
              ? 'right-0 sm:right-auto sm:left-0'
              : isMobileCol1 && !isDesktopCol1Or2
              ? 'left-0 sm:left-auto sm:right-0'
              : 'right-0 left-auto';

          return (
            <MetricCard
              key={item.label}
              label={item.label}
              value={item.value}
              icon={item.icon}
              description={item.description}
              tooltip={item.tooltip}
              colorHint={item.colorHint}
              tooltipAlign={tooltipAlign}
            />
          );
        })}
      </div>
    </div>
  );
};

export default MetricsGrid;
