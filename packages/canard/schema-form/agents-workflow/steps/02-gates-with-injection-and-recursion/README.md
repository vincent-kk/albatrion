## 목표

조건, 주입과 재귀 구조가 함께 있는 폼을 새 엔진의 바인딩 그래프 하나에서 계산합니다. 필요한 기능의 조합을 한 번 판정합니다.

## 범위

현재 `contract:controls.injectTo`와 `contract:ref`로 거부하는 조건부 주입과 조건부 재귀를 지원합니다. 일반 폼, 직접 조건, 고정 주입과 조건 없는 재귀 지원을 유지합니다. terminal, `prefixItems`만 있는 튜플과 그 밖의 레이아웃은 담당 단계에서 구현합니다.

## 작업 순서

1. [장면 판정](../../tools/README.md#scene-judge)에서 일반 폼과 조합 폼의 거부를 고정합니다. 조건부 주입 11개와 조건부 참조 4개를 출발점으로 삼습니다. 조건 없이 각각 성공하는 사례와 경계에서 독립적으로 거부하는 사례를 포함합니다.
2. 과거 세 컴파일 모드가 사용한 바인딩 사실을 확인합니다. G는 `directGates`, I는 `fixedInjections`, R은 빈 집합도 포함하는 `recursiveProperties`의 존재입니다. GI, GR, GIR을 검사합니다. 보고서의 과거 진입 조합은 P, G, I, IR입니다. 새 판정은 일반 폼의 성공을 보존하고 미지원 폼에는 가장 먼저 해당하는 거부 이름을 냅니다.
3. 출현, 공급자, 투영과 재귀 역방향 간선의 동일성을 한 번 바인딩합니다. 조합된 재귀를 지원하기 전에 선택 객체와 재귀 셸의 순서를 보고서의 스택 및 힙 사례로 확인합니다. 해당 기능이 없는 폼의 유지 비용은 0으로 둡니다.
4. GB8 장면에서 조건과 핸들러를 함께 바인딩합니다. 연결 시 핸들러가 실행되고, 기본값 이후 공통 스냅샷을 보며, 실패 시 정해진 체크포인트를 유지하는지 확인합니다.
5. 바인딩한 템플릿, 출현 예산과 공급 깊이를 사용해 조건부 재귀 경계를 지원합니다. 유한 구조와 구조 또는 예산 오류에서 참가자와 게시값을 확인합니다. G, I, R이 함께 있는 폼도 검사합니다.

## 통과 조건

[기대 실패 목록](../../../tools/step-engine/lists/failing-tests.tsv)에서 단계가 `02`인 행이 모두 통과해야 합니다.

- [장면 판정](../../tools/README.md#scene-judge)에서 지원하는 모든 관측 지점의 차이가 0입니다. 조건부 주입 11건과 조건부 참조 4건의 거부 해소를 기록하고, 이 범위에 포함되지 않는 terminal 사례 400개는 계속 이름으로 거부합니다.
- [상시 및 경계 검사](../../tools/README.md#boundary-run)는 상시 46/46, 고정 비교 5/5, 신규 미분류 실패 0을 유지합니다. 새 명제마다 실패하는 변이를 검사합니다. 과거 플래그 합집합 실험은 상시 33/43을 통과했고, 단독 재실행 후에도 실험 실패가 9건 남았습니다.
- [시드 1–96](../../tools/README.md#random-seeds)에서 실제 지원한 재귀 루트를 보고합니다. 기존 전수 실행에서 지원한 재귀 시드는 96개 중 0개입니다. [명령어 수와 방문](../../tools/README.md#retired-instructions)은 7개 항목에서 1.03 이내, 신규 필드별 방문 0이어야 합니다.

## 남은 일

GB8의 조합 지원과 체크포인트 사례를 이어받습니다. 재귀 경계와 핸들러 조합을 포함해 남은 거부는 이름과 담당 단계로 기록합니다. 기존 조사는 조합 8개에 걸쳐 인스턴스 3,044개와 갈라진 이름 17개를 확인했습니다. 기존 순위와의 일반적인 동등성과 새 지원 범위의 비용은 확인이 남았습니다.

## 결정이 필요한 사항

실제 폼에 소비자가 관찰하는 차이가 있을 때 Vincent에게 결정을 요청합니다. 이 단계에서 체크포인트에 도달하면 [순환 예산 초과 장면](../../behavior/DECISIONS.md#what-survives-a-loop-budget-error)을 사용합니다.

<a id="inputs"></a>

## 입력 자료

- [지원 판정 연구](records/inputs/admission-one/REPORT.md) · [규칙](records/inputs/admission-one/RULE.md) · [명령](records/inputs/admission-one/COMMANDS.md)
- [모드 위치 1부](records/inputs/admission-one/mode-sites.tsv) · [모드 위치 2부](records/inputs/admission-one/mode-sites-part-2.tsv) · [모드 필드](records/inputs/admission-one/mode-fields.tsv) · [조합 요약](records/inputs/admission-one/matrix-summary.tsv) · [조합 벡터](records/inputs/admission-one/matrix-vectors.tsv) · [차이가 있는 항목](records/inputs/admission-one/split-cells.tsv)
- [지원 변화](records/inputs/admission-one/route-delta.tsv) · [관측 지점 변화](records/inputs/admission-one/judge-endpoint-delta.tsv) · [실패](records/inputs/admission-one/failures.tsv) · [작업 구분](records/inputs/admission-one/cuts.tsv) · [후반부와 겹치는 범위](records/inputs/admission-one/gb-overlap.tsv)
- [후반부 GB8](../01-gates-second-half/records/inputs/gb-cut/REPORT.md) · [예산 보고 수정](../../records/gates-br9/BR9-report.md) · [시드 전수 검사](../../records/seed-sweep-sp4r/REPORT.md)
- [후반부 메모](../../archive/task/payment-3.notes.md) · 인계 · [기록 폴더](records/)
