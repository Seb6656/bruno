import React from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { renderHook } from '@testing-library/react';
import useCollectionFolderTree from './index';

const folder = (uid, name, items = [], props = {}) => ({ uid, name, type: 'folder', items, ...props });
const request = (uid, name, seq, props = {}) => ({ uid, name, seq, type: 'http-request', request: {}, ...props });

const collection = {
  uid: 'c1',
  name: 'Billing',
  items: [
    request('r2', 'Second', 2),
    folder('f-b', 'Beta'),
    folder('f-a', 'Alpha', [
      folder('f-nested', 'Nested', [request('r-deep', 'Deep', 1)]),
      request('r-in-a', 'In Alpha', 1),
      request('r-temp', 'Untitled 1', 2, { isTransient: true })
    ]),
    request('r1', 'First', 1),
    request('r-transient', 'Untitled 2', 3, { isTransient: true }),
    folder('f-temp', 'Temp', [], { isTransient: true })
  ]
};

const renderTree = (collectionUid, folderUid) => {
  const store = configureStore({ reducer: { collections: () => ({ collections: [collection] }) } });
  const wrapper = ({ children }) => <Provider store={store}>{children}</Provider>;
  return renderHook(() => useCollectionFolderTree(collectionUid, folderUid), { wrapper }).result.current;
};

const uids = (items) => items.map((i) => i.uid);

describe('useCollectionFolderTree', () => {
  it('returns root folders and requests in sidebar order without transient items', () => {
    const level = renderTree('c1', null);
    expect(uids(level.folders)).toEqual(['f-a', 'f-b']);
    expect(uids(level.requests)).toEqual(['r1', 'r2']);
    expect(level.breadcrumbs).toEqual([]);
    expect(level.folder).toBeNull();
  });

  it('returns the level of a nested folder with its breadcrumb chain', () => {
    const level = renderTree('c1', 'f-nested');
    expect(uids(level.folders)).toEqual([]);
    expect(uids(level.requests)).toEqual(['r-deep']);
    expect(level.breadcrumbs).toEqual([{ uid: 'f-a', name: 'Alpha' }, { uid: 'f-nested', name: 'Nested' }]);
  });

  it('excludes transient requests inside a folder', () => {
    const level = renderTree('c1', 'f-a');
    expect(uids(level.folders)).toEqual(['f-nested']);
    expect(uids(level.requests)).toEqual(['r-in-a']);
    expect(level.folder.uid).toBe('f-a');
  });

  it('falls back to the root for an unknown folder and is empty for an unknown collection', () => {
    expect(uids(renderTree('c1', 'nope').folders)).toEqual(['f-a', 'f-b']);
    expect(renderTree('missing', null)).toMatchObject({ folders: [], requests: [], breadcrumbs: [] });
  });
});
