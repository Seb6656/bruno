import { test, expect, closeElectronApp, Page, Locator } from '../../../playwright';
import {
  buildCommonLocators,
  createCollection,
  createFolder,
  openCollection,
  setWindowContentSize,
  waitForReadyPage
} from '../../utils/page';

// Sidebar collection/folder menus are taller than the space above or below a mid-sidebar row on a short
// window. They must slide up to stay inside the window instead of hanging off the bottom.
const SHORT_HEIGHT = 600;
const TALL_HEIGHT = 800;
const WIDTH = 1000;

// Launches a fresh app (so the resized window and the collections never leak into other tests),
// sizes its window and builds `collectionCount` collections, with folders f1 and f2 in the last one.
const launchWithSidebar = async (launchElectronApp, createTmpDir, height: number, collectionCount: number) => {
  const app = await launchElectronApp();
  const page = await waitForReadyPage(app);

  await setWindowContentSize(app, page, { width: WIDTH, height });
  // Guards against a vacuous pass on a window that is tall enough for any menu.
  expect(await page.evaluate(() => window.innerHeight)).toBe(height);

  const names = Array.from({ length: collectionCount }, (_, i) => `c${i + 1}`);
  const last = names[names.length - 1];
  for (const name of names) {
    await createCollection(page, name, await createTmpDir(name));
  }
  await openCollection(page, last);
  await createFolder(page, 'f1', last);
  await createFolder(page, 'f2', last);
  await openCollection(page, last);

  return { app, page, names };
};

const verticalExtent = async (locator: Locator) => {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return { top: box!.y, bottom: box!.y + box!.height };
};

const expectInsideWindow = async (page: Page, locator: Locator) => {
  const { top, bottom } = await verticalExtent(locator);
  const innerHeight = await page.evaluate(() => window.innerHeight);
  expect(top).toBeGreaterThanOrEqual(0);
  expect(bottom).toBeLessThanOrEqual(innerHeight);
};

// With the collection menu open: the menu and its last item are inside the window, and "Remove" is clickable.
const expectMenuInsideWindowAndRemoveReachable = async (page: Page) => {
  const locators = buildCommonLocators(page);

  await expect(locators.dropdown.menu()).toBeVisible();
  await expectInsideWindow(page, locators.dropdown.menu());
  await expectInsideWindow(page, locators.dropdown.item('Remove'));

  await locators.dropdown.item('Remove').click();
  const dialog = locators.modal.byTitle('Remove Collection');
  await expect(dialog).toBeVisible();
  await locators.modal.button('Cancel').click();
  await expect(dialog).toBeHidden();
};

test.describe('Sidebar menus stay inside the window', () => {
  test('collection menu fits a short window and its last item is reachable', async ({ launchElectronApp, createTmpDir }) => {
    const { app, page, names } = await launchWithSidebar(launchElectronApp, createTmpDir, SHORT_HEIGHT, 6);
    const locators = buildCommonLocators(page);

    try {
      await test.step('Lower-half collection, opened with the ... button', async () => {
        await locators.sidebar.collection(names[4]).hover();
        await locators.actions.collectionActions(names[4]).click();
        await expectMenuInsideWindowAndRemoveReachable(page);
      });

      await test.step('Mid-sidebar collection, opened with a right-click', async () => {
        await locators.sidebar.collection(names[2]).click({ button: 'right' });
        await expectMenuInsideWindowAndRemoveReachable(page);
      });
    } finally {
      await closeElectronApp(app);
    }
  });

  test('folder menu fits a short window', async ({ launchElectronApp, createTmpDir }) => {
    const { app, page } = await launchWithSidebar(launchElectronApp, createTmpDir, SHORT_HEIGHT, 6);
    const locators = buildCommonLocators(page);

    try {
      await locators.sidebar.folder('f1').hover();
      await locators.actions.collectionItemActions('f1').click();

      await expect(locators.dropdown.menu()).toBeVisible();
      await expectInsideWindow(page, locators.dropdown.menu());
    } finally {
      await closeElectronApp(app);
    }
  });

  test('menus that already fit keep their placement', async ({ launchElectronApp, createTmpDir }) => {
    const { app, page, names } = await launchWithSidebar(launchElectronApp, createTmpDir, TALL_HEIGHT, 9);
    const locators = buildCommonLocators(page);

    try {
      await test.step('Folder low in the sidebar opens above its row', async () => {
        const row = locators.sidebar.folder('f1');
        await row.hover();
        await locators.actions.collectionItemActions('f1').click();

        await expect(locators.dropdown.menu()).toBeVisible();
        await expect(locators.dropdown.menuBox()).toHaveAttribute('data-placement', 'top-start');
        expect((await verticalExtent(locators.dropdown.menu())).bottom).toBeLessThanOrEqual((await verticalExtent(row)).top);

        await page.keyboard.press('Escape');
        await expect(locators.dropdown.menu()).toBeHidden();
      });

      await test.step('Collection near the top opens below its row', async () => {
        const row = locators.sidebar.collection(names[0]);
        await row.hover();
        await locators.actions.collectionActions(names[0]).click();

        await expect(locators.dropdown.menu()).toBeVisible();
        await expect(locators.dropdown.menuBox()).toHaveAttribute('data-placement', 'bottom-start');
        expect((await verticalExtent(locators.dropdown.menu())).top).toBeGreaterThanOrEqual((await verticalExtent(row)).bottom);
      });
    } finally {
      await closeElectronApp(app);
    }
  });
});
