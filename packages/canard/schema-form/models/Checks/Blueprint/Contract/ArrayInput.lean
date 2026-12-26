import Checks.Blueprint.Contract.Bind

namespace Checks.Blueprint.Contract.ArrayInput

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
open Schema (namesAt depthOf pathsOf atSite)
local instance : DecidableEq Step := Schema.eqStep

-- Map only proper descendants of this array. Numeric object names
-- never match the index constructor.
def below (p q : Addr) : Option (Nat × Addr) :=
  if q.take p.length = p then
    match q.drop p.length with
    | .index i :: tail => some (i,tail)
    | _ => none
  else none

theorem below_row (p tail : Addr) (i : Nat) :
    below p (p ++ .index i :: tail) = some (i,tail) := by simp [below]

-- A method and its two extents determine every source. No parallel
-- array of identity labels needs to be materialized.
def origins (old : Rows Nat) : Edit Nat → Nat → Option Nat
  | .method op =>
    let size := (rows old op).length
    fun j => if j < size then prior old.length op j else none
  | _ => fun _ => none

theorem follows (old : Rows Nat) (op : Method Nat) (j : Nat)
    (inside : j < (rows old op).length) :
    let tags := Wave.Algebra.Array.ofItems ((List.range old.length).map some)
    (rearrange tags (fun _ => none) op).items[j]?.join = origins old (.method op) j := by
  intro tags
  rw [(labels old op j).2 inside]
  simp [origins,inside]

abbrev Links := List (String × String)

-- Every supported method moves a survivor at most one place.
-- Find the destination from the same label table, not by comparing values.
theorem nearby (n i j : Nat) (op : Method Nat) (h : prior n op j = some i) :
    j = i ∨ j + 1 = i ∨ j = i + 1 := by
  cases op <;> simp [prior] at h
  all_goals repeat split at h
  all_goals simp_all <;> omega

def destination (src : Nat → Option Nat) (i : Nat) :=
  [i,i+1,i-1].find? fun j => src j == some i

theorem inverse (i j : Nat) (op : Method Nat) (old : Rows Nat)
    (h : prior old.length op j = some i) (live : j < (rows old op).length) :
    destination (origins old (.method op)) i = some j := by
  have unique (k : Nat) (matchAt : prior old.length op k = some i) : k = j := by
    cases op <;> simp [prior] at matchAt h
    all_goals repeat split at h
    all_goals repeat split at matchAt
    all_goals simp_all <;> omega
  have test (k : Nat) : (origins old (.method op) k == some i) = decide (k = j) := by
    apply Bool.eq_iff_iff.mpr
    simp only [beq_iff_eq,decide_eq_true_eq,origins]
    split
    · exact ⟨unique k,fun e => e.symm ▸ h⟩
    · constructor <;> intro eq <;> first | contradiction | subst k; contradiction
  unfold destination
  rw [show (fun k => origins old (.method op) k == some i) = (fun k => decide (k = j))
    from funext test]
  rcases nearby _ _ _ op h with eq|eq|eq
  · subst j; simp
  · subst i; simp [List.find?,show j + 1 + 1 ≠ j by omega]
  · subst j; simp [List.find?]

def links (a : Model) (t : State) (p : Addr) (src : Nat → Option Nat) : Links :=
  (pathsOf t.1.1.shape).filterMap fun q => do
    let some (i,tail) := below p q | return (a.key q,a.key q)
    let j ← destination src i
    return (a.key (p ++ .index j :: tail),a.key q)

abbrev Extras := Wave.StepWave.Activity.Extras.Nested.Data Nat

-- Shift both kinds of nested data. The edited array itself gets
-- its new positional bindings from the same split as the new rows.
def source (p : Addr) (src : Nat → Option Nat) (q : Addr) : Option Addr :=
  match below p q with
  | none => if p <+: q then none else some q
  | some (j,tail) => (src j).map fun i => p ++ (.index i :: tail)

def shift (p : Addr) (src : Nat → Option Nat) (old fresh : Extras) : Extras :=
  { keys := fun q => match source p src q with
      | some r => old r
      | none => fresh q
    slot := fun q i =>
      match source p src q with
      | some r => old.slot r i
      | none => fresh.slot q i }

-- The array and every former object path under it have no row source.
theorem replacedOwner (p : Addr) (src : Nat → Option Nat) (old fresh : Extras) :
    shift p src old fresh p = fresh p ∧
    (shift p src old fresh).slot p = fresh.slot p := by
  simp [shift,source,below]

#print axioms replacedOwner

def atRow (x : Layout Site) (p : Addr) : Activity.Extras.Nested.Names where
  keys r := namesAt x (p ++ r)
  slot r := (namesAt x).slot (p ++ r)

-- A stored row without a current declaration is still a field original.
-- Its extras must follow the same source even in the predicate snapshot.
def frozenRow (t : State) (p : Addr) (i : Nat) :=
  !(namesAt t.1.1.shape).slot p i && (read? t.1.1.root (p ++ [.index i])).join.isSome

-- An active row uses its selected type. Otherwise consult the fixed
-- declaration at this index on the last visible array. This does not
-- activate the row, evaluate a guard or reuse a previous occupant.
def insertionRule (a : Model) (before now : Layout Site) (p : Addr) (j : Nat) :
    Option (Wave.Schema.Interpretation Nat) :=
  let q := p ++ [.index j]
  let owner := atSite now p
  if owner.isSome && (atSite now q).isSome then some (a.rule now q)
  else
    let ds := a.graph.fixedTargets (owner.getD ((atSite before p).getD [])) (.index j)
    if ds.isEmpty then none else some (Wave.Schema.Declarations.joint (a.base q) a.allows ds)

theorem hiddenInsertion (a : Model) (before now : Layout Site) (p : Addr) (j : Nat)
    (off : atSite now p = none) (ds : List Site)
    (fixed : a.graph.fixedTargets ((atSite before p).getD []) (.index j) = ds)
    (declared : ds ≠ []) :
    insertionRule a before now p j =
      some (Wave.Schema.Declarations.joint (a.base (p ++ [.index j])) a.allows ds) := by
  simp [insertionRule,off,fixed,declared]

theorem inactiveInsertion (a : Model) (before now : Layout Site) (p : Addr) (j : Nat)
    (ds : List Site) (parent : atSite now p = some ds)
    (off : atSite now (p ++ [.index j]) = none) :
    let fixed := a.graph.fixedTargets ds (.index j)
    insertionRule a before now p j = if fixed.isEmpty then none
      else some (Wave.Schema.Declarations.joint (a.base (p ++ [.index j])) a.allows fixed) := by
  simp [insertionRule,parent,off]

#print axioms inactiveInsertion
#print axioms hiddenInsertion

-- A declared destination keeps the original private. On an unassigned
-- position publish the previous field's rendering, or carry the previous
-- slot if the source was already outside the field tree.
def transport (p : Addr) (src : Nat → Option Nat) (field reserved live : Nat → Bool)
    (v : Raw Nat) (old moved : Extras) : Extras :=
  let publish := fun j => (src j).bind fun i =>
    if reserved j then none
    else if live i then (read? v (p ++ [.index j])).join else old.slot p i
  { moved with slot := fun q j =>
      if q = p && field j then publish j else moved.slot q j }

-- The published reading is independent of every private row in rs,
-- including hidden descendants at any depth.
theorem transport_read (p : Addr) (src : Nat → Option Nat)
    (field reserved live : Nat → Bool) (v : Raw Nat) (old moved : Extras)
    (names : Activity.Extras.Nested.Names) (rs : Rows Nat) (j : Fin rs.length)
    (i n : Nat) (off : names.slot p j.val = false) (keep : field j.val = true)
    (fromRow : src j.val = some i) :
    let xs := transport p src field reserved live v old moved
    (read? (Activity.Extras.Nested.view names xs p (some (.array rs)) (n+1))
      [.index j.val]).join =
      if reserved j.val then none
      else if live i then (read? v (p ++ [.index j.val])).join else old.slot p i := by
  intro xs
  rw [Activity.Extras.Nested.at_slot _ _ _ _ _ _ off]
  simp [xs,transport,fromRow,keep]

#print axioms transport_read

-- Moving into a declaration that closes on this edit freezes the
-- row under the old destination. Its descendants use the same split.
def movingNames (p : Addr) (src : Nat → Option Nat)
    (before after : Activity.Extras.Nested.Names) : Activity.Extras.Nested.Names :=
  let useOld := fun j => (src j).isSome && before.slot p j && !after.slot p j
  let owner := fun q => if (below p q).any (fun pair => useOld pair.1) then before else after
  { keys := fun q => owner q q
    slot := fun q i => if q = p && useOld i then true else (owner q).slot q i }

theorem frozenDestination (p tail : Addr) (src : Nat → Option Nat)
    (before after : Activity.Extras.Nested.Names) (j : Nat)
    (moved : (src j).isSome) (was : before.slot p j) (off : after.slot p j = false) :
    let split := movingNames p src before after
    let q := p ++ .index j :: tail
    split.slot p j = true ∧ split q = before q ∧ split.slot q = before.slot q := by
  have ne : p ++ .index j :: tail ≠ p := by
    intro eq
    have := congrArg List.length eq
    simp at this
  simp [movingNames,below_row,moved,was,off,ne]

#print axioms frozenDestination

def ordinary (a : Model) (t : State) (p : Addr) (e : Edit Nat) (src : Nat → Option Nat)
    (x : Layout Site) (v : Raw Nat) : Raw Nat × Extras :=
  let y := t.1.1.shape
  let depth := max (depthOf x) (depthOf y)
  let keys := Supply.keyNames x
  let fresh := Supply.assemble x (a.rule x) (a.fallback x) depth
  let before := Supply.reserved y a
  -- A disappearing array received the edit in the previous layout.
  -- Freeze its payload with that ownership split until it reappears.
  let after := if (atSite x p).isSome then Supply.reserved x a else before
  -- Movement precedes the choice of a new branch. A value crossing
  -- a prefix boundary in the old branch moves with the row. A new
  -- declaration at an extra position instead receives an empty input.
  -- A surviving field original can be frozen even when the current
  -- fragment has no edge. The split, not visibility, records its owner.
  let survivor := fun j => (src j).any fun i => before.slot p i || frozenRow t p i
  let reserved := fun j => before.slot p j || after.slot p j
  let field := fun j => survivor j || after.slot p j || ((src j).isSome && before.slot p j)
  let restart := fun j => !survivor j
  -- Interpret the owner before installing rows. An unreadable array can
  -- yield to an object supplied by newly active children, exactly as in
  -- an object command. Only a retained array has positions to transport.
  let outside := fun z => { namesAt z with
    slot := fun q i => q ≠ p && (namesAt z).slot q i }
  let others := NestedOriginal.assemble (outside y) (outside x)
    (a.rule x) (a.fallback x) keys depth [] t.1.1.root v
  match (read? others p).join with
  | some (.array retained) =>
    let assembled := retained.items.zipIdx.map fun (raw,j) =>
      let q := p ++ [.index j]
      if restart j then
        let incoming := match src j with
          | none => raw
          | some i =>
            if !before.slot p j && after.slot p j then raw
            else raw <|> t.2.slot p i
        let entered := if (atSite x q).isSome then fresh q none incoming else incoming
        -- A method has no source only at its insertion. Replacements
        -- and survivors never acquire a container through this rule.
        match e, src j with
        | .method _, none => Wave.Schema.Lifecycle.insertedValue
            (insertionRule a y x p j) incoming entered
        | _, _ => entered
      else
        let i := (src j).getD j
        let was := p ++ [.index i]
        -- The guard may have seen an opaque rendering of the row. A
        -- surviving field always starts from its own unmerged original.
        let incoming := (read? t.1.1.root was).join
        let selected := Wave.Schema.Lifecycle.update (a.rule x q)
          ((namesAt y).slot p i) ((namesAt x).slot p j) (a.fallback x q) incoming incoming
        let rebase := fun r => q ++ r
        NestedOriginal.assemble (atRow y was) (atRow x q)
          (a.rule x ∘ rebase) (a.fallback x ∘ rebase) keys depth [] incoming selected
    let data := write v p (some (.array (Wave.Algebra.Array.ofItems assembled)))
    let split := movingNames p src before after
    let stripped := assembled.zipIdx.map fun (raw,j) =>
      if !field j then none
      else if restart j then Partition.strip split (p ++ [.index j]) raw
      else raw
    let root := write others p (some (.array (Wave.Algebra.Array.ofItems stripped)))
    let moved := shift p (fun j => if restart j then none else src j) t.2 (Partition.extra split data)
    (root,Partition.owned root (transport p src field reserved ((namesAt y).slot p) v t.2 moved))
  | _ => (others,Partition.owned others (shift p (fun _ => none) t.2 (Partition.extra after others)))

-- A row carries its old ownership to its new index. A fresh index
-- carries no field history. The parent may itself change representation.
def relocated (y : Layout Site) (p : Addr) (src : Nat → Option Nat) :=
  y.map fun entries => entries.filterMap fun (q,ds) =>
    match below p q with
    | none => some (q,ds)
    | some (i,tail) => (destination src i).map fun j => (p ++ .index j :: tail,ds)

def carriedExtras (t : State) (p : Addr) (src : Nat → Option Nat) (v : Raw Nat) :=
  let y := relocated t.1.1.shape p src
  let fresh := Partition.extra (namesAt y) v
  let moved := shift p src t.2 fresh
  {moved with slot := fun q j =>
    if q = p then (src j).elim (fresh.slot q j) (t.2.slot p) else moved.slot q j}

def supply (a : Model) (t : State) (p : Addr) (e : Edit Nat) (src : Nat → Option Nat)
    (original : Raw Nat) (x : Layout Site) (v : Raw Nat) : Raw Nat × Extras :=
  let y := relocated t.1.1.shape p src
  let survives := fun q => (source p src q).any (Frozen.present t.1.1.root)
  a.rehome y x survives (original,carriedExtras t p src original) (ordinary a t p e src x v)

def entrySource (a : Model) (t : State) (p : Addr) (src : Nat → Option Nat)
    (x : Layout Site) (v : Raw Nat) :=
  a.entrySource (relocated t.1.1.shape p src) (carriedExtras t p src v) x v

-- Extend only the first reading, along finite paths present in new input.
-- No previous occupant, observation or field identity is fabricated.
-- First reads retain selected declarations at each prior occurrence.
-- Only absent children need an unconditional edge from the current sites.
def step (g : Schema Nat Site) (old : Layout Site) (parent : Addr × List Site) (k : Step) :=
  let q := parent.1 ++ [k]
  let ds := parent.2
  (q,if ds.isEmpty || !g.permitsStep ds k then [] else
    (atSite old q).getD (g.select none [] (g.targets ds k)))

def walk (g : Schema Nat Site) (old : Layout Site) (p route : Addr) :=
  route.foldl (step g old) (p,(atSite old p).getD [])

theorem liveStep (g : Schema Nat Site) (old : Layout Site) (p : Addr) (k : Step)
    (ds cs : List Site) (present : ds ≠ []) (allowed : g.permitsStep ds k = true)
    (live : atSite old (p ++ [k]) = some cs) :
    step g old (p,ds) k = (p ++ [k],cs) := by
  simp [step,present,allowed,live]

theorem deniedStep (g : Schema Nat Site) (old : Layout Site) (p : Addr) (k : Step)
    (ds : List Site) (blocked : g.permitsStep ds k = false) :
    (step g old (p,ds) k).2 = [] := by
  simp [step,blocked]

#print axioms liveStep
#print axioms deniedStep

def atDestination (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (j : Nat) (tail : Addr) :=
  let route := Step.index j :: tail
  let sites := (walk g old p route).2
  if sites.isEmpty then none else some (p ++ route,sites)

def missing (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (j : Nat) (tail : Addr) :=
  if (atSite old (p ++ .index j :: tail)).isSome then none
  else atDestination g old p j tail

-- The previous length does not tell whether a supplied path exists.
-- A nullable row can have a slot but no object children. Extend only
-- missing paths, leaving every existing declaration in first position.
def additions (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (items : List (Nat × Data)) :=
  items.flatMap fun (j,value) =>
    (value.index []).filterMap fun (tail,_) => missing g old p j tail

def firstLayout (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (items : List (Nat × Data)) :=
  old.map (· ++ additions g old p items)

theorem outside (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (items : List (Nat × Data)) (q : Addr) (ds : List Site)
    (h : (q,ds) ∈ additions g old p items) :
    ∃ j tail, atSite old q = none ∧ below p q = some (j,tail) ∧ (j,tail) ∈
      (items.flatMap fun (i,v) => (v.index []).map fun e => (i,e.1)) ∧
      ds ≠ [] ∧ (walk g old p (.index j :: tail)).2 = ds := by
  obtain ⟨⟨j,v⟩,mem,found⟩ := List.mem_flatMap.mp h
  obtain ⟨⟨tail,z⟩,path,hit⟩ := List.mem_filterMap.mp found
  dsimp only [missing] at hit
  split at hit
  · contradiction
  rename_i missing
  dsimp only [atDestination] at hit
  split at hit
  · contradiction
  · rename_i nonempty
    cases hit
    exact ⟨j,tail,by simpa using missing,below_row p tail j,
      List.mem_flatMap.mpr ⟨(j,v),mem,List.mem_map.mpr ⟨(tail,z),path,rfl⟩⟩,by simpa using nonempty,rfl⟩

-- A guard on an absent edge blocks that edge and the entire suffix.
-- An already selected edge is covered by liveStep.
theorem noBypass (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (items : List (Nat × Data)) (j : Nat) (tail pre post : Addr)
    (k : Step) (route : Step.index j :: tail = pre ++ k :: post) (d : Site)
    (absent : atSite old ((walk g old p pre).1 ++ [k]) = none)
    (provider : d ∈ g.targets (walk g old p pre).2 k) (blocked : g.enabled none [] d = false)
    (ds : List Site) :
    (p ++ Step.index j :: tail,ds) ∉ additions g old p items := by
  intro hit
  obtain ⟨i,q,_,eq,_,ne,path⟩ := outside g old p items _ _ hit
  rw [below_row] at eq
  cases eq
  have stop : g.select none [] (g.targets (walk g old p pre).2 k) = [] := by
    apply Classical.byContradiction
    intro live
    have yes := ((g.selected _ _ _).mp live).1 d provider
    simp [blocked] at yes
  have gone : step g old (walk g old p pre) k = ((walk g old p pre).1 ++ [k],[]) := by
    simp [step,absent,stop]
  have empty (r z : Addr) : (r.foldl (step g old) (z,[])).2 = [] := by
    induction r generalizing z with
    | nil => rfl
    | cons a r ih =>
      rw [List.foldl_cons,show step g old (z,[]) a = (z ++ [a],[]) by simp [step]]
      exact ih _
  rw [route,walk,List.foldl_append,List.foldl_cons] at path
  unfold walk at gone
  rw [gone,empty] at path
  exact ne path.symm

-- Conversely, every supplied path with a nonempty unconditional selection
-- is present on the first read. The previous layout must exist.
theorem reached (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (items : List (Nat × Data)) (j : Nat) (v node : Data) (tail : Addr)
    (ok : old.isSome = true) (mem : (j,v) ∈ items)
    (path : (tail,node) ∈ v.index [])
    (openPath : (walk g old p (.index j :: tail)).2 ≠ []) :
    (atSite (firstLayout g old p items) (p ++ .index j :: tail)).isSome = true := by
  by_cases live : (atSite old (p ++ .index j :: tail)).isSome = true
  · obtain ⟨ds,hit⟩ := Option.isSome_iff_exists.mp live
    cases old with
    | none => contradiction
    | some xs =>
      change xs.lookup (p ++ .index j :: tail) = some ds at hit
      simp [firstLayout,atSite,List.lookup_append,hit]
  let ds := (walk g old p (.index j :: tail)).2
  have hit : (p ++ .index j :: tail,ds) ∈ additions g old p items := by
    refine List.mem_flatMap.mpr ⟨(j,v),mem,?_⟩
    refine List.mem_filterMap.mpr ⟨(tail,node),path,?_⟩
    dsimp only [missing]
    rw [ite_eq_right live]
    dsimp only [atDestination]
    rw [ite_eq_right (by simpa using openPath)]
  have found (q : Addr) (xs : List (Addr × List Site)) (h : (q,ds) ∈ xs) :
      (xs.lookup q).isSome = true := by
    induction xs with
    | nil => contradiction
    | cons a rest ih =>
      rcases a with ⟨r,b⟩
      by_cases same : q = r
      · subst r; simp [List.lookup]
      · have ne : (q == r) = false := by simp [same]
        simp only [List.lookup,ne]
        exact ih (by simpa [same] using h)
  cases old with
  | none => contradiction
  | some xs => exact found _ (xs ++ _) (List.mem_append_right _ hit)

-- At a declared new slot, even arbitrary extra data cannot displace the
-- row's own proposal during the first read.
theorem readRow (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (items : List (Nat × Data)) (j : Nat) (v : Data)
    (ok : old.isSome = true) (mem : (j,v) ∈ items)
    (declared : (walk g old p [.index j]).2 ≠ [])
    (xs : Extras) (r : Raw Nat) (depth : Nat) :
    let names := namesAt (firstLayout g old p items)
    (read? (Activity.Extras.Nested.view names xs p r (depth+1)) [.index j]).join =
      Activity.Extras.Nested.view names xs (p ++ [.index j]) (read? r [.index j]).join depth := by
  intro names
  apply Activity.Extras.Nested.one
  exact reached g old p items j v v [] ok mem (by cases v <;> simp [Data.index]) declared

theorem retained (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (items : List (Nat × Data)) (q : Addr) (ds : List Site)
    (h : atSite old q = some ds) :
    atSite (firstLayout g old p items) q = some ds := by
  cases old with
  | none => contradiction
  | some xs =>
    change xs.lookup q = some ds at h
    simp [firstLayout,atSite,List.lookup_append,h]

-- A survivor contributes its paths, never its schema or observations.
-- A former scalar can leave the same missing paths as an absent row.
def carried (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (src : Nat → Option Nat) :=
  (pathsOf old).filterMap fun q => do
    let (i,tail) ← below p q
    let j := (destination src i).getD i
    if j == i then none else missing g old p j tail

theorem survivor (g : Schema Nat Site) (old : Layout Site) (p tail : Addr)
    (original : Rows Nat) (op : Method Nat) (j i : Nat) (ds : List Site)
    (fromRow : prior original.length op j = some i) (live : j < (rows original op).length)
    (moved : j ≠ i) (entry : p ++ .index i :: tail ∈ pathsOf old)
    (absent : atSite old (p ++ .index j :: tail) = none)
    (selected : atDestination g old p j tail = some (p ++ .index j :: tail,ds)) :
    (p ++ .index j :: tail,ds) ∈ carried g old p (origins original (.method op)) := by
  apply List.mem_filterMap.mpr
  refine ⟨_,entry,?_⟩
  rw [below_row]
  simp [inverse i j op original fromRow live,moved,missing,absent,selected]

#print axioms survivor

-- A supplied value and an opaque slot both lack a previous field tree.
-- Follow only the finite value, retaining existing sites at each step.
-- On an absent edge the first graph supplies unconditional declarations.
def payload (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (ds : List Site) (v : Value Nat) : List (Addr × List Site) :=
  let current := atSite old p
  if ds.isEmpty then [] else
  let child := fun k => (step g old (p,ds) k).2
  let here := if current.isSome then [] else [(p,ds)]
  here ++ match v with
    | .object ⟨dom,f⟩ =>
      (g.names ds).eraseDups.flatMap fun k =>
        if h : dom.has k then
          payload g old (p ++ [.key k]) (child (.key k)) (f k h)
        else []
    | .array ⟨len,dom,f⟩ =>
      (List.finRange len).flatMap fun i =>
        if h : dom.has i then
          payload g old (p ++ [.index i.val]) (child (.index i.val)) (f i h)
        else []
    | _ => []

-- Materialize only terminal owners in moving rows. Their inputs have
-- no child paths in the old layout. Keep the original for transfer.
def movingInput (g : Schema Nat Site) (t : State) (p : Addr) (src : Nat → Option Nat) :=
  let y := t.1.1.shape
  (y.getD []).foldl (fun r (q,ds) =>
    if !g.terminal ds then r else
    match below p q, (read? r q).join with
    | some (i,_), some v =>
      if (destination src i).getD i == i then r
      else write r q (Activity.Extras.Nested.attach (namesAt y) t.2 q (some v))
    | _,_ => r) t.1.1.root

-- Frozen data can start at any depth, even below a live row. After
-- carrying field paths, fill only the gaps reached by an actual value.
def movedValues (g : Schema Nat Site) (t : State) (p : Addr)
    (n : Nat) (src : Nat → Option Nat) (y : Layout Site) :=
  let input := movingInput g t p src
  (List.range n).flatMap fun i =>
    let j := (destination src i).getD i
    if j == i then [] else
    let was := p ++ [.index i]
    match (read? input was).join <|> t.2.slot p i with
    | none => []
    | some v => payload g y (p ++ [.index j]) (walk g y p [.index j]).2 v

def reading (g : Schema Nat Site) (t : State) (p : Addr) (old : Rows Nat) (e : Edit Nat)
    (items : List (Nat × Data)) :=
  let layout := t.1.1.shape
  let more := carried g layout p (origins old e)
  let moved := movedValues g t p old.length (origins old e) (layout.map (· ++ more))
  (firstLayout g layout p items).map (· ++ more ++ moved)

-- A move can cross the boundary between a declared row and an opaque
-- position. Render the outgoing row for the first structural read only.
-- Entry protection follows the moved original, including a slot which
-- supplies its value on crossing into an existing declaration.
def snapshot (a : Model) (t : State) (p : Addr) (src : Nat → Option Nat) (e : Edit Nat)
    (v : Raw Nat) (render : Bool := true) : Raw Nat :=
  match e with
  | .method (.insert ..) | .method (.remove ..) =>
    let y := t.1.1.shape
    let before := Supply.reserved y a
    -- The old array collects interpreted child outputs before applying
    -- its own trailing trim. Only this rendering can become opaque.
    let displayed := if render then Engine.field a t p else none
    let input := if render then movingInput a.graph t p src else none
    let items := (positions (read? v p).join).items
    let data := items.zipIdx.map fun (raw,j) =>
      match src j with
      | none => raw
      | some i =>
        if i == j then raw
        else if render && (namesAt y).slot p i && !before.slot p j then
          (read? displayed [.index i]).join
        else if before.slot p j then (read? input (p ++ [.index i])).join <|> raw <|> t.2.slot p i
        else raw
    write v p (some (.array (Wave.Algebra.Array.ofItems data)))
  | _ => v

def preview (a : Model) (t : State) (p : Addr) (src : Nat → Option Nat) (v : Raw Nat)
    (y : Layout Site) :=
  let reserved := Supply.reserved y a
  let fresh := Partition.extra reserved v
  let before := Supply.reserved t.1.1.shape a
  let moved := shift p (fun j => (src j).filter fun i =>
    i == j || before.slot p i || frozenRow t p i || !before.slot p j) t.2 fresh
  {moved with slot := fun q j =>
    if q = p then match src j with
      | some i => if reserved.slot p j || (namesAt t.1.1.shape).slot p i then fresh.slot p j else t.2.slot p i
      | none => fresh.slot p j
    else moved.slot q j}

-- A destination reserved for a field never publishes the source as
-- a parent-owned slot, even when the field is currently inactive.
theorem preview_reserved (a : Model) (t : State) (p : Addr) (src : Nat → Option Nat)
    (v : Raw Nat) (y : Layout Site) (j : Nat) (h : (Supply.reserved y a).slot p j = true) :
    (preview a t p src v y).slot p j = none := by
  cases e : src j <;> simp [preview,e,h,Partition.extra,Activity.Extras.Nested.prune]

#print axioms preview_reserved

-- Both ownership and the first predicate see the same temporary layout.
-- Transfer always uses the settled shape in t, even at a new destination.
def submitAt (a : Model) (t : State) (p : Addr) (old : Rows Nat) (e : Edit Nat)
    (look : Layout Site) :=
  let src := origins old e
  let past := links a t p src
  let raw := Form.apply t.1.1.root p e
  let v := snapshot a t p src e raw
  let original := snapshot a t p src e raw false
  let previous := a.attached (preview a t p src v look)
  let x := Tree.resolve previous look v
  let data := supply a t p e src original x v
  let rest := Activity.Extras.Nested.prune (namesAt x) data.2
  let m := a.attached rest
  ((captureFrom m (entrySource a t p src x original) (Tree.transfer m x data.1 previous t.1.1 (fun k => past.lookup k)),rest),
    past.map Prod.fst)

def submit (c : Compiled) (t : State) (p : Addr) (old : Rows Nat) (e : Edit Nat)
    (items : List (Nat × Data)) :=
  submitAt c.program t p old e (reading c.first t p old e items)

theorem unchanged (c : Compiled) (t : State) (p : Addr) (old : Rows Nat) (e : Edit Nat)
    (items : List (Nat × Data))
    (sameInput : snapshot c.program t p (origins old e) e (Form.apply t.1.1.root p e) =
      Form.apply t.1.1.root p e)
    (stationary : ∀ i, (destination (origins old e) i).getD i = i)
    (inside : ∀ i v, (i,v) ∈ items →
      ∀ path data, (path,data) ∈ v.index [] →
        (atSite t.1.1.shape (p ++ .index i :: path)).isSome = true) :
    let a := c.program
    let src := origins old e
    let past := links a t p src
    let xs := preview a t p src (Form.apply t.1.1.root p e) t.1.1.shape
    submit c t p old e items =
      (change a.model namesAt depthOf (t.1,xs) p e
        (fun x v => supply a t p e src (snapshot a t p src e v false) x v)
        (fun k => past.lookup k)
        (fun x v => entrySource a t p src x (snapshot a t p src e v false)),
       past.map Prod.fst) := by
  have no : additions c.first t.1.1.shape p items = [] := by
    apply List.eq_nil_iff_forall_not_mem.mpr
    rintro ⟨r,ds⟩ hit
    dsimp only [additions] at hit
    obtain ⟨⟨i,v⟩,hv,found⟩ := List.mem_flatMap.mp hit
    obtain ⟨⟨u,z⟩,hu,entry⟩ := List.mem_filterMap.mp found
    simp [missing,inside i v hv u z hu] at entry
  have still : carried c.first t.1.1.shape p (origins old e) = [] := by
    apply List.eq_nil_iff_forall_not_mem.mpr
    intro r hit
    obtain ⟨q,_,h⟩ := List.mem_filterMap.mp hit
    cases hq : below p q <;> simp [hq,stationary] at h
  have same : reading c.first t p old e items = t.1.1.shape := by
    have dormantStill (y : Layout Site) : movedValues c.first t p old.length (origins old e) y = [] := by
      apply List.flatMap_eq_nil_iff.mpr
      intro i _
      simp [stationary]
    simp [reading,still,dormantStill,firstLayout,no]
  simp only [submit,same,submitAt,sameInput]
  rfl

theorem ready (c : Compiled) (t : State) (p : Addr) (old : Rows Nat) (e : Edit Nat)
    (items : List (Nat × Data))
    (ok : (submit c t p old e items).1.1.1.shape.isSome = true) :
    Checked.ready c.program (submit c t p old e items).1 (submit c t p old e items).2 := by
  let a := c.program
  let src := origins old e
  let past := links a t p src
  let look := reading c.first t p old e items
  let raw := Form.apply t.1.1.root p e
  let v := snapshot a t p src e raw
  let original := snapshot a t p src e raw false
  let m := a.attached (preview a t p src v look)
  let x := Tree.resolve m look v
  let data := supply a t p e src original x v
  let rest := Activity.Extras.Nested.prune (namesAt x) data.2
  refine ⟨?_,captureAligned (a.attached rest) (entrySource a t p src x original) _
    (Tree.transferred (a.attached rest) x data.1 m t.1.1 (fun k => past.lookup k)),
    Activity.Extras.Nested.prune_twice (namesAt x) data.2,ok⟩
  intro k outside
  have missing : past.lookup k = none := by
    change k ∉ past.map Prod.fst at outside
    clear ok
    generalize past = xs at *
    induction xs with
    | nil => rfl
    | cons item xs ih =>
      rcases item with ⟨j,u⟩
      simp only [List.map_cons,List.mem_cons,not_or] at outside
      simp only [List.lookup,show (k == j) = false by simp [outside.1],ih outside.2]
  change (past.lookup k).bind t.1.1.lastF = none ∧ (past.lookup k).bind t.1.1.lastH = none
  rw [missing]; exact ⟨rfl,rfl⟩

#print axioms below_row
#print axioms follows
#print axioms nearby
#print axioms inverse
#print axioms outside
#print axioms noBypass
#print axioms reached
#print axioms readRow
#print axioms retained
#print axioms unchanged
#print axioms ready
end Checks.Blueprint.Contract.ArrayInput
