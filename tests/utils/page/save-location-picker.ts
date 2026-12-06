import { expect, Locator, Page, test } from '../../../playwright';

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const exactText = (value: string) => new RegExp(`^\\s*${escapeRegExp(value)}\\s*$`);

/** Locators for a `CollectionLocationPicker` rendered anywhere inside `root` (a modal, for instance). */
export const buildLocationPickerLocators = (root: Locator) => {
  const picker = root.getByTestId('collection-location-picker');

  return {
    picker: () => picker,
    breadcrumbs: () => picker.getByTestId('collection-location-picker-breadcrumbs'),
    breadcrumbItem: (name: string) => picker.getByTestId('collection-location-picker-breadcrumbs').getByText(name, { exact: true }),
    search: () => picker.getByTestId('collection-location-picker-search'),
    collectionItem: (name: string) =>
      picker.getByTestId('collection-location-picker-collection-item').filter({ hasText: exactText(name) }),
    collectionItems: () => picker.getByTestId('collection-location-picker-collection-item'),
    folderItem: (name: string) =>
      picker.getByTestId('collection-location-picker-folder-item').filter({ hasText: exactText(name) }),
    folderItems: () => picker.getByTestId('collection-location-picker-folder-item'),
    requestItems: () => picker.getByTestId('collection-location-picker-request-item'),
    requestItem: (name: string) =>
      picker.getByTestId('collection-location-picker-request-item').filter({ hasText: name }),
    searchResults: () => picker.getByTestId('collection-location-picker-search-result'),
    newCollectionButton: () => picker.getByTestId('collection-location-picker-new-collection'),
    newFolderButton: () => picker.getByTestId('collection-location-picker-new-folder'),
    newFolderName: () => picker.getByTestId('collection-location-picker-new-folder-name'),
    newCollectionName: () => picker.getByTestId('collection-location-picker-new-collection-name'),
    newCollectionOptions: () => picker.getByTestId('collection-location-picker-new-collection-options'),
    newCollectionLocation: () => picker.getByTestId('collection-location-picker-new-collection-location'),
    newCollectionCreate: () => picker.getByTestId('collection-location-picker-new-collection-create')
  };
};

/** Locators for the "Save Request" dialog (SaveTransientRequest) and its collection/folder picker. */
export const buildSaveLocationLocators = (page: Page) => {
  const modal = page.getByTestId('save-transient-request-modal');

  return {
    ...buildLocationPickerLocators(modal),
    modal: () => modal,
    title: () => modal.locator('.bruno-modal-header-title'),
    nameInput: () => page.getByTestId('save-transient-request-name'),
    saveButton: () => page.getByTestId('save-transient-request-submit'),
    cancelButton: () => modal.getByRole('button', { name: 'Cancel' })
  };
};

/** Locators for the New Request modal: its form controls plus the embedded location picker. */
export const buildNewRequestLocationLocators = (page: Page) => {
  const modal = page.locator('.bruno-modal').filter({ has: page.getByTestId('request-name') });

  return {
    ...buildLocationPickerLocators(modal),
    modal: () => modal,
    nameInput: () => page.getByTestId('request-name'),
    createButton: () => page.getByTestId('create-new-request-button'),
    cancelButton: () => modal.getByRole('button', { name: 'Cancel' })
  };
};

/**
 * Navigate the open Save Request dialog from the collection list into `collectionName`
 * (and then through `folderPath`, one folder per entry). The dialog always starts on the list.
 */
export const chooseSaveLocation = async (
  page: Page,
  { collectionName, folderPath = [] }: { collectionName: string; folderPath?: string[] }
) => {
  const save = buildSaveLocationLocators(page);
  await test.step(`Choose save location "${[collectionName, ...folderPath].join(' / ')}"`, async () => {
    await save.modal().waitFor({ state: 'visible' });
    await save.collectionItem(collectionName).click();
    await expect(save.newFolderButton()).toBeVisible({ timeout: 15000 });
    for (const folderName of folderPath) {
      await save.folderItem(folderName).click();
    }
    await expect(save.saveButton()).toBeVisible();
  });
};
