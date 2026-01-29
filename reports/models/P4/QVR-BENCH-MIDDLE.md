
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
| #   | name       | rootName                       | bboxMin                       | bboxMax                     | renderVertexCount¹ | uploadVertexCount | uploadNaiveVertexCount |
| --- | ---        | ---                            | ---                           | ---                         | ---                | ---               | ---                    |
| 0   | Root Scene | P4-HBS-116-2R-FOAM-SEAT-END001 | -13.17864, -0.30759, -0.90965 | -12.3786, 0.12242, -0.09265 | 29,598             | 5,195             | 5,195                  |

¹ Expected number of vertices processed by the vertex shader for one render
  pass, without considering the vertex cache.

² Expected number of vertices uploaded to GPU, assuming each Accessor
  is uploaded only once. Actual number uploaded may be higher, 
  dependent on the implementation and vertex buffer layout.

³ Expected number of vertices uploaded to GPU, assuming each Primitive
  is uploaded once, duplicating vertex attributes shared among Primitives.



 MESHES
 ────────────────────────────────────────────
| #   | name                           | mode      | meshPrimitives | glPrimitives | vertices | indices | attributes                        | instances | size¹    |
| --- | ---                            | ---       | ---            | ---          | ---      | ---     | ---                               | ---       | ---      |
| 0   | P4-HBS-116-2R-FOAM-SEAT-END001 | TRIANGLES | 1              | 4,848        | 2,426    | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 50.92 KB |
| 1   | Solid120                       | TRIANGLES | 1              | 5,018        | 2,769    | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 55.03 KB |

⁴ size estimates GPU memory required by a mesh, in isolation. If accessors are
  shared by other mesh primitives, but the meshes themselves are not reused, then
  the sum of all mesh sizes will overestimate the asset's total size. See "dedup".



 MATERIALS
 ────────────────────────────────────────────
| #   | name                | instances | textures | alphaMode | doubleSided |
| --- | ---                 | ---       | ---      | ---       | ---         |
| 0   | Kvadrat - Moss 0012 | 1         |          | OPAQUE    |             |
| 1   | Plastic - Black     | 1         |          | OPAQUE    |             |



 TEXTURES
 ────────────────────────────────────────────
No textures found.


 ANIMATIONS
 ────────────────────────────────────────────
No animations found.

