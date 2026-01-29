
 OVERVIEW
 ────────────────────────────────────────────
| key                | value                                                                |
| ---                | ---                                                                  |
| version            | 2.0                                                                  |
| generator          | glTF-Transform v4.3.0                                                |
| extensionsUsed     | EXT_meshopt_compression, KHR_materials_volume, KHR_mesh_quantization |
| extensionsRequired | EXT_meshopt_compression, KHR_mesh_quantization                       |



 SCENES
 ────────────────────────────────────────────
| #   | name | rootName | bboxMin                          | bboxMax                        | renderVertexCount¹ | uploadVertexCount | uploadNaiveVertexCount |
| --- | ---  | ---      | ---                              | ---                            | ---                | ---               | ---                    |
| 0   |      | Solid4   | -108.71891, -55.81243, -80.04774 | -36.85206, 74.18189, -17.04988 | 140,886            | 29,035            | 29,035                 |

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
| 0   | Solid4 | TRIANGLES | 1              | 712          | 712      | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 10.68 KB  |
| 1   | Solid6 | TRIANGLES | 1              | 22,898       | 13,012   | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 254.5 KB  |
| 2   | Solid9 | TRIANGLES | 1              | 23,352       | 15,311   | u16     | NORMAL:i8_norm, POSITION:i16_norm | 1         | 277.91 KB |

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

