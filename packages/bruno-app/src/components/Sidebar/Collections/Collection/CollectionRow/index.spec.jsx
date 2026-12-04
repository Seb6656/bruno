import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { Provider } from 'react-redux';
import { ThemeProvider } from 'styled-components';
import { configureStore } from '@reduxjs/toolkit';
import themes from 'themes/index';
import CollectionRow from './index';
import { mountCollection } from 'providers/ReduxStore/slices/collections/actions';

jest.mock('providers/ReduxStore/slices/collections/actions', () => ({
  ...jest.requireActual('providers/ReduxStore/slices/collections/actions'),
  mountCollection: jest.fn(() => ({ type: 'test/mountCollection' }))
}));

jest.mock('react-dnd', () => ({
  useDrag: () => [{ isDragging: false }, jest.fn(), jest.fn()],
  useDrop: () => [{ isOver: false }, jest.fn()]
}));
jest.mock('react-dnd-html5-backend', () => ({ getEmptyImage: () => null }));
jest.mock('components/Sidebar/SidebarAccordionContext', () => ({
  useSidebarAccordion: () => ({ dropdownContainerRef: { current: null } })
}));
jest.mock('hooks/useSidebarSelectionClick', () => () => jest.fn());
jest.mock('utils/beta-features', () => ({
  BETA_FEATURES: { MOCK_SERVER: 'mock-server' },
  useBetaFeature: () => false
}));
jest.mock('../GenerateDocumentation', () => () => null);
jest.mock('ui/MenuDropdown', () => ({ children }) => <div>{children}</div>);

const request = (uid) => ({ uid, type: 'http-request', request: {} });
const folder = (uid, items) => ({ uid, type: 'folder', items });

const makeCollection = (overrides = {}) => ({
  uid: 'c1',
  name: 'My API',
  pathname: '/tmp/my-api',
  mountStatus: 'mounted',
  isLoading: false,
  collapsed: true,
  items: [request('r1'), folder('f1', [request('r2'), request('r3')])],
  ...overrides
});

const renderRow = ({
  preferences = {},
  collection = makeCollection(),
  isFirst = false,
  searchText = '',
  activeTabUid = null,
  isCollapsed,
  onSetSearchCollapsed
} = {}) => {
  const actions = [];
  const recorder = () => (next) => (action) => {
    actions.push(action);
    return next(action);
  };
  const store = configureStore({
    reducer: {
      app: (state = { preferences, clipboard: { hasCopiedItems: false } }) => state,
      collections: (state = { selectedSidebarUids: [], collectionSortOrder: 'default', collections: [] }) => state,
      workspaces: (state = { workspaces: [], activeWorkspaceUid: null }) => state,
      tabs: (state = { tabs: activeTabUid ? [{ uid: activeTabUid, collectionUid: activeTabUid, type: 'collection-settings' }] : [], activeTabUid }) => state
    },
    middleware: (getDefault) => getDefault({ serializableCheck: false, immutableCheck: false }).concat(recorder)
  });
  const utils = render(
    <Provider store={store}>
      <ThemeProvider theme={themes.light}>
        <CollectionRow
          collection={collection}
          searchText={searchText}
          isFirst={isFirst}
          isCollapsed={isCollapsed}
          onSetSearchCollapsed={onSetSearchCollapsed}
        />
      </ThemeProvider>
    </Provider>
  );
  return { ...utils, actions };
};

const clickName = (target) => fireEvent.click(target, { detail: 1 });
const types = (actions) => actions.map((a) => a.type);

describe('CollectionRow large rows', () => {
  it('renders no subtitle, large class or divider when the preference is off', () => {
    const { container } = renderRow();
    expect(screen.queryByTestId('sidebar-collection-row-subtitle')).not.toBeInTheDocument();
    expect(screen.getByTestId('sidebar-collection-row')).not.toHaveClass('large');
    expect(container.querySelector('.large-collection-divider')).toBeNull();
  });

  it('counts requests only, not folders, when on', () => {
    renderRow({ preferences: { display: { largeCollectionRows: true } } });
    expect(screen.getByTestId('sidebar-collection-row')).toHaveClass('large');
    expect(screen.getByTestId('sidebar-collection-row-subtitle')).toHaveTextContent('3 requests');
  });

  it('shows Not loaded for an unmounted collection', () => {
    renderRow({
      preferences: { display: { largeCollectionRows: true } },
      collection: makeCollection({ mountStatus: 'unmounted', items: [] })
    });
    expect(screen.getByTestId('sidebar-collection-row-subtitle')).toHaveTextContent('Not loaded');
  });

  it('shows Loading… while mounted but still loading', () => {
    renderRow({
      preferences: { display: { largeCollectionRows: true } },
      collection: makeCollection({ isLoading: true })
    });
    expect(screen.getByTestId('sidebar-collection-row-subtitle')).toHaveTextContent('Loading…');
  });

  it('draws the divider only when on and not the first row', () => {
    const prefs = { display: { largeCollectionRows: true } };
    const first = renderRow({ preferences: prefs, isFirst: true });
    expect(first.container.querySelector('.large-collection-divider')).toBeNull();
    first.unmount();
    const second = renderRow({ preferences: prefs, isFirst: false });
    expect(second.container.querySelector('.large-collection-divider')).not.toBeNull();
  });
});

describe('CollectionRow search highlight', () => {
  it.each([false, true])('bolds the matched part of the name (large rows: %s)', (largeCollectionRows) => {
    renderRow({ preferences: { display: { largeCollectionRows } }, searchText: 'api' });
    const match = screen.getByTestId('sidebar-search-match');
    expect(match).toHaveTextContent('API');
    expect(match.closest('#sidebar-collection-name')).toHaveAttribute('title', 'My API');
  });

  it('renders no bold without a match', () => {
    renderRow({ searchText: 'zzz' });
    expect(screen.queryByTestId('sidebar-search-match')).not.toBeInTheDocument();
  });
});

describe('CollectionRow click to collapse', () => {
  const expanded = () => makeCollection({ collapsed: false });

  it('collapses a focused, expanded collection without opening a tab', () => {
    const { actions } = renderRow({ collection: expanded(), activeTabUid: 'c1' });
    clickName(screen.getByText('My API'));
    expect(types(actions)).toEqual(['collections/toggleCollection']);
    expect(actions[0].payload).toBe('c1');
  });

  it('collapses when the bold search match inside the name is clicked', () => {
    const onSet = jest.fn();
    const { actions } = renderRow({ collection: expanded(), activeTabUid: 'c1', searchText: 'api', isCollapsed: false, onSetSearchCollapsed: onSet });
    clickName(screen.getByTestId('sidebar-search-match'));
    expect(onSet).toHaveBeenCalledWith('c1', true);
    expect(types(actions)).not.toContain('tabs/addTab');
  });

  it('collapses via the saved state when there is no search', () => {
    const { actions } = renderRow({ collection: expanded(), activeTabUid: 'c1', searchText: '' });
    clickName(screen.getByText('My API'));
    expect(types(actions)).toEqual(['collections/toggleCollection']);
  });

  it('only opens the settings tab when the expanded collection is not focused', () => {
    const { actions } = renderRow({ collection: expanded() });
    clickName(screen.getByText('My API'));
    expect(types(actions)).toEqual(['tabs/addTab']);
  });

  it('expands and selects a collapsed collection', () => {
    const { actions } = renderRow({
      collection: makeCollection({ collapsed: true, securityConfig: { jsSandboxMode: 'safe' } }),
      activeTabUid: 'c1'
    });
    clickName(screen.getByText('My API'));
    expect(types(actions)).toEqual(['collections/toggleCollection', 'tabs/addTab']);
  });

  it('treats a search-collapsed row as collapsed: click expands it via the search set', () => {
    const onSet = jest.fn();
    const { actions } = renderRow({ collection: expanded(), activeTabUid: 'c1', searchText: 'api', isCollapsed: true, onSetSearchCollapsed: onSet });
    clickName(screen.getByTitle('My API'));
    expect(onSet).toHaveBeenCalledWith('c1', false);
    expect(types(actions)).toEqual(['tabs/addTab']);
  });

  it('chevron under search toggles the search set, not the saved state', () => {
    const onSet = jest.fn();
    const { actions } = renderRow({ collection: expanded(), searchText: 'api', isCollapsed: false, onSetSearchCollapsed: onSet });
    fireEvent.click(screen.getByTestId('collection-chevron'), { detail: 1 });
    expect(onSet).toHaveBeenCalledWith('c1', true);
    expect(types(actions)).not.toContain('collections/toggleCollection');
  });

  it('chevron outside search still toggles the saved state', () => {
    const { actions } = renderRow({ collection: expanded() });
    fireEvent.click(screen.getByTestId('collection-chevron'), { detail: 1 });
    expect(types(actions)).toEqual(['collections/toggleCollection']);
  });
});

describe('CollectionRow every click toggles', () => {
  const burst = (target, count) => {
    for (let detail = 1; detail <= count; detail++) fireEvent.click(target, { detail });
  };
  const collapsedSafe = (overrides = {}) => makeCollection({ collapsed: true, securityConfig: { jsSandboxMode: 'safe' }, ...overrides });

  it.each([2, 3])('click %i on an unselected collapsed row still runs the normal path', (count) => {
    const { actions } = renderRow({ collection: collapsedSafe() });
    burst(screen.getByText('My API'), count);
    expect(types(actions)).toEqual(Array(count).fill(['collections/toggleCollection', 'tabs/addTab']).flat());
  });

  it.each([2, 3])('keeps toggling on click %i of a selected expanded row', (count) => {
    const { actions } = renderRow({ collection: makeCollection({ collapsed: false }), activeTabUid: 'c1' });
    burst(screen.getByText('My API'), count);
    expect(types(actions)).toEqual(Array(count).fill('collections/toggleCollection'));
  });

  it('keeps toggling through the search set during a search', () => {
    const onSet = jest.fn();
    renderRow({ collection: makeCollection({ collapsed: false }), activeTabUid: 'c1', searchText: 'api', isCollapsed: false, onSetSearchCollapsed: onSet });
    burst(screen.getByTestId('sidebar-search-match'), 3);
    expect(onSet).toHaveBeenCalledTimes(3);
    expect(onSet).toHaveBeenCalledWith('c1', true);
  });

  it('ignores keyboard-activated clicks (detail 0)', () => {
    const { actions } = renderRow({ collection: collapsedSafe() });
    fireEvent.click(screen.getByText('My API'), { detail: 0 });
    expect(actions).toEqual([]);
  });

  it('does not make the tab permanent on a double-click', () => {
    const { actions } = renderRow({ collection: collapsedSafe() });
    fireEvent.doubleClick(screen.getByText('My API'), { detail: 2 });
    expect(types(actions)).not.toContain('tabs/makeTabPermanent');
  });

  it('mounts an unmounted collection once; a still-mounting one is never re-mounted', () => {
    mountCollection.mockClear();
    const first = renderRow({ collection: collapsedSafe({ mountStatus: 'unmounted' }) });
    clickName(screen.getByText('My API'));
    expect(mountCollection).toHaveBeenCalledTimes(1);
    first.unmount();
    mountCollection.mockClear();
    renderRow({ collection: collapsedSafe({ mountStatus: 'mounting' }) });
    burst(screen.getByText('My API'), 3);
    expect(mountCollection).not.toHaveBeenCalled();
  });

  it('a click on a selected, expanded, still-mounting collection only collapses it', () => {
    mountCollection.mockClear();
    const { actions } = renderRow({ collection: makeCollection({ collapsed: false, mountStatus: 'mounting' }), activeTabUid: 'c1' });
    clickName(screen.getByText('My API'));
    expect(types(actions)).toEqual(['collections/toggleCollection']);
    expect(mountCollection).not.toHaveBeenCalled();
  });
});
