const fs = require('fs');
const file = fs.readFileSync('public/models-compressed/P3/QUL-SEAT-90DEG.glb');
const magic = file.readUInt32LE(0);
if (magic === 0x46546C67) {
  const jsonLength = file.readUInt32LE(12);
  const jsonChunk = file.subarray(20, 20 + jsonLength).toString('utf8');
  const gltf = JSON.parse(jsonChunk);
  const meshIdx = gltf.meshes.findIndex(m => m.name === 'P3-MOD-240-MIDDLE-DEC008');
  const mesh = gltf.meshes[meshIdx];
  const primitive = mesh.primitives[0];
  const accessor = gltf.accessors[primitive.attributes.POSITION];
  const bufferView = gltf.bufferViews[accessor.bufferView];
  const binChunkOffset = 20 + jsonLength + 8;
  const binData = file.subarray(binChunkOffset + bufferView.byteOffset, binChunkOffset + bufferView.byteOffset + bufferView.byteLength);
  const stride = bufferView.byteStride || 12;
  const positions = [];
  for(let i=0; i<accessor.count; i++) {
    positions.push({
      x: binData.readFloatLE(i*stride),
      y: binData.readFloatLE(i*stride + 4),
      z: binData.readFloatLE(i*stride + 8)
    });
  }
  function clusterPointsXZ(points, radius) {
    const clusters = [];
    const assigned = new Set();
    for (let i = 0; i < points.length; i++) {
      if (assigned.has(i)) continue;
      const cluster = [points[i]];
      assigned.add(i);
      const queue = [i];
      while (queue.length > 0) {
        const cur = queue.shift();
        for (let j = 0; j < points.length; j++) {
          if (assigned.has(j)) continue;
          const dx = points[cur].x - points[j].x;
          const dz = points[cur].z - points[j].z;
          if (Math.sqrt(dx*dx + dz*dz) < radius) {
            cluster.push(points[j]);
            assigned.add(j);
            queue.push(j);
          }
        }
      }
      clusters.push(cluster);
    }
    return clusters;
  }
  const c = clusterPointsXZ(positions, 0.25);
  console.log('Clusters:', c.length);
  for(let i=0; i<c.length; i++) {
    console.log('Cluster ' + i + ': ' + c[i].length + ' points');
  }
}
