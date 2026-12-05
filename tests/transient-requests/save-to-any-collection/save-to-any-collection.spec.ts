import fs from 'fs';
import path from 'path';
import { test, expect, closeElectronApp } from '../../../playwright';
import type { ElectronApplication, Page } from '../../../playwright';
import {
  buildCommonLocators,
  buildSaveLocationLocators,
  chooseSaveLocation,
  createTransientRequest,
  fillRequestUrl,
  openRequest,
  openfolder,
  waitForReadyPage
} from '../../utils/page';
import { initBruCollection, writeBruFolder, writeBruRequest } from '../../utils/fixtures/bru-collection';

const A = 'Collection A';
const B = 'Collection B';
const FOLDER = 'Refunds';
const saveShortcut = process.platform === 'darwin' ? 'Meta+s' : 'Control+s';
const toPosix = (p: string) => p.split(path.sep).join('/');

// Collections A and B sit on disk and are listed in the workspace but not loaded (auto-load is off),
// so the dialog also has to mount an unloaded collection when it is picked.
test.describe.serial('Save an unsaved request to any collection', () => {
  let app: ElectronApplication;
  let page: Page;
  let dirB: string;
  let defaultLocation: string;

  const openSaveDialogFromNewRequest = async () => {
    await createTransientRequest(page, { requestType: 'HTTP' });
    await fillRequestUrl(page, 'http://localhost:8081/ping');
    await page.keyboard.press(saveShortcut);
    await expect(buildSaveLocationLocators(page).modal()).toBeVisible();
  };

  test.beforeAll(async ({ launchElectronApp, createTmpDir }) => {
    const root = await createTmpDir('save-to-any-collection');
    const dirA = path.join(root, 'a');
    dirB = path.join(root, 'b');
    defaultLocation = path.join(root, 'new-collections');
    fs.mkdirSync(defaultLocation, { recursive: true });

    initBruCollection(dirA, A);
    writeBruRequest(dirA, 'a-request', { seq: 1 });
    initBruCollection(dirB, B);
    const folderB = writeBruFolder(dirB, FOLDER, 1);
    writeBruRequest(folderB, 'Fetch one', { seq: 1 });
    writeBruRequest(folderB, 'Fetch all', { seq: 2 });

    app = await launchElectronApp({
      initUserDataPath: path.join(__dirname, 'init-user-data'),
      templateVars: {
        collectionA: toPosix(dirA),
        collectionB: toPosix(dirB),
        defaultLocation: toPosix(defaultLocation)
      }
    });
    page = await waitForReadyPage(app);
  });

  test.afterAll(async () => {
    await closeElectronApp(app);
  });

  test('the dialog always starts on the collection list, even from inside a collection', async () => {
    const save = buildSaveLocationLocators(page);

    await test.step('Open a request in A and create an unsaved request', async () => {
      await openRequest(page, A, 'a-request');
      await openSaveDialogFromNewRequest();
    });

    await test.step('The list shows every collection, nothing is selected, Save is absent', async () => {
      await expect(save.title()).toHaveText('Save Request');
      await expect(save.collectionItem(A)).toBeVisible();
      await expect(save.collectionItem(B)).toBeVisible();
      await expect(save.breadcrumbs()).toHaveText('Collections');
      await expect(save.saveButton()).toHaveCount(0);
      await expect(save.newCollectionButton()).toBeVisible();
    });

    await save.cancelButton().click();
    await expect(save.modal()).toBeHidden();
  });

  test('browse into B > folder, see greyed requests, save there', async () => {
    const save = buildSaveLocationLocators(page);
    const locators = buildCommonLocators(page);
    const name = 'Saved in folder';

    await openSaveDialogFromNewRequest();

    await test.step('Go into B > Refunds (B is mounted on demand)', async () => {
      await save.collectionItem(B).click();
      await expect(save.folderItem(FOLDER)).toBeVisible({ timeout: 15000 });
      await save.folderItem(FOLDER).click();
      await expect(save.breadcrumbs()).toContainText(FOLDER);
    });

    await test.step('Requests are listed, greyed and not clickable', async () => {
      await expect(save.requestItems()).toHaveCount(2);
      await expect(save.requestItems().first()).toHaveAttribute('aria-disabled', 'true');
      await expect(save.requestItems().first()).toContainText('Fetch one');
      await save.requestItems().first().click();
      await expect(save.breadcrumbs()).toContainText(FOLDER);
      await expect(save.requestItems()).toHaveCount(2);
      await expect(save.saveButton()).toBeVisible();
    });

    await test.step('Save: file in the folder, request in the sidebar, tab open', async () => {
      await save.nameInput().fill(name);
      await save.saveButton().click();
      await expect(save.modal()).toBeHidden();
      // The saved request opens in its own tab; wait for it so the next test's "+" sees a settled tab bar
      await expect(buildCommonLocators(page).tabs.activeRequestTab()).toContainText(name);
      await expect.poll(() => fs.existsSync(path.join(dirB, FOLDER, `${name}.bru`))).toBe(true);
      await openfolder(page, B, FOLDER);
      await expect(locators.sidebar.request(name)).toBeVisible();
      await expect(locators.tabs.requestTab(name)).toBeVisible();
    });
  });

  test('search a folder name from the top level and save there', async () => {
    const save = buildSaveLocationLocators(page);
    const name = 'Saved via search';

    await openSaveDialogFromNewRequest();

    await test.step('Search shows the folder with its collection as location', async () => {
      await save.search().fill('refunds');
      await expect(save.searchResults().filter({ hasText: FOLDER }).filter({ hasText: B })).toHaveCount(1);
    });

    await test.step('Clicking the result opens that folder', async () => {
      await save.searchResults().filter({ hasText: FOLDER }).filter({ hasText: B }).click();
      await expect(save.breadcrumbs()).toContainText(FOLDER);
      await expect(save.search()).toHaveValue('');
      await expect(save.saveButton()).toBeVisible();
    });

    await test.step('Save lands in that folder', async () => {
      await save.nameInput().fill(name);
      await save.saveButton().click();
      await expect(save.modal()).toBeHidden();
      // The saved request opens in its own tab; wait for it so the next test's "+" sees a settled tab bar
      await expect(buildCommonLocators(page).tabs.activeRequestTab()).toContainText(name);
      await expect.poll(() => fs.existsSync(path.join(dirB, FOLDER, `${name}.bru`))).toBe(true);
    });
  });

  test('create a new folder inline, step into it and save there', async () => {
    const save = buildSaveLocationLocators(page);
    const name = 'Saved in new folder';

    await openSaveDialogFromNewRequest();
    await chooseSaveLocation(page, { collectionName: B });

    await test.step('New folder with Enter steps into it', async () => {
      await save.newFolderButton().click();
      await save.newFolderName().fill('Fresh');
      await save.newFolderName().press('Enter');
      await expect(save.breadcrumbs()).toContainText('Fresh', { timeout: 15000 });
    });

    await test.step('Save lands in the new folder', async () => {
      await save.nameInput().fill(name);
      await save.saveButton().click();
      await expect(save.modal()).toBeHidden();
      // The saved request opens in its own tab; wait for it so the next test's "+" sees a settled tab bar
      await expect(buildCommonLocators(page).tabs.activeRequestTab()).toContainText(name);
      await expect.poll(() => fs.existsSync(path.join(dirB, 'Fresh', `${name}.bru`))).toBe(true);
    });
  });

  test('create a collection with a name only, open it and save into it', async () => {
    const save = buildSaveLocationLocators(page);
    const name = 'Saved in new collection';

    await openSaveDialogFromNewRequest();

    await test.step('Name only: Options stay closed because a default location exists', async () => {
      await save.newCollectionButton().click();
      await expect(save.newCollectionLocation()).toHaveCount(0);
      await save.newCollectionName().fill('Created Here');
      await save.newCollectionCreate().click();
    });

    await test.step('The dialog opens the new collection', async () => {
      await expect(save.breadcrumbs()).toContainText('Created Here', { timeout: 20000 });
      await expect(save.saveButton()).toBeVisible();
    });

    await test.step('Save lands in the new collection', async () => {
      await save.nameInput().fill(name);
      await save.saveButton().click();
      await expect(save.modal()).toBeHidden();
      // The saved request opens in its own tab; wait for it so the next test's "+" sees a settled tab bar
      await expect(buildCommonLocators(page).tabs.activeRequestTab()).toContainText(name);
      await expect
        .poll(() => {
          const created = fs.readdirSync(defaultLocation).filter((entry) => entry.startsWith('Created'));
          return created.some((dir) => fs.readdirSync(path.join(defaultLocation, dir)).includes(`${name}.yml`));
        })
        .toBe(true);
    });
  });
});
