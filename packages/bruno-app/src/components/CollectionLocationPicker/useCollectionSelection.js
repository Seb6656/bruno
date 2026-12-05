import { useState, useEffect, useCallback } from 'react';
import { useDispatch } from 'react-redux';
import { mountCollection } from 'providers/ReduxStore/slices/collections/actions';
import { areItemsLoading } from 'utils/collections';
import path, { normalizePath } from 'utils/common/path';
import { uuid } from 'utils/common';

const NEW_COLLECTION_WAIT_MS = 10000;

const isLoaded = (collection) => collection?.mountStatus === 'mounted' && !areItemsLoading(collection);
const samePath = (a, b) => normalizePath(a) === normalizePath(b);

/**
 * Moves the picker into a collection only once it is mounted and its items are loaded.
 * `select` mounts an unloaded collection first (`pendingPath` is the collection being loaded,
 * for the spinner). `selectCreated` waits for a collection that appeared under `location` and
 * was not in `knownPaths`, then selects it; it gives up quietly after NEW_COLLECTION_WAIT_MS.
 */
const useCollectionSelection = (collections, onChange) => {
  const dispatch = useDispatch();
  const [pending, setPending] = useState(null);

  const select = useCallback((collection, folderUid = null) => {
    const collectionPathname = collection.pathname;
    if (isLoaded(collection)) {
      setPending(null);
      onChange({ collectionPathname, folderUid });
      return;
    }

    setPending({ collectionPathname, folderUid });
    if (collection.mountStatus !== 'mounted' && collection.mountStatus !== 'mounting') {
      dispatch(
        mountCollection({
          collectionUid: collection.uid || uuid(),
          collectionPathname,
          brunoConfig: collection.brunoConfig
        })
      ).catch(() => setPending(null));
    }
  }, [dispatch, onChange]);

  const selectCreated = useCallback((location, knownPaths) => {
    setPending({ created: { location: normalizePath(location), knownPaths } });
  }, []);

  useEffect(() => {
    if (!pending) return undefined;

    if (pending.created) {
      const { location, knownPaths } = pending.created;
      const created = collections.find((c) =>
        c.pathname
        && !knownPaths.has(normalizePath(c.pathname))
        && normalizePath(path.dirname(normalizePath(c.pathname))) === location);
      if (created) {
        select(created);
        return undefined;
      }
      const timer = setTimeout(() => setPending(null), NEW_COLLECTION_WAIT_MS);
      return () => clearTimeout(timer);
    }

    const target = collections.find((c) => samePath(c.pathname, pending.collectionPathname));
    if (isLoaded(target)) {
      setPending(null);
      onChange({ collectionPathname: pending.collectionPathname, folderUid: pending.folderUid });
    }
    return undefined;
  }, [pending, collections, select, onChange]);

  return {
    select,
    selectCreated,
    pendingPath: pending?.collectionPathname || null,
    isWaitingForCreated: Boolean(pending?.created)
  };
};

export default useCollectionSelection;
