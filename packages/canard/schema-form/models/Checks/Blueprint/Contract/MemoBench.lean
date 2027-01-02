import Checks.Blueprint.Contract.LateEntry

namespace Checks.Blueprint.Contract.MemoBench

open Scenario

def doc := contract_json% r#"{"type":"object","properties":{
  "x":{"type":"number"},
  "on":{"type":"number","controls":{"derived":"../x"}},
  "o":{"type":"object","properties":{
    "y":{"type":"number","default":5,"controls":{"active":"/on === 1"}},
    "z":{"type":"number","default":9}}},
  "rows":{"type":"array","controls":{"active":"/on === 1"},
    "items":{"type":"object","properties":{"y":{"type":"number"},"n":{"type":"number"}}}}
}}"#

def pad (i : Nat) := "pad" ++ toString i

def schema (which : String) (count : Nat) : Data :=
  let fields := match doc.get "properties" with
    | some (.obj xs) => xs
    | _ => []
  let variant := fields.map fun (name,field) =>
    if (name == "rows" && which == "visible") || (name == "on" && which == "direct") then
      (name,match field with
        | .obj pairs => .obj (pairs.filter (·.1 != "controls"))
        | _ => field)
    else (name,field)
  let extra := (List.range count).map fun i => (pad i,contract_json% r#"{"type":"number"}"#)
  .obj [("type",.str "object"),("properties",.obj (variant ++ extra))]

def script (which : String) (rows pads : Nat) : Data :=
  let row := contract_json% r#"{"y":2}"#
  let initial := Data.obj [("x",.num 0),("rows",.arr (List.replicate rows row))]
  let remove := contract_json% r#"{"delete":["o"]}"#
  let setX := fun n => Data.obj [("set",.arr [.str "x",.num n])]
  let steps := match which with
    | "direct" => [contract_json% r#"{"set":["on",1]}"#]
    | "delete" => [remove,setX 1]
    | "twice" => [remove,remove,setX 1]
    | "target" => [remove,remove,setX 1,setX 0,remove,setX 1]
    | _ => [setX 1]
  let watch := [Data.arr [],.str "x",.str "on",.str "o",.arr [.str "o",.str "y"],
    .arr [.str "o",.str "z"],.str "rows"] ++
    (List.range rows).flatMap (fun i => [.arr [.str "rows",.num i],
      .arr [.str "rows",.num i,.str "y"],.arr [.str "rows",.num i,.str "n"]]) ++
    (List.range pads).map (fun i => .str (pad i))
  .obj [("initial",initial),("watch",.arr watch),("steps",.arr steps)]

@[noinline] def trial (which : String) : Result Table :=
  let rows := if which == "three" || which == "target" then 3 else 1
  -- Count property declarations once, independent of the number of rows.
  -- The base schema has eight. The target watches all 28 paths including root.
  let pads := if which == "target" then 12 else if which == "wide" then 8 else 0
  run LateEntry.bindings 40 8 (schema which pads) (script which rows pads)

def measure (which : String) : IO Unit := do
  unless ["base","visible","direct","delete","twice","three","wide","target"].contains which do
    throw (IO.userError ("unknown case " ++ which))
  let start ← IO.monoNanosNow
  let mut previous := none
  let mut times := #[]
  for _ in [:2] do
    let before ← IO.monoNanosNow
    let result := trial which
    let .ok table := result | throw (IO.userError (which ++ " " ++ render result))
    times := times.push (((← IO.monoNanosNow) - before) / 1000000)
    if previous.any (· != table) then throw (IO.userError "inconsistent replay")
    previous := some table
  let elapsed := (← IO.monoNanosNow) - start
  IO.println s!"{which} 2 runs {elapsed / 1000000} ms, individual {times.toList} ms"
  IO.println (render (.ok (previous.getD [])))

end Checks.Blueprint.Contract.MemoBench

def main (args : List String) : IO Unit := do
  for which in (if args.isEmpty then ["base"] else args) do
    Checks.Blueprint.Contract.MemoBench.measure which
