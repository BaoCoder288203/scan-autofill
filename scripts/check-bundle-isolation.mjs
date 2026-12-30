import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

const scannerDist = path.resolve(repoRoot, 'apps/scanner/dist');
const labDist = path.resolve(repoRoot, 'apps/lab/dist');

const FORBIDDEN_IN_SCANNER = [
  'review-form.fixture',
  'tripadvisor-review-form.raw',
  'MÔ PHỎNG LOCAL',
  'Chạy batch',
  'mockSubmit',
  'termsAccepted',
  'trip-type-BUSINESS',
  'photo-upload-trigger',
];

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(full));
    } else {
      files.push(full);
    }
  }
  return files;
}

function main() {
  let failed = false;

  // 1. Check no raw HTML in any public or dist dir
  const dirsToCheck = [
    path.resolve(repoRoot, 'apps/scanner/public'),
    path.resolve(repoRoot, 'apps/lab/public'),
    scannerDist,
    labDist,
  ];

  for (const dir of dirsToCheck) {
    for (const file of walkFiles(dir)) {
      if (file.toLowerCase().includes('tripadvisor-review-form.raw')) {
        console.error(`FAIL: Raw HTML file found in public/dist dir: ${file}`);
        failed = true;
      }
    }
  }

  // 2. Check scanner dist isolation
  if (!fs.existsSync(scannerDist)) {
    console.warn('WARN: apps/scanner/dist does not exist yet. Build scanner first.');
    process.exitCode = 1;
    return;
  }

  const scannerFiles = walkFiles(scannerDist).filter((f) =>
    /\.(js|mjs|css|html|json)$/i.test(f)
  );

  for (const file of scannerFiles) {
    const content = fs.readFileSync(file, 'utf8');
    for (const token of FORBIDDEN_IN_SCANNER) {
      if (content.includes(token)) {
        console.error(
          `FAIL: Forbidden lab token "${token}" found in scanner bundle: ${path.relative(repoRoot, file)}`
        );
        failed = true;
      }
    }
  }

  if (failed) {
    console.error('Bundle isolation check FAILED.');
    process.exitCode = 1;
  } else {
    console.log(
      `Bundle isolation check PASSED (${scannerFiles.length} scanner dist files checked).`
    );
  }
}

main();
