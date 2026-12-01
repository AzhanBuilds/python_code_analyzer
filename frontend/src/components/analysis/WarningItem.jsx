import React, { useState } from 'react';
import { getSeverityColor } from '../../utils/formatAnalysis';
import { AlertTriangle, ArrowUpRight, ChevronDown, ChevronUp, Wrench } from 'lucide-react';

// Map rule IDs to human-readable explanations and concrete fix snippets
const RULE_DETAILS = {
  'bare-except': {
    explanation:
      'A bare `except:` clause silently swallows every exception, including keyboard interrupts and system exits. This hides bugs and makes debugging very difficult.',
    fixSnippet: `# Before\ntry:\n    risky_call()\nexcept:\n    pass\n\n# After\ntry:\n    risky_call()\nexcept ValueError as e:\n    logger.error("Unexpected value: %s", e)`,
  },
  'unused-import': {
    explanation:
      'An imported module or name is never referenced in the file. Unused imports bloat the namespace and can confuse readers.',
    fixSnippet: `# Remove the unused import, or alias it if needed:\n# import os  ← remove if 'os' is never used`,
  },
  'print-usage': {
    explanation:
      '`print()` calls are typically left over from debugging and should be replaced with proper logging in production code.',
    fixSnippet: `import logging\nlogger = logging.getLogger(__name__)\n\n# Replace:\n#   print("value:", x)\n# With:\n#   logger.debug("value: %s", x)`,
  },
  'missing-function-docstring': {
    explanation:
      'Functions without docstrings are harder to understand and use. Docstrings enable IDE help, `help()`, and documentation generators.',
    fixSnippet: `def my_function(arg1, arg2):\n    """Brief description of what this function does.\n\n    Args:\n        arg1: Description of arg1.\n        arg2: Description of arg2.\n\n    Returns:\n        Description of the return value.\n    """\n    ...`,
  },
  'missing-class-docstring': {
    explanation:
      'Classes without docstrings make it hard to understand the class purpose, responsibilities, and usage patterns.',
    fixSnippet: `class MyClass:\n    """Brief description of the class.\n\n    Attributes:\n        attr1: Description of attr1.\n    """\n    ...`,
  },
  'function-too-long': {
    explanation:
      'Long functions are harder to read, test, and maintain. The single-responsibility principle suggests each function should do one thing well.',
    fixSnippet: `# Extract sub-responsibilities into smaller helpers:\ndef parse_data(raw):\n    """Parse raw input.\"\"\"\n    ...\n\ndef validate_data(data):\n    """Validate parsed data.\"\"\"\n    ...\n\ndef process(raw):\n    data = parse_data(raw)\n    validate_data(data)\n    ...`,
  },
  'line-too-long': {
    explanation:
      'Long lines reduce readability, especially in side-by-side diffs. PEP 8 recommends a maximum of 79 characters (E501).',
    fixSnippet: `# Use implicit string concatenation or parentheses:\nresult = (\n    some_long_function_name(argument_one, argument_two)\n    + another_long_expression\n)\n\n# Or break function calls across lines:\nresult = some_function(\n    first_arg,\n    second_arg,\n)`,
  },
  'high-complexity': {
    explanation:
      'High cyclomatic complexity means the function has many branching paths, making it hard to test all cases and reason about.',
    fixSnippet: `# Strategies to reduce complexity:\n# 1. Extract conditions into named predicate functions\n# 2. Replace if/elif chains with dictionaries or strategy patterns\n# 3. Break the function into smaller focused helpers`,
  },
  'todo-comment': {
    explanation:
      'TODO comments mark incomplete work. Unresolved TODOs can indicate technical debt or forgotten features.',
    fixSnippet: `# Option 1: Complete the task and remove the comment\n# Option 2: Track it in your issue tracker and remove from code\n# Option 3: If it's intentional, add a ticket reference:\n# TODO(#123): Add caching when perf budget allows`,
  },
  'fixme-comment': {
    explanation:
      'FIXME comments flag known bugs or temporary workarounds. They should be addressed to prevent accumulating technical debt.',
    fixSnippet: `# Option 1: Fix the underlying issue now\n# Option 2: Open an issue and reference it:\n# FIXME(#456): Replace this workaround after upstream fix`,
  },
};

export const WarningItem = ({ warning, onNavigate, showDetails = true }) => {
  const [expanded, setExpanded] = useState(false);

  const line = warning.line;
  const severity = warning.severity || 'Low';
  const colors = getSeverityColor(severity);
  const ruleId = warning.rule_id || warning.code;
  const details = RULE_DETAILS[ruleId];
  const hasDetails = showDetails && !!(details || warning.suggestion);

  const handleClick = (e) => {
    // Don't navigate when clicking the expand toggle
    if (e.target.closest('[data-expand-toggle]')) return;
    if (onNavigate && line) onNavigate(line);
  };

  return (
    <div
      className={`rounded-lg border ${colors.border} ${colors.bg} hover:border-slate-500/50 transition-all group`}
    >
      {/* Main row */}
      <div
        onClick={handleClick}
        className="p-3 cursor-pointer"
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            {line && (
              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-dark-900 border border-dark-700 text-slate-300 group-hover:border-emerald-500/50 group-hover:text-emerald-300 transition-colors">
                LINE {line}
              </span>
            )}
            <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded border ${colors.badge}`}>
              {severity}
            </span>
            <span className="text-[10px] font-mono text-slate-400">{ruleId}</span>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {line && (
              <span className="text-[10px] text-slate-400 group-hover:text-emerald-400 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                <span>Jump</span>
                <ArrowUpRight className="w-3 h-3" />
              </span>
            )}
            {hasDetails && (
              <button
                type="button"
                data-expand-toggle="true"
                onClick={(e) => { e.stopPropagation(); setExpanded((v) => !v); }}
                className="flex items-center gap-0.5 text-[10px] text-slate-400 hover:text-emerald-400 transition-colors px-1.5 py-0.5 rounded border border-dark-700 hover:border-emerald-500/40 bg-dark-900/60 cursor-pointer"
                aria-label={expanded ? 'Collapse details' : 'Expand details'}
              >
                {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                <span>{expanded ? 'Less' : 'Details'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="text-xs font-medium text-slate-200">
          {warning.message}
        </div>

        {/* Inline suggestion (always visible when details are enabled) */}
        {showDetails && warning.suggestion && !expanded && (
          <div className="mt-1.5 text-[11px] text-slate-400 bg-dark-900/60 px-2 py-1.5 rounded border border-dark-800 font-mono">
            <span className="text-emerald-400 font-semibold mr-1.5">Fix:</span>
            {warning.suggestion}
          </div>
        )}
      </div>

      {/* Expandable details */}
      {showDetails && expanded && hasDetails && (
        <div className="border-t border-dark-700/60 px-3 pb-3 pt-2.5 space-y-3">
          {/* Explanation */}
          {details?.explanation && (
            <div className="text-[11px] text-slate-300 leading-relaxed">
              <span className="text-slate-500 uppercase font-semibold text-[10px] tracking-wider block mb-1">Why this matters</span>
              {details.explanation}
            </div>
          )}

          {/* Suggestion from backend (if any) */}
          {warning.suggestion && (
            <div>
              <span className="text-slate-500 uppercase font-semibold text-[10px] tracking-wider block mb-1">Suggested fix</span>
              <div className="text-[11px] text-slate-300 bg-dark-900/60 px-2.5 py-2 rounded border border-dark-800 font-mono">
                <span className="text-emerald-400 font-semibold mr-1.5">→</span>
                {warning.suggestion}
              </div>
            </div>
          )}

          {/* Code example from RULE_DETAILS */}
          {details?.fixSnippet && (
            <div>
              <div className="flex items-center gap-1.5 mb-1">
                <Wrench className="w-3 h-3 text-emerald-400" />
                <span className="text-slate-500 uppercase font-semibold text-[10px] tracking-wider">Code example</span>
              </div>
              <pre className="text-[11px] text-slate-300 bg-dark-950/80 px-3 py-2.5 rounded border border-dark-800 font-mono overflow-x-auto leading-relaxed whitespace-pre">
                {details.fixSnippet}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default WarningItem;
