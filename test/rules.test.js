'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { lintText, lintEntries } = require('../src');
const { detectTone } = require('../src/rules');

const ids = (results) => results.map((r) => r.rule);

test('spelling: 되요, 몇일, ㄹ께', () => {
  assert.ok(ids(lintText('저장이 안 되요')).includes('spelling'));
  assert.ok(ids(lintText('몇일 걸려요')).includes('spelling'));
  const r = lintText('곧 알려드릴께요').find((x) => x.rule === 'spelling');
  assert.strictEqual(r.suggestion, '릴게');
});

test('spelling: 정상 문구는 통과', () => {
  assert.deepStrictEqual(lintText('저장했어요'), []);
  assert.deepStrictEqual(lintText('고객센터께 문의해요').filter((r) => r.rule === 'spelling'), []);
});

test('spacing: 할수있어요, 것같아요, 그렇기때문에', () => {
  const r = lintText('지금 할수있어요');
  assert.strictEqual(r.length, 1);
  assert.strictEqual(r[0].fixed, '지금 할 수 있어요');
  assert.strictEqual(lintText('볼수도 있어요')[0].fixed, '볼 수도 있어요');
  assert.ok(ids(lintText('된 것같아요')).includes('spacing'));
  assert.ok(ids(lintText('그렇기때문에')).includes('spacing'));
});

test('spacing: 수수료, 수정은 오탐하지 않음', () => {
  assert.deepStrictEqual(lintText('수수료가 있어요'), []);
  assert.deepStrictEqual(lintText('수정할 수 있어요'), []);
});

test('double-passive', () => {
  const r = lintText('설정이 변경되어졌습니다');
  assert.ok(ids(r).includes('double-passive'));
});

test('error-next-action', () => {
  assert.ok(ids(lintText('결제에 실패했습니다.')).includes('error-next-action'));
  assert.ok(!ids(lintText('결제에 실패했어요. 카드 정보를 확인해 주세요.')).includes('error-next-action'));
});

test('punctuation-overuse', () => {
  assert.ok(ids(lintText('완료!!')).includes('punctuation-overuse'));
});

test('label-length: 버튼 키만 검사', () => {
  const long = lintEntries([{ key: 'checkout.button.submit', text: '지금 바로 결제를 진행하고 완료하기' }]);
  assert.ok(ids(long).includes('label-length'));
  const dot = lintEntries([{ key: 'cta', text: '시작하기.' }]);
  assert.ok(ids(dot).includes('label-length'));
  const notLabel = lintEntries([{ key: 'description', text: '지금 바로 결제를 진행하고 완료하기' }]);
  assert.ok(!ids(notLabel).includes('label-length'));
});

test('detectTone', () => {
  assert.strictEqual(detectTone('저장되었습니다.'), 'hapsyo');
  assert.strictEqual(detectTone('확인합니다'), 'hapsyo');
  assert.strictEqual(detectTone('다시 시도하십시오'), 'hapsyo');
  assert.strictEqual(detectTone('저장했어요.'), 'haeyo');
  assert.strictEqual(detectTone('확인'), null);
  assert.strictEqual(detectTone('어머니'), null);
});

test('tone-consistency: 다수 말투 기준으로 소수를 표시', () => {
  const entries = [
    { key: 'a', text: '저장했어요.' },
    { key: 'b', text: '삭제했어요.' },
    { key: 'c', text: '전송되었습니다.' },
  ];
  const r = lintEntries(entries).filter((x) => x.rule === 'tone-consistency');
  assert.strictEqual(r.length, 1);
  assert.strictEqual(r[0].key, 'c');
});

test('tone-consistency: 기준 말투 직접 지정', () => {
  const entries = [{ text: '저장했어요.' }, { text: '전송되었습니다.' }, { text: '삭제했어요.' }];
  const r = lintEntries(entries, { tone: 'hapsyo' }).filter((x) => x.rule === 'tone-consistency');
  assert.strictEqual(r.length, 2);
});

test('config: 규칙 끄기와 레벨 바꾸기', () => {
  assert.deepStrictEqual(lintText('완료!!', { rules: { 'punctuation-overuse': 'off' } }), []);
  const r = lintText('완료!!', { rules: { 'punctuation-overuse': 'error' } });
  assert.strictEqual(r[0].level, 'error');
});
