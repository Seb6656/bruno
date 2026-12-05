import React, { memo } from 'react';
import { IconBox, IconLoader2 } from '@tabler/icons';

const CollectionListItem = memo(({ collectionName, isLoading, onSelect }) => {
  return (
    <li
      className={`collection-item ${isLoading ? 'mounting' : ''}`}
      data-testid="collection-location-picker-collection-item"
      onClick={isLoading ? undefined : onSelect}
    >
      <div className="collection-item-content">
        <IconBox size={16} strokeWidth={1.5} />
        <span className="collection-item-name">{collectionName}</span>
      </div>
      {isLoading && (
        <IconLoader2 size={16} strokeWidth={1.5} className="animate-spin" />
      )}
    </li>
  );
});

export default CollectionListItem;
