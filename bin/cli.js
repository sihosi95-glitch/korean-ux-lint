#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { lintFiles, lintText, rules, TONE_RULE } = require('../src');
const pkg = require('../package.json');

const HELP = `korean-ux-lint ${pkg.version}
한국어 UX 문구(버튼, 에러, 안내 문구)를 검사해요.

사용법
  korean-ux-lint <파일...>           JSON(i18n) 또는 텍스트 파일 검사
  korean-ux-lint --text "문구"       문구 하나 바로 검사

옵션
  --tone <auto|haeyo|hapsyo|off>   기준 말투 (기본: auto, 다수결)
  --config <파일>                  설정 파일 (기본: .koreanuxlintrc.json 있으면 사용)
  --format <pretty|json>           출력 형식 (기본: pretty)
  --strict                         경고(warn)도 실패로 처리
  --rules                          규칙 목록 보기
  -v, --version
  -h, --help
`;

function parseArgs(argv) {
  const opts = { files: [], format: 'pretty', strict: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) fail(`${a} 뒤에 값이 필요해요.`);
      return argv[++i];
    };
    if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '-v' || a === '--version') opts.version = true;
    else if (a === '--rules') opts.listRules = true;
    else if (a === '--strict') opts.strict = true;
    else if (a === '--text') opts.text = next();
    else if (a === '--tone') opts.tone = next();
    else if (a === '--config') opts.config = next();
    else if (a === '--format') opts.format = next();
    else if (a.startsWith('-')) fail(`알 수 없는 옵션: ${a}`);
    else opts.files.push(a);
  }
  return opts;
}

function fail(msg) {
  process.stderr.write(`korean-ux-lint: ${msg}\n`);
  process.exit(2);
}

function loadConfig(opts) {
  let config = {};
  const file = opts.config || (fs.existsSync('.koreanuxlintrc.json') ? '.koreanuxlintrc.json' : null);
  if (file) {
    try {
      config = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      fail(`설정 파일을 읽을 수 없어요: ${file} (${e.message})`);
    }
  }
  if (opts.tone) {
    if (!['auto', 'haeyo', 'hapsyo', 'off'].includes(opts.tone)) fail(`--tone 값이 올바르지 않아요: ${opts.tone}`);
    config.tone = opts.tone;
  }
  return config;
}

const color = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (code, s) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);

function where(r) {
  const file = r.file ? path.relative(process.cwd(), r.file) : '<text>';
  if (r.key) return `${file} › ${r.key}`;
  if (r.line) return `${file}:${r.line}`;
  return file;
}

function printPretty(results, total) {
  if (results.length === 0) {
    console.log(c(32, `✔ 문구 ${total}개, 문제 없음`));
    return;
  }
  let current = null;
  for (const r of results) {
    const w = where(r);
    if (w !== current) {
      console.log(`\n${c(1, w)}`);
      console.log(c(2, `  "${r.text}"`));
      current = w;
    }
    const lvl = r.level === 'error' ? c(31, 'error') : c(33, 'warn ');
    console.log(`  ${lvl}  ${r.message} ${c(2, `[${r.rule}]`)}`);
    const hint = r.fixed ?? r.suggestion;
    if (hint) console.log(`         ${c(36, `→ ${hint}`)}`);
  }
  const errors = results.filter((r) => r.level === 'error').length;
  const warns = results.length - errors;
  console.log(`\n문구 ${total}개 검사 · 오류 ${errors} · 경고 ${warns}`);
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) return console.log(HELP);
  if (opts.version) return console.log(pkg.version);
  if (opts.listRules) {
    for (const r of [...rules, TONE_RULE]) console.log(`${r.id.padEnd(20)} ${r.level.padEnd(5)}  ${r.description}`);
    return;
  }

  const config = loadConfig(opts);
  let results;
  let total;
  if (opts.text !== undefined) {
    results = lintText(opts.text, config);
    total = 1;
  } else {
    if (opts.files.length === 0) {
      console.log(HELP);
      process.exit(2);
    }
    for (const f of opts.files) if (!fs.existsSync(f)) fail(`파일이 없어요: ${f}`);
    try {
      const out = lintFiles(opts.files, config);
      results = out.results;
      total = out.entries.length;
    } catch (e) {
      fail(e.message);
    }
  }

  if (opts.format === 'json') console.log(JSON.stringify(results, null, 2));
  else printPretty(results, total);

  const failing = results.some((r) => r.level === 'error' || (opts.strict && r.level === 'warn'));
  process.exit(failing ? 1 : 0);
}

main();
