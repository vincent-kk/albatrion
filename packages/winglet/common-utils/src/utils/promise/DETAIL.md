# promise contract

## Requirements

- 이 fractal은 자체 런타임 로직을 갖지 않으며, `delay`·`timeout`·`withTimeout`·`waitAndExecute`·`waitAndReturn` 다섯 하위 fractal의 공개 심벌을 이름으로 재수출하는 집계 진입점이다.
- `delay`/`timeout`/`withTimeout`은 `DelayOptions`(`AbortSignal` 기반 취소)를 받지만 `waitAndExecute`/`waitAndReturn`은 `AbortSignal` 옵션을 받지 않는 의도된 비대칭을 유지한다.
- `signal` 옵션의 선언은 소비자 환경에 `AbortSignal` 전역 타입이 있으면 그것을 사용하고, 없으면 `types/abortSignal`의 `AbortSignalValue`가 이 프리미티브가 실제로 쓰는 abort 구독 구조를 제공한다 — DOM 타입 설치를 전제로 삼지 않는다.
- `AbortError`/`TimeoutError`는 이 fractal이 아니라 `errors`가 소유하며 각각 `BaseError`를 상속한다; 이 fractal의 하위 구현들은 둘을 개별 파일 경로로 직접 import해 소비한다(공유 배럴 경유 아님).

## API Contracts

- `delay`·`timeout`·`withTimeout`·`waitAndExecute`·`waitAndReturn`을 각 소유 하위 fractal 진입점에서 이름으로 재수출한다(`DelayOptions`는 `delay`가 소유하며 `timeout`/`withTimeout`이 형제 진입점에서 소비한다). 개별 타이밍·취소·정착 계약은 각 하위 fractal의 `DETAIL.md`를 따른다.

## Acceptance Criteria

### reexport-fidelity — 하위 fractal 재수출 충실성

- 이 fractal 루트는 자체 `__tests__`를 갖지 않으며, 재수출되는 각 심벌의 런타임 동작은 소유 하위 fractal의 테스트 스위트가 검증한다.

## Last Updated

재수출하는 Promise 타이밍 하위 fractal 구성이나 공유 취소 옵션·에러 소비 규칙이 바뀔 때 갱신합니다.