'use strict';

// Both Roman squares use a reflected camera for wet paving. Its plane is
// fixed in world space, even as the eye follows the slope of the street.
window.piazzaReflection = function (scene, camera, eye, slope) {
  const T = THREE;
  const mirror = new T.PerspectiveCamera();
  const reflectionSize = new T.Vector2();
  const mirrorTarget = new T.WebGLRenderTarget(768, 480, {
    minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true
  });
  const n = new T.Vector3(0, 1, -slope).normalize();
  const e = eye / Math.hypot(1, slope);
  const flip = new T.Matrix4().set(
    1, 0, 0, 0,
    0, 1-2*n.y*n.y, -2*n.y*n.z, -2*e*n.y,
    0, -2*n.z*n.y, 1-2*n.z*n.z, -2*e*n.z,
    0, 0, 0, 1
  );
  mirror.matrixAutoUpdate = mirror.matrixWorldAutoUpdate = false;

  function reflect(renderer) {
    const { surface, rain } = scene.userData;
    if (!surface) return;
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirror.matrixWorld.copy(flip).multiply(camera.matrixWorld);
    mirror.matrixWorldInverse.copy(mirror.matrixWorld).invert();
    const wet = rain.visible;
    surface.visible = rain.visible = false;
    renderer.setRenderTarget(mirrorTarget);
    renderer.render(scene, mirror);
    renderer.setRenderTarget(null);
    renderer.getDrawingBufferSize(reflectionSize);
    surface.visible = true;
    rain.visible = wet;
  }

  return { reflect, mirrorTarget, reflectionSize };
};

// The additive lamp halos share a draw, including in the reflection.
// Offsets are in camera space so every halo continues to face the visitor.
window.piazzaLights = function (scene, profile) {
  const centers = [], offsets = [], colors = [], indices = [];
  function add(x, y, d, radius, tint, strength) {
    const first = centers.length / 3;
    for (const u of [-1, 1]) for (const v of [-1, 1]) {
      centers.push(x, y, -d);
      offsets.push(u, v, radius);
      colors.push(tint[0]*strength, tint[1]*strength, tint[2]*strength);
    }
    indices.push(first, first+2, first+1, first+1, first+2, first+3);
  }
  function build() {
    const T = THREE;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(centers, 3));
    geometry.setAttribute('offset', new T.Float32BufferAttribute(offsets, 3));
    geometry.setAttribute('radiance', new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    const material = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute vec3 offset, radiance;
        varying vec2 st;
        varying vec3 tint;
        void main() {
          st = offset.xy;
          tint = radiance;
          vec4 center = modelViewMatrix * vec4(position, 1.);
          center.xy += st * offset.z;
          gl_Position = projectionMatrix * center;
        }`,
      fragmentShader: `varying vec2 st;
        varying vec3 tint;
        void main() {
          float r = length(st);
          if (r >= 1.) discard;
          ${profile}
          gl_FragColor = vec4(tint, falloff);
        }`
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  return { add, build };
};

// Short-lived concentric impacts, with independent start times per cobble.
window.rainRipples = `
vec2 rainImpact(vec2 p, float time) {
  vec2 cell = p * 4.;
  float seed = fract(dot(floor(cell), vec2(.75487767,.56984029)));
  float age = fract(time * 1.96 + 31. * seed);
  vec2 delta = fract(cell) - .5 + .13 * sin(vec2(77.,45.) * seed);
  float radius = length(delta);
  float wave = radius - age * .34;
  return (delta / max(.012,radius)) * sin(81.*wave)
    * exp(-440.*wave*wave) * (1.-age) * smoothstep(0.,.13,age);
}`;
