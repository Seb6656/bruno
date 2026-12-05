import { test, expect } from '../../../playwright';
import { buildCommonLocators, closeAllCollections, createCollection, createFolder, createRequest } from '../../utils/page';

const COLLECTION = 'Name Header Collection';
const FOLDER = 'Refunds';

test.describe('Request name header', () => {
  test.afterEach(async ({ page }) => {
    await closeAllCollections(page);
  });

  const setup = async (page, createTmpDir, tag: string, requestName: string) => {
    const testDir = await createTmpDir(tag);
    await createCollection(page, COLLECTION, testDir, 'bru');
    await createFolder(page, FOLDER, COLLECTION);
    await buildCommonLocators(page).sidebar.folder(FOLDER).click();
    await createRequest(page, requestName, FOLDER, { inFolder: true });
  };

  test('shows the collection, folder and name above the URL bar', async ({ page, createTmpDir }) => {
    const { requestNameHeader } = buildCommonLocators(page);
    await setup(page, createTmpDir, 'name-header-show', 'Create refund');

    await expect(requestNameHeader.location()).toHaveText(`${COLLECTION} › ${FOLDER}`);
    await expect(requestNameHeader.name()).toHaveText('Create refund');
  });

  test('double-click the name, type a new one and press Enter to rename', async ({ page, createTmpDir }) => {
    const { requestNameHeader, tabs, sidebar } = buildCommonLocators(page);
    await setup(page, createTmpDir, 'name-header-rename', 'old-name');

    await test.step('Edit the name', async () => {
      await requestNameHeader.name().dblclick();
      await expect(requestNameHeader.input()).toHaveValue('old-name');
      await requestNameHeader.input().fill('new-name');
      await requestNameHeader.input().press('Enter');
    });

    await test.step('Header, tab and sidebar show the new name', async () => {
      await expect(requestNameHeader.input()).toHaveCount(0);
      await expect(requestNameHeader.name()).toHaveText('new-name');
      await expect(tabs.activeRequestTabLabel()).toContainText('new-name');
      await expect(sidebar.folderRequest(FOLDER, 'new-name')).toBeVisible();
      await expect(sidebar.folderRequest(FOLDER, 'old-name')).toHaveCount(0);
    });
  });

  test('Escape cancels editing without renaming', async ({ page, createTmpDir }) => {
    const { requestNameHeader, tabs, sidebar } = buildCommonLocators(page);
    await setup(page, createTmpDir, 'name-header-escape', 'keep-name');

    await requestNameHeader.name().dblclick();
    await requestNameHeader.input().fill('something-else');
    await requestNameHeader.input().press('Escape');

    await expect(requestNameHeader.input()).toHaveCount(0);
    await expect(requestNameHeader.name()).toHaveText('keep-name');
    await expect(tabs.activeRequestTabLabel()).toContainText('keep-name');
    await expect(sidebar.folderRequest(FOLDER, 'keep-name')).toBeVisible();
    await expect(sidebar.folderRequest(FOLDER, 'something-else')).toHaveCount(0);
  });

  test('the pencil button starts editing', async ({ page, createTmpDir }) => {
    const { requestNameHeader, tabs, sidebar } = buildCommonLocators(page);
    await setup(page, createTmpDir, 'name-header-pencil', 'pencil-old');

    await requestNameHeader.root().hover();
    await requestNameHeader.editButton().click();
    await expect(requestNameHeader.input()).toHaveValue('pencil-old');
    await requestNameHeader.input().fill('pencil-new');
    await requestNameHeader.input().press('Enter');

    await expect(requestNameHeader.name()).toHaveText('pencil-new');
    await expect(tabs.activeRequestTabLabel()).toContainText('pencil-new');
    await expect(sidebar.folderRequest(FOLDER, 'pencil-new')).toBeVisible();
  });
});
