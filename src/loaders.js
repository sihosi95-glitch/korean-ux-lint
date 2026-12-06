'use strict';

const fs = require('fs');
const path = require('path');

// Flatten nested i18n JSON into [{ key: 'a.b.c', text }]
function flattenJson(obj, prefix = '') {
  const out = [];
  if (typeof obj === 'string') {
    out.push({ key: prefix, text: obj });
  } else if (Array.isArray(obj)) {
    obj.forEach((v, i) => out.push(...flattenJson(v, prefix ? `${prefix}[${i}]` : `[${i}]`)));
  } else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      out.push(...flattenJson(v, prefix ? `${prefix}.${k}` : k));
    }
  }
  return out;
}

// Load one file into entries: { file, key, line, text }
function loadFile(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const ext = path.extname(file).toLowerCase();
  if (ext === '.json') {
    let data;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      throw new Error(`${file}: JSON을 읽을 수 없어요 (${e.message})`);
    }
    return flattenJson(data).map((e) => ({ file, key: e.key, line: null, text: e.text }));
  }
  // Plain text, markdown, anything else: one entry per non-empty line
  return raw
    .split(/\r?\n/)
    .map((text, i) => ({ file, key: null, line: i + 1, text: text.trim() }))
    .filter((e) => e.text.length > 0);
}

module.exports = { loadFile, flattenJson };
