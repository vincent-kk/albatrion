# printWarning — 경고 콘솔 출력

## Purpose

호박색 계열 기본 스타일(`#f59e0b` 제목, `#d97706` 본문)을 적용해 구조화된 경고 메시지를 `console.warn`으로 출력하는 공개 프린터를 소유한다.

## Conventions

- 서식 문자열과 인자 조립은 형제 내부 fractal `createConsoleArguments`의 진입점을 통해 위임한다.
- 모든 옵션 형태는 부모 루트 `type.ts`의 `PrintConsoleOptions`를 따른다.

## Boundaries

### Always do

- `console.warn`을 호출당 정확히 1회 실행한다
- 기본 제목색 `#f59e0b`와 기본 본문색 `#d97706`을 `createConsoleArguments`에 전달한다

### Ask first

- 기본 색상 값 변경 — 기존 소비자의 경고 출력 모양이 달라진다
- `PrintConsoleOptions`에 경고 전용 필드를 추가해 `printError`와의 대칭성을 깨는 변경

### Never do

- `createConsoleArguments`를 우회해 독자적인 `%c` 포맷팅을 구현
- 경고 메시지를 `console.error`나 `console.log`로 라우팅
