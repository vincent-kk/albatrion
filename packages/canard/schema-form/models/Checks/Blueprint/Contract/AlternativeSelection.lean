import Checks.Blueprint.Contract.Alternatives

namespace Checks.Blueprint.Contract.AlternativeSelection

open Wave.StepWave Wave.StepWave.Form Wave.StepWave.Form.Fragments Scenario
open Wave.StepWave.Tree (Addr)
local instance : DecidableEq Wave.Algebra.Value.Path.Step := Schema.eqStep

-- A rank prefix moves any selected plan without changing its providers,
-- order, multiplicity or internal eligibility. Guard readings are fixed.
theorem prefixSites (test : Option Gate → Bool) (check : Site → Bool) (r : List Nat)
    (p : Parts.Part) :
    (Fragments.compile test check (Parts.under r .regular p)).sites =
      (Fragments.compile test check p).sites.map (Site.under r .regular) := by
  induction p using Part.rec
    (motive_2 := fun ps => (chain test check (Parts.blocks r .regular ps)).flatMap Effective.sites =
      ((chain test check ps).flatMap Effective.sites).map (Site.under r .regular))
    (motive_3 := fun bs => shown test (options test check (Parts.choices r bs)) =
      (shown test (options test check bs)).map (Site.under r .regular))
    (motive_4 := fun x => (Fragments.compile test check (Parts.under r .regular x.2)).sites =
      (Fragments.compile test check x.2).sites.map (Site.under r .regular))
  · rfl
  · rename_i g a b ha hb
    cases h : test g <;> simp [Parts.under,Fragments.compile,h,ha,hb]
  · rename_i ps ih; exact ih
  · rename_i bs ih; exact ih
  · rename_i bs ih; exact ih
  · rfl
  · rename_i p ps hp ih
    simp only [Parts.blocks,chain,List.flatMap_cons,List.map_append,hp,ih]
  · rfl
  · rename_i x ps hp ih
    obtain ⟨g,p⟩ := x
    change (Fragments.compile test check (Parts.under r .regular p)).sites =
      (Fragments.compile test check p).sites.map (Site.under r .regular) at hp
    unfold shown at *
    cases h : test g <;> simp [Parts.choices,options,h,List.flatMap_cons,hp,ih]
  · rename_i g p ih; exact ih

-- An open alternative cannot offer its own settings at its owner's
-- address. The chosen arm contributes exactly its original sites.
theorem separate (test : Option Gate → Bool) (check : Site → Bool) (r : List Nat)
    (ptr : Addr) (g : Option Gate) (yes no : Parts.Part) :
    (Fragments.compile test check (Parts.under r .sharedOpen
      (.allOf [.site (.direct ptr []), .cond g yes no]))).sites =
    ⟨ptr,r,.sharedOpen,none⟩ :: (Fragments.compile test check
      (if test g then yes else no)).sites.map (Site.under r .regular) := by
  cases h : test g <;>
    simp [Parts.under,Parts.blocks,Fragments.compile,chain,h,prefixSites,Site.direct,Site.under]

#print axioms prefixSites
#print axioms separate

-- These bindings cover only the predicates and the host functions below.
def validator : Validator := fun doc p =>
  match (doc.index []).lookup p with
  | some (.bool b) => some fun _ => b
  | some (.obj [("const", .num 1)]) => some fun v => (Engine.numeric Nat).take v == some 1
  | _ => none

def host := {Alternatives.bindings (contract_json% r##"{"inject":{
  "#/properties/p":[{"write":{"/out":11}}],
  "#/properties/p/oneOf/1":[{"write":{"/out":22}}],
  "#/properties/p/oneOf/1/then":[{"write":{"/out":33}}],
  "#/properties/p/oneOf/1/else":[{"write":{"/out":44}}]
}}"##) with validator := some validator}

def injections (h : Host) (branch : Data) :=
  let field := Data.obj [("type",.str "number"),("oneOf",.arr [.obj [],branch])]
  let doc := Data.obj [("type",.str "object"),("properties",.obj [("p",field),("out",.obj [])])]
  run h 40 8 doc (contract_json% r#"{
    "initial":{"p":1},"watch":["p","out"],"steps":[{"set":["p",4]}]
  }"#)

def plain := injections host (.obj [])
def inert := injections host (contract_json% r#"{"if":false}"#)
def both := contract_json% r#"{"if":{"const":1},"then":{},"else":{}}"#

-- Compare initial and subsequent requests, including intermediate waves.
#guard settled plain == some [["1","11"],["4","11"]]
#guard inert.toOption == plain.toOption
#guard (injections {host with validator := some fun _ _ => none}
  (contract_json% r#"{"if":true,"title":"inert"}"#)).toOption == plain.toOption
#guard (injections {host with validator := none} both).toOption == plain.toOption
#guard settled (injections host both) == some [["1","33"],["4","44"]]
#guard settled (injections host (contract_json% r#"{"if":false,"then":{}}"#)) ==
  some [["1","11"],["4","11"]]
#guard settled (injections host (contract_json% r#"{"if":false,"else":{}}"#)) ==
  some [["1","44"],["4","44"]]

-- A branch may be inline, referenced from either side of a sibling,
-- or nested under allOf or another choice group. Neither the sibling
-- nor a missing arm may grant settings to the enclosing branch.
def defaults (group : String) (hasThen hasElse pred plugin : Bool)
    (nest : Nat) (side : List (String × Data)) :=
  let yes := contract_json% r#"{"properties":{"p":{"default":3}}}"#
  let no := contract_json% r#"{"properties":{"p":{"default":5}}}"#
  let outside := contract_json% r#"{"p":{"default":1},"q":{"default":2}}"#
  let rule := Data.obj ([("if",.bool pred)] ++
    (if hasThen then [("then",yes)] else []) ++ (if hasElse then [("else",no)] else []))
  let ref := Data.obj [("$ref",.str "#/$defs/d")]
  let beside := fun d => match d with
    | Data.obj fields => Data.obj (side ++ fields)
    | _ => d
  let (d,entry) := match nest with
    | 0 => (Data.obj [],beside rule)
    | 1 => (rule,beside ref)
    | 2 => (beside rule,ref)
    | 3 => (rule,beside (.obj [("allOf",.arr [ref])]))
    | _ => (Data.obj [],beside (.obj [(group,.arr [rule])]))
  let doc := Data.obj [("type",.str "object"),("properties",outside),
    ("$defs",.obj [("d",d)]),(group,.arr [entry])]
  let h := {Services.host with validator := if plugin then some validator else none}
  run h 40 8 doc (contract_json% r#"{"initial":{},"steps":[],"watch":["p","q"]}"#)

def variants : List (List (String × Data)) :=
  [[], [("type",.str "object")], [("title",.str "title"),("description",.str "d")],
   [("required",.arr [.str "z"])],[("properties",contract_json% r#"{"z":{}}"#)],
   [("properties",contract_json% r#"{"q":{"default":8},"p":{"default":9}}"#)]]

#eval show IO Unit from do
  let mut count := 0
  let pairs := [(true,true),(true,false),(false,true),(false,false)]
  for group in ["oneOf","anyOf"] do
    for (t,e) in pairs do
      for (pred,plugin) in pairs do
        let p := if plugin && pred && t then "3" else if plugin && !pred && e then "5" else "1"
        for nest in [:5] do
          for (side,i) in variants.zipIdx do
            let table := defaults group t e pred plugin nest side
            unless settled table == some [[p,"2"]] do
              throw (IO.userError s!"{group} then={t} else={e} if={pred} plugin={plugin} nest={nest} side={i} expected={p}\n{render table}")
            count := count + 1
  IO.println s!"Passed {count} combinations of selectors and siblings."

-- The same item plan is used at both addresses. The chosen guard
-- supplies x even though the surrounding open row already declares x.
def rows := run (Alternatives.bindings (.obj [])) 40 8
  (contract_json% r##"{
    "$defs":{"row":{"type":"object","properties":{"a":{},"kind":{},"x":{"default":1}},
      "allOf":[{"controls":{"active":"./a === 1"},"properties":{"x":{"default":3}}}],
      "controls":{"discriminator":"kind"},
      "anyOf":[{"properties":{"kind":{"const":2},"x":{"default":5}}}]}},
    "type":"array","oneOf":[{"items":{"$ref":"#/$defs/row"}}]
  }"##) (contract_json% r#"{
    "initial":[{"a":1},{"kind":2}],"watch":[[0,"x"],[1,"x"]],"steps":[]
  }"#)

#guard settled rows == some [["3","5"]]
#eval IO.println (render inert)
#eval IO.println (render (injections host both))
#eval IO.println (render rows)

end Checks.Blueprint.Contract.AlternativeSelection
