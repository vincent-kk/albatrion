# Engine timing comparison
Each ratio is copy / pre-arrays baseline; comparison columns divide the displayed ratios. All three exits: 1.
sp4st: median 1.1575; >1.10: 15/18.
g0x: median 1.1740; >1.10: 15/18.
sp4st2: median 1.1680; >1.10: 15/18.

| Scenario | Fields | sp4st | g0x | sp4st2 | sp4st/g0x | sp4st2/g0x |
|---|---:|---:|---:|---:|---:|---:|
| commit | 64 | 1.223 | 1.249 | 1.252 | 0.9792 | 1.0024 |
| commit | 256 | 1.198 | 1.211 | 1.256 | 0.9893 | 1.0372 |
| commit | 1024 | 1.085 | 1.083 | 1.074 | 1.0018 | 0.9917 |
| leaf-write | 64 | 1.103 | 1.336 | 1.147 | 0.8256 | 0.8585 |
| leaf-write | 256 | 0.955 | 0.964 | 0.982 | 0.9907 | 1.0187 |
| leaf-write | 1024 | 1.140 | 1.122 | 1.153 | 1.0160 | 1.0276 |
| object-write | 64 | 1.261 | 1.433 | 1.261 | 0.8800 | 0.8800 |
| object-write | 256 | 1.199 | 1.250 | 1.159 | 0.9592 | 0.9272 |
| object-write | 1024 | 1.326 | 1.423 | 1.334 | 0.9318 | 0.9375 |
| context-change | 64 | 1.189 | 1.186 | 1.188 | 1.0025 | 1.0017 |
| context-change | 256 | 1.236 | 1.122 | 1.216 | 1.1016 | 1.0838 |
| context-change | 1024 | 1.151 | 1.186 | 1.194 | 0.9705 | 1.0067 |
| subtree-reset | 64 | 1.124 | 1.206 | 1.135 | 0.9320 | 0.9411 |
| subtree-reset | 256 | 1.104 | 1.162 | 1.114 | 0.9501 | 0.9587 |
| subtree-reset | 1024 | 1.089 | 1.054 | 1.057 | 1.0332 | 1.0028 |
| load-defaults | 64 | 1.164 | 1.144 | 1.177 | 1.0175 | 1.0288 |
| load-defaults | 256 | 1.127 | 1.118 | 1.159 | 1.0081 | 1.0367 |
| load-defaults | 1024 | 1.228 | 1.111 | 1.213 | 1.1053 | 1.0918 |
Both runs >3% above g0: context-change 256, load-defaults 1024.
Comparison range, both runs: 0.8256–1.1053.
Load before (15:38): 5.39, 4.29, 6.82; top CPU %: codex 35.3, Orca Helper 18.1, claude 16.4, Orca Renderer 15.6, WindowServer 13.5.
Load after (15:49): 3.96, 4.54, 5.71; top CPU %: codex 44.6, deleted 28.0, Orca Helper 18.7, mobileassetd 17.1, launchd 15.3.
