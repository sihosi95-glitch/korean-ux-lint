'use strict';

const { jongseong, isHangul, JONG } = require('./hangul');

// Helper: run a global regex and turn each match into a finding.
function findAll(text, regex, build) {
  const out = [];
  const re = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : regex.flags + 'g');
  let m;
  while ((m = re.exec(text)) !== null) {
    const f = build(m);
    if (f) out.push({ index: m.index, length: m[0].length, ...f });
    if (m[0].length === 0) re.lastIndex++;
  }
  return out;
}

// Common spelling mistakes seen in product copy: [pattern, correct form]
const SPELLING = [
  [/되요/, '돼요'],
  [/됬/, '됐'],
  [/몇일/, '며칠'],
  [/어떻해/, '어떻게 해'],
  [/웬지/, '왠지'],
  [/왠만/, '웬만'],
  [/금새/, '금세'],
  [/바램/, '바람'],
  [/오랫만/, '오랜만'],
  [/일일히/, '일일이'],
  [/깨끗히/, '깨끗이'],
  [/틈틈히/, '틈틈이'],
  [/역활/, '역할'],
  [/희안/, '희한'],
  [/설레임/, '설렘'],
];

const rules = [
  {
    id: 'spelling',
    level: 'error',
    description: '자주 틀리는 맞춤법 (예: 되요 → 돼요, 몇일 → 며칠)',
    check(text) {
      const out = [];
      for (const [pattern, fix] of SPELLING) {
        out.push(
          ...findAll(text, pattern, (m) => ({
            message: `'${m[0]}'은(는) 맞춤법에 맞지 않아요.`,
            suggestion: fix,
          }))
        );
      }
      // ~ㄹ께(요) → ~ㄹ게(요): 할께요, 드릴께요, 알려드릴께요
      out.push(
        ...findAll(text, /([가-힣])께/, (m) => {
          if (jongseong(m[1]) !== JONG.RIEUL) return null;
          return {
            message: `'${m[0]}'은(는) '${m[1]}게'로 써야 해요.`,
            suggestion: `${m[1]}게`,
          };
        })
      );
      return out;
    },
  },

  {
    id: 'spacing',
    level: 'warn',
    description: '의존명사 띄어쓰기 (수, 것 같다, 때문)',
    check(text) {
      const out = [];
      const msg = (from, to) => `'${from}'은(는) '${to}'(으)로 띄어 써요.`;
      // 할수있다, 볼수없다 → 할 수 있다 (one finding for both spaces)
      out.push(
        ...findAll(text, /([가-힣])수(있|없)/, (m) => {
          if (jongseong(m[1]) !== JONG.RIEUL) return null;
          const to = `${m[1]} 수 ${m[2]}`;
          return { message: msg(m[0], to), suggestion: to };
        })
      );
      const covered = (i, len) => out.some((f) => i < f.index + f.length && f.index < i + len);
      const add = (list) => list.forEach((f) => !covered(f.index, f.length) && out.push(f));
      // 할수 → 할 수
      add(
        findAll(text, /([가-힣])수(?=[가-힣])/, (m) => {
          if (jongseong(m[1]) !== JONG.RIEUL) return null;
          return { message: msg(m[0], `${m[1]} 수`), suggestion: `${m[1]} 수` };
        })
      );
      // 수있다 → 수 있다
      add(findAll(text, /수(있|없)/, (m) => ({ message: msg(m[0], `수 ${m[1]}`), suggestion: `수 ${m[1]}` })));
      // 것같다 → 것 같다
      add(findAll(text, /것같/, () => ({ message: msg('것같', '것 같'), suggestion: '것 같' })));
      // 그렇기때문에 → 그렇기 때문에
      add(findAll(text, /([가-힣])때문/, (m) => ({ message: msg(m[0], `${m[1]} 때문`), suggestion: `${m[1]} 때문` })));
      return out;
    },
  },

  {
    id: 'double-passive',
    level: 'warn',
    description: '이중 피동 (되어지다 → 되다)',
    check(text) {
      return findAll(text, /되어(지|져|졌|진|질)/, (m) => ({
        message: `'${m[0]}'은(는) 이중 피동이에요. 더 짧고 자연스럽게 쓸 수 있어요.`,
        suggestion: { 지: '되', 져: '돼', 졌: '됐', 진: '된', 질: '될' }[m[1]],
      }));
    },
  },

  {
    id: 'error-next-action',
    level: 'warn',
    description: '오류 문구에 사용자가 할 다음 행동이 없음',
    check(text) {
      const isError = /(실패|오류|에러|문제가 (발생|생겼)|할 수 없|불가능)/.test(text);
      if (!isError) return [];
      const hasAction = /(다시|확인|시도|문의|주세요|하세요|보세요|해요|눌러|선택|입력|바꿔|변경|잠시 후)/.test(text);
      if (hasAction) return [];
      return [
        {
          index: 0,
          message: '오류만 알리고 끝나요. 사용자가 무엇을 하면 되는지 한 문장 덧붙여 주세요.',
          suggestion: '예: "잠시 후 다시 시도해 주세요."',
        },
      ];
    },
  },

  {
    id: 'punctuation-overuse',
    level: 'warn',
    description: '느낌표·물음표 반복 (!!, ?!)',
    check(text) {
      return findAll(text, /[!?！？]{2,}/, (m) => ({
        message: `'${m[0]}'처럼 문장부호를 겹쳐 쓰면 과장되게 읽혀요.`,
        suggestion: m[0][0],
      }));
    },
  },

  {
    id: 'label-length',
    level: 'warn',
    description: '버튼·라벨 문구가 너무 길거나 마침표로 끝남 (키 이름에 button, btn, cta, label 포함 시)',
    check(text, ctx) {
      if (!ctx.key || !/(button|btn|cta|label)/i.test(ctx.key)) return [];
      const out = [];
      const max = ctx.config.labelMaxLength;
      if ([...text].length > max) {
        out.push({ index: 0, message: `버튼·라벨이 ${[...text].length}자예요. ${max}자 이내로 줄여 보세요.` });
      }
      if (/[.。]$/.test(text)) {
        out.push({ index: text.length - 1, message: '버튼·라벨은 마침표 없이 써요.', fixed: text.replace(/[.。]$/, '') });
      }
      return out;
    },
  },
];

// Sentence-final tone detection, used by the project-wide 'tone-consistency' check.
// Returns 'hapsyo' (합쇼체), 'haeyo' (해요체), or null when the string has no clear ending.
function detectTone(text) {
  const t = text.trim().replace(/[.!?~…。！？\s]+$/u, '');
  if (!t) return null;
  if (/(니다|니까|십시오|시오)$/.test(t)) {
    const before = t.slice(-3, -2);
    if (/(십시오|시오)$/.test(t) || /습니[다까]$/.test(t) || (isHangul(before) && jongseong(before) === JONG.BIEUP)) {
      return 'hapsyo';
    }
  }
  if (/요$/.test(t)) return 'haeyo';
  return null;
}

const TONE_RULE = {
  id: 'tone-consistency',
  level: 'warn',
  description: '말투 혼용 (합쇼체 "~습니다"와 해요체 "~해요"를 섞어 씀)',
};

module.exports = { rules, detectTone, TONE_RULE };
