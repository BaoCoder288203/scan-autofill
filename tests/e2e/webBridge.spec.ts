import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import {
  buildClassificationScript,
  buildFillAndSubmitScript,
} from '../../apps/mobile/src/webBridge';
import { TRIPADVISOR_HOTEL_COMMITMENT } from '../../apps/mobile/src/reviewFlow';

const html = readFileSync(
  'fixtures/raw/tripadvisor-review-form.raw.html',
  'utf8'
);
const account =
  '<header><a href="/Profile/Me">Me</a><button>Đăng xuất</button></header>';
const guest = '<header><button>Đăng nhập</button></header>';
const url =
  'https://www.tripadvisor.com.vn/UserReviewEdit-g293925-d3673303-Hotel.html';
const thanks =
  'Cảm ơn bạn đã mang đến cho khách du lịch tin sốt dẻo! Bạn làm rất tốt! Đánh giá thêm?';
const ctx = {
  scanId: 'scan',
  checkAttemptId: 'check',
  expectedGeoId: '293925',
  expectedDetailId: '3673303',
};
const inspect = buildClassificationScript({
  ...ctx,
  mode: 'CHECK',
  submitDispatched: false,
  autoClickSignIn: true,
});
const draft = {
  rating: 2,
  tripType: 'FAMILY' as const,
  reviewTitle: "Tiêu đề ' có dấu",
  reviewText: 'Nội dung kiểm thử nội bộ\nKhông gửi lên mạng.',
  travelDate: '2026-12',
  attachPhotosInWebView: false,
};
function fill(values: Partial<typeof draft> = {}) {
  return buildFillAndSubmitScript({
    ...ctx,
    submitAttemptId: 'attempt',
    accountId: 'Me',
    commitmentText: TRIPADVISOR_HOTEL_COMMITMENT,
    draft: { ...draft, ...values },
  });
}
declare global {
  interface Window {
    reports: string[];
    submits: number;
    ReactNativeWebView: { postMessage(s: string): void };
  }
}
async function mount(page: Page, header = account, body = html) {
  await page.route('**/*', (route) =>
    route.request().isNavigationRequest()
      ? route.fulfill({
          body: header + body,
          contentType: 'text/html; charset=utf-8',
        })
      : route.abort()
  );
  await page.goto(url);
  await page.evaluate(() => {
    window.reports = [];
    window.submits = 0;
    window.ReactNativeWebView = {
      postMessage(s: string) {
        const m = JSON.parse(s);
        window.reports.push(m.status || m.field || m.type);
      },
    };
    document.addEventListener('submit', (event) => {
      event.preventDefault();
      window.submits++;
    });
  });
}
const reports = (p: Page) => p.evaluate(() => window.reports);
const submits = (p: Page) => p.evaluate(() => window.submits);

for (const [title, header, status] of [
  ['public author', '<a href="/Profile/OtherGuest">Other</a>', 'AUTH_UNKNOWN'],
  [
    'account icon',
    '<button aria-label="Account">Icon</button>',
    'AUTH_UNKNOWN',
  ],
  [
    'hidden captcha',
    account + '<div hidden data-sitekey="x">challenge</div>',
    'READY',
  ],
  [
    'visible challenge',
    account + '<div data-sitekey="x">challenge</div>',
    'CAPTCHA_OR_CHALLENGE',
  ],
  ['public form', guest, 'LOGIN_REQUIRED'],
  ['verified account', account, 'READY'],
] as const)
  test(title, async ({ page }) => {
    await mount(page, header);
    await page.evaluate(inspect);
    await expect.poll(() => reports(page)).toEqual([status]);
    expect(await submits(page)).toBe(0);
  });

test('login closes in the same document without a reload', async ({ page }) => {
  await mount(page, guest);
  await page.evaluate(inspect);
  await page.evaluate(
    (value) => (document.querySelector('header')!.outerHTML = value),
    account
  );
  await expect.poll(() => reports(page)).toEqual(['LOGIN_REQUIRED', 'READY']);
});
test('logout only succeeds after sign-in control returns', async ({ page }) => {
  await mount(page);
  await page.evaluate((value) => {
    document
      .querySelector('header button')!
      .addEventListener(
        'click',
        () => (document.querySelector('header')!.outerHTML = value)
      );
  }, guest);
  await page.evaluate(
    buildClassificationScript({
      ...ctx,
      submitDispatched: false,
      mode: 'VERIFY_LOGOUT',
    })
  );
  await expect.poll(() => reports(page)).toEqual(['SIGNED_OUT']);
});
test('thanks before dispatch never counts as a receipt', async ({ page }) => {
  await mount(page, '', thanks);
  await page.evaluate(inspect);
  expect(await reports(page)).toEqual(['THANK_YOU_BEFORE_SEND']);
});
test('raw sibling label, repeated injection, one uncancelled submit, inline receipt', async ({
  page,
}) => {
  await mount(page);
  await page.evaluate(fill());
  await page.evaluate(fill());
  await expect.poll(() => reports(page)).toEqual(['SUBMIT_DISPATCHED']);
  await page.evaluate(fill());
  expect(await submits(page)).toBe(1);
  await expect(page.locator('#review-text')).toHaveValue(draft.reviewText);
  await expect(page.locator('#review-title')).toHaveValue(draft.reviewTitle);
  await expect(page.locator('[value=termsAccepted]')).toBeChecked();
  await page.evaluate((value) => (document.body.innerText = value), thanks);
  await expect
    .poll(() => reports(page))
    .toEqual(['SUBMIT_DISPATCHED', 'RECEIVED']);
});
test('January must not match December and delayed options are awaited', async ({
  page,
}) => {
  await mount(page);
  await page.evaluate(() => {
    const trigger = document.querySelector<HTMLButtonElement>(
      '[data-automation=travel-date-trigger]'
    )!;
    trigger.onclick = () =>
      setTimeout(() => {
        const list = document.createElement('div');
        list.role = 'listbox';
        list.innerHTML =
          '<button role="option">Tháng 12 2026</button><button role="option">Tháng 1 2026</button>';
        list.querySelectorAll('button').forEach(
          (btn) =>
            (btn.onclick = () =>
              setTimeout(() => {
                trigger.innerText = btn.innerText;
                list.remove();
              }, 100))
        );
        document.body.append(list);
      }, 120);
  });
  await page.evaluate(fill({ travelDate: '2026-01' }));
  await expect.poll(() => submits(page)).toBe(1);
  await expect(
    page.locator('[data-automation=travel-date-trigger]')
  ).toHaveText('Tháng 1 2026');
});
test('changed terms stop submission', async ({ page }) => {
  await mount(page);
  await page.evaluate(() =>
    document
      .querySelector<HTMLInputElement>('[value=termsAccepted]')!
      .labels![0]!.append(' changed')
  );
  await page.evaluate(fill());
  await expect.poll(() => reports(page)).toEqual(['termsAccepted']);
  expect(await submits(page)).toBe(0);
});
test('wrong account cannot fill or submit', async ({ page }) => {
  await mount(page, account.replace('/Me', '/Other'));
  await page.evaluate(fill());
  expect(await reports(page)).toEqual(['session']);
  expect(await submits(page)).toBe(0);
});
test('photo requires a deliberate choice', async ({ page }) => {
  await mount(page);
  await page.evaluate(fill({ attachPhotosInWebView: true }));
  expect(await reports(page)).toEqual(['photos']);
  expect(await submits(page)).toBe(0);
});

test('account switch observes sign out before the new identity', async ({
  page,
}) => {
  await mount(page);
  await page.evaluate(
    (value) =>
      document
        .querySelector('header button')!
        .addEventListener(
          'click',
          () => (document.querySelector('header')!.outerHTML = value)
        ),
    guest
  );
  await page.evaluate(
    buildClassificationScript({
      ...ctx,
      submitDispatched: false,
      mode: 'WATCH_LOGIN',
      triggerSignOut: true,
    })
  );
  await expect.poll(() => reports(page)).toEqual(['LOGIN_REQUIRED']);
  await page.evaluate(
    (value) => (document.querySelector('header')!.outerHTML = value),
    account.replace('/Me', '/New')
  );
  await expect.poll(() => reports(page)).toEqual(['LOGIN_REQUIRED', 'READY']);
});

test('account changes during the fill, before the click', async ({ page }) => {
  await mount(page);
  await page.evaluate(() =>
    document
      .querySelector('#review-title')!
      .addEventListener('input', () =>
        document.querySelector('header')!.remove()
      )
  );
  await page.evaluate(fill());
  await expect.poll(() => reports(page)).toEqual(['session']);
  expect(await submits(page)).toBe(0);
});

test('a second hotel cannot confirm an earlier submission', async ({
  page,
}) => {
  await mount(page, '', thanks);
  await page.evaluate(() =>
    history.replaceState(null, '', '/UserReviewEdit-g293925-d9999-Other.html')
  );
  await page.evaluate(
    buildClassificationScript({
      ...ctx,
      submitDispatched: true,
      submitAttemptId: 'first',
    })
  );
  expect(await reports(page)).toEqual([]);
});

test('the wrong destination cannot receive the draft', async ({ page }) => {
  await mount(page);
  await page.evaluate(() =>
    history.replaceState(null, '', '/UserReviewEdit-g293925-d9999-Other.html')
  );
  const initial = await page.locator('#review-text').inputValue();
  await page.evaluate(fill());
  expect(await reports(page)).toEqual(['session']);
  await expect(page.locator('#review-text')).toHaveValue(initial);
  expect(await submits(page)).toBe(0);
});
