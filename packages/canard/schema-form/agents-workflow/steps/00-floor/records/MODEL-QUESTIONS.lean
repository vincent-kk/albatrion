-- Runs every scene quoted in MODEL-QUESTIONS.md against the model as it stands.
-- `permits` is always true here, so every calculated write reaches its target.
import Checks.Blueprint.Contract.Scenario
import Checks.Blueprint.Contract.Services

open Checks.Blueprint.Contract Checks.Blueprint.Contract.Services Checks.Blueprint.Contract.Scenario
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr)
local instance : DecidableEq Step := Schema.eqStep

def key (name : String) := Address.key [.key name]
def rootIs (k : String) (n : Nat) : Gate := fun r _ => (Engine.numeric Nat).take (read? r [.key k]).join == some n
def hostIs (k : String) (n : Nat) : Gate := fun r p => (Engine.numeric Nat).take (read? r (p ++ [.key k])).join == some n
def absent (k : String) : Gate := fun r p => (((sibling p k).bind fun q => (read? r q).join)).isNone
def H : Host := {host with
  derived := fun d s => match s with
    | "../x" => some (unary "x" id)
    | "../y" => some (unary "y" id)
    | "../x + 1" => some (unary "x" (· + 1))
    | "../y + 1" => some (unary "y" (· + 1))
    | _ => host.derived d s
  active := fun d s => match s with
    | "/on === 1" => some (rootIs "on" 1)
    | "./mode === 1" => some (hostIs "mode" 1)
    | "../a === undefined" => some (absent "a")
    | "../b === undefined" => some (absent "b")
    | "../s === ''" => some (fun r p => match (sibling p "s").bind fun q => (read? r q).join with | some (.string "") => true | _ => false)
    | "../s === undefined" => some (absent "s")
    | "../p === undefined" => some (absent "p")
    | _ => host.active d s
  permits := fun _ _ _ => true}

def V : Host := {H with validator := some (fun _ _ => some (fun r => match r with
  | some (.object o) => (o.read "s").isSome
  | _ => false))}

-- An exhausted run renders only its error, so print a finite prefix of its waves.
def prefixRows (a : Model) (watch : List Addr) (label : String) (s : State) : Nat → Nat → Table
  | _,0 => []
  | i,n+1 => Scenario.row Scenario.showValue a watch label i s (a.stable s (a.frame s.1.1.shape).keys) :: prefixRows a watch label (a.wave s) (i+1) n
def bootPrefix (h : Host) (doc init : Data) (ws : List Data) (n : Nat) : Result Table := do
  let a ← compile h 12 doc
  let watch ← ws.mapM Commands.path
  let some s := Commands.start a init | throw "structure"
  return prefixRows a watch "boot" s 0 n
def stepPrefix (h : Host) (doc init : Data) (mode : String) (d : Data) (ws : List Data) (n : Nat) : Result Table := do
  let a ← compile h 12 doc
  let watch ← ws.mapM Commands.path
  let (t,_) ← Scenario.settle Scenario.showValue a 6 watch "boot" (Commands.start a init) []
  let (start,_) ← Commands.submit a t doc init mode d
  let some s := start | throw "structure"
  return prefixRows a watch mode s 0 n

/-! ## 1. Exhausted wave budget -/

def limit1 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","properties":{"a":{"type":"number","controls":{"active":"../b === undefined"}},"b":{"type":"number","controls":{"active":"../a === undefined"}}}}"##)
  (contract_json% r##"{"initial":{"a":1,"b":2},"watch":["a","b"],"steps":[]}"##)
#eval IO.println ("@@limit1\n" ++ Scenario.render limit1)

def limit2 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","properties":{"x":{"type":"number","controls":{"derived":"../y"}},"y":{"type":"number","controls":{"derived":"../x"}},"memo":{"type":"number"}}}"##)
  (contract_json% r##"{"initial":{"x":1,"y":1,"memo":0},"watch":["x","y","memo"],"steps":[{"merge":{"x":3,"y":4,"memo":9}}]}"##)
#eval IO.println ("@@limit2\n" ++ Scenario.render limit2)

def limit3 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","properties":{"x":{"type":"number","controls":{"derived":"../y + 1"}},"y":{"type":"number","controls":{"derived":"../x + 1"}},"memo":{"type":"number"}}}"##)
  (contract_json% r##"{"initial":{"x":1,"y":1,"memo":0},"watch":["x","y","memo"],"steps":[{"merge":{"x":5,"memo":9}}]}"##)
#eval IO.println ("@@limit3\n" ++ Scenario.render limit3)

def limit4 := Scenario.run {H with inject := fun d => if d == [.key "properties",.key "a"] then some (fun _ v _ => match v with | some 0 => [] | some n => [(key "a",some (.number (n+1)))] | none => []) else none} 12 6
  (contract_json% r##"{"type":"object","properties":{"a":{"type":"number"},"memo":{"type":"number"}}}"##)
  (contract_json% r##"{"initial":{"a":0,"memo":0},"watch":["a","memo"],"steps":[{"merge":{"a":1,"memo":9}}]}"##)
#eval IO.println ("@@limit4\n" ++ Scenario.render limit4)

#eval IO.println ("@@limit1 prefix\n" ++ Scenario.render (bootPrefix H
  (contract_json% r##"{"type":"object","properties":{"a":{"type":"number","controls":{"active":"../b === undefined"}},"b":{"type":"number","controls":{"active":"../a === undefined"}}}}"##)
  (contract_json% r##"{"a":1,"b":2}"##) [.str "a",.str "b"] 4))
#eval IO.println ("@@limit2 prefix\n" ++ Scenario.render (stepPrefix H
  (contract_json% r##"{"type":"object","properties":{"x":{"type":"number","controls":{"derived":"../y"}},"y":{"type":"number","controls":{"derived":"../x"}},"memo":{"type":"number"}}}"##)
  (contract_json% r##"{"x":1,"y":1,"memo":0}"##) "merge" (contract_json% r##"{"x":3,"y":4,"memo":9}"##)
  [.str "x",.str "y",.str "memo"] 4))
#eval IO.println ("@@limit3 prefix\n" ++ Scenario.render (stepPrefix H
  (contract_json% r##"{"type":"object","properties":{"x":{"type":"number","controls":{"derived":"../y + 1"}},"y":{"type":"number","controls":{"derived":"../x + 1"}},"memo":{"type":"number"}}}"##)
  (contract_json% r##"{"x":1,"y":1,"memo":0}"##) "merge" (contract_json% r##"{"x":5,"memo":9}"##)
  [.str "x",.str "y",.str "memo"] 4))
#eval IO.println ("@@limit4 prefix\n" ++ Scenario.render (stepPrefix {H with inject := fun d => if d == [.key "properties",.key "a"] then some (fun _ v _ => match v with | some 0 => [] | some n => [(key "a",some (.number (n+1)))] | none => []) else none}
  (contract_json% r##"{"type":"object","properties":{"a":{"type":"number"},"memo":{"type":"number"}}}"##)
  (contract_json% r##"{"a":0,"memo":0}"##) "merge" (contract_json% r##"{"a":1,"memo":9}"##)
  [.str "a",.str "memo"] 4))

/-! ## 2. Writes to a hidden field -/

def hidden1 := Scenario.run {H with inject := fun d => if d == [.key "properties",.key "zip"] then some (fun _ v _ => match v with | some 2 => [(key "bonus",some (.number 8))] | _ => []) else none} 12 6
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"zip":{"type":"number"},"bonus":{"type":"number","default":5,"controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":0},"watch":["on","zip","bonus"],"steps":[{"set":["zip",2]},{"set":["on",1]}]}"##)
#eval IO.println ("@@hidden1\n" ++ Scenario.render hidden1)

def hidden2 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"zip":{"type":"number"},"bonus":{"type":"number","default":5,"controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":0},"watch":["on","zip","bonus"],"steps":[{"merge":{"bonus":8}},{"set":["on",1]}]}"##)
#eval IO.println ("@@hidden2\n" ++ Scenario.render hidden2)

def hidden3 := Scenario.run {H with inject := fun d => if d == [.key "properties",.key "zip"] then some (fun _ v _ => match v with | some 2 => [(key "bonus",some (.number 8))] | _ => []) else none} 12 6
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"zip":{"type":"number"},"bonus":{"type":"number","default":5,"controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"bonus":7},"watch":["on","zip","bonus"],"steps":[{"set":["on",0]},{"set":["zip",2]},{"set":["on",1]}]}"##)
#eval IO.println ("@@hidden3\n" ++ Scenario.render hidden3)

def hidden4 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"zip":{"type":"number"},"bonus":{"type":"number","default":5,"controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"bonus":7},"watch":["on","zip","bonus"],"steps":[{"set":["on",0]},{"merge":{"bonus":8}},{"set":["on",1]}]}"##)
#eval IO.println ("@@hidden4\n" ++ Scenario.render hidden4)

def hidden5 := Scenario.run {H with inject := fun d => if d == [.key "properties",.key "zip"] then some (fun _ v _ => match v with | some 2 => [(key "p",some (contract_json% r#"{"k":8}"#).value)] | _ => []) else none} 12 6
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"zip":{"type":"number"},"p":{"type":"object","properties":{"k":{"type":"number","default":5,"controls":{"active":"/on === 1"}}}}}}"##)
  (contract_json% r##"{"initial":{"on":0,"p":{}},"watch":["on","zip",["p","k"]],"steps":[{"set":["zip",2]},{"set":["on",1]}]}"##)
#eval IO.println ("@@hidden5\n" ++ Scenario.render hidden5)

def hidden6 := Scenario.run {H with inject := fun d => if d == [.key "properties",.key "zip"] then some (fun _ v _ => match v with | some 2 => [(key "bonus",some (.number 8)),(key "zip",some (.number 3))] | some 3 => [(key "on",some (.number 1))] | _ => []) else none} 12 6
  (contract_json% r##"{"type":"object","properties":{"zip":{"type":"number"},"on":{"type":"number"},"bonus":{"type":"number","default":5,"controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":0},"watch":["on","zip","bonus"],"steps":[{"set":["zip",2]}]}"##)
#eval IO.println ("@@hidden6\n" ++ Scenario.render hidden6)

def hidden7 := Scenario.run {H with inject := fun d => if d == [.key "properties",.key "on"] then some (fun _ v _ => match v with | some 0 => [(key "p",none)] | _ => []) else none} 12 6
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"p":{"type":"number","default":5,"controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"p":7},"watch":["on","p"],"steps":[{"set":["on",0]},{"set":["on",1]}]}"##)
#eval IO.println ("@@hidden7\n" ++ Scenario.render hidden7)

/-! ## 3. Several active controls on one field -/

def active1 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"mode":{"type":"number"},"p":{"type":"number","controls":{"active":"../on === 1"}}},"allOf":[{"properties":{"p":{"type":"number","controls":{"active":"../mode === 1"}}}}]}"##)
  (contract_json% r##"{"initial":{"on":0,"mode":0,"p":4},"watch":["on","mode","p"],"steps":[{"set":["on",1]},{"set":["mode",1]},{"set":["on",0]}]}"##)
#eval IO.println ("@@active1\n" ++ Scenario.render active1)

def active2 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"p":{"type":"number","controls":{"active":"../on === 1"}}},"allOf":[{"properties":{"p":{"type":"number","default":3}}}]}"##)
  (contract_json% r##"{"initial":{"on":0},"watch":["on","p"],"steps":[{"set":["on",1]}]}"##)
#eval IO.println ("@@active2\n" ++ Scenario.render active2)

def active3 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"mode":{"type":"number"},"p":{"type":"number"}},"allOf":[{"controls":{"active":"./mode === 1"},"properties":{"p":{"type":"number","controls":{"active":"../on === 1"}}}}]}"##)
  (contract_json% r##"{"initial":{"on":0,"mode":0,"p":4},"watch":["on","mode","p"],"steps":[{"set":["mode",1]},{"set":["on",1]}]}"##)
#eval IO.println ("@@active3\n" ++ Scenario.render active3)

def active4 := Scenario.run H 12 6
  (contract_json% r##"{"$defs":{"x":{"type":"number","controls":{"active":"../mode === 1"}}},"type":"object","properties":{"on":{"type":"number"},"mode":{"type":"number"},"p":{"$ref":"#/$defs/x","controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"mode":0,"p":4},"watch":["on","mode","p"],"steps":[{"set":["mode",1]}]}"##)
#eval IO.println ("@@active4\n" ++ Scenario.render active4)

def active5 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"mode":{"type":"number"},"p":{"type":"number","controls":{"active":"../on === 1"}}},"controls":{"fields":{"p":{"active":"./mode === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"mode":0,"p":4},"watch":["on","mode","p"],"steps":[{"set":["mode",1]}]}"##)
#eval IO.println ("@@active5\n" ++ Scenario.render active5)

/-! ## 4. Fragment order -/

def rank1 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","controls":{"discriminator":"kind"},"oneOf":[{"properties":{"kind":{"type":"number","const":0},"p":{"type":"number","default":4}}}],"allOf":[{"properties":{"p":{"type":"number","default":3}}}],"properties":{"p":{"type":"number"}}}"##)
  (contract_json% r##"{"initial":{"kind":0},"watch":["p"],"steps":[]}"##)
#eval IO.println ("@@rank1\n" ++ Scenario.render rank1)

def rank2 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","controls":{"discriminator":"kind"},"properties":{"p":{"type":"number"}},"allOf":[{"properties":{"p":{"type":"number","default":3}}}],"oneOf":[{"properties":{"kind":{"type":"number","const":0},"p":{"type":"number","default":4}}}]}"##)
  (contract_json% r##"{"initial":{"kind":0},"watch":["p"],"steps":[]}"##)
#eval IO.println ("@@rank2\n" ++ Scenario.render rank2)

def rank3 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","controls":{"discriminator":"kind"},"properties":{"p":{"type":"number"}},"anyOf":[{"properties":{"kind":{"type":"number","const":0},"p":{"type":"number","default":6}}}],"oneOf":[{"properties":{"kind":{"type":"number","const":0},"p":{"type":"number","default":4}}}]}"##)
  (contract_json% r##"{"initial":{"kind":0},"watch":["p"],"steps":[]}"##)
#eval IO.println ("@@rank3\n" ++ Scenario.render rank3)

def rank4 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","properties":{"p":{"type":"number","default":1,"allOf":[{"default":5}]}},"allOf":[{"properties":{"p":{"type":"number","default":2}}}]}"##)
  (contract_json% r##"{"initial":{},"watch":["p"],"steps":[]}"##)
#eval IO.println ("@@rank4\n" ++ Scenario.render rank4)

def rank5 := Scenario.run H 12 6
  (contract_json% r##"{"$defs":{"x":{"type":"number","default":2}},"type":"object","properties":{"p":{"$ref":"#/$defs/x","default":3}}}"##)
  (contract_json% r##"{"initial":{},"watch":["p"],"steps":[]}"##)
#eval IO.println ("@@rank5\n" ++ Scenario.render rank5)

def rank6 := Scenario.run H 12 6
  (contract_json% r##"{"$defs":{"x":{"type":"number","allOf":[{"default":2}]}},"type":"object","properties":{"p":{"$ref":"#/$defs/x","default":3}}}"##)
  (contract_json% r##"{"initial":{},"watch":["p"],"steps":[]}"##)
#eval IO.println ("@@rank6\n" ++ Scenario.render rank6)

/-! ## 5. Empty strings and containers -/

def empty1 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","properties":{"s":{"type":"string"},"shown":{"type":"number","default":7,"controls":{"active":"../s === ''"}},"gone":{"type":"number","default":9,"controls":{"active":"../s === undefined"}}}}"##)
  (contract_json% r##"{"initial":{"s":"a"},"watch":["s","shown","gone"],"steps":[{"set":["s",""]}]}"##)
#eval IO.println ("@@empty1\n" ++ Scenario.render empty1)

def empty2 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","properties":{"p":{"type":"object","properties":{"x":{"type":"string"}}},"none":{"type":"number","default":9,"controls":{"active":"../p === undefined"}}}}"##)
  (contract_json% r##"{"initial":{"p":{"x":"a"}},"watch":[["p","x"],"none"],"steps":[{"set":[["p","x"],""]}]}"##)
#eval IO.println ("@@empty2\n" ++ Scenario.render empty2)

def empty3 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","properties":{"s":{"type":"string","default":"D"},"gone":{"type":"number","default":9,"controls":{"active":"../s === undefined"}}}}"##)
  (contract_json% r##"{"initial":{"s":""},"watch":["s","gone"],"steps":[]}"##)
#eval IO.println ("@@empty3\n" ++ Scenario.render empty3)

def empty4 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"string"}}}}"##)
  (contract_json% r##"{"initial":{"rows":["a",""]},"watch":[["rows",0],["rows",1]],"steps":[{"set":[["rows",0],""]}]}"##)
#eval IO.println ("@@empty4\n" ++ Scenario.render empty4)

def empty5 := Scenario.run H 12 6
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"s":{"type":"string","default":"D","controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"s":"a"},"watch":["on","s"],"steps":[{"set":["s",""]},{"set":["on",0]},{"set":["on",1]}]}"##)
#eval IO.println ("@@empty5\n" ++ Scenario.render empty5)

def empty6 := Scenario.run V 12 6
  (contract_json% r##"{"type":"object","properties":{"s":{"type":"string"}},"if":{"required":["s"]},"then":{"properties":{"q":{"type":"number","default":1}}},"else":{"properties":{"r":{"type":"number","default":2}}}}"##)
  (contract_json% r##"{"initial":{"s":"a"},"watch":["s","q","r"],"steps":[{"set":["s",""]}]}"##)
#eval IO.println ("@@empty6\n" ++ Scenario.render empty6)
