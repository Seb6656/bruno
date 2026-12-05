import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import get from 'lodash/get';
import path, { normalizePath } from 'utils/common/path';
import { uuid } from 'utils/common';

/**
 * The active workspace's collections (minus every workspace's Scratch collection) and the default
 * location for new collections. A collection that is not in Redux yet comes back as a stub with a
 * stable `pending-<path>` uid, `pathname`, `name` and `mountStatus: 'unmounted'`.
 */
const useWorkspaceCollections = () => {
  const { workspaces, activeWorkspaceUid } = useSelector((state) => state.workspaces);
  const allCollections = useSelector((state) => state.collections.collections);
  const preferences = useSelector((state) => state.app.preferences);
  const activeWorkspace = workspaces.find((w) => w.uid === activeWorkspaceUid);

  const collections = useMemo(() => {
    if (!activeWorkspace) return [];

    return (activeWorkspace.collections || []).map((wc) => {
      const fullCollection = allCollections.find((c) => normalizePath(c.pathname) === normalizePath(wc.path));
      // Stable, path-based uid so a not-yet-loaded collection doesn't create duplicate Redux entries
      const stableUid = wc.path ? `pending-${wc.path.replace(/[^a-zA-Z0-9]/g, '-')}` : uuid();
      return fullCollection || { ...wc, pathname: wc.path, uid: stableUid, mountStatus: 'unmounted' };
    }).filter((c) => !workspaces.some((w) => w.scratchCollectionUid === c.uid));
  }, [activeWorkspace, allCollections, workspaces]);

  const isDefaultWorkspace = activeWorkspace?.type === 'default';
  const defaultCollectionLocation = isDefaultWorkspace
    ? get(preferences, 'general.defaultLocation', '')
    : (activeWorkspace?.pathname ? path.join(activeWorkspace.pathname, 'collections') : '');

  return { collections, defaultCollectionLocation };
};

export default useWorkspaceCollections;
