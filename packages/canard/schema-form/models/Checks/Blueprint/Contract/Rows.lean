import Checks.Blueprint.Contract.Scenario
import Checks.Blueprint.Contract.Services

namespace Checks.Blueprint.Contract.Rows

open Scenario Services

def doc := contract_json% r##"{
  "$defs":{"line":{"type":"object","properties":{
    "q":{"type":"number","default":2},
    "cost":{"type":"number","controls":{"derived":"../q * 10"}}
  }}},
  "type":"object","properties":{
    "rows":{"type":"array","items":{"$ref":"#/$defs/line"}}
  }
}"##

def script := contract_json% r#"{
  "initial":{"rows":[{"q":1},{"q":3}]},
  "watch":["rows",["rows",0,"q"],["rows",0,"cost"],["rows",1,"q"],["rows",1,"cost"]],
  "steps":[
    {"set":[["rows",1,"cost"],99]},
    {"remove":["rows",0]},
    {"insert":["rows",0,{}]},
    {"pop":["rows"]},
    {"push":["rows",{"q":4}]},
    {"clear":["rows"]},
    {"reset":true}
  ]
}"#

def report := run host 8 3 doc script
-- Observe only the watched fields at settlement.

#guard settled report == some [
  ["length=2","1","10","3","30"],["length=2","1","10","3","99"],
  ["length=1","3","99","off","off"],["length=2","2","20","3","99"],
  ["length=1","2","20","off","off"],["length=2","2","20","4","40"],
  ["length=0","off","off","off","off"],["length=2","1","10","3","30"]]

-- Replacing even an equal row drops its previous observation. A manual
-- edit to cost survives a move, but does not supply the new row.
def replace := contract_json% r#"{
  "initial":{"rows":[{"q":3}]},"watch":[["rows",0,"cost"]],
  "steps":[{"set":[["rows",0,"cost"],99]},{"set":["rows",[{"q":3}]]}]
}"#

#guard settled (run host 8 3 doc replace) ==
  some [["30"],["99"],["30"]]

#eval IO.println (render report)

end Checks.Blueprint.Contract.Rows
