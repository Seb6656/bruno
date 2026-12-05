import React from 'react';
import { IconChevronRight, IconDots } from '@tabler/icons';
import Dropdown from 'components/Dropdown';

/**
 * "Collections › Collection › Folder…". `crumbs` is [{ key, name, onClick }]; the last one is
 * the current place (not clickable). With more than three, the middle ones collapse into a menu.
 */
const FolderBreadcrumbs = ({ crumbs }) => {
  const last = crumbs.length - 1;
  const collapsed = crumbs.length > 3 ? crumbs.slice(1, last) : [];
  const visible = crumbs.length > 3 ? [crumbs[0], null, crumbs[last]] : crumbs;

  return (
    <div className="breadcrumb-container" data-testid="collection-location-picker-breadcrumbs">
      {visible.map((crumb, index) => (
        <React.Fragment key={crumb ? crumb.key : 'collapsed'}>
          {index > 0 && <IconChevronRight size={16} strokeWidth={1.5} className="collection-name-chevron" />}
          {crumb ? (
            <span
              className={`breadcrumb-item ${crumb === crumbs[last] ? 'breadcrumb-last' : 'collection-name-breadcrumb'}`}
              onClick={crumb === crumbs[last] ? undefined : crumb.onClick}
              title={crumb.name}
            >
              {crumb.name}
            </span>
          ) : (
            <Dropdown
              placement="bottom-start"
              icon={(
                <span className="breadcrumb-ellipsis-btn">
                  <IconDots size={16} strokeWidth={2} />
                </span>
              )}
            >
              <div className="breadcrumb-collapsed-dropdown">
                {collapsed.map((crumb) => (
                  <div
                    key={crumb.key}
                    className="dropdown-item breadcrumb-collapsed-item"
                    onClick={crumb.onClick}
                    title={crumb.name}
                  >
                    {crumb.name}
                  </div>
                ))}
              </div>
            </Dropdown>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

export default FolderBreadcrumbs;
