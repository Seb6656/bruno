import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import { ThemeProvider } from 'styled-components';
import { configureStore } from '@reduxjs/toolkit';
import themes from 'themes/index';
import { newHttpRequest } from 'providers/ReduxStore/slices/collections/actions';
import NewRequest from './index';
import { getPresetDefaults } from './presets';

let mockPickerProps;
jest.mock('components/CollectionLocationPicker', () => (props) => {
  mockPickerProps = props;
  return <div data-testid="picker">{props.actions}</div>;
});
jest.mock('components/SingleLineEditor/index', () => ({ value, onChange }) => (
  <input data-testid="url-input" value={value} onChange={(e) => onChange(e.target.value)} />
));
jest.mock('components/RequestPane/QueryUrl/HttpMethodSelector', () => () => null);
jest.mock('providers/ReduxStore/slices/collections/actions', () => ({
  newHttpRequest: jest.fn(() => () => Promise.resolve()),
  newGrpcRequest: jest.fn(() => () => Promise.resolve()),
  newWsRequest: jest.fn(() => () => Promise.resolve())
}));

const makeCollection = (uid, extra = {}) => ({
  uid,
  name: uid,
  pathname: `/tmp/${uid}`,
  format: 'bru',
  items: [],
  brunoConfig: {},
  ...extra
});

const collectionA = makeCollection('cA', { items: [{ uid: 'fA', type: 'folder', name: 'A folder', pathname: '/tmp/cA/fA', items: [] }] });
const collectionB = makeCollection('cB', {
  brunoConfig: { presets: { requestType: 'graphql', requestUrl: 'https://b.example' } },
  items: [{ uid: 'fB', type: 'folder', name: 'B folder', pathname: '/tmp/cB/fB', items: [] }]
});

const renderForm = (props = {}) => {
  const store = configureStore({
    reducer: {
      collections: (state = { collections: [collectionA, collectionB] }) => state
    },
    middleware: (getDefault) => getDefault({ serializableCheck: false, immutableCheck: false })
  });
  const onClose = jest.fn();
  render(
    <Provider store={store}>
      <ThemeProvider theme={themes.light}>
        <NewRequest onClose={onClose} {...props} />
      </ThemeProvider>
    </Provider>
  );
  return { onClose };
};

const typeName = (name) => fireEvent.change(screen.getByTestId('request-name'), { target: { value: name } });

describe('NewRequest location', () => {
  beforeEach(() => {
    mockPickerProps = null;
  });

  describe('initial picker value', () => {
    it('starts inside the folder when given a folder and its collection', () => {
      renderForm({ collectionUid: 'cA', item: { uid: 'fA' } });
      expect(mockPickerProps.value).toEqual({ collectionPathname: '/tmp/cA', folderUid: 'fA' });
    });

    it('starts at the collection root when given only a collection', () => {
      renderForm({ collectionUid: 'cA' });
      expect(mockPickerProps.value).toEqual({ collectionPathname: '/tmp/cA', folderUid: null });
    });

    it('starts on the collection list when given nothing', () => {
      renderForm();
      expect(mockPickerProps.value).toBeNull();
    });
  });

  describe('Create button', () => {
    it('is disabled without a location', () => {
      renderForm();
      expect(screen.getByTestId('create-new-request-button')).toBeDisabled();
    });

    it('is enabled with a location', () => {
      renderForm({ collectionUid: 'cA' });
      expect(screen.getByTestId('create-new-request-button')).toBeEnabled();
    });

    it('becomes enabled once the picker moves into a collection', () => {
      renderForm();
      act(() => mockPickerProps.onChange({ collectionPathname: '/tmp/cA', folderUid: null }));
      expect(screen.getByTestId('create-new-request-button')).toBeEnabled();
    });
  });

  describe('submit', () => {
    it('uses the picker location, not the props', async () => {
      renderForm({ collectionUid: 'cA', item: { uid: 'fA' } });
      act(() => mockPickerProps.onChange({ collectionPathname: '/tmp/cB', folderUid: 'fB' }));
      typeName('Get thing');
      fireEvent.click(screen.getByTestId('create-new-request-button'));

      await waitFor(() => expect(newHttpRequest).toHaveBeenCalledTimes(1));
      expect(newHttpRequest).toHaveBeenCalledWith(expect.objectContaining({ collectionUid: 'cB', itemUid: 'fB' }));
    });

    it('creates at the collection root when the picker has no folder', async () => {
      renderForm({ collectionUid: 'cA', item: { uid: 'fA' } });
      act(() => mockPickerProps.onChange({ collectionPathname: '/tmp/cA', folderUid: null }));
      typeName('Get thing');
      fireEvent.click(screen.getByTestId('create-new-request-button'));

      await waitFor(() => expect(newHttpRequest).toHaveBeenCalledTimes(1));
      expect(newHttpRequest).toHaveBeenCalledWith(expect.objectContaining({ collectionUid: 'cA', itemUid: null }));
    });

    it('creates nothing when submitted without a location', async () => {
      renderForm();
      typeName('Get thing');
      fireEvent.submit(screen.getByTestId('request-name').closest('form'));
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(newHttpRequest).not.toHaveBeenCalled();
    });
  });

  describe('collection presets', () => {
    it('starts blank (HTTP, empty URL) with no location', () => {
      renderForm();
      expect(screen.getByTestId('http-request')).toBeChecked();
      expect(screen.getByTestId('url-input')).toHaveValue('');
    });

    it('fills untouched type and URL when moving into a collection with presets', () => {
      renderForm();
      act(() => mockPickerProps.onChange({ collectionPathname: '/tmp/cB', folderUid: null }));
      expect(screen.getByTestId('graphql-request')).toBeChecked();
      expect(screen.getByTestId('url-input')).toHaveValue('https://b.example');
    });

    it('does not overwrite a typed URL or a chosen type', () => {
      renderForm();
      fireEvent.change(screen.getByTestId('url-input'), { target: { value: 'https://mine.example' } });
      fireEvent.click(screen.getByTestId('ws-request'));
      act(() => mockPickerProps.onChange({ collectionPathname: '/tmp/cB', folderUid: null }));
      expect(screen.getByTestId('ws-request')).toBeChecked();
      expect(screen.getByTestId('url-input')).toHaveValue('https://mine.example');
    });

    it('resets pre-filled values when moving to a collection without presets, and keeps the name', () => {
      renderForm({ collectionUid: 'cB' });
      typeName('Keep me');
      expect(screen.getByTestId('url-input')).toHaveValue('https://b.example');
      act(() => mockPickerProps.onChange({ collectionPathname: '/tmp/cA', folderUid: null }));
      expect(screen.getByTestId('http-request')).toBeChecked();
      expect(screen.getByTestId('url-input')).toHaveValue('');
      expect(screen.getByTestId('request-name')).toHaveValue('Keep me');
    });

    it('changes nothing when the picker goes back to the list', () => {
      renderForm({ collectionUid: 'cB' });
      act(() => mockPickerProps.onChange(null));
      expect(screen.getByTestId('graphql-request')).toBeChecked();
      expect(screen.getByTestId('url-input')).toHaveValue('https://b.example');
    });
  });
});

describe('getPresetDefaults', () => {
  it('maps preset type names and falls back to HTTP', () => {
    expect(getPresetDefaults(null)).toEqual({ requestType: 'http-request', requestUrl: '' });
    expect(getPresetDefaults({ brunoConfig: { presets: { requestType: 'grpc', requestUrl: 'x' } } })).toEqual({
      requestType: 'grpc-request',
      requestUrl: 'x'
    });
  });

  it('prefers the draft config', () => {
    const collection = {
      brunoConfig: { presets: { requestType: 'http' } },
      draft: { brunoConfig: { presets: { requestType: 'ws' } } }
    };
    expect(getPresetDefaults(collection).requestType).toBe('ws-request');
  });
});
