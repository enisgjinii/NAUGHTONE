const fs = require('fs');
const file = fs.readFileSync('public/models-compressed/P3/QUL-CONSOLE-RIGHT.glb');
const magic = file.readUInt32LE(0);
if (magic === 0x46546C67) {
  const jsonLength = file.readUInt32LE(12);
  const jsonChunk = file.subarray(20, 20 + jsonLength).toString('utf8');
  const gltf = JSON.parse(jsonChunk);
  const meshNames = gltf.meshes.map(m => m.name);
  console.log("  Meshes:", meshNames);
}
