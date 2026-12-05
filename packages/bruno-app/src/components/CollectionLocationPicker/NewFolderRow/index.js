import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import { IconFolder, IconCheck, IconX, IconEye, IconEyeOff, IconEdit, IconArrowBackUp } from '@tabler/icons';
import PathDisplay from 'components/PathDisplay/index';
import Help from 'components/Help';
import { newFolder } from 'providers/ReduxStore/slices/collections/actions';
import { sanitizeName, validateName, validateNameError } from 'utils/common/regex';

/** Inline editable row that creates a folder under `parentFolderUid` (or the collection root). */
const NewFolderRow = ({ collectionUid, parentFolderUid, onCreated, onCancel }) => {
  const dispatch = useDispatch();
  const [name, setName] = useState('');
  const [directoryName, setDirectoryName] = useState('');
  const [showFilesystemName, setShowFilesystemName] = useState(false);
  const [isEditingFilename, setIsEditingFilename] = useState(false);

  const handleNameChange = (value) => {
    setName(value);
    if (!isEditingFilename) {
      setDirectoryName(sanitizeName(value));
    }
  };

  const handleCreate = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error('Folder name is required');
      return;
    }
    if (!validateName(trimmedName)) {
      toast.error(validateNameError(trimmedName));
      return;
    }

    const finalDirectoryName = directoryName.trim() || sanitizeName(trimmedName);
    try {
      await dispatch(newFolder(trimmedName, finalDirectoryName, collectionUid, parentFolderUid));
      toast.success('New folder created!');
      onCreated(finalDirectoryName);
    } catch (err) {
      toast.error(err?.message || 'An error occurred while adding the folder');
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      handleCreate();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      onCancel();
    }
  };

  return (
    <li className="new-folder-item">
      <div className="new-folder-header">
        <IconFolder size={16} strokeWidth={1.5} />
        <label className="new-folder-header-label">
          {showFilesystemName ? 'New Folder name (in bruno)' : 'New Folder name'}
        </label>
      </div>
      <div className="new-folder-input-row">
        <input
          ref={(node) => node?.focus()}
          type="text"
          className="new-folder-input"
          placeholder="Untitled new folder"
          data-testid="collection-location-picker-new-folder-name"
          value={name}
          onChange={(e) => handleNameChange(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <div className="new-folder-actions">
          <button
            type="button"
            className="new-folder-action-btn"
            onClick={onCancel}
            title="Cancel"
            data-testid="collection-location-picker-new-folder-cancel"
          >
            <IconX size={16} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            className="new-folder-action-btn"
            onClick={handleCreate}
            title="Create folder"
            data-testid="collection-location-picker-new-folder-create"
          >
            <IconCheck size={16} strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {showFilesystemName && (
        <div className="new-folder-filesystem-wrapper">
          <div className="flex items-center justify-between">
            <label className="new-folder-filesystem-label flex items-center font-medium">
              Folder Name <small className="font-normal text-muted ml-1">(on filesystem)</small>
              <Help width={300} placement="top">
                <p>
                  You can choose to save the folder as a different name on your file system versus what is displayed in the app.
                </p>
              </Help>
            </label>
            {isEditingFilename ? (
              <IconArrowBackUp
                className="cursor-pointer opacity-50 hover:opacity-80"
                size={16}
                strokeWidth={1.5}
                onClick={() => setIsEditingFilename(false)}
              />
            ) : (
              <IconEdit
                className="cursor-pointer opacity-50 hover:opacity-80"
                size={16}
                strokeWidth={1.5}
                onClick={() => setIsEditingFilename(true)}
              />
            )}
          </div>
          <div className="relative flex flex-row gap-1 items-center justify-between">
            {isEditingFilename ? (
              <input
                type="text"
                className="block textbox mt-2 w-full"
                placeholder="Folder Name"
                value={directoryName}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck="false"
                onChange={(e) => setDirectoryName(e.target.value)}
                onKeyDown={handleKeyDown}
              />
            ) : (
              <PathDisplay iconType="folder" baseName={directoryName} />
            )}
          </div>
        </div>
      )}

      <button
        type="button"
        className="new-folder-toggle-filesystem-btn"
        onClick={() => {
          setShowFilesystemName(!showFilesystemName);
          setDirectoryName(sanitizeName(name));
          setIsEditingFilename(false);
        }}
      >
        {showFilesystemName ? (
          <>
            <IconEyeOff size={16} strokeWidth={1.5} />
            <span>Hide filesystem name</span>
          </>
        ) : (
          <>
            <IconEye size={16} strokeWidth={1.5} />
            <span>Show filesystem name</span>
          </>
        )}
      </button>
    </li>
  );
};

export default NewFolderRow;
