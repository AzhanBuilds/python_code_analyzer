import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import Editor from '@monaco-editor/react';
import { Terminal, Code2, FileText, UploadCloud, FileCode } from 'lucide-react';
import { usePreferences } from '../../context/PreferencesContext';

export const CodeEditor = ({
  code,
  onChange,
  targetLine,
  filename,
  onFileDropped,
  lineCount,
  charCount,
}) => {
  const { editor: editorPrefs, isDark } = usePreferences();
  const editorRef = useRef(null);
  const containerRef = useRef(null);
  const layoutFrameRef = useRef(null);
  const decorationsRef = useRef([]);
  const highlightTimerRef = useRef(null);

  const [isDragging, setIsDragging] = useState(false);
  const dragCounterRef = useRef(0);

  const isAutomaticLayout = editorPrefs?.automaticLayout !== false;
  const isEditorEmpty = !code || code.trim().length === 0;

  const [contentLeft, setContentLeft] = useState(
    editorPrefs?.lineNumbers === 'off' ? 20 : 62
  );
  const [contentTop, setContentTop] = useState(12);

  const updateContentOffsets = useCallback((editor) => {
    if (!editor || typeof editor.getLayoutInfo !== 'function') return;
    try {
      const layoutInfo = editor.getLayoutInfo();
      if (layoutInfo && typeof layoutInfo.contentLeft === 'number' && layoutInfo.contentLeft > 0) {
        setContentLeft(layoutInfo.contentLeft);
      }
      if (layoutInfo && typeof layoutInfo.contentTop === 'number') {
        setContentTop(layoutInfo.contentTop + 12);
      }
    } catch (e) {
      // ignore
    }
  }, []);

  const scheduleLayout = useCallback(() => {
    const editor = editorRef.current;
    if (!editor || typeof editor.layout !== 'function') return;

    if (layoutFrameRef.current !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(layoutFrameRef.current);
      layoutFrameRef.current = null;
    }

    if (typeof requestAnimationFrame === 'function') {
      layoutFrameRef.current = requestAnimationFrame(() => {
        layoutFrameRef.current = null;
        if (editorRef.current && typeof editorRef.current.layout === 'function') {
          editorRef.current.layout();
        }
      });
    } else {
      editor.layout();
    }
  }, []);

  const handleEditorDidMount = useCallback(
    (editor, monaco) => {
      editorRef.current = editor;
      updateContentOffsets(editor);

      if (monaco && monaco.editor && typeof monaco.editor.defineTheme === 'function') {
        const themeConfig = {
          base: 'vs',
          inherit: true,
          rules: [
            { token: 'keyword', foreground: '0F766E', fontStyle: 'bold' },
            { token: 'string', foreground: '115E59' },
            { token: 'comment', foreground: '64748B', fontStyle: 'italic' },
            { token: 'number', foreground: '0284C7' },
            { token: 'identifier', foreground: '172B3A' },
            { token: 'type', foreground: '0F766E' },
            { token: 'delimiter', foreground: '526579' },
          ],
          colors: {
            'editor.background': '#F5F7F9',
            'editor.foreground': '#172B3A',
            'editorLineNumber.foreground': '#94A3B8',
            'editorLineNumber.activeForeground': '#0F766E',
            'editor.lineHighlightBackground': '#E5EAEF',
            'editor.selectionBackground': '#CCFBF1',
            'editorCursor.foreground': '#0F766E',
          },
        };
        monaco.editor.defineTheme('graphite-mist-teal', themeConfig);
        monaco.editor.defineTheme('soft-slate-emerald', themeConfig);
        monaco.editor.defineTheme('clean-white-emerald', themeConfig);
      }

      if (typeof editor.onDidLayoutChange === 'function') {
        editor.onDidLayoutChange(() => {
          updateContentOffsets(editor);
        });
      }

      if (!isAutomaticLayout) {
        scheduleLayout();
      }
    },
    [isAutomaticLayout, scheduleLayout, updateContentOffsets]
  );

  // Synchronize placeholder position if line numbers preference changes
  useEffect(() => {
    if (editorRef.current && typeof editorRef.current.getLayoutInfo === 'function') {
      updateContentOffsets(editorRef.current);
    } else {
      setContentLeft(editorPrefs?.lineNumbers === 'off' ? 20 : 62);
    }
  }, [editorPrefs?.lineNumbers, updateContentOffsets]);

  // Clean up any queued layout animation frame on unmount
  useEffect(() => {
    return () => {
      if (layoutFrameRef.current !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(layoutFrameRef.current);
        layoutFrameRef.current = null;
      }
    };
  }, []);

  // When Automatic Layout is OFF, manually manage editor.layout() across resizes,
  // container changes, drawer/sidebar toggles, and panel visibility transitions.
  useEffect(() => {
    if (isAutomaticLayout) {
      return undefined;
    }

    // Initial layout sync when switching Automatic Layout OFF
    scheduleLayout();

    const handleResize = () => {
      scheduleLayout();
    };

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        scheduleLayout();
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', handleResize);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      resizeObserver = new ResizeObserver(() => {
        scheduleLayout();
      });
      resizeObserver.observe(containerRef.current);
    }

    let intersectionObserver = null;
    if (typeof IntersectionObserver !== 'undefined' && containerRef.current) {
      intersectionObserver = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          scheduleLayout();
        }
      });
      intersectionObserver.observe(containerRef.current);
    }

    // Detect sidebar/drawer open/close transitions (body overflow or portal overlays)
    let mutationObserver = null;
    if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined' && document.body) {
      mutationObserver = new MutationObserver(() => {
        scheduleLayout();
      });
      mutationObserver.observe(document.body, {
        attributes: true,
        attributeFilter: ['style', 'class'],
        childList: true,
      });
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', handleResize);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (intersectionObserver) {
        intersectionObserver.disconnect();
      }
      if (mutationObserver) {
        mutationObserver.disconnect();
      }
    };
  }, [isAutomaticLayout, scheduleLayout]);

  // Re-layout when example/code or active file changes while Automatic Layout is OFF
  useEffect(() => {
    if (!isAutomaticLayout && editorRef.current) {
      scheduleLayout();
    }
  }, [code, filename, isAutomaticLayout, scheduleLayout]);

  const editorOptions = useMemo(
    () => ({
      fontSize: editorPrefs?.fontSize || 13,
      fontFamily: "'JetBrains Mono', Consolas, 'Fira Code', monospace",
      minimap: { enabled: !!editorPrefs?.minimap },
      lineNumbers: editorPrefs?.lineNumbers === 'off' ? 'off' : 'on',
      lineNumbersMinChars: 3,
      scrollBeyondLastLine: false,
      wordWrap: editorPrefs?.wordWrap === 'off' ? 'off' : 'on',
      tabSize: editorPrefs?.tabSize || 4,
      insertSpaces: true,
      automaticLayout: isAutomaticLayout,
      padding: { top: 12, bottom: 12 },
      renderLineHighlight: 'all',
    }),
    [
      editorPrefs?.fontSize,
      editorPrefs?.minimap,
      editorPrefs?.lineNumbers,
      editorPrefs?.wordWrap,
      editorPrefs?.tabSize,
      isAutomaticLayout,
    ]
  );

  // Drag-and-drop handlers for Python file upload
  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    if (e.dataTransfer?.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDragging(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragging(false);

    const files = e.dataTransfer?.files;
    if (files && files.length > 0 && onFileDropped) {
      onFileDropped(files[0]);
    }
  };

  // Jump to line when user clicks a finding or warning
  useEffect(() => {
    if (editorRef.current && targetLine?.line) {
      const line = targetLine.line;
      const editor = editorRef.current;

      // Reveal and center the line inside the editor
      editor.revealLineInCenter(line);
      editor.setPosition({ lineNumber: line, column: 1 });

      // Focus Monaco without triggering browser's abrupt native jump-scroll
      const editorDom = typeof editor.getDomNode === 'function' ? editor.getDomNode() : null;
      const inputArea = editorDom?.querySelector('textarea');
      if (inputArea) {
        inputArea.focus({ preventScroll: true });
      } else if (typeof editor.focus === 'function') {
        editor.focus();
      }

      // Smoothly scroll the page so the highlighted line is brought into view and centered
      if (editorDom && typeof window !== 'undefined') {
        const editorRect = editorDom.getBoundingClientRect();
        const lineTop = typeof editor.getTopForLineNumber === 'function' ? editor.getTopForLineNumber(line) : 0;
        const editorScrollTop = typeof editor.getScrollTop === 'function' ? editor.getScrollTop() : 0;
        const lineRelativeY = lineTop - editorScrollTop;
        const currentLineScreenY = editorRect.top + Math.max(0, Math.min(lineRelativeY, editorRect.height));

        const currentScrollY = window.scrollY || document.documentElement.scrollTop || 0;
        const targetScrollY = Math.max(0, currentScrollY + currentLineScreenY - window.innerHeight / 2);

        window.scrollTo({
          top: targetScrollY,
          behavior: 'smooth',
        });
      }

      // Clear any pending removal timer
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = null;
      }

      // Apply line highlight decoration, cleanly replacing any previous decorations
      try {
        decorationsRef.current = editor.deltaDecorations(
          decorationsRef.current,
          [
            {
              range: {
                startLineNumber: line,
                startColumn: 1,
                endLineNumber: line,
                endColumn: 1,
              },
              options: {
                isWholeLine: true,
                className: 'monaco-line-highlight',
              },
            },
          ]
        );
      } catch (err) {
        decorationsRef.current = [];
      }

      // Automatically remove the highlight after 2000ms
      highlightTimerRef.current = setTimeout(() => {
        if (editorRef.current && decorationsRef.current.length > 0) {
          try {
            decorationsRef.current = editorRef.current.deltaDecorations(
              decorationsRef.current,
              []
            );
          } catch (err) {
            decorationsRef.current = [];
          }
        }
        highlightTimerRef.current = null;
      }, 2000);

      return () => {
        if (highlightTimerRef.current) {
          clearTimeout(highlightTimerRef.current);
          highlightTimerRef.current = null;
        }
        if (editorRef.current && decorationsRef.current.length > 0) {
          try {
            decorationsRef.current = editorRef.current.deltaDecorations(
              decorationsRef.current,
              []
            );
          } catch (err) {
            decorationsRef.current = [];
          }
        }
      };
    }
  }, [targetLine]);

  const computedLines = lineCount !== undefined ? lineCount : (code ? code.split('\n').length : 0);
  const computedChars = charCount !== undefined ? charCount : (code ? code.length : 0);
  const displayFilename = filename || 'main.py';

  return (
    <div className="flex flex-col h-full bg-dark-900 border border-dark-700/80 rounded-xl overflow-hidden shadow-xl">
      {/* Editor Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-dark-850/90 border-b border-dark-700/70">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 shrink-0">
          <Code2 className="w-4 h-4 text-emerald-400" />
          <span>Python Code Editor</span>
        </div>
        <div className="flex items-center gap-2.5 text-xs font-mono flex-wrap">
          <span
            className="flex items-center gap-1.5 font-medium text-slate-200 truncate max-w-[160px] sm:max-w-[240px]"
            title={`Current file: ${displayFilename}`}
          >
            <FileCode className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">{displayFilename}</span>
          </span>
          <span className="text-slate-500 select-none">•</span>
          <span className="text-slate-400">
            {computedLines} {computedLines === 1 ? 'line' : 'lines'}
          </span>
          <span className="text-slate-500 select-none">•</span>
          <span className="text-slate-400">
            {computedChars} {computedChars === 1 ? 'char' : 'chars'}
          </span>
        </div>
      </div>

      {/* Monaco Editor Container with Drag & Drop */}
      <div
        ref={containerRef}
        data-testid="editor-container"
        className="flex-1 min-h-[420px] lg:min-h-[500px] h-full bg-[#F5F7F9] dark:bg-[#1e1e1e] relative transition-colors"
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {/* Visual Drop-Zone Indicator */}
        {isDragging && (
          <div className="absolute inset-0 z-50 bg-dark-950/85 backdrop-blur-xs flex flex-col items-center justify-center p-6 border-2 border-dashed border-emerald-500/80 rounded-xl pointer-events-none transition-all animate-in fade-in duration-150">
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-400 mb-3 animate-bounce shadow-lg shadow-emerald-950/50">
              <UploadCloud className="w-8 h-8 text-emerald-400" />
            </div>
            <div className="text-sm font-bold text-white mb-1">
              Drop Python file to load into editor
            </div>
            <div className="text-xs font-mono text-emerald-300/80">
              Accepts .py files up to 2 MB
            </div>
          </div>
        )}

        {/* Lightweight Non-interactive Placeholder Overlay */}
        {isEditorEmpty && (
          <div
            data-testid="editor-placeholder"
            aria-hidden="true"
            className="absolute pointer-events-none select-none text-slate-400 dark:text-slate-500 font-mono italic z-10 tracking-normal"
            style={{
              left: `${contentLeft}px`,
              top: `${contentTop}px`,
              fontSize: `${editorPrefs?.fontSize || 13}px`,
              lineHeight: '1.5',
            }}
          >
            Write or paste your Python code here...
          </div>
        )}

        <Editor
          height="100%"
          language="python"
          theme={isDark !== false ? 'vs-dark' : 'graphite-mist-teal'}
          value={code}
          onChange={(val) => onChange(val || '')}
          onMount={handleEditorDidMount}
          options={editorOptions}
          loading={
            <div className="flex items-center justify-center h-full text-slate-400 font-mono text-xs">
              Loading Python Editor...
            </div>
          }
        />
      </div>
    </div>
  );
};

export default CodeEditor;
