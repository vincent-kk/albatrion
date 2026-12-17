# math contract

## Requirements

- 산술·비교 프리미티브(`abs`/`clamp`/`inRange`/`isEven`/`isOdd`/`min`/`max`/`minLite`/`maxLite`/`round`)는 입력을 검증하지 않고 계산 결과를 그대로 반환하며 예외를 던지지 않는다.
- 조합론·진법 함수(`factorial`/`fibonacci`/`combination`/`permutation`/`digitSum`/`fromBase`/`toBase`)는 비정수·범위 외 등 계약 위반 입력에서 함수별 고정 메시지로 `Error`를 던진다.
- `gcd`/`lcm`은 유한하지 않은 입력에 무한 루프 없이 `NaN`을 반환하며, 소수 정밀도 처리를 위해 내부 자식 모듈 `countDecimals`와 `constant`를 공유한다.
- 배열 통계 함수(`sum`/`mean`/`median`/`range`)는 빈 배열에서도 예외를 던지지 않고 각 자식 모듈이 규약한 경계값(`0` 또는 `NaN`)을 반환한다.
- 부모 엔트리 포인트는 공개 수학 유틸리티 25개만 이름으로 재수출하며, 여러 형제가 공유하는 `constant`·`countDecimals`는 내부 자식 모듈로 격리해 외부에 노출하지 않는다.

## API Contracts

- 정수 전제 함수(`factorial`/`fibonacci`/`combination`/`permutation`/`digitSum`/`toBase`)는 `Number.isInteger`가 아니거나 범위를 벗어나면 함수별 고정 문자열로 throw한다. `fromBase`/`toBase`는 `base`가 2~36 정수가 아니면 동일한 메시지로 throw한다.
- `gcd`/`lcm`은 `Number.isFinite`가 아닌 입력에 `NaN`을 반환하고, `constant`의 `MAX_FRACTION_DIGITS`(100)에 걸려 `toFixed`가 `RangeError`를 일으키는 자릿수에서는 마지막 반올림을 건너뛴다.
- `max`/`min`은 배열의 첫 요소를 초기값으로 순회 비교한다 — 이후 요소의 `NaN`은 비교가 항상 false가 되어 무시되지만 첫 요소가 `NaN`이면 그대로 유지된다(`Math.max`/`Math.min`과 다른 위치 의존적 동작).

## Acceptance Criteria

### math-aggregate-boundary — 집계 공개 경계와 내부 모듈 격리

- 부모 엔트리 포인트는 공개 수학 함수 25개만 이름으로 재수출하고 내부 모듈 `constant`·`countDecimals`는 노출하지 않는다.
- 형제 모듈 간 공유 유틸리티(`abs`, `constant`, `countDecimals`, `gcd`, `max`, `maxLite`, `min`, `sum`)는 각 자식 모듈의 진입점을 통해서만 참조한다.

## Last Updated

수치 연산 계열의 공통 오류 정책, 공개 진입점 구성 또는 내부 공유 모듈 경계가 바뀔 때 갱신합니다.
