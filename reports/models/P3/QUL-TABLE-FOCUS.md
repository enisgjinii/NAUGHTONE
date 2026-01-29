
 OVERVIEW
 ────────────────────────────────────────────
| key                | value                                          |
| ---                | ---                                            |
| version            | 2.0                                            |
| generator          | glTF-Transform v4.3.0                          |
| extensionsUsed     | EXT_meshopt_compression, KHR_mesh_quantization |
| extensionsRequired | EXT_meshopt_compression, KHR_mesh_quantization |



 SCENES
 ────────────────────────────────────────────
| #   | name       | rootName              | bboxMin                     | bboxMax                    | renderVertexCount¹ | uploadVertexCount | uploadNaiveVertexCount |
| --- | ---        | ---                   | ---                         | ---                        | ---                | ---               | ---                    |
| 0   | Root Scene | P3-MOD-240-FOCUS-BASE | 8.08269, -0.55816, -0.80414 | 8.53269, 0.74182, -0.05415 | 293,844            | 64,249            | 64,249                 |

¹ Expected number of vertices processed by the vertex shader for one render
  pass, without considering the vertex cache.

² Expected number of vertices uploaded to GPU, assuming each Accessor
  is uploaded only once. Actual number uploaded may be higher, 
  dependent on the implementation and vertex buffer layout.

³ Expected number of vertices uploaded to GPU, assuming each Primitive
  is uploaded once, duplicating vertex attributes shared among Primitives.



 MESHES
 ────────────────────────────────────────────
| #   | name                       | mode      | meshPrimitives | glPrimitives | vertices | indices | attributes                        | instances | size¹     |
| --- | ---                        | ---       | ---            | ---          | ---      | ---     | ---                               | ---       | ---       |
| 0   | P3-MOD-240-FOCUS-BASE      | TRIANGLES | 1              | 39,678       | 25,121   | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 464.16 KB |
| 1   | P3-MOD-240-FOCUS-BRCKET    | TRIANGLES | 1              | 55,102       | 35,456   | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 649.72 KB |
| 2   | P3-MOD-240-FOCUS-TOP-PANEL | TRIANGLES | 1              | 3,168        | 3,672    | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 52.06 KB  |

⁴ size estimates GPU memory required by a mesh, in isolation. If accessors are
  shared by other mesh primitives, but the meshes themselves are not reused, then
  the sum of all mesh sizes will overestimate the asset's total size. See "dedup".



 MATERIALS
 ────────────────────────────────────────────
| #   | name                | instances | textures | alphaMode | doubleSided |
| --- | ---                 | ---       | ---      | ---       | ---         |
| 0   | Plastic - Black     | 1         |          | OPAQUE    |             |
| 1   | Kvadrat - Moss 0012 | 1         |          | OPAQUE    |             |
| 2   | P4- Oak             | 1         |          | OPAQUE    |             |



 TEXTURES
 ────────────────────────────────────────────
No textures found.


 ANIMATIONS
 ────────────────────────────────────────────
No animations found.

