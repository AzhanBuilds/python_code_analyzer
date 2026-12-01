import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent, waitFor } from '@testing-library/react';
import CodeEditor from '../CodeEditor';
import * as preferencesContext from '../../../context/PreferencesContext';

let latestEditorOptions = null;
let editorMountCount = 0;

const mockEditor = {
  layout: vi.fn(),
  revealLineInCenter: vi.fn(),
  setPosition: vi.fn(),
  focus: vi.fn(),
  getDomNode: vi.fn(() => ({
    querySelector: vi.fn(() => ({ focus: vi.fn() })),
    getBoundingClientRect: vi.fn(() => ({ top: 120, height: 600, bottom: 720 })),
  })),
  getTopForLineNumber: vi.fn((line) => line * 18),
  getScrollTop: vi.fn(() => 0),
  deltaDecorations: vi.fn((oldDecs, newDecs) => {
    return newDecs.length > 0 ? ['mock-dec-1'] : [];
  }),
};

// Mock Monaco Editor component
vi.mock('@monaco-editor/react', () => {
  return {
    default: ({ onMount, onChange, value, options }) => {
      latestEditorOptions = options;
      React.useEffect(() => {
        editorMountCount += 1;
        if (onMount) {
          onMount(mockEditor);
        }
      }, []);

      return <div data-testid="mock-monaco-editor">{value}</div>;
    },
  };
});

describe('CodeEditor Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    latestEditorOptions = null;
    editorMountCount = 0;
    window.scrollTo = vi.fn();
  });

  it('renders the editor header with title, filename, line count, and character count without Python 3.x badge', () => {
    render(
      <CodeEditor
        code="print('hello world')"
        onChange={vi.fn()}
        targetLine={null}
        filename="main.py"
        lineCount={1}
        charCount={20}
      />
    );

    expect(screen.getByText('Python Code Editor')).toBeInTheDocument();
    expect(screen.queryByText('Python 3.x')).not.toBeInTheDocument();
    expect(screen.getByText('main.py')).toBeInTheDocument();
    expect(screen.getByText('1 line')).toBeInTheDocument();
    expect(screen.getByText('20 chars')).toBeInTheDocument();
    expect(screen.getByTestId('mock-monaco-editor')).toHaveTextContent("print('hello world')");
  });

  it('dynamically computes line and character count from code when props are omitted', () => {
    render(
      <CodeEditor
        code={"def test():\n    pass\n"}
        onChange={vi.fn()}
        targetLine={null}
      />
    );

    expect(screen.getByText('main.py')).toBeInTheDocument();
    expect(screen.getByText('3 lines')).toBeInTheDocument();
    expect(screen.getByText('21 chars')).toBeInTheDocument();
  });

  it('displays the placeholder when editor is empty and hides it when code is present', () => {
    const { rerender } = render(
      <CodeEditor code="" onChange={vi.fn()} targetLine={null} />
    );

    // Placeholder is displayed when code is empty
    const placeholder = screen.getByTestId('editor-placeholder');
    expect(placeholder).toBeInTheDocument();
    expect(placeholder).toHaveTextContent('Write or paste your Python code here...');
    expect(placeholder.className).toContain('pointer-events-none');
    expect(placeholder.className).toContain('select-none');

    // Counts remain 0 lines and 0 chars (placeholder is not included in character counts)
    expect(screen.getByText('0 lines')).toBeInTheDocument();
    expect(screen.getByText('0 chars')).toBeInTheDocument();

    // Re-render with code typed/loaded
    rerender(
      <CodeEditor code="x = 10" onChange={vi.fn()} targetLine={null} />
    );

    // Placeholder is hidden immediately
    expect(screen.queryByTestId('editor-placeholder')).not.toBeInTheDocument();
    expect(screen.getByText('1 line')).toBeInTheDocument();
    expect(screen.getByText('6 chars')).toBeInTheDocument();

    // Re-render after clearing code back to empty
    rerender(
      <CodeEditor code="" onChange={vi.fn()} targetLine={null} />
    );

    // Placeholder reappears immediately
    expect(screen.getByTestId('editor-placeholder')).toBeInTheDocument();

    // Whitespace-only code also shows the placeholder
    rerender(
      <CodeEditor code={'   \n  \t  '} onChange={vi.fn()} targetLine={null} />
    );
    expect(screen.getByTestId('editor-placeholder')).toBeInTheDocument();
  });

  it('smoothly scrolls the window to the highlighted line when targetLine is provided', () => {
    const { rerender } = render(
      <CodeEditor code="def foo():\n    pass\n" onChange={vi.fn()} targetLine={null} />
    );

    // Trigger targetLine update
    rerender(
      <CodeEditor
        code="def foo():\n    pass\n"
        onChange={vi.fn()}
        targetLine={{ line: 15, timestamp: Date.now() }}
      />
    );

    // Verify window.scrollTo is called with smooth behavior
    expect(window.scrollTo).toHaveBeenCalledWith(
      expect.objectContaining({
        behavior: 'smooth',
      })
    );
  });

  it('applies and then removes line highlight decoration after timeout', () => {
    vi.useFakeTimers();

    const { rerender } = render(
      <CodeEditor code="def foo():\n    pass\n" onChange={vi.fn()} targetLine={null} />
    );

    rerender(
      <CodeEditor
        code="def foo():\n    pass\n"
        onChange={vi.fn()}
        targetLine={{ line: 10, timestamp: 100 }}
      />
    );

    expect(mockEditor.deltaDecorations).toHaveBeenCalledWith(
      [],
      [
        expect.objectContaining({
          range: expect.objectContaining({ startLineNumber: 10 }),
          options: expect.objectContaining({ className: 'monaco-line-highlight' }),
        }),
      ]
    );

    // Fast-forward past the 2000ms duration
    act(() => {
      vi.advanceTimersByTime(2100);
    });

    // deltaDecorations should have been called with empty new decorations to remove it
    expect(mockEditor.deltaDecorations).toHaveBeenLastCalledWith(
      ['mock-dec-1'],
      []
    );

    vi.useRealTimers();
  });

  it('cleans up previous decoration when jumping to another line before timeout', () => {
    vi.useFakeTimers();

    const { rerender } = render(
      <CodeEditor code="def foo():\n    pass\n" onChange={vi.fn()} targetLine={null} />
    );

    // Jump to line 5
    rerender(
      <CodeEditor
        code="def foo():\n    pass\n"
        onChange={vi.fn()}
        targetLine={{ line: 5, timestamp: 100 }}
      />
    );

    expect(mockEditor.deltaDecorations).toHaveBeenCalledWith(
      [],
      [
        expect.objectContaining({
          range: expect.objectContaining({ startLineNumber: 5 }),
        }),
      ]
    );

    // Quickly jump to line 12 before 2000ms
    act(() => {
      vi.advanceTimersByTime(500);
    });

    rerender(
      <CodeEditor
        code="def foo():\n    pass\n"
        onChange={vi.fn()}
        targetLine={{ line: 12, timestamp: 200 }}
      />
    );

    // Line 5 was cleared on effect cleanup
    expect(mockEditor.deltaDecorations).toHaveBeenCalledWith(
      ['mock-dec-1'],
      []
    );

    // And Line 12 was added
    expect(mockEditor.deltaDecorations).toHaveBeenCalledWith(
      [],
      [
        expect.objectContaining({
          range: expect.objectContaining({ startLineNumber: 12 }),
        }),
      ]
    );

    // Advance past timeout
    act(() => {
      vi.advanceTimersByTime(2100);
    });

    // Final call should have cleared decorations
    expect(mockEditor.deltaDecorations).toHaveBeenLastCalledWith(
      ['mock-dec-1'],
      []
    );

    vi.useRealTimers();
  });

  it('displays the active filename in the editor header when provided', () => {
    render(
      <CodeEditor
        code="print('hello world')"
        onChange={vi.fn()}
        targetLine={null}
        filename="algorithm.py"
      />
    );

    expect(screen.getByText('algorithm.py')).toBeInTheDocument();
  });

  it('triggers onFileDropped when a file is dropped onto the editor container', () => {
    const handleFileDropped = vi.fn();
    render(
      <CodeEditor
        code="print('hello')"
        onChange={vi.fn()}
        targetLine={null}
        onFileDropped={handleFileDropped}
      />
    );

    const testFile = new File(['x = 10\n'], 'test.py', { type: 'text/x-python' });
    const editorContainer = screen.getByTestId('mock-monaco-editor').parentElement;

    // Simulate drop
    fireEvent.drop(editorContainer, {
      dataTransfer: {
        files: [testFile],
      },
    });

    expect(handleFileDropped).toHaveBeenCalledWith(testFile);
  });

  describe('Automatic Layout preference (ON and OFF)', () => {
    let originalResizeObserver;
    let originalIntersectionObserver;
    let resizeCallbacks;
    let intersectionCallbacks;
    let mockObserve;
    let mockDisconnect;

    beforeEach(() => {
      originalResizeObserver = globalThis.ResizeObserver;
      originalIntersectionObserver = globalThis.IntersectionObserver;
      resizeCallbacks = [];
      intersectionCallbacks = [];
      mockObserve = vi.fn();
      mockDisconnect = vi.fn();

      globalThis.ResizeObserver = class MockResizeObserver {
        constructor(cb) {
          resizeCallbacks.push(cb);
        }
        observe = mockObserve;
        disconnect = mockDisconnect;
      };

      globalThis.IntersectionObserver = class MockIntersectionObserver {
        constructor(cb) {
          intersectionCallbacks.push(cb);
        }
        observe = mockObserve;
        disconnect = mockDisconnect;
      };

      vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
        cb(0);
        return 1;
      });
      vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    });

    afterEach(() => {
      globalThis.ResizeObserver = originalResizeObserver;
      globalThis.IntersectionObserver = originalIntersectionObserver;
    });

    const mockEditorPrefs = (overrides = {}) => {
      vi.spyOn(preferencesContext, 'usePreferences').mockReturnValue({
        theme: 'dark',
        editor: {
          ...preferencesContext.DEFAULT_EDITOR_PREFERENCES,
          ...overrides,
        },
        analysis: preferencesContext.DEFAULT_ANALYSIS_PREFERENCES,
      });
    };

    it('uses Monaco automaticLayout option and displays example code when Automatic Layout is ON', () => {
      mockEditorPrefs({ automaticLayout: true, fontSize: 15, tabSize: 2 });
      const exampleCode = "def hello():\n    return 'world'\n";

      render(<CodeEditor code={exampleCode} onChange={vi.fn()} targetLine={null} />);

      expect(screen.getByTestId('mock-monaco-editor')).toHaveTextContent(
        "def hello(): return 'world'"
      );
      expect(latestEditorOptions.automaticLayout).toBe(true);
      expect(latestEditorOptions.fontSize).toBe(15);
      expect(latestEditorOptions.tabSize).toBe(2);
      expect(resizeCallbacks.length).toBe(0);
    });

    it('displays example code and triggers manual editor.layout() across resize, visibility, drawer, and code load events when Automatic Layout is OFF', async () => {
      mockEditorPrefs({ automaticLayout: false, fontSize: 16, wordWrap: 'off' });
      const exampleCode = "def sample_fn(x):\n    return x * 2\n";

      const { rerender } = render(
        <CodeEditor code={exampleCode} onChange={vi.fn()} targetLine={null} />
      );

      expect(screen.getByTestId('mock-monaco-editor')).toHaveTextContent(
        'def sample_fn(x): return x * 2'
      );
      expect(latestEditorOptions.automaticLayout).toBe(false);
      expect(latestEditorOptions.fontSize).toBe(16);
      expect(latestEditorOptions.wordWrap).toBe('off');
      expect(mockEditor.layout).toHaveBeenCalled();
      expect(resizeCallbacks.length).toBe(1);
      expect(intersectionCallbacks.length).toBe(1);

      // 1. Container resizes via ResizeObserver
      mockEditor.layout.mockClear();
      act(() => {
        resizeCallbacks[0]([]);
      });
      expect(mockEditor.layout).toHaveBeenCalledTimes(1);

      // 2. Browser window resizes
      mockEditor.layout.mockClear();
      act(() => {
        window.dispatchEvent(new Event('resize'));
      });
      expect(mockEditor.layout).toHaveBeenCalledTimes(1);

      // 3. Editor panel becomes visible via IntersectionObserver
      mockEditor.layout.mockClear();
      act(() => {
        intersectionCallbacks[0]([{ isIntersecting: true }]);
      });
      expect(mockEditor.layout).toHaveBeenCalledTimes(1);

      // 4. Sidebar/drawer opens or closes (document.body style mutation)
      mockEditor.layout.mockClear();
      act(() => {
        document.body.style.overflow = 'hidden';
      });
      await waitFor(() => {
        expect(mockEditor.layout).toHaveBeenCalled();
      });
      document.body.style.overflow = '';

      // 5. Loading a new example triggers layout and displays new code
      mockEditor.layout.mockClear();
      const advancedExample = "class Analyzer:\n    def run(self):\n        return True\n";
      rerender(
        <CodeEditor code={advancedExample} onChange={vi.fn()} targetLine={null} filename="advanced_demo.py" />
      );
      expect(screen.getByTestId('mock-monaco-editor')).toHaveTextContent(
        'class Analyzer: def run(self): return True'
      );
      expect(mockEditor.layout).toHaveBeenCalled();
      expect(editorMountCount).toBe(1);
    });

    it('preserves editor content, preferences, and avoids recreating the editor when switching Automatic Layout between ON and OFF', () => {
      const preservedCode = "x = 42\nprint(x)\n";
      mockEditorPrefs({ automaticLayout: true, fontSize: 17, tabSize: 2, minimap: true });

      const { rerender } = render(
        <CodeEditor code={preservedCode} onChange={vi.fn()} targetLine={null} />
      );

      expect(editorMountCount).toBe(1);
      expect(latestEditorOptions.automaticLayout).toBe(true);
      expect(screen.getByTestId('mock-monaco-editor')).toHaveTextContent('x = 42 print(x)');

      // Switch Automatic Layout OFF
      mockEditorPrefs({ automaticLayout: false, fontSize: 17, tabSize: 2, minimap: true });
      rerender(<CodeEditor code={preservedCode} onChange={vi.fn()} targetLine={null} />);

      expect(editorMountCount).toBe(1);
      expect(latestEditorOptions.automaticLayout).toBe(false);
      expect(latestEditorOptions.fontSize).toBe(17);
      expect(latestEditorOptions.tabSize).toBe(2);
      expect(latestEditorOptions.minimap).toEqual({ enabled: true });
      expect(screen.getByTestId('mock-monaco-editor')).toHaveTextContent('x = 42 print(x)');
      expect(mockEditor.layout).toHaveBeenCalled();

      // Switch back ON
      mockEditorPrefs({ automaticLayout: true, fontSize: 17, tabSize: 2, minimap: true });
      rerender(<CodeEditor code={preservedCode} onChange={vi.fn()} targetLine={null} />);

      expect(editorMountCount).toBe(1);
      expect(latestEditorOptions.automaticLayout).toBe(true);
      expect(screen.getByTestId('mock-monaco-editor')).toHaveTextContent('x = 42 print(x)');
      expect(mockDisconnect).toHaveBeenCalled();
    });
  });
});
