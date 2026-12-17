# createConsoleArguments — 콘솔 서식 인자 조립

## Purpose

`printError`와 `printWarning`이 공유하는 콘솔 출력 레이아웃과 `%c`/`%s` 인자 튜플을 조립하는 내부 유틸리티다. 부모 `utils/console` 진입점에서 재수출되지 않으며, 소비자는 형제 `printError`와 `printWarning`뿐이다.

## Conventions

- 사용자 문자열(`info`, `emoji`, `title`, `message` 각 줄)은 서식 문자열에 직접 삽입하지 않고 `%s` 치환 인자로 전달한다.
- `details`는 `undefined`가 아닐 때만 인자 목록 끝에 추가한다(`null` 등 다른 값은 그대로 전달한다).

## Boundaries

### Always do

- 서식 문자열에는 `%c`와 `%s`만 두어 사용자 텍스트 안의 `%` 기호가 서식 지시자로 소비되지 않게 한다
- 스타일 문자열 인자와 대응 텍스트 인자를 같은 순서로 쌍을 이루어 배치하고 `details`를 마지막에 둔다

### Ask first

- 부모 `utils/console/index.ts` 진입점에서 외부 공개 API로 export하는 변경(export from the parent entry)
- `%c` 스타일 문자열 형식이나 기본 이모지(`⚠️`) 폴백 변경 — 소비자 스파이 테스트의 인자 위치·문자열 검증이 깨진다

### Never do

- 제목이나 메시지 문자열을 템플릿 리터럴로 서식 문자열(`args[0]`)에 직접 이어 붙이는 변경
- `options.details === undefined`일 때 `undefined`를 마지막 인자로 밀어 넣는 경로 추가
