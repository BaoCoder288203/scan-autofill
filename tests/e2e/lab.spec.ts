import { expect, test, type Page } from '@playwright/test';

const LAB_URL = 'http://127.0.0.1:4174';
const SCANNER_URL = 'http://127.0.0.1:4173';

function attachLabGuards(page: Page) {
  const externalRequests: string[] = [];
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const cspViolations: string[] = [];
  let popups = 0;

  page.on('request', (req) => {
    const url = req.url();
    if (
      !url.startsWith(LAB_URL) &&
      !url.startsWith('data:') &&
      !url.startsWith('blob:')
    ) {
      externalRequests.push(url);
    }
  });
  page.on('popup', () => {
    popups += 1;
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  return {
    async initCspListener() {
      await page.addInitScript(() => {
        window.addEventListener('securitypolicyviolation', (e) => {
          (
            window as unknown as { __cspViolations?: string[] }
          ).__cspViolations = [
            ...((window as unknown as { __cspViolations?: string[] })
              .__cspViolations || []),
            e.violatedDirective,
          ];
        });
      });
    },
    async assertClean() {
      const recordedCsp = await page.evaluate(
        () =>
          (window as unknown as { __cspViolations?: string[] }).__cspViolations ||
          []
      );
      expect(externalRequests).toEqual([]);
      expect(popups).toBe(0);
      expect(consoleErrors).toEqual([]);
      expect(pageErrors).toEqual([]);
      expect([...cspViolations, ...recordedCsp]).toEqual([]);
    },
  };
}

async function openLabFormViaSampleQr(page: Page) {
  await page.goto(LAB_URL);
  await page.getByRole('button', { name: 'Dùng QR mẫu' }).click();
  await expect(
    page.getByRole('heading', { name: 'Eden Star Saigon Hotel' })
  ).toBeVisible();
  await expect(page.getByText('g293925 · d3673303')).toBeVisible();
  await page.getByRole('button', { name: 'Mở form mô phỏng' }).click();
  const loginHeading = page.getByRole('heading', { name: 'Đăng nhập mô phỏng' });
  if (await loginHeading.isVisible()) {
    await page.getByRole('button', { name: 'Đăng nhập mô phỏng' }).click();
  }
  await expect(
    page.getByRole('heading', { name: 'Form đánh giá mô phỏng' })
  ).toBeVisible();
}

test.describe('Local Lab E2E (L01–L08, E01)', () => {
  test('L01: Strict CSP headers and zero external links', async ({ page }) => {
    const guards = attachLabGuards(page);
    await guards.initCspListener();
    const response = await page.goto(LAB_URL);
    expect(response?.status()).toBe(200);
    const csp = response?.headers()['content-security-policy'] || '';
    expect(csp).toContain("connect-src 'none'");
    expect(csp).toContain("form-action 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    await expect(page.locator('a[href^="https://"]')).toHaveCount(0);
    await guards.assertClean();
  });

  test('L02 & E01: Sample QR -> Login -> Autofill -> Manual edit -> Confirm -> Submit -> SIMULATED receipt', async ({
    page,
  }) => {
    const guards = attachLabGuards(page);
    await guards.initCspListener();
    await openLabFormViaSampleQr(page);

    await expect(page.locator('a[href^="https://"]')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Chạy toàn bộ (1 lượt)' })
    ).toHaveCount(0);

    await page.getByRole('button', { name: 'Autofill' }).click();
    await expect(page.getByTestId('simulated-receipt')).toHaveCount(0);
    await page
      .locator('#review-title')
      .fill('[TEST] Tiêu đề chỉnh tay tiếng Việt 🌟');
    await page
      .locator('input[type="checkbox"][value="termsAccepted"]')
      .check();
    await page.locator('button[data-automation="submit"]').click();

    const receipt = page.getByTestId('simulated-receipt');
    await expect(receipt).toBeVisible();
    await expect(receipt).toContainText('SIMULATED');
    await expect(receipt).toContainText('[TEST] Tiêu đề chỉnh tay tiếng Việt 🌟');
    await guards.assertClean();
  });

  test('L03: Editing after confirmation revokes termsAccepted and blocks submit until re-confirmed', async ({
    page,
  }) => {
    const guards = attachLabGuards(page);
    await guards.initCspListener();
    await openLabFormViaSampleQr(page);

    await page.getByRole('button', { name: 'Autofill' }).click();
    const terms = page.locator('input[type="checkbox"][value="termsAccepted"]');
    await terms.check();
    await expect(terms).toBeChecked();

    // User edits title -> must revoke confirmation
    await page
      .locator('#review-title')
      .fill('[TEST] Đã sửa sau khi tick xác nhận');
    await expect(terms).not.toBeChecked();

    await page.locator('button[data-automation="submit"]').click();
    await expect(page.getByTestId('simulated-receipt')).toHaveCount(0);
    await expect(page.locator('#termsError')).toBeVisible();

    await terms.check();
    await page.locator('button[data-automation="submit"]').click();
    await expect(page.getByTestId('simulated-receipt')).toBeVisible();
    await guards.assertClean();
  });

  test('L04: Batch 300 runs via UI with delay=0 and 20-receipt RAM cap', async ({
    page,
  }) => {
    const guards = attachLabGuards(page);
    await guards.initCspListener();
    await openLabFormViaSampleQr(page);

    const batchTab = page.getByRole('tab', { name: 'Batch' });
    await page.getByRole('tab', { name: 'Tạo mẫu' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(batchTab).toBeFocused();

    await page.getByRole('button', { name: 'Chạy batch 300' }).click();
    await expect(page.getByText('300/300 đã xử lý')).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.locator('.lab-stat-box').nth(1)).toContainText('300');
    await expect(page.locator('.lab-stat-box').nth(2)).toContainText('0');

    await page.getByRole('tab', { name: 'Lịch sử' }).click();
    await expect(page.getByText('20/20')).toBeVisible();
    await guards.assertClean();
  });

  test('L05 & L06: Validation boundaries and invalid photo rejection', async ({
    page,
  }) => {
    const guards = attachLabGuards(page);
    await guards.initCspListener();
    await openLabFormViaSampleQr(page);

    await page.locator('button[data-automation="submit"]').click();
    await expect(page.locator('#ratingError')).toBeVisible();
    await expect(page.locator('#tripTypeError')).toBeVisible();
    await expect(page.locator('#reviewTextError')).toBeVisible();
    await expect(page.locator('#reviewTitleError')).toBeVisible();
    await expect(page.locator('#termsError')).toBeVisible();

    const photoInput = page.locator('input[type="file"][aria-label="Chọn ảnh đính kèm"]');
    await photoInput.setInputFiles({
      name: 'note.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('hello'),
    });
    await expect(page.getByText('không đúng định dạng')).toBeVisible();
    await guards.assertClean();
  });

  test('L07 & L08: Session persistence on reload and /lab isolation on Scanner', async ({
    page,
  }) => {
    const guards = attachLabGuards(page);
    await guards.initCspListener();
    await openLabFormViaSampleQr(page);

    await page.getByRole('tab', { name: 'Lịch sử' }).click();
    await page
      .getByLabel('Ghi nhớ phiên mô phỏng trên máy này')
      .check();
    await page.reload();
    await openLabFormViaSampleQr(page);
    await expect(page.getByRole('tab', { name: 'Lịch sử' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    await guards.assertClean();

    // L08: /lab on scanner build must NOT render lab UI
    await page.goto(`${SCANNER_URL}/lab`);
    await expect(page.getByText('MÔ PHỎNG LOCAL')).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: 'Quét mã QR khách sạn' })
    ).toBeVisible();
  });
});
