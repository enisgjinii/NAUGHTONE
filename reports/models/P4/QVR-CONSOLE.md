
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
| #   | name       | rootName                 | bboxMin                      | bboxMax                   | renderVertexCount¹ | uploadVertexCount | uploadNaiveVertexCount |
| --- | ---        | ---                      | ---                          | ---                       | ---                | ---               | ---                    |
| 0   | Root Scene | P4-HBS-116-CON-TOP-PANEL | -0.14996, -0.30759, -0.77619 | 0.14999, 0.12793, 0.00377 | 142,896            | 26,134            | 26,134                 |

¹ Expected number of vertices processed by the vertex shader for one render
  pass, without considering the vertex cache.

² Expected number of vertices uploaded to GPU, assuming each Accessor
  is uploaded only once. Actual number uploaded may be higher, 
  dependent on the implementation and vertex buffer layout.

³ Expected number of vertices uploaded to GPU, assuming each Primitive
  is uploaded once, duplicating vertex attributes shared among Primitives.



 MESHES
 ────────────────────────────────────────────
| #   | name                     | mode      | meshPrimitives | glPrimitives | vertices | indices | attributes                        | instances | size¹     |
| --- | ---                      | ---       | ---            | ---          | ---      | ---     | ---                               | ---       | ---       |
| 0   | P4-HBS-116-CON-TOP-PANEL | TRIANGLES | 1              | 560          | 560      | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 8.4 KB    |
| 1   | P4-HBS-116-CON-FOAM      | TRIANGLES | 1              | 3,050        | 1,527    | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 32.04 KB  |
| 2   | Solid2                   | TRIANGLES | 1              | 44,022       | 24,047   | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 480.56 KB |

⁴ size estimates GPU memory required by a mesh, in isolation. If accessors are
  shared by other mesh primitives, but the meshes themselves are not reused, then
  the sum of all mesh sizes will overestimate the asset's total size. See "dedup".



 MATERIALS
 ────────────────────────────────────────────
| #   | name                | instances | textures | alphaMode | doubleSided |
| --- | ---                 | ---       | ---      | ---       | ---         |
| 0   | P4- Oak             | 1         |          | OPAQUE    |             |
| 1   | Kvadrat - Moss 0012 | 1         |          | OPAQUE    |             |
| 2   | Plastic - Black     | 1         |          | OPAQUE    |             |



 TEXTURES
 ────────────────────────────────────────────
No textures found.


 ANIMATIONS
 ────────────────────────────────────────────
No animations found.

