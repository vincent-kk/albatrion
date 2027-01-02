# random — 비암호화 난수 헬퍼 3종

## Purpose

테스트 데이터, 임시 식별자, 단순 확률 분기처럼 보안이 필요 없는 상황에서 `Math.random()` 기반으로 문자열·정수·불린 난수를 생성하는 헬퍼 3종을 소유한다.

## Conventions

- `getRandomString(radix = 32)`의 인자는 문자열 길이가 아니라 진법(`radix`, 기본값 `32`)이다.
- `getRandomNumber(min, max)`는 `min`과 `max` 양끝을 모두 포함한다.
- 세 함수 모두 `Math.random()` 기반의 비암호화 난수만 생성한다.

## Boundaries

### Always do

- `getRandomString`의 인자를 진법(`radix`)으로 유지하고 기본값 `32`를 지킨다
- `getRandomNumber`의 양끝 포함(inclusive) 범위 계산을 유지한다

### Ask first

- `getRandomString`에 길이(length) 기반 인터페이스를 추가하거나 인자 의미를 바꾸는 변경
- `crypto.getRandomValues` 기반 구현으로 교체해 동기/환경 가정이나 출력을 바꾸는 변경

### Never do

- 세 함수를 보안 토큰, 비밀번호, 인증 키 등 암호학적 난수가 필요한 경로에 사용하도록 문서화하거나 권장
- `getRandomNumber(min, max)`에서 상한 `max`를 배제(exclusive)하도록 계산식을 변경
