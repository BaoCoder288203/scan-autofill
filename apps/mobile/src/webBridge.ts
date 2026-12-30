import { type ReviewDraft, MSG_COMMITMENT_MISMATCH } from './reviewFlow';

interface Context {
  scanId: string;
  checkAttemptId: string;
  expectedGeoId: string;
  expectedDetailId: string;
  submitAttemptId?: string;
}

interface Check extends Context {
  submitDispatched: boolean;
  accountId?: string;
  mode?: 'CHECK' | 'WATCH_LOGIN' | 'VERIFY_LOGOUT';
  autoClickSignIn?: boolean;
  triggerSignOut?: boolean;
}

interface Fill extends Context {
  submitAttemptId: string;
  draft: ReviewDraft;
  commitmentText: string;
  accountId: string;
}

// Both scripts execute in the page, never in the native JS context.
const common = String.raw`
const post = data => window.ReactNativeWebView?.postMessage(JSON.stringify({
  scanId: cfg.scanId, checkAttemptId: cfg.checkAttemptId,
  submitAttemptId: cfg.submitAttemptId, origin: location.origin, pathname: location.pathname,
  ...data
}));
if (!['https://www.tripadvisor.com.vn','https://www.tripadvisor.com'].includes(location.origin)) {
  post({type:'EXTERNAL_AUTH_PAGE'});
  return;
}
const norm = s => (s || '').normalize('NFC').replace(/\s+/g,' ').trim().toLowerCase();
const visible = el => !!el && el.getClientRects().length > 0 &&
  !el.closest('[hidden],[aria-hidden="true"]') &&
  (el.checkVisibility ? el.checkVisibility({opacityProperty:true,visibilityProperty:true}) :
   getComputedStyle(el).visibility !== 'hidden');
const all = (selector, root=document) => [...root.querySelectorAll(selector)];
const shown = selector => all(selector).filter(visible);
const target = () => {
  const match = /^\/UserReviewEdit-g(\d+)-d(\d+)-[\w-]+\.html$/i.exec(location.pathname);
  return match && match[1] === cfg.expectedGeoId && match[2] === cfg.expectedDetailId;
};
const textSel = 'textarea#review-text[data-automation="reviewFormReviewInput"]';
const titleSel = 'input#review-title';
const sendSel = 'button[type="submit"][data-automation="submit"]';
const forms = () => all('form').filter(f => [textSel,titleSel,sendSel].every(s => visible(f.querySelector(s))));
function session() {
  const login = shown('input[type=password], iframe[src*="SignIn"], iframe[src*="RegistrationController"], form[action*="login" i]')[0];
  const controls = shown('a,button,[role=button]');
  const label = el => norm(el.innerText || el.getAttribute('aria-label'));
  const logout = controls.find(el => /^(đăng xuất|sign out|log out)$/.test(label(el)) || /sign_?out/i.test(el.getAttribute('href') || ''));
  const signin = controls.find(el => /^(đăng nhập|đăng nhập \/ đăng ký|sign in|log in)$/.test(label(el)) ||
    (!/sign_?out/i.test(el.getAttribute('href')||'') && /signin|registrationcontroller/i.test(el.getAttribute('href')||'')));
  const menu = shown('header button[aria-label*="menu" i],header button[aria-label*="điều hướng" i],header button[aria-label*="account" i],header button[aria-label*="tài khoản" i]')[0];
  // Public review author links are never an account identity.
  const profile = shown('a[href*="/Profile/"]').find(el =>
    el.origin === location.origin && el.closest('header,nav,[role=menu],[data-automation="account-menu"],[data-test-target="account-menu"]') &&
    (logout || el.matches('[data-automation="profile-name"],[data-test-target="user-profile"]')));
  const id = profile?.pathname.match(/^\/Profile\/([\w.-]+)\/?$/)?.[1];
  const status = login || /\/(login|signin)\b/i.test(location.pathname) || (signin && !logout)
    ? 'UNAUTHENTICATED' : id && !signin ? 'AUTHENTICATED' : 'AUTH_UNKNOWN';
  return {authStatus:status, accountId:status==='AUTHENTICATED'?id:'',
    accountName:status==='AUTHENTICATED'?profile.innerText.trim().slice(0,48):'',
    signin,login,logout,menu};
}
const challenge = () => shown('iframe[src*="captcha" i], iframe[src*="datadome" i],iframe[src*="turnstile" i],#cf-turnstile,.g-recaptcha,.h-captcha,[data-sitekey]').length>0;
function notice() {
  const body = norm(document.body?.innerText);
  if (/mã qr này đã được sử dụng|liên kết (?:này )?đã (?:được sử dụng|hết hạn)|(?:link|qr code) has already been used|token already used/.test(body)) return 'CODE_USED';
  if (/bạn đã đánh giá cơ sở này|bạn đã gửi đánh giá cho khách sạn này|you have already reviewed this|you already reviewed this property|already submitted a review for this/.test(body)) return 'ALREADY_REVIEWED';
  if ((body.includes('cảm ơn bạn đã mang đến cho khách du lịch tin sốt dẻo!') && body.includes('bạn làm rất tốt! đánh giá thêm?') ||
       body.includes('thank you for giving travelers the inside scoop!') && body.includes("you're on a roll! review another?")) &&
       !shown([textSel,titleSel,sendSel].join(',')).length) {
    return cfg.submitDispatched ? 'RECEIVED' : 'THANK_YOU_BEFORE_SEND';
  }
}
`;

const observer = String.raw`
if (window.__haSent && !cfg.submitDispatched) return;
window.__haStop?.();
let last = '', timer, stopped = false;
const watcher = new MutationObserver(schedule);
function stop() {
  stopped = true;
  clearTimeout(timer);
  watcher.disconnect();
  removeEventListener('pagehide',stop);
}
window.__haStop = stop;
function schedule() {
  clearTimeout(timer);
  if (!stopped) timer = setTimeout(inspect,60);
}
function inspect() {
  if (stopped) return;
  const s = session();
  const {authStatus,accountId,accountName} = s;
  const leaving = cfg.mode === 'VERIFY_LOGOUT' || (cfg.triggerSignOut && !window.__haSignedOut);
  let status = notice();
  if (window.__haSent && !cfg.submitDispatched) return;
  if (cfg.submitDispatched) {
    const otherHotel = location.pathname.match(/-d(\d+)-/i);
    if (status !== 'RECEIVED' || (otherHotel && otherHotel[1] !== cfg.expectedDetailId) ||
        (cfg.accountId && accountId && accountId !== cfg.accountId)) return;
  } else if (challenge()) {
    status = 'CAPTCHA_OR_CHALLENGE';
  } else if (leaving && authStatus !== 'UNAUTHENTICATED') {
    if (s.logout && !window.__haLogoutClicked) {
      window.__haLogoutClicked = true;
      s.logout.click();
    } else if (!s.logout && s.menu && !window.__haLogoutMenu) {
      window.__haLogoutMenu = true;
      s.menu.click();
    }
    return;
  } else if (cfg.mode === 'VERIFY_LOGOUT') {
    status = 'SIGNED_OUT';
  } else if (!status || cfg.triggerSignOut) {
    if (authStatus === 'UNAUTHENTICATED') {
      if (cfg.triggerSignOut) window.__haSignedOut = true;
      status = 'LOGIN_REQUIRED';
    } else if (authStatus === 'AUTH_UNKNOWN') {
      if (s.menu && !window.__haProbed && s.menu.getAttribute('aria-expanded') !== 'true') {
        window.__haProbed = true;
        s.menu.click();
        schedule();
        return;
      }
      status = 'AUTH_UNKNOWN';
    } else {
      status = notice() || (target() && forms().length === 1 ? 'READY' : 'UNRECOGNIZED');
    }
  }
  const key = [status,authStatus,accountId,location.pathname].join('|');
  if (key !== last) {
    last = key;
    post({type:'PAGE_STATUS',status,authStatus,accountId,accountName,
      isPendingModeration:/đang xét duyệt|pending review/.test(norm(document.body?.innerText))});
  }
  if (status === 'LOGIN_REQUIRED' && cfg.autoClickSignIn && s.signin && !s.login && !window.__haSignInClicked) {
    window.__haSignInClicked = true;
    s.signin.click();
  }
  if (['READY','SIGNED_OUT','RECEIVED','THANK_YOU_BEFORE_SEND','ALREADY_REVIEWED','CODE_USED'].includes(status)) stop();
}
watcher.observe(document.documentElement,{subtree:true,childList:true,attributes:true,characterData:true});
addEventListener('pagehide',stop);
inspect();
`;

export function buildClassificationScript(params: Check): string {
  return `(function(){const cfg=${JSON.stringify(params)};${common}${observer}})();true;`;
}

export function buildFillAndSubmitScript(params: Fill): string {
  return `(function(){const cfg=${JSON.stringify({ ...params, mismatch: MSG_COMMITMENT_MISMATCH })};
    ${common}
    ${fill}
  })();true;`;
}

const fill = String.raw`
if (window.__haExecuting || window.__haSent) return;
window.__haStop?.();
const attempt = cfg.submitAttemptId;
window.__haExecuting = attempt;
const draft = cfg.draft;
const deadline = Date.now()+10000;
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
const field = sel => form.querySelector(sel);
const form = forms()[0];
const monthSelector = 'button[data-automation="travel-date-trigger"]';
const termsSelector = 'input[type=checkbox][value=termsAccepted]';
function validPage() {
  return Date.now()<deadline && target() && form && form.isConnected && forms().length===1 &&
    !!cfg.accountId && session().accountId===cfg.accountId && !challenge() && !notice();
}
function fail(field,message) { post({type:'ERROR',field,message}); }
function manual(field,message) { post({type:'NEEDS_USER_ACTION',field,message}); }
function matchesMonth(el) {
  const text = norm(el?.innerText);
  const vi = text.match(/^(?:(?:tháng|thg)\s*)?(\d{1,2})[\s/.,-]+(\d{4})$/);
  const en = text.match(/^([a-z]+)[ ,]+(\d{4})$/);
  const number = vi ? Number(vi[1]) : en ? 1+['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(en[1].slice(0,3)) : 0;
  return number>0 && (vi||en)[2]+'-'+String(number).padStart(2,'0')===draft.travelDate;
}
async function until(read) {
  for (let i=0;i<40;i++) {
    const result = read();
    if (result) return result;
    await wait(50);
  }
}
function matchesTerms(box) {
  if (!box) return false;
  const labels = Array.from(box.labels||[]);
  if (!labels.length) for (const id of (box.getAttribute('aria-labelledby')||'').split(/\s+/)) {
    const label = document.getElementById(id);
    if (label) labels.push(label);
  }
  const raw = labels.filter(visible).map(label=>{
    const clone=label.cloneNode(true);
    all('a',clone).filter(a=>/^(tìm hiểu thêm|learn more)/.test(norm(a.textContent))).forEach(a=>a.remove());
    return clone.textContent;
  }).join(' ');
  return !!cfg.commitmentText && norm(raw)===norm(cfg.commitmentText);
}
async function run() {
  if (!validPage()) return fail('session','Không xác nhận được tài khoản, địa điểm hoặc biểu mẫu.');
  if (!matchesMonth(field(monthSelector))) {
    if (!field(monthSelector)) return fail('travelDate','Không tìm thấy tháng lưu trú.');
    field(monthSelector).click();
    const options = await until(()=>{
      const id = field(monthSelector)?.getAttribute('aria-controls');
      const list = id ? document.getElementById(id) : shown('[role=listbox]')[0];
      if (!visible(list)) return;
      const items=all('[role=option]',list);
      const matched=(items.length?items:all('li,button',list)).filter(el=>visible(el)&&matchesMonth(el));
      if (matched.length) return matched;
    });
    if (options?.length !== 1) return manual('travelDate','Chọn đúng tháng lưu trú rồi bấm kiểm tra lại.');
    options[0].click();
    if (!await until(()=>matchesMonth(field(monthSelector)))) return fail('travelDate','Tháng lưu trú không khớp.');
  }
  if (!validPage()) return fail('session','Trang đã thay đổi.');
  if (draft.attachPhotosInWebView) {
    const files=field('input[type=file][multiple]');
    if (!files?.files?.length || field('[aria-busy=true]')) return manual('photos','Chọn ảnh, đợi tải lên rồi bấm kiểm tra lại.');
  }
  const radioSel='input[type=radio][name="traveler-rating"]';
  const tripSel='input[type=checkbox][data-automation^="trip-type-"]';
  const rating = all(radioSel,form).find(el=>el.value===String(draft.rating));
  if (!rating) return fail('rating','Không tìm thấy mức đánh giá.');
  if (!rating.checked) rating.click();
  for (const box of all(tripSel,form)) if (box.checked !== (box.value===draft.tripType)) box.click();
  for (const [sel,value,proto] of [[textSel,draft.reviewText,HTMLTextAreaElement.prototype],[titleSel,draft.reviewTitle,HTMLInputElement.prototype]]) {
    const input=field(sel);
    Object.getOwnPropertyDescriptor(proto,'value').set.call(input,value);
    for (const type of ['input','change']) input.dispatchEvent(new Event(type,{bubbles:true}));
  }
  await wait(80);
  if (!validPage()) return fail('session','Không xác minh được phiên.');
  const terms = field(termsSelector);
  if (!matchesTerms(terms)) return fail('termsAccepted',cfg.mismatch);
  if (!terms.checked) terms.click();
  await wait(80);
  const selected=all(tripSel+':checked',form);
  const btn=field(sendSel);
  if (!validPage() || !matchesMonth(field(monthSelector)) ||
      field(radioSel+':checked')?.value!==String(draft.rating) ||
      selected.length!==1 || selected[0].value!==draft.tripType ||
      field(textSel)?.value!==draft.reviewText || field(titleSel)?.value!==draft.reviewTitle ||
      !field(termsSelector)?.checked || !matchesTerms(field(termsSelector)) ||
      !btn || btn.disabled || btn.getAttribute('aria-disabled')==='true' ||
      !form.checkValidity() || field('[aria-invalid=true],[aria-busy=true]')) {
    return fail('form','Dữ liệu trên Tripadvisor chưa khớp hoặc trang chưa sẵn sàng. Vui lòng kiểm tra lại.');
  }
  // One synchronous click. Never replay it, even when the page updates in place.
  if (window.__haSent || window.__haExecuting!==attempt) return;
  window.__haSent = true;
  let first=true;
  btn.addEventListener('click',ev=>{
    if (!first) {ev.preventDefault();ev.stopImmediatePropagation();}
    first=false;
  },true);
  btn.click();
  post({type:'SUBMIT_DISPATCHED'});
  cfg.submitDispatched=true;
  startReceiptWatch();
}
function startReceiptWatch() {
  ${observer}
}
run().catch(()=>{if (!window.__haSent) fail('form','Trang đã thay đổi trong khi điền.');})
  .finally(()=>{window.__haExecuting=null;});
`;
