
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
| #   | name       | rootName                              | bboxMin                     | bboxMax                    | renderVertexCount¹ | uploadVertexCount | uploadNaiveVertexCount |
| --- | ---        | ---                                   | ---                         | ---                        | ---                | ---               | ---                    |
| 0   | Root Scene | P3-MOD-240-CONSOLE-RIGHT-TOP-PANEL001 | 0.59877, -0.55816, -0.68699 | 1.26886, 0.74182, -0.43698 | 161,664            | 39,749            | 39,749                 |

¹ Expected number of vertices processed by the vertex shader for one render
  pass, without considering the vertex cache.

² Expected number of vertices uploaded to GPU, assuming each Accessor
  is uploaded only once. Actual number uploaded may be higher, 
  dependent on the implementation and vertex buffer layout.

³ Expected number of vertices uploaded to GPU, assuming each Primitive
  is uploaded once, duplicating vertex attributes shared among Primitives.



 MESHES
 ────────────────────────────────────────────
| #   | name                                   | mode      | meshPrimitives | glPrimitives | vertices | indices | attributes                        | instances | size¹     |
| --- | ---                                    | ---       | ---            | ---          | ---      | ---     | ---                               | ---       | ---       |
| 0   | P3-MOD-240-CONSOLE-RIGHT-TOP-PANEL001  | TRIANGLES | 1              | 1,740        | 2,030    | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 28.71 KB  |
| 1   | P3-MOD-240-MIDDLE-DEC002               | TRIANGLES | 1              | 26,608       | 21,368   | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 351.96 KB |
| 2   | P3-MOD-240-RIGHT-CON-UPHOLSTERY-SCREEN | TRIANGLES | 1              | 25,540       | 16,351   | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 300.4 KB  |

⁴ size estimates GPU memory required by a mesh, in isolation. If accessors are
  shared by other mesh primitives, but the meshes themselves are not reused, then
  the sum of all mesh sizes will overestimate the asset's total size. See "dedup".



 MATERIALS
 ────────────────────────────────────────────
| #   | name                | instances | textures | alphaMode | doubleSided |
| --- | ---                 | ---       | ---      | ---       | ---         |
| 0   | P4- Oak             | 1         |          | OPAQUE    |             |
| 1   | Plastic - Black     | 1         |          | OPAQUE    |             |
| 2   | Kvadrat - Moss 0012 | 1         |          | OPAQUE    |             |



 TEXTURES
 ────────────────────────────────────────────
No textures found.


 ANIMATIONS
 ────────────────────────────────────────────
No animations found.

