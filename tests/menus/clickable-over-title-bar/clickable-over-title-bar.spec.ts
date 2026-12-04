import { test, expect } from '../../../playwright';
import { buildCommonLocators, createCollection } from '../../utils/page';

// Regression check that popups declare `-webkit-app-region: no-drag`. Without it the OS takes
// clicks over the title bar's drag area even when a menu is drawn on top (see Modal). This cannot
// reproduce the bug itself: Playwright clicks are dispatched to the page and never go through the
// OS drag region, so we assert the computed style instead.
const appRegionOf = (locator) => locator.evaluate((el) => getComputedStyle(el).getPropertyValue('-webkit-app-region'));

test.describe('Menus are clickable over the title bar drag area', () => {
  test('collection actions menu opts out of the drag region', async ({ page, createTmpDir }) => {
    const collectionName = 'title-bar-menu';
    const { actions } = buildCommonLocators(page);

    await test.step('Create a collection', async () => {
      await createCollection(page, collectionName, await createTmpDir('title-bar-menu'));
    });

    await test.step('Open its actions menu', async () => {
      await actions.collectionActions(collectionName).click();
      await expect(page.locator('.tippy-box.dropdown')).toBeVisible();
    });

    await test.step('Menu box has no-drag', async () => {
      expect(await appRegionOf(page.locator('.tippy-box.dropdown'))).toBe('no-drag');
    });
  });

  test('status bar theme menu opts out of the drag region', async ({ page }) => {
    await page.locator('[data-app-state="loaded"]').waitFor();

    await test.step('Open the theme menu', async () => {
      await page.locator('[data-trigger="theme"]').click();
      await expect(page.locator('.theme-menu')).toBeVisible();
    });

    await test.step('Menu root has no-drag', async () => {
      const menuRoot = page.locator('.theme-menu').locator('xpath=..');
      expect(await appRegionOf(menuRoot)).toBe('no-drag');
    });
  });
});
