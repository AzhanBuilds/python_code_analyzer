import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { HistoryPage } from '../HistoryPage';
import { HistoryCard } from '../HistoryCard';
import { HistoryDrawer } from '../HistoryDrawer';
import * as historyApi from '../../../services/historyApi';

// Mock react-router-dom
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

// Mock AppHeader
vi.mock('../../layout/AppHeader', () => ({
  default: () => <header data-testid="mock-app-header">AppHeader</header>,
}));

const mockRecords = [
  {
    id: 'rec-1',
    filename: 'calculator.py',
    created_at: '2026-03-15T10:30:00Z',
    quality_score: 92,
    quality_rating: 'Excellent',
    status: 'success',
    metrics: {
      total_lines: 45,
      functions: 5,
      classes: 2,
      imports: 4,
      loops: 3,
      conditions: 6,
      comments: 10,
      cyclomatic_complexity: 4,
    },
    summary: {
      warning_count: 2,
      suggestion_count: 1,
      todo_count: 1,
      fixme_count: 1,
    },
    findings: {
      warnings: [{ code: 'W01', message: 'Warning 1' }, { code: 'W02', message: 'Warning 2' }],
      suggestions: [{ code: 'S01', message: 'Suggestion 1' }],
      todos: [{ type: 'TODO', message: 'Refactor this' }],
      fixmes: [{ type: 'FIXME', message: 'Fix this bug' }],
    },
  },
  {
    id: 'rec-2',
    filename: 'broken_script.py',
    created_at: '2026-03-16T14:15:00Z',
    quality_score: null,
    quality_rating: null,
    status: 'error',
    metrics: {
      total_lines: 12,
      functions: 0,
      classes: 0,
      imports: 1,
      loops: 0,
      conditions: 0,
      comments: 0,
      cyclomatic_complexity: 0,
    },
    summary: {
      warning_count: 0,
      suggestion_count: 0,
      todo_count: 0,
      fixme_count: 0,
    },
    findings: {
      warnings: [],
      suggestions: [],
      todos: [],
      fixmes: [],
    },
  },
];

describe('HistoryCard Component', () => {
  it('displays only the 5 required metrics: Valid AST / Syntax Error, Total lines, Warnings, Suggestions, and TODO/FIXME', () => {
    const onLoad = vi.fn();
    const onDelete = vi.fn();

    render(
      <HistoryCard
        item={mockRecords[0]}
        onLoad={onLoad}
        onDelete={onDelete}
        isLoading={false}
      />
    );

    // 1. Status: Valid AST
    const astBadge = screen.getByText('Valid AST');
    expect(astBadge).toBeInTheDocument();
    expect(astBadge.className).toContain('text-xs');
    expect(astBadge.className).toContain('font-medium');
    expect(astBadge.className).toContain('px-3');
    expect(astBadge.className).toContain('py-[5px]');

    // 2. Total Lines
    const linesBadge = screen.getByText('45 lines');
    expect(linesBadge).toBeInTheDocument();
    expect(linesBadge.className).toContain('text-xs');
    expect(linesBadge.className).toContain('font-medium');
    expect(linesBadge.className).toContain('px-3');
    expect(linesBadge.className).toContain('py-[5px]');

    // 3. Warnings
    const warningsBadge = screen.getByText('2 warnings');
    expect(warningsBadge).toBeInTheDocument();
    expect(warningsBadge.className).toContain('text-xs');
    expect(warningsBadge.className).toContain('font-medium');
    expect(warningsBadge.className).toContain('px-3');
    expect(warningsBadge.className).toContain('py-[5px]');

    // 4. Suggestions
    const suggestionsBadge = screen.getByText('1 suggestion');
    expect(suggestionsBadge).toBeInTheDocument();
    expect(suggestionsBadge.className).toContain('text-xs');
    expect(suggestionsBadge.className).toContain('font-medium');
    expect(suggestionsBadge.className).toContain('px-3');
    expect(suggestionsBadge.className).toContain('py-[5px]');

    // 5. TODO / FIXME
    const todoBadge = screen.getByText('2 TODO / FIXME');
    expect(todoBadge).toBeInTheDocument();
    expect(todoBadge.className).toContain('text-xs');
    expect(todoBadge.className).toContain('font-medium');
    expect(todoBadge.className).toContain('px-3');
    expect(todoBadge.className).toContain('py-[5px]');

    // Must NOT display removed metrics:
    expect(screen.queryByText(/functions?/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/classes?/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/imports?/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/loops?/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/conditions?/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/comments?/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/cyclomatic complexity/i)).not.toBeInTheDocument();
  });

  it('displays Syntax Error and zero counts appropriately for broken script', () => {
    render(
      <HistoryCard
        item={mockRecords[1]}
        onLoad={vi.fn()}
        onDelete={vi.fn()}
        isLoading={false}
      />
    );

    expect(screen.getByText('Syntax Error')).toBeInTheDocument();
    expect(screen.getByText('12 lines')).toBeInTheDocument();
    expect(screen.getByText('0 warnings')).toBeInTheDocument();
    expect(screen.getByText('0 suggestions')).toBeInTheDocument();
    expect(screen.getByText('0 TODO / FIXME')).toBeInTheDocument();
  });

  it('preserves filename, score, rating, and load/delete button attributes', () => {
    const onLoad = vi.fn();
    const onDelete = vi.fn();

    render(
      <HistoryCard
        item={mockRecords[0]}
        onLoad={onLoad}
        onDelete={onDelete}
        isLoading={false}
      />
    );

    // Header info
    expect(screen.getByText('calculator.py')).toBeInTheDocument();
    expect(screen.getByText('92/100')).toBeInTheDocument();
    expect(screen.getByText('Excellent')).toBeInTheDocument();

    // Load in Editor button
    const loadBtn = screen.getByRole('button', { name: /Load calculator\.py in Editor/i });
    expect(loadBtn).toBeInTheDocument();
    fireEvent.click(loadBtn);
    expect(onLoad).toHaveBeenCalledWith(mockRecords[0]);

    // Delete button with "Delete analysis" tooltip and aria-label
    const deleteBtn = screen.getByRole('button', { name: 'Delete analysis' });
    expect(deleteBtn).toBeInTheDocument();
    expect(deleteBtn).toHaveAttribute('title', 'Delete analysis');
    fireEvent.click(deleteBtn);
    expect(onDelete).toHaveBeenCalledWith(mockRecords[0]);
  });

  it('renders original drawer history layout when isDrawer is true', () => {
    const onLoad = vi.fn();
    const onDelete = vi.fn();

    render(
      <HistoryCard
        item={mockRecords[0]}
        onLoad={onLoad}
        onDelete={onDelete}
        isLoading={false}
        isDrawer={true}
      />
    );

    // Header info
    expect(screen.getByText('calculator.py')).toBeInTheDocument();
    expect(screen.getByText('92/100')).toBeInTheDocument();
    expect(screen.getByText('Excellent')).toBeInTheDocument();

    // Drawer badges with restored compact sizing
    const drawerAstBadge = screen.getByText('Valid AST');
    expect(drawerAstBadge).toBeInTheDocument();
    expect(drawerAstBadge.className).toContain('text-[10px]');
    expect(drawerAstBadge.className).toContain('font-medium');
    expect(drawerAstBadge.className).toContain('px-2');
    expect(drawerAstBadge.className).toContain('py-0.5');

    const drawerLinesBadge = screen.getByText('45 lines');
    expect(drawerLinesBadge).toBeInTheDocument();
    expect(drawerLinesBadge.className).toContain('text-[10px]');
    expect(drawerLinesBadge.className).toContain('font-medium');
    expect(drawerLinesBadge.className).toContain('px-2');
    expect(drawerLinesBadge.className).toContain('py-0.5');

    expect(screen.getByText('2 warnings')).toBeInTheDocument();
    expect(screen.getByText('1 suggestion')).toBeInTheDocument();
    expect(screen.getByText('2 TODO / FIXME')).toBeInTheDocument();

    // Load in Editor button & Delete analysis record
    const loadBtn = screen.getByRole('button', { name: /Load in Editor/i });
    expect(loadBtn).toBeInTheDocument();
    fireEvent.click(loadBtn);
    expect(onLoad).toHaveBeenCalledWith(mockRecords[0]);

    const deleteBtn = screen.getByTitle('Delete analysis record');
    expect(deleteBtn).toBeInTheDocument();
    fireEvent.click(deleteBtn);
    expect(onDelete).toHaveBeenCalledWith(mockRecords[0]);
  });
});

describe('HistoryPage Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(historyApi, 'getHistory').mockResolvedValue({
      history: mockRecords,
      pagination: {
        page: 1,
        per_page: 8,
        total_records: 2,
        total_pages: 1,
        has_next: false,
        has_prev: false,
      },
    });
    vi.spyOn(historyApi, 'getHistoryDetail').mockResolvedValue(mockRecords[0]);
    vi.spyOn(historyApi, 'deleteHistory').mockResolvedValue({ success: true });
  });

  it('renders history items and header controls', async () => {
    render(
      <BrowserRouter>
        <HistoryPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('calculator.py')).toBeInTheDocument();
    });

    expect(screen.getByText('broken_script.py')).toBeInTheDocument();
    expect(screen.getByText('2 Records')).toBeInTheDocument();
    expect(screen.getByText('Back to Code Analyzer')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /New Analysis/i })).toBeInTheDocument();

    // Header & Description verification
    expect(screen.getByRole('heading', { level: 1, name: 'Analysis History' })).toBeInTheDocument();
    expect(
      screen.getByText('View and manage your saved Python code analyses, quality scores, and reports.')
    ).toBeInTheDocument();

    // Footer verification
    expect(screen.getByText('Python Code Analyzer • v1.0')).toBeInTheDocument();
    expect(screen.getByText('Static Analysis • No Code Execution')).toBeInTheDocument();
  });

  it('loads record into editor when clicking "Load in Editor"', async () => {
    render(
      <BrowserRouter>
        <HistoryPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('calculator.py')).toBeInTheDocument();
    });

    const loadButtons = screen.getAllByRole('button', { name: /Load .* in Editor/i });
    fireEvent.click(loadButtons[0]);

    await waitFor(() => {
      expect(historyApi.getHistoryDetail).toHaveBeenCalledWith('rec-1');
      expect(mockNavigate).toHaveBeenCalledWith('/', {
        state: { loadRecord: mockRecords[0] },
      });
    });
  });

  it('opens confirmation dialog on delete and cancels without deleting', async () => {
    render(
      <BrowserRouter>
        <HistoryPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('calculator.py')).toBeInTheDocument();
    });

    const deleteButtons = screen.getAllByRole('button', { name: 'Delete analysis' });
    fireEvent.click(deleteButtons[0]);

    // Confirmation dialog appears
    const dialog = screen.getByRole('dialog', { name: /Delete Analysis Record\?/i });
    expect(dialog).toBeInTheDocument();
    expect(
      screen.getByText(/Are you sure you want to permanently delete the analysis record for/i)
    ).toBeInTheDocument();
    expect(within(dialog).getByText('calculator.py')).toBeInTheDocument();
    expect(screen.getByText(/This action cannot be undone/i)).toBeInTheDocument();

    // Click Cancel
    const cancelBtn = screen.getByRole('button', { name: 'Cancel' });
    fireEvent.click(cancelBtn);

    // Dialog closes, deleteHistory NOT called
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(historyApi.deleteHistory).not.toHaveBeenCalled();
  });

  it('closes confirmation dialog on Escape key', async () => {
    render(
      <BrowserRouter>
        <HistoryPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('calculator.py')).toBeInTheDocument();
    });

    const deleteButtons = screen.getAllByRole('button', { name: 'Delete analysis' });
    fireEvent.click(deleteButtons[0]);

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    // Press Escape
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(historyApi.deleteHistory).not.toHaveBeenCalled();
  });

  it('permanently deletes an analysis when confirmed in the dialog', async () => {
    render(
      <BrowserRouter>
        <HistoryPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('calculator.py')).toBeInTheDocument();
    });

    const deleteButtons = screen.getAllByRole('button', { name: 'Delete analysis' });
    fireEvent.click(deleteButtons[0]);

    // Click "Delete Record" in modal
    const confirmBtn = screen.getByRole('button', { name: 'Delete Record' });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(historyApi.deleteHistory).toHaveBeenCalledWith('rec-1');
    });
  });
});

describe('HistoryDrawer Component', () => {
  it('renders heading and updated description when open', async () => {
    vi.spyOn(historyApi, 'getHistory').mockResolvedValue({
      history: mockRecords,
      pagination: {
        page: 1,
        per_page: 10,
        total_records: 2,
        total_pages: 1,
        has_next: false,
        has_prev: false,
      },
    });

    render(
      <BrowserRouter>
        <HistoryDrawer isOpen={true} onClose={vi.fn()} onLoadRecord={vi.fn()} />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('calculator.py')).toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { level: 2, name: 'Analysis History' })).toBeInTheDocument();
    expect(
      screen.getByText('Quickly access and reload your saved Python code analyses.')
    ).toBeInTheDocument();

    const viewAllLink = screen.getByRole('link', { name: /View All/i });
    expect(viewAllLink).toBeInTheDocument();
    expect(viewAllLink).toHaveAttribute('href', '/history');
    expect(viewAllLink.className).toContain('whitespace-nowrap');
    expect(viewAllLink.className).toContain('shrink-0');
  });

  it('renders consistent Delete Analysis Record confirmation dialog in HistoryDrawer', async () => {
    vi.spyOn(historyApi, 'getHistory').mockResolvedValue({
      history: mockRecords,
      pagination: {
        page: 1,
        per_page: 10,
        total_records: 2,
        total_pages: 1,
        has_next: false,
        has_prev: false,
      },
    });

    render(
      <BrowserRouter>
        <HistoryDrawer isOpen={true} onClose={vi.fn()} onLoadRecord={vi.fn()} />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('calculator.py')).toBeInTheDocument();
    });

    const deleteButtons = screen.getAllByRole('button', { name: 'Delete analysis' });
    fireEvent.click(deleteButtons[0]);

    // Check consistent modal heading and description
    const dialog = screen.getByRole('dialog', { name: /Delete Analysis Record\?/i });
    expect(dialog).toBeInTheDocument();
    expect(
      screen.getByText(/Are you sure you want to permanently delete the analysis record for/i)
    ).toBeInTheDocument();
    expect(within(dialog).getByText('calculator.py')).toBeInTheDocument();
    expect(screen.getByText(/This action cannot be undone/i)).toBeInTheDocument();

    // Cancel closes dialog
    const cancelBtn = screen.getByRole('button', { name: 'Cancel' });
    fireEvent.click(cancelBtn);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders updated empty state in HistoryDrawer when there are no saved analyses', async () => {
    vi.spyOn(historyApi, 'getHistory').mockResolvedValue({
      history: [],
      pagination: {
        page: 1,
        per_page: 8,
        total_records: 0,
        total_pages: 0,
        has_next: false,
        has_prev: false,
      },
    });

    render(
      <BrowserRouter>
        <HistoryDrawer isOpen={true} onClose={vi.fn()} onLoadRecord={vi.fn()} />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 3, name: 'No Analyses Yet' })).toBeInTheDocument();
      expect(
        screen.getByText('Your saved Python code analyses will appear here once you run your first analysis.')
      ).toBeInTheDocument();
      expect(screen.getByText('0 records')).toBeInTheDocument();
    });
  });

  it('renders updated empty state when there are no analysis records in HistoryPage', async () => {
    vi.spyOn(historyApi, 'getHistory').mockResolvedValue({
      history: [],
      pagination: {
        page: 1,
        per_page: 8,
        total_records: 0,
        total_pages: 0,
        has_next: false,
        has_prev: false,
      },
    });

    render(
      <BrowserRouter>
        <HistoryPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 2, name: 'No Analyses Yet' })).toBeInTheDocument();
      expect(
        screen.getByText('Your saved Python code analyses will appear here. Go to the code editor to run your first analysis.')
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Go to Code Editor' })).toBeInTheDocument();
    });

    // Verify search input, rating filter, and sort dropdown are disabled with 0 records
    const searchInput = screen.getByPlaceholderText('Search by filename…');
    expect(searchInput).toBeDisabled();

    const ratingSelect = screen.getByRole('combobox', { name: /Filter by quality rating/i });
    expect(ratingSelect).toBeDisabled();

    const sortSelect = screen.getByRole('combobox', { name: /Sort analyses/i });
    expect(sortSelect).toBeDisabled();

    // Verify Refresh and New Analysis buttons remain enabled
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeEnabled();
    expect(screen.getByRole('link', { name: /New Analysis/i })).toBeInTheDocument();
  });
});

