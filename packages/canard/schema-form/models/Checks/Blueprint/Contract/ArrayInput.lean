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
def shift (p : Addr) (src : Nat → Option Nat) (old fresh : Extras) : Extras :=
  let source := fun q => match below p q with
    | none => if p <+: q then none else some q
    | some (j,tail) => (src j).map fun i => p ++ .index i :: tail
  { keys := fun q => match source q with
      | some r => old r
      | none => fresh q
    slot := fun q i =>
      match source q with
      | some r => old.slot r i
      | none => fresh.slot q i }

-- The array and every former object path under it have no row source.
theorem replacedOwner (p : Addr) (src : Nat → Option Nat) (old fresh : Extras) :
    shift p src old fresh p = fresh p ∧
    (shift p src old fresh).slot p = fresh.slot p := by
  simp [shift,below]

#print axioms replacedOwner

def atRow (x : Layout Site) (p : Addr) : Activity.Extras.Nested.Names where
  keys r := namesAt x (p ++ r)
  slot r := (namesAt x).slot (p ++ r)

def supply (a : Model) (t : State) (p : Addr) (e : Edit Nat) (src : Nat → Option Nat)
    (x : Layout Site) (v : Raw Nat) : Raw Nat × Extras :=
  let y := t.1.1.shape
  let depth := max (depthOf x) (depthOf y)
  let keys := Supply.keyNames x
  let fresh := Supply.assemble x (a.rule x) (a.fallback x) depth
  let items := (positions (read? v p).join).items
  let before := Supply.reserved y a
  -- A disappearing array received the edit in the previous layout.
  -- Freeze its payload with that ownership split until it reappears.
  let after := if (atSite x p).isSome then Supply.reserved x a else before
  -- Movement precedes the choice of a new branch. A value crossing
  -- a prefix boundary in the old branch moves with the row. A new
  -- declaration at an extra position instead receives an empty input.
  -- A surviving field original can be frozen even when the current
  -- fragment has no edge. The split, not visibility, records its owner.
  let frozen := fun i => !(before.slot p i) &&
    (read? t.1.1.root (p ++ [.index i])).join.isSome
  let field := fun j => after.slot p j || (src j).any fun i =>
    before.slot p j || frozen i
  let restart := fun j => match src j with
    | none => true
    | some i => !field j || (!(before.slot p i) && !frozen i)
  let assembled := items.zipIdx.map fun (raw,j) =>
    let q := p ++ [.index j]
    let incoming := match src j with
      | none => raw
      | some i =>
        if !before.slot p j && after.slot p j then raw
        else raw <|> t.2.slot p i
    if restart j then
      if (atSite x q).isSome then
        let entered := fresh q none incoming
        -- Only an insertion has a destination without a source in a method.
        -- Whole-array replacement also has no sources, but keeps vacancies.
        match e, src j with
        | .method _, none => Wave.Schema.Lifecycle.insertedValue (some (a.rule x q)) incoming entered
        | _, _ => entered
      else incoming
    else
      let was := p ++ [.index ((src j).getD j)]
      let rebase := fun r => q ++ r
      NestedOriginal.assemble (atRow y was) (atRow x q)
        (a.rule x ∘ rebase) (a.fallback x ∘ rebase) keys depth [] incoming incoming
  let data := write v p (some (.array (Wave.Algebra.Array.ofItems assembled)))
  let stripped := assembled.zipIdx.map fun (raw,j) =>
    if !field j then none
    else if restart j then Partition.strip after (p ++ [.index j]) raw
    else raw
  -- The edited rows already used their own origins. Apply the same entry
  -- rule to the rest of the form without visiting those rows a second time.
  let outside := fun z => { namesAt z with
    slot := fun q i => q ≠ p && (namesAt z).slot q i }
  let others := NestedOriginal.assemble (outside y) (outside x)
    (a.rule x) (a.fallback x) keys depth [] t.1.1.root v
  let root := write others p (some (.array (Wave.Algebra.Array.ofItems stripped)))
  let moved := shift p (fun j => if restart j then none else src j) t.2 (Partition.extra after data)
  (root,{ moved with slot := fun q j =>
    if q = p && field j then none else moved.slot q j })

-- Extend only the first reading, along finite paths present in new input.
-- No previous occupant, observation or field identity is fabricated.
def atDestination (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (j : Nat) (tail : Addr) :=
  let route := Step.index j :: tail
  let sites := route.foldl (fun ds k => g.select none [] (g.targets ds k))
    ((atSite old p).getD [])
  if sites.isEmpty then none else some (p ++ route,sites)

def additions (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (n : Nat) (items : List (Nat × Data)) :=
  (items.filter fun e => n ≤ e.1).flatMap fun (j,value) =>
    (value.index []).filterMap fun (tail,_) => atDestination g old p j tail

abbrev Batch := List (Addr × Nat × List (Nat × Data))

-- Inspect only arrays supplied by this input. A new outer row already
-- contributes its entire unconditional subtree through additions.
def arrays (t : State) (nodes : List (Addr × Data)) : Batch :=
  nodes.filterMap fun (p,d) => match d with
    | .arr xs =>
      if (atSite t.1.1.shape p).isSome then
        some (p,(positions (read? t.1.1.root p).join).length,xs.zipIdx.map Prod.swap)
      else none
    | _ => none

def supplied (t : State) (p : Addr) (n : Nat) (items : List (Nat × Data)) : Batch :=
  (p,n,items) :: arrays t ((items.filter (·.1 < n)).flatMap fun (j,d) =>
    d.index (p ++ [.index j]))

def firstLayout (g : Schema Nat Site) (old : Layout Site) (batch : Batch) :=
  let more := batch.flatMap fun (p,n,items) => additions g old p n items
  old.map (· ++ more)

theorem outside (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (n : Nat) (items : List (Nat × Data)) (q : Addr) (ds : List Site)
    (h : (q,ds) ∈ additions g old p n items) :
    ∃ j tail, n ≤ j ∧ below p q = some (j,tail) ∧ (j,tail) ∈
      (items.flatMap fun (i,v) => (v.index []).map fun e => (i,e.1)) ∧
      ds ≠ [] ∧ (Step.index j :: tail).foldl (fun sites k => g.select none [] (g.targets sites k))
        ((atSite old p).getD []) = ds := by
  obtain ⟨⟨j,v⟩,picked,found⟩ := List.mem_flatMap.mp h
  obtain ⟨mem,ge⟩ := List.mem_filter.mp picked
  obtain ⟨⟨tail,z⟩,path,hit⟩ := List.mem_filterMap.mp found
  dsimp only [atDestination] at hit
  split at hit
  · contradiction
  · rename_i nonempty
    cases hit
    exact ⟨j,tail,of_decide_eq_true ge,below_row p tail j,
      List.mem_flatMap.mpr ⟨(j,v),mem,List.mem_map.mpr ⟨(tail,z),path,rfl⟩⟩,by simpa using nonempty,rfl⟩

-- One guarded provider blocks the joint edge and every suffix below it.
theorem noBypass (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (n : Nat) (items : List (Nat × Data)) (j : Nat) (tail pre post : Addr)
    (k : Step) (route : Step.index j :: tail = pre ++ k :: post) (d : Site)
    (provider : d ∈ g.targets (pre.foldl (fun ds a => g.select none [] (g.targets ds a))
      ((atSite old p).getD [])) k) (blocked : g.enabled none [] d = false)
    (ds : List Site) :
    (p ++ Step.index j :: tail,ds) ∉ additions g old p n items := by
  intro hit
  obtain ⟨i,q,_,eq,_,ne,path⟩ := outside g old p n items _ _ hit
  rw [below_row] at eq
  cases eq
  rw [route,List.foldl_append,List.foldl_cons] at path
  have stop : g.select none [] (g.targets (pre.foldl
      (fun sites a => g.select none [] (g.targets sites a)) ((atSite old p).getD [])) k) = [] := by
    apply Classical.byContradiction
    intro live
    have yes := ((g.selected _ _ _).mp live).1 d provider
    simp [blocked] at yes
  rw [stop] at path
  have empty (r : Addr) :
      r.foldl (fun sites a => g.select none [] (g.targets sites a)) [] = [] := by
    induction r with
    | nil => rfl
    | cons a r ih =>
      have gone : g.select none [] (g.targets [] a) = [] := by
        cases a <;> simp [Schema.targets,Schema.select]
      rw [List.foldl_cons,gone,ih]
  exact ne (path.symm.trans (empty post))

-- Conversely, every supplied path with a nonempty unconditional selection
-- is present on the first read. The previous layout must exist.
theorem reached (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (n : Nat) (items : List (Nat × Data)) (j : Nat) (v node : Data) (tail : Addr)
    (batch : Batch) (member : (p,n,items) ∈ batch)
    (ok : old.isSome = true) (ge : n ≤ j) (mem : (j,v) ∈ items)
    (path : (tail,node) ∈ v.index [])
    (openPath : (Step.index j :: tail).foldl (fun ds k => g.select none [] (g.targets ds k))
        ((atSite old p).getD []) ≠ []) :
    (atSite (firstLayout g old batch) (p ++ .index j :: tail)).isSome = true := by
  let ds := (Step.index j :: tail).foldl (fun ds k => g.select none [] (g.targets ds k))
    ((atSite old p).getD [])
  have hit : (p ++ .index j :: tail,ds) ∈ additions g old p n items := by
    refine List.mem_flatMap.mpr ⟨(j,v),List.mem_filter.mpr ⟨mem,decide_eq_true ge⟩,?_⟩
    refine List.mem_filterMap.mpr ⟨(tail,node),path,?_⟩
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
  | some xs => exact found _ (xs ++ _) (List.mem_append_right _
      (List.mem_flatMap.mpr ⟨(p,n,items),member,hit⟩))

-- At a declared new slot, even arbitrary extra data cannot displace the
-- row's own proposal during the first read.
theorem readRow (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (n : Nat) (items : List (Nat × Data)) (j : Nat) (v : Data)
    (batch : Batch) (member : (p,n,items) ∈ batch)
    (ok : old.isSome = true) (ge : n ≤ j) (mem : (j,v) ∈ items)
    (declared : g.select none [] (g.targets ((atSite old p).getD []) (.index j)) ≠ [])
    (xs : Extras) (r : Raw Nat) (depth : Nat) :
    let names := namesAt (firstLayout g old batch)
    (read? (Activity.Extras.Nested.view names xs p r (depth+1)) [.index j]).join =
      Activity.Extras.Nested.view names xs (p ++ [.index j]) (read? r [.index j]).join depth := by
  intro names
  apply Activity.Extras.Nested.one
  exact reached g old p n items j v v [] batch member ok ge mem (by cases v <;> simp [Data.index]) declared

theorem retained (g : Schema Nat Site) (old : Layout Site) (batch : Batch)
    (q : Addr) (ds : List Site)
    (h : atSite old q = some ds) :
    atSite (firstLayout g old batch) q = some ds := by
  cases old with
  | none => contradiction
  | some xs =>
    change xs.lookup q = some ds at h
    simp [firstLayout,atSite,List.lookup_append,h]

-- A method grows by at most one position. At the first index beyond
-- the old length, a surviving row contributes paths, never its schema.
def carried (g : Schema Nat Site) (old : Layout Site) (p : Addr)
    (n : Nat) (src : Nat → Option Nat) :=
  match src n with
  | none => []
  | some i => (pathsOf old).filterMap fun q => do
    let (k,tail) ← below p q
    if i == k then atDestination g old p n tail else none

theorem survivor (g : Schema Nat Site) (old : Layout Site) (p tail : Addr)
    (n i : Nat) (src : Nat → Option Nat) (ds : List Site)
    (fromRow : src n = some i) (entry : p ++ .index i :: tail ∈ pathsOf old)
    (selected : atDestination g old p n tail = some (p ++ .index n :: tail,ds)) :
    (p ++ .index n :: tail,ds) ∈ carried g old p n src := by
  simp only [carried,fromRow]
  apply List.mem_filterMap.mpr
  refine ⟨_,entry,?_⟩
  rw [below_row]
  simpa using selected

#print axioms survivor

def reading (g : Schema Nat Site) (t : State) (p : Addr) (old : Rows Nat) (e : Edit Nat)
    (items : List (Nat × Data)) :=
  let layout := t.1.1.shape
  let more := carried g layout p old.length (origins old e)
  (firstLayout g layout (supplied t p old.length items)).map (· ++ more)

-- A move can cross the boundary between a declared row and an opaque
-- position. Form the first snapshot with the same payload as supply.
def snapshot (a : Model) (t : State) (p : Addr) (src : Nat → Option Nat) (e : Edit Nat)
    (v : Raw Nat) : Raw Nat :=
  match e with
  | .method (.insert ..) | .method (.remove ..) =>
    let y := t.1.1.shape
    let before := Supply.reserved y a
    let items := (positions (read? v p).join).items
    let data := items.zipIdx.map fun (raw,j) =>
      match src j with
      | none => raw
      | some i =>
        if i == j then raw
        else if before.slot p i && !before.slot p j then
          Activity.Extras.Nested.view (namesAt y) t.2 (p ++ [.index i]) raw (depthOf y)
        else if before.slot p j then raw <|> t.2.slot p i
        else raw
    write v p (some (.array (Wave.Algebra.Array.ofItems data)))
  | _ => v

def preview (a : Model) (t : State) (p : Addr) (src : Nat → Option Nat) (v : Raw Nat)
    (y : Layout Site) :=
  let fresh := Partition.extra (Supply.reserved y a) v
  let before := Supply.reserved t.1.1.shape a
  let moved := shift p (fun j => (src j).filter fun i =>
    i == j || before.slot p i || !before.slot p j) t.2 fresh
  {moved with slot := fun q j =>
    if q = p then match src j with
      | some i => if (namesAt t.1.1.shape).slot p i then fresh.slot p j else t.2.slot p i
      | none => fresh.slot p j
    else moved.slot q j}

-- Both ownership and the first predicate see the same temporary layout.
-- Transfer always uses the settled shape in t, even at a new destination.
def submitAt (a : Model) (t : State) (p : Addr) (old : Rows Nat) (e : Edit Nat)
    (look : Layout Site) :=
  let src := origins old e
  let past := links a t p src
  let v := snapshot a t p src e (Form.apply t.1.1.root p e)
  let previous := a.attached (preview a t p src v look)
  let x := Tree.resolve previous look v
  let data := supply a t p e src x v
  let rest := Activity.Extras.Nested.prune (namesAt x) data.2
  let m := a.attached rest
  ((captureVisible m (Tree.transfer m x data.1 previous t.1.1 (fun k => past.lookup k)),rest),
    past.map Prod.fst)

def submit (c : Compiled) (t : State) (p : Addr) (old : Rows Nat) (e : Edit Nat)
    (items : List (Nat × Data)) :=
  submitAt c.program t p old e (reading c.first t p old e items)

theorem unchanged (c : Compiled) (t : State) (p : Addr) (old : Rows Nat) (e : Edit Nat)
    (items : List (Nat × Data))
    (sameInput : snapshot c.program t p (origins old e) e (Form.apply t.1.1.root p e) =
      Form.apply t.1.1.root p e)
    (stationary : origins old e old.length = none)
    (inside : ∀ q n xs, (q,n,xs) ∈ supplied t p old.length items → ∀ i ∈ xs, i.1 < n) :
    let a := c.program
    let src := origins old e
    let past := links a t p src
    let xs := preview a t p src (Form.apply t.1.1.root p e) t.1.1.shape
    submit c t p old e items =
      (change a.model namesAt depthOf (t.1,xs) p e (supply a t p e src) (fun k => past.lookup k),
       past.map Prod.fst) := by
  have no : ((supplied t p old.length items).flatMap fun (q,n,xs) =>
      additions c.first t.1.1.shape q n xs) = [] := by
    apply List.flatMap_eq_nil_iff.mpr
    rintro ⟨q,n,xs⟩ mem
    have empty : xs.filter (fun i => n ≤ i.1) = [] := by
      apply List.filter_eq_nil_iff.mpr
      intro i hi
      simp [inside q n xs mem i hi]
    simp [additions,empty]
  have same : reading c.first t p old e items = t.1.1.shape := by
    simp [reading,carried,stationary,firstLayout,no]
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
  let v := snapshot a t p src e (Form.apply t.1.1.root p e)
  let m := a.attached (preview a t p src v look)
  let x := Tree.resolve m look v
  let data := supply a t p e src x v
  let rest := Activity.Extras.Nested.prune (namesAt x) data.2
  refine ⟨?_,Tree.transferred (a.attached rest) x data.1 m t.1.1 (fun k => past.lookup k),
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
