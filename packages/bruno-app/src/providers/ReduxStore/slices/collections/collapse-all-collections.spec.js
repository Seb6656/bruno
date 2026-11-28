jest.mock('nanoid', () => ({
  customAlphabet: () => () => 'mock-uid'
}));

import reducer, { collapseAllCollections } from 'providers/ReduxStore/slices/collections';

const folder = (uid, items = []) => ({ uid, type: 'folder', collapsed: false, items });
const col = (uid, items = []) => ({ uid, collapsed: false, items });

describe('collapseAllCollections', () => {
  it('collapses the listed collections and every folder inside them', () => {
    const state = { collections: [col('a', [folder('f1', [folder('f2')])]), col('b', [folder('f3')]), col('c', [folder('f4')])] };
    const next = reducer(state, collapseAllCollections({ collectionUids: ['a', 'b'] }));

    expect(next.collections[0].collapsed).toBe(true);
    expect(next.collections[0].items[0].collapsed).toBe(true);
    expect(next.collections[0].items[0].items[0].collapsed).toBe(true);
    expect(next.collections[1].collapsed).toBe(true);
    expect(next.collections[1].items[0].collapsed).toBe(true);
  });

  it('leaves collections that are not listed untouched', () => {
    const state = { collections: [col('a', [folder('f1')]), col('c', [folder('f4')])] };
    const next = reducer(state, collapseAllCollections({ collectionUids: ['a'] }));

    expect(next.collections[1].collapsed).toBe(false);
    expect(next.collections[1].items[0].collapsed).toBe(false);
  });

  it('ignores unknown uids and an empty list', () => {
    const state = { collections: [col('a')] };
    expect(reducer(state, collapseAllCollections({ collectionUids: ['zzz'] })).collections[0].collapsed).toBe(false);
    expect(reducer(state, collapseAllCollections({ collectionUids: [] })).collections[0].collapsed).toBe(false);
  });
});
