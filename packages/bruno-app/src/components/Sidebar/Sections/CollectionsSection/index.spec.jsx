import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import { ThemeProvider } from 'styled-components';
import { configureStore } from '@reduxjs/toolkit';
import themes from 'themes/index';
import CollectionsSection from './index';

jest.mock('nanoid', () => ({ customAlphabet: () => () => 'mock-uid' }));
jest.mock('components/Sidebar/ImportCollection', () => () => null);
jest.mock('components/Sidebar/ImportCollectionLocation', () => () => null);
jest.mock('components/Sidebar/BulkImportCollectionLocation', () => () => null);
jest.mock('components/Sidebar/CloneGitRespository', () => () => null);
jest.mock('components/Sidebar/Collections/Collection/RemoveCollections/index', () => () => null);
jest.mock('components/Sidebar/CreateCollection', () => () => null);
jest.mock('components/Sidebar/PostmanPackageReport', () => () => null);
jest.mock('components/WelcomeModal', () => () => null);
jest.mock('hooks/usePostmanPackagePrompt', () => () => ({ postmanPackagePrompt: null, clearPostmanPackagePrompt: jest.fn(), handleImportResolved: jest.fn() }));
jest.mock('hooks/useKeybinding', () => () => {});
jest.mock('hooks/useKeybindingDisplayText', () => () => () => '');
jest.mock('utils/terminal', () => ({ openDevtoolsAndSwitchToTerminal: jest.fn() }));
jest.mock('ui/MenuDropdown', () => ({ children }) => <div>{children}</div>);
jest.mock('components/Sidebar/SidebarSection', () => ({ actions, children }) => <div>{actions}{children}</div>);
jest.mock('components/Sidebar/Collections', () => ({ searchText, setSearchText, debouncedSearchText }) => (
  <div>
    <input data-testid="search" value={searchText} onChange={(e) => setSearchText(e.target.value)} />
    <span data-testid="debounced">{debouncedSearchText}</span>
  </div>
));
jest.mock('providers/ReduxStore/slices/collections/actions', () => ({
  importCollection: jest.fn(),
  importCollectionFromZip: jest.fn(),
  newHttpRequest: jest.fn()
}));

const col = (uid, path, extra = {}) => ({ uid, name: uid, pathname: path, collapsed: false, items: [], ...extra });

const renderSection = () => {
  const actions = [];
  const recorder = () => (next) => (action) => {
    actions.push(action);
    return next(action);
  };
  const workspace = {
    uid: 'w1',
    type: 'default',
    pathname: '/ws',
    collections: [{ path: '/a' }, { path: '/ghost', remote: 'git@x' }, { path: '/b' }]
  };
  const store = configureStore({
    reducer: {
      app: (state = { showSidebarSearch: true, isCreatingCollection: false, preferences: {} }) => state,
      collections: (state = { collections: [col('a', '/a'), col('b', '/b'), col('other', '/elsewhere')], collectionSortOrder: 'default' }) => state,
      workspaces: (state = { workspaces: [workspace], activeWorkspaceUid: 'w1' }) => state
    },
    middleware: (getDefault) => getDefault({ serializableCheck: false, immutableCheck: false }).concat(recorder)
  });
  render(
    <Provider store={store}>
      <ThemeProvider theme={themes.light}>
        <CollectionsSection />
      </ThemeProvider>
    </Provider>
  );
  return { actions };
};

describe('CollectionsSection Collapse all button', () => {
  it('dispatches collapseAllCollections for the loaded workspace collections only', () => {
    const { actions } = renderSection();
    const button = screen.getByTestId('collections-header-collapse-all');
    expect(button).toBeEnabled();
    expect(button).toHaveAttribute('title', 'Collapse all');
    expect(screen.getByTestId('collections-header-collapse-all-wrapper')).not.toHaveAttribute('title');
    expect(button).not.toHaveClass('pointer-events-none');
    fireEvent.click(button);
    expect(actions).toEqual([
      { type: 'collections/collapseAllCollections', payload: { collectionUids: ['a', 'b'] } }
    ]);
  });

  it('is disabled with an explanatory label during a search and dispatches nothing', () => {
    jest.useFakeTimers();
    try {
      const { actions } = renderSection();
      fireEvent.change(screen.getByTestId('search'), { target: { value: 'abc' } });
      // the button follows the raw text, so it is disabled before the debounce settles
      const button = screen.getByTestId('collections-header-collapse-all');
      expect(screen.getByTestId('debounced')).toHaveTextContent(/^$/);
      expect(button).toBeDisabled();
      act(() => { jest.advanceTimersByTime(400); });
      expect(screen.getByTestId('debounced')).toHaveTextContent('abc');
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute('title', 'Clear the search to collapse all');
      // A disabled button gets no hover tooltip in Chromium, so the wrapper carries it and the button passes the pointer through.
      expect(screen.getByTestId('collections-header-collapse-all-wrapper')).toHaveAttribute('title', 'Clear the search to collapse all');
      expect(button).toHaveClass('pointer-events-none');
      fireEvent.click(button);
      expect(actions.filter((a) => a.type === 'collections/collapseAllCollections')).toEqual([]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('enables the button again once the search is cleared', () => {
    renderSection();
    fireEvent.change(screen.getByTestId('search'), { target: { value: 'abc' } });
    fireEvent.change(screen.getByTestId('search'), { target: { value: '' } });
    expect(screen.getByTestId('collections-header-collapse-all')).toBeEnabled();
  });
});
