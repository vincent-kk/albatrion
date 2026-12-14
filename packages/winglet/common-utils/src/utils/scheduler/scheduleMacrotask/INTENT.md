# scheduleMacrotask — 고속 매크로태스크 스케줄러

## Purpose

마이크로태스크 큐가 비워진 뒤 최소 지연으로 매크로태스크를 실행하는 `scheduleMacrotask`, `cancelMacrotask`, `scheduleCancelableMacrotask`를 소유한다. 네이티브 `setImmediate`/`clearImmediate`가 없으면 `MessageChannel` 기반 형제 `MessageChannelScheduler`로 폴백해 `setTimeout`의 최소 지연 클램프 없이 동작한다.

## Conventions

- 플랫폼 감지는 모듈 로드 시 1회 실행해 상수로 바인딩하며, 반드시 `globalThis.setImmediate`와 `globalThis.clearImmediate`가 모두 함수일 때만 네이티브 경로를 택한다.
- 브라우저 폴백 경로는 형제 `MessageChannelScheduler`의 `setImmediate`/`clearImmediate` 진입점을 통해서만 연결한다.

## Boundaries

### Always do

- `setImmediate`와 `clearImmediate` 두 심벌을 동시에 검사해 불완전한 폴리필이 모듈 로드 시 던지지 않게 한다
- `scheduleCancelableMacrotask`의 2단계 취소(boolean 가드 + `cancelMacrotask`)를 유지해 큐에 들어간 뒤의 취소도 보장한다
- 호스트별 중첩 마이크로태스크 순서 차이(네이티브 `setImmediate`의 콜백 간 체크포인트 vs `MessageChannel` 배치 실행)를 JSDoc과 계약에 유지한다

### Ask first

- `MessageChannelScheduler` 폴백 대신 `setTimeout` 폴백으로 바꾸는 변경(그 역할은 형제 `scheduleMacrotaskSafe`의 계약이다)
- 반환 ID 타입이나 `scheduleCancelableMacrotask`의 2단계 취소 전략 변경

### Never do

- `globalThis.setImmediate`만 확인하고 `clearImmediate` 존재 여부를 생략하는 변경
- `scheduleMacrotask`의 ID에 산술 연산을 전제하는 계약 추가(Node에서는 `Immediate` 객체가 반환된다)
