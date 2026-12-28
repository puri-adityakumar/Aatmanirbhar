import { MeshStandardMaterial, Vector3 } from "three";

// One opaque draw per actor. Each vertex carries roughness, skin mask, detail
// selector and metalness. Both thread and iris coordinates precede skinning.
export function castMaterial() {
  const material = new MeshStandardMaterial({ vertexColors: true });
  const gaze = new Vector3(0, 0, 1);
  material.userData.gaze = gaze;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.castGaze = { value: gaze };
    const varyings = "varying vec4 vFinish;\nvarying vec2 vDetail;\n";
    shader.vertexShader =
      varyings +
      "attribute vec4 finish;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vFinish = finish;
        vDetail = finish.z > .75
          ? vec2(position.x + .58 * position.z, position.y + .16 * position.x)
          : position.xy;`,
      );
    shader.fragmentShader =
      varyings +
      "uniform vec3 castGaze;\n" +
      shader.fragmentShader
        .replace(
          "#include <metalnessmap_fragment>",
          `#include <metalnessmap_fragment>
        roughnessFactor = vFinish.x;
        metalnessFactor = vFinish.w;
        // Reduce the contrast of each set of threads as it becomes subpixel.
        if (vFinish.z > .75) {
          vec2 thread = vDetail * vec2(3.1, 3.6);
          vec2 footprint = fwidth(thread);
          vec2 visible = smoothstep(vec2(.25), vec2(.92), footprint)
                       * (1. - smoothstep(vec2(1.15), vec2(2.65), footprint));
          diffuseColor.rgb *= 1. + .067 * dot(visible, cos(thread));
        } else if (vFinish.z > .25) {
          // The cornea, limbus, iris and pupil share one curved, clipped eye
          // surface. The opening of the lid determines how much iris is visible.
          // Move the iris within the existing eye surface. Undo the vertical
          // lid scale in texture space so squinting clips a round pupil.
          vec2 p = vec2(vDetail.x, vDetail.y * castGaze.z) - castGaze.xy - vec2(0., 1.05);
          float r = length(p);
          float px = clamp(fwidth(r), .28, 1.9);
          vec3 iris = mix(vec3(.032,.010,.005), vec3(.18,.069,.021), clamp(.48-.068*p.y,0.,1.));
          iris *= 1. - .84 * smoothstep(5.8, 7.1, r);
          iris = mix(vec3(.006,.003,.004), iris, smoothstep(3.6-px,3.6+px,r));
          diffuseColor.rgb = mix(iris, diffuseColor.rgb, smoothstep(7.15-px,7.15+px,r));
          float glint = 1. - smoothstep(1.28-px,1.28+px,length(p-vec2(2.6,2.4)));
          totalEmissiveRadiance += vec3(.75,.83,.87) * glint;
        }`,
        )
        .replace(
          "#include <lights_fragment_end>",
          `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          // Warm diffuse wrap across the terminator of the office's sun.
          // Reuse the shadowed incident light, leaving specular highlights intact.
          float nl = dot(normal, directLight.direction);
          float wrap = max(0., (nl + .23) / 1.23) - max(0., nl);
          reflectedLight.directDiffuse += diffuseColor.rgb * directLight.color
              * vec3(1., .57, .36) * (RECIPROCAL_PI * wrap * vFinish.y);
        #endif
        if (vFinish.z > .25 && vFinish.z < .75) {
          reflectedLight.directSpecular *= .28;
          reflectedLight.indirectSpecular *= .36;
        }
        if (vFinish.z > .75) {
          float grazing = 1. - saturate(dot(normal, geometryViewDir));
          reflectedLight.indirectDiffuse *= 1. + .6 * grazing * grazing;
        }`,
        );
  };
  return material;
}
