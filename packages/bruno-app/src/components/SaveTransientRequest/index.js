import React, { useState, useEffect, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import Modal from 'components/Modal';
import CollectionLocationPicker from 'components/CollectionLocationPicker';
import Button from 'ui/Button';
import toast from 'react-hot-toast';
import StyledWrapper from './StyledWrapper';
import { removeSaveTransientRequestModal } from 'providers/ReduxStore/slices/collections';
import { insertTaskIntoQueue } from 'providers/ReduxStore/slices/app';
import { closeTabs } from 'providers/ReduxStore/slices/collections/actions';
import { sanitizeName, validateName, validateNameError } from 'utils/common/regex';
import { resolveRequestFilename } from 'utils/common/platform';
import path, { normalizePath } from 'utils/common/path';
import { transformRequestToSaveToFilesystem, findCollectionByUid, findItemInCollection } from 'utils/collections';
import { DEFAULT_COLLECTION_FORMAT } from 'utils/common/constants';
import { itemSchema } from '@usebruno/schema';
import { uuid } from 'utils/common';
import { formatIpcError } from 'utils/common/error';

const SaveTransientRequest = ({ item: itemProp, collection: collectionProp, isOpen = false, onClose, closeAfterSave = false }) => {
  const dispatch = useDispatch();

  const latestCollection = useSelector((state) =>
    collectionProp ? findCollectionByUid(state.collections.collections, collectionProp.uid) : null
  );
  const latestItem = latestCollection && itemProp ? findItemInCollection(latestCollection, itemProp.uid) : itemProp;

  const item = itemProp;
  // The transient request's own collection (source). The save target comes from the picker.
  const collection = collectionProp;

  const handleClose = () => {
    if (onClose) {
      onClose();
      return;
    }
    dispatch(removeSaveTransientRequestModal({ itemUid: item.uid }));
  };
  const [requestName, setRequestName] = useState(item?.name || '');
  // { collectionPathname, folderUid } from the picker, null while on the collection list
  const [location, setLocation] = useState(null);

  const targetCollection = useSelector((state) =>
    location
      ? state.collections.collections.find((c) => normalizePath(c.pathname) === normalizePath(location.collectionPathname))
      : null
  );
  const targetFolder = targetCollection && location.folderUid
    ? findItemInCollection(targetCollection, location.folderUid)
    : null;

  const resetForm = useCallback(() => {
    setRequestName(item?.name || '');
    setLocation(null);
  }, [item?.name]);

  useEffect(() => {
    if (isOpen && item) {
      resetForm();
    }
  }, [isOpen, item, resetForm]);

  const handleCancel = () => {
    resetForm();
    handleClose();
  };

  const handleConfirm = async () => {
    if (!item || !collection || !latestItem || !targetCollection) {
      return;
    }

    try {
      const { ipcRenderer } = window;

      const targetDirname = targetFolder ? targetFolder.pathname : targetCollection.pathname;

      const trimmedName = requestName.trim();
      if (!trimmedName || trimmedName.length === 0) {
        toast.error('Request name is required');
        return;
      }

      if (!validateName(trimmedName)) {
        toast.error(validateNameError(trimmedName));
        return;
      }

      const sanitizedFilename = sanitizeName(trimmedName);

      const hasFileModeEdit = latestItem.draft?.raw != null && latestItem.draft.raw !== latestItem.raw;
      let baseItem;
      if (hasFileModeEdit) {
        const rawSourceFormat = collection.format || DEFAULT_COLLECTION_FORMAT;
        try {
          const parsed = await ipcRenderer.invoke(
            'renderer:convert-to-json',
            latestItem,
            latestItem.draft.raw,
            rawSourceFormat
          );
          baseItem = { ...latestItem, ...parsed, uid: latestItem.uid, pathname: latestItem.pathname };
        } catch (err) {
          toast.error(formatIpcError(err) || 'Invalid request content - fix it in file mode before saving');
          return;
        }
      } else {
        baseItem = latestItem.draft ? { ...latestItem, ...latestItem.draft } : { ...latestItem };
      }

      const itemToSave = { ...baseItem };
      itemToSave.name = sanitizedFilename;
      delete itemToSave.draft;
      delete itemToSave.raw;

      const transformedItem = transformRequestToSaveToFilesystem(itemToSave);
      const validatedItem = await itemSchema.validate(transformedItem);

      const targetFormat = targetCollection.format || DEFAULT_COLLECTION_FORMAT;
      const sourceFormat = collection.format || DEFAULT_COLLECTION_FORMAT;
      const targetFilename = resolveRequestFilename(sanitizedFilename, targetFormat);
      const targetPathname = path.join(targetDirname, targetFilename);

      const saveResult = await ipcRenderer.invoke('renderer:save-transient-request', {
        sourcePathname: item.pathname,
        targetDirname,
        targetFilename,
        request: validatedItem,
        format: targetFormat,
        sourceFormat
      });

      // use the path resolved by the handler.
      const savedPathname = saveResult?.newPathname || targetPathname;

      if (!closeAfterSave) {
        dispatch(
          insertTaskIntoQueue({
            uid: uuid(),
            type: 'OPEN_REQUEST',
            collectionUid: targetCollection.uid,
            itemPathname: savedPathname,
            preview: false
          })
        );
      }

      dispatch(closeTabs({ tabUids: [item.uid] }));

      dispatch({
        type: 'collections/deleteItem',
        payload: {
          itemUid: item.uid,
          collectionUid: collection.uid
        }
      });

      toast.success('Request saved successfully');
      handleClose();
    } catch (err) {
      toast.error(formatIpcError(err) || 'Failed to save request');
      console.error('Error saving request:', err);
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <StyledWrapper>
      <Modal
        size="sm"
        title="Save Request"
        handleCancel={handleCancel}
        handleConfirm={handleConfirm}
        confirmText="Save"
        cancelText="Cancel"
        hideFooter={true}
        dataTestId="save-transient-request-modal"
      >
        <div className="save-request-form">
          <div className="form-section">
            <label htmlFor="request-name" className="form-label">
              Request name
            </label>
            <input
              id="request-name"
              data-testid="save-transient-request-name"
              type="text"
              className="form-input textbox"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck="false"
              value={requestName}
              onChange={(e) => setRequestName(e.target.value)}
              autoFocus
              onFocus={(e) => e.target.select()}
            />
          </div>

          <CollectionLocationPicker
            value={location}
            onChange={setLocation}
            actions={(
              <>
                <Button type="button" color="secondary" variant="ghost" onClick={handleCancel}>
                  Cancel
                </Button>
                {targetCollection && (
                  <Button type="button" color="primary" onClick={handleConfirm} data-testid="save-transient-request-submit">
                    Save
                  </Button>
                )}
              </>
            )}
          />
        </div>
      </Modal>
    </StyledWrapper>
  );
};

export default SaveTransientRequest;
