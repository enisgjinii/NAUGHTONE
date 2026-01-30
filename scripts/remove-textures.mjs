import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

async function removeTextures() {
  await MeshoptDecoder.ready;
  await MeshoptEncoder.ready;
  
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 
      'meshopt.decoder': MeshoptDecoder,
      'meshopt.encoder': MeshoptEncoder 
    });
    
  const doc = await io.read('public/models-compressed/P3/QUL-CONSOLE-45DEG.glb');
  
  // Remove all textures
  for (const texture of doc.getRoot().listTextures()) {
    console.log('Removing texture:', texture.getName() || 'unnamed');
    texture.dispose();
  }
  
  // Clear base color textures from materials
  for (const mat of doc.getRoot().listMaterials()) {
    mat.setBaseColorTexture(null);
    mat.setNormalTexture(null);
    mat.setMetallicRoughnessTexture(null);
    console.log('Cleared textures from material:', mat.getName());
  }
  
  await io.write('public/models-compressed/P3/QUL-CONSOLE-45DEG-notex.glb', doc);
  console.log('Done! Saved without textures.');
}

removeTextures().catch(console.error);
