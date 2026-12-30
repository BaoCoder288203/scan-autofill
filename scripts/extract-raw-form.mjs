import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

const EXPECTED_SHA256 =
  '0e8e46e19c048866cf0f139a8ca897974965365103675fea042ed73ac18f7391';

function extractRawHtml(markdownContent) {
  const normalized = markdownContent.replace(/\r\n/g, '\n');
  const beginMarker = '<!-- RAW_FORM_BEGIN -->';
  const endMarker = '<!-- RAW_FORM_END -->';

  const beginIdx = normalized.indexOf(beginMarker);
  const endIdx = normalized.indexOf(endMarker);

  if (beginIdx === -1 || endIdx === -1 || endIdx <= beginIdx) {
    throw new Error('Could not find RAW_FORM_BEGIN / RAW_FORM_END markers.');
  }

  const section = normalized.slice(beginIdx + beginMarker.length, endIdx);
  const fenceStart = section.indexOf('```html\n');
  if (fenceStart === -1) {
    throw new Error('Could not find ```html fence inside raw form section.');
  }

  const contentStart = fenceStart + '```html\n'.length;
  const fenceEnd = section.indexOf('\n```', contentStart);
  if (fenceEnd === -1) {
    throw new Error('Could not find closing ``` fence inside raw form section.');
  }

  // Strip only the separating newline before closing fence
  return section.slice(contentStart, fenceEnd);
}

function main() {
  const sourceArg = process.argv[2] || 'Hotel-Assistant-QR-Fragma-UI-V2.md';
  const sourcePath = path.resolve(repoRoot, sourceArg);

  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Source markdown not found: ${sourcePath}`);
  }

  const md = fs.readFileSync(sourcePath, 'utf8');
  const html = extractRawHtml(md);
  const bytes = Buffer.from(html, 'utf8');
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');

  if (sha256 !== EXPECTED_SHA256) {
    throw new Error(
      `SHA-256 mismatch! Expected ${EXPECTED_SHA256}, got ${sha256} (${bytes.length} bytes).`
    );
  }

  const outDir = path.resolve(repoRoot, 'fixtures/raw');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'tripadvisor-review-form.raw.html');
  fs.writeFileSync(outPath, bytes);

  console.log(
    `Extracted raw HTML (${bytes.length} B), SHA-256 matched (${sha256.slice(0, 8)}...) -> ${path.relative(repoRoot, outPath)}`
  );
}

main();
