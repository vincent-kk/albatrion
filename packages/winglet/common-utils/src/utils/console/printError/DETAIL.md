# printError contract

## Requirements

- `printError(title, message, options?)`는 `console.error`를 항상 정확히 1회 호출한다.
- 인자 배열 구성은 형제 `createConsoleArguments`에 위임한다.

## API Contracts

- `printError(title: string, message: readonly string[], options?: PrintConsoleOptions): void` — 기본 제목색 `#ff0000`, 기본 본문색 `#ff6b6b`, 기본 이모지 `⚠️`(`createConsoleArguments` 기본값)로 `console.error`를 호출한다.

## Acceptance Criteria

### default-styling — 기본 스타일 출력

- 옵션 없이 호출하면 기본 이모지 `⚠️`와 제목색 `#ff0000`·본문색 `#ff6b6b`로 `console.error`를 1회 호출한다.
- 렌더된 콘솔 출력에 제목과 모든 메시지 줄이 그대로 포함된다.
- 빈 메시지 배열로 호출해도 예외 없이 제목만 담아 5개 인자로 호출한다.

### custom-options — 사용자 옵션 반영

- `info`/`emoji`/`titleColor`/`messageColor`를 지정하면 기본값 대신 그 값이 서식 문자열과 색상 인자에 반영된다.

## Last Updated

`printError`의 기본 색상 또는 `console.error` 호출 계약이 바뀔 때 갱신합니다.