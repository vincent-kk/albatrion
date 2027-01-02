**통과입니다.** aeb1270bc에서 병합을 막는 회귀를 찾지 못했습니다. 기존 installFormula는 끝난 행에 이미 결정된 요청을 씁니다. enqueueChangedReaders의 중복 순회를 잡는 시험도 필요합니다. 혼합 타입 전환의 기존 예외는 조정자 판단에 따라 03단계에서 다룹니다.

# aeb1270bc 검토

검토 대상은 620eee8a3의 packages/canard/schema-form입니다. aeb1270bc와 비교하면 엔진 아래에는 writesFromExpressions.workload.test.ts의 횟수 기대값만 바뀌었습니다. 아래 경로의 기준은 src/core/engine/processes/calculate/processes/settle입니다.

## 번호의 수명과 제거된 검사 (코드 판독)

- utils/instances/retireItem.ts:21–47에서 템플릿 지역 번호와 중첩 배열, 루트를 공유하는 재귀 속성까지 순회합니다. live를 끄고 solved를 지우며 ended에 추가합니다. pending과 배열의 overlong은 즉시 삭제합니다. 외부 독자 등록은 toggleReader로 해제합니다.
- 제거는 removeItem의 splice, trimItems의 pop, retireUnionItems의 목록 교체이며 각각 retireItem을 호출합니다. 삽입과 제거는 renumberItems로 위치를 다시 기록합니다. shiftTemplates는 다른 템플릿으로 넘어갈 때 새 인스턴스를 만들고 이전 것을 끝냅니다. restartItem과 installInitialItems가 유지하는 위치에는 같은 번호가 남습니다. listOpenRow는 대표 번호를 rows에 넣습니다. isLiveAt은 쌍을 대표하는 slot으로 위치를 읽습니다. 삽입 직후 위치가 어긋난 동안 이 둘을 호출하는 경로는 찾지 못했습니다.
- members 바깥이라도 스냅숏이 읽던 행은 alignRows와 trimItems가 한 단계 더 보관할 수 있습니다. 목록에는 그대로 있으므로 삭제된 두 검사도 통과합니다. readReach에 의한 제한은 그대로입니다. 숨은 행도 번호를 유지합니다.
- 이전 staleOccurrences의 'ended'를 쓰던 곳은 retireItem뿐입니다. 같은 시점에 새 집합에 추가하므로 이전 표시가 있으면서 새 집합에 없는 경우를 발견하지 못했습니다. 예전에는 noteStaleOccurrence가 표시를 덮거나 advanceSnapshot이 지울 수 있었습니다. live와 solved의 journalWrite 덕분에 복사 대상은 남습니다.
- commit/commit.ts에서 게시와 advanceSnapshot, settleBaseline 뒤 freeRetired가 템플릿별 범위를 돌려주고 ended를 비웁니다. instantiate는 이전 입력에서 돌려준 범위만 꺼내며 journalCall로 복구를 예약합니다. initializeOccurrences가 gen을 올리고 새 행을 초기화합니다. 종료된 범위는 같은 입력 중 다시 할당되지 않습니다.
- operate/utils/discardInput.ts에서 첫 실패는 폼을 버립니다. 시작 전 실패는 loadData와 context를 복원합니다. 시작한 입력은 rollback 후 pending과 liveCount를 복원하고 retiredNow와 rebinds를 비우며 work를 통째로 교체합니다. 덮은 스냅숏은 다시 복사합니다. 닫힌 입력은 되돌리지 않습니다. load와 하위 reset은 resetSubtree를 공유합니다. refuseCallbackWrite는 정착 중 같은 폼에 직접 보낸 쓰기를 거부합니다.

## 목록별 소비자 (코드 판독, 실행 기록은 아래에 별도로 기재)

| 목록 | 종료된 번호를 처리하는 방식 |
|---|---|
| heap, selected | heap에는 남습니다. evaluateStructure:18에서 꺼내며 건너뜁니다. proposeSelection부터 storeSelections까지 행을 끝내는 단계가 없습니다. 저장 후 별도 changes의 행은 끝날 수 있습니다. applySelection은 플래그 부착을 바꾼 뒤 live가 꺼진 필드에서 멈춥니다. |
| layoutQueue, entering | 남습니다. listLeavingPlaces는 live인 쌍이 없으면 건너뜁니다. applyLayout:31은 깊이별 복사본에서 꺼낼 때 다시 ended를 봅니다. 재귀 relive는 현재 항목, 같은 인스턴스의 자식과 쌍만 따릅니다. takeEntering은 live로 거릅니다. grantEntries가 따로 모은 entered는 이후 다시 검사하지 않습니다. |
| rows, loaded | 남습니다. divideLeaving, followLayout, grantEntries가 takeEach:18로 꺼내어 판정 함수보다 먼저 ended를 봅니다. 앞 항목을 처리하다 끝난 뒤 항목에도 적용됩니다. |
| flagQueue | 남거나 setFlagAttachment가 다시 넣을 수 있습니다. settleFlags:17이 판정 전에 거릅니다. |
| staleOccurrences, coveredEntries | 남습니다. enqueueChangedReaders:23이 둘 다 거릅니다. restoreSnapshot, advanceSnapshot 및 discardInput은 복원용으로 번호 자체가 필요합니다. |
| ruleQueue, retries, handlerQueue | 남을 수 있습니다. observeFormula가 retries에서 먼저 빼고 live가 아니면 돌아갑니다. observeHandlers는 live인 소유자의 규칙만 읽습니다. |
| reaches, overlong, insertedItem | reaches의 키는 남을 수 있습니다. queueUnreached는 live를 확인합니다. overlong은 크기로도 판단하므로 배열을 끝낼 때 즉시 삭제합니다. startInsertedItem은 번호를 지우고 현재 쌍의 live를 확인합니다. |
| publishQueue, cellQueue, rebinds, newlyRead | publishOutput은 live가 아니면 undefined로 계산합니다. flushRebinds와 settleCell은 끝난 셀도 처리할 수 있습니다. 독자를 다시 넣어도 각 독자의 단계에서 걸러집니다. newlyRead는 addRow가 스냅숏 갱신에 쓰거나 publishWave가 비웁니다. |
| arrivals, carried | listFirstLayout의 이전 점유자는 끝난 번호일 수 있습니다. readFormerLayout은 이전 스냅숏을 읽어야 합니다. shiftTemplates가 새 행으로 키를 옮깁니다. carried는 settleFlips가 살아 있는 자리로 조회하고 dropHiddenCarried와 settle이 정리합니다. |
| parked, heldRecords, writtenExtents, refusedDefaults | 자리로 조회하고 completeWave 또는 settle에서 지웁니다. refusedDefaults는 collectOutcome에서 수명이 있는 후보만 보고한 뒤 지웁니다. |
| restless, restlessHandlers, compared | 마지막 파동의 한도 보고에 쓰며 다음 파동과 정상 종료 시 비웁니다. compared는 객체 쌍을 키로 하며 번호가 없습니다. |
| pending, ruleFailures, gateFailures, selectedFailures | pending은 retireItem에서 즉시 제거합니다. 나머지는 종료 시에도 보존하며 collectFailureReports에서 출현별 주소와 원인을 수집합니다. runOperation이 다음 입력에 초기화합니다. |
| changed, buckets, childOccurrences, lastNotify | listRebuilds가 변경된 컨테이너와 조상을 모으고 rebuildOutputs가 비웁니다. listChangedLeaves와 publishValues는 게시할 변경을 봅니다. collectChanged가 lastNotify를 읽습니다. |
| flipped, committedFlips, readingCandidates, sourceTouched, previousOriginals.items | settleBaseline이 뒤집힌 번호를 보존하고 collectGateLifetimes와 collectChanged가 수명과 주소를 판정합니다. 이전 원본은 퇴장 보고용입니다. 같은 입력 안에서는 재할당되지 않습니다. |
| retiredNow, freeRanges, journalAt, journalUndo | 끝난 번호를 보유하는 것이 목적입니다. freeRetired와 instantiate, rollback이 처리합니다. journalBefore에는 이전 항목 목록도 남습니다. |
| items, instanceMap, parent, slot, extReaders, cellReaders, chain, watch | 끝난 인스턴스 내부 열은 남으며 재할당 시 초기화합니다. 바깥에 등록한 규칙은 retireItem이 해제합니다. 위치 셀은 notifyItems 이후 rebindCell이 이전 경로와 새 경로의 차이를 반영합니다. |
| injections.dirty, output, arrays, regions, applied, failures | readRootProjection은 live가 꺼진 곳에서 멈춥니다. diffInjectionLifetimes는 배열과 재귀 영역의 live를 확인합니다. appendInjectionTouches는 기록한 경로와 소유자를 쓰고, collectInjectionReports는 수명이 없으면 ref를 붙이지 않습니다. operate가 마지막에 injections를 버립니다. |
| inputReports, refusedWrites, reportSources, touchPaths | 공개 주소나 보고 종류를 담습니다. 출현 번호로 규칙을 다시 실행하지 않습니다. |

## 실패 보고에 적용한 기준 (코드 판독)

DECISIONS.md의 실패 규칙은 같은 입력에서 같은 출현이 성공하면 이전 실패를 지웁니다. 예외 호출 수와 최종 보고 수가 같아야 한다는 의미는 아닙니다. evaluate와 evaluateContractGate, evaluateGuard, setSelectedFailure에서 이를 반영합니다. 끝난 행은 다시 시도하지 않으므로 그 전의 마지막 실패가 남는 것이 맞습니다. readFailureAddress는 살아 있는 쌍이 없으면 선언 주소만 사용합니다. 커밋 본문에는 예외가 바뀐 118개 중 두 보고가 되살아난 폼의 이름이나 입력은 없습니다.


## 시험 도달 범위 (실행)

복사본에서 Vitest unit을 두 경로로 한정하고 --maxWorkers 2로 실행했습니다. 각 조회가 참인 최초의 파일 경로를 기록했습니다. 426개 중 425개가 시험을 수집했습니다. 2,477건 통과, 492건 실패, 1건 건너뜀입니다. 파일별 실패 수는 tools/engine-tests/lists/failing-tests.tsv의 unit 항목과 같았습니다. 이 비교는 개수만 대조했습니다. blueprint.branchless-differential.scaling.test.ts는 상대 경로로 이웃 패키지를 찾지 못했습니다.

| 조회 | settle 아래에서 참인 파일 수 | engine/__tests__ 아래에서 참인 파일 수 |
|---|---:|---:|
| takeEach | 5 | 7 |
| applyLayout | 4 | 7 |
| evaluateStructure | 4 | 2 |
| settleFlags | 1 | 0 |
| enqueueChangedReaders | 42 | 30 |


## 예외를 내는 행 (실행)

reports.forms.jsonl의 90개 폼, 로드 포함 135개 입력을 bdfd0aeab와 현재 코드의 공개 노드로 재생했습니다. 각 입력의 예외를 잡아 묶음을 풀고 경로와 원인을 비교했습니다. 이전에는 36개 폼의 36개 입력, 현재는 72개 폼의 72개 입력이 던졌습니다. 54개 폼은 보고가 늘고 18개는 줄었습니다. 출력 차이, 거부, 진행을 막는 오류는 없었습니다.

- 첫 번째 폼이 두 보고가 되살아나는 예입니다. x의 기본값은 5입니다. /on === 1일 때만 u가 선언되고, 두 행의 w에 `/u !== undefined && (/s).a === 1`이 있습니다. 둘째 행 d는 `/x + 1`입니다. {u:[[],{}]}에 {on:1}을 병합하면 두 구현 모두 {x:5,on:1}입니다. 이전에는 보고가 없고 현재는 /u/0/w, /u/1/w에서 각각 s가 없어 a를 읽지 못했다고 보고합니다. 행이 있을 때의 예외입니다. u가 사라진 뒤 같은 식을 평가하면 첫 항에서 false로 끝나므로 이전 실패를 지웁니다. 종료 뒤의 판정은 같은 출현의 유효한 성공으로 볼 수 없습니다. 현재 보고가 맞습니다.
- 같은 구조에서 `(/u).length > 1`은 u가 사라진 뒤에만 던집니다. 이 경우 보고가 없어야 합니다. 두 방향을 함께 고정하는 최소 보완은 wave/__tests__/endedRows.test.ts에 첫 폼의 두 경로를 기대하는 시험을 추가하는 것입니다. 커밋 작성자의 원본 폼과 동일한지까지는 확인하지 못했습니다.


## 종료 뒤에도 남는 계산식 요청 (실행, 기존 동작)

**wave/utils/install/installRequests.ts:25,44–54**의 derived는 SettlementWork 바깥에 있는 파동 안의 목록입니다. two-requests.forms.jsonl 한 건으로 재현됩니다. x가 1이고 a가 [{}]일 때 on을 1로 바꿉니다. 그때만 선언되는 배열 a의 한 행 안에 /x + 1을 요청하는 d와 e가 있습니다.

첫 요청 d가 값이 없어진 배열을 finishAtList로 정리합니다. 행과 그 안의 번호는 끝나고 overlong이 비워집니다. 뒤 요청 e는 이미 만들어져 있으므로 observeFormula의 live 검사로 막지 못합니다. installFormula 입구에서 live가 false인 e(10)에 2를 쓰려는 것을 두 버전에서 보았습니다. 현재는 ended.has(10)도 true였습니다. setLeaf까지 도달하고 종료된 번호의 solved에 값이 남습니다. 두 버전 모두 출력은 {on:1,x:1}이고 보고는 없습니다. collectOutcome:54가 살아 있지 않은 후보를 거르며 재사용 때 초기화됩니다.

이번 커밋에서 생긴 값 회귀는 아닙니다. 다만 DETAIL의 “어느 대기 목록에서도 처리되지 않습니다”를 파동 요청까지 적용한다면 빠진 곳입니다. 가장 작은 수정은 installFormula 첫 줄에서 state.work.ended.has(id)이면 돌아가는 것입니다. 규칙을 관측할 당시에는 살아 있으므로 관측과 실패 보고는 유지해야 합니다. 이 폼에서 setLeaf가 이미 끝난 번호를 받지 않는지 확인하는 시험이 필요합니다. 같은 위치에 컨테이너 계산식도 넣었으나 12개는 derivedContainer로 거부되어 그 경로는 검증하지 못했습니다.


## 새 폼의 비교와 계측 (실행)

- forms.jsonl에는 조건이 있는 목록, 튜플, 중첩 목록, 객체, 같은 위치의 타입 전환에 순서 변경, 위치 독자와 계산식을 조합한 shift 640개, 값이 없어진 배열의 두 행에 던질 수 있는 조건을 조합한 lost 720개, 혼합 타입 4개가 있습니다. 원래 모델 명령은 첫 lost의 `(/u).length > 1`에서 no host binding으로 중단했습니다. 앞 640개를 따로 답변받은 answers.jsonl은 640개 모두 일치했습니다. reports.answers.jsonl은 reports.forms.jsonl에서 .length를 제외한 72개와 two-requests.forms.jsonl을 합친 것으로 73개 모두 일치했습니다.
- forms.jsonl 전체를 bdfd0aeab와 현재 엔진으로 각각 재생했습니다. 두 버전 모두 array 거부 4개, 열린 1,360개에서 로드 포함 12,080회, 출력 차이 0개입니다. 이전에는 600개 폼의 660개 입력이 던졌고 현재는 238개 폼의 260개 입력이 던졌습니다. 424개 폼은 보고가 줄고 16개는 보고 수가 같으나 내용이 달랐습니다. 예외는 입력마다 수집해 다음 입력까지 재생했습니다. rebuildAnswerForm도 12,080회 차이 0, 예상 밖 예외 0, 거부 4개입니다.
- 같은 복사본에서 계측을 켜기 전후 공개 출력과 예외가 전부 같았습니다. 종료 번호 추가 102,392회, 같은 입력에서 중복 추가 0회, 범위 재사용 8,472회 중 ended와 충돌 0회, 커밋 시 live나 pending에 남은 종료 번호 0개였습니다. isLiveAt의 이전 위치 검사 23,544회, holdOwnRows 8,584회에서 끊어진 위치는 없었습니다. 이 중 isLiveAt에서 members 이상인 위치는 10,432회였습니다.
- 종료된 번호를 실제로 만난 횟수는 rows 2,224, loaded 48, heap 1,381, layoutQueue 입구 1,272, observeFormula 536, publishOutput 135, enqueueChangedReaders 102,392입니다. 이전 점유자로는 2,080회 만났고 arrivals 키로는 없었습니다. 종료 시점에 entering 288, newlyRead 45, restless 2,772, pending과 gateFailures 각각 352회 남았습니다. 커밋에서 gateFailures 352회는 보존됐습니다. extra.forms.jsonl에서는 selectedFailures 6회도 보존됐습니다.
- freeRetired 직전에 종료 번호가 sourceTouched 48,056, changed 3,304, lastNotify 856, committedFlips 7,266, readingCandidates 6,850회 있었습니다. 종료 뒤 installFormula가 호출되고 solved에 값이 남은 횟수는 각각 216회였습니다. 해당 번호를 가리키는 외부 독자 등록을 살아 있는 인스턴스에서 발견하지 못했습니다. 이상 수치는 각 지점에서 센 횟수이며 서로 다른 행의 수가 아닙니다.
- 실패하는 쓰기와 로드에 각각 rows를 비우는 입력과 무한히 증가하는 두 식을 함께 주었습니다. 두 번 다 버려진 work에는 이전 행 번호가 있었고, 복원된 work의 ended와 retiredNow는 비었으며 출력과 행 노드가 같은 참조였습니다. 일괄 처리에서 삭제, 한도 실패, 삽입을 차례로 실행해 번호의 세대 증가와 새 행의 조건 판정을 확인했습니다. 그 뒤 rows.resetSubtree()로 원래 값을 복원했습니다.


보고가 달랐던 forms.jsonl 440개는 모두 첫 입력 뒤 u가 없어진 경우입니다. 보고 수가 같던 예인 947행은 /u/0/w에서 z를 읽을 때 이전에는 undefined, 현재는 null이 원인입니다. 행이 끝나기 전의 null이 보존됩니다.

## 조회를 하나씩 생략한 결과 (실행)

복사본 한 곳에서 매번 원본을 복원하고 해당 has 호출 하나만 false로 바꿨습니다. 이웃 패키지에 대한 두 상대 참조를 작업 공간의 같은 파일로 지정해 누락된 scaling 파일도 통과했습니다. 이 파일도 enqueueChangedReaders에 도달하여 해당 엔진 경로의 총 파일 수는 31개입니다.

| 생략한 조회 | wave/__tests__/endedRows.test.ts의 결과 |
|---|---|
| wave/utils/entry/takeEach.ts:18 | 첫 시험이 [0,2] 대신 [0,3,4,5,2]를 받았습니다. |
| wave/utils/structure/applyLayout.ts:31 | 첫 시험에서 종료된 행의 live가 true였습니다. |
| wave/utils/structure/evaluateStructure.ts:18 | 두 번째 시험에서 u의 첫 행 w가 Active expression failed를 던졌습니다. |
| wave/utils/flags/settleFlags.ts:17 | 세 번째 시험에서 rows의 a가 visible을 읽다가 던졌습니다. |

네 번 모두 해당 파일의 다른 세 시험은 통과했습니다. 각 조회의 실패를 확인한 뒤 settle 안에서는 같은 제거를 다른 파일에 반복하지 않았습니다.

wave/utils/snapshot/enqueueChangedReaders.ts:23의 조회만 생략해 forms.jsonl을 재생하자 공개 출력과 예외는 그대로였지만 종료된 번호의 compareAddress 진입이 0회에서 108,956회로 늘었습니다. 이미 본 slot도 포함한 호출 횟수입니다. 종료된 heap 항목을 꺼낸 횟수도 1,381회에서 2,008회로 늘었습니다. 이 검사는 필요합니다. 가장 작은 시험은 행 하나를 지운 뒤 compareAddress에 이미 ended에 속한 번호가 전해지지 않았다고 확인하는 방법입니다. 조건이 실제로 다시 실행되지 않아도 중복 순회를 잡을 수 있습니다.


**시험 공백이 확인됐습니다.** enqueueChangedReaders의 조회를 생략한 채 참인 경로에 도달했던 73개 파일을 모두 다시 실행했습니다. settle 42개 파일 372건, engine/__tests__ 31개 파일 368건의 시험 이름과 상태가 기준 실행과 한 건도 달라지지 않았습니다. 후자에는 원래 실패한 52건이 포함됩니다. 이 다섯 조회 중 두 경로 어디에서도 생략을 감지하지 못한 곳은 여기뿐입니다.


추가 시험도 복사본에서 실행했습니다. 루트가 숫자 배열이고 초기값은 [1]입니다. remove(0) 직전에 호출 수를 초기화하고 compareAddress를 감싸 전체 호출이 양수이고 끝난 번호를 받은 횟수가 0인지 확인했습니다. 원본은 통과하고 조회를 생략하면 1회로 실패합니다.

## 객체와 배열이 바뀌는 경우 (실행)

**삭제된 isLiveAt 검사와 ended가 실제로 달라지는 경우가 있습니다.** mixed.forms.jsonl에서 24회였습니다. 첫 폼의 p가 {x:3}에서 [1,2]로 바뀌면 이름을 가진 x의 위치가 -1입니다. 배열의 -1에 그 자리는 없지만 x는 행으로서 끝난 적도 없습니다. 이전 검사는 여기서 false를 돌려줬습니다. 현재는 relive/isAdmitted.ts 마지막 조건이 혼합 경로의 배열에서 이름을 가진 자식을 거절합니다. 그래서 이 차이로 x가 살아나지 않습니다. holdOwnRows는 이름을 가진 자식을 받지 않습니다. 이 사례는 앞에서 기록한 1,364개와 별도로 처리 함수를 붙여 연 16개에서 찾았습니다.

**알려진 03단계 결함의 더 작은 예입니다.** minimal.forms.jsonl 5행에서 p는 객체 또는 배열이며 숫자 속성 x와 숫자 항목이 있습니다. 별도의 숫자 필드 go에 빈 주입 표를 붙입니다. 계산식도 실제 주입 쓰기도 없습니다. 초기값 {p:[1]}에 {p:{}}를 한 번 덮어쓰면 모델은 /p/x를 값 없는 필드로 열고 {}를 출력합니다. 엔진도 {}를 출력하지만 `Cannot read properties of undefined (reading 'segments')`를 던집니다. 비어 있는 배열에서 시작하면 같은 예외가 없었습니다.

스택에서 ../reflect/utils/record/patchRecordChildren.ts:40이 새 x의 위치를 찾을 때 ../reflect/utils/record/patchRecordChildren/findChildInsertion.ts:26이 binding.readings.get(ref)의 segments를 읽습니다. 이전 자식 목록에는 행이 남았지만 그 참조의 읽기는 사라져 있습니다. 배열에서 이름을 가진 자식으로 바꾸는 반영 단계에서 깨집니다. 최소화 과정 12개 중 6개가 던졌습니다. 별도 mixed 16개 중 4개는 모델과 일치하고 12개 폼 24개 입력이 던졌으며 bdfd0aeab와 현재의 출력 및 오류가 전부 같았습니다. agents-workflow/steps/03-remaining-features/KNOWN-DEFECTS.md의 mixed-name-formula와 같은 위치입니다. 조정자가 03에서 다루기로 확인하여 이번 병합의 차단 사유에서 제외했습니다. 수정하지 않았습니다.

## 수명 검증과 한계

- 같은 폼에 처리 함수가 remove(0)을 직접 보냈을 때 /rows가 refusedWrites에 한 번 기록되고 행이 남았습니다. 같은 처리 함수에서 다른 폼의 행은 삭제됐고 두 폼 모두 ended가 비었습니다. 처음에는 거부가 예외일 것으로 가정했지만 publishOutcomeReports.ts:53에서는 경고로 보냅니다. 처리 함수와 활성 조건을 같이 두면 controls.inject로 거부돼 조건을 뺀 폼으로 이 동작을 확인했습니다.
- 지정한 두 경로의 기존 중단 시험도 실행했습니다. 모든 문장 사이에 실패를 직접 삽입한 것은 아닙니다. settleBaseline이 닫은 뒤 freeRetired 내부의 메모리 부족이나 내장 자료구조 자체의 예외는 검사하지 않았습니다. 그 짧은 구간에는 사용자 함수 호출이 없습니다.
- 표의 실행 횟수가 없는 경로는 코드 판독입니다. 특히 셀 재등록과 셀 대기열, 재귀 확장, 덮어 둔 첫 배치, 처리 함수 내부 목록 각각에 끝난 번호가 남는 경우를 모두 재현하지는 못했습니다. 계측에서 보지 못한 경우를 불가능하다고 단정하지 않습니다.
- 비용은 종료 출현 수만큼 집합에 보관하고 꺼내는 항목마다 한 번 조회합니다. 이전에는 staleOccurrences가 파동마다 비워졌으므로 여러 파동에 걸쳐 행이 끝나면 커밋까지 집합을 보유하는 비용이 더 듭니다. 변경되지 않은 폼 전체를 새로 훑는 경로는 코드에서 찾지 못했습니다. 시간과 메모리 사용량을 직접 측정하지 않았습니다. 전체 시험 그룹, 화면 시험과 빌드는 실행하지 않았습니다.
- `.engine.answers.jsonl`과 `.before.answers.jsonl`은 각각 현재와 bdfd0aeab의 출력 및 예외 기록입니다. Lean 답과 구분됩니다. extra.forms.jsonl은 보조 관찰용이며 계산식 컨테이너 12개와 주입 없는 혼합형 12개가 거부되고 열린 6개 중 3개가 예외를 보고했습니다.
