import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import { IconChevronDown, IconChevronRight } from '@tabler/icons';
import Button from 'ui/Button';
import Help from 'components/Help';
import { browseDirectory } from 'providers/ReduxStore/slices/collections/actions';
import { validateName, validateNameError } from 'utils/common/regex';
import { DEFAULT_COLLECTION_FORMAT } from 'utils/common/constants';

/**
 * Inline "new collection" form: a name, plus an "Options" toggle for location and format
 * (pre-filled with the defaults). Options starts open when there is no default location.
 * `onSubmit({ name, location, format })` does the actual creation; the form only validates.
 */
const NewCollectionForm = ({ defaultLocation, isSubmitting = false, onSubmit, onCancel }) => {
  const dispatch = useDispatch();
  const [name, setName] = useState('');
  const [location, setLocation] = useState(defaultLocation);
  const [format, setFormat] = useState(DEFAULT_COLLECTION_FORMAT);
  const [showOptions, setShowOptions] = useState(!defaultLocation);

  const handleBrowse = () => {
    dispatch(browseDirectory())
      .then((dirPath) => {
        if (typeof dirPath === 'string') {
          setLocation(dirPath);
        }
      })
      .catch(() => {});
  };

  const handleSubmit = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error('Collection name is required');
      return;
    }
    if (!validateName(trimmedName)) {
      toast.error(validateNameError(trimmedName));
      return;
    }
    if (!location) {
      setShowOptions(true);
      toast.error('Location is required');
      return;
    }
    onSubmit({ name: trimmedName, location, format });
  };

  return (
    <div className="new-collection-item" data-testid="collection-location-picker-new-collection-form">
      <div className="new-collection-field">
        <label className="new-collection-label">Collection name</label>
        <input
          ref={(node) => node?.focus()}
          type="text"
          className="new-collection-input"
          placeholder="Enter collection name"
          data-testid="collection-location-picker-new-collection-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              handleSubmit();
            } else if (e.key === 'Escape') {
              e.stopPropagation();
              onCancel();
            }
          }}
        />
      </div>

      <button
        type="button"
        className="new-folder-toggle-filesystem-btn"
        data-testid="collection-location-picker-new-collection-options"
        onClick={() => setShowOptions(!showOptions)}
      >
        {showOptions ? <IconChevronDown size={16} strokeWidth={1.5} /> : <IconChevronRight size={16} strokeWidth={1.5} />}
        <span>Options</span>
      </button>

      {showOptions && (
        <>
          <div className="new-collection-field">
            <label className="new-collection-label flex items-center">
              Location
              <Help width={250} placement="top">
                <p>Bruno stores your collections on your computer's filesystem.</p>
                <p className="mt-2">Choose the location where you want to store this collection.</p>
              </Help>
            </label>
            <div className="new-collection-location-row">
              <input
                type="text"
                className="new-collection-input cursor-pointer"
                placeholder="Select location"
                data-testid="collection-location-picker-new-collection-location"
                value={location}
                readOnly
                onClick={handleBrowse}
              />
              <Button type="button" variant="outline" color="secondary" size="sm" rounded="sm" onClick={handleBrowse}>
                Browse
              </Button>
            </div>
          </div>

          <div className="new-collection-field">
            <label className="new-collection-label flex items-center">
              File Format
              <Help width={300} placement="top">
                <p>Choose the file format for storing requests in this collection.</p>
                <p className="mt-2">
                  <strong>OpenCollection (YAML):</strong> Industry-standard YAML format (.yml files)
                </p>
                <p className="mt-1">
                  <strong>BRU:</strong> Bruno's native file format (.bru files)
                </p>
              </Help>
            </label>
            <select
              className="new-collection-select"
              data-testid="collection-location-picker-new-collection-format"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
            >
              <option value="yml">OpenCollection (YAML)</option>
              <option value="bru">BRU Format (.bru)</option>
            </select>
          </div>
        </>
      )}

      <div className="new-collection-actions-footer">
        <Button
          type="button"
          color="secondary"
          variant="ghost"
          size="sm"
          onClick={onCancel}
          data-testid="collection-location-picker-new-collection-cancel"
        >
          Cancel
        </Button>
        <Button
          type="button"
          color="primary"
          size="sm"
          disabled={isSubmitting}
          onClick={handleSubmit}
          data-testid="collection-location-picker-new-collection-create"
        >
          Create
        </Button>
      </div>
    </div>
  );
};

export default NewCollectionForm;
