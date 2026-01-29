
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
| #   | name       | rootName | bboxMin                      | bboxMax                     | renderVertexCount¹ | uploadVertexCount | uploadNaiveVertexCount |
| --- | ---        | ---      | ---                          | ---                         | ---                | ---               | ---                    |
| 0   | Root Scene | Solid1   | -2.24244, -0.55816, -0.80053 | -1.99243, 0.74182, -0.13044 | 173,358            | 42,455            | 42,455                 |

¹ Expected number of vertices processed by the vertex shader for one render
  pass, without considering the vertex cache.

² Expected number of vertices uploaded to GPU, assuming each Accessor
  is uploaded only once. Actual number uploaded may be higher, 
  dependent on the implementation and vertex buffer layout.

³ Expected number of vertices uploaded to GPU, assuming each Primitive
  is uploaded once, duplicating vertex attributes shared among Primitives.



 MESHES
 ────────────────────────────────────────────
| #   | name   | mode      | meshPrimitives | glPrimitives | vertices | indices | attributes                        | instances | size¹     |
| --- | ---    | ---       | ---            | ---          | ---      | ---     | ---                               | ---       | ---       |
| 0   | Solid1 | TRIANGLES | 1              | 1,958        | 2,248    | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 31.98 KB  |
| 1   | Solid1 | TRIANGLES | 1              | 26,174       | 20,968   | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 345.76 KB |
| 2   | Solid1 | TRIANGLES | 1              | 29,654       | 19,239   | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 351.07 KB |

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

