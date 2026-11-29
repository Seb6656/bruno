import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { ThemeProvider } from 'styled-components';
import { configureStore } from '@reduxjs/toolkit';
import themes from 'themes/index';
import CollectionItemRow from './index';

jest.mock('react-dnd', () => ({
  useDrag: () => [{ isDragging: false }, jest.fn(), jest.fn()],
  useDrop: () => [{ isOver: false, canDrop: false }, jest.fn()]
}));
jest.mock('react-dnd-html5-backend', () => ({ getEmptyImage: () => null }));
jest.mock('components/Sidebar/SidebarAccordionContext', () => ({
  useSidebarAccordion: () => ({ dropdownContainerRef: { current: null } })
}));
jest.mock('hooks/useSidebarSelectionClick', () => () => jest.fn());
jest.mock('components/Sidebar/NewRequest', () => () => null);
jest.mock('components/Sidebar/NewFolder', () => () => null);
jest.mock('components/Sidebar/NewApp', () => () => null);
jest.mock('../RenameCollectionItem', () => () => null);
jest.mock('../DeleteCollectionItems', () => () => null);
jest.mock('../IgnoreCollectionItem', () => () => null);
jest.mock('../RunCollectionItem', () => () => null);
jest.mock('../GenerateCodeItem', () => () => null);
jest.mock('../CollectionItemInfo/index', () => () => null);
jest.mock('components/ResponsePane/NetworkError/index', () => () => null);
jest.mock('components/ResponseExample/CreateExampleModal', () => () => null);
jest.mock('utils/terminal', () => ({ openDevtoolsAndSwitchToTerminal: jest.fn() }));
jest.mock('ui/MenuDropdown', () => ({ children }) => <div>{children}</div>);

const FOLDER_PATH = '/tmp/my-api/f1';

const makeFolder = (overrides = {}) => ({
  uid: 'f1',
  name: 'Billing',
  type: 'folder',
  pathname: FOLDER_PATH,
  collapsed: false,
  items: [],
  ...overrides
});

const renderRow = ({ item = makeFolder(), focused = false, searchText = '', isCollapsed, onSetSearchCollapsed } = {}) => {
  const actions = [];
  const recorder = () => (next) => (action) => {
    actions.push(action);
    return next(action);
  };
  const activeTab = { uid: 'f1', collectionUid: 'c1', type: 'folder-settings', pathname: FOLDER_PATH };
  const store = configureStore({
    reducer: {
      app: (state = { isDragging: false, clipboard: { hasCopiedItems: false }, preferences: {} }) => state,
      collections: (state = { selectedSidebarUids: [], collectionSortOrder: 'default', collections: [] }) => state,
      workspaces: (state = { workspaces: [], activeWorkspaceUid: null }) => state,
      tabs: (state = { tabs: focused ? [activeTab] : [], activeTabUid: focused ? 'f1' : null }) => state
    },
    middleware: (getDefault) => getDefault({ serializableCheck: false, immutableCheck: false }).concat(recorder)
  });
  render(
    <Provider store={store}>
      <ThemeProvider theme={themes.light}>
        <CollectionItemRow
          item={item}
          depth={1}
          collectionUid="c1"
          collectionPathname="/tmp/my-api"
          searchText={searchText}
          isCollapsed={isCollapsed}
          onSetSearchCollapsed={onSetSearchCollapsed}
        />
      </ThemeProvider>
    </Provider>
  );
  return { actions };
};

const clickName = (target) => fireEvent.click(target, { detail: 1 });
const types = (actions) => actions.map((a) => a.type);

describe('CollectionItemRow folder click to collapse', () => {
  it('collapses a focused, expanded folder without opening a tab', () => {
    const { actions } = renderRow({ focused: true });
    clickName(screen.getByText('Billing'));
    expect(types(actions)).toEqual(['collections/toggleCollectionItem']);
  });

  it('only opens the settings tab when the expanded folder is not focused', () => {
    const { actions } = renderRow({ focused: false });
    clickName(screen.getByText('Billing'));
    expect(types(actions)).toEqual(['tabs/addTab']);
  });

  it('expands and selects a collapsed folder', () => {
    const { actions } = renderRow({ item: makeFolder({ collapsed: true }), focused: true });
    clickName(screen.getByText('Billing'));
    expect(types(actions)).toEqual(['tabs/addTab', 'collections/toggleCollectionItem']);
  });

  it('collapses via the search set when clicked during a search, leaving the saved state alone', () => {
    const onSet = jest.fn();
    const { actions } = renderRow({ focused: true, searchText: 'bill', isCollapsed: false, onSetSearchCollapsed: onSet });
    clickName(screen.getByTestId('sidebar-search-match'));
    expect(onSet).toHaveBeenCalledWith('f1', true);
    expect(types(actions)).toEqual([]);
  });

  it('expands a search-collapsed folder through the search set', () => {
    const onSet = jest.fn();
    const { actions } = renderRow({ focused: true, searchText: 'bill', isCollapsed: true, onSetSearchCollapsed: onSet });
    clickName(screen.getByTestId('sidebar-search-match'));
    expect(onSet).toHaveBeenCalledWith('f1', false);
    expect(types(actions)).toEqual(['tabs/addTab']);
  });

  it('chevron under search toggles the search set; outside search the saved state', () => {
    const onSet = jest.fn();
    const during = renderRow({ searchText: 'bill', isCollapsed: false, onSetSearchCollapsed: onSet });
    fireEvent.click(screen.getByTestId('folder-chevron'), { detail: 1 });
    expect(onSet).toHaveBeenCalledWith('f1', true);
    expect(during.actions).toEqual([]);
  });

  it('chevron outside search toggles the saved state', () => {
    const { actions } = renderRow();
    fireEvent.click(screen.getByTestId('folder-chevron'), { detail: 1 });
    expect(types(actions)).toEqual(['collections/toggleCollectionItem']);
  });
});

describe('CollectionItemRow folder click bursts', () => {
  const burst = (target, count) => {
    for (let detail = 1; detail <= count; detail++) fireEvent.click(target, { detail });
  };

  it.each([2, 3])('keeps toggling on click %i when the burst began on a focused folder', (count) => {
    const { actions } = renderRow({ focused: true });
    burst(screen.getByText('Billing'), count);
    expect(types(actions)).toEqual(Array(count).fill('collections/toggleCollectionItem'));
  });

  it('ignores click 2 when the burst began on an unfocused folder', () => {
    const { actions } = renderRow({ focused: false });
    burst(screen.getByText('Billing'), 2);
    expect(types(actions)).toEqual(['tabs/addTab']);
  });
});
