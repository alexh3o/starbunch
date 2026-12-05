import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localesDir = path.resolve(__dirname, '../src/locales');
const sourceFile = 'en.json';

function flattenKeys(obj, prefix = '') {
  const keys = new Map();
  for (const [k, v] of Object.entries(obj || {})) {
    const nextKey = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [subKey, subVal] of flattenKeys(v, nextKey)) {
        keys.set(subKey, subVal);
      }
    } else {
      keys.set(nextKey, v);
    }
  }
  return keys;
}

const sourcePath = path.join(localesDir, sourceFile);
const sourceJson = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
const sourceKeys = flattenKeys(sourceJson);

const files = fs
  .readdirSync(localesDir)
  .filter((f) => f.endsWith('.json') && f !== sourceFile)
  .sort();

let hasErrors = false;

for (const file of files) {
  const targetJson = JSON.parse(fs.readFileSync(path.join(localesDir, file), 'utf8'));
  const targetKeys = flattenKeys(targetJson);

  const missing = [];
  const empty = [];
  const extra = [];

  for (const [k] of sourceKeys) {
    if (!targetKeys.has(k)) {
      missing.push(k);
    } else if (String(targetKeys.get(k) ?? '').trim() === '') {
      empty.push(k);
    }
  }

  for (const [k] of targetKeys) {
    if (!sourceKeys.has(k)) {
      extra.push(k);
    }
  }

  if (missing.length || empty.length || extra.length) {
    hasErrors = true;
    console.error(`\n[${file}]`);
    if (missing.length) console.error(`  Missing (${missing.length}): ${missing.join(', ')}`);
    if (empty.length) console.error(`  Empty (${empty.length}): ${empty.join(', ')}`);
    if (extra.length) console.error(`  Extra (${extra.length}): ${extra.join(', ')}`);
  } else {
    console.log(`[${file}] OK (${targetKeys.size} keys)`);
  }
}

if (hasErrors) {
  process.exit(1);
}
console.log(`\nSource [${sourceFile}]: ${sourceKeys.size} keys verified.`);
