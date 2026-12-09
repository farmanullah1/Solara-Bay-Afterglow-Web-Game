const fs = require('fs');
const animSrc = fs.readFileSync(require.resolve('three/src/renderers/webgl/WebGLAnimation.js'), 'utf8');
console.log('WebGLAnimation.js:');
console.log(animSrc);
