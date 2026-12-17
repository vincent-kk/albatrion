# polynomialHash — 고정 길이 다항식 base36 해시

## Purpose

Java의 `String.hashCode()`와 동일한 31 기반 다항식 해시를 계산해 캐시 키·짧은 식별자용 고정 길이 base36 문자열을 생성하는 `polynomialHash` 함수를 소유한다.

## Conventions

- 호출마다 독립적인 순수 함수이며 비암호화 해시만 생성한다.
- 요청한 `length`만큼 맞추기 위해 앞자리가 아니라 하위 자릿수(`.slice(-length)`)를 유지하고 왼쪽을 `'0'`으로 채운다.

## Boundaries

### Always do

- 해시 누적에는 `(hash * 31 + charCode) | 0`과 최종 부호 없는 32비트 변환(`hash >>> 0`)을 유지한다
- `length <= 0`이면 `slice(-0)` 함정을 피하고 빈 문자열 `''`을 반환한다

### Ask first

- 기본 길이(`7`), 인코딩 진법(`base36`), 또는 다항식 승수(`31`) 변경 — 기존 식별자 호환성에 영향을 준다
- 상위 자릿수 절단 또는 `length <= 0` 예외 처리 변경

### Never do

- `slice(-length)` 대신 `slice(0, length)`를 사용해 서로 다른 해시들이 같은 `'0'` 접두사로 뭉치게 만드는 변경
- 암호화·보안 목적으로 사용하도록 권장
