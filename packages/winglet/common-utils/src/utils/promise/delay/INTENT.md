# delay — AbortSignal 지원 비동기 지연 프리미티브

## Purpose

지정한 밀리초 동안 대기한 뒤 resolve하고 `AbortSignal`로 즉시 취소할 수 있는 기본 지연 프리미티브 `delay`와 공유 옵션 타입 `DelayOptions`를 소유한다. 형제 `timeout`·`waitAndExecute`·`waitAndReturn`이 이 지연·정리 메커니즘 위에 구축된다.

## Conventions

- 호출 시점에 이미 abort된 `signal`은 타이머를 만들지 않고 즉시 `AbortError`로 거부한다.
- 대기 중 abort되면 타이머를 해제하고 `AbortError`로 거부하며, 정상 완료 시에는 등록한 `abort` 리스너를 제거해 누수를 막는다.
- `AbortSignalValue` 타입을 사용해 소비자 환경에 DOM 타입이 없어도 동작한다.

## Boundaries

### Always do

- `2^31 − 1`ms(`0x7fffffff`)를 넘는 유한 지연은 한도 이하 구간으로 나누어 타이머 오버플로를 막는다
- 정상 완료·중단 어느 경로에서도 타이머와 `abort` 리스너를 모두 정리한다
- `AbortError`는 `@/common-utils/errors/AbortError` 개별 파일 경로에서 직접 import한다

### Ask first

- `AbortError` 코드(`SIGNAL_RECEIVED_BEFORE_RUN`, `SIGNAL_RECEIVED`) 또는 메시지 변경
- `DelayOptions`에 새 취소·타이밍 옵션 필드 추가

### Never do

- 이미 abort된 `signal`에서 `setTimeout`을 먼저 생성한 뒤 취소하는 경로 추가
- `2^31 − 1`ms 초과 지연의 분할 처리를 제거해 호스트 타이머 오버플로로 즉시 발화하게 만드는 변경
