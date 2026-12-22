import Checks.Scenes.Integrated.RecursiveGate
import Checks.Recurrence.Integrated.Prefix
import Checks.Recurrence.Integrated.Changing.Search

open Wave.StepWave

namespace Checks.Scenes.RecursiveGate.Unified

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema Wave.Schema.Controls
open Wave.Recurrence.Settlement Checks.Recurrence Wave.StepWave.Integrated

-- Encode only the on fields along the single chain. The key is a
-- depth code, independent of any external path syntax.
def key (n : Nat) : String := String.ofList (List.replicate n 'n')

theorem unique (d i : Nat) : key d = key i ↔ d = i := by
  constructor
  · intro eq
    simpa [key] using congrArg (fun s => s.toList.length) eq
  · exact congrArg key

def spec (n : Nat) : Spec Nat Nat Empty Empty where
  keys := (List.range (n+1)).map key
  initialRule _ := Checks.Schema.Field.numeric
  resolve f := ((List.range (n+1)).takeWhile fun d => match f (key d) with
    | some (.number v) => v == 1
    | _ => false).length
  rule _ _ := Checks.Schema.Field.numeric
  live _ _ := true
  fallback _ _ := one
  formula _ _ := none
  expr _ i := nomatch i
  handler _ _ := none
  body _ i := nomatch i

abbrev Full := State Nat Nat Empty Empty

theorem active_iff (n d : Nat) :
    active (spec n) n (key d) = true ↔ d ≤ n := by
  simp [active, spec, unique, Nat.lt_succ_iff]

theorem quiet (s : Full) : proposal (spec s.shape) s = s.raw := by
  apply silent
  · funext k
    cases s.lastF k with
    | none => unfold seenF formula; split <;> rfl
    | some x => exact nomatch x.1
  · funext k
    cases s.lastH k with
    | none => unfold seenH handler; split <;> rfl
    | some x => exact nomatch x.1

def opened := Changing.start spec (spec 0) Object.empty
def stopped := Changing.start spec (spec 0) (Object.empty.write (key 0) (some (.number 0)))

theorem stops : Changing.step spec stopped = stopped := by
  rw [Changing.fixed]
  exact (fixed_iff _ _ (Changing.start_covered spec (spec 0)
    (Object.empty.write (key 0) (some (.number 0)))).1).mpr ⟨rfl, by
      funext k
      unfold seenF formula
      split <;> rfl, by
      funext k
      unfold seenH handler
      split <;> rfl⟩

theorem select (s : Full)
    (filled : ∀ d, s.raw.read (key d) = if d ≤ s.shape then one else none) :
    (Changing.step spec s).shape = s.shape + 1 := by
  rw [Changing.choice, wave, quiet]
  simp only [finish, AfterWrite.Mask.self]
  have yes (d : Nat) (h : d ∈ List.range (s.shape+1)) :
      read (spec s.shape) s.shape s.raw (key d) = one := by
    have le := Nat.le_of_lt_succ (List.mem_range.mp h)
    rw [Integrated.read, (active_iff _ _).mpr le, filled, ite_eq_left le]
    rfl
  let test := fun d => match read (spec s.shape) s.shape s.raw (key d) with
    | some (.number v) => v == 1
    | _ => false
  have all (xs : List Nat) (mem : ∀ d ∈ xs, d ∈ List.range (s.shape+1)) :
      xs.takeWhile test = xs := by
    induction xs with
    | nil => rfl
    | cons d ds ih =>
      have ok : test d = true := by
        unfold test
        rw [yes d (mem _ (.head _))]
        rfl
      simp [ok, ih (fun i h => mem i (.tail d h))]
  change ((List.range (s.shape+1)).takeWhile test).length = _
  rw [all _ (fun _ h => h), List.length_range]

theorem supply (s : Full)
    (filled : ∀ d, s.raw.read (key d) = if d ≤ s.shape then one else none) (d : Nat) :
    (Changing.step spec s).raw.read (key d) =
      if d ≤ s.shape+1 then one else none := by
  let y := (wave (spec s.shape) s).shape
  have next : y = s.shape+1 := select s filled
  let both := Changing.scope spec s.shape y
  have old : active both s.shape (key d) = true ↔ d ≤ s.shape := by
    rw [Changing.left, active_iff]
  have now : active both y (key d) = true ↔ d ≤ s.shape+1 := by
    rw [Changing.right, active_iff, next]
  change (finish both s (proposal (spec s.shape) s)).raw.read (key d) = _
  rw [quiet]
  by_cases was : d ≤ s.shape
  · rw [continuing _ _ _ _ (old.mpr was), AfterWrite.Mask.self, filled,
      ite_eq_left was, ite_eq_left (by omega)]
  have hidden := Bool.eq_false_iff.mpr (mt old.mp was)
  by_cases appears : d ≤ s.shape+1
  · have fresh := now.mpr appears
    rw [entering _ _ _ _ hidden fresh, ite_eq_left appears]
    change (grant both s y (key d) <|> _) = one
    rw [grant, hidden, fresh, filled, ite_eq_right was]
    rfl
  · rw [frozen _ _ _ _ hidden (Bool.eq_false_iff.mpr (mt now.mp appears)), filled,
      ite_eq_right was, ite_eq_right appears]

theorem states (n : Nat) :
    let s := Changing.trace spec opened n
    s.shape = n ∧ ∀ d, s.raw.read (key d) = if d ≤ n then one else none := by
  induction n with
  | zero =>
    refine ⟨rfl, ?_⟩
    intro d
    cases d with
    | zero => rfl
    | succ d =>
      change (external (spec 0) _ _ _ 0 _ _).raw.read (key (d+1)) = _
      simp [external, replace_at, spec, unique]
  | succ n ih =>
    let s := Changing.trace spec opened n
    have filled (d : Nat) : s.raw.read (key d) = if d ≤ s.shape then one else none := by
      rw [ih.1]
      exact ih.2 d
    exact ⟨(select s filled).trans (congrArg Nat.succ ih.1), fun d => by
      rw [Changing.trace, supply s filled, ih.1]⟩

theorem agreement (n d : Nat) :
    let s := Changing.trace spec opened n
    active (spec s.shape) s.shape (key d) = shown (chain n) d ∧
    s.raw.read (key d) = (read? (chain (n+1)) (path d ++ [.key "on"])).join := by
  intro s
  constructor
  · rw [(states n).1, Bool.eq_iff_iff, active_iff]
    simp [shown, rows]
  · rw [(states n).2, at_depth]
    simp [Nat.lt_succ_iff]

theorem growth :
    Diverges (Changing.trace spec opened) ∧
      ∀ i j, i < j → Changing.trace spec opened i ≠ Changing.trace spec opened j := by
  have diff (i j : Nat) (lt : i < j) (eq : Changing.trace spec opened i =
      Changing.trace spec opened j) : False := by
    have h := congrArg Memory.shape eq
    rw [(states i).1, (states j).1] at h
    omega
  exact ⟨fun n => Ne.symm (diff n _ (by omega)), diff⟩

theorem budgets (b : Nat) :
    Changing.searchFrom spec opened [] b = none ∧
    Changing.searchFrom spec stopped [] b = some stopped := by
  constructor
  · exact (Changing.all_budgets _ _ _ (Changing.start_covered spec (spec 0) Object.empty)).mpr
      growth.1 b
  · have ok := Changing.start_covered spec (spec 0) (Object.empty.write (key 0) (some (.number 0)))
    have yes : Changing.check spec (stopped, []) = true :=
      (Changing.exact_check _ _ _ ok).mpr stops
    unfold Changing.searchFrom
    rw [Bounded.search.eq_def, ite_eq_left yes]
    rfl

#print axioms budgets
#print axioms supply
#print axioms states
#print axioms agreement
#print axioms growth
#print axioms unique
#print axioms active_iff
#print axioms quiet
#print axioms stops
#print axioms select

-- Cache current keys when printing. The old keys remain old for
-- the whole step, and no step is added by this refresh.
private def cached : Nat → Full
  | 0 => opened
  | n+1 =>
    let next := Changing.step spec (cached n)
    cachedRun (spec next.shape) next 0

theorem cached_eq (n : Nat) : cached n = Changing.trace spec opened n := by
  induction n with
  | zero => rfl
  | succ n ih => simp only [cached, cachedRun_eq, run, ih, Changing.trace]

#print axioms cached_eq

#eval IO.println <| Id.run do
  let row := fun xs => "| " ++ String.intercalate " | " xs ++ " |"
  let head := ["wave", "old active rows", "integrated active rows",
    "old last on", "integrated last on", "A next depth", "B next depth"]
  let mut lines := [row head, row (head.map fun _ => "---")]
  for n in [:4] do
    let s := cached n
    let old := (List.range (n+2)).filter (shown (chain n))
    let new := (spec s.shape).keys.filter (active (spec s.shape) s.shape)
    let v := RecursiveGate.number ((read? (chain (n+1)) (path n ++ [.key "on"])).join)
    let w := Integrated.number (spec s.shape) s (key n)
    let showN := fun a : Option Nat => (a.map toString).getD "undefined"
    lines := lines ++ [row [toString n, toString old.length, toString new.length,
      showN v, showN w, toString (Changing.step spec s).shape,
      toString (Changing.step spec stopped).shape]]
  return String.intercalate "\n" lines

end Checks.Scenes.RecursiveGate.Unified
