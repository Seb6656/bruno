import { useState, useCallback } from 'react';

const EMPTY_SET = new Set();

/**
 * Tracks which sidebar collections/folders the user collapsed during the current search.
 * Search forces matches open; this temporary set lets the user fold them anyway.
 * It is keyed on the (debounced) query, so any query change forgets it, and it never
 * touches the saved Redux `collapsed` state.
 *
 * @param {string} query - the debounced, trimmed search query ('' means no search)
 * @returns {{
 *   searchCollapsedUids: Set<string>,
 *   setSearchCollapsed: (uid: string, collapsed: boolean) => void
 * }}
 */
const useSidebarSearchCollapse = (query) => {
  const [state, setState] = useState({ query: '', uids: EMPTY_SET });

  // Forget the set as soon as the query changes (React's adjust-state-during-render pattern, no effect needed),
  // so returning to an earlier query doesn't resurrect old collapses.
  if (state.query !== query) {
    setState({ query, uids: EMPTY_SET });
  }

  const searchCollapsedUids = query && state.query === query ? state.uids : EMPTY_SET;

  const setSearchCollapsed = useCallback((uid, collapsed) => {
    if (!query) return;
    setState((prev) => {
      const base = prev.query === query ? prev.uids : EMPTY_SET;
      if (base.has(uid) === collapsed) return prev;
      const uids = new Set(base);
      if (collapsed) {
        uids.add(uid);
      } else {
        uids.delete(uid);
      }
      return { query, uids };
    });
  }, [query]);

  return { searchCollapsedUids, setSearchCollapsed };
};

export default useSidebarSearchCollapse;
