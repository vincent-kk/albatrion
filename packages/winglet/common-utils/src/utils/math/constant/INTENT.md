# constant — 수학 내부 상수 경계

## Purpose

`utils/math` 형제 모듈이 공유하는 진법 문자표(`BASE_36_DIGITS`)와 `toFixed` 자릿수 상한(`MAX_FRACTION_DIGITS`)을 단일 홈으로 소유한다. 부모 엔트리 포인트(`math/index.ts`)에서 노출하지 않는 내부 전용 fractal이며, 소비자는 형제 `gcd`, `lcm`, `toBase`다.

## Conventions

- 부모 엔트리 포인트로 재수출하지 않고 형제 모듈만 진입점을 통해 가져간다.
- `MAX_FRACTION_DIGITS`는 `Number.prototype.toFixed`가 `RangeError` 없이 허용하는 최대 소수 자릿수(100)를 나타낸다.
- `BASE_36_DIGITS`는 인덱스 0~35가 36진법 대문자 ASCII 자릿수에 직접 대응한다.

## Boundaries

### Always do

- 상수의 수치·문자열이 `toFixed` 명세 및 `toBase` 인덱스 매핑과 일치하는지 확인한다.

### Ask first

- 부모 엔트리 포인트(`math/index.ts`)로 `constant` 또는 그 멤버를 외부 export하는 변경
- `MAX_FRACTION_DIGITS` 또는 `BASE_36_DIGITS` 값을 바꾸는 변경

### Never do

- `MAX_FRACTION_DIGITS`를 100 초과로 올려 `gcd`·`lcm`의 `toFixed` 가드를 무력화하지 않는다.
- `BASE_36_DIGITS`의 문자 순서·대소문자·길이를 임의로 바꾸지 않는다.
