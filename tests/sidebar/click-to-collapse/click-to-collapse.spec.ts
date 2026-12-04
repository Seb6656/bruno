import { test, expect, closeElectronApp, Page } from '../../../playwright';
import path from 'path';
import { buildCommonLocators, waitForReadyPage } from '../../utils/page';
import { initBruCollection, writeBruRequest, writeBruFolder } from '../../utils/fixtures/bru-collection';

// "Invoicing" matches the query `inv` by name; "Beta" only through its `inventory` folder.
const INVOICING = 'Invoicing';
const BETA = 'Beta';

const SELECT_RANGE_MODIFIER = 'Shift';

const buildCollections = async (createTmpDir: (tag?: string) => Promise<string>) => {
  const root = await createTmpDir('click-to-collapse');

  const invoicingDir = path.join(root, INVOICING);
  initBruCollection(invoicingDir, INVOICING);
  writeBruRequest(invoicingDir, 'alpha-health', { seq: 1 });
  const invoices = writeBruFolder(invoicingDir, 'invoices', 1);
  writeBruRequest(invoices, 'invoice-create', { seq: 1 });
  writeBruRequest(invoices, 'invoice-list', { seq: 2 });
  const ledger = writeBruFolder(invoicingDir, 'ledger', 2);
  writeBruRequest(ledger, 'entry-one', { seq: 1 });

  const betaDir = path.join(root, BETA);
  initBruCollection(betaDir, BETA);
  writeBruRequest(betaDir, 'beta-ping', { seq: 1 });
  const inventory = writeBruFolder(betaDir, 'inventory', 1);
  writeBruRequest(inventory, 'stock-count', { seq: 1 });

  return {
    collectionPath: invoicingDir.split(path.sep).join('/'),
    secondCollectionPath: betaDir.split(path.sep).join('/')
  };
};

const launch = async (
  launchElectronApp: any,
  createTmpDir: (tag?: string) => Promise<string>,
  initDir = 'init-user-data'
) => {
  const templateVars = await buildCollections(createTmpDir);
  const app = await launchElectronApp({ initUserDataPath: path.join(__dirname, initDir), templateVars });
  const page = await waitForReadyPage(app);
  return { app, page, locators: buildCommonLocators(page) };
};

// The chevron points down (class `rotate-90`) exactly when the row is expanded.
const expectExpanded = async (chevron: ReturnType<Page['locator']>) => expect(chevron).toHaveClass(/rotate-90/);
const expectCollapsed = async (chevron: ReturnType<Page['locator']>) => expect(chevron).not.toHaveClass(/rotate-90/);

test.describe('Click a selected row to collapse it', () => {
  test('collection: second click collapses and keeps the settings tab active, third click expands', async ({ launchElectronApp, createTmpDir }) => {
    const { app, locators } = await launch(launchElectronApp, createTmpDir);
    const { sidebar, tabs } = locators;
    const chevron = sidebar.collectionChevron(INVOICING);

    try {
      await test.step('First click expands, loads and opens the settings tab', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.request('alpha-health')).toBeVisible({ timeout: 15000 });
        await expectExpanded(chevron);
        await expect(tabs.activeRequestTab()).toContainText('Collection');
      });

      await test.step('Second click collapses; the settings tab stays open and active', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.request('alpha-health')).toHaveCount(0);
        await expectCollapsed(chevron);
        await expect(tabs.activeRequestTab()).toContainText('Collection');
        await expect(tabs.allRequestTabs()).toHaveCount(1);
      });

      await test.step('Third click expands again', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.request('alpha-health')).toBeVisible();
        await expectExpanded(chevron);
      });
    } finally {
      await closeElectronApp(app);
    }
  });

  test('an expanded collection that is not selected is only selected by a click', async ({ launchElectronApp, createTmpDir }) => {
    const { app, page, locators } = await launch(launchElectronApp, createTmpDir);
    const { sidebar } = locators;

    try {
      await test.step('Open both collections; Beta is now the selected one', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.request('alpha-health')).toBeVisible({ timeout: 15000 });
        await sidebar.collection(BETA).click();
        await expect(sidebar.request('beta-ping')).toBeVisible({ timeout: 15000 });
      });

      await test.step('Clicking the expanded, unselected Invoicing selects it and leaves it expanded', async () => {
        await sidebar.collection(INVOICING).click();
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        await expectExpanded(sidebar.collectionChevron(INVOICING));
        await expect(sidebar.request('alpha-health')).toBeVisible();
        await expect(sidebar.collectionRow(INVOICING)).toHaveClass(/collection-focused-in-tab/);
        await expect(sidebar.collectionRow(BETA)).not.toHaveClass(/collection-focused-in-tab/);
      });
    } finally {
      await closeElectronApp(app);
    }
  });

  test('folder: second click collapses and keeps the folder settings tab active', async ({ launchElectronApp, createTmpDir }) => {
    const { app, locators } = await launch(launchElectronApp, createTmpDir);
    const { sidebar, tabs } = locators;
    const chevron = sidebar.folderChevron('invoices');

    try {
      await test.step('Load the collection', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.folder('invoices')).toBeVisible({ timeout: 15000 });
      });

      await test.step('First click expands the folder and opens its settings tab', async () => {
        await sidebar.folder('invoices').click();
        await expect(sidebar.request('invoice-create')).toBeVisible();
        await expectExpanded(chevron);
        await expect(tabs.activeRequestTab()).toContainText('invoices');
      });

      await test.step('Second click collapses it; the tab stays active', async () => {
        await sidebar.folder('invoices').click();
        await expect(sidebar.request('invoice-create')).toHaveCount(0);
        await expectCollapsed(chevron);
        await expect(tabs.activeRequestTab()).toContainText('invoices');
      });

      await test.step('Third click expands it again', async () => {
        await sidebar.folder('invoices').click();
        await expect(sidebar.request('invoice-create')).toBeVisible();
      });
    } finally {
      await closeElectronApp(app);
    }
  });

  test('collection: rapid repeat clicks on a selected row keep toggling it', async ({ launchElectronApp, createTmpDir }) => {
    const { app, locators } = await launch(launchElectronApp, createTmpDir);
    const { sidebar, tabs } = locators;
    const chevron = sidebar.collectionChevron(INVOICING);

    try {
      await test.step('Open and select the collection', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.request('alpha-health')).toBeVisible({ timeout: 15000 });
      });

      await test.step('A triple-click on the selected, expanded row ends collapsed', async () => {
        await sidebar.collection(INVOICING).click({ clickCount: 3 });
        await expectCollapsed(chevron);
        await expect(sidebar.request('alpha-health')).toHaveCount(0);
        await expect(tabs.activeRequestTab()).toContainText('Collection');
      });

      await test.step('A triple-click from there ends expanded', async () => {
        await sidebar.collection(INVOICING).click({ clickCount: 3 });
        await expectExpanded(chevron);
        await expect(sidebar.request('alpha-health')).toBeVisible();
      });

      await test.step('A quadruple-click ends where it started', async () => {
        await sidebar.collection(INVOICING).click({ clickCount: 4 });
        await expectExpanded(chevron);
      });
    } finally {
      await closeElectronApp(app);
    }
  });

  test('folder: rapid repeat clicks on a selected row keep toggling it', async ({ launchElectronApp, createTmpDir }) => {
    const { app, locators } = await launch(launchElectronApp, createTmpDir);
    const { sidebar, tabs } = locators;
    const chevron = sidebar.folderChevron('invoices');

    try {
      await test.step('Open the collection and select the expanded folder', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.folder('invoices')).toBeVisible({ timeout: 15000 });
        await sidebar.folder('invoices').click();
        await expect(sidebar.request('invoice-create')).toBeVisible();
      });

      await test.step('A triple-click ends collapsed; a double-click leaves it collapsed; a single click expands', async () => {
        await sidebar.folder('invoices').click({ clickCount: 3 });
        await expectCollapsed(chevron);
        await expect(sidebar.request('invoice-create')).toHaveCount(0);
        await expect(tabs.activeRequestTab()).toContainText('invoices');

        // Two clicks toggle twice, so a double-click leaves a collapsed folder collapsed.
        await sidebar.folder('invoices').click({ clickCount: 2 });
        await expectCollapsed(chevron);
        await expect(sidebar.request('invoice-create')).toHaveCount(0);

        await sidebar.folder('invoices').click();
        await expectExpanded(chevron);
        await expect(sidebar.request('invoice-create')).toBeVisible();
      });
    } finally {
      await closeElectronApp(app);
    }
  });

  test('collection: a double-click on an unselected, collapsed row ends collapsed and its tab stays a preview', async ({ launchElectronApp, createTmpDir }) => {
    const { app, locators } = await launch(launchElectronApp, createTmpDir);
    const { sidebar, tabs } = locators;

    try {
      await test.step('Select Invoicing so Beta is neither selected nor loaded', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.request('alpha-health')).toBeVisible({ timeout: 15000 });
      });

      await test.step('Double-click Beta: it opens and closes again', async () => {
        await sidebar.collection(BETA).dblclick();
        await expectCollapsed(sidebar.collectionChevron(BETA));
        await expect(sidebar.request('beta-ping')).toHaveCount(0);
        await expect(tabs.activeRequestTab()).toContainText('Collection');
        await expect(tabs.activeRequestTabContainer()).toHaveClass(/italic/);
      });
    } finally {
      await closeElectronApp(app);
    }
  });

  test('collection: a triple-click on an unselected, collapsed row ends expanded', async ({ launchElectronApp, createTmpDir }) => {
    const { app, locators } = await launch(launchElectronApp, createTmpDir);
    const { sidebar, tabs } = locators;

    try {
      await test.step('Select Invoicing so Beta is neither selected nor loaded', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.request('alpha-health')).toBeVisible({ timeout: 15000 });
      });

      await test.step('Triple-click Beta: open, close, open', async () => {
        await sidebar.collection(BETA).click({ clickCount: 3 });
        await expect(sidebar.request('beta-ping')).toBeVisible({ timeout: 15000 });
        await expectExpanded(sidebar.collectionChevron(BETA));
        await expect(tabs.activeRequestTabContainer()).toHaveClass(/italic/);
      });
    } finally {
      await closeElectronApp(app);
    }
  });

  test('folder: a double-click on an unselected, collapsed row ends collapsed and its tab stays a preview', async ({ launchElectronApp, createTmpDir }) => {
    const { app, locators } = await launch(launchElectronApp, createTmpDir);
    const { sidebar, tabs } = locators;

    try {
      await test.step('Load the collection', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.folder('invoices')).toBeVisible({ timeout: 15000 });
      });

      await test.step('Double-click the folder: it opens and closes again', async () => {
        await sidebar.folder('invoices').dblclick();
        await expectCollapsed(sidebar.folderChevron('invoices'));
        await expect(sidebar.request('invoice-create')).toHaveCount(0);
        await expect(tabs.activeRequestTab()).toContainText('invoices');
        await expect(tabs.activeRequestTabContainer()).toHaveClass(/italic/);
      });
    } finally {
      await closeElectronApp(app);
    }
  });

  test('folder: a triple-click on an unselected, collapsed row ends expanded', async ({ launchElectronApp, createTmpDir }) => {
    const { app, locators } = await launch(launchElectronApp, createTmpDir);
    const { sidebar, tabs } = locators;

    try {
      await test.step('Load the collection', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.folder('invoices')).toBeVisible({ timeout: 15000 });
      });

      await test.step('Triple-click the folder: open, close, open', async () => {
        await sidebar.folder('invoices').click({ clickCount: 3 });
        await expect(sidebar.request('invoice-create')).toBeVisible();
        await expectExpanded(sidebar.folderChevron('invoices'));
        await expect(tabs.activeRequestTabContainer()).toHaveClass(/italic/);
      });
    } finally {
      await closeElectronApp(app);
    }
  });

  test('a double-click on a request row still makes its tab permanent', async ({ launchElectronApp, createTmpDir }) => {
    const { app, locators } = await launch(launchElectronApp, createTmpDir);
    const { sidebar, tabs } = locators;

    try {
      await test.step('Load the collection', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.request('alpha-health')).toBeVisible({ timeout: 15000 });
      });

      await test.step('A single click opens a preview tab, a double-click pins it', async () => {
        await sidebar.request('alpha-health').click();
        await expect(tabs.activeRequestTabLabel()).toHaveClass(/italic/);
        await sidebar.request('alpha-health').dblclick();
        await expect(tabs.activeRequestTab()).toContainText('alpha-health');
        await expect(tabs.activeRequestTabLabel()).not.toHaveClass(/italic/);
      });
    } finally {
      await closeElectronApp(app);
    }
  });

  test('double-clicking a collection or folder settings tab in the tab bar makes it permanent', async ({ launchElectronApp, createTmpDir }) => {
    const { app, locators } = await launch(launchElectronApp, createTmpDir);
    const { sidebar, tabs } = locators;

    try {
      await test.step('Collection settings tab', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.folder('invoices')).toBeVisible({ timeout: 15000 });
        await expect(tabs.activeRequestTabContainer()).toHaveClass(/italic/);
        await tabs.activeRequestTab().locator('.tab-label').dblclick({ position: { x: 8, y: 8 } });
        await expect(tabs.activeRequestTabContainer()).not.toHaveClass(/italic/);
      });

      await test.step('Folder settings tab', async () => {
        await sidebar.folder('invoices').click();
        await expect(tabs.activeRequestTab()).toContainText('invoices');
        await expect(tabs.activeRequestTabContainer()).toHaveClass(/italic/);
        await tabs.activeRequestTab().locator('.tab-label').dblclick({ position: { x: 8, y: 8 } });
        await expect(tabs.activeRequestTabContainer()).not.toHaveClass(/italic/);
      });
    } finally {
      await closeElectronApp(app);
    }
  });

  test('large collection rows: a second name click collapses too', async ({ launchElectronApp, createTmpDir }) => {
    const { app, locators } = await launch(launchElectronApp, createTmpDir, 'init-user-data-large');
    const { sidebar, tabs } = locators;

    try {
      await test.step('Large rows are on; the first click expands', async () => {
        await expect(sidebar.collectionRow(INVOICING)).toHaveClass(/\blarge\b/);
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.request('alpha-health')).toBeVisible({ timeout: 15000 });
      });

      await test.step('The second click collapses and keeps the tab', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.request('alpha-health')).toHaveCount(0);
        await expectCollapsed(sidebar.collectionChevron(INVOICING));
        await expect(tabs.activeRequestTab()).toContainText('Collection');
      });

      await test.step('The subtitle line is clickable too and expands again', async () => {
        await sidebar.collectionSubtitle(INVOICING).click();
        await expect(sidebar.request('alpha-health')).toBeVisible();
      });
    } finally {
      await closeElectronApp(app);
    }
  });
});

test.describe('Click to collapse during a search', () => {
  test('matches are forced open, can be folded, and the pre-search tree comes back when the search clears', async ({ launchElectronApp, createTmpDir }) => {
    const { app, locators } = await launch(launchElectronApp, createTmpDir);
    const { sidebar, tabs } = locators;

    try {
      await test.step('Arrange: Invoicing expanded (folders closed), Beta loaded then collapsed', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.folder('invoices')).toBeVisible({ timeout: 15000 });
        await sidebar.collection(BETA).click();
        await expect(sidebar.folder('inventory')).toBeVisible({ timeout: 15000 });
        await sidebar.collectionChevron(BETA).click();
        await expect(sidebar.folder('inventory')).toHaveCount(0);
        await expect(sidebar.request('invoice-create')).toHaveCount(0);
      });

      await test.step('Searching forces the matching collections and folders open', async () => {
        await sidebar.searchToggle().click();
        await sidebar.searchInput().fill('inv');
        await expect(sidebar.request('invoice-create')).toBeVisible();
        await expect(sidebar.request('stock-count')).toBeVisible();
        await expectExpanded(sidebar.collectionChevron(BETA));
        await expectExpanded(sidebar.folderChevron('inventory'));
      });

      await test.step('Clicking the bold match in a selected collection name collapses it', async () => {
        // Beta holds the active tab, so the first click only selects Invoicing.
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.request('invoice-create')).toBeVisible();
        await sidebar.collectionSearchMatch(INVOICING).click();
        await expect(sidebar.folder('invoices')).toHaveCount(0);
        await expectCollapsed(sidebar.collectionChevron(INVOICING));
        await expect(tabs.activeRequestTab()).toContainText('Collection');
      });

      await test.step('The chevron expands it again, and collapses it again', async () => {
        await sidebar.collectionChevron(INVOICING).click();
        await expect(sidebar.request('invoice-create')).toBeVisible();
        await sidebar.collectionChevron(INVOICING).click();
        await expect(sidebar.folder('invoices')).toHaveCount(0);
        await sidebar.collectionChevron(INVOICING).click();
        await expect(sidebar.request('invoice-create')).toBeVisible();
      });

      await test.step('Clicking the bold match in a selected folder name collapses it', async () => {
        await sidebar.folder('invoices').click();
        await expect(tabs.activeRequestTab()).toContainText('invoices');
        await sidebar.itemSearchMatch('invoices').click();
        await expect(sidebar.request('invoice-create')).toHaveCount(0);
        await expectCollapsed(sidebar.folderChevron('invoices'));
        await expect(tabs.activeRequestTab()).toContainText('invoices');
      });

      await test.step('Changing the query forces everything open again', async () => {
        await sidebar.collectionChevron(BETA).click();
        await expect(sidebar.request('stock-count')).toHaveCount(0);
        await sidebar.searchInput().fill('invo');
        await expect(sidebar.request('invoice-create')).toBeVisible();
        await expectExpanded(sidebar.folderChevron('invoices'));
      });

      await test.step('Collapse a match once more, then clear the search: the pre-search tree is restored', async () => {
        await sidebar.folderChevron('invoices').click();
        await expect(sidebar.request('invoice-create')).toHaveCount(0);

        await sidebar.searchClear().click();
        // Invoicing was expanded before (with its folders closed); Beta was collapsed.
        await expect(sidebar.folder('invoices')).toBeVisible();
        await expect(sidebar.folder('ledger')).toBeVisible();
        await expectExpanded(sidebar.collectionChevron(INVOICING));
        await expect(sidebar.request('invoice-create')).toHaveCount(0);
        await expectCollapsed(sidebar.folderChevron('invoices'));
        await expectCollapsed(sidebar.collectionChevron(BETA));
        await expect(sidebar.folder('inventory')).toHaveCount(0);
      });
    } finally {
      await closeElectronApp(app);
    }
  });

  test('shift-click selects exactly the visible rows when a match is collapsed', async ({ launchElectronApp, createTmpDir }) => {
    const { app, locators } = await launch(launchElectronApp, createTmpDir);
    const { sidebar } = locators;

    try {
      await test.step('Load Invoicing and search for "inv"', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.folder('invoices')).toBeVisible({ timeout: 15000 });
        await sidebar.searchToggle().click();
        await sidebar.searchInput().fill('inv');
        await expect(sidebar.request('invoice-create')).toBeVisible();
      });

      await test.step('Select the `invoices` folder, then collapse it via its bold match', async () => {
        await sidebar.folder('invoices').click();
        await sidebar.itemSearchMatch('invoices').click();
        await expect(sidebar.request('invoice-create')).toHaveCount(0);
      });

      await test.step('Shift-click a request below it: the range is exactly the visible rows', async () => {
        await sidebar.request('alpha-health').click({ modifiers: [SELECT_RANGE_MODIFIER] });
        // invoices (collapsed), ledger, its request, and the root request.
        await expect(sidebar.selectedRows()).toHaveCount(4);
        for (const name of ['invoices', 'ledger', 'entry-one', 'alpha-health']) {
          await expect(sidebar.itemRow(name)).toHaveAttribute('data-selected', 'true');
        }
      });

      await test.step('Expanding the folder shows its children unselected: no hidden rows were selected', async () => {
        await sidebar.folderChevron('invoices').click();
        await expect(sidebar.request('invoice-create')).toBeVisible();
        await expect(sidebar.itemRow('invoice-create')).not.toHaveAttribute('data-selected', 'true');
        await expect(sidebar.itemRow('invoice-list')).not.toHaveAttribute('data-selected', 'true');
        await expect(sidebar.selectedRows()).toHaveCount(4);
      });
    } finally {
      await closeElectronApp(app);
    }
  });
});

test.describe('Collapse all', () => {
  test('sits between + and the more-actions menu in the header', async ({ launchElectronApp, createTmpDir }) => {
    const { app, page, locators } = await launch(launchElectronApp, createTmpDir);

    try {
      const add = page.getByTitle('Add new collection');
      const collapseAll = locators.sidebar.collapseAllButton();
      const more = page.getByTitle('More actions');
      await expect(collapseAll).toBeVisible();
      await expect(collapseAll).toHaveAttribute('title', 'Collapse all');

      const [addHandle, collapseHandle, moreHandle] = await Promise.all([
        add.elementHandle(), collapseAll.elementHandle(), more.elementHandle()
      ]);
      const order = await page.evaluate(([a, c, m]) => ({
        addBeforeCollapse: Boolean((a as Node).compareDocumentPosition(c as Node) & Node.DOCUMENT_POSITION_FOLLOWING),
        collapseBeforeMore: Boolean((c as Node).compareDocumentPosition(m as Node) & Node.DOCUMENT_POSITION_FOLLOWING)
      }), [addHandle, collapseHandle, moreHandle]);
      expect(order).toEqual({ addBeforeCollapse: true, collapseBeforeMore: true });
    } finally {
      await closeElectronApp(app);
    }
  });

  test('outside a search it collapses every collection and its folders', async ({ launchElectronApp, createTmpDir }) => {
    const { app, locators } = await launch(launchElectronApp, createTmpDir);
    const { sidebar } = locators;

    try {
      await test.step('Open both collections and expand a folder', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.folder('invoices')).toBeVisible({ timeout: 15000 });
        await sidebar.folder('invoices').click();
        await expect(sidebar.request('invoice-create')).toBeVisible();
        await sidebar.collection(BETA).click();
        await expect(sidebar.folder('inventory')).toBeVisible({ timeout: 15000 });
      });

      await test.step('Collapse all folds both collections', async () => {
        await sidebar.collapseAllButton().click();
        await expectCollapsed(sidebar.collectionChevron(INVOICING));
        await expectCollapsed(sidebar.collectionChevron(BETA));
        await expect(sidebar.folder('invoices')).toHaveCount(0);
        await expect(sidebar.folder('inventory')).toHaveCount(0);
      });

      await test.step('Re-expanding a collection shows its folders closed', async () => {
        await sidebar.collectionChevron(INVOICING).click();
        await expect(sidebar.folder('invoices')).toBeVisible();
        await expectCollapsed(sidebar.folderChevron('invoices'));
        await expect(sidebar.request('invoice-create')).toHaveCount(0);
      });
    } finally {
      await closeElectronApp(app);
    }
  });

  test('during a search it is disabled and leaves the tree alone', async ({ launchElectronApp, createTmpDir }) => {
    const { app, page, locators } = await launch(launchElectronApp, createTmpDir);
    const { sidebar } = locators;

    try {
      await test.step('Load Invoicing and start a search', async () => {
        await sidebar.collection(INVOICING).click();
        await expect(sidebar.folder('invoices')).toBeVisible({ timeout: 15000 });
        await sidebar.searchToggle().click();
        await sidebar.searchInput().fill('inv');
        await expect(sidebar.request('invoice-create')).toBeVisible();
      });

      await test.step('The button is disabled with an explanatory tooltip', async () => {
        await expect(sidebar.collapseAllButton()).toBeDisabled();
        await expect(sidebar.collapseAllButton()).toHaveAttribute('title', 'Clear the search to collapse all');
        // Chromium shows no tooltip on a disabled button: the pointer must land on the titled wrapper instead.
        await expect(sidebar.collapseAllWrapper()).toHaveAttribute('title', 'Clear the search to collapse all');
        const box = await sidebar.collapseAllButton().boundingBox();
        const hitTestId = await page.evaluate(
          ({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-testid]')?.getAttribute('data-testid'),
          { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }
        );
        expect(hitTestId).toBe('collections-header-collapse-all-wrapper');
        await sidebar.collapseAllButton().click({ force: true });
        await expect(sidebar.request('invoice-create')).toBeVisible();
        await expectExpanded(sidebar.collectionChevron(INVOICING));
      });

      await test.step('Clearing the search enables it again', async () => {
        await sidebar.searchClear().click();
        await expect(sidebar.collapseAllButton()).toBeEnabled();
        await expect(sidebar.collapseAllButton()).toHaveAttribute('title', 'Collapse all');
      });
    } finally {
      await closeElectronApp(app);
    }
  });
});
