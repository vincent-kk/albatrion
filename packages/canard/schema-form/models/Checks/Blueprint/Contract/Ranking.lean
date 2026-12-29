import Checks.Blueprint.Contract.Services
import Checks.Blueprint.Contract.Scenario

namespace Checks.Blueprint.Contract.Ranking
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr)
local instance : DecidableEq Step := Schema.eqStep

-- A trailing reference returns to the root. Even after two such edges,
-- collecting the target fragment before the referring site is out of rank.
def recursive := contract_json% r##"{
  "type":["array","number"],"items":{"$ref":"#","default":3},
  "allOf":[{"default":2}]}"##

def ranks := do
  let a ← (compile Services.host 4 recursive).toOption
  let unordered := {a.graph with rank := none}
  let path : Addr := [.index 0,.index 0]
  let root := some (contract_json% "[[[]]]").value
  let xs ← Schema.atSite (unordered.table root a.fuel) path
  let ys ← Schema.atSite (a.graph.table root a.fuel) path
  return (xs.map Site.rank,ys.map Site.rank)

theorem counterexample :
    ranks = some ([[0,0,0,0],[0,0,0,0,1,0],[0,0,0,0]],
                  [[0,0,0,0],[0,0,0,0],[0,0,0,0,1,0]]) := by decide +kernel

def doc := contract_json% r#"{
  "type":"object","properties":{
    "a":{"type":"number"},"b":{"type":"number"},"saved":{"type":"number"}},
  "allOf":[{"properties":{"a":{"type":"number"}}}]}"#
def input := contract_json% r#"{
  "initial":{"a":1,"b":2},"watch":["a","b","saved"],"steps":[]}"#

def host : Host := {Services.host with
  permits := fun _ _ _ => true
  inject := fun d => match d with
    | [.key "properties",.key "a"] => some fun _ _ _ =>
        [(Address.key [.key "saved"],some (.number 9))]
    | [.key "properties",.key "b"] |
      [.key "allOf",.index 0,.key "properties",.key "a"] =>
        some fun _ v _ => [(Address.key [.key "saved"],v.map Value.number)]
    | _ => none}

-- Only the last handler at a contributes. Its rank follows b even though
-- the original a edge precedes b. A stale first handler would also write 9.
def result := Scenario.run host 4 4 doc input
#eval IO.println (Scenario.render result)
#guard Scenario.settled result == some [["1","2","1"]]
#guard (result.toOption.bind fun table => table[2]?) ==
  some ["boot","0","1","2","undefined","-","#/saved=2, #/saved=1","false"]

def mixed := contract_json% r##"{
  "$defs":{"xy":{"properties":{"x":{},"y":{}}}},
  "allOf":[{"$ref":"#/$defs/xy","properties":{"z":{}}}]}"##

theorem names :
    ((compile Services.host 4 mixed).toOption.map fun a =>
      a.graph.names (a.graph.sites none [])) = some ["x","z","y"] := by decide +kernel

def owner := contract_json% r#"{
  "type":"object","properties":{"a":{"type":"number","default":3},"b":{"type":"number"}},
  "controls":{"fields":[{"targets":["a","b"],"controls":{"default":2}}]}}"#
#guard Scenario.settled (Scenario.run Services.host 3 4 owner
  (contract_json% r#"{"initial":{},"watch":["a","b"],"steps":[]}"#)) == some [["3","2"]]

-- Different child indices must not reverse two equally ranked owners.
def tiedOwners := contract_json% r##"{
  "$defs":{"base":{"type":"object","properties":{"x":{},"p":{"type":"number"}},
    "controls":{"fields":{"p":{"default":2}}}}},
  "$ref":"#/$defs/base","properties":{"p":{"type":"number"}},
  "controls":{"fields":{"p":{"default":3}}}}"##
def tiedResult := Scenario.run Services.host 3 4 tiedOwners
  (contract_json% r#"{"initial":{},"watch":["p"],"steps":[]}"#)
#eval IO.println (Scenario.render tiedResult)
#guard Scenario.settled tiedResult == some [["3"]]

-- A referenced fragment wins the formula independently of the direct
-- default. Only the host binding of the selected expression is used.
def formulas := contract_json% r##"{
  "$defs":{"amount":{"allOf":[{"controls":{"derived":"../source * 2"}}]}},
  "type":"object","properties":{
    "source":{"type":"number"},"price":{"type":"number"},
    "p":{"$ref":"#/$defs/amount","type":"number","default":8,
      "controls":{"derived":"../price"}}}}"##
def formulaResult := Scenario.run Services.host 4 4 formulas
  (contract_json% r#"{"initial":{"source":2,"price":7},"watch":["source","price","p"],
    "steps":[{"set":["source",3]}]}"#)
#eval IO.println (Scenario.render formulaResult)
#guard Scenario.settled formulaResult == some [["2","7","8"],["3","7","6"]]

#print axioms names

-- Nested positions are numeric. Equal keys preserve layout order.
theorem rows :
    let entry := fun (k : String) (n : Nat) (r : List Nat) =>
      ([Step.index 1,.index n,.key k],[Site.direct [] r])
    sourceOrder (fun _ => true) (some [entry "a" 10 [1],entry "a" 2 [1],
      entry "b" 2 [1],entry "c" 10 [0]]) =
    [[.index 1,.index 10,.key "c"],[.index 1,.index 2,.key "a"],
      [.index 1,.index 2,.key "b"],[.index 1,.index 10,.key "a"]] := by decide +kernel

#print axioms counterexample
#print axioms rows

-- The tags locate the data edges. Only fragment indices need to agree.
theorem dataIndices (p q : Addr) (xs ys : List (Nat × Nat))
    (tags : xs.map Prod.fst = ys.map Prod.fst)
    (fragments : xs.filter (fun e => e.1 != 0) = ys.filter (fun e => e.1 != 0)) :
    (Site.direct p (xs.flatMap fun (k,i) => [k,i])).precedence =
    (Site.direct q (ys.flatMap fun (k,i) => [k,i])).precedence := by
  induction xs generalizing ys with
  | nil => cases ys <;> simp_all [Site.direct,Site.precedence]
  | cons x xs ih =>
    obtain ⟨k,i⟩ := x
    cases ys with
    | nil => simp at tags
    | cons y ys =>
      obtain ⟨l,j⟩ := y
      simp only [List.map_cons,List.cons.injEq] at tags
      obtain ⟨rfl,tags⟩ := tags
      by_cases data : k = 0
      · simp [data] at fragments
        simpa [Site.direct,Site.precedence,Site.precedence.pairs,data] using ih ys tags fragments
      · simp [data] at fragments
        simpa [Site.direct,Site.precedence,Site.precedence.pairs,fragments.1] using ih ys tags fragments.2

private theorem appendData (i : Nat) : ∀ (r : List Nat),
    (Site.precedence.pairs r).length % 2 = 0 →
    Site.precedence.pairs (r ++ [0,i]) = Site.precedence.pairs r ++ [0,0]
  | [], _ => rfl
  | [_], h => by simp [Site.precedence.pairs] at h
  | k :: j :: r, h => by
    simp only [Site.precedence.pairs,List.length_cons] at h
    simp only [List.cons_append,Site.precedence.pairs,appendData i r (by omega)]

-- One complete path suffices since the two precedence keys are equal.
theorem childPrecedence (b : Blueprint) (plans : Parts.Plans)
    (check : Wave.StepWave.Tree.Raw Nat → Addr → Site → Bool) (a c : Site)
    (tie : a.precedence = c.precedence) (paired : a.precedence.length % 2 = 0) :
    let g := Parts.graph b plans check
    (∀ x ∈ g.properties a, ∀ y ∈ g.properties c, x.2.precedence = y.2.precedence) ∧
    (∀ i j, ∀ x ∈ g.items a i, ∀ y ∈ g.items c j, x.precedence = y.precedence) := by
  have edge (p q : Addr) (i j : Nat) :
      (a.child p i).precedence = (c.child q j).precedence := by
    have other := paired
    rw [tie] at other
    unfold Site.precedence at *
    simp only [Site.child]
    rw [appendData i _ paired,appendData j _ other,tie]
  constructor
  · intro x hx y hy
    obtain ⟨_,_,rfl⟩ := List.mem_map.mp hx
    obtain ⟨_,_,rfl⟩ := List.mem_map.mp hy
    exact edge _ _ _ _
  · intro i j x hx y hy
    obtain ⟨_,_,hx⟩ := List.mem_flatMap.mp hx
    obtain ⟨_,_,hy⟩ := List.mem_flatMap.mp hy
    obtain ⟨_,_,rfl⟩ := List.mem_map.mp hx
    obtain ⟨_,_,rfl⟩ := List.mem_map.mp hy
    exact edge _ _ _ _

-- An ordered pair of contributors survives arrangement, including ties.
theorem arrangeStable {N D : Type} (g : Schema N D) (ds : List D) (a b : D)
    (before : [a,b].Sublist ds)
    (ordered : ∀ rank, g.rank = some rank → rank a ≤ rank b) :
    [a,b].Sublist (g.arrange ds) := by
  unfold Schema.arrange
  cases h : g.rank with
  | none => exact before
  | some rank =>
    simp only [Schema.ranked_eq]
    refine List.pair_sublist_mergeSort ?_ ?_ ?_ before
    · intro x y z xy yz
      exact decide_eq_true (List.le_trans (of_decide_eq_true xy) (of_decide_eq_true yz))
    · intro x y
      simpa using List.le_total (rank x) (rank y)
    · exact decide_eq_true (ordered rank h)

#print axioms dataIndices
#print axioms appendData
#print axioms childPrecedence
#print axioms arrangeStable

-- Legacy schemas have one rank for both uses. Ignoring position for both
-- uses instead loses the interleaving of children from two owners.
#guard (do
  let a ← (compile Services.host 4 mixed).toOption
  let old := {a.graph with position := none, rank := some Site.rank}
  let tied := {a.graph with position := none}
  return (old.names (old.sites none []),tied.names (tied.sites none []))) ==
  some (["x","z","y"],["x","y","z"])

-- On an incomplete path the appended index would occupy a tag slot.
#guard (Site.direct [] ([1] ++ [0,0])).precedence != (Site.direct [] ([1] ++ [0,1])).precedence

-- A row of the first property fires before the next property.
#guard (do
  let a ← (compile Services.host 4 (contract_json% r#"{"type":"object","properties":{
    "rows":{"type":"array","items":{"type":"number"}},"b":{"type":"number"}}}"#)).toOption
  let x ← a.graph.table (some (contract_json% r#"{"rows":[1],"b":2}"#).value) 4
  return (sourceOrder (fun _ => true) (some x)).map pointer) ==
  some ["#","#/rows","#/rows/0","#/b"]

def direct := contract_json% r##"{
  "$defs":{"D":{"type":"object","properties":{
    "n":{"type":"number"},"m":{"type":"number","default":2}}}},
  "type":"object","properties":{"p":{"$ref":"#/$defs/D","properties":{
    "m":{"type":"number","default":3}}}}}"##

def watchM := contract_json% r#"{"initial":{},"watch":[["p","m"]],"steps":[]}"#
def directResult := Scenario.run Services.host 5 4 direct
  (contract_json% r#"{"initial":{},"watch":[[],"p",["p","n"],["p","m"]],"steps":[]}"#)
#eval IO.println (Scenario.render directResult)
#guard Scenario.settled directResult == some [["object","object","undefined","3"]]

-- Both owners start at p. The target contributes m before the referring site.
#guard (do
  let a ← (compile Services.host 5 direct).toOption
  let root := some (contract_json% "{}").value
  let owners := a.graph.sites root [.key "p"]
  let ms := (a.graph.targets owners (.key "m")).flatMap (a.graph.expand root [.key "p",.key "m"])
  return (owners.map Site.precedence,ms.map Site.rank,ms.map Site.precedence,
    (a.graph.arrange ms).map (fun d => pointer d.ptr))) ==
  some ([[0,0],[0,0]],[[0,0,0,1],[0,0,0,0]],[[0,0,0,0],[0,0,0,0]],
    ["#/$defs/D/properties/m","#/properties/p/properties/m"])

def onlyM := contract_json% r##"{
  "$defs":{"D":{"type":"object","properties":{"m":{"type":"number","default":2}}}},
  "type":"object","properties":{"p":{"$ref":"#/$defs/D","properties":{
    "m":{"type":"number","default":3}}}}}"##
def firstM := contract_json% r##"{
  "$defs":{"D":{"type":"object","properties":{
    "m":{"type":"number","default":2},"n":{"type":"number"}}}},
  "type":"object","properties":{"p":{"$ref":"#/$defs/D","properties":{
    "m":{"type":"number","default":3}}}}}"##
#guard Scenario.settled (Scenario.run Services.host 5 4 onlyM watchM) == some [["3"]]
#guard Scenario.settled (Scenario.run Services.host 5 4 firstM watchM) == some [["3"]]

def deeper := contract_json% r##"{
  "$defs":{"D":{"type":"object","properties":{"n":{"type":"number"},
    "o":{"type":"object","properties":{"m":{"type":"number","default":2}}}}}},
  "type":"object","properties":{"p":{"$ref":"#/$defs/D","properties":{
    "o":{"type":"object","properties":{"m":{"type":"number","default":3}}}}}}}"##
#guard Scenario.settled (Scenario.run Services.host 5 4 deeper
  (contract_json% r#"{"initial":{},"watch":[["p","o","m"]],"steps":[]}"#)) == some [["3"]]

def chain := contract_json% r##"{
  "$defs":{
    "E":{"type":"object","properties":{
      "a":{"type":"number"},"b":{"type":"number"},"m":{"type":"number","default":1}}},
    "D":{"$ref":"#/$defs/E","properties":{
      "n":{"type":"number"},"m":{"type":"number","default":2}}}},
  "type":"object","properties":{"p":{"$ref":"#/$defs/D","properties":{
    "m":{"type":"number","default":3}}}}}"##
#guard Scenario.settled (Scenario.run Services.host 6 4 chain watchM) == some [["3"]]

def itemDefaults := contract_json% r##"{
  "$defs":{"D":{"type":"array","prefixItems":[
    {"type":"number","default":2},{"type":"number","default":2}]}},
  "type":"object","properties":{"p":{"$ref":"#/$defs/D","items":{
    "type":"number","default":3}}}}"##
def pushed := Scenario.run Services.host 5 4 itemDefaults (contract_json% r#"{
  "initial":{"p":[]},"watch":[["p",0],["p",1]],"steps":[{"push":["p"]},{"push":["p"]}]}"#)
#guard Scenario.settled pushed == some [["off","off"],["3","off"],["3","3"]]

-- Both declarations supply a formula and a handler. Check their source
-- pointers separately from the values they produce at the occurrence.
def boundDoc := contract_json% r##"{
  "$defs":{"D":{"type":"object","properties":{
    "n":{"type":"number"},"m":{"type":"number","controls":{"derived":"2"}}}}},
  "type":"object","properties":{"p":{"$ref":"#/$defs/D","properties":{
    "m":{"type":"number","controls":{"derived":"3"}}}}}}"##
def boundHost : Host := {Services.host with
  derived := fun _ s => s.toNat?.map fun n _ => ⟨[],fun _ => some n⟩
  inject := fun d => match d with
    | [.key "$defs",.key "D",.key "properties",.key "m"] => some fun _ _ _ =>
        [(Address.key [.key "p",.key "n"],some (.number 2))]
    | [.key "properties",.key "p",.key "properties",.key "m"] => some fun _ _ _ =>
        [(Address.key [.key "p",.key "n"],some (.number 3))]
    | _ => none
  permits := fun _ _ _ => true}
#guard (do
  let a ← (compile boundHost 5 boundDoc).toOption
  let x := a.graph.table (some (contract_json% "{}").value) 5
  let k := a.key [.key "p",.key "m"]
  let f ← (a.frame x).formula x k
  let h ← (a.frame x).handler x k
  return (pointer f,pointer h)) ==
  some ("#/properties/p/properties/m","#/properties/p/properties/m")
def boundResult := Scenario.run boundHost 5 4 boundDoc
  (contract_json% r#"{"initial":{},"watch":[["p","m"],["p","n"]],"steps":[]}"#)
#guard Scenario.settled boundResult == some [["3","3"]]

def samePart := contract_json% r##"{
  "$defs":{"D":{"type":"object","allOf":[{"properties":{
    "n":{"type":"number"},"m":{"type":"number","default":2}}}]}},
  "type":"object","properties":{"p":{"$ref":"#/$defs/D","allOf":[{"properties":{
    "m":{"type":"number","default":3}}}]}}}"##
#guard Scenario.settled (Scenario.run Services.host 5 4 samePart watchM) == some [["3"]]

-- Fragment order and the shorter rank of an owner control remain observable.
def targetPart := contract_json% r##"{
  "$defs":{"D":{"type":"object","allOf":[{"properties":{"m":{"type":"number","default":2}}}]}},
  "type":"object","properties":{"p":{"$ref":"#/$defs/D","properties":{
    "m":{"type":"number","default":3}}}}}"##
def laterPart := contract_json% r##"{
  "$defs":{"D":{"type":"object","allOf":[{},{"properties":{"m":{"type":"number","default":2}}}]}},
  "type":"object","properties":{"p":{"$ref":"#/$defs/D","allOf":[{"properties":{
    "m":{"type":"number","default":3}}}]}}}"##
def childSetting := contract_json% r##"{
  "$defs":{"D":{"type":"object","properties":{"m":{"type":"number","default":2}}}},
  "type":"object","properties":{"p":{"$ref":"#/$defs/D","properties":{"m":{"type":"number"}},
    "controls":{"fields":{"m":{"default":3}}}}}}"##
#guard Scenario.settled (Scenario.run Services.host 5 4 targetPart watchM) == some [["2"]]
#guard Scenario.settled (Scenario.run Services.host 5 4 laterPart watchM) == some [["2"]]
#guard Scenario.settled (Scenario.run Services.host 5 4 childSetting watchM) == some [["2"]]

-- Inserting x before o must not move a direct setting past a nested fragment.
#guard Scenario.settled (Scenario.run Services.host 14 6 (contract_json% r##"{
  "$defs":{"D":{"type":"object","properties":{"o":{"type":"object",
    "allOf":[{"properties":{"m":{"type":"number","default":2}}}]}}}},
  "type":"object","properties":{"p":{"$ref":"#/$defs/D","properties":{"x":{"type":"number"},
    "o":{"type":"object","properties":{"m":{"type":"number","default":3}}}}}}}"##)
  (contract_json% r#"{"initial":{},"watch":[["p","o","m"]],"steps":[]}"#)) == some [["2"]]

-- The two winning handlers share a position. Listing b first via E would
-- reverse their writes and leave saved equal to 1.
private def tiedSources := Scenario.run {Services.host with
  permits := fun _ _ _ => true
  inject := fun d => match d with
    | [.key "$defs",.key "D",.key "properties",.key "a"]
    | [.key "properties",.key "p",.key "properties",.key "b"] =>
      some fun _ v _ => [(Address.key [.key "saved"],v.map Value.number)]
    | _ => none} 14 6 (contract_json% r##"{
  "$defs":{
    "E":{"type":"object","properties":{"u":{},"v":{},"b":{"type":"number"}}},
    "D":{"$ref":"#/$defs/E","properties":{"z":{},"a":{"type":"number"}}}},
  "type":"object","properties":{"saved":{"type":"number"},
    "p":{"$ref":"#/$defs/D","properties":{"y":{},"b":{"type":"number"}}}}}"##)
  (contract_json% r#"{"initial":{"p":{"a":1,"b":2}},"watch":["saved"],"steps":[]}"#)
#guard (tiedSources.toOption.bind fun table => table[2]?) ==
  some ["boot","0","undefined","-","#/saved=1, #/saved=2","false"]
#guard Scenario.settled tiedSources == some [["2"]]
end Checks.Blueprint.Contract.Ranking
