# korean-ux-lint

한국어 UX 문구(버튼, 에러 메시지, 안내 문구)를 검사하는 린터예요.
A linter for Korean UX copy: spelling, spacing, tone consistency, and error-message quality.

영어 UX 라이팅에는 린터와 스타일 도구가 많지만, 한국어 프로덕트 문구를 코드 단계에서 자동으로 점검하는 도구는 거의 없어요. 그래서 디자이너와 개발자가 i18n 파일을 그대로 넣고 바로 쓸 수 있게 만들었어요. 의존성 없이 Node.js만 있으면 돼요.

```text
examples/messages.json › order.notice
  "배송지는 마이페이지에서 변경할수있어요."
  warn   '할수있'은(는) '할 수 있'(으)로 띄어 써요. [spacing]
         → 배송지는 마이페이지에서 변경할 수 있어요.

examples/messages.json › order.cta
  "알림 받을께요"
  error  '을께'은(는) '을게'로 써야 해요. [spelling]
         → 알림 받을게요
```

## 설치 / Install

```bash
npm install -g korean-ux-lint
# 또는 설치 없이
npx korean-ux-lint messages.json
```

npm 배포 전이라면 저장소를 받아서 바로 실행할 수 있어요.

```bash
git clone https://github.com/sihosi95-glitch/korean-ux-lint.git
cd korean-ux-lint
node bin/cli.js examples/messages.json
```

## 사용법 / Usage

```bash
korean-ux-lint locales/ko.json           # i18n JSON (중첩 키 지원)
korean-ux-lint copy.txt                  # 텍스트 파일 (한 줄 = 문구 하나)
korean-ux-lint ko.json errors.json       # 여러 파일을 함께 검사 (말투도 파일 전체 기준으로 비교)
korean-ux-lint --text "저장이 안 되요"     # 문구 하나 바로 검사
```

| 옵션 | 설명 |
| --- | --- |
| `--tone <auto\|haeyo\|hapsyo\|off>` | 기준 말투. `auto`는 다수결 (기본값) |
| `--config <파일>` | 설정 파일 경로 (기본: `.koreanuxlintrc.json`) |
| `--format <pretty\|json>` | 출력 형식 |
| `--strict` | 경고도 실패(종료 코드 1)로 처리 |
| `--rules` | 규칙 목록 보기 |

종료 코드: 오류가 있으면 `1`, 없으면 `0`이라 CI에 바로 넣을 수 있어요.

## 규칙 / Rules

| 규칙 | 기본 | 잡아내는 것 |
| --- | --- | --- |
| `spelling` | error | 되요 → 돼요, 몇일 → 며칠, 할께요 → 할게요, 웬지 → 왠지 등 |
| `spacing` | warn | 할수있어요 → 할 수 있어요, 것같아요 → 것 같아요, 그렇기때문에 → 그렇기 때문에 |
| `double-passive` | warn | 변경되어졌습니다 → 변경됐습니다 |
| `error-next-action` | warn | "결제에 실패했습니다."처럼 다음 행동 안내가 없는 오류 문구 |
| `punctuation-overuse` | warn | 완료!!, 정말?! |
| `label-length` | warn | 키 이름에 `button`, `btn`, `cta`, `label`이 들어간 문구가 12자를 넘거나 마침표로 끝날 때 |
| `tone-consistency` | warn | 해요체(~해요)와 합쇼체(~습니다)를 섞어 쓸 때 소수 쪽을 표시 |

## 설정 / Config

프로젝트 루트에 `.koreanuxlintrc.json`을 두면 자동으로 읽어요.

```json
{
  "tone": "haeyo",
  "labelMaxLength": 10,
  "rules": {
    "punctuation-overuse": "off",
    "spacing": "error"
  }
}
```

## 코드에서 쓰기 / API

```js
const { lintText, lintEntries } = require('korean-ux-lint');

lintText('저장이 안 되요');
// [{ rule: 'spelling', level: 'error', fixed: '저장이 안 돼요', ... }]

lintEntries([
  { key: 'save.done', text: '저장했어요.' },
  { key: 'save.fail', text: '저장에 실패했습니다.' },
], { tone: 'haeyo' });
```

## CI 예시 / GitHub Actions

```yaml
- run: npx korean-ux-lint src/locales/ko.json --strict
```

## 한계 / Limitations

규칙 기반이라 문맥을 이해하지는 않아요. 자주 틀리는 패턴을 빠르게 잡는 1차 점검용이고, 맞춤법 검사기나 사람의 리뷰를 대신하지는 않아요. 오탐이나 놓친 패턴이 있으면 이슈로 알려주세요.

## 기여 / Contributing

새 맞춤법·띄어쓰기 패턴 추가를 특히 환영해요. `src/rules.js`에 규칙을 추가하고 `test/`에 맞는 예와 틀린 예를 함께 넣은 뒤 `npm test`로 확인해 주세요.

## License

MIT © Siho Lee
