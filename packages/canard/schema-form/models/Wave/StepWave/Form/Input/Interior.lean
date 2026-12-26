import Wave.StepWave.Form.Input.Calculation
import Wave.Algebra.Value.Protection.Routes

namespace Wave.StepWave.Form.Origin
open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Activity.Extras.Nested (Names Data attach)

variable {N : Type}
open Wave.Algebra.Value.Protection

-- Descend through the actual finite value. The key cover is the same
-- one the host uses to observe opaque objects. No schema depth cutoff.
def marked (keys : List String) (m : Mask) : Value N → Bool
  | .object ⟨d,f⟩ => m [] || keys.any (fun k => if h : d.has k then
      marked keys (fun p => m (.key k :: p)) (f k h) else false)
  | .array ⟨n,d,f⟩ => m [] || (List.finRange n).any (fun i => if h : d.has i then
      marked keys (fun p => m (.index i.val :: p)) (f i h) else false)
  | _ => m []

def route (keys : List String) (r : Raw N) (m : Mask) : Mask :=
  fun p => (read? r p).join.any (marked keys (fun q => m (p ++ q)))

-- Include the path to a claim, but lock only the labels actually marked.
def preserve (keys : List String) (r proposal : Raw N) (m : Mask) :=
  let claim := mix (route keys r m) r none
  fill (Routes.adapt m claim proposal) proposal

namespace Batch
local instance : DecidableEq Step := Schema.eqStep

variable (names : Names) (ps : List Addr)

-- All owners use the same snapshot. Empty positions stay empty.
def gather (r : Raw N) (xs : Data N) :=
  ps.foldl (fun root p =>
    let v := (read? r p).join
    if v.isSome then write root p (attach names xs p v) else root) r

def scatter (r : Raw N) (xs : Data N) :=
  ps.foldl (fun d p => Partition.replace names p d.1 d.2 (read? r p).join) (r,xs)

def protect (keys : List String) (mark : Mask) (old : Raw N) (xs : Data N)
    (tree : Raw N) (ys : Data N) : Raw N × Data N :=
  let lock := fun q => mark q && ps.any (fun p => decide (p <+: q))
  let r := preserve keys (gather names ps old xs) (gather names ps tree ys) lock
  scatter names ps r ys

end Batch
end Wave.StepWave.Form.Origin
