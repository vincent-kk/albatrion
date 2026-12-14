# isWeakMap contract

## Requirements

- `isWeakMap`은 현재 realm의 `WeakMap` 생성자에 대한 `instanceof` 검사로 `WeakMap` 인스턴스만 `true`로 판별한다.

## API Contracts

- `Map`, `WeakSet`, 일반 객체에는 `false`를 반환한다.
- `instanceof WeakMap` 기반이므로 다른 realm의 `WeakMap` 인스턴스는 `false`로 판정된다.

## Last Updated

`WeakMap` 판별 방식이나 cross-realm 지원 정책이 바뀔 때 갱신합니다.
