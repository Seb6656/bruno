import React, { useState, useMemo, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import { IconFolder, IconBox, IconChevronRight } from '@tabler/icons';
import RequestMethod from 'components/Sidebar/Collections/Collection/CollectionItem/RequestMethod';
import SearchInput from 'components/SearchInput';
import Button from 'ui/Button';
import useCollectionFolderTree from 'hooks/useCollectionFolderTree';
import useWorkspaceCollections from 'hooks/useWorkspaceCollections';
import { createCollection } from 'providers/ReduxStore/slices/collections/actions';
import { searchCollectionsAndFolders } from 'utils/collections/search';
import { normalizePath } from 'utils/common/path';
import { sanitizeName } from 'utils/common/regex';
import StyledWrapper from './StyledWrapper';
import CollectionListItem from './CollectionListItem';
import FolderBreadcrumbs from './FolderBreadcrumbs';
import NewCollectionForm from './NewCollectionForm';
import NewFolderRow from './NewFolderRow';
import useCollectionSelection from './useCollectionSelection';

/**
 * Controlled browser for "where should this go": the workspace's collections, then folders inside
 * one. `value` is `{ collectionPathname, folderUid }` (`folderUid: null` = collection root) or
 * `null` for the collection list. `onChange` is only called with a collection once it is mounted
 * and loaded. Holds no knowledge of what is being saved; `actions` (a node) is rendered right-aligned
 * in the bottom row, next to the New collection / New folder button.
 */
const CollectionLocationPicker = ({ value, onChange, actions = null }) => {
  const dispatch = useDispatch();
  const { collections, defaultCollectionLocation } = useWorkspaceCollections();
  const [searchText, setSearchText] = useState('');
  const [isAddingFolder, setIsAddingFolder] = useState(false);
  const [isAddingCollection, setIsAddingCollection] = useState(false);
  const [isCreatingCollection, setIsCreatingCollection] = useState(false);
  const [pendingFolderFilename, setPendingFolderFilename] = useState(null);

  const { select, selectCreated, pendingPath, isWaitingForCreated } = useCollectionSelection(collections, onChange);

  const activeCollection = value
    ? collections.find((c) => normalizePath(c.pathname) === normalizePath(value.collectionPathname))
    : null;
  const folderUid = activeCollection ? value.folderUid : null;
  const { folders, requests, breadcrumbs } = useCollectionFolderTree(activeCollection?.uid, folderUid);

  const isSearching = Boolean(searchText.trim());
  const searchResults = useMemo(() => searchCollectionsAndFolders(collections, searchText), [collections, searchText]);

  // After "New folder", step into it as soon as it shows up in the tree.
  useEffect(() => {
    if (!pendingFolderFilename || !value) return;
    const created = folders.find((f) => f.filename === pendingFolderFilename);
    if (created) {
      setPendingFolderFilename(null);
      onChange({ collectionPathname: value.collectionPathname, folderUid: created.uid });
    }
  }, [folders, pendingFolderFilename, value, onChange]);

  const goTo = (nextValue) => {
    setIsAddingFolder(false);
    onChange(nextValue);
  };

  const handleSelect = (collection, nextFolderUid = null) => {
    setSearchText('');
    setIsAddingFolder(false);
    select(collection, nextFolderUid);
  };

  const handleCreateCollection = async ({ name, location, format }) => {
    const knownPaths = new Set(collections.map((c) => normalizePath(c.pathname)));
    setIsCreatingCollection(true);
    try {
      await dispatch(createCollection(name, sanitizeName(name), location, {
        format,
        source: 'save-transient-request',
        entryPoint: 'save-transient-request'
      }));
      toast.success('Collection created!');
      setIsAddingCollection(false);
      selectCreated(location, knownPaths);
    } catch (err) {
      toast.error(err?.message || 'An error occurred while creating the collection');
    } finally {
      setIsCreatingCollection(false);
    }
  };

  const crumbs = [{ key: 'collections', name: 'Collections', onClick: () => goTo(null) }];
  if (activeCollection) {
    crumbs.push({
      key: 'collection',
      name: activeCollection.name,
      onClick: () => goTo({ collectionPathname: activeCollection.pathname, folderUid: null })
    });
    breadcrumbs.forEach((b) => {
      crumbs.push({
        key: b.uid,
        name: b.name,
        onClick: () => goTo({ collectionPathname: activeCollection.pathname, folderUid: b.uid })
      });
    });
  }

  const renderSearchResults = () => (
    <ul className="folder-list-items">
      {searchResults.map((result) => {
        const isFolder = result.type === 'folder';
        const target = result.collection;
        return (
          <li
            key={isFolder ? result.folder.uid : target.pathname}
            className="folder-item"
            data-testid="collection-location-picker-search-result"
            onClick={() => handleSelect(target, isFolder ? result.folder.uid : null)}
          >
            <div className="folder-item-content">
              {isFolder ? <IconFolder size={16} strokeWidth={1.5} /> : <IconBox size={16} strokeWidth={1.5} />}
              <span className="folder-item-name">{result.pathNames[result.pathNames.length - 1]}</span>
              {isFolder && (
                <span className="search-result-location">{result.pathNames.slice(0, -1).join(' › ')}</span>
              )}
            </div>
            <IconChevronRight size={16} strokeWidth={1.5} />
          </li>
        );
      })}
      {searchResults.length === 0 && <li className="folder-empty-state">No collections or folders found</li>}
    </ul>
  );

  const renderCollectionList = () => (
    <>
      {collections.length > 0 && (
        <ul className="collection-list-items">
          {collections.map((collection) => (
            <CollectionListItem
              key={collection.pathname}
              collectionName={collection.name}
              isLoading={normalizePath(pendingPath) === normalizePath(collection.pathname)}
              onSelect={() => handleSelect(collection)}
            />
          ))}
        </ul>
      )}
      {collections.length === 0 && !isAddingCollection && (
        <div className="collection-empty-state">
          <p>No Collections Yet</p>
          <p className="collection-empty-state-subtitle">Create a collection to save this request in.</p>
        </div>
      )}
      {isWaitingForCreated && (
        <div className="collection-empty-state-subtitle text-muted p-2">Opening the new collection...</div>
      )}
      {isAddingCollection && (
        <NewCollectionForm
          defaultLocation={defaultCollectionLocation}
          isSubmitting={isCreatingCollection}
          onSubmit={handleCreateCollection}
          onCancel={() => setIsAddingCollection(false)}
        />
      )}
    </>
  );

  const renderFolderLevel = () => (
    <ul className="folder-list-items">
      {folders.map((folder) => (
        <li
          key={folder.uid}
          className="folder-item"
          data-testid="collection-location-picker-folder-item"
          onClick={() => goTo({ collectionPathname: activeCollection.pathname, folderUid: folder.uid })}
        >
          <div className="folder-item-content">
            <IconFolder size={16} strokeWidth={1.5} />
            <span className="folder-item-name">{folder.name}</span>
          </div>
          <IconChevronRight size={16} strokeWidth={1.5} />
        </li>
      ))}
      {isAddingFolder && (
        <NewFolderRow
          collectionUid={activeCollection.uid}
          parentFolderUid={folderUid}
          onCreated={(directoryName) => {
            setIsAddingFolder(false);
            setPendingFolderFilename(directoryName);
          }}
          onCancel={() => setIsAddingFolder(false)}
        />
      )}
      {requests.map((request) => (
        <li
          key={request.uid}
          className="request-item"
          aria-disabled="true"
          data-testid="collection-location-picker-request-item"
        >
          <span className="request-item-method">
            <RequestMethod item={request} />
          </span>
          <span className="request-item-name">{request.name}</span>
        </li>
      ))}
      {folders.length === 0 && requests.length === 0 && !isAddingFolder && (
        <li className="folder-empty-state">This folder is empty</li>
      )}
    </ul>
  );

  const listClassName = activeCollection || isSearching ? 'folder-list' : 'collection-list';

  return (
    <StyledWrapper data-testid="collection-location-picker">
      <div className="collection-name">
        <FolderBreadcrumbs crumbs={crumbs} />
      </div>

      <div className="search-container">
        <SearchInput
          searchText={searchText}
          setSearchText={setSearchText}
          placeholder="Search collections and folders"
          autoFocus={false}
          data-testid="collection-location-picker-search"
        />
      </div>

      <div className={listClassName}>
        {isSearching ? renderSearchResults() : activeCollection ? renderFolderLevel() : renderCollectionList()}
      </div>

      <div className="picker-actions">
        <div className="picker-actions-left">
          {!isSearching && !activeCollection && !isAddingCollection && (
            <Button
              type="button"
              color="primary"
              variant="ghost"
              icon={<IconFolder size={16} strokeWidth={1.5} />}
              onClick={() => setIsAddingCollection(true)}
              data-testid="collection-location-picker-new-collection"
            >
              New collection
            </Button>
          )}
          {!isSearching && activeCollection && !isAddingFolder && (
            <Button
              type="button"
              color="primary"
              variant="ghost"
              icon={<IconFolder size={16} strokeWidth={1.5} />}
              onClick={() => setIsAddingFolder(true)}
              data-testid="collection-location-picker-new-folder"
            >
              New folder
            </Button>
          )}
        </div>
        {actions && <div className="picker-actions-right">{actions}</div>}
      </div>
    </StyledWrapper>
  );
};

export default CollectionLocationPicker;
