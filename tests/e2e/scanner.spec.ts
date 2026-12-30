import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');
const SAMPLE_QR_PNG = path.resolve(repoRoot, 'fixtures/safe/sample-hotel-qr.png');

function attachGuards(page: Page) {
  const externalRequests: string[] = [];
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  let popups = 0;

  page.on('request', (req) => {
    const url = req.url();
    if (
      !url.startsWith('http://127.0.0.1:4173') &&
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
    assertClean() {
      expect(externalRequests).toEqual([]);
      expect(popups).toBe(0);
      expect(consoleErrors).toEqual([]);
      expect(pageErrors).toEqual([]);
    },
  };
}

test.describe('Scanner E2E (S01–S05)', () => {
  test('S01: Responsive viewports, no horizontal overflow, Escape closes help', async ({
    page,
  }) => {
    const guards = attachGuards(page);
    const viewports = [
      { width: 1440, height: 900 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
      { width: 360, height: 740 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.goto('/');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(overflow).toBe(false);
    }

    const helpBtn = page.getByRole('button', { name: 'Hướng dẫn quyền camera' });
    await helpBtn.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(helpBtn).toBeFocused();
    guards.assertClean();
  });

  test('S02: Does not auto-prompt camera on load and handles NotFoundError', async ({
    page,
  }) => {
    const guards = attachGuards(page);
    await page.addInitScript(() => {
      let calls = 0;
      (window as unknown as { __gumCalls: () => number }).__gumCalls = () => calls;
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          enumerateDevices: async () => [],
          getUserMedia: async () => {
            calls += 1;
            throw new DOMException('Requested device not found', 'NotFoundError');
          },
        },
      });
    });

    await page.goto('/');
    const initialCalls = await page.evaluate(() =>
      (window as unknown as { __gumCalls: () => number }).__gumCalls()
    );
    expect(initialCalls).toBe(0);

    await page.getByRole('button', { name: 'Bắt đầu quét' }).click();
    await expect(page.getByRole('alert')).toContainText('Không tìm thấy camera');
    await expect(
      page.getByRole('heading', { name: 'Tiếp tục trên điện thoại' })
    ).toBeVisible();
    guards.assertClean();
  });

  test('S03: Decodes sample-hotel-qr.png via real decoder and shows confirmation', async ({
    page,
  }) => {
    const guards = attachGuards(page);
    await page.goto('/');

    const fileInput = page.locator('input[type="file"][aria-label="Nạp ảnh QR"]');
    await fileInput.setInputFiles(SAMPLE_QR_PNG);

    await expect(
      page.getByRole('heading', { name: 'Eden Star Saigon Hotel' })
    ).toBeVisible();
    await expect(page.getByText('g293925 · d3673303')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Mở Tripadvisor' })).toBeVisible();

    await page.getByRole('button', { name: 'Quét lại' }).click();
    await expect(
      page.getByRole('heading', { name: 'Quét mã QR khách sạn' })
    ).toBeVisible();
    guards.assertClean();
  });

  test('S04: Handoff refuses localhost QR when VITE_SCANNER_PUBLIC_URL is unset', async ({
    page,
  }) => {
    const guards = attachGuards(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Dùng điện thoại' }).click();

    await expect(
      page.getByText('Chưa cấu hình URL HTTPS công khai')
    ).toBeVisible();
    await expect(page.locator('.scanner-qr-plate svg')).toHaveCount(0);
    guards.assertClean();
  });

  test('S05: Rejects non-image or invalid QR upload cleanly', async ({ page }) => {
    const guards = attachGuards(page);
    await page.goto('/');
    const fileInput = page.locator('input[type="file"][aria-label="Nạp ảnh QR"]');
    await fileInput.setInputFiles({
      name: 'not-qr.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('https://evil.example.com'),
    });

    await expect(page.getByRole('alert')).toContainText('Không giải mã được ảnh QR');
    await expect(page.getByRole('link', { name: 'Mở Tripadvisor' })).toHaveCount(0);
    guards.assertClean();
  });
});
