# printWarning contract

## Requirements

- `printWarning(title, message, options?)`는 `console.warn`을 항상 정확히 1회 호출한다.
- 인자 배열 구성은 형제 `createConsoleArguments`에 위임한다.

## API Contracts

- `printWarning(title: string, message: readonly string[], options?: PrintConsoleOptions): void` — 기본 제목색 `#f59e0b`, 기본 본문색 `#d97706`, 기본 이모지 `⚠️`(`createConsoleArguments` 기본값)로 `console.warn`을 호출한다.

## Acceptance Criteria

### default-styling — 기본 스타일 출력

- 옵션 없이 호출하면 기본 이모지 `⚠️`와 제목색 `#f59e0b`·본문색 `#d97706`으로 `console.warn`을 1회 호출한다.
- 렌더된 콘솔 출력에 제목과 모든 메시지 줄이 그대로 포함된다.

### details-forwarding — details 인자 전달

- `details`를 지정하면 인자 목록의 마지막 자리에 그 값이 그대로 전달되고, 지정하지 않으면 인자 목록에 추가되지 않는다.

## Last Updated

`printWarning`의 기본 색상 또는 `console.warn` 호출 계약이 바뀔 때 갱신합니다.