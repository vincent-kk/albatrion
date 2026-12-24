import Checks.Blueprint.Contract.ArrayInput

namespace Checks.Blueprint.Contract.ObjectInput

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
open Schema (namesAt depthOf pathsOf atSite)
open ArrayInput (Extras)
local instance : DecidableEq Step := Schema.eqStep

-- Topmost replacements have disjoint object paths. A nested array inside
-- a replaced row starts with that row, not with another input transition.
def roots (nodes : List (Addr × Data)) : List Addr :=
  nodes.filterMap fun (p,d) => match d with
    | .arr _ => if (NestedEdit.keys p).isSome then some p else none
    | _ => none

def owned (ps : List Addr) (q : Addr) := ps.any fun p => decide (p <+: q)

def overlay (ps : List Addr) (other fresh : Extras) : Extras where
  keys q := if owned ps q then fresh q else other q
  slot q := if owned ps q then fresh.slot q else other.slot q

theorem replaced (ps : List Addr) (p tail : Addr) (mem : p ∈ ps) (other fresh : Extras) :
    overlay ps other fresh (p ++ tail) = fresh (p ++ tail) ∧
    (overlay ps other fresh).slot (p ++ tail) = fresh.slot (p ++ tail) := by
  have yes : owned ps (p ++ tail) = true :=
    List.any_eq_true.mpr ⟨p,mem,decide_eq_true ⟨tail,rfl⟩⟩
  simp [overlay,yes]

#print axioms replaced

-- All arrays and all ordinary keys use one proposal and one resolution.
-- Only an actual field can restart. An extra array stays with its owner.
def submit (c : Compiled) (t : State) (cmd : Engine.Command Nat)
    (input : Data) (ps : List Addr) :=
  let a := c.program
  let y := t.1.1.shape
  let v := Form.apply t.1.1.root [] (ObjectEdit.edit cmd.1 cmd.2)
  -- The previous layout supplies live declarations. Read missing
  -- unconditional edges only where the command supplied a value.
  let more := ArrayInput.payload c.first y [] ((atSite y []).getD []) input.value
  let look := y.map (· ++ more)
  let active := ps.filter fun p => (atSite y p).isSome
  let before := overlay (ps.filter fun p => (atSite look p).isSome)
    (NestedEdit.preview cmd (namesAt look) t.2)
    (Partition.extra (Supply.reserved look a) v)
  let previous := a.attached before
  let x := Tree.resolve previous look v
  let targets := ps.filter fun p => (atSite y p).isSome || (atSite x p).isSome
  let hidden := active.filter fun p => (atSite x p).isNone
  let prior := Supply.reserved y a
  let after := Supply.reserved x a
  let depth := max (depthOf y) (depthOf x)
  let outside := fun z => { namesAt z with
    slot := fun q i => !targets.contains q && (namesAt z).slot q i }
  -- Prepare the same entering owners as a direct object edit. Only
  -- explicitly replaced arrays require separate row preparation.
  let base := NestedEdit.incoming cmd a t x v
  let fallback := fun q => Partition.strip after q (a.fallback x q)
  let ordinary := NestedOriginal.assemble (outside y) (outside x) (a.rule x) fallback
    (Supply.keyNames x) depth [] base.1 v
  -- The parent already passed through Lifecycle.update. Only its rows
  -- restart, including when the new array has exactly the old length.
  let fresh := Supply.assemble x (a.rule x) (a.fallback x) depth
  let data := targets.foldl (fun r p =>
    match (read? ordinary p).join with
    | some (.array rows) =>
      let items := rows.items.zipIdx.map fun (raw,j) =>
        let q := p ++ [.index j]
        if (atSite x q).isSome then fresh q none raw else raw
      write r p (some (.array (Wave.Algebra.Array.ofItems items)))
    | _ => r) ordinary
  let root := targets.foldl (fun r p =>
    let split := if (atSite x p).isSome then after else prior
    write r p (Partition.strip split p (read? data p).join)) data
  let owners := Partition.owned root base.2
  let combined := overlay targets owners
    (overlay hidden (Partition.extra after data) (Partition.extra prior data))
  -- Replaced arrays have no prior row owners. Expose their literal
  -- payload if an enclosing object changes representation on this edit.
  let kept := y.map (·.filter fun entry => !targets.any fun p =>
    (ArrayInput.below p entry.1).isSome)
  -- Reconstruct through the same paths used to split the input. The
  -- temporary layout for condition reads has no ownership history.
  let source := overlay targets (NestedEdit.preview cmd (namesAt kept) t.2)
    (Partition.extra (namesAt kept) v)
  let survives := fun q => !owned targets q && Frozen.present t.1.1.root q
  let out := a.rehome kept x survives (v,source) (root,combined)
  let rest := Activity.Extras.Nested.prune (namesAt x) out.2
  let past := ((pathsOf y).filter fun q => !targets.any fun p =>
    (ArrayInput.below p q).isSome).map a.key
  let m := a.attached rest
  let origin := fun k => if past.contains k then some k else none
  ((captureFrom m (a.entrySource kept source x v) (Tree.transfer m x out.1 previous t.1.1 origin),rest),past)

theorem ready (c : Compiled) (t : State) (cmd : Engine.Command Nat)
    (input : Data) (ps : List Addr)
    (ok : (submit c t cmd input ps).1.1.1.shape.isSome = true) :
    Checked.ready c.program (submit c t cmd input ps).1 (submit c t cmd input ps).2 := by
  refine ⟨?_,captureAligned _ _ _ (Tree.transferred _ _ _ _ _ _),Activity.Extras.Nested.prune_twice _ _,ok⟩
  intro k outside
  let past := (submit c t cmd input ps).2
  have no : past.contains k = false := by simpa [past] using outside
  let origin := fun j => if past.contains j then some j else none
  change (origin k).bind t.1.1.lastF = none ∧ (origin k).bind t.1.1.lastH = none
  simp only [origin,no,Bool.false_eq_true,ite_false]
  exact ⟨rfl,rfl⟩

#print axioms ready
end Checks.Blueprint.Contract.ObjectInput
