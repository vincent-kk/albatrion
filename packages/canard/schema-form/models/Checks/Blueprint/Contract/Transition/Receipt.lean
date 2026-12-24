import Checks.Blueprint.Contract.Transition.WriteLaws
import Checks.Blueprint.Contract.ObjectInput

namespace Checks.Blueprint.Contract.Transition
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Integrated (Channel)
open Wave.StepWave.Form.Schema (pathsOf atSite)

variable {N D I J : Type} {C : Channel N}

open NestedEdit (recipients receive)
open Wave.StepWave.Form.Origin (SupplyPair)

theorem visited (y x : Layout D) (p : Addr) :
    (p ∈ recipients y x ↔ p ∈ pathsOf y ∨ p ∈ pathsOf x) := by
  simp [recipients]

theorem firstSupply (a : Program N D I J C) (y x : Layout D) (old v : Raw N)
    (data : SupplyPair N) (p : Addr) (o : Object String (Value N))
    (fresh : ∀ obj, (read? old p).join ≠ some (.object obj))
    (given : (read? v p).join = some (.object o))
    (route : Partition.inside (Supply.reserved
      (if (atSite x p).isSome then x else y) a) [] p = true) :
    receive a y x old v data p = Partition.put (Supply.reserved
      (if (atSite x p).isSome then x else y) a) data (p,some (.object o)) := by
  rw [Partition.field _ _ _ _ _ route]
  simp only [receive,given]

open ArrayInput

theorem movedOwner (p tail : Addr) (a : Rows Nat) (op : Method Nat) (j : Nat)
    (live : j < (rows a op).length) (old fresh : Extras) :
    let q := p ++ .index j :: tail
    let d := shift p (origins a (.method op)) old fresh
    (d q,d.slot q) = match prior a.length op j with
      | some i => let r := p ++ .index i :: tail; (old r,old.slot r)
      | none => (fresh q,fresh.slot q) := by
  cases h : prior a.length op j <;> simp [shift,source,below_row,origins,live,h]

-- Replacing an array inside an object and replacing it directly both
-- drop every old owner below that array, even at the same length.
theorem replacedOwner (ps : List Addr) (p tail : Addr) (mem : p ∈ ps)
    (j : Nat) (old fresh : Extras) :
    let q := p ++ .index j :: tail
    let direct := shift p (fun _ => none) old fresh
    let nested := ObjectInput.overlay ps old fresh
    (direct q,direct.slot q) = (nested q,nested.slot q) := by
  obtain ⟨a,b⟩ := ObjectInput.replaced ps p (.index j :: tail) mem old fresh
  simp [shift,source,below_row,a,b]

#print axioms visited
#print axioms firstSupply
#print axioms movedOwner
#print axioms replacedOwner
end Checks.Blueprint.Contract.Transition
