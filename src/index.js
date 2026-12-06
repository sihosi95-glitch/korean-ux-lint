'use strict';

const { rules, detectTone, TONE_RULE } = require('./rules');
const { loadFile, flattenJson } = require('./loaders');

const DEFAULT_CONFIG = {
  tone: 'auto', // 'auto' | 'haeyo' | 'hapsyo' | 'off'
  labelMaxLength: 12,
  rules: {}, // { ruleId: 'off' | 'warn' | 'error' }
};

const TONE_NAMES = { haeyo: '해요체(~해요)', hapsyo: '합쇼체(~습니다)' };

function resolveConfig(config = {}) {
  return { ...DEFAULT_CONFIG, ...config, rules: { ...DEFAULT_CONFIG.rules, ...(config.rules || {}) } };
}

function levelFor(rule, config) {
  return config.rules[rule.id] || rule.level;
}

/**
 * Lint a list of entries.
 * @param {Array<{text: string, key?: string|null, file?: string|null, line?: number|null}>} entries
 * @param {object} [config]
 * @returns {Array<{file, key, line, text, rule, level, message, suggestion}>}
 */
function lintEntries(entries, config) {
  const cfg = resolveConfig(config);
  const results = [];

  entries.forEach((entry, order) => {
    const ctx = { key: entry.key || null, config: cfg };
    for (const rule of rules) {
      const level = levelFor(rule, cfg);
      if (level === 'off') continue;
      for (const f of rule.check(entry.text, ctx)) {
        results.push({
          file: entry.file || null,
          key: entry.key || null,
          line: entry.line || null,
          text: entry.text,
          rule: rule.id,
          level,
          message: f.message,
          suggestion: f.suggestion ?? null,
          fixed: f.fixed ?? applyFix(entry.text, f),
          index: f.index ?? 0,
          order,
        });
      }
    }
  });

  // Project-wide tone check
  const toneLevel = levelFor(TONE_RULE, cfg);
  if (toneLevel !== 'off' && cfg.tone !== 'off') {
    const tones = entries.map((e) => detectTone(e.text));
    let target = cfg.tone;
    if (target === 'auto') {
      const count = { haeyo: 0, hapsyo: 0 };
      tones.forEach((t) => t && count[t]++);
      // Only flag when both tones appear; the majority wins (해요체 on a tie)
      target = count.haeyo && count.hapsyo ? (count.hapsyo > count.haeyo ? 'hapsyo' : 'haeyo') : null;
    }
    if (target) {
      entries.forEach((e, i) => {
        const t = tones[i];
        if (t && t !== target) {
          results.push({
            file: e.file || null,
            key: e.key || null,
            line: e.line || null,
            text: e.text,
            rule: TONE_RULE.id,
            level: toneLevel,
            message: `${TONE_NAMES[t]}로 끝나요. 다른 문구는 ${TONE_NAMES[target]}를 쓰고 있어요.`,
            suggestion: null,
            fixed: null,
            index: 0,
            order: i,
          });
        }
      });
    }
  }

  // Keep findings grouped by entry, in file order
  results.sort((a, b) => a.order - b.order || a.index - b.index);
  return results.map(({ order, ...r }) => r);
}

// Apply a span replacement to show the corrected string
function applyFix(text, f) {
  if (typeof f.suggestion !== 'string' || typeof f.length !== 'number') return null;
  return text.slice(0, f.index) + f.suggestion + text.slice(f.index + f.length);
}

/** Lint a single string (tone check is skipped unless config.tone is set). */
function lintText(text, config = {}) {
  const cfg = { tone: 'off', ...config };
  return lintEntries([{ text }], cfg);
}

/** Lint files on disk. All files are checked together so tone is compared across them. */
function lintFiles(files, config) {
  const entries = files.flatMap((f) => loadFile(f));
  return { entries, results: lintEntries(entries, config) };
}

module.exports = { lintText, lintEntries, lintFiles, flattenJson, rules, TONE_RULE, DEFAULT_CONFIG };
