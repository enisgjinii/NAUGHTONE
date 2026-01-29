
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
| #   | name       | rootName | bboxMin                     | bboxMax                   | renderVertexCount¹ | uploadVertexCount | uploadNaiveVertexCount |
| --- | ---        | ---      | ---                         | ---                       | ---                | ---               | ---                    |
| 0   | Root Scene | Solid050 | 7.12963, -0.55816, -0.80828 | 7.7997, 0.74179, -0.05981 | 169,728            | 37,776            | 37,776                 |

¹ Expected number of vertices processed by the vertex shader for one render
  pass, without considering the vertex cache.

² Expected number of vertices uploaded to GPU, assuming each Accessor
  is uploaded only once. Actual number uploaded may be higher, 
  dependent on the implementation and vertex buffer layout.

³ Expected number of vertices uploaded to GPU, assuming each Primitive
  is uploaded once, duplicating vertex attributes shared among Primitives.



 MESHES
 ────────────────────────────────────────────
| #   | name     | mode      | meshPrimitives | glPrimitives | vertices | indices | attributes                        | instances | size¹     |
| --- | ---      | ---       | ---            | ---          | ---      | ---     | ---                               | ---       | ---       |
| 0   | Solid050 | TRIANGLES | 1              | 34,562       | 22,434   | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 409.28 KB |
| 1   | Solid053 | TRIANGLES | 1              | 19,876       | 12,916   | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 235.5 KB  |
| 2   | Solid5   | TRIANGLES | 1              | 2,138        | 2,426    | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 34.66 KB  |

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

