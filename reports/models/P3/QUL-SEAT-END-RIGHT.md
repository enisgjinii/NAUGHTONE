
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
| #   | name       | rootName                 | bboxMin                     | bboxMax                    | renderVertexCount¹ | uploadVertexCount | uploadNaiveVertexCount |
| --- | ---        | ---                      | ---                         | ---                        | ---                | ---               | ---                    |
| 0   | Root Scene | P3-MOD-240-MIDDLE-DEC013 | 5.27338, -0.55816, -0.80053 | 6.02333, 0.74182, -0.13044 | 161,550            | 34,225            | 34,225                 |

¹ Expected number of vertices processed by the vertex shader for one render
  pass, without considering the vertex cache.

² Expected number of vertices uploaded to GPU, assuming each Accessor
  is uploaded only once. Actual number uploaded may be higher, 
  dependent on the implementation and vertex buffer layout.

³ Expected number of vertices uploaded to GPU, assuming each Primitive
  is uploaded once, duplicating vertex attributes shared among Primitives.



 MESHES
 ────────────────────────────────────────────
| #   | name                                 | mode      | meshPrimitives | glPrimitives | vertices | indices | attributes                        | instances | size¹     |
| --- | ---                                  | ---       | ---            | ---          | ---      | ---     | ---                               | ---       | ---       |
| 0   | P3-MOD-240-MIDDLE-DEC013             | TRIANGLES | 1              | 10,354       | 8,140    | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 135.38 KB |
| 1   | P3-MOD-240-END-RIGHT-UPHOLSTERY-SEAT | TRIANGLES | 1              | 43,496       | 26,085   | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 495.74 KB |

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

