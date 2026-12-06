import fs from 'fs';
import path from 'path';
import { test, expect, closeElectronApp, type ElectronApplication, type Page } from '../../../playwright';
import {
  buildCommonLocators,
  buildNewRequestLocationLocators,
  openCollection,
  openfolder,
  openNewRequestModal,
  openRequest,
  waitForReadyPage
} from '../../utils/page';
import { initBruCollection, writeBruFolder, writeBruRequest } from '../../utils/fixtures/bru-collection';

const A = 'Collection A';
const B = 'Collection B';
const FOLDER_A = 'Alpha';
const FOLDER_B = 'Refunds';
const newRequestShortcut = process.platform === 'darwin' ? 'Meta+n' : 'Control+n';
const toPosix = (p: string) => p.split(path.sep).join('/');

// A and B sit on disk and are listed in the workspace but not loaded (auto-load is off), so the
// picker also has to mount B when it is chosen.
test.describe.serial('New Request: choose where it goes', () => {
  let app: ElectronApplication;
  let page: Page;
  let dirA: string;
  let dirB: string;

  test.beforeAll(async ({ launchElectronApp, createTmpDir }) => {
    const root = await createTmpDir('new-request-location');
    dirA = path.join(root, 'a');
    dirB = path.join(root, 'b');
    const defaultLocation = path.join(root, 'new-collections');
    fs.mkdirSync(defaultLocation, { recursive: true });

    initBruCollection(dirA, A);
    writeBruRequest(dirA, 'a-request', { seq: 1 });
    const folderA = writeBruFolder(dirA, FOLDER_A, 2);
    writeBruRequest(folderA, 'existing-one', { seq: 1 });
    initBruCollection(dirB, B);
    writeBruFolder(dirB, FOLDER_B, 1);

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

  test('right-clicking a folder opens the form inside that folder and creates the request there', async () => {
    const form = buildNewRequestLocationLocators(page);
    const locators = buildCommonLocators(page);
    const name = 'Made in folder';

    await test.step('Open New Request on the folder', async () => {
      await openCollection(page, A);
      await openfolder(page, A, FOLDER_A);
      await openNewRequestModal(page, FOLDER_A, { inFolder: true });
    });

    await test.step('The picker is inside the folder and Create is enabled', async () => {
      await expect(form.breadcrumbs()).toContainText(A);
      await expect(form.breadcrumbs()).toContainText(FOLDER_A);
      await expect(form.createButton()).toBeEnabled();
    });

    await test.step('Create: the request is in that folder', async () => {
      await form.nameInput().fill(name);
      await form.createButton().click();
      await expect(form.modal()).toHaveCount(0);
      await expect.poll(() => fs.existsSync(path.join(dirA, FOLDER_A, `${name}.bru`))).toBe(true);
      await expect(locators.sidebar.folderRequest(FOLDER_A, name)).toBeVisible();
      // The new request opens in its own tab; let that settle before the next test
      await expect(locators.tabs.requestTab(name)).toBeVisible();
    });
  });

  test('going up and into another collection creates the request there', async () => {
    const form = buildNewRequestLocationLocators(page);
    const locators = buildCommonLocators(page);
    const name = 'Made elsewhere';

    await test.step('Open New Request on the folder in A', async () => {
      await openfolder(page, A, FOLDER_A);
      await openNewRequestModal(page, FOLDER_A, { inFolder: true });
      await expect(form.breadcrumbs()).toContainText(FOLDER_A);
    });

    await test.step('Go up to the list and into B > Refunds', async () => {
      await form.nameInput().fill(name);
      await form.breadcrumbItem('Collections').click();
      await form.collectionItem(B).click();
      await expect(form.folderItem(FOLDER_B)).toBeVisible({ timeout: 15000 });
      await form.folderItem(FOLDER_B).click();
      await expect(form.breadcrumbs()).toContainText(FOLDER_B);
    });

    await test.step('Create: the file is in B > Refunds and not in A > Alpha', async () => {
      await form.createButton().click();
      await expect(form.modal()).toHaveCount(0);
      await expect.poll(() => fs.existsSync(path.join(dirB, FOLDER_B, `${name}.bru`))).toBe(true);
      expect(fs.existsSync(path.join(dirA, FOLDER_A, `${name}.bru`))).toBe(false);
      expect(fs.existsSync(path.join(dirA, `${name}.bru`))).toBe(false);
      // The new request opens in its own tab; let that settle before the next test
      await expect(locators.tabs.requestTab(name)).toBeVisible();
    });
  });

  test('Cmd/Ctrl+N from a request tab starts on the collection list and needs a collection', async () => {
    const form = buildNewRequestLocationLocators(page);
    const locators = buildCommonLocators(page);
    const name = 'Made from shortcut';

    await test.step('Open a request tab and press the shortcut', async () => {
      await openRequest(page, A, 'a-request');
      await expect(locators.tabs.activeRequestTab()).toContainText('a-request');
      await page.keyboard.press(newRequestShortcut);
      await expect(form.modal()).toBeVisible();
    });

    await test.step('The picker is on the collection list and Create is disabled', async () => {
      await expect(form.breadcrumbs()).toHaveText('Collections');
      await expect(form.collectionItem(B)).toBeVisible({ timeout: 15000 });
      await expect(form.createButton()).toBeDisabled();
    });

    await test.step('Choosing a collection enables Create', async () => {
      await form.nameInput().fill(name);
      await form.collectionItem(B).click();
      await expect(form.newFolderButton()).toBeVisible({ timeout: 15000 });
      await expect(form.createButton()).toBeEnabled();
    });

    await test.step('Create: the request is at that collection root', async () => {
      await form.createButton().click();
      await expect(form.modal()).toHaveCount(0);
      await expect.poll(() => fs.existsSync(path.join(dirB, `${name}.bru`))).toBe(true);
      await openCollection(page, B);
      await expect(locators.sidebar.request(name)).toBeVisible();
    });
  });
});
