import get from 'lodash/get';

// Note: Why different labels for the same thing?
// http-request and graphql-request are used inside the app's json representation of a request
// http and graphql are used in Bru DSL as well as collection exports
// We need to eventually standardize the app's DSL to use the same labels as bru DSL
const PRESET_REQUEST_TYPES = {
  http: 'http-request',
  graphql: 'graphql-request',
  grpc: 'grpc-request',
  ws: 'ws-request'
};

export const getRequestType = (collectionPresets) => {
  return PRESET_REQUEST_TYPES[collectionPresets?.requestType] || 'http-request';
};

// The request type and URL a collection's presets pre-fill the New Request form with.
// A collection with no presets (or no collection at all) gives HTTP and an empty URL.
export const getPresetDefaults = (collection) => {
  const presets = get(
    collection,
    collection?.draft?.brunoConfig ? 'draft.brunoConfig.presets' : 'brunoConfig.presets',
    {}
  );

  return {
    requestType: getRequestType(presets),
    requestUrl: presets?.requestUrl || ''
  };
};
