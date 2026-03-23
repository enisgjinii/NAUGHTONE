const fs = require('fs');

const data = fs.readFileSync('public/models-compressed/Model_1.glb');
console.log(data.length);
