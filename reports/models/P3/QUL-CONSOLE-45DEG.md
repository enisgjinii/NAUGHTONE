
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
| #   | name | rootName | bboxMin                      | bboxMax                    | renderVertexCount¹ | uploadVertexCount | uploadNaiveVertexCount |
| --- | ---  | ---      | ---                          | ---                        | ---                | ---               | ---                    |
| 0   |      | Solid4   | -1.08718, -0.55816, -0.80046 | -0.36854, 0.74182, -0.1705 | 223,266            | 43,234            | 43,234                 |

¹ Expected number of vertices processed by the vertex shader for one render
  pass, without considering the vertex cache.

² Expected number of vertices uploaded to GPU, assuming each Accessor
  is uploaded only once. Actual number uploaded may be higher, 
  dependent on the implementation and vertex buffer layout.

³ Expected number of vertices uploaded to GPU, assuming each Primitive
  is uploaded once, duplicating vertex attributes shared among Primitives.



 MESHES
 ────────────────────────────────────────────
| #   | name   | mode      | meshPrimitives | glPrimitives | vertices | indices | attributes                                        | instances | size¹     |
| --- | ---    | ---       | ---            | ---          | ---      | ---     | ---                                               | ---       | ---       |
| 0   | Solid4 | TRIANGLES | 1              | 720          | 740      | u16     | NORMAL:i8_norm, POSITION:i16_norm, TEXCOORD_0:f32 | 1         | 16.9 KB   |
| 1   | Solid6 | TRIANGLES | 1              | 73,702       | 42,494   | u16     | NORMAL:i8_norm, POSITION:i16_norm                 | 1         | 824.66 KB |

⁴ size estimates GPU memory required by a mesh, in isolation. If accessors are
  shared by other mesh primitives, but the meshes themselves are not reused, then
  the sum of all mesh sizes will overestimate the asset's total size. See "dedup".



 MATERIALS
 ────────────────────────────────────────────
| #   | name         | instances | textures         | alphaMode | doubleSided |
| --- | ---          | ---       | ---              | ---       | ---         |
| 0   | 13 - Default | 1         | baseColorTexture | OPAQUE    | ✓           |
| 1   | Fabric       | 1         |                  | OPAQUE    | ✓           |



 TEXTURES
 ────────────────────────────────────────────
| #   | name | uri | slots            | instances | mimeType  | compression | resolution | size    | gpuSize⁵ |
| --- | ---  | --- | ---              | ---       | ---       | ---         | ---        | ---     | ---      |
| 0   |      |     | baseColorTexture | 1         | image/png |             | 1536x2048  | 6.01 MB | 16.78 MB |

⁵ gpuSize estimates minimum VRAM memory allocation. Older devices may require
  additional memory for GPU compression formats.



 ANIMATIONS
 ────────────────────────────────────────────
No animations found.

