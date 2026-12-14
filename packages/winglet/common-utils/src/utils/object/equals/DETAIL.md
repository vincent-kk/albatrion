# equals 계약

## Requirements

두 비교 정책은 확인 가능한 내장 상태와 plain 객체 그래프를 비교한다. 슬롯을 검증할 수 없는 객체, 상태를 읽을 수 없는 내장 객체와 일반 클래스 인스턴스는 참조로만 비교한다. 같은 쌍을 다시 만나면 동등한 것으로 처리하고 부모 비교를 계속하므로 순환과 공유 방식은 값의 차이가 아니다.

## API Contracts

- `equals`는 배열 길이와 인덱스 값 및 plain 객체의 own enumerable 문자열 키를 비교한다. 배열의 hole과 명시적 undefined는 같다. `stableEquals`는 인덱스 존재와 비열거·심볼 own 키도 관찰한다.
- 루트 쌍은 별도로 기억하고 하위 객체 쌍을 만나면 방문 기록을 만든다. 얕은 순환과 형제 간 공유에서도 getter를 다시 읽지 않도록 방문 기록은 비교가 끝날 때까지 유지한다.
- 두 정책의 커서는 객체 키와 Map 값 등 모든 그래프 간선에서 첫 불일치 뒤의 값을 읽지 않는다. 사용자 getter와 Proxy의 예외는 전파한다.
- Map의 키와 Set의 구성원은 SameValueZero로 찾고, Map 값은 선택한 정책으로 비교한다. 컬렉션의 override는 내장 상태를 바꾸지 않는다.
- 일반 비교는 Error의 name·message와 own cause·errors를 관찰한다. 두 슬롯은 열거 여부와 관계없이 읽으며 부재는 own undefined와 다르다. 안정 비교는 own 키 정책으로 stack 및 같은 슬롯을 관찰한다.
- 일반 비교는 typed array의 같은 종류와 인덱스 값, DataView의 실제 바이트 범위를 비교한 뒤 own 키를 확인한다. 안정 비교는 view에 대해 constructor 동일성과 바이트만 비교한다.
- 제외 키는 객체 키와 Error 슬롯에 적용한다. 배열과 typed array의 인덱스, Map 키와 고정 내장 상태에는 적용하지 않는다. Typed array에 추가한 열거 가능한 own 키는 일반 객체 키와 같은 규칙으로 처리한다.

## Acceptance Criteria

### traversal — 순환과 읽기 순서

- 반복 쌍은 동등으로 처리하며 이후 값의 불일치는 탐지한다. 깊은 Map·Error·배열·객체 그래프는 명시적 커서에서 끝난다.

### builtin-state — 실제 상태

- 위조 태그와 불투명 객체는 참조로 비교한다. 이 규칙은 실제 내장 종류와 다른 태그를 광고하는 배열에도 적용한다. 내장 접근자는 receiver의 override를 거치지 않는다.

## Last Updated

비교 대상이나 키 관찰 정책이 바뀌면 갱신한다.
