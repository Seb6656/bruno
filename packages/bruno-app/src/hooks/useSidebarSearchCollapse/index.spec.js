import { renderHook, act } from '@testing-library/react';
import useSidebarSearchCollapse from './index';

describe('useSidebarSearchCollapse', () => {
  it('starts empty', () => {
    const { result } = renderHook(() => useSidebarSearchCollapse('api'));
    expect(result.current.searchCollapsedUids.size).toBe(0);
  });

  it('collapses and expands uids during a search', () => {
    const { result } = renderHook(() => useSidebarSearchCollapse('api'));
    act(() => result.current.setSearchCollapsed('a', true));
    act(() => result.current.setSearchCollapsed('b', true));
    expect([...result.current.searchCollapsedUids]).toEqual(['a', 'b']);
    act(() => result.current.setSearchCollapsed('a', false));
    expect([...result.current.searchCollapsedUids]).toEqual(['b']);
  });

  it('forgets everything when the query changes', () => {
    const { result, rerender } = renderHook(({ q }) => useSidebarSearchCollapse(q), { initialProps: { q: 'api' } });
    act(() => result.current.setSearchCollapsed('a', true));
    rerender({ q: 'apis' });
    expect(result.current.searchCollapsedUids.size).toBe(0);
    rerender({ q: 'api' });
    expect(result.current.searchCollapsedUids.size).toBe(0);
  });

  it('is empty and ignores collapses when there is no search', () => {
    const { result, rerender } = renderHook(({ q }) => useSidebarSearchCollapse(q), { initialProps: { q: 'api' } });
    act(() => result.current.setSearchCollapsed('a', true));
    rerender({ q: '' });
    expect(result.current.searchCollapsedUids.size).toBe(0);
    act(() => result.current.setSearchCollapsed('b', true));
    expect(result.current.searchCollapsedUids.size).toBe(0);
  });
});
