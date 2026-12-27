import * as T from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
// Local axes are metres. The desktop is y=0, the floor is y=-0.75.
export async function buildDesk(sc, renderer, assets, loaded = (asset) => {}) {
  // Start the network work before constructing the smaller desk props.
  const load = new T.TextureLoader();
  const textures = Promise.all(
    ["color", "normal", "arm", "env"].map(async (name) => {
      const loader = name === "env" ? new HDRLoader() : load;
      const texture = await loader.loadAsync(assets[name]);
      loaded(name);
      return texture;
    }),
  );
  function std(color, roughness = 0.7, metalness = 0, opts = {}) {
    return new T.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      ...opts,
    });
  }
  function add(g, m, x, y, z, p = sc) {
    const o = new T.Mesh(g, m);
    p.add(o);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;

    return o;
  }
  function group(x, y, z, ry = 0, p = sc) {
    const a = new T.Group();
    a.position.set(x, y, z);
    a.rotation.y = ry;
    p.add(a);
    return a;
  }
  function box(p, m, w, h, d, x, y, z, b = 0) {
    return add(
      b > 0
        ? new RoundedBoxGeometry(w, h, d, 2, b)
        : new T.BoxGeometry(w, h, d),
      m,
      x,
      y,
      z,
      p,
    );
  }
  function cyl(p, m, r1, r2, h, x, y, z, n = 50) {
    return add(new T.CylinderGeometry(r1, r2, h, n), m, x, y, z, p);
  }
  function lathe(p, m, points) {
    return add(
      new T.LatheGeometry(
        points.map(([x, y]) => new T.Vector2(x, y)),
        96,
      ),
      m,
      0,
      0,
      0,
      p,
    );
  }
  function pipe(p, m, arr, rad, steps = 36) {
    return add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(arr.map((v) => new T.Vector3(...v))),
        steps,
        rad,
        12,
        false,
      ),
      m,
      0,
      0,
      0,
      p,
    );
  }
  function flatMerge(list, p, mat) {
    const gs = list.map((o) => {
      o.updateMatrix();
      const g = o.geometry.index
        ? o.geometry.toNonIndexed()
        : o.geometry.clone();
      g.applyMatrix4(o.matrix);
      p.remove(o);

      return g;
    });
    const mesh = add(mergeGeometries(gs), mat, 0, 0, 0, p);
    gs.forEach((g) => g.dispose());
    return mesh;
  }
  function contact(p, x, z, w, d, str, expo = 2, y = 0.00023) {
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { shadow: { value: str }, shape: { value: expo } },
      vertexShader:
        "varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 tex;uniform float shadow;uniform float shape;
 void main(){vec2 t=abs(2.*tex-1.); float v=pow(pow(t.x,shape)+pow(t.y,shape),1./shape);
  gl_FragColor=vec4(0.11,0.055,0.024,(1.-smoothstep(0.45,1.,v))*shadow);}`,
    });
    const o = new T.Mesh(new T.PlaneGeometry(w, d), m);
    p.add(o);
    o.position.set(x, y, z);
    o.rotation.x = -Math.PI / 2;

    return o;
  }
  const matWood = std("#dea46e", 0.81);
  box(sc, matWood, 1.42, 0.041, 0.848, 0.04, -0.0205, 0.085, 0.004);
  const iron = std("#1b3940", 0.35, 0.64);
  const plaster = std("#276467", 0.85);
  const yellow = std("#f9ac00", 0.136, 0.015);
  const glaze = std("#ffc654", 0.22);
  const tea = std("#3e1e08", 0.105, 0.005);
  const mug = group(-0.03, 0, 0.021, 0.03);
  lathe(mug, yellow, [
    [0, 0.0016],
    [0.03, 0.0016],
    [0.031, 0.0001],
    [0.034, 0.0001],
    [0.035, 0.0016],
    [0.037, 0.003],
    [0.039, 0.006],
    [0.04, 0.013],
    [0.0408, 0.073],
    [0.0418, 0.092],
    [0.0414, 0.0932],
    [0.0408, 0.0938],
    [0.0398, 0.0941],
    [0.0388, 0.094],
    [0.038, 0.0932],
    [0.0376, 0.092],
    [0.0372, 0.02],
    [0.036, 0.012],
    [0.029, 0.008],
    [0, 0.008],
  ]);
  pipe(
    mug,
    yellow,
    [
      [0.038, 0.077, 0],
      [0.053, 0.0785, 0],
      [0.066, 0.069, 0],
      [0.068, 0.051, 0],
      [0.063, 0.035, 0],
      [0.053, 0.024, 0],
      [0.039, 0.021, 0],
    ],
    0.00545,
  );
  const rim = add(
    new T.TorusGeometry(0.0398, 0.00065, 8, 96),
    glaze,
    0,
    0.09393,
    0,
    mug,
  );
  rim.rotation.x = Math.PI / 2;
  const teaSurface = add(
    new T.CircleGeometry(0.03785, 96, 0, Math.PI * 2),
    tea,
    0,
    0.081,
    0,
    mug,
  );
  teaSurface.rotation.x = -Math.PI / 2;
  const ring = add(
    new T.TorusGeometry(0.0369, 0.001, 9, 96),
    tea,
    0,
    0.081,
    0,
    mug,
  );
  ring.rotation.x = Math.PI / 2;
  const t = { value: 11 },
    wave = { value: 0 };
  tea.onBeforeCompile = (s) => {
    s.uniforms.uT = t;
    s.uniforms.amount = wave;
    s.vertexShader =
      "varying vec3 cupLocal;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ncupLocal=position;",
      );
    s.fragmentShader =
      "varying vec3 cupLocal;uniform float uT;uniform float amount;\n" +
      s.fragmentShader
        .replace(
          "#include <normal_fragment_maps>",
          `
 #include <normal_fragment_maps>
 vec2 v=cupLocal.xy*26.4;
 float rad=length(v+vec2(0.003));
 float pulse=amount;
 vec2 waveDir=v/max(.012,rad)*sin(27.*rad-19.*uT)*.125+vec2(sin(10.*v.y+13.*uT),sin(9.*v.x-13.*uT))*.066;
 normal=normalize(normal+mat3(viewMatrix)*vec3(pulse*waveDir.x,0.0,-pulse*waveDir.y));
 `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
 vec3 wr=transformDirectionByInverseViewMatrix(normal,viewMatrix);
 vec3 dir=reflect(normalize(-transformDirectionByInverseViewMatrix(vViewPosition,viewMatrix)),wr);
 float band=dir.y*1.68+.17*dir.x+.28*v.y;
 float gleam=smoothstep(.76,.82,band)*(1.-smoothstep(1.1,1.17,band));
 float slat=smoothstep(.03,.11,abs(fract(dir.x*5.3)-.5));
 outgoingLight=outgoingLight*(.46+.54*(1.-smoothstep(.52,.98,rad)))+vec3(.07,.09,.126)*slat*gleam*(1.-smoothstep(.75,1.,rad));
 #include <opaque_fragment>
 `,
        );
  };
  contact(mug, 0, 0, 0.141, 0.141, 0.43);
  contact(mug, 0, 0, 0.092, 0.092, 0.72);
  let foam = [];
  const teaFoam = std("#b66a31", 0.25);
  for (let i = 0; i < 34; i++) {
    const a = i * 0.067 + 2.4,
      rad = 0.0343 + 0.0017 * Math.cos(i * 8.77),
      sz = 0.00019 + 0.0006 * (0.5 + 0.5 * Math.sin(i * 3.66));
    foam.push(
      add(
        new T.SphereGeometry(sz, 8, 5),
        teaFoam,
        rad * Math.cos(a),
        0.0811,
        rad * Math.sin(a),
        mug,
      ),
    );
  }
  flatMerge(foam, mug, teaFoam);
  // Bound paper notebook, elastic, fabric ribbon and pen
  const pad = group(0.16, 0, 0.073, -0.255);
  const cover = std("#d84b34", 0.64),
    paper = std("#f6e9d0", 0.9),
    edge = std("#dfc7a4", 0.85),
    band = std("#873226", 0.89);
  for (const y of [0.0017, 0.01825])
    box(pad, cover, 0.145, 0.0034, 0.206, 0, y, 0, 0.0016);
  box(pad, cover, 0.0087, 0.0181, 0.205, -0.07, 0.01, 0, 0.0037);
  box(pad, paper, 0.136, 0.014, 0.199, -0.0006, 0.0101, 0, 0.002);
  const layers = [];
  for (let i = 0; i < 15; i++)
    layers.push(
      box(pad, edge, 0.1355, 0.00018, 0.1993, -0.0006, 0.004 + i * 0.000809, 0),
    );
  flatMerge(layers, pad, edge);
  box(pad, band, 0.007, 0.001, 0.207, 0.052, 0.0201, 0, 0.00037);
  for (let z of [-1, 1])
    box(pad, band, 0.007, 0.018, 0.0015, 0.052, 0.0103, z * 0.103, 0.0005);
  box(pad, iron, 0.005, 0.00084, 0.038, -0.024, 0.009, 0.108).rotation.y = 0.1;
  contact(pad, 0, 0, 0.205, 0.26, 0.48, 8);
  contact(pad, 0, 0, 0.168, 0.237, 0.54, 10);
  const pen = group(-0.007, 0.0244, 0.006, 0.3, pad);
  const charcoal = std("#0b3138", 0.2, 0.36);
  const gold = std("#f0bb63", 0.28, 0.9);
  function nib(m, a, b, h, z) {
    const c = cyl(pen, m, a, b, h, 0, 0, z, 24);
    c.rotation.x = Math.PI / 2;
    return c;
  }
  nib(charcoal, 0.0043, 0.0041, 0.117, 0);
  nib(gold, 0.0009, 0.0044, 0.012, 0.064);
  nib(iron, 0.0003, 0.00086, 0.003, 0.071);
  nib(gold, 0.00422, 0.00422, 0.0028, -0.018);
  nib(gold, 0.00418, 0.00418, 0.0028, -0.059);
  nib(charcoal, 0.00325, 0.00325, 0.0051, -0.062);
  box(pen, gold, 0.00175, 0.0013, 0.033, 0, 0.005, -0.043, 0.0005);
  contact(pen, 0, 0, 0.018, 0.158, 0.52, 7, -0.0042);
  // Notebook computer
  const lap = group(-0.283, 0, -0.089, 0.18);
  const alloy = std("#acb5bb", 0.33, 0.77),
    graphite = std("#19232b", 0.45, 0.35),
    key = std("#2e3336", 0.5, 0.06);
  box(lap, graphite, 0.317, 0.004, 0.209, 0, 0.0035, 0, 0.0018);
  box(lap, alloy, 0.324, 0.0092, 0.217, 0, 0.0082, 0, 0.004);
  box(lap, graphite, 0.297, 0.0017, 0.101, 0, 0.0123, -0.035, 0.0008);
  const caps = [];
  for (let j = 0; j < 6; j++) {
    for (let i = 0; i < 15; i++) {
      if (j === 5 && i >= 4 && i < 10) continue;
      const space = j === 5 && i === 10;
      caps.push(
        box(
          lap,
          key,
          space ? 0.134 : 0.0176,
          0.00255,
          0.014,
          space ? 0 : (i - 7) * 0.0195,
          0.0145,
          -0.077 + j * 0.0167,
          0,
        ),
      );
    }
  }
  flatMerge(caps, lap, key);
  box(lap, graphite, 0.122, 0.001, 0.071, 0, 0.01255, 0.061, 0.0004);
  box(lap, alloy, 0.121, 0.001, 0.07, 0, 0.01275, 0.061, 0.0004);
  // Key legends
  {
    const c = document.createElement("canvas");
    c.width = 1536;
    c.height = 640;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#efefea";
    ctx.font = "34px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const rows = [
      "⎋ Ⅰ Ⅱ Ⅲ Ⅳ Ⅴ Ⅵ Ⅶ Ⅷ Ⅸ • – + • ▫",
      "~ 1 2 3 4 5 6 7 8 9 0 – + ⌫ ⌫",
      "⇥ Q W E R T Y U I O P [ ] | ⏎",
      '⇪ A S D F G H J K L : " ⏎ ⏎ ⏎',
      "⇧ Z X C V B N M , . / ⇧ ↑ ⇧ ⇧",
      "fn ^ ⌥ ⌘ _ _ _ _ _ _ _ ⌘ ← ↓ →",
    ];
    rows.forEach((row, i) =>
      row.split(" ").forEach((l, j) => {
        if (l !== "_") ctx.fillText(l, 768 + (j - 7) * 101.9, 55 + i * 106.15);
      }),
    );
    const tex = new T.CanvasTexture(c);
    tex.anisotropy = 4;
    const keys = add(
      new T.PlaneGeometry(0.294, 0.101),
      new T.MeshBasicMaterial({
        transparent: true,
        map: tex,
        opacity: 0.66,
        depthWrite: false,
      }),
      0,
      0.01595,
      -0.035,
      lap,
    );
    keys.rotation.x = -Math.PI / 2;
    keys.castShadow = false;
  }
  const lid = group(0, 0.011, -0.104, 0, lap);
  lid.rotation.x = -0.28;
  box(lid, alloy, 0.324, 0.21, 0.006, 0, 0.105, 0, 0.003);
  box(lid, graphite, 0.321, 0.206, 0.003, 0, 0.105, 0.003, 0.0014);
  const screen = std("#142934", 0.18, 0.55, {
    emissive: 0x0a2530,
    emissiveIntensity: 0.65,
  });
  box(lid, screen, 0.309, 0.189, 0.0004, 0, 0.106, 0.0047);
  contact(lap, 0, 0, 0.39, 0.278, 0.49, 7);
  // Terracotta planter with curved leaves
  const pot = group(0.137, 0, -0.204, -0.34);
  pot.name = "plant";
  const terracotta = std("#ac5035", 0.82),
    olive = std("#4f6f2e", 0.48, 0, { side: T.DoubleSide, vertexColors: true });
  lathe(pot, terracotta, [
    [0.0, 0],
    [0.049, 0],
    [0.051, 0.001],
    [0.06, 0.079],
    [0.062, 0.08],
    [0.063, 0.082],
    [0.063, 0.09],
    [0.062, 0.092],
    [0.056, 0.092],
    [0.054, 0.09],
    [0.053, 0.073],
    [0.049, 0.03],
    [0, 0.03],
  ]);
  cyl(pot, std("#412e20"), 0.055, 0.053, 0.007, 0, 0.08, 0);
  contact(pot, 0, 0, 0.175, 0.175, 0.66);
  const leaves = [];
  for (let i = 0; i < 25; i++) {
    const a = i * 2.4,
      level = (i % 5) / 5;
    let g = new T.PlaneGeometry(1, 1, 8, 14),
      pos = g.attributes.position,
      c = [];
    for (let j = 0; j < pos.count; j++) {
      const u = 2 * pos.getX(j),
        v = 0.5 + pos.getY(j),
        h = 0.08 + 0.092 * level;
      const w =
        0.023 *
        Math.pow(Math.max(Math.sin(Math.PI * v), 0), 0.77) *
        (1 - 0.26 * v) *
        u;
      const x = 0.186 * v * (1.05 - 0.81 * level) + 0.013;
      const y =
        0.085 +
        v * (0.19 + 0.11 * level) -
        Math.pow(v, 2.5) * 0.22 * (1.02 - level) +
        0.009 * Math.abs(u) * Math.sin(Math.PI * v);
      pos.setXYZ(
        j,
        Math.cos(a) * x + Math.sin(a) * w,
        y,
        Math.sin(a) * x - Math.cos(a) * w,
      );
      const k = 0.62 + 0.6 * v + 0.16 * Math.sin(a * 31) + 0.27 * (u === 0);
      c.push(k * (1.0 + 0.4 * level), k * 1.12, k * 0.9);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
    g.computeVertexNormals();
    leaves.push(add(g, olive, 0, 0, 0, pot));
  }
  const foliage = flatMerge(leaves, pot, olive);
  // Indirect shadow close to a surface, speckled fired clay, and a soft studio strip reflected in the glaze.
  function finish(m, kind) {
    m.customProgramCacheKey = () => kind;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "varying vec3 labPos;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nlabPos=position;",
        );
      shader.fragmentShader =
        "varying vec3 labPos;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
  float rng=fract(sin(dot(floor(labPos*3100.),vec3(13.35,8.52,23.59)))*4375.883);
  float up=smoothstep(.0,.055,labPos.y);
  outgoingLight*=mix(.57,1.,up);
  ${
    kind === "clay"
      ? `
  outgoingLight*=mix(.88,1.07,rng)*(1.-.42*step(.968,rng));
  outgoingLight*=1.-.27*smoothstep(.05,.078,labPos.y)*(1.-smoothstep(.08,.085,labPos.y));
  `
      : `
  vec3 wn=transformDirectionByInverseViewMatrix(normal,viewMatrix);
  vec3 incident=transformDirectionByInverseViewMatrix(-vViewPosition,viewMatrix);
  vec3 ref=reflect(incident,wn);
  float w=1.-smoothstep(.011,.077,abs(ref.x-.794));
  float mask=smoothstep(-.7,-.47,ref.z)*(1.-smoothstep(.25,.6,ref.z))*(.58+.42*up);
  outgoingLight+=vec3(.25,.33,.39)*w*mask*(.66+.34*smoothstep(-.1,.1,ref.y));
  outgoingLight*=.98+.04*rng;
  `
  }
  #include <opaque_fragment>`,
        );
    };
  }
  finish(yellow, "glaze");
  finish(terracotta, "clay");
  // Thin stack of to-do notes. A curled corner changes the edge silhouette.
  const notes = group(-0.153, 0, 0.137, -0.235);
  const mint = std("#97c9bd", 0.88);
  box(notes, mint, 0.078, 0.0041, 0.078, 0, 0.00223, 0, 0.001);
  contact(notes, 0, 0, 0.108, 0.102, 0.63, 8);
  const slip = new T.PlaneGeometry(0.078, 0.078, 14, 14);
  const a = slip.attributes.position;
  for (let i = 0; i < a.count; i++)
    a.setZ(i, Math.pow(Math.max(0, a.getX(i) - a.getY(i) - 0.042), 2) * 7);
  slip.computeVertexNormals();
  const slipTex = document.createElement("canvas");
  slipTex.width = 512;
  slipTex.height = 512;
  const cx = slipTex.getContext("2d");
  cx.fillStyle = "#b0dacc";
  cx.fillRect(0, 0, 512, 512);
  cx.fillStyle = "#284548";
  cx.font = "bold 35px sans-serif";
  cx.fillText("TODAY", 47, 80);
  cx.fillStyle = "#4b7c78";
  cx.fillRect(45, 102, 420, 3);
  cx.fillStyle = "#203f48";
  cx.font = "italic 68px serif";
  cx.fillText("10.15", 44, 225);
  cx.font = "italic 54px serif";
  cx.fillText("Team sync", 46, 315);
  const smap = new T.CanvasTexture(slipTex);
  smap.colorSpace = T.SRGBColorSpace;
  smap.anisotropy = 4;
  const page = add(
    slip,
    std(0xffffff, 0.81, 0, { map: smap, side: T.DoubleSide }),
    0,
    0.0045,
    0,
    notes,
  );
  page.rotation.x = -Math.PI / 2;

  pipe(
    notes,
    gold,
    [
      [-0.025, 0.0054, -0.022],
      [-0.024, 0.0054, -0.035],
      [-0.021, 0.0054, -0.039],
      [-0.018, 0.0054, -0.037],
      [-0.017, 0.0054, -0.019],
      [-0.021, 0.0054, -0.017],
      [-0.023, 0.0054, -0.021],
      [-0.022, 0.0054, -0.03],
    ],
    0.00044,
  );

  const [color, normal, arm, env] = await textures;
  color.colorSpace = T.SRGBColorSpace;
  for (const map of [color, normal, arm]) {
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(1.45, 2.5);
    map.rotation = Math.PI * 0.5;
    map.center.set(0.5, 0.5);
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
  matWood.color.set(0xe7c8a0);
  matWood.map = color;
  matWood.roughness = 0.735;
  matWood.roughnessMap = arm;
  matWood.normalMap = normal;
  matWood.normalScale.set(0.84, 0.84);
  matWood.aoMap = arm;
  matWood.aoMapIntensity = 0.92;
  env.mapping = T.EquirectangularReflectionMapping;

  sc.environment = env;
  return {
    box,
    std,
    group,
    contact,
    flatMerge,
    matWood,
    iron,
    plaster,
    animate(seconds, intensity) {
      const noise = Math.sin(24 * seconds) + 0.45 * Math.sin(43 * seconds);
      t.value = seconds;
      wave.value = intensity * (1.05 + 0.32 * Math.sin(seconds * 11));
      mug.position.x = -0.03 + intensity * 0.0018 * noise;
      pen.position.x = -0.007 + intensity * 0.014 * Math.sin(seconds * 4);
      pen.rotation.y = 0.3 + intensity * 0.04 * noise;
      lid.rotation.x = -0.28 + 0.024 * intensity * Math.sin(15 * seconds);
      foliage.rotation.z = 0.08 * intensity * Math.sin(9 * seconds);
      foliage.rotation.x = 0.065 * intensity * Math.sin(11 * seconds);
    },
  };
}
