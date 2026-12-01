#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkDocumentation } from './check-docs.mjs';
let passed = 0;
function fixture(change, expected) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'a11y-docs-'));
  const files = { 'README.md': '# Readme\n\n[Guide](GUIDE.md#try-it)\n\nReplace: TARGET -> approved target\nCustomize\n```sh\nnode scan.js TARGET\n```\n', 'GUIDE.md': '# Guide\n\n## Try it\n', 'page.html': '<main id="main"><a href="#main">Skip</a></main>', 'a.txt': 'same', 'b.txt': 'same' };
  try {
    change(files);
    for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(root, name), content);
    const errors = checkDocumentation({ root, files: ['README.md', 'GUIDE.md'], html: 'page.html', copies: ['a.txt', 'b.txt'] });
    if (expected) assert.match(errors.join('\n'), expected); else assert.deepEqual(errors, []);
    passed++;
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}
fixture(() => {});
fixture(f => f['README.md'] = '[missing](absent.md)', /missing local target/);
fixture(f => f['README.md'] = '[missing](GUIDE.md#absent)', /missing anchor/);
fixture(f => f['page.html'] += '<div id="main"></div>', /duplicate HTML id/);
fixture(f => f['page.html'] += '<a href="#absent">Bad</a>', /missing fragment/);
fixture(f => f['b.txt'] = 'different', /copies differ/);
fixture(f => f['README.md'] = '```sh\nnode scan.js\n```', /command needs/);
fixture(f => f['README.md'] = 'Customize\n```sh\nnode scan.js TARGET\n```', /needs adjacent replacements/);
fixture(f => f['README.md'] = 'Replace: OTHER -> approved target\nCustomize\n```sh\nnode scan.js TARGET\n```', /invalid or unused replacement/);
fixture(f => f['README.md'] = 'Literal\nLiteral\n```sh\nnode scan.js\n```', /duplicate command label/);
fixture(f => { f['GUIDE.md'] = '# Guide\n\n## Try it\n\n## Try it\n'; f['README.md'] = '[second](GUIDE.md#try-it-1)'; });
console.log(`Documentation checks: ${passed} fixture groups passed`);
