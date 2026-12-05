import React, { useMemo, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { IconPencil } from '@tabler/icons';
import { saveAndRenameItem } from 'providers/ReduxStore/slices/collections/actions';
import { isItemTransientRequest } from 'utils/collections';
import { getHeaderFilename } from 'utils/collections/rename';
import { LOCATION_SEPARATOR } from 'components/GlobalSearchModal/constants';
import useOnClickOutside from 'hooks/useOnClickOutside';
import { getRequestLocationParts } from './utils';
import StyledWrapper from './StyledWrapper';

// Focus the input and select its text when it mounts. Kept stable so typing does not re-select.
const focusAndSelect = (element) => {
  if (element) {
    element.focus();
    element.select();
  }
};

const RequestNameHeader = ({ item, collection }) => {
  const dispatch = useDispatch();
  const containerRef = useRef(null);
  const isSavingRef = useRef(false);
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  // Shows the new name until the store catches up with the rename, so the old name does not flash
  const [pendingRename, setPendingRename] = useState(null);

  // A scratch request gets its name and location when it is saved
  const isTransient = !!isItemTransientRequest(item);
  // Only the folder tree and the collection name change the location, not the rest of `collection`
  /* eslint-disable react-hooks/exhaustive-deps */
  const locationParts = useMemo(
    () => (isTransient ? [] : getRequestLocationParts(collection, item)),
    [collection?.items, collection?.name, item.uid, isTransient]
  );
  /* eslint-enable react-hooks/exhaustive-deps */
  const location = locationParts.join(LOCATION_SEPARATOR);
  const displayName = pendingRename && item.name === pendingRename.from ? pendingRename.to : item.name;
  const fullTitle = location ? `${location}${LOCATION_SEPARATOR}${displayName}` : displayName;

  const startEditing = () => {
    if (isTransient) return;
    setValue(item.name);
    setError('');
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setError('');
  };

  const save = async () => {
    if (isSavingRef.current) return;

    const newName = value.trim();
    if (!newName || newName === item.name) {
      cancelEditing();
      return;
    }

    isSavingRef.current = true;
    try {
      await dispatch(saveAndRenameItem({
        itemUid: item.uid,
        collectionUid: collection.uid,
        newName,
        newFilename: getHeaderFilename(item, newName)
      }));
      setPendingRename({ from: item.name, to: newName });
      setIsEditing(false);
    } catch (err) {
      setError(err?.message || 'An error occurred while renaming');
    } finally {
      isSavingRef.current = false;
    }
  };

  useOnClickOutside(containerRef, save, isEditing);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      save();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelEditing();
    }
  };

  const handleChange = (e) => {
    setValue(e.target.value);
    if (error) setError('');
  };

  return (
    <StyledWrapper data-testid="request-name-header" ref={containerRef}>
      <div className={`header-row ${isEditing ? '' : 'not-editing'}`} title={isEditing ? undefined : fullTitle}>
        {isEditing ? (
          <input
            ref={focusAndSelect}
            type="text"
            className="name-input"
            data-testid="request-name-header-input"
            value={value}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck="false"
          />
        ) : (
          <>
            {location ? (
              <>
                <span className="location" data-testid="request-name-header-location">{location}</span>
                <span className="separator">{LOCATION_SEPARATOR.trim()}</span>
              </>
            ) : null}
            <span className="name" data-testid="request-name-header-name" onDoubleClick={startEditing}>
              {displayName}
            </span>
            {isTransient ? null : (
              <button
                type="button"
                className="edit-button"
                aria-label="Rename request"
                data-testid="request-name-header-edit"
                onClick={startEditing}
              >
                <IconPencil size={14} stroke={1.5} />
              </button>
            )}
          </>
        )}
      </div>
      {error ? <div className="error" data-testid="request-name-header-error">{error}</div> : null}
    </StyledWrapper>
  );
};

export default RequestNameHeader;
