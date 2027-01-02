# isClose contract

## Requirements

- 상대·절대 오차를 결합한 공식으로 비교하며 `NaN`을 서로 같다고 판단하는 등 `===` 연산자와 다른 동치 규칙을 가진다.
- 입력을 검증해 예외를 던지지 않고 비교 결과만 반환한다.

## API Contracts

- `isClose(left, right, epsilon = 1e-8)`는 `|left - right| <= epsilon * max(|left|, |right|, 1)`로 비교하며, `NaN`끼리는 같다고 판단하고 부호가 다른 `Infinity`는 다르다고 판단한다.
- `+0`과 `-0`, 정확히 같은 값은 `epsilon` 계산 전에 `true`를 반환하며, 한쪽만 유한하지 않으면 `false`를 반환한다.

## Acceptance Criteria

### float-proximity — isClose 근접 비교

- 기본 `epsilon`은 `1e-8`이며 상대 오차(큰 수)와 절대 오차(0 근처)를 하나의 공식으로 함께 처리한다.
- `NaN`끼리는 `true`, `NaN`과 다른 값은 `false`이며, 같은 부호의 `Infinity`끼리는 `true`, 다른 부호는 `false`다.
- 세 번째 인자로 `epsilon`을 지정해 허용 오차를 조정할 수 있다.

## Last Updated

근접 비교 오차 공식, 기본 `epsilon` 값 또는 특수값(`NaN`·`±Infinity`) 동치 규칙이 바뀔 때 갱신합니다.
