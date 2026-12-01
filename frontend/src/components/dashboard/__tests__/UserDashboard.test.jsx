import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { UserDashboard } from '../UserDashboard';
import { QualityTrendChart } from '../QualityTrendChart';
import * as dashboardApi from '../../../services/dashboardApi';
import * as authContext from '../../../context/AuthContext';

// Mock react-router-dom navigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('QualityTrendChart Component', () => {
  it('renders empty state when data has 0 points', () => {
    render(<QualityTrendChart data={[]} />);
    expect(screen.getByText('No Quality Data Yet')).toBeInTheDocument();
    expect(
      screen.getByText(/Your code quality trend will appear here once you save your first analysis./i)
    ).toBeInTheDocument();
  });

  it('renders SVG chart with single score point when data has 1 point', () => {
    render(<QualityTrendChart data={[{ id: 1, score: 90, filename: 'test.py' }]} />);
    expect(screen.getByText('Code Quality Trend')).toBeInTheDocument();
    expect(screen.getByText('90/100')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /quality score trend/i })).toBeInTheDocument();
  });

  it('renders SVG chart when data has 2 or more scored points', () => {
    const trendData = [
      { id: 1, score: 80, created_at: '2026-03-01T10:00:00Z', filename: 'one.py' },
      { id: 2, score: 95, created_at: '2026-03-02T10:00:00Z', filename: 'two.py' },
    ];
    render(<QualityTrendChart data={trendData} />);
    expect(screen.getByText('Code Quality Trend')).toBeInTheDocument();
    expect(screen.getByText('95/100')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /quality score trend/i })).toBeInTheDocument();
  });

  it('displays point details when hovering over a point in QualityTrendChart', () => {
    const trendData = [
      { id: 1, score: 85, created_at: '2026-03-01T10:00:00Z', filename: 'script_alpha.py', quality_rating: 'Good' },
      { id: 2, score: 95, created_at: '2026-03-02T10:00:00Z', filename: 'script_beta.py', quality_rating: 'Excellent' },
    ];
    render(<QualityTrendChart data={trendData} />);

    const pointButtons = screen.getAllByRole('button', { name: /Score/i });
    expect(pointButtons.length).toBe(2);

    // Hover over the first point
    fireEvent.mouseEnter(pointButtons[0]);

    // Check that detailed tooltip card is displayed
    expect(screen.getByText('script_alpha.py')).toBeInTheDocument();
    expect(screen.getByText('85/100')).toBeInTheDocument();
    expect(screen.getByText('Good')).toBeInTheDocument();
    expect(screen.getByText('#1 of 2')).toBeInTheDocument();
  });

  it('renders all four date filter buttons and filters points dynamically', () => {
    const now = Date.now();
    const twoDaysAgo = new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString();
    const twentyDaysAgo = new Date(now - 20 * 24 * 60 * 60 * 1000).toISOString();
    const sixtyDaysAgo = new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString();
    const oneHundredDaysAgo = new Date(now - 100 * 24 * 60 * 60 * 1000).toISOString();

    const trendData = [
      { id: 1, score: 70, created_at: oneHundredDaysAgo, filename: 'day100.py' },
      { id: 2, score: 80, created_at: sixtyDaysAgo, filename: 'day60.py' },
      { id: 3, score: 85, created_at: twentyDaysAgo, filename: 'day20.py' },
      { id: 4, score: 95, created_at: twoDaysAgo, filename: 'day2.py' },
    ];

    render(<QualityTrendChart data={trendData} />);

    // Verify all 4 filter buttons exist
    const btn7d = screen.getByRole('button', { name: '7D' });
    const btn30d = screen.getByRole('button', { name: '30D' });
    const btn90d = screen.getByRole('button', { name: '90D' });
    const btnAll = screen.getByRole('button', { name: 'All' });

    expect(btn7d).toBeInTheDocument();
    expect(btn30d).toBeInTheDocument();
    expect(btn90d).toBeInTheDocument();
    expect(btnAll).toBeInTheDocument();

    // Default is All Time -> 4 points
    expect(screen.getAllByRole('button', { name: /Score/i }).length).toBe(4);

    // Filter to 7D -> only day2.py
    fireEvent.click(btn7d);
    expect(screen.getAllByRole('button', { name: /Score/i }).length).toBe(1);
    expect(screen.getByText('95/100')).toBeInTheDocument();

    // Filter to 30D -> day2.py and day20.py (2 points)
    fireEvent.click(btn30d);
    expect(screen.getAllByRole('button', { name: /Score/i }).length).toBe(2);

    // Filter to 90D -> day2.py, day20.py, and day60.py (3 points)
    fireEvent.click(btn90d);
    expect(screen.getAllByRole('button', { name: /Score/i }).length).toBe(3);

    // Filter back to All -> 4 points
    fireEvent.click(btnAll);
    expect(screen.getAllByRole('button', { name: /Score/i }).length).toBe(4);
  });

  it('handles multiple analyses on the same date with distinct points and ordered chronologically', () => {
    // 3 analyses on the same date at different times, provided out of order
    const sameDateData = [
      { id: 3, score: 92, created_at: '2026-05-10T16:00:00Z', filename: 'evening.py' },
      { id: 1, score: 75, created_at: '2026-05-10T09:00:00Z', filename: 'morning.py' },
      { id: 2, score: 85, created_at: '2026-05-10T13:30:00Z', filename: 'noon.py' },
    ];

    render(<QualityTrendChart data={sameDateData} />);

    // Renders 3 distinct interactive points
    const points = screen.getAllByRole('button', { name: /Score/i });
    expect(points.length).toBe(3);

    // Verify chronological order: first point is morning (75), second is noon (85), third is evening (92)
    fireEvent.mouseEnter(points[0]);
    expect(screen.getByText('morning.py')).toBeInTheDocument();
    expect(screen.getByText('75/100')).toBeInTheDocument();
    expect(screen.getByText('#1 of 3')).toBeInTheDocument();

    fireEvent.mouseEnter(points[2]);
    expect(screen.getByText('evening.py')).toBeInTheDocument();
    expect(screen.getAllByText('92/100').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('#3 of 3')).toBeInTheDocument();
  });

  it('displays empty filter state when no points match the selected time window and allows reset', () => {
    const oldData = [
      { id: 1, score: 80, created_at: '2025-01-01T10:00:00Z', filename: 'old_analysis.py' },
    ];

    render(<QualityTrendChart data={oldData} />);

    // Initially All Time -> 1 point
    expect(screen.getByText('80/100')).toBeInTheDocument();

    // Select 7D -> no data in last 7 days
    fireEvent.click(screen.getByRole('button', { name: '7D' }));
    expect(screen.getByText('No Analyses in Selected Period')).toBeInTheDocument();

    // Reset to All via button
    fireEvent.click(screen.getByRole('button', { name: 'Reset to All' }));
    expect(screen.getByText('80/100')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Score/i }).length).toBe(1);
  });

  it('renders header, second-row controls, and footer legend as per approved layout', () => {
    const trendData = [
      { id: 1, score: 75, created_at: '2026-03-01T10:00:00Z', filename: 'alpha.py' },
      { id: 2, score: 85, created_at: '2026-03-02T10:00:00Z', filename: 'beta.py' },
      { id: 3, score: 92, created_at: '2026-03-03T10:00:00Z', filename: 'gamma.py' },
    ];

    render(<QualityTrendChart data={trendData} />);

    // Header
    expect(screen.getByText('Code Quality Trend')).toBeInTheDocument();
    expect(
      screen.getByText('Historical quality score progression from saved Python analyses')
    ).toBeInTheDocument();

    // Second row: compact filter buttons
    expect(screen.getByRole('button', { name: '7D' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '30D' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '90D' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All' })).toBeInTheDocument();

    // Second row: Latest score indicator with score out of 100 and net change
    expect(screen.getByText('Latest:')).toBeInTheDocument();
    expect(screen.getByText('92/100')).toBeInTheDocument();
    expect(screen.getByText('+17 net')).toBeInTheDocument();

    // Footer
    expect(screen.getByText('Quality score (0–100)')).toBeInTheDocument();
    expect(screen.getByText('Based on saved analyses')).toBeInTheDocument();
  });

  it('displays "vs previous" badge when comparing exactly two analysis scores', () => {
    const trendData = [
      { id: 1, score: 91, created_at: '2026-03-01T10:00:00Z', filename: 'first.py' },
      { id: 2, score: 62, created_at: '2026-03-02T10:00:00Z', filename: 'second.py' },
    ];

    render(<QualityTrendChart data={trendData} />);
    expect(screen.getByText('62/100')).toBeInTheDocument();
    expect(screen.getByText('-29 vs previous')).toBeInTheDocument();
  });

  it('falls back to "Needs Improvement" label in tooltip for scores below 75 without quality_rating', () => {
    const trendData = [
      { id: 1, score: 65, created_at: '2026-03-01T10:00:00Z', filename: 'needs_work_test.py' },
    ];

    render(<QualityTrendChart data={trendData} />);
    const pointBtn = screen.getByRole('button', { name: /Score 65/i });
    fireEvent.mouseEnter(pointBtn);

    expect(screen.getByText('Needs Improvement')).toBeInTheDocument();
    expect(screen.queryByText('Needs Work')).not.toBeInTheDocument();
  });
});

describe('UserDashboard Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(authContext, 'useAuth').mockReturnValue({
      user: { id: 1, display_name: 'Alice Developer', email: 'alice@example.com' },
      isAuthenticated: true,
      logout: vi.fn(),
    });
  });

  it('renders greeting with authenticated user display name', async () => {
    vi.spyOn(dashboardApi, 'getDashboardStats').mockResolvedValueOnce({
      status: 'success',
      stats: {
        total_analyses: 0,
        average_score: null,
        valid_analyses: 0,
        syntax_errors: 0,
        rating_distribution: { excellent: 0, good: 0, needs_improvement: 0, poor: 0 },
      },
      recent_activity: [],
      quality_trend: [],
    });

    render(
      <BrowserRouter>
        <UserDashboard />
      </BrowserRouter>
    );

    expect(screen.getByText(/Welcome back, Alice Developer/i)).toBeInTheDocument();
    expect(
      screen.getByText("Here's an overview of your Python code quality and analysis activity.")
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('No Analyses Yet')).toBeInTheDocument();
      expect(
        screen.getByText('Your recent Python code analyses and quality scores will appear here.')
      ).toBeInTheDocument();
      expect(screen.getByText('No Quality Data Yet')).toBeInTheDocument();
      expect(
        screen.getByText('Your code quality trend will appear here once you save your first analysis.')
      ).toBeInTheDocument();
    });
  });

  it('renders empty dashboard state when user has zero analyses', async () => {
    vi.spyOn(dashboardApi, 'getDashboardStats').mockResolvedValueOnce({
      status: 'success',
      stats: {
        total_analyses: 0,
        average_score: null,
        valid_analyses: 0,
        syntax_errors: 0,
        rating_distribution: { excellent: 0, good: 0, needs_improvement: 0, poor: 0 },
      },
      recent_activity: [],
      quality_trend: [],
    });

    render(
      <BrowserRouter>
        <UserDashboard />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('No Analyses Yet')).toBeInTheDocument();
      expect(screen.getByText('Analyze Your First Script')).toBeInTheDocument();
      // Syntax Health empty state assertions
      expect(screen.getByText('0 valid syntax checks')).toBeInTheDocument();
      expect(screen.queryByText('(0 valid)')).not.toBeInTheDocument();
      // Quality Distribution empty state assertions
      expect(screen.getByText('No quality ratings yet')).toBeInTheDocument();
    });
  });

  it('renders 4 KPI cards, distribution, and recent activity when data is populated', async () => {
    vi.spyOn(dashboardApi, 'getDashboardStats').mockResolvedValueOnce({
      status: 'success',
      stats: {
        total_analyses: 5,
        average_score: 88.5,
        valid_analyses: 4,
        syntax_errors: 1,
        rating_distribution: {
          excellent: 3,
          good: 1,
          needs_improvement: 0,
          poor: 0,
        },
      },
      recent_activity: [
        {
          id: 101,
          filename: 'matrix_calc.py',
          quality_score: 95,
          quality_rating: 'Excellent',
          status: 'success',
          created_at: '2026-03-01T12:00:00Z',
          metrics: { functions: 5, classes: 1, total_lines: 45 },
        },
        {
          id: 102,
          filename: 'parser_broken.py',
          quality_score: null,
          quality_rating: 'Unavailable',
          status: 'syntax_error',
          created_at: '2026-03-02T14:30:00Z',
          metrics: null,
        },
      ],
      quality_trend: [
        { id: 100, score: 82, created_at: '2026-02-28T10:00:00Z', filename: 'old.py' },
        { id: 101, score: 95, created_at: '2026-03-01T12:00:00Z', filename: 'matrix_calc.py' },
      ],
    });

    render(
      <BrowserRouter>
        <UserDashboard />
      </BrowserRouter>
    );

    // Wait for data to render
    await waitFor(() => {
      expect(screen.getByText('88.5')).toBeInTheDocument();
    });

    // Check KPI Card 1: Total Analyses
    expect(screen.getByText('Total Analyses')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();

    // Check KPI Card 2: Average Quality
    expect(screen.getByText('Average Quality')).toBeInTheDocument();

    // Check KPI Card 3: Syntax Health
    expect(screen.getByText('Syntax Health')).toBeInTheDocument();
    expect(screen.getByText('80%')).toBeInTheDocument(); // 4 / 5 = 80%
    expect(screen.queryByText(/\(\d+\s*valid\)/i)).not.toBeInTheDocument();
    expect(screen.getByText('4 valid syntax checks')).toBeInTheDocument();

    // Check KPI Card 4: Quality Distribution
    expect(screen.getByText('Quality Distribution')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument(); // 3 Excellent

    // Check Section 5: Rating Distribution
    expect(screen.getByText('Quality Rating Distribution')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByText('Excellent Quality Rate')).toBeInTheDocument();
    expect(screen.getByText('3 of 5 analyses rated Excellent')).toBeInTheDocument();

    // Check Section 7: Recent Analyses
    expect(screen.getByText('matrix_calc.py')).toBeInTheDocument();
    expect(screen.getAllByText('95/100').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Valid AST')).toBeInTheDocument();
    expect(screen.getByText('parser_broken.py')).toBeInTheDocument();
    expect(screen.getAllByText('Syntax Error').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Load in Editor').length).toBe(2);
  });

  it('renders error alert with retry button when API fails', async () => {
    const fetchSpy = vi
      .spyOn(dashboardApi, 'getDashboardStats')
      .mockRejectedValueOnce(new Error('Network error 500'))
      .mockResolvedValueOnce({
        status: 'success',
        stats: {
          total_analyses: 0,
          average_score: null,
          valid_analyses: 0,
          syntax_errors: 0,
          rating_distribution: { excellent: 0, good: 0, needs_improvement: 0, poor: 0 },
        },
        recent_activity: [],
        quality_trend: [],
      });

    render(
      <BrowserRouter>
        <UserDashboard />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Failed to load dashboard data')).toBeInTheDocument();
      expect(screen.getByText('Network error 500')).toBeInTheDocument();
    });

    // Click retry
    const retryBtn = screen.getByRole('button', { name: /retry/i });
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2);
      expect(screen.getByText('No Analyses Yet')).toBeInTheDocument();
    });
  });

  it('filters recent analyses when clicking quality distribution categories and clears filter', async () => {
    vi.spyOn(dashboardApi, 'getDashboardStats').mockResolvedValueOnce({
      status: 'success',
      stats: {
        total_analyses: 3,
        average_score: 85.0,
        valid_analyses: 2,
        syntax_errors: 1,
        rating_distribution: {
          excellent: 1,
          good: 1,
          needs_improvement: 0,
          poor: 0,
        },
      },
      recent_activity: [
        {
          id: 1,
          filename: 'alpha_excellent.py',
          quality_score: 95,
          quality_rating: 'Excellent',
          status: 'success',
          created_at: '2026-03-01T10:00:00Z',
        },
        {
          id: 2,
          filename: 'beta_good.py',
          quality_score: 80,
          quality_rating: 'Good',
          status: 'success',
          created_at: '2026-03-01T11:00:00Z',
        },
        {
          id: 3,
          filename: 'gamma_syntax.py',
          quality_score: null,
          quality_rating: 'Unavailable',
          status: 'syntax_error',
          created_at: '2026-03-01T12:00:00Z',
        },
      ],
      quality_trend: [],
    });

    render(
      <BrowserRouter>
        <UserDashboard />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('alpha_excellent.py')).toBeInTheDocument();
      expect(screen.getByText('beta_good.py')).toBeInTheDocument();
      expect(screen.getByText('gamma_syntax.py')).toBeInTheDocument();
    });

    // Click on the Excellent category button in the legend
    const excellentCategoryBtn = screen.getByRole('button', { name: 'Filter by Excellent rating' });
    fireEvent.click(excellentCategoryBtn);

    // Only alpha_excellent.py should remain in recent analyses
    expect(screen.getByText('alpha_excellent.py')).toBeInTheDocument();
    expect(screen.queryByText('beta_good.py')).not.toBeInTheDocument();
    expect(screen.queryByText('gamma_syntax.py')).not.toBeInTheDocument();

    // Active filter badge is displayed
    expect(screen.getByTitle('Remove category filter')).toBeInTheDocument();

    // Click remove category filter button
    fireEvent.click(screen.getByTitle('Remove category filter'));

    // All items should return
    expect(screen.getByText('alpha_excellent.py')).toBeInTheDocument();
    expect(screen.getByText('beta_good.py')).toBeInTheDocument();
    expect(screen.getByText('gamma_syntax.py')).toBeInTheDocument();
  });

  it('supports sorting recent analyses by score and filename', async () => {
    vi.spyOn(dashboardApi, 'getDashboardStats').mockResolvedValueOnce({
      status: 'success',
      stats: {
        total_analyses: 2,
        average_score: 80.0,
        valid_analyses: 2,
        syntax_errors: 0,
        rating_distribution: { excellent: 1, good: 1, needs_improvement: 0, poor: 0 },
      },
      recent_activity: [
        { id: 1, filename: 'z_script.py', quality_score: 95, created_at: '2026-03-01T10:00:00Z' },
        { id: 2, filename: 'a_script.py', quality_score: 75, created_at: '2026-03-02T10:00:00Z' },
      ],
      quality_trend: [],
    });

    render(
      <BrowserRouter>
        <UserDashboard />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('z_script.py')).toBeInTheDocument();
      expect(screen.getByText('a_script.py')).toBeInTheDocument();
    });

    const sortSelect = screen.getByLabelText('Sort recent analyses');
    expect(sortSelect).toBeInTheDocument();

    // Sort by filename A-Z
    fireEvent.change(sortSelect, { target: { value: 'filename_asc' } });
    expect(sortSelect.value).toBe('filename_asc');

    // Sort by highest score
    fireEvent.change(sortSelect, { target: { value: 'score_desc' } });
    expect(sortSelect.value).toBe('score_desc');
  });

  it('supports pagination on recent analyses when exceeding page size', async () => {
    const activities = Array.from({ length: 8 }).map((_, i) => ({
      id: i + 1,
      filename: `script_${i + 1}.py`,
      quality_score: 80 + i,
      quality_rating: 'Good',
      status: 'success',
      created_at: `2026-03-0${i + 1}T10:00:00Z`,
      metrics: { total_lines: 20 + i, functions: 2, classes: 1 },
    }));

    vi.spyOn(dashboardApi, 'getDashboardStats').mockResolvedValueOnce({
      status: 'success',
      stats: {
        total_analyses: 8,
        average_score: 84.0,
        valid_analyses: 8,
        syntax_errors: 0,
        rating_distribution: { excellent: 2, good: 6, needs_improvement: 0, poor: 0 },
      },
      recent_activity: activities,
      quality_trend: [],
    });

    render(
      <BrowserRouter>
        <UserDashboard />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Showing 1–5 of 8 analyses/i)).toBeInTheDocument();
    });

    // Page 1 has 5 items
    const nextBtn = screen.getByRole('button', { name: 'Next page' });
    expect(nextBtn).toBeInTheDocument();

    // Go to page 2
    fireEvent.click(nextBtn);
    expect(screen.getByText(/Showing 6–8 of 8 analyses/i)).toBeInTheDocument();

    // Previous page
    const prevBtn = screen.getByRole('button', { name: 'Previous page' });
    fireEvent.click(prevBtn);
    expect(screen.getByText(/Showing 1–5 of 8 analyses/i)).toBeInTheDocument();
  });

  it('renders dynamic singular grammar when total analyses is 1', async () => {
    vi.spyOn(dashboardApi, 'getDashboardStats').mockResolvedValueOnce({
      status: 'success',
      stats: {
        total_analyses: 1,
        average_score: 92.0,
        valid_analyses: 1,
        syntax_errors: 1,
        rating_distribution: { excellent: 1, good: 0, needs_improvement: 0, poor: 0 },
      },
      recent_activity: [
        {
          id: 1,
          filename: 'solo_script.py',
          quality_score: 92,
          quality_rating: 'Excellent',
          status: 'success',
          created_at: '2026-03-01T10:00:00Z',
          metrics: { total_lines: 1, functions: 1, classes: 1 },
        },
      ],
      quality_trend: [],
    });

    render(
      <BrowserRouter>
        <UserDashboard />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('solo_script.py')).toBeInTheDocument();
    });

    // Check singular analysis
    expect(screen.getByText('analysis')).toBeInTheDocument();
    // Check singular script
    expect(screen.getByText('1 evaluated script')).toBeInTheDocument();
    // Check valid syntax check
    expect(screen.getByText('1 valid syntax check')).toBeInTheDocument();
    // Check singular line, function, class
    expect(screen.getByText('• 1 line')).toBeInTheDocument();
    expect(screen.getByText('• 1 function')).toBeInTheDocument();
    expect(screen.getByText('• 1 class')).toBeInTheDocument();
  });

  it('displays "Needs Improvement" in distribution legend and filters recent analyses', async () => {
    vi.spyOn(dashboardApi, 'getDashboardStats').mockResolvedValueOnce({
      status: 'success',
      stats: {
        total_analyses: 2,
        average_score: 70.0,
        valid_analyses: 2,
        syntax_errors: 0,
        rating_distribution: { excellent: 0, good: 1, needs_improvement: 1, poor: 0 },
      },
      recent_activity: [
        {
          id: 1,
          filename: 'needs_work.py',
          quality_score: 65,
          quality_rating: 'Needs Improvement',
          status: 'success',
          created_at: '2026-03-01T10:00:00Z',
        },
        {
          id: 2,
          filename: 'good_code.py',
          quality_score: 78,
          quality_rating: 'Good',
          status: 'success',
          created_at: '2026-03-01T11:00:00Z',
        },
      ],
      quality_trend: [],
    });

    render(
      <BrowserRouter>
        <UserDashboard />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('needs_work.py')).toBeInTheDocument();
    });

    // Check that "Needs Improvement (<75)" is displayed and "Needs Work" is absent
    expect(screen.getByText('Needs Improvement (<75)')).toBeInTheDocument();
    expect(screen.queryByText('Needs Work (<75)')).not.toBeInTheDocument();

    // Filter by Needs Improvement rating
    const needsImpBtn = screen.getByRole('button', { name: 'Filter by Needs Improvement rating' });
    fireEvent.click(needsImpBtn);

    expect(screen.getByText('needs_work.py')).toBeInTheDocument();
    expect(screen.queryByText('good_code.py')).not.toBeInTheDocument();
  });

  it('displays quality rating badge after score and formats metadata with uppercase AM/PM without Rating: label', async () => {
    vi.spyOn(dashboardApi, 'getDashboardStats').mockResolvedValueOnce({
      status: 'success',
      stats: {
        total_analyses: 2,
        average_score: 75.0,
        valid_analyses: 2,
        syntax_errors: 0,
        rating_distribution: { excellent: 0, good: 1, needs_improvement: 1, poor: 0 },
      },
      recent_activity: [
        {
          id: 1,
          filename: 'advanced_demo.py',
          quality_score: 69,
          quality_rating: 'Needs Improvement',
          status: 'success',
          created_at: '2026-11-12T15:36:00Z',
          metrics: { total_lines: 29, functions: 3, classes: 1 },
        },
        {
          id: 2,
          filename: 'high_quality.py',
          quality_score: 92,
          quality_rating: 'Excellent',
          status: 'success',
          created_at: '2026-11-12T09:15:00Z',
          metrics: { total_lines: 100, functions: 10, classes: 2 },
        },
      ],
      quality_trend: [],
    });

    render(
      <BrowserRouter>
        <UserDashboard />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('advanced_demo.py')).toBeInTheDocument();
    });

    // Score and rating badges rendered inside analysis card
    const demoHeading = screen.getByText('advanced_demo.py');
    const demoCard = demoHeading.closest('.rounded-2xl');
    expect(demoCard).toBeInTheDocument();
    expect(within(demoCard).getByText('69/100')).toBeInTheDocument();
    expect(within(demoCard).getByText('Needs Improvement')).toBeInTheDocument();
    expect(within(demoCard).getByText('Valid AST')).toBeInTheDocument();

    const highQualityHeading = screen.getByText('high_quality.py');
    const highQualityCard = highQualityHeading.closest('.rounded-2xl');
    expect(highQualityCard).toBeInTheDocument();
    expect(within(highQualityCard).getByText('92/100')).toBeInTheDocument();
    expect(within(highQualityCard).getByText('Excellent')).toBeInTheDocument();
    expect(within(highQualityCard).getByText('Valid AST')).toBeInTheDocument();

    // "Rating: ..." label is removed
    expect(screen.queryByText(/Rating:/i)).not.toBeInTheDocument();

    // Metadata lines present
    expect(within(demoCard).getByText('• 29 lines')).toBeInTheDocument();
    expect(within(demoCard).getByText('• 3 functions')).toBeInTheDocument();
    expect(within(demoCard).getByText('• 1 class')).toBeInTheDocument();

    // Uppercase AM/PM formatted date
    const dateSpans = screen.getAllByText(/AM|PM/);
    expect(dateSpans.length).toBeGreaterThanOrEqual(2);
  });

  it('scrolls down to recent analyses when clicking a card in Quality Rating Distribution', async () => {
    const scrollIntoViewMock = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollIntoViewMock;

    vi.spyOn(dashboardApi, 'getDashboardStats').mockResolvedValueOnce({
      status: 'success',
      stats: {
        total_analyses: 2,
        average_score: 85.0,
        valid_analyses: 2,
        syntax_errors: 0,
        rating_distribution: { excellent: 1, good: 1, needs_improvement: 0, poor: 0 },
      },
      recent_activity: [
        {
          id: 1,
          filename: 'alpha.py',
          quality_score: 95,
          quality_rating: 'Excellent',
          status: 'success',
          created_at: '2026-11-12T10:00:00Z',
        },
      ],
      quality_trend: [],
    });

    render(
      <BrowserRouter>
        <UserDashboard />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Quality Rating Distribution')).toBeInTheDocument();
    });

    const excellentCard = screen.getByRole('button', { name: 'Filter by Excellent rating' });
    fireEvent.click(excellentCard);

    expect(scrollIntoViewMock).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'start',
    });
  });
});

