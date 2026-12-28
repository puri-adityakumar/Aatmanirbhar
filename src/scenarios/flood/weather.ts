import * as T from "three";
import { seeded } from "../../environment/build.js";

// One small periodic map for broken reflections, rough plaster and wet paving.
// Red and green store independent slopes, blue carries larger patches of damp.
function surfaceMap() {
  const random = seeded(703);
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  const cells = Array.from({ length: 16 * 16 }, () => random());
  const sample = (x: number, y: number) => cells[(x & 15) + (y & 15) * 16];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = 4 * (x + y * size);
      const row = (v: number) =>
        T.MathUtils.lerp(sample(x >> 3, v), sample((x >> 3) + 1, v), (x % 8) / 8);
      pixels[i] = random() * 255;
      pixels[i + 1] = random() * 255;
      pixels[i + 2] = 255 * T.MathUtils.lerp(row(y >> 3), row((y >> 3) + 1), (y % 8) / 8);
      pixels[i + 3] = 255;
    }
  }
  const map = new T.DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export function monsoon(scene: T.Scene) {
  const grain = surfaceMap();
  const time = { value: 0 };
  const stone = new T.MeshStandardMaterial({ roughness: 0.68 });
  stone.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: grain };
    shader.fragmentShader =
      "uniform sampler2D grain;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      vec3 p = cameraPosition - vViewPosition * mat3(viewMatrix);
      vec2 st = p.xz + vec2(.45, 1.) * p.y;
      vec3 grit = texture2D(grain, st * .46).rgb;
      vec3 wash = texture2D(grain, st * .13).rgb;
      diffuseColor.rgb *= .71 + .19 * grit.r + .24 * grit.b + .15 * wash.b;
      diffuseColor.rgb *= .46 + .54 * smoothstep(-.19, .48, p.y + .14 * grit.b);
      if (length(p.xz)>24.) {
        vec2 block = fract(vec2((p.x+p.z)*.46,p.y*.325));
        diffuseColor.rgb *= 1.-.54*step(.29,block.x)*step(.38,block.y);
      }
      if (abs(p.y) < .009) {
        float wet = smoothstep(.28,.7,wash.b + .35*grit.b);
        float shine = pow(1. - abs(normalize(vViewPosition * mat3(viewMatrix)).y), 2.);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24,.31,.38), shine * wet);
        diffuseColor.rgb *= 1. - .31 * wet;
      }
      `,
      );
  };
  const water = new T.Mesh(
    new T.PlaneGeometry(84, 84, 100, 100).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: { t: time, grain: { value: grain }, rise: { value: 0 } },
      vertexShader: `
        uniform float t, rise;
        varying vec3 world;
        void main() {
          world = position;
          world.y = -.235 + rise + .027*sin(position.x*2.1 + position.z*2.6 - t*2.9)
            + .022*sin(position.z*5.3 + position.x*.9 + t*3.1);
          gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
        }`,
      fragmentShader: `
        uniform float t;
        uniform sampler2D grain;
        varying vec3 world;
        void main() {
          vec2 p = world.xz;
          vec3 eye = cameraPosition - world;
          float d = length(eye);
          vec3 a = texture2D(grain, p * vec2(.048,.13) - vec2(.008,.037)*t).rgb;
          vec3 b = texture2D(grain, p.yx * vec2(.23,.11) + vec2(.058,.009)*t).rgb;
          vec2 slope = (a.xy + b.yx - 1.)*.19 + (vec2(a.z,b.z)-.5)*.22;
          vec3 n = normalize(vec3(slope.x, 1., slope.y));
          float glancing = 1. - clamp(dot(n,eye/d),0.,1.);
          vec3 tint = mix(vec3(.055,.067,.064), vec3(.195,.154,.085), a.b);
          vec3 sky = mix(vec3(.09,.16,.19), vec3(.45,.62,.74), b.b);
          vec3 c = mix(tint,sky,pow(glancing, 3.6));
          // Approximate the auto and retaining wall in the chop without
          // rendering an extra scene pass or allocating a reflection target.
          vec2 delta = p - vec2(-2.36,-2.15);
          float autoShade = 1. - smoothstep(.65,1.7,length(delta*vec2(1.,.72)));
          c *= 1. - .65*autoShade;
          float along = dot(eye.xz,delta) / max(1.,length(eye.xz));
          float across = abs(dot(normalize(eye.xz+vec2(.001)),vec2(delta.y,-delta.x))) + slope.x*2.7;
          float mask = (1.-smoothstep(.35,.98,across))*smoothstep(.3,1.,along)*(1.-smoothstep(1.6,3.5,along));
          c = mix(c,mix(vec3(.01,.09,.065),vec3(.51,.3,.049),smoothstep(.44,.78,b.b)),.75*mask);
          c *= .64+.36*smoothstep(.0,1.5,abs(p.x-1.7));
          // A broken streak under each amber shop light, in world space.
          float lamps = abs(fract((p.x + 2.8 + slope.x*6.)/6.) - .5);
          c += vec3(.76,.38,.12) * (1.-smoothstep(.008,.095,lamps))
            * smoothstep(.36,.74,b.r) * smoothstep(0.,5.,-p.y);
          // Randomised birth time and centre keep the rain rings independent.
          vec2 cell = p*3.4;
          vec3 seed = textureLod(grain,(floor(cell)+.5)/128.,0.).rgb;
          float age = fract(t * (1.4 + seed.z) + seed.x*8.);
          float r = length(fract(cell)-.23-.54*seed.yz);
          float ring = (1.-smoothstep(.007,.029,abs(r-.23*age)))*(1.-age);
          c += vec3(.23,.29,.31) * ring * (1.-smoothstep(6.,15.,d));
          gl_FragColor = vec4(mix(c,vec3(.4,.52,.59),smoothstep(14.,39.,d)),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  scene.add(water);

  const rand = seeded(657);
  const streaks: number[] = [];
  for (let i = 0; i < 3500; i++) {
    const x = rand() * 29 - 14,
      y = rand() * 11,
      z = rand() * 31 - 18;
    // Suppress streaks inside the covered school porch and under shop awnings.
    if ((z < -8.9 && x > 1.6 && x < 10) || z > 9.4 || (x > 5.95 && z > 1.8)) continue;
    streaks.push(x, y, z, x, y, z);
  }
  const positions = new T.BufferGeometry();
  positions.setAttribute("position", new T.Float32BufferAttribute(streaks, 3));
  const rain = new T.LineSegments(
    positions,
    new T.ShaderMaterial({
      uniforms: { t: time, opacity: { value: 1 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float t;
      varying float alpha;
      void main() {
        float tail = float(gl_VertexID % 2);
        float y = mod(position.y - t*(8.7+1.4*sin(position.x*5.)), 11.);
        vec3 p = vec3(position.x - y*.144, y-.25, position.z) + tail*vec3(-.052,.36,0.);
        alpha = (.45-.35*tail)*smoothstep(.45,3.,distance(p,cameraPosition));
        gl_Position = projectionMatrix * viewMatrix * vec4(p,1.);
      }`,
      fragmentShader: `
      uniform float opacity;
      varying float alpha;
      void main() { gl_FragColor = vec4(.78,.89,.99,alpha*opacity); }`,
    }),
  );
  scene.add(rain);
  return {
    stone,
    update(seconds: number, elapsed: number, reduced: boolean, low: boolean) {
      // Leave a guaranteed dry margin even at the highest crest.
      water.material.uniforms.rise.value = 0.112 * (1 - Math.exp(-elapsed / 20));
      time.value = seconds * (reduced ? 0.22 : 1);
      rain.material.uniforms.opacity.value = reduced ? 0.5 : 1;
      positions.setDrawRange(0, reduced ? 960 : low ? 2700 : streaks.length / 3);
    },
    dispose() {
      grain.dispose();
    },
  };
}
