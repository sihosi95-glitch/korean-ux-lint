'use strict';

// Final consonant (jongseong) index of a Hangul syllable, or -1 if not a syllable.
// 0 = no final consonant, 8 = ㄹ, 17 = ㅂ
function jongseong(ch) {
  if (!ch) return -1;
  const code = ch.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return -1;
  return code % 28;
}

const JONG = { NONE: 0, RIEUL: 8, BIEUP: 17 };

function isHangul(ch) {
  return jongseong(ch) !== -1;
}

module.exports = { jongseong, isHangul, JONG };
