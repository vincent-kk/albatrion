# cacheMapFactory contract

## Requirements

- `cacheMapFactory(defaultValue?)`는 `Map`을 감싸 `get`/`set`/`has`/`delete`와 원본 접근(`getCache`), `size`/`keys`/`values`/`entries`/`clear`를 제공한다.
- 초기값으로 `Map` 인스턴스를 넘기면 복사하지 않고 그 인스턴스를 그대로 사용하고, iterable 엔트리나 빈 값을 넘기면 새 `Map`을 생성한다.

## API Contracts

- `cacheMapFactory<M extends Map<string, any>>(defaultValue?: M | ReturnType<M['entries']>)` — `defaultValue instanceof Map`이면 해당 참조를 그대로 사용하고, 아니면 `new Map(defaultValue || [])`를 생성한다.
- `getCache()`는 감싸고 있는 원본 `Map` 인스턴스 자체를 반환한다.
- `set`/`has`/`get`/`delete`/`size`/`keys`/`values`/`entries`/`clear`는 모두 내부 `Map` 메서드의 반환값과 부수 효과를 그대로 위임한다.

## Acceptance Criteria

### cache-map-wrapping — cacheMapFactory의 Map 위임

- 초기값을 주지 않으면 새 `Map`을 생성하고, 기존 `Map` 인스턴스를 주면 `getCache()`가 그 인스턴스를 그대로 반환한다.
- `set`/`has`/`get`/`delete`가 내부 `Map`에 정확히 위임되고, `size`/`keys`/`values`/`entries`/`clear`도 내부 `Map`과 일치한다.

## Last Updated

`Map` 초기값 처리 방식이나 래퍼 메서드의 위임 계약이 바뀔 때 갱신합니다.