# cacheWeakMapFactory contract

## Requirements

- `cacheWeakMapFactory(defaultValue?)`는 `WeakMap`을 감싸 `get`/`set`/`has`/`delete`와 원본 접근(`getCache`)을 제공한다.
- 초기값으로 기존 `WeakMap` 인스턴스를 넘기면 복사하지 않고 그 인스턴스를 그대로 사용하고, 넘기지 않으면 새 `WeakMap`을 생성한다.
- `WeakMap` 래퍼에는 열거와 크기 조회·일괄 삭제 기능을 추가하지 않는다.

## API Contracts

- `cacheWeakMapFactory<V, K extends object = object>(defaultValue?: WeakMap<K, V>)` — `defaultValue ?? new WeakMap()`으로 내부 인스턴스를 정한다.
- `getCache()`는 감싸고 있는 원본 `WeakMap` 인스턴스를 그대로 반환한다.
- `has`/`get`/`set`/`delete`는 내부 `WeakMap`의 동일 메서드에 그대로 위임한다.

## Acceptance Criteria

### cache-weakmap-wrapping — cacheWeakMapFactory의 WeakMap 위임

- 초기값을 주지 않으면 새 `WeakMap`을 생성하고, 기존 `WeakMap` 인스턴스를 주면 `getCache()`가 그 인스턴스를 그대로 반환한다.
- `set`/`has`/`get`/`delete`가 내부 `WeakMap`에 정확히 위임된다.

## Last Updated

`WeakMap` 초기값 처리 방식이나 래퍼 메서드 표면이 바뀔 때 갱신합니다.