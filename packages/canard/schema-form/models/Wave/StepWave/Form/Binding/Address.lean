import Wave.Schema.Graph.Pointer
import Wave.StepWave.Form.Program

namespace Wave.StepWave.Form.Address

open Wave.Algebra.Value.Path Wave.StepWave.Tree
open Wave.Schema.Graph

-- Internal identifiers only. Indices use least significant bit first.
def bits (n : Nat) : List Char :=
  if n = 0 then [] else (if n % 2 = 0 then '0' else '1') :: bits (n / 2)
termination_by n

def number : List Char → Nat
  | [] => 0
  | c :: cs => (if c = '0' then 0 else 1) + 2 * number cs

theorem index (n : Nat) : number (bits n) = n := by
  rw [bits]
  split
  · subst n; rfl
  · rw [number,index (n / 2)]
    split <;> simp <;> omega
termination_by n

def token : Step → String
  | .key k => String.ofList ('k' :: k.toList)
  | .index i => String.ofList ('i' :: bits i)

def step (s : String) : Step :=
  match s.toList with
  | 'k' :: cs => .key (String.ofList cs)
  | 'i' :: cs => .index (number cs)
  | _ => .key ""

theorem segment (s : Step) : step (token s) = s := by
  cases s <;> simp [step,token,index]

def key (p : Addr) := String.ofList ('#' :: Pointer.render (p.map token))

def addr (k : String) := ((Pointer.parse k).getD []).map step

theorem roundtrip (p : Addr) : addr (key p) = p := by
  unfold addr key
  rw [Pointer.roundtrip]
  simp [List.map_map,Function.comp_def,segment]

theorem distinct (p q : Addr) : key p = key q ↔ p = q := by
  exact ⟨fun h => by simpa [roundtrip] using congrArg addr h,congrArg key⟩

#print axioms index
#print axioms segment
#print axioms roundtrip
#print axioms distinct
end Wave.StepWave.Form.Address
