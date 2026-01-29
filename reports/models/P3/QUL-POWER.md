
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
| #   | name       | rootName | bboxMin                     | bboxMax                     | renderVertexCount¹ | uploadVertexCount | uploadNaiveVertexCount |
| --- | ---        | ---      | ---                         | ---                         | ---                | ---               | ---                    |
| 0   | Root Scene | Solid164 | 0.02551, -0.39924, -0.48261 | 0.23551, -0.28438, -0.10761 | 113,553            | 21,471            | 21,471                 |

¹ Expected number of vertices processed by the vertex shader for one render
  pass, without considering the vertex cache.

² Expected number of vertices uploaded to GPU, assuming each Accessor
  is uploaded only once. Actual number uploaded may be higher, 
  dependent on the implementation and vertex buffer layout.

³ Expected number of vertices uploaded to GPU, assuming each Primitive
  is uploaded once, duplicating vertex attributes shared among Primitives.



 MESHES
 ────────────────────────────────────────────
| #   | name      | mode      | meshPrimitives | glPrimitives | vertices | indices | attributes                        | instances | size¹     |
| --- | ---       | ---       | ---            | ---          | ---      | ---     | ---                               | ---       | ---       |
| 0   | Solid164  | TRIANGLES | 1              | 5,289        | 3,072    | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 59.38 KB  |
| 1   | Solid016  | TRIANGLES | 1              | 32,108       | 17,945   | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 354.15 KB |
| 2   | Object002 | TRIANGLES | 1              | 454          | 454      | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 6.81 KB   |

⁴ size estimates GPU memory required by a mesh, in isolation. If accessors are
  shared by other mesh primitives, but the meshes themselves are not reused, then
  the sum of all mesh sizes will overestimate the asset's total size. See "dedup".



 MATERIALS
 ────────────────────────────────────────────
| #   | name                | instances | textures | alphaMode | doubleSided |
| --- | ---                 | ---       | ---      | ---       | ---         |
| 0   | Kvadrat - Moss 0012 | 1         |          | OPAQUE    |             |
| 1   | Plastic - Black     | 1         |          | OPAQUE    |             |
| 2   | P4- Oak             | 1         |          | OPAQUE    |             |



 TEXTURES
 ────────────────────────────────────────────
No textures found.


 ANIMATIONS
 ────────────────────────────────────────────
No animations found.

