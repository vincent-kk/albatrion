# abs contract

## Requirements

- 입력을 검증하지 않고 `Math.abs`와 동일한 결과를 반환하며 예외를 던지지 않는다.
- 공개 소비자와 형제 모듈(`digitSum`, `gcd`, `lcm`)이 진입점을 통해 참조하는 단일 절대값 계약이다.

## API Contracts

- `abs`는 `Math.abs`의 직접 별칭이며 `Infinity`·`-0`·`NaN` 등 특수값을 `Math.abs`와 동일하게 처리한다.

## Last Updated

절대값 계산 방식이나 특수값 처리 정책이 바뀔 때 갱신합니다.
