# isSet contract

## Requirements

- `isSet`은 현재 realm의 `Set` 생성자에 대한 `instanceof` 검사로 `Set` 인스턴스만 `true`로 판별한다.

## API Contracts

- `WeakSet`, `Map`, 배열, set-like 일반 객체(`{ size: 0, has: () => false }`)에는 모두 `false`를 반환한다.
- `instanceof Set` 기반이므로 다른 realm에서 생성된 `Set`은 `false`로 판정된다(형제 `isEmpty`가 이 성능을 전제로 의존함).

## Acceptance Criteria

### isSet — 이 문서의 요구와 API 계약

- `isSet`은 현재 realm의 `Set` 생성자에 대한 `instanceof` 검사로 `Set` 인스턴스만 `true`로 판별한다.
- `WeakSet`, `Map`, 배열, set-like 일반 객체(`{ size: 0, has: () => false }`)에는 모두 `false`를 반환한다.
- `instanceof Set` 기반이므로 다른 realm에서 생성된 `Set`은 `false`로 판정된다(형제 `isEmpty`가 이 성능을 전제로 의존함).

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

`Set` 판별 방식이나 cross-realm 지원 정책이 바뀔 때 갱신합니다.
