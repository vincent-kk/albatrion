import AutomatonModel.Engine.Facets
import Init.Data.Rat

namespace AutomatonModel.Schema
open Engine

inductive ValueToken where
  | leaf (value : Reading)
  | property (key : String)
  | beginObject | endObject | beginArray | endArray | cyclic
  deriving DecidableEq, Repr

/-- Object order does not enter a literal comparison. Array order does. -/
def literalTokens (tree : Tree) : List ValueToken :=
  match tree with
  | .leaf value => [.leaf value]
  | .cyclic => [.cyclic]
  | .arr items => .beginArray :: (items.flatMap literalTokens) ++ [.endArray]
  | .obj entries =>
    let fields := entries.map fun entry => (entry.1, literalTokens entry.2)
    let ordered := fields.mergeSort (fun a b => a.1 ≤ b.1)
    .beginObject :: (ordered.flatMap fun (key, tokens) => .property key :: tokens) ++ [.endObject]
termination_by sizeOf tree
decreasing_by
  · decreasing_tactic
  · rename_i member
    obtain ⟨name, value⟩ := entry
    have smaller := List.sizeOf_lt_of_mem member
    simp only [Prod.mk.sizeOf_spec] at smaller
    simp only [Tree.obj.sizeOf_spec]
    omega

def literalEq (a b : Tree) : Bool := literalTokens a == literalTokens b

inductive SizeKeyword where
  | length | items | properties
  deriving DecidableEq, Repr

inductive Constraint where
  | minimum (value : Rat) | maximum (value : Rat)
  | exclusiveMinimum (value : Rat) | exclusiveMaximum (value : Rat)
  | legacyExclusiveMinimum (value : Bool) | legacyExclusiveMaximum (value : Bool)
  | minSize (kind : SizeKeyword) (value : Nat) | maxSize (kind : SizeKeyword) (value : Nat)
  | multipleOf (value : Rat)
  | enum (values : List Tree) | const (value : Tree)
  | required (keys : List String) | readOnly (value : Bool) | pattern (source : String)
  deriving Repr

private def numeric : Tree → Option Rat
  | .leaf (some (.num n)) => some (Rat.ofInt n)
  | _ => none

private def extent : SizeKeyword → Tree → Option Nat
  | .length, .leaf (some (.str s)) => some s.length
  | .items, .arr items => some items.length
  | .properties, .obj fields => some fields.length
  | _, _ => none

/-- Acceptance for constraints with numeric or set meaning in this stage. -/
def Constraint.accepts (c : Constraint) (value : Tree) : Bool :=
  match c with
  | .minimum n => (numeric value).all (n ≤ ·)
  | .maximum n => (numeric value).all (· ≤ n)
  | .exclusiveMinimum n => (numeric value).all (n < ·)
  | .exclusiveMaximum n => (numeric value).all (· < n)
  | .minSize key n => (extent key value).all (n ≤ ·)
  | .maxSize key n => (extent key value).all (· ≤ n)
  | .multipleOf n => (numeric value).all (fun v => 0 < n && (v / n).isInt)
  | .enum xs => xs.any (literalEq value)
  | .const x => literalEq value x
  | _ => true

def Constraint.legacyClauses (constraints : List Constraint) : List (List Constraint) :=
  let lower := constraints.find? fun c => match c with | .minimum _ => true | _ => false
  let upper := constraints.find? fun c => match c with | .maximum _ => true | _ => false
  constraints.filterMap fun clause => match clause with
    | .legacyExclusiveMinimum _ => lower.map fun bound => [bound, clause]
    | .legacyExclusiveMaximum _ => upper.map fun bound => [bound, clause]
    | _ => none


private def acceptsPair (value : Tree) : List Constraint → Bool
  | [.minimum bound, .legacyExclusiveMinimum true] => (Constraint.exclusiveMinimum bound).accepts value
  | [.maximum bound, .legacyExclusiveMaximum true] => (Constraint.exclusiveMaximum bound).accepts value
  | pair => pair.all (·.accepts value)

structure Conjunction where
  clauses : List Constraint := []
  paired : List (List Constraint) := []
  deriving Repr

/-- A legacy boolean bound stays with the numeric bound from the same declaration. -/
def Conjunction.single (clauses : List Constraint) : Conjunction :=
  ⟨clauses, Constraint.legacyClauses clauses⟩

def Conjunction.conjoin (a b : Conjunction) : Conjunction :=
  ⟨a.clauses ++ b.clauses, a.paired ++ b.paired⟩

def Conjunction.accepts (group : Conjunction) (value : Tree) : Bool :=
  group.clauses.all (·.accepts value) && group.paired.all (acceptsPair value)

theorem Conjunction.conjoin_assoc (a b c : Conjunction) :
    (a.conjoin b).conjoin c = a.conjoin (b.conjoin c) := by
  simp [Conjunction.conjoin, List.append_assoc]

theorem Conjunction.accepts_member (group : Conjunction) (value : Tree) (member : Constraint)
    (accepted : group.accepts value = true) (present : member ∈ group.clauses) :
    member.accepts value = true :=
  List.all_eq_true.mp (Bool.and_eq_true_iff.mp accepted).1 member present

theorem Conjunction.accepts_conjoin (a b : Conjunction) (value : Tree) :
    (a.conjoin b).accepts value = (a.accepts value && b.accepts value) := by
  simp [Conjunction.conjoin, Conjunction.accepts, Bool.and_assoc, Bool.and_left_comm]

theorem Conjunction.accepts_paired_minimum (group : Conjunction) (value : Tree) (bound : Rat)
    (accepted : group.accepts value = true)
    (paired : [.minimum bound, .legacyExclusiveMinimum true] ∈ group.paired) :
    (Constraint.exclusiveMinimum bound).accepts value = true := by
  exact List.all_eq_true.mp (Bool.and_eq_true_iff.mp accepted).2 _ paired

structure CallbackConstraints where
  minimum : Option Rat := none
  maximum : Option Rat := none
  exclusiveMinimum : Option Rat := none
  exclusiveMaximum : Option Rat := none
  minSize : List (SizeKeyword × Nat) := []
  maxSize : List (SizeKeyword × Nat) := []
  multipleOf : Option Rat := none
  enum : Option (List Tree) := none
  const : Option Tree := none
  required : List String := []
  readOnly : Bool := false
  pattern : Option String := none
  appended : List (List Constraint) := []
  deriving Repr

private def combine (f : α → α → α) (old : Option α) (value : α) : Option α :=
  some ((old.map fun previous => f previous value).getD value)

private def bound (f : Nat → Nat → Nat) (before : List (SizeKeyword × Nat))
    (key : SizeKeyword) (value : Nat) : List (SizeKeyword × Nat) :=
  (key, ((before.lookup key).map fun old => f old value).getD value) :: before.filter (·.1 != key)

private def intersectLiterals (before : Option (List Tree)) (after : List Tree) : List Tree :=
  before.elim after (fun values => values.filter (fun v => after.any (literalEq v)))

private def multipleOfBoth (a b : Rat) : Rat :=
  Rat.divInt (Int.ofNat (Nat.lcm a.num.natAbs b.num.natAbs)) (Int.ofNat (Nat.gcd a.den b.den))

/-- MODEL.md 112. This table is the callback representation of a conjunction. -/
private def mergeConstraint (before : CallbackConstraints) : Constraint → CallbackConstraints
  | .minimum value => { before with minimum := combine max before.minimum value }
  | .maximum value => { before with maximum := combine min before.maximum value }
  | .exclusiveMinimum value => { before with exclusiveMinimum := combine max before.exclusiveMinimum value }
  | .exclusiveMaximum value => { before with exclusiveMaximum := combine min before.exclusiveMaximum value }
  | .minSize key value => { before with minSize := bound max before.minSize key value }
  | .maxSize key value => { before with maxSize := bound min before.maxSize key value }
  | .multipleOf value => { before with multipleOf := combine multipleOfBoth before.multipleOf value }
  | .enum values =>
    let literals := before.enum.or (before.const.map (fun value => [value]))
    let common := intersectLiterals literals values
    { before with enum := some common, const := before.const.filter (fun v => common.any (literalEq v)) }
  | .const value =>
    let common := intersectLiterals before.enum [value]
    let compatible := before.const.all (literalEq value) && !common.isEmpty
    { before with const := if compatible then some value else none
                  enum := if !compatible then some [] else before.enum.map (fun _ => common) }
  | .required keys => { before with required := (before.required ++ keys).eraseDups }
  | .readOnly lock => { before with readOnly := before.readOnly || lock }
  | .pattern literal =>
    if before.pattern.isNone then { before with pattern := some literal }
    else if before.pattern == some literal || before.appended.any (fun clauses =>
      clauses.any (fun c => match c with | .pattern stored => stored == literal | _ => false)) then before
    else { before with appended := before.appended ++ [[.pattern literal]] }
  | .legacyExclusiveMinimum _ | .legacyExclusiveMaximum _ => before


def Conjunction.callback (group : Conjunction) (authored : List (List Constraint) := []) : CallbackConstraints :=
  let all := group.clauses.foldl mergeConstraint {}
  { all with appended := authored ++ group.paired ++ all.appended }

theorem Conjunction.callback_grouping (a b c : Conjunction) (authored : List (List Constraint)) :
    ((a.conjoin b).conjoin c).callback authored = (a.conjoin (b.conjoin c)).callback authored := by
  rw [Conjunction.conjoin_assoc]

end AutomatonModel.Schema
