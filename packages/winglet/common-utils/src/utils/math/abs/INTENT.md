# abs — 절대값 계산 유틸리티

## Purpose

`@winglet/common-utils/math` 진입점과 형제 수학 모듈(`digitSum`, `gcd`, `lcm`)이 공유하는 무검증 절대값 함수를 소유한다. `Math.abs`의 직접 별칭으로 동작해 추가 래퍼 비용 없이 일관된 공개 경계를 제공한다.

## Conventions

- `Math.abs`를 그대로 재노출해 `-0 → 0`, `±Infinity → Infinity`, `NaN → NaN` 명세를 따른다.
- 입력 타입 검증이나 예외 던지기를 추가하지 않는다.

## Boundaries

### Always do

- `Math.abs`와 동일한 특수값(`-0`, `±Infinity`, `NaN`) 의미론을 유지한다.

### Ask first

- `Math.abs` 직접 별칭 대신 검증이나 분기를 감싸는 변경

### Never do

- 음수·비유한 입력에 예외를 던지도록 변경하지 않는다.
- `-0`을 구분하거나 부호 정보를 유지하도록 동작을 바꾸지 않는다.
