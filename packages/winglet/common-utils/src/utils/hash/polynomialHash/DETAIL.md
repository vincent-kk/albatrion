# polynomialHash contract

## Requirements

- `polynomialHash(target, length?)`는 Java `String.hashCode()`와 동일한 31 기반 다항식 해시를 계산해 지정한 길이의 base36 문자열로 반환하며, 같은 입력·길이에는 항상 같은 값을 낸다.

## API Contracts

- `polynomialHash(target: string, length = 7): string` — 32비트 해시(`>>> 0`)를 base36으로 인코딩한 뒤 `padStart(length, '0').slice(-length)`로 하위 자릿수를 유지한다.
- `length <= 0`이면 `slice(-0)`이 전체 문자열을 반환하는 것을 막기 위해 빈 문자열 `''`을 반환한다.
- 32비트 정수는 최대 7자리 base36으로 표현되므로 엔트로피는 약 7자리에서 포화한다. 7보다 큰 길이는 왼쪽 `'0'` 패딩을 추가하고, 7보다 작은 길이는 엔트로피가 실린 하위 자릿수를 남긴다.

## Acceptance Criteria

### polynomial-hash-determinism — polynomialHash 결정성과 길이 처리

- 동일한 입력과 길이에 대해 항상 동일한 base36 문자열을 반환한다.
- 기본 길이는 `7`이며, 요청한 길이로 하위 자릿수를 유지한 채 `'0'`으로 좌측 패딩한다(예: `length=3`이면 마지막 3자리만 남는다).
- `length`가 `0` 이하이면 빈 문자열을, 정수가 아니면 정수부만 사용해 처리한다.

## Last Updated

해시 계산식, 기본 길이(`7`), 또는 길이 절단·패딩 규칙이 바뀔 때 갱신합니다.