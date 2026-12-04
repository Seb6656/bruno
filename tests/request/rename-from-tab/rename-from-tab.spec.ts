import * as fs from 'fs';
import * as path from 'path';
import type { Page } from '@playwright/test';
import { test, expect } from '../../../playwright';
import {
  buildCommonLocators,
  closeAllCollections,
  createCollection,
  createRequest,
  createTransientRequest,
  fillRequestUrl,
  openActiveRequestTabMenu
} from '../../utils/page';
import { findCollectionDir } from '../../naming-collisions/utils';

const readBruFiles = (dir: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const name of fs.readdirSync(dir)) {
    if (name.endsWith('.bru') && name !== 'collection.bru') {
      out[name] = fs.readFileSync(path.join(dir, name), 'utf8');
    }
  }
  return out;
};

test.describe('Rename request from the tab menu', () => {
  test.afterEach(async ({ page }) => {
    await closeAllCollections(page);
  });

  const renameFromTab = async (page: Page, newName: string) => {
    const { tabs, modal } = buildCommonLocators(page);
    await openActiveRequestTabMenu(page);
    await tabs.requestTabMenuItem('rename-request').click();
    const renameModal = modal.byTitle('Rename Request');
    await expect(renameModal).toBeVisible();
    await modal.itemNameInput(renameModal).fill(newName);
    await renameModal.getByTestId('rename-item-button').click();
    await expect(renameModal).toHaveCount(0);
  };

  test('renames a saved request from its tab', async ({ page, createTmpDir }) => {
    const { sidebar, tabs } = buildCommonLocators(page);
    const testDir = await createTmpDir('rename-from-tab-basic');

    await createCollection(page, 'Rename Basic', testDir, 'bru');
    await createRequest(page, 'old-name', 'Rename Basic');
    await expect(tabs.activeRequestTabLabel()).toContainText('old-name');

    await test.step('Rename via the tab menu', async () => {
      await renameFromTab(page, 'new-name');
    });

    await test.step('Tab stays open and active with the new name', async () => {
      await expect(tabs.allRequestTabs()).toHaveCount(1);
      await expect(tabs.activeRequestTabLabel()).toContainText('new-name');
    });

    await test.step('Sidebar shows the new name only', async () => {
      await expect(sidebar.request('new-name')).toBeVisible();
      await expect(sidebar.request('old-name')).toHaveCount(0);
    });
  });

  test('saves pending changes while renaming', async ({ page, createTmpDir }) => {
    const { sidebar, tabs } = buildCommonLocators(page);
    const testDir = await createTmpDir('rename-from-tab-draft');
    const editedUrl = 'http://localhost:8081/renamed-with-draft';

    await createCollection(page, 'Rename Draft', testDir, 'bru');
    await createRequest(page, 'draft-old', 'Rename Draft');

    await test.step('Edit the URL so the tab has a draft', async () => {
      await fillRequestUrl(page, editedUrl, { replace: true });
      await expect(tabs.draftIndicator()).toBeVisible();
    });

    await test.step('Rename via the tab menu', async () => {
      await renameFromTab(page, 'draft-new');
    });

    await test.step('New name in tab and sidebar, tab still active', async () => {
      await expect(tabs.activeRequestTabLabel()).toContainText('draft-new');
      await expect(sidebar.request('draft-new')).toBeVisible();
      await expect(sidebar.request('draft-old')).toHaveCount(0);
    });

    await test.step('Draft was saved: URL on disk', async () => {
      await expect
        .poll(() => Object.values(readBruFiles(findCollectionDir(testDir))).some((c) => c.includes(editedUrl)))
        .toBe(true);
    });
  });

  test('hides Rename Request for a scratch request', async ({ page, createTmpDir }) => {
    const { sidebar, tabs } = buildCommonLocators(page);
    const testDir = await createTmpDir('rename-from-tab-transient');

    await createCollection(page, 'Rename Scratch', testDir, 'bru');
    await sidebar.collection('Rename Scratch').click();
    await createTransientRequest(page, { requestType: 'HTTP' });

    await openActiveRequestTabMenu(page);
    await expect(tabs.requestTabMenuItem('clone-request')).toBeVisible();
    await expect(tabs.requestTabMenuItem('rename-request')).toHaveCount(0);
  });
});
