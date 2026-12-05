import { getTreePathFromCollectionToItem } from 'utils/collections/index';

// Collection name followed by the names of the folders above the item (the item itself is left out).
export const getRequestLocationParts = (collection, item) => {
  const folders = getTreePathFromCollectionToItem(collection, item).slice(0, -1);
  return [collection?.name, ...folders.map((folder) => folder.name)];
};
