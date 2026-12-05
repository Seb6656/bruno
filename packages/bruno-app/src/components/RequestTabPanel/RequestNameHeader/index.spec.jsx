import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { ThemeProvider } from 'styled-components';
import { configureStore } from '@reduxjs/toolkit';
import themes from 'themes/index';
import { saveAndRenameItem } from 'providers/ReduxStore/slices/collections/actions';
import RequestNameHeader from './index';

jest.mock('providers/ReduxStore/slices/collections/actions', () => ({
  saveAndRenameItem: jest.fn()
}));

const collection = {
  uid: 'col-1',
  name: 'Billing API',
  items: [
    {
      uid: 'f1',
      name: 'Refunds',
      type: 'folder',
      items: [{ uid: 'r1', name: 'Create refund', filename: 'Create refund.bru', type: 'http-request', request: {} }]
    },
    { uid: 'r2', name: 'Untitled 1', filename: 'Untitled 1.bru', type: 'http-request', request: {}, isTransient: true }
  ]
};

const renderHeader = (item) => {
  const store = configureStore({ reducer: (state = {}) => state });
  return render(
    <Provider store={store}>
      <ThemeProvider theme={themes.light}>
        <RequestNameHeader item={item} collection={collection} />
      </ThemeProvider>
    </Provider>
  );
};

const request = collection.items[0].items[0];
const transient = collection.items[1];

describe('RequestNameHeader', () => {
  beforeEach(() => {
    saveAndRenameItem.mockReset();
    saveAndRenameItem.mockImplementation(() => () => Promise.resolve());
  });

  it('shows the location and the name', () => {
    renderHeader(request);

    expect(screen.getByTestId('request-name-header-location')).toHaveTextContent('Billing API › Refunds');
    expect(screen.getByTestId('request-name-header-name')).toHaveTextContent('Create refund');
    expect(screen.getByTestId('request-name-header-edit')).toBeInTheDocument();
  });

  it('shows only the name, without a pencil or editing, for a transient request', () => {
    renderHeader(transient);

    expect(screen.queryByTestId('request-name-header-location')).not.toBeInTheDocument();
    expect(screen.queryByTestId('request-name-header-edit')).not.toBeInTheDocument();
    fireEvent.doubleClick(screen.getByTestId('request-name-header-name'));
    expect(screen.queryByTestId('request-name-header-input')).not.toBeInTheDocument();
  });

  it('starts editing on double-click with the current name', () => {
    renderHeader(request);
    fireEvent.doubleClick(screen.getByTestId('request-name-header-name'));

    expect(screen.getByTestId('request-name-header-input')).toHaveValue('Create refund');
  });

  it('starts editing from the pencil button', () => {
    renderHeader(request);
    fireEvent.click(screen.getByTestId('request-name-header-edit'));

    expect(screen.getByTestId('request-name-header-input')).toBeInTheDocument();
  });

  it('cancels with Escape without renaming', () => {
    renderHeader(request);
    fireEvent.doubleClick(screen.getByTestId('request-name-header-name'));
    const input = screen.getByTestId('request-name-header-input');
    fireEvent.change(input, { target: { value: 'Something else' } });
    fireEvent.keyDown(input, { key: 'Escape' });

    expect(screen.queryByTestId('request-name-header-input')).not.toBeInTheDocument();
    expect(screen.getByTestId('request-name-header-name')).toHaveTextContent('Create refund');
    expect(saveAndRenameItem).not.toHaveBeenCalled();
  });

  it('renames on Enter, passing the filename that follows the name', async () => {
    renderHeader(request);
    fireEvent.doubleClick(screen.getByTestId('request-name-header-name'));
    const input = screen.getByTestId('request-name-header-input');
    fireEvent.change(input, { target: { value: '  Create partial refund ' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(screen.queryByTestId('request-name-header-input')).not.toBeInTheDocument());
    expect(saveAndRenameItem).toHaveBeenCalledTimes(1);
    expect(saveAndRenameItem).toHaveBeenCalledWith({
      itemUid: 'r1',
      collectionUid: 'col-1',
      newName: 'Create partial refund',
      newFilename: 'Create partial refund'
    });
  });

  it('cancels quietly for an unchanged or empty name', () => {
    renderHeader(request);
    fireEvent.doubleClick(screen.getByTestId('request-name-header-name'));
    fireEvent.keyDown(screen.getByTestId('request-name-header-input'), { key: 'Enter' });
    expect(screen.queryByTestId('request-name-header-input')).not.toBeInTheDocument();

    fireEvent.doubleClick(screen.getByTestId('request-name-header-name'));
    const input = screen.getByTestId('request-name-header-input');
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(screen.queryByTestId('request-name-header-input')).not.toBeInTheDocument();
    expect(saveAndRenameItem).not.toHaveBeenCalled();
  });

  it('saves when clicking outside', async () => {
    renderHeader(request);
    fireEvent.doubleClick(screen.getByTestId('request-name-header-name'));
    fireEvent.change(screen.getByTestId('request-name-header-input'), { target: { value: 'Renamed' } });
    fireEvent.mouseDown(document.body);

    await waitFor(() => expect(saveAndRenameItem).toHaveBeenCalledTimes(1));
  });

  it('stays in edit mode and shows the error when the rename fails, clearing it on typing', async () => {
    saveAndRenameItem.mockImplementation(() => () => Promise.reject(new Error('must be 255 characters or less')));
    renderHeader(request);
    fireEvent.doubleClick(screen.getByTestId('request-name-header-name'));
    const input = screen.getByTestId('request-name-header-input');
    fireEvent.change(input, { target: { value: 'Renamed' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(await screen.findByTestId('request-name-header-error')).toHaveTextContent('must be 255 characters or less');
    expect(screen.getByTestId('request-name-header-input')).toBeInTheDocument();

    fireEvent.change(screen.getByTestId('request-name-header-input'), { target: { value: 'Renamed 2' } });
    expect(screen.queryByTestId('request-name-header-error')).not.toBeInTheDocument();
  });

  it('keeps showing the new name after a save until the store has the new name', async () => {
    renderHeader(request);
    fireEvent.doubleClick(screen.getByTestId('request-name-header-name'));
    const input = screen.getByTestId('request-name-header-input');
    fireEvent.change(input, { target: { value: 'Renamed' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(screen.queryByTestId('request-name-header-input')).not.toBeInTheDocument());
    expect(screen.getByTestId('request-name-header-name')).toHaveTextContent('Renamed');
  });
});
