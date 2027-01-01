import Checks.Blueprint.Contract.Scenario
import Checks.Blueprint.Contract.Services

namespace Checks.Blueprint.Contract.Activation

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Services Scenario
open Wave.StepWave.Tree (Addr)
local instance : DecidableEq Step := Schema.eqStep

def gates : Host := {host with active := fun d e => match e with
  | "./mode === 1" => some (fun r p =>
      (Engine.numeric Nat).take (read? r (p ++ [.key "mode"])).join == some 1)
  | "../p === undefined" => some (fun r _ => (read? r [.key "p"]).join.isNone)
  | _ => host.active d e}

def check (schema script : Data) := settled (run gates 12 6 schema script)

def joint := contract_json% r#"{
  "type":"object","properties":{"on":{},"mode":{},
    "p":{"type":"number","controls":{"active":"../on === 1"}}},
  "allOf":[{"properties":{"p":{"controls":{"active":"../mode === 1"}}}}]}"#
def toggle := contract_json% r#"{"initial":{"on":0,"mode":0,"p":4},"watch":["p"],
  "steps":[{"set":["on",1]},{"set":["mode",1]},{"set":["on",0]}]}"#
#guard check joint toggle == some [["off"],["off"],["4"],["off"]]

def conditional := contract_json% r#"{
  "type":"object","properties":{"on":{},"mode":{},"p":{"type":"number"}},
  "allOf":[{"controls":{"active":"./mode === 1"},
    "properties":{"p":{"controls":{"active":"../on === 1"}}}}]}"#
#guard check conditional (contract_json% r#"{"initial":{"on":0,"mode":0,"p":4},
  "watch":["p"],"steps":[{"set":["mode",1]},{"set":["on",1]}]}"#)
  == some [["4"],["off"],["4"]]

def linked := contract_json% r##"{
  "$defs":{"x":{"type":"number","controls":{"active":"../mode === 1"}}},
  "type":"object","properties":{"on":{},"mode":{},
    "p":{"$ref":"#/$defs/x","controls":{"active":"../on === 1"}}}}"##
def group := contract_json% r#"{
  "type":"object","properties":{"on":{},"mode":{},
    "p":{"type":"number","controls":{"active":"../on === 1"}}},
  "controls":{"fields":[{"targets":["p"],"controls":{"active":"./mode === 1"}}]}}"#
#guard check linked toggle == some [["off"],["off"],["4"],["off"]]
#guard check group toggle == check linked toggle

-- Both groups target p. The host identifies each expression by its
-- source pointer, and resolves relative reads at the owning object.
def grouped := contract_json% r#"{
  "type":"object","properties":{"on":{},"mode":{},"p":{"type":"number"}},
  "controls":{"fields":[{"targets":["p"],"controls":{"active":"./on === 1"}},
    {"targets":["p"],"controls":{"active":"./mode === 1"}}]}}"#
def bySite : Host := {gates with active := fun p e => match p,e with
  | [.key "controls",.key "fields",.index 0,.key "controls"],"./on === 1"
  | [.key "controls",.key "fields",.index 1,.key "controls"],"./mode === 1" =>
    gates.active p e
  | _,_ => none}
#guard settled (run bySite 12 6 grouped toggle) == check joint toggle

-- A direct declaration used to keep p visible even when the extra guard
-- failed. Its readable original is 4. Selection now reverses on every read.
def feedback := contract_json% r#"{
  "type":"object","properties":{"p":{"type":"number"}},
  "allOf":[{"properties":{"p":{"controls":{"active":"../p === undefined"}}}}]}"#
def input := contract_json% r#"{"p":4}"#
def script := contract_json% r#"{"initial":{"p":4},"watch":["p"],"steps":[]}"#
#guard render (run gates 2 4 feedback script) == "error boot wave limit 4"

-- The structural recurrence at the fixed original, independent of a budget.
def layout (shown : Bool) : Layout Site :=
  let base : List Site := [.direct [] [],.direct [.key "allOf",.index 0] [1,0]]
  if shown then some [([],base),([.key "p"],[.direct [.key "properties",.key "p"] [0,0],
    .direct [.key "allOf",.index 0,.key "properties",.key "p"] [1,0,0,0]])]
  else some [([],base)]

def next (x : Layout Site) : Layout Site :=
  (compile gates 2 feedback).toOption.bind fun a =>
    a.layout x (a.model.view x (some input.value))

theorem first :
    ((compile gates 2 feedback).toOption.bind fun a =>
      a.layout none (Commands.snapshot a input (some input.value))) = layout false := by
  decide +kernel

theorem flip (b : Bool) : next (layout b) = layout (!b) := by
  cases b <;> decide +kernel

def trace : Nat → Layout Site
  | 0 => layout false
  | i+1 => next (trace i)

theorem oscillation (n : Nat) : trace (n+1) ≠ trace n := by
  have hit : ∃ b, trace n = layout b := by
    induction n with
    | zero => exact ⟨false,rfl⟩
    | succ i ih =>
      obtain ⟨b,h⟩ := ih
      exact ⟨!b,by rw [trace,h,flip]⟩
  obtain ⟨b,h⟩ := hit
  rw [trace,h,flip]
  cases b <;> decide

#print axioms first
#print axioms flip
#print axioms oscillation
end Checks.Blueprint.Contract.Activation
