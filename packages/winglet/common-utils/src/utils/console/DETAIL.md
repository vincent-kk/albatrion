# console contract

## Requirements

- 공개 프린터(`printError`, `printWarning`)는 모두 내부 `createConsoleArguments`와 공유 `PrintConsoleOptions`를 사용해 동일한 콘솔 레이아웃과 `%c`/`%s` 인자 순서를 유지한다.
- `createConsoleArguments`는 이 fractal 내부 전용이며 부모 진입점에서 재수출하지 않는다.

## API Contracts

- `PrintConsoleOptions`(`type.ts`)는 `info`/`emoji`/`titleColor`/`messageColor`/`details`를 모두 선택 필드로 정의하며 공개 프린터 두 함수와 `createConsoleArguments`가 공유한다.
- `printError`, `printWarning`, `PrintConsoleOptions`만 진입점에서 이름으로 재수출한다. 개별 프린터의 기본 색상과 호출 대상 계약은 각 하위 fractal의 `DETAIL.md`를 따른다.

## Acceptance Criteria

### symmetric-printer-layout — 프린터 간 대칭 레이아웃

- `printError`와 `printWarning`은 기본 제목·본문 색상과 대상 콘솔 메서드(`console.error` vs `console.warn`)만 다르고, 동일한 `PrintConsoleOptions` 해석과 인자 구조를 유지한다.

## Boundary Exemptions

### `type.ts` — 공유 옵션 타입의 부모 루트 유지

- **Consumers**: `entry-point`, `createConsoleArguments`, `printError`, `printWarning`
- **Direct import**: `allowed`
- **Reason**: `PrintConsoleOptions`는 두 공개 프린터와 내부 인자 조립기 및 진입점이 공통으로 참조하는 단일 타입 정의다. 세 하위 fractal 모두 이 부모 경계 안에 있으므로 부모 루트의 `type.ts`로 두어 순환 없이 단일 소스를 유지한다.

## Last Updated

공유 옵션 타입 구조나 하위 프린터 간 대칭 레이아웃 정책이 바뀔 때 갱신합니다.