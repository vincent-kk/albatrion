# 실패 테스트

최종 전체 스위트에서 이 단계에 단독 배정된 실패는 **987건**입니다.
거부 목록에서 두 단계가 후보로 지정된 **403건**도 함께 기록했습니다.
이 행은 해당 두 단계의 목록에 있으며, 전체 집계에서는 한 번만 셉니다.

프로젝트, 파일, 전체 제목, 분류, 배정 단계와 판정 근거는 [실패 목록](failing-tests.tsv)에 있습니다.

## 구성 중 거부

| 거부 이름 | 배정 | 실패 수 |
| --- | --- | ---: |
| `addressedControl` | 03 | 54 |
| `array` | 03 | 48 |
| `bareArray` | 03 | 69 |
| `containerDefault` | 03 | 79 |
| `controls.inactiveValue` | 03 | 2 |
| `controls.resetInteraction` | 03 | 16 |
| `controls.unsetOnInactive` | 03 | 4 |
| `controls.watch` | 03 | 44 |
| `dependency` | 01 또는 03 | 2 |
| `derivedContainer` | 03 | 18 |
| `derivedItemRoot` | 03 | 11 |
| `derivedWithDefault` | 03 | 2 |
| `nullableArray` | 03 | 14 |
| `nullableObject` | 03 | 35 |
| `options.omitEmpty` | 03 | 39 |
| `options.omitTrailingEmpty` | 03 | 41 |
| `options.propertyOrder` | 03 | 3 |
| `options.terminal` | 01 또는 03 | 196 |
| `overlay` | 03 | 134 |
| `ref` | 02 또는 03 | 205 |
| `tuple` | 03 | 171 |
| `union` | 03 | 79 |
| `virtualGroup` | 03 | 124 |

스키마가 지원되는 시점에 같은 제목을 다시 실행하여 구성과 이후의 동작을 확인합니다.

가상 그룹 거부 1건은 테스트 파일을 수집하는 동안 발생하여 `<suite failure>`로 기록했습니다.
