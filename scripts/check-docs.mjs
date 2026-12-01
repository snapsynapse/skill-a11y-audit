#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const documentationFiles = ['README.md', 'WORKFLOW.md', 'CONTRIBUTING.md', 'a11y-audit/SKILL.md', 'llms.txt', 'docs/llms.txt'];
const slug = value => value.replace(/[`*_]/g, '').toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu, '').replace(/ /g, '-');
function headings(text) {
  let fenced = false;
  const seen = new Map(), result = new Set();
  for (const line of text.split('\n')) {
    if (/^```/.test(line)) { fenced = !fenced; continue; }
    const match = !fenced && line.match(/^#{1,6}\s+(.+?)\s*#*$/);
    if (!match) continue;
    const base = slug(match[1]), count = seen.get(base) ?? 0;
    result.add(count ? `${base}-${count}` : base); seen.set(base, count + 1);
  }
  return result;
}
export function checkDocumentation({ root, files = documentationFiles, html = 'docs/index.html', copies = ['llms.txt', 'docs/llms.txt'] }) {
  const errors = [];
  for (const name of files) {
    const full = path.join(root, name);
    if (!fs.existsSync(full)) { errors.push(`${name}: missing document`); continue; }
    const text = fs.readFileSync(full, 'utf8'), lines = text.split('\n');
    // Inline destinations only; references and external availability are outside this check.
    for (const match of text.matchAll(/\[[^\]\n]*\]\(([^\s)]+)\)/g)) {
      const dest = match[1];
      if (/^[a-z][a-z\d+.-]*:/i.test(dest)) continue;
      const [file, fragment] = dest.split('#');
      let target;
      try { target = file ? path.resolve(path.dirname(full), decodeURIComponent(file)) : full; }
      catch { errors.push(`${name}: malformed local link ${dest}`); continue; }
      if (!fs.existsSync(target)) { errors.push(`${name}: missing local target ${dest}`); continue; }
      if (fragment && /\.md$/i.test(target) && !headings(fs.readFileSync(target, 'utf8')).has(decodeURIComponent(fragment))) errors.push(`${name}: missing anchor ${dest}`);
    }
    for (let i = 0; i < lines.length; i++) {
      const open = lines[i].match(/^```(\w*)\s*$/); if (!open) continue;
      const start = i, body = [];
      while (++i < lines.length && !/^```\s*$/.test(lines[i])) body.push(lines[i]);
      if (i === lines.length) { errors.push(`${name}:${start + 1}: unclosed fence`); break; }
      // Output samples are not commands. Check shell fences and text fences with executable entrypoints.
      const executable = /^(?:bash|sh|shell|zsh)$/.test(open[1]) || (open[1] === 'text' && body.some(line => /^(?:node|npm|npx|git)\s/.test(line)));
      if (!executable) continue;
      const label = lines[start - 1];
      if (!['Literal', 'Customize'].includes(label)) { errors.push(`${name}:${start + 1}: command needs exactly one Literal/Customize label`); continue; }
      if (['Literal', 'Customize'].includes(lines[start - 2])) errors.push(`${name}:${start + 1}: duplicate command label`);
      if (label === 'Customize') {
        let j = start - 2, replacements = [];
        while (j >= 0 && /^Replace: /.test(lines[j])) replacements.unshift(lines[j--]);
        if (!replacements.length) errors.push(`${name}:${start + 1}: Customize needs adjacent replacements`);
        for (const replacement of replacements) {
          const parts = replacement.match(/^Replace: (\S+) -> (\S.*)$/);
          if (!parts || !body.join('\n').includes(parts[1])) errors.push(`${name}:${start + 1}: invalid or unused replacement ${replacement}`);
        }
      }
    }
  }
  const htmlPath = path.join(root, html);
  if (!fs.existsSync(htmlPath)) errors.push(`${html}: missing page`);
  else {
    const text = fs.readFileSync(htmlPath, 'utf8');
    const ids = [...text.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]);
    if (ids.length !== new Set(ids).size) errors.push(`${html}: duplicate HTML id`);
    for (const match of text.matchAll(/\bhref=["']#([^"']+)["']/g)) if (!ids.includes(match[1])) errors.push(`${html}: missing fragment #${match[1]}`);
  }
  if (copies.length > 1) {
    const contents = copies.map(file => fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file)) : null);
    if (!contents[0] || contents.some(bytes => !bytes || !bytes.equals(contents[0]))) errors.push(`discovery copies differ: ${copies.join(', ')}`);
  }
  return errors;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 2) throw new Error('Usage: node scripts/check-docs.mjs');
  const errors = checkDocumentation({ root: path.resolve(import.meta.dirname, '..') });
  if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
  else console.log('check-docs: local Markdown links/anchors, HTML fragments/IDs, command labels and discovery copies passed');
}
