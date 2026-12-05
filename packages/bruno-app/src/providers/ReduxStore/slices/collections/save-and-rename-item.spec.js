import { saveAndRenameItem } from './actions';

const COLLECTION_UID = 'col-1';
const REQ_UID = 'a'.repeat(21);

const makeRequest = (overrides = {}) => ({
  uid: REQ_UID,
  type: 'http-request',
  name: 'Get user',
  filename: 'Get user.bru',
  pathname: '/tmp/col/Get user.bru',
  seq: 1,
  request: { method: 'GET', url: 'https://example.com', headers: [], params: [], body: { mode: 'none' }, auth: { mode: 'none' }, vars: {}, assertions: [] },
  settings: {},
  ...overrides
});

const makeDraft = () => ({ uid: REQ_UID, seq: 1, settings: {}, name: 'Get user', type: 'http-request', request: makeRequest().request });

const makeState = (item, tempDirectories = {}) => ({
  collections: {
    tempDirectories,
    collections: [{ uid: COLLECTION_UID, pathname: '/tmp/col', format: 'bru', items: [item] }]
  }
});

// Run nested thunks against a fixed state, like the real store would
const run = (thunk, state) => {
  const dispatch = jest.fn((action) => (typeof action === 'function' ? action(dispatch, () => state) : action));
  return { dispatch, result: dispatch(thunk) };
};

const channels = () => window.ipcRenderer.invoke.mock.calls.map((call) => call[0]);

describe('saveAndRenameItem', () => {
  beforeEach(() => {
    window.ipcRenderer = { invoke: jest.fn().mockResolvedValue() };
  });

  it('saves a draft before renaming', async () => {
    const item = makeRequest({ draft: makeDraft() });
    const { result } = run(saveAndRenameItem({ itemUid: REQ_UID, collectionUid: COLLECTION_UID, newName: 'Get users' }), makeState(item));
    await result;

    expect(channels()).toEqual(['renderer:save-request', 'renderer:rename-item-name']);
  });

  it('does not save when there is no draft', async () => {
    const { result } = run(saveAndRenameItem({ itemUid: REQ_UID, collectionUid: COLLECTION_UID, newName: 'Get users' }), makeState(makeRequest()));
    await result;

    expect(channels()).toEqual(['renderer:rename-item-name']);
  });

  it('does not save a folder that has a draft', async () => {
    const folder = { uid: 'f-1', type: 'folder', name: 'Refunds', filename: 'Refunds', pathname: '/tmp/col/Refunds', items: [], draft: { name: 'Refunds' } };
    const { result } = run(saveAndRenameItem({ itemUid: 'f-1', collectionUid: COLLECTION_UID, newName: 'Refunds 2' }), makeState(folder));
    await result;

    expect(channels()).toEqual(['renderer:rename-item-name']);
  });

  it('passes newFilename through when given and renames the file', async () => {
    const { result } = run(
      saveAndRenameItem({ itemUid: REQ_UID, collectionUid: COLLECTION_UID, newName: 'Get users', newFilename: 'Get users' }),
      makeState(makeRequest())
    );
    await result;

    expect(window.ipcRenderer.invoke).toHaveBeenCalledWith(
      'renderer:rename-item-filename',
      expect.objectContaining({ newName: 'Get users', newFilename: 'Get users' })
    );
  });

  it('omits the filename when none is given', async () => {
    const { result } = run(saveAndRenameItem({ itemUid: REQ_UID, collectionUid: COLLECTION_UID, newName: 'Get users' }), makeState(makeRequest()));
    await result;

    expect(window.ipcRenderer.invoke).toHaveBeenCalledWith(
      'renderer:rename-item-name',
      expect.objectContaining({ newName: 'Get users' })
    );
    expect(channels()).not.toContain('renderer:rename-item-filename');
  });

  it('rejects an invalid name or filename before any IPC call', async () => {
    const state = makeState(makeRequest({ draft: makeDraft() }));

    await expect(run(saveAndRenameItem({ itemUid: REQ_UID, collectionUid: COLLECTION_UID, newName: '' }), state).result)
      .rejects.toThrow('name is required');
    await expect(run(saveAndRenameItem({ itemUid: REQ_UID, collectionUid: COLLECTION_UID, newName: 'x'.repeat(256) }), state).result)
      .rejects.toThrow('must be 255 characters or less');
    await expect(run(saveAndRenameItem({ itemUid: REQ_UID, collectionUid: COLLECTION_UID, newName: 'ok', newFilename: 'collection' }), state).result)
      .rejects.toThrow('reserved in bruno');

    expect(window.ipcRenderer.invoke).not.toHaveBeenCalled();
  });

  it('rejects for a transient request without any IPC call', async () => {
    const item = makeRequest({ isTransient: true });
    await expect(run(saveAndRenameItem({ itemUid: REQ_UID, collectionUid: COLLECTION_UID, newName: 'New' }), makeState(item)).result)
      .rejects.toThrow('not saved yet');
    expect(window.ipcRenderer.invoke).not.toHaveBeenCalled();
  });

  it('rejects when the collection or item is missing', async () => {
    const state = makeState(makeRequest());
    await expect(run(saveAndRenameItem({ itemUid: REQ_UID, collectionUid: 'nope', newName: 'New' }), state).result)
      .rejects.toThrow('Collection not found');
    await expect(run(saveAndRenameItem({ itemUid: 'nope', collectionUid: COLLECTION_UID, newName: 'New' }), state).result)
      .rejects.toThrow('Unable to locate item');
  });

  it('marks a failed save and does not rename', async () => {
    window.ipcRenderer.invoke = jest.fn().mockRejectedValue(new Error('disk full'));
    const item = makeRequest({ draft: makeDraft() });

    const error = await run(saveAndRenameItem({ itemUid: REQ_UID, collectionUid: COLLECTION_UID, newName: 'Get users' }), makeState(item)).result
      .catch((e) => e);

    expect(error).toBeInstanceOf(Error);
    expect(error.renameStep).toBe('save');
    expect(channels()).toEqual(['renderer:save-request']);
  });
});
