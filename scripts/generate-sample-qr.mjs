import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

const SAMPLE_URL =
  'https://www.tripadvisor.com.vn/UserReviewEdit-g293925-d3673303-Eden_Star_Saigon_Hotel-Ho_Chi_Minh_City.html';

async function main() {
  const outDir = path.resolve(repoRoot, 'fixtures/safe');
  fs.mkdirSync(outDir, { recursive: true });

  const pngPath = path.join(outDir, 'sample-hotel-qr.png');
  const svgPath = path.join(outDir, 'sample-hotel-qr.svg');

  await QRCode.toFile(pngPath, SAMPLE_URL, {
    type: 'png',
    width: 320,
    margin: 4,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#102C2A',
      light: '#FFFFFF',
    },
  });

  const svg = await QRCode.toString(SAMPLE_URL, {
    type: 'svg',
    width: 320,
    margin: 4,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#102C2A',
      light: '#FFFFFF',
    },
  });

  fs.writeFileSync(svgPath, svg, 'utf8');

  console.log(`Generated sample QR PNG: ${path.relative(repoRoot, pngPath)}`);
  console.log(`Generated sample QR SVG: ${path.relative(repoRoot, svgPath)}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
