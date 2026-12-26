# createConsoleArguments contract

## Requirements

- 제목·메시지 줄·`PrintConsoleOptions`·기본 색상을 받아 `console.error`/`console.warn`에 그대로 펼칠 수 있는 `[format, ...args]` 튜플을 생성한다.
- `options.details`가 `undefined`가 아니면 마지막 인자로 그대로 전달하고, `undefined`면 인자 목록에서 생략한다.

## API Contracts

- `createConsoleArguments(title, message, options, titleColor, messageColor): [string, ...unknown[]]` — 부모 루트의 `../type`에서 `PrintConsoleOptions`를 참조한다.
- 서식 문자열에는 제어하는 `%c`와 `%s`만 둔다. `info`·이모지·제목·본문은 `%s`의 데이터 인자로 넘겨 사용자 텍스트의 퍼센트가 서식 지시자로 소비되지 않게 한다. 색상과 대응 텍스트 인자는 같은 순서로 쌍을 이루며 `details`는 마지막 인자다.
- 기본 이모지는 `options?.emoji || '⚠️'`를 사용하고, `options?.info`가 없으면 빈 문자열(`''`)을 첫 `%s` 인자로 넘긴다.

## Acceptance Criteria

### format-argument-safety — 서식 치환 안전성과 details 생략

- 제목과 메시지 줄에 `%` 기호가 포함돼도 `%s` 치환 인자로 격리되어 서식 지시자로 해석되지 않는다.
- `details`가 `undefined`이면 인자 배열 끝에 추가되지 않고(빈 `message` 배열에서 기본 5인자), `undefined`가 아니면 마지막 요소로 추가된다.

## Last Updated

콘솔 서식 문자열 구조, 인자 쌍 순서, 또는 `details` 생략 규칙이 바뀔 때 갱신합니다.