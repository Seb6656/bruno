import { getRequestLocationParts } from './index';

const collection = {
  name: 'Billing API',
  items: [
    { uid: 'root-req', name: 'Ping', type: 'http-request' },
    {
      uid: 'f1',
      name: 'Refunds',
      type: 'folder',
      items: [
        { uid: 'req-1', name: 'Create / refund', type: 'http-request' },
        { uid: 'f2', name: 'v1/v2', type: 'folder', items: [{ uid: 'deep', name: 'Deep', type: 'http-request' }] }
      ]
    }
  ]
};

describe('getRequestLocationParts', () => {
  it('returns only the collection name for a root request', () => {
    expect(getRequestLocationParts(collection, { uid: 'root-req' })).toEqual(['Billing API']);
  });

  it('lists the folders in order below the collection', () => {
    expect(getRequestLocationParts(collection, { uid: 'deep' })).toEqual(['Billing API', 'Refunds', 'v1/v2']);
  });

  it('keeps a "/" in a folder name intact and leaves the request name out', () => {
    expect(getRequestLocationParts(collection, { uid: 'req-1' })).toEqual(['Billing API', 'Refunds']);
  });
});
