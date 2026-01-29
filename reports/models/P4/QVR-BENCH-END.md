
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
| #   | name       | rootName                    | bboxMin                       | bboxMax                     | renderVertexCount¹ | uploadVertexCount | uploadNaiveVertexCount |
| --- | ---        | ---                         | ---                           | ---                         | ---                | ---               | ---                    |
| 0   | Root Scene | P4-HBS-116-2R-FOAM-SEAT-END | -11.99104, -0.30757, -0.90967 | -11.0914, 0.12239, -0.09263 | 33,024             | 5,799             | 5,799                  |

¹ Expected number of vertices processed by the vertex shader for one render
  pass, without considering the vertex cache.

² Expected number of vertices uploaded to GPU, assuming each Accessor
  is uploaded only once. Actual number uploaded may be higher, 
  dependent on the implementation and vertex buffer layout.

³ Expected number of vertices uploaded to GPU, assuming each Primitive
  is uploaded once, duplicating vertex attributes shared among Primitives.



 MESHES
 ────────────────────────────────────────────
| #   | name                        | mode      | meshPrimitives | glPrimitives | vertices | indices | attributes                        | instances | size¹    |
| --- | ---                         | ---       | ---            | ---          | ---      | ---     | ---                               | ---       | ---      |
| 0   | P4-HBS-116-2R-FOAM-SEAT-END | TRIANGLES | 1              | 5,176        | 2,590    | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 54.37 KB |
| 1   | Solid10                     | TRIANGLES | 1              | 5,832        | 3,209    | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 63.87 KB |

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

