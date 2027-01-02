# isMap contract

## Requirements

- `isMap`은 현재 realm의 `Map` 생성자에 대한 `instanceof` 검사로 `Map` 인스턴스만 `true`로 판별한다.

## API Contracts

- `WeakMap`, `Set`, 일반 객체, map-like 객체(`{ size, has, get, ... }`)에는 모두 `false`를 반환한다.
- `instanceof Map` 기반이므로 다른 realm에서 생성된 `Map`은 `false`로 판정된다(형제 `isEmpty`가 이 성능을 전제로 의존함).

## Acceptance Criteria

### map-instance-detection — Map 인스턴스 및 map-like 객체 구분

- 빈 `Map`과 엔트리가 있는 `Map`에 `true`를 반환한다.
- `null`, `undefined`, 원시값, 일반 객체, 배열, `Date`, `Set`, `WeakMap`, map-like 객체에 `false`를 반환한다.

## Last Updated

`Map` 판별 방식이나 cross-realm 지원 정책이 바뀔 때 갱신합니다.
