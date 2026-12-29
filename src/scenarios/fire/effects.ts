import * as T from "three";
import { seeded } from "../../environment/build.js";
import { paint } from "./paint.ts";

// Tileable, seeded noise shared by the plume and the light behind the kitchen glass.
function turbulence() {
  const random = seeded(94);
  const field = paint((c, size) => {
    const pixels = c.createImageData(size, size);
    const grid = Float32Array.from({ length: 256 * 256 }, () => random());
    const mix = T.MathUtils.lerp;
    for (let i = 0; i < size * size; i++) {
      let value = 0;
      for (let n = 4; n <= 128; n *= 2) {
        const x = ((i % size) * n) / size,
          y = (Math.floor(i / size) * n) / size;
        const dx = x % 1,
          dy = y % 1;
        const at = (a: number, b: number) => grid[((x + a) & (n - 1)) + 256 * ((y + b) & (n - 1))];
        value += (mix(mix(at(0, 0), at(1, 0), dx), mix(at(0, 1), at(1, 1), dx), dy) * 1.68) / n;
      }
      pixels.data[i * 4] = value * 285;
      pixels.data[i * 4 + 3] = 255;
    }
    c.putImageData(pixels, 0, 0);
  }, 256);
  field.colorSpace = T.NoColorSpace;
  field.wrapS = field.wrapT = T.RepeatWrapping;
  return field;
}

export function kitchenFire(parent: T.Group) {
  const uniforms = { noiseMap: { value: turbulence() }, seconds: { value: 0 } };
  const light = new T.PointLight("#ff6115", 13, 5, 1.6);
  light.position.set(-2.23, 1.42, 0.64);
  const glass = new T.Mesh(
    new T.PlaneGeometry(1.03, 1.18),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `
      varying vec2 st;
      void main() {
        st = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
      fragmentShader: `
      uniform sampler2D noiseMap;
      uniform float seconds;
      varying vec2 st;
      void main() {
        vec2 p = st * vec2(1.8, .7) - vec2(0., seconds * .31);
        float wave = texture2D(noiseMap,p * .6).r;
        p.x += .34 * wave;
        float flames = texture2D(noiseMap,p).r + .43 * texture2D(noiseMap,p * 2.6).r;
        float heat = flames + .26 * wave - .8 * st.y - .16;
        vec3 color = mix(vec3(.055,.008,.002), vec3(.92,.055,.002), smoothstep(-.36,.28,heat));
        color = mix(color,vec3(1.,.48,.016),smoothstep(.24,.67,heat));
        color = mix(color,vec3(1.,.93,.5),smoothstep(.62,.92,heat));
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  glass.position.set(-2.24, 1.43, 0.152);
  parent.add(glass, light);

  // Elliptical billows at several depths give parallax without a raymarch.
  const smoke = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms,
      vertexShader: `
        varying vec2 st;
        varying float seed;
        uniform float seconds;
        void main() {
          st = uv;
          seed = instanceMatrix[3].z;
          vec4 center = instanceMatrix[3];
          center.x += .12 * sin(seconds * .82 + seed * 14.);
          center.y += .07 * cos(seconds * .52 + seed * 10.);
          vec4 pos = modelViewMatrix * center;
          pos.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
          gl_Position = projectionMatrix * pos;
        }`,
      fragmentShader: `
        varying vec2 st;
        varying float seed;
        uniform float seconds;
        uniform sampler2D noiseMap;
        void main() {
          vec2 uv = vec2(st.x, st.y * .65) + vec2(seed,-seconds * .042);
          float grain = texture2D(noiseMap, uv).r;
          float n = texture2D(noiseMap, uv * 2.2 + vec2(seconds * .027,grain * .16)).r;
          float density = .63 * grain + .37 * n;
          float edge = length(st * 2. - 1.);
          float alpha = (1. - smoothstep(.04,.96,edge + density * .42 - .21)) * (.69 - .32 * n);
          vec3 tint = mix(vec3(.021,.014,.013),vec3(.26,.23,.2),density * density);
          tint += vec3(.28,.053,.012) * (1. - st.y) * (1. - smoothstep(.5,2.5,seed));
          gl_FragColor = vec4(tint,alpha);
          #include <colorspace_fragment>
        }`,
    }),
    22,
  );
  const random = seeded(834);
  for (let i = 0; i < smoke.count; i++) {
    const t = i / smoke.count;
    const matrix = new T.Matrix4().makeScale(3.5 + random() * 2, 1.7 + random() * 1.2, 1);
    matrix.setPosition(
      -2.2 + 4.5 * t + (random() - 0.5) * 2,
      2.33 + random() * 0.4,
      0.65 + random() * 4,
    );
    smoke.setMatrixAt(i, matrix);
  }
  smoke.renderOrder = 5;
  parent.add(smoke);
  return (time: number) => {
    uniforms.seconds.value = time;
    light.intensity = 14 + 1.65 * Math.sin(7 * time) + Math.cos(13 * time);
  };
}
