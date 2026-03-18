const fs = require('fs');

function check(file) {
  const buf = fs.readFileSync('public/models-compressed/P3/' + file);
  const magic = buf.readUInt32LE(0);
  if (magic !== 0x46546C67) return;
  const jsonLength = buf.readUInt32LE(12);
  const jsonChunk = buf.subarray(20, 20 + jsonLength).toString('utf8');
  const gltf = JSON.parse(jsonChunk);
  
  console.log(file);
  gltf.meshes.forEach(m => {
    let matName = "none";
    if (m.primitives[0].material !== undefined) {
      matName = gltf.materials[m.primitives[0].material].name;
    }
    console.log("  Mesh:", m.name, "-> Mat:", matName);
  });
}

const files = [
  'QUL-CONSOLE-45DEG.glb', 'QUL-CONSOLE-LEFT.glb', 'QUL-CONSOLE-MIDDLE.glb', 'QUL-CONSOLE-RIGHT.glb',
  'QUL-SEAT-90DEG.glb', 'QUL-SEAT-BOOTH.glb', 'QUL-SEAT-END-LEFT.glb', 'QUL-SEAT-END-RIGHT.glb', 'QUL-SEAT-MIDDLE.glb'
];
files.forEach(check);

