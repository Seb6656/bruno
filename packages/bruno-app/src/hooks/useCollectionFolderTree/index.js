import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import {
  findCollectionByUid,
  findItemInCollection,
  getLevelItemsInSidebarOrder,
  getTreePathFromCollectionToItem,
  isItemAFolder
} from 'utils/collections';

const EMPTY_LEVEL = { folder: null, folders: [], requests: [], breadcrumbs: [] };

/**
 * What a collection (or one of its folders) contains, derived from Redux.
 * Folders and requests are in sidebar order and never include transient items.
 * An unknown `folderUid` falls back to the collection root.
 *
 * @returns {{ folder: object|null, folders: object[], requests: object[], breadcrumbs: {uid: string, name: string}[] }}
 *   `breadcrumbs` is the folder chain from the collection root down to `folderUid` (inclusive).
 */
const useCollectionFolderTree = (collectionUid, folderUid = null) => {
  const collection = useSelector((state) => findCollectionByUid(state.collections.collections, collectionUid));

  return useMemo(() => {
    if (!collection) {
      return EMPTY_LEVEL;
    }

    const found = folderUid ? findItemInCollection(collection, folderUid) : null;
    const folder = found && isItemAFolder(found) ? found : null;
    const { folders, requests } = getLevelItemsInSidebarOrder(folder ? folder.items : collection.items);
    const breadcrumbs = folder
      ? getTreePathFromCollectionToItem(collection, folder).map(({ uid, name }) => ({ uid, name }))
      : [];

    return { folder, folders, requests, breadcrumbs };
  }, [collection, folderUid]);
};

export default useCollectionFolderTree;
