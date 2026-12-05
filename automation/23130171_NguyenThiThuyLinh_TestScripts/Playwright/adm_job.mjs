import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

// ======================================================
// 1. CONFIGURATION
// ======================================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const repo = process.env.ADM_REPO || __dirname;

const runId =
    process.env.ADM_RUN_ID ||
    `ADM_STRUCT_${new Date().toISOString().replace(/[:.]/g, '-')}`;

const outputDir = path.join(
    repo,
    'evidence',
    'executions',
    '23130171',
    runId
);

const screenshotDir = path.join(outputDir, 'screenshots');

const BASE_URL =
    process.env.ORANGEHRM_URL ||
    'https://opensource-demo.orangehrmlive.com/web/index.php/auth/login';

const ADMIN_USER = process.env.ORANGEHRM_ADMIN_USER || 'Admin';
const ADMIN_PASS = process.env.ORANGEHRM_ADMIN_PASS || 'admin123';

const HEADLESS = process.env.ADM_HEADLESS === 'true';
const SLOW_MO = Number(process.env.ADM_SLOW_MO || 300);

const NAV_TIMEOUT = Number(process.env.ADM_NAV_TIMEOUT || 60000);
const ACTION_TIMEOUT = Number(process.env.ADM_ACTION_TIMEOUT || 20000);
const MAX_LOGIN_ATTEMPTS = Number(process.env.ADM_LOGIN_ATTEMPTS || 3);

// ======================================================
// 2. TEST DATA
// ======================================================

const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;

const TEST_PARENT = {
  id: `LP${suffix}`,
  name: `ADM AUTO Parent ${suffix}`
};

const TEST_CHILD = {
  id: `LC${suffix}`,
  name: `ADM AUTO Child ${suffix}`
};

const TEST_TRIM = {
  id: `LT${suffix}`,
  name: `ADM AUTO Trim ${suffix}`
};

const TEST_SPECIAL = {
  id: `@#${suffix}`,
  name: `ADM AUTO Special ${suffix}`
};

const UPDATED_CHILD_NAME = `ADM AUTO Child Updated ${suffix}`;

const CASE_IDS = [
  'ADM_STRUCT_Login_01',
  'ADM_STRUCT_View_01',
  'ADM_STRUCT_View_02',
  'ADM_STRUCT_Expand_01',
  'ADM_STRUCT_Collapse_01',

  'ADM_STRUCT_EditMode_01',
  'ADM_STRUCT_EditMode_02',
  'ADM_STRUCT_EditMode_03',

  'ADM_STRUCT_Create_01',
  'ADM_STRUCT_Create_02',
  'ADM_STRUCT_Validation_01',
  'ADM_STRUCT_Validation_02',
  'ADM_STRUCT_Validation_03',
  'ADM_STRUCT_Validation_04',
  'ADM_STRUCT_Validation_05',

  'ADM_STRUCT_Create_03',

  'ADM_STRUCT_Update_01',
  'ADM_STRUCT_Update_02',
  'ADM_STRUCT_Update_03',
  'ADM_STRUCT_Update_04',
  'ADM_STRUCT_Update_05',

  'ADM_STRUCT_Delete_01',
  'ADM_STRUCT_Delete_02',
  'ADM_STRUCT_Delete_03',
  'ADM_STRUCT_Delete_04',
  'ADM_STRUCT_Persistence_01'
];

// ======================================================
// 3. REPORT
// ======================================================

const report = {
  module: 'ADM_STRUCT',
  runId,
  startTime: new Date().toISOString(),
  baseUrl: BASE_URL,
  results: [],
  summary: {},
  createdUnits: [],
  cleanup: [],
  apiResponses: [],
  notes: []
};

let browser;

// Danh sách dữ liệu được script tạo thành công.
const createdUnits = [];

// ======================================================
// 4. COMMON FUNCTIONS
// ======================================================

function uniqueName(prefix = 'AUTO_STRUCT') {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
}

function check(condition, message) {
  assert.ok(condition, message);
}

function skip(message) {
  const error = new Error(message);
  error.name = 'SkipTestError';
  throw error;
}

async function exists(locator) {
  return (await locator.count()) > 0;
}

async function waitReady(page) {
  await page.waitForLoadState('domcontentloaded').catch(() => {});

  await page.locator('.oxd-loading-spinner').waitFor({
    state: 'hidden',
    timeout: 15000
  }).catch(() => {});

  await page.locator('.oxd-form-loader').waitFor({
    state: 'hidden',
    timeout: 15000
  }).catch(() => {});
}

async function screenshot(page, filename) {
  if (!page || page.isClosed()) {
    return null;
  }

  const file = path.join(screenshotDir, filename);

  await page.screenshot({
    path: file,
    fullPage: false,
    animations: 'disabled'
  }).catch(() => {});

  return file;
}

async function writeReport() {
  await fs.mkdir(outputDir, { recursive: true });

  report.summary = {
    total: report.results.length,
    passed: report.results.filter(x => x.status === 'Passed').length,
    failed: report.results.filter(x => x.status === 'Failed').length,
    blocked: report.results.filter(x => x.status === 'Blocked').length,
    skipped: report.results.filter(x => x.status === 'Skipped').length
  };

  report.cleanupSummary = {
    passed: report.cleanup.filter(x => x.status === 'Passed').length,
    failed: report.cleanup.filter(x => x.status === 'Failed').length,
    alreadyAbsent: report.cleanup.filter(x => x.status === 'AlreadyAbsent').length,
    notAttempted: report.cleanup.filter(x => x.status === 'NotAttempted').length
  };

  report.endTime = new Date().toISOString();

  await fs.writeFile(
      path.join(outputDir, 'results.json'),
      JSON.stringify(report, null, 2),
      'utf8'
  );

  await fs.writeFile(
      path.join(outputDir, 'summary.json'),
      JSON.stringify(report.summary, null, 2),
      'utf8'
  );
}

// ======================================================
// 5. LOGIN
// ======================================================

async function login(page) {
  let lastError;

  for (let attempt = 1; attempt <= MAX_LOGIN_ATTEMPTS; attempt++) {
    try {
      console.log(
          `[LOGIN] Attempt ${attempt}/${MAX_LOGIN_ATTEMPTS}`
      );

      await page.goto(BASE_URL, {
        waitUntil: 'domcontentloaded',
        timeout: NAV_TIMEOUT
      });

      await page.locator('input[name="username"]').waitFor({
        state: 'visible',
        timeout: ACTION_TIMEOUT
      });

      await page.locator('input[name="username"]').fill(ADMIN_USER);
      await page.locator('input[name="password"]').fill(ADMIN_PASS);

      await page.getByRole('button', {
        name: 'Login',
        exact: true
      }).click();

      await page.waitForURL('**/dashboard/**', {
        timeout: NAV_TIMEOUT
      });

      await page.locator('.oxd-topbar-header').waitFor({
        state: 'visible',
        timeout: ACTION_TIMEOUT
      });

      await waitReady(page);

      console.log('[LOGIN] Login successful.');
      return;

    } catch (error) {
      lastError = error;

      console.log(
          `[LOGIN] Attempt ${attempt} failed: ${error.message}`
      );

      if (attempt < MAX_LOGIN_ATTEMPTS) {
        await page.waitForTimeout(1500 * attempt).catch(() => {});
      }
    }
  }

  throw new Error(
      `Login failed after ${MAX_LOGIN_ATTEMPTS} attempts. ` +
      `${lastError?.message || ''}`
  );
}

// ======================================================
// 6. NAVIGATE ORGANIZATION STRUCTURE
// ======================================================

async function openOrganizationStructure(page) {
  const structureUrl =
      `${new URL(BASE_URL).origin}/web/index.php/admin/viewCompanyStructure`;

  await page.goto(structureUrl, {
    waitUntil: 'domcontentloaded',
    timeout: NAV_TIMEOUT
  });

  // Session có thể hết hạn khi truy cập trực tiếp.
  if (page.url().includes('/auth/login')) {
    await login(page);

    await page.goto(structureUrl, {
      waitUntil: 'domcontentloaded',
      timeout: NAV_TIMEOUT
    });
  }

  const heading = page.locator(
      'h6:has-text("Organization Structure"), h6:has-text("Structure")'
  );

  await heading.waitFor({
    state: 'visible',
    timeout: ACTION_TIMEOUT
  });

  await page.locator('.org-name').first().waitFor({
    state: 'visible',
    timeout: ACTION_TIMEOUT
  });

  await waitReady(page);
}

// ======================================================
// 7. EDIT MODE
// ======================================================

function editToggle(page) {
  return page.locator('input[type="checkbox"]').first();
}

async function ensureEditModeOn(page) {
  const toggle = editToggle(page);

  await toggle.waitFor({
    state: 'attached',
    timeout: ACTION_TIMEOUT
  });

  if (!(await toggle.isChecked())) {
    await toggle.check({ force: true });
    await page.waitForTimeout(300);
  }

  check(
      await toggle.isChecked(),
      'Edit mode không được bật.'
  );

  return toggle;
}

async function ensureEditModeOff(page) {
  const toggle = editToggle(page);

  await toggle.waitFor({
    state: 'attached',
    timeout: ACTION_TIMEOUT
  });

  if (await toggle.isChecked()) {
    await toggle.uncheck({ force: true });
    await page.waitForTimeout(300);
  }

  check(
      !(await toggle.isChecked()),
      'Edit mode không được tắt.'
  );

  return toggle;
}

// ======================================================
// 8. UNIT LOCATORS
// ======================================================

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function unitLocator(page, id) {
  const escapedId = escapeRegex(id);

  return page.locator('.org-name').filter({
    hasText: new RegExp(`^${escapedId}:`)
  });
}

async function unitExists(page, id) {
  const unit = unitLocator(page, id);

  return await unit.isVisible().catch(() => false);
}

async function revealChild(page, childId, parentId) {
  const child = unitLocator(page, childId);

  if (await child.isVisible().catch(() => false)) {
    return;
  }

  const parent = unitLocator(page, parentId);

  await parent.waitFor({
    state: 'visible',
    timeout: ACTION_TIMEOUT
  });

  const expandButton = parent.locator(
      'xpath=ancestor::li[1]//button[contains(@class,"oxd-tree-node-toggle")]'
  );

  if (await expandButton.count()) {
    await expandButton.first().click();

    await child.waitFor({
      state: 'visible',
      timeout: ACTION_TIMEOUT
    });
  }
}

// ======================================================
// 9. FORM FUNCTIONS
// ======================================================

function activeForm(page) {
  return page.locator('.oxd-form').last();
}

async function openAddForm(page, parentId = null) {
  await ensureEditModeOn(page);

  let addButton;

  if (parentId) {
    addButton = await findUnitAction(page, parentId, 'add');
  } else {
    addButton = page.locator('button').filter({
      hasText: /^\s*Add\s*$/i
    });
  }

  await addButton.waitFor({
    state: 'visible',
    timeout: ACTION_TIMEOUT
  });

  await addButton.click();

  await activeForm(page).waitFor({
    state: 'visible',
    timeout: ACTION_TIMEOUT
  });

  await waitReady(page);
}

async function fillUnitForm(page, id, name) {
  const form = activeForm(page);
  const inputs = form.locator('input');

  check(
      await inputs.count() >= 2,
      'Không tìm thấy đủ trường ID và Name.'
  );

  await inputs.nth(0).fill(id);
  await inputs.nth(1).fill(name);
}

async function submitForm(page) {
  const button = activeForm(page).locator(
      'button[type="submit"]'
  );

  await button.waitFor({
    state: 'visible',
    timeout: ACTION_TIMEOUT
  });

  await button.click();

  await waitReady(page);
  await page.waitForTimeout(300);
}

async function cancelModal(page) {
  const cancelButton = page.getByRole('button', {
    name: /^Cancel$/i
  }).last();

  if (await cancelButton.isVisible().catch(() => false)) {
    await cancelButton.click();

    await cancelButton.waitFor({
      state: 'hidden',
      timeout: 8000
    }).catch(() => {});
  }
}

async function validationErrors(page) {
  return page.locator(
      '.oxd-input-group__message, .oxd-input-field-error-message'
  );
}

// ======================================================
// 10. FIND UNIT ACTION
// ======================================================

async function findUnitAction(page, unitId, action) {
  const unit = unitLocator(page, unitId);

  await unit.waitFor({
    state: 'visible',
    timeout: ACTION_TIMEOUT
  });

  const unitRow = unit.locator('..');

  const iconSelector = {
    edit: '.bi-pencil-fill, .bi-pencil',
    delete: '.bi-trash-fill, .bi-trash',
    add: '.bi-plus'
  }[action];

  check(
      Boolean(iconSelector),
      `Action không hợp lệ: ${action}`
  );

  const button = unitRow.locator('button').filter({
    has: unitRow.locator(iconSelector)
  });

  check(
      await button.count() === 1,
      `Không tìm thấy duy nhất nút ${action} của unit ${unitId}.`
  );

  return button;
}

async function openEdit(page, unitId) {
  await ensureEditModeOn(page);

  const editButton = await findUnitAction(
      page,
      unitId,
      'edit'
  );

  await editButton.click();

  await activeForm(page).waitFor({
    state: 'visible',
    timeout: ACTION_TIMEOUT
  });

  return activeForm(page);
}

async function openDelete(page, unitId) {
  await ensureEditModeOn(page);

  const deleteButton = await findUnitAction(
      page,
      unitId,
      'delete'
  );

  await deleteButton.click();

  await page.getByRole('button', {
    name: /yes, delete/i
  }).waitFor({
    state: 'visible',
    timeout: ACTION_TIMEOUT
  });
}

async function confirmDelete(page, confirm = true) {
  const button = page.getByRole('button', {
    name: confirm ? /yes, delete/i : /no, cancel/i
  });

  await button.waitFor({
    state: 'visible',
    timeout: ACTION_TIMEOUT
  });

  if (confirm) {
    const responsePromise = page.waitForResponse(
        response =>
            response.request().method() === 'DELETE' &&
            response.url().includes('/api/v2/admin/subunits'),
        { timeout: NAV_TIMEOUT }
    );

    await button.click();

    const response = await responsePromise;

    check(
        response.ok(),
        `Delete unit HTTP ${response.status()}`
    );
  } else {
    await button.click();
  }

  await button.waitFor({
    state: 'hidden',
    timeout: ACTION_TIMEOUT
  }).catch(() => {});

  await waitReady(page);
}

// ======================================================
// 11. CREATE UNIT
// ======================================================

async function addUnit(page, id, name, parentId = null) {
  check(
      !(await unitExists(page, id)),
      `Unit đã tồn tại trước khi tạo: ${id}`
  );

  await openAddForm(page, parentId);
  await fillUnitForm(page, id, name);

  const responsePromise = page.waitForResponse(
      response =>
          response.request().method() === 'POST' &&
          response.url().includes('/api/v2/admin/subunits'),
      { timeout: NAV_TIMEOUT }
  );

  await submitForm(page);

  const response = await responsePromise;

  check(
      response.ok(),
      `Create unit HTTP ${response.status()}`
  );

  // Chỉ ghi nhận khi POST thành công.
  const created = {
    id,
    name,
    createdAt: new Date().toISOString()
  };

  createdUnits.push(created);
  report.createdUnits.push(created);

  if (parentId) {
    await revealChild(page, id, parentId);
  }

  await unitLocator(page, id).waitFor({
    state: 'visible',
    timeout: ACTION_TIMEOUT
  });

  return true;
}

// ======================================================
// 12. RUN CASE
// ======================================================

async function runCase(id, title, fn) {
  if (process.env.ADM_ONLY) {
    const selected = process.env.ADM_ONLY
        .split(',')
        .map(value => value.trim());

    const index = CASE_IDS.indexOf(id) + 1;

    if (
        !selected.includes(id) &&
        !selected.includes(String(index))
    ) {
      return;
    }
  }

  const started = Date.now();

  const result = {
    id,
    title,
    status: 'Not Run',
    message: '',
    durationMs: 0,
    screenshot: null,
    errorScreenshot: null
  };

  let context;
  let page;

  try {
    context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      locale: 'en-US'
    });

    page = await context.newPage();

    page.setDefaultTimeout(ACTION_TIMEOUT);
    page.setDefaultNavigationTimeout(NAV_TIMEOUT);

    page.on('response', response => {
      if (
          response.url().includes('/api/v2/admin/subunits')
      ) {
        report.apiResponses.push({
          caseId: id,
          method: response.request().method(),
          status: response.status(),
          url: response.url()
        });
      }
    });

    // Mỗi test case đăng nhập riêng.
    await login(page);
    await openOrganizationStructure(page);

    await fn(page);

    result.status = 'Passed';
    result.message = 'Test case thực hiện thành công.';

  } catch (error) {
    if (error.name === 'SkipTestError') {
      result.status = 'Skipped';
      result.message = error.message;
    } else if (error.name === 'AssertionError') {
      result.status = 'Failed';
      result.message = error.message;
    } else if (
        error.name === 'TimeoutError' ||
        error.message?.includes('Timeout')
    ) {
      result.status = page && !page.isClosed()
          ? 'Failed'
          : 'Blocked';

      result.message = error.message;
    } else {
      result.status = 'Blocked';
      result.message = error.message;
    }

    if (page && !page.isClosed()) {
      const index = CASE_IDS.indexOf(id) + 1;

      result.errorScreenshot = await screenshot(
          page,
          `${String(index).padStart(2, '0')}_${id}_ERROR.png`
      );
    }

  } finally {
    result.durationMs = Date.now() - started;

    if (page && !page.isClosed()) {
      const index = CASE_IDS.indexOf(id) + 1;

      result.screenshot = await screenshot(
          page,
          `${String(index).padStart(2, '0')}_${id}.png`
      );
    }

    await context?.close().catch(() => {});

    report.results.push(result);

    await writeReport();

    console.log(
        `[${result.status}] ${id} - ${result.message}`
    );
  }
}

// ======================================================
// 13. CLEANUP
// ======================================================

async function recordCleanup(id, status, message) {
  report.cleanup.push({
    unitId: id,
    status,
    message,
    time: new Date().toISOString()
  });

  await writeReport();
}

async function cleanupCreatedUnits() {
  if (createdUnits.length === 0) {
    report.notes.push(
        'Không có unit nào được script tạo thành công trong lần chạy này.'
    );
    return;
  }

  let context;
  let page;

  try {
    context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      locale: 'en-US'
    });

    page = await context.newPage();

    page.setDefaultTimeout(ACTION_TIMEOUT);
    page.setDefaultNavigationTimeout(NAV_TIMEOUT);

    await login(page);
    await openOrganizationStructure(page);

    // Xóa đơn vị con trước, đơn vị cha sau.
    const cleanupOrder = [...createdUnits].reverse();

    for (const unit of cleanupOrder) {
      try {
        await waitReady(page);

        if (!(await unitExists(page, unit.id))) {
          await recordCleanup(
              unit.id,
              'AlreadyAbsent',
              'Unit không còn hiển thị khi cleanup.'
          );

          continue;
        }

        await openDelete(page, unit.id);
        await confirmDelete(page, true);

        const stillExists = await unitExists(page, unit.id);

        await recordCleanup(
            unit.id,
            stillExists ? 'Failed' : 'Passed',
            stillExists
                ? 'Unit vẫn tồn tại sau khi xóa.'
                : 'Đã xóa và xác minh unit do script tạo.'
        );

      } catch (error) {
        await recordCleanup(
            unit.id,
            'Failed',
            `${error.name}: ${error.message}`
        );
      }
    }

  } catch (error) {
    await recordCleanup(
        'CLEANUP',
        'Failed',
        `${error.name}: ${error.message}`
    );

  } finally {
    await context?.close().catch(() => {});
  }
}

// ======================================================
// 14. TEST CASES
// ======================================================

await fs.mkdir(screenshotDir, { recursive: true });

try {
  browser = await chromium.launch({
    headless: HEADLESS,
    slowMo: SLOW_MO
  });

  // --------------------------------------------------
  // 01 - LOGIN
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Login_01',
      'Đăng nhập và mở Organization Structure',
      async page => {
        const heading = page.locator(
            'h6:has-text("Organization Structure"), h6:has-text("Structure")'
        );

        check(
            await heading.isVisible(),
            'Đăng nhập và mở Organization Structure thành công.'
        );
      }
  );

  // --------------------------------------------------
  // 02 - VIEW CONTAINER
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_View_01',
      'Hiển thị màn hình Organization Structure',
      async page => {
        const container = page.locator(
            '.orangehrm-paper-container'
        ).first();

        check(
            await container.isVisible(),
            'Container Organization Structure hiển thị.'
        );
      }
  );

  // --------------------------------------------------
  // 03 - VIEW TREE
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_View_02',
      'Hiển thị cây cơ cấu tổ chức',
      async page => {
        const tree = page.locator(
            '.org-container, .oxd-tree-node, .org-name'
        ).first();

        check(
            await tree.isVisible(),
            'Cây cơ cấu tổ chức hiển thị.'
        );
      }
  );

  // --------------------------------------------------
  // 04 - EXPAND
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Expand_01',
      'Mở rộng cây cơ cấu tổ chức',
      async page => {
        const expand = page.locator(
            '.bi-plus, button[aria-label*="Expand" i]'
        ).first();

        if (!(await expand.isVisible().catch(() => false))) {
          skip('Không tìm thấy nút Expand phù hợp.');
        }

        await expand.click();
        await page.waitForTimeout(300);

        const collapse = page.locator(
            '.bi-dash, button[aria-label*="Collapse" i]'
        );

        check(
            await collapse.count() > 0,
            'Sau khi mở rộng xuất hiện trạng thái Collapse.'
        );
      }
  );

  // --------------------------------------------------
  // 05 - COLLAPSE
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Collapse_01',
      'Thu gọn cây cơ cấu tổ chức',
      async page => {
        const collapse = page.locator(
            '.bi-dash, button[aria-label*="Collapse" i]'
        ).first();

        if (!(await collapse.isVisible().catch(() => false))) {
          skip('Không tìm thấy nút Collapse phù hợp.');
        }

        await collapse.click();
        await page.waitForTimeout(300);

        const expand = page.locator(
            '.bi-plus, button[aria-label*="Expand" i]'
        );

        check(
            await expand.count() > 0,
            'Sau khi thu gọn xuất hiện nút Expand.'
        );
      }
  );

  // --------------------------------------------------
  // 06 - EDIT MODE ON
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_EditMode_01',
      'Bật chế độ Edit',
      async page => {
        const toggle = await ensureEditModeOn(page);

        check(
            await toggle.isChecked(),
            'Edit mode được bật thành công.'
        );
      }
  );

  // --------------------------------------------------
  // 07 - EDIT MODE OFF
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_EditMode_02',
      'Tắt chế độ Edit',
      async page => {
        const toggle = await ensureEditModeOff(page);

        check(
            !(await toggle.isChecked()),
            'Edit mode được tắt thành công.'
        );
      }
  );

  // --------------------------------------------------
  // 08 - EDIT MODE TOGGLE
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_EditMode_03',
      'Bật và tắt Edit Mode nhiều lần',
      async page => {
        const toggle = editToggle(page);

        await toggle.waitFor({
          state: 'attached'
        });

        await ensureEditModeOn(page);

        check(
            await toggle.isChecked(),
            'Lần thứ nhất: Edit mode được bật.'
        );

        await ensureEditModeOff(page);

        check(
            !(await toggle.isChecked()),
            'Lần thứ hai: Edit mode được tắt.'
        );

        await ensureEditModeOn(page);

        check(
            await toggle.isChecked(),
            'Lần thứ ba: Edit mode được bật lại.'
        );
      }
  );

  // --------------------------------------------------
  // 09 - CREATE PARENT
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Create_01',
      'Tạo đơn vị cha hợp lệ',
      async page => {
        await addUnit(
            page,
            TEST_PARENT.id,
            TEST_PARENT.name
        );

        check(
            await unitExists(page, TEST_PARENT.id),
            'Đơn vị cha được tạo và hiển thị.'
        );
      }
  );

  // --------------------------------------------------
  // 10 - CREATE CHILD
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Create_02',
      'Tạo đơn vị con hợp lệ',
      async page => {
        if (!(await unitExists(page, TEST_PARENT.id))) {
          skip('Không tìm thấy đơn vị cha được tạo ở test case trước.');
        }

        await addUnit(
            page,
            TEST_CHILD.id,
            TEST_CHILD.name,
            TEST_PARENT.id
        );

        check(
            await unitExists(page, TEST_CHILD.id),
            'Đơn vị con được tạo và hiển thị.'
        );
      }
  );

  // --------------------------------------------------
  // 11 - REQUIRED VALIDATION
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Validation_01',
      'Kiểm tra trường bắt buộc',
      async page => {
        await openAddForm(page);
        await submitForm(page);

        const errors = validationErrors(page);

        check(
            await errors.count() > 0 &&
            await errors.first().isVisible(),
            'Form hiển thị lỗi khi bỏ trống trường bắt buộc.'
        );
      }
  );

  // --------------------------------------------------
  // 12 - DUPLICATE ID
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Validation_02',
      'Kiểm tra ID đơn vị bị trùng',
      async page => {
        if (!(await unitExists(page, TEST_CHILD.id))) {
          skip('Không có đơn vị con để kiểm tra ID trùng.');
        }

        await openAddForm(page);

        await fillUnitForm(
            page,
            TEST_CHILD.id,
            `Duplicate ${suffix}`
        );

        await submitForm(page);

        const errors = validationErrors(page);

        const hasError =
            await errors.count() > 0 &&
            await errors.first().isVisible().catch(() => false);

        const duplicateCount = await unitLocator(
            page,
            TEST_CHILD.id
        ).count();

        check(
            hasError || duplicateCount === 1,
            'Hệ thống không tạo thêm đơn vị có ID trùng.'
        );

        await cancelModal(page);
      }
  );

  // --------------------------------------------------
  // 13 - SPECIAL CHARACTERS
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Validation_03',
      'Kiểm tra ID chứa ký tự đặc biệt',
      async page => {
        await openAddForm(page);

        await fillUnitForm(
            page,
            TEST_SPECIAL.id,
            TEST_SPECIAL.name
        );

        await submitForm(page);

        const errors = validationErrors(page);

        const hasError =
            await errors.count() > 0 &&
            await errors.first().isVisible().catch(() => false);

        const created = await unitExists(page, TEST_SPECIAL.id);

        if (created) {
          const item = {
            id: TEST_SPECIAL.id,
            name: TEST_SPECIAL.name,
            createdAt: new Date().toISOString()
          };

          createdUnits.push(item);
          report.createdUnits.push(item);
        }

        check(
            hasError || !created,
            'ID chứa ký tự đặc biệt bị từ chối.'
        );

        await cancelModal(page);
      }
  );

  // --------------------------------------------------
  // 14 - TRIM NAME
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Validation_04',
      'Kiểm tra khoảng trắng đầu và cuối tên đơn vị',
      async page => {
        await addUnit(
            page,
            TEST_TRIM.id,
            `   ${TEST_TRIM.name}   `
        );

        const unit = unitLocator(page, TEST_TRIM.id);

        const text = await unit.innerText();

        check(
            text.includes(TEST_TRIM.name),
            'Tên đơn vị được lưu và hiển thị sau khi xử lý khoảng trắng.'
        );
      }
  );

  // --------------------------------------------------
  // 15 - DESCRIPTION LENGTH
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Validation_05',
      'Kiểm tra giới hạn độ dài mô tả',
      async page => {
        await openAddForm(page);

        const textarea = activeForm(page).locator('textarea').first();

        if (!(await textarea.isVisible().catch(() => false))) {
          skip('Form không có trường mô tả.');
        }

        await textarea.fill('A'.repeat(401));
        await submitForm(page);

        const errors = validationErrors(page);

        const hasError =
            await errors.count() > 0 &&
            await errors.first().isVisible().catch(() => false);

        const currentValue = await textarea.inputValue().catch(() => '');

        check(
            currentValue.length <= 400 || hasError,
            'Hệ thống giới hạn độ dài mô tả hoặc hiển thị lỗi.'
        );

        await cancelModal(page);
      }
  );

  // --------------------------------------------------
  // 16 - CANCEL CREATE
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Create_03',
      'Hủy tạo đơn vị',
      async page => {
        const cancelId = `CANCEL${suffix}`;
        const cancelName = `ADM AUTO CANCEL ${suffix}`;

        await openAddForm(page);

        await fillUnitForm(
            page,
            cancelId,
            cancelName
        );

        await cancelModal(page);

        check(
            !(await unitExists(page, cancelId)),
            'Hủy Add không tạo đơn vị mới.'
        );
      }
  );

  // --------------------------------------------------
  // 17 - UPDATE NAME
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Update_01',
      'Cập nhật tên đơn vị',
      async page => {
        if (!(await unitExists(page, TEST_CHILD.id))) {
          skip('Không có đơn vị con để kiểm tra cập nhật tên.');
        }

        await openEdit(page, TEST_CHILD.id);

        const inputs = activeForm(page).locator('input');

        await inputs.nth(1).fill(UPDATED_CHILD_NAME);

        const responsePromise = page.waitForResponse(
            response =>
                response.request().method() === 'PUT' &&
                response.url().includes('/api/v2/admin/subunits'),
            { timeout: NAV_TIMEOUT }
        );

        await submitForm(page);

        const response = await responsePromise;

        check(
            response.ok(),
            `Update unit HTTP ${response.status()}`
        );

        await revealChild(page, TEST_CHILD.id, TEST_PARENT.id);

        const updatedUnit = unitLocator(page, TEST_CHILD.id);

        check(
            (await updatedUnit.innerText()).includes(UPDATED_CHILD_NAME),
            'Tên đơn vị được cập nhật.'
        );

        TEST_CHILD.name = UPDATED_CHILD_NAME;

        const created = createdUnits.find(
            unit => unit.id === TEST_CHILD.id
        );

        if (created) {
          created.name = UPDATED_CHILD_NAME;
        }
      }
  );

  // --------------------------------------------------
  // 18 - UPDATE DESCRIPTION
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Update_02',
      'Cập nhật mô tả đơn vị',
      async page => {
        if (!(await unitExists(page, TEST_CHILD.id))) {
          skip('Không có đơn vị con để cập nhật mô tả.');
        }

        await openEdit(page, TEST_CHILD.id);

        const textarea = activeForm(page).locator('textarea').first();

        if (!(await textarea.isVisible().catch(() => false))) {
          skip('Form Edit không có trường mô tả.');
        }

        const description =
            `ADM AUTO description updated ${suffix}`;

        await textarea.fill(description);

        const responsePromise = page.waitForResponse(
            response =>
                response.request().method() === 'PUT' &&
                response.url().includes('/api/v2/admin/subunits'),
            { timeout: NAV_TIMEOUT }
        );

        await submitForm(page);

        const response = await responsePromise;

        check(
            response.ok(),
            `Update description HTTP ${response.status()}`
        );

        await revealChild(page, TEST_CHILD.id, TEST_PARENT.id);
        await openEdit(page, TEST_CHILD.id);

        const savedDescription = await activeForm(page)
            .locator('textarea')
            .first()
            .inputValue();

        check(
            savedDescription === description,
            'Mô tả được lưu sau khi mở lại form.'
        );

        await cancelModal(page);
      }
  );

  // --------------------------------------------------
  // 19 - ID READ ONLY
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Update_03',
      'Kiểm tra ID không cho phép chỉnh sửa',
      async page => {
        if (!(await unitExists(page, TEST_CHILD.id))) {
          skip('Không có đơn vị con để kiểm tra ID.');
        }

        await openEdit(page, TEST_CHILD.id);

        const idInput = activeForm(page).locator('input').first();

        const readOnly =
            await idInput.isDisabled() ||
            await idInput.getAttribute('readonly') !== null;

        check(
            readOnly,
            'Trường ID không cho phép chỉnh sửa.'
        );

        await cancelModal(page);
      }
  );

  // --------------------------------------------------
  // 20 - ID IMMUTABLE
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Update_04',
      'Kiểm tra ID giữ nguyên khi Edit',
      async page => {
        if (!(await unitExists(page, TEST_CHILD.id))) {
          skip('Không có đơn vị con để kiểm tra ID.');
        }

        await openEdit(page, TEST_CHILD.id);

        const idInput = activeForm(page).locator('input').first();

        check(
            await idInput.inputValue() === TEST_CHILD.id,
            'ID trong form Edit giữ nguyên giá trị ban đầu.'
        );

        await cancelModal(page);
      }
  );

  // --------------------------------------------------
  // 21 - CANCEL UPDATE
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Update_05',
      'Hủy cập nhật đơn vị',
      async page => {
        if (!(await unitExists(page, TEST_CHILD.id))) {
          skip('Không có đơn vị con để kiểm tra Cancel Edit.');
        }

        await openEdit(page, TEST_CHILD.id);

        const nameInput = activeForm(page).locator('input').nth(1);
        const originalName = await nameInput.inputValue();

        await nameInput.fill(`CANCEL EDIT ${suffix}`);

        await cancelModal(page);

        await openEdit(page, TEST_CHILD.id);

        const currentName = await activeForm(page)
            .locator('input')
            .nth(1)
            .inputValue();

        check(
            currentName === originalName,
            'Hủy Edit không lưu tên mới.'
        );

        await cancelModal(page);
      }
  );

  // --------------------------------------------------
  // 22 - DELETE CHILD
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Delete_01',
      'Xóa đơn vị con',
      async page => {
        if (!(await unitExists(page, TEST_CHILD.id))) {
          skip('Không có đơn vị con để kiểm tra xóa.');
        }

        await openDelete(page, TEST_CHILD.id);
        await confirmDelete(page, true);

        check(
            !(await unitExists(page, TEST_CHILD.id)),
            'Đơn vị con đã bị xóa khỏi cây tổ chức.'
        );
      }
  );

  // --------------------------------------------------
  // 23 - CANCEL DELETE
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Delete_02',
      'Hủy thao tác xóa đơn vị',
      async page => {
        if (!(await unitExists(page, TEST_PARENT.id))) {
          skip('Không có đơn vị cha để tạo lại đơn vị con.');
        }

        if (!(await unitExists(page, TEST_CHILD.id))) {
          await addUnit(
              page,
              TEST_CHILD.id,
              TEST_CHILD.name,
              TEST_PARENT.id
          );
        }

        await openDelete(page, TEST_CHILD.id);
        await confirmDelete(page, false);

        check(
            await unitExists(page, TEST_CHILD.id),
            'Hủy xóa giữ nguyên đơn vị.'
        );
      }
  );

  // --------------------------------------------------
  // 24 - DELETE PARENT WITH CHILD
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Delete_03',
      'Kiểm tra xóa đơn vị cha đang có đơn vị con',
      async page => {
        if (
            !(await unitExists(page, TEST_PARENT.id)) ||
            !(await unitExists(page, TEST_CHILD.id))
        ) {
          skip('Cần có đơn vị cha và con để kiểm tra.');
        }

        await openDelete(page, TEST_PARENT.id);

        const dialog = page.locator(
            '.oxd-dialog-container, .oxd-dialog'
        ).last();

        const dialogText = await dialog.innerText();

        const hasWarning =
            /child|children|sub.unit|cannot|not allowed|delete/i
                .test(dialogText);

        // Không xác nhận xóa đơn vị cha.
        await confirmDelete(page, false);

        check(
            hasWarning && await unitExists(page, TEST_PARENT.id),
            'Đơn vị cha vẫn tồn tại sau khi hủy thao tác xóa.'
        );
      }
  );

  // --------------------------------------------------
  // 25 - PERSISTENCE
  // --------------------------------------------------

  await runCase(
      'ADM_STRUCT_Persistence_01',
      'Kiểm tra dữ liệu sau khi tải lại trang',
      async page => {
        await page.reload({
          waitUntil: 'domcontentloaded'
        });

        await waitReady(page);

        const heading = page.locator(
            'h6:has-text("Organization Structure"), h6:has-text("Structure")'
        );

        await heading.waitFor({
          state: 'visible',
          timeout: ACTION_TIMEOUT
        });

        await unitLocator(page, TEST_PARENT.id).waitFor({
          state: 'visible',
          timeout: ACTION_TIMEOUT
        });

        check(
            await unitExists(page, TEST_PARENT.id),
            'Đơn vị cha vẫn tồn tại sau khi tải lại trang.'
        );
      }
  );

} catch (error) {
  report.fatal = {
    name: error.name,
    message: error.message,
    stack: error.stack
  };

  console.error('[FATAL]', error.message);

} finally {
  // ==================================================
  // 15. CLEANUP
  // ==================================================

  if (browser) {
    await cleanupCreatedUnits().catch(error => {
      report.notes.push(
          `Cleanup error: ${error.message}`
      );
    });
  }

  // ==================================================
  // 16. FINAL REPORT
  // ==================================================

  await writeReport();

  if (browser) {
    await browser.close().catch(() => {});
  }

  console.log('\n========== ADM_STRUCT SUMMARY ==========');
  console.log(JSON.stringify(report.summary, null, 2));

  console.log('\n========== CLEANUP SUMMARY ==========');
  console.log(JSON.stringify(report.cleanupSummary, null, 2));

  console.log('\nReport:', path.join(outputDir, 'results.json'));
  console.log('Evidence:', outputDir);
}