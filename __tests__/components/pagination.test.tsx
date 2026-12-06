import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Pagination } from '@/components/ui/pagination';

describe('Pagination component', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, 'scrollTo', { value: vi.fn(), writable: true });
  });

  it('renders nothing when total is 0 or only 1 page without pageSize escalation', () => {
    const { container: empty } = render(
      <Pagination page={1} totalPages={0} total={0} limit={12} onPageChange={vi.fn()} />,
    );
    expect(empty.innerHTML).toBe('');

    const { container: single } = render(
      <Pagination
        page={1}
        totalPages={1}
        total={5}
        limit={12}
        pageSizeOptions={[12, 24]}
        onLimitChange={vi.fn()}
        onPageChange={vi.fn()}
      />,
    );
    expect(single.innerHTML).toBe('');
  });

  it('keeps page-size selector visible when total exceeds minimum pageSize option on single page', () => {
    const onLimitChange = vi.fn();
    render(
      <Pagination
        page={1}
        totalPages={1}
        total={18}
        limit={24}
        pageSizeOptions={[12, 24, 48]}
        onLimitChange={onLimitChange}
        onPageChange={vi.fn()}
      />,
    );

    const select = screen.getByLabelText('Items per page') as HTMLSelectElement;
    expect(select).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();

    fireEvent.change(select, { target: { value: '48' } });
    expect(onLimitChange).toHaveBeenCalledWith(48);
  });

  it('renders accessible summary, page buttons, current page state, and navigation handlers', () => {
    const onPageChange = vi.fn();
    render(
      <Pagination
        page={3}
        totalPages={10}
        total={115}
        limit={12}
        itemLabel="properties"
        onPageChange={onPageChange}
        ariaLabel="Properties pagination"
      />,
    );

    expect(screen.getByRole('navigation', { name: 'Properties pagination' })).toBeInTheDocument();
    expect(screen.getByText('25–36')).toBeInTheDocument();
    expect(screen.getByText('115')).toBeInTheDocument();

    const activeBtn = screen.getByRole('button', { name: 'Go to page 3' });
    expect(activeBtn).toHaveAttribute('aria-current', 'page');

    fireEvent.click(screen.getByRole('button', { name: 'Go to page 4' }));
    expect(onPageChange).toHaveBeenCalledWith(4);

    const [prevBtn] = screen.getAllByRole('button', { name: 'Go to previous page' });
    fireEvent.click(prevBtn);
    expect(onPageChange).toHaveBeenCalledWith(2);

    const [nextBtn] = screen.getAllByRole('button', { name: 'Go to next page' });
    fireEvent.click(nextBtn);
    expect(onPageChange).toHaveBeenCalledWith(4);
  });

  it('disables Previous on first page and Next on last page', () => {
    const { rerender } = render(
      <Pagination page={1} totalPages={5} total={50} limit={10} onPageChange={vi.fn()} />,
    );

    for (const btn of screen.getAllByRole('button', { name: 'Go to previous page' })) {
      expect(btn).toBeDisabled();
    }
    for (const btn of screen.getAllByRole('button', { name: 'Go to next page' })) {
      expect(btn).not.toBeDisabled();
    }

    rerender(<Pagination page={5} totalPages={5} total={50} limit={10} onPageChange={vi.fn()} />);

    for (const btn of screen.getAllByRole('button', { name: 'Go to previous page' })) {
      expect(btn).not.toBeDisabled();
    }
    for (const btn of screen.getAllByRole('button', { name: 'Go to next page' })) {
      expect(btn).toBeDisabled();
    }
  });

  it('disables all interactive controls while loading', () => {
    const onPageChange = vi.fn();
    render(
      <Pagination
        page={2}
        totalPages={5}
        total={50}
        limit={10}
        isLoading={true}
        pageSizeOptions={[10, 25, 50]}
        onLimitChange={vi.fn()}
        onPageChange={onPageChange}
      />,
    );

    expect(screen.getByLabelText('Items per page')).toBeDisabled();
    for (const btn of screen.getAllByRole('button')) {
      expect(btn).toBeDisabled();
    }
    fireEvent.click(screen.getByRole('button', { name: 'Go to page 3' }));
    expect(onPageChange).not.toHaveBeenCalled();
  });
});
