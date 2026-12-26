# scheduleMacrotaskSafe — 렌더링 양보 보장 매크로태스크 스케줄러

## Purpose

네이티브 `setImmediate`가 없는 브라우저 환경에서 `MessageChannel` 대신 `setTimeout`/`clearTimeout`으로 폴백해 태스크 사이에 브라우저 렌더링(paint)과 사용자 입력 처리 기회를 보장하는 `scheduleMacrotaskSafe`, `cancelMacrotaskSafe`, `scheduleCancelableMacrotaskSafe`를 소유한다.

## Conventions

- 플랫폼 감지는 모듈 로드 시 1회 실행해 상수로 바인딩하며, 반드시 `globalThis.setImmediate`와 `globalThis.clearImmediate`가 모두 함수일 때만 네이티브 경로를 택한다.
- 대체 경로는 형제 `MessageChannelScheduler`가 아니라 항상 `globalThis.setTimeout`/`clearTimeout`이다.

## Boundaries

### Always do

- `setImmediate`와 `clearImmediate` 두 심벌을 동시에 검사해 불완전한 폴리필이 모듈 로드 시 던지지 않게 한다
- `setTimeout`/`clearTimeout` 폴백 경로를 유지해 브라우저 렌더링 양보를 보장한다
- `scheduleCancelableMacrotaskSafe`의 2단계 취소(boolean 가드 + `cancelMacrotaskSafe`)를 유지한다

### Ask first

- 브라우저 폴백을 `MessageChannelScheduler`로 교체하는 변경(형제 `scheduleMacrotask`와의 존재 이유 구분이 사라진다)
- `setTimeout` 폴백에 명시적 지연 인자를 추가하거나 반환 표면 변경

### Never do

- `MessageChannelScheduler`를 import해 폴백 경로에 연결
- `globalThis.setImmediate`만 확인하고 `clearImmediate` 존재 여부를 생략하는 변경
