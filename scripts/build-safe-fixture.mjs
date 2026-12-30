import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'parse5';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

function getAttr(node, name) {
  if (!node.attrs) return undefined;
  const found = node.attrs.find((a) => a.name === name);
  return found ? found.value : undefined;
}

function getText(node) {
  if (node.nodeName === '#text') return node.value || '';
  if (!node.childNodes) return '';
  return node.childNodes.map(getText).join('');
}

function walk(node, visitor) {
  visitor(node);
  if (node.childNodes) {
    for (const child of node.childNodes) {
      walk(child, visitor);
    }
  }
}

function main() {
  const rawPath = path.resolve(
    repoRoot,
    'fixtures/raw/tripadvisor-review-form.raw.html'
  );
  if (!fs.existsSync(rawPath)) {
    throw new Error(`Raw HTML not found: ${rawPath}`);
  }

  const rawHtml = fs.readFileSync(rawPath, 'utf8');
  const sha256 = crypto
    .createHash('sha256')
    .update(Buffer.from(rawHtml, 'utf8'))
    .digest('hex');

  const doc = parse(rawHtml);

  let formAction = null;
  const ratings = [];
  const tripTypes = [];
  let travelDateTrigger = null;
  let reviewText = null;
  let reviewTitle = null;
  let photoUpload = null;
  let termsCheckbox = null;
  let submitButton = null;

  walk(doc, (node) => {
    if (node.tagName === 'form') {
      formAction = getAttr(node, 'action') ?? null;
    }

    if (node.tagName === 'input') {
      const type = (getAttr(node, 'type') || 'text').toLowerCase();
      const name = getAttr(node, 'name') || '';
      const id = getAttr(node, 'id') || '';
      const value = getAttr(node, 'value') || '';
      const automation = getAttr(node, 'data-automation') || '';

      if (type === 'radio' && name === 'traveler-rating') {
        ratings.push({
          value: Number(value),
          ariaLabel: getAttr(node, 'aria-label') || `${value} trên 5 bong bóng`,
        });
      } else if (type === 'checkbox' && automation.startsWith('trip-type-')) {
        tripTypes.push({
          value,
          automation,
        });
      } else if (id === 'review-title') {
        reviewTitle = {
          id,
          maxLength: Number(getAttr(node, 'maxlength') || 120),
          placeholder: getAttr(node, 'placeholder') || '',
        };
      } else if (type === 'file') {
        photoUpload = {
          multiple: getAttr(node, 'multiple') !== undefined,
          accept: (getAttr(node, 'accept') || '.jpg,.jpeg,.gif,.png')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        };
      } else if (type === 'checkbox' && value === 'termsAccepted') {
        termsCheckbox = {
          value: 'termsAccepted',
          required: true,
        };
      }
    }

    if (node.tagName === 'textarea' && getAttr(node, 'id') === 'review-text') {
      reviewText = {
        id: 'review-text',
        minLength: Number(getAttr(node, 'minlength') || 25),
        rows: Number(getAttr(node, 'rows') || 5),
        placeholder: getAttr(node, 'placeholder') || '',
      };
    }

    if (node.tagName === 'button') {
      const automation = getAttr(node, 'data-automation') || '';
      if (automation === 'travel-date-trigger') {
        travelDateTrigger = {
          automation,
          ariaLabel: getAttr(node, 'aria-label') || 'Bạn đi khi nào?',
        };
      } else if (automation === 'submit') {
        submitButton = {
          automation,
          label: getText(node).trim() || 'Gửi đánh giá',
        };
      }
    }

    // Extract trip type labels from sibling spans inside label
    if (node.tagName === 'label') {
      let inputAutomation = null;
      let labelText = '';
      walk(node, (child) => {
        if (child.tagName === 'input') {
          const auto = getAttr(child, 'data-automation') || '';
          if (auto.startsWith('trip-type-')) inputAutomation = auto;
        }
        if (child.tagName === 'span' && child.attrs?.some((a) => a.value.includes('FvqAl'))) {
          labelText = getText(child).trim();
        }
      });
      if (inputAutomation && labelText) {
        const target = tripTypes.find((t) => t.automation === inputAutomation);
        if (target) target.label = labelText.normalize('NFC');
      }
    }
  });

  const fixture = {
    sourceSha256: sha256,
    sanitized: true,
    formAction,
    externalAssetsRemoved: true,
    externalLinksRemoved: true,
    fields: {
      rating: {
        name: 'traveler-rating',
        count: ratings.length,
        options: ratings,
      },
      travelDate: travelDateTrigger,
      tripType: {
        count: tripTypes.length,
        options: tripTypes,
      },
      reviewText,
      reviewTitle,
      photos: photoUpload,
      terms: termsCheckbox,
      submit: submitButton,
    },
  };

  const outDir = path.resolve(repoRoot, 'fixtures/safe');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'review-form.fixture.json');
  fs.writeFileSync(outPath, JSON.stringify(fixture, null, 2) + '\n', 'utf8');

  console.log(`Built safe fixture -> ${path.relative(repoRoot, outPath)}`);
}

main();
