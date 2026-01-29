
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
| #   | name       | rootName | bboxMin                      | bboxMax                    | renderVertexCount¹ | uploadVertexCount | uploadNaiveVertexCount |
| --- | ---        | ---      | ---                          | ---                        | ---                | ---               | ---                    |
| 0   | Root Scene | Solid104 | 18.03026, -0.30762, -0.72649 | 20.02046, 0.99234, 0.65337 | 157,698            | 30,160            | 30,160                 |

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
| 0   | Solid104 | TRIANGLES | 1              | 5,044        | 2,832    | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 55.75 KB  |
| 1   | Solid105 | TRIANGLES | 1              | 47,522       | 27,328   | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 531.08 KB |

⁴ size estimates GPU memory required by a mesh, in isolation. If accessors are
  shared by other mesh primitives, but the meshes themselves are not reused, then
  the sum of all mesh sizes will overestimate the asset's total size. See "dedup".



 MATERIALS
 ────────────────────────────────────────────
| #   | name                | instances | textures | alphaMode | doubleSided |
| --- | ---                 | ---       | ---      | ---       | ---         |
| 0   | Plastic - Black     | 1         |          | OPAQUE    |             |
| 1   | Kvadrat - Moss 0012 | 1         |          | OPAQUE    |             |



 TEXTURES
 ────────────────────────────────────────────
No textures found.


 ANIMATIONS
 ────────────────────────────────────────────
No animations found.

