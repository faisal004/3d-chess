import type { MeshStandardMaterial } from "three";

type Finish = "stone" | "brocade" | "metal" | "linen";
type Compile = MeshStandardMaterial["onBeforeCompile"];

const common = `
  varying vec3 vCarving;
  float carvingHash(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float carvingNoise(vec3 p) {
    vec3 cell = floor(p);
    vec3 lerpAt = fract(p);
    lerpAt = lerpAt * lerpAt * (3.0 - 2.0 * lerpAt);
    float lower = mix(
      mix(carvingHash(cell), carvingHash(cell + vec3(1, 0, 0)), lerpAt.x),
      mix(carvingHash(cell + vec3(0, 1, 0)), carvingHash(cell + vec3(1, 1, 0)), lerpAt.x),
      lerpAt.y
    );
    vec3 high = cell + vec3(0, 0, 1);
    float upper = mix(
      mix(carvingHash(high), carvingHash(high + vec3(1, 0, 0)), lerpAt.x),
      mix(carvingHash(high + vec3(0, 1, 0)), carvingHash(high + vec3(1, 1, 0)), lerpAt.x),
      lerpAt.y
    );
    return mix(lower, upper, lerpAt.z);
  }
`;

const surfaces: Record<Finish, string> = {
  stone: `
    float broad = carvingNoise(vCarving * 10.0);
    float salt = carvingNoise(vCarving * 82.0);
    float pores = smoothstep(0.64, 0.84, carvingNoise(vCarving * 229.0));
    float rockVein = sin(vCarving.y * 53.0 + vCarving.z * 23.0 + broad * 11.5);
    diffuseColor.rgb *= 0.79 + broad * 0.24 + salt * 0.14 - pores * 0.14 + rockVein * 0.021;
    float modelRelief = (salt - 0.5) * 0.0007 - pores * 0.0003;
  `,
  brocade: `
    float surfaceGrain = carvingNoise(vCarving * 92.0);
    float sweep = atan(vCarving.z, vCarving.x);
    vec2 panel = vec2(sweep * 14.0 / 6.283185, vCarving.y * 18.0);
    vec2 local = fract(panel + vec2(floor(panel.y) * 0.5, 0.0)) - 0.5;
    local.x += 0.075 * sin(local.y * 5.0);
    float weave = sin(sweep * 198.0 + 0.1 * sin(vCarving.y * 310.0))
      * sin(vCarving.y * 263.0);
    float tip = 0.178 - abs(local.y) * 0.20;
    float outline = abs(abs(local.x) + abs(local.y) * 0.67 - tip);
    float ornament = (1.0 - smoothstep(0.018, 0.049, outline)) * (1.0 - smoothstep(0.13, 0.24, abs(local.y)));
    float stem = (1.0 - smoothstep(0.010, 0.026, abs(local.x))) * smoothstep(0.03, 0.104, abs(local.y));
    float filament = max(ornament, stem * 0.70);
    float fade = 1.0 - smoothstep(0.08, 0.24, length(fwidth(panel)));
    diffuseColor.rgb *= 0.9 + surfaceGrain * 0.18 + weave * 0.038 * fade;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.268, 0.098) * (0.74 + surfaceGrain * 0.52), filament * fade * 0.65);
    float modelRelief = ornament * 0.0007 + (surfaceGrain - 0.5) * 0.00038;
  `,
  linen: `
    float weaveFade = 1.0 - smoothstep(0.9, 2.8, length(fwidth(vCarving.xy * 560.0)));
    float warp = sin((vCarving.x + vCarving.z * 0.37) * 480.0) * sin(vCarving.y * 535.0);
    float dye = carvingNoise(vCarving * 8.3);
    float fuzz = carvingNoise(vCarving * 109.0);
    diffuseColor.rgb *= 0.74 + dye * 0.28 + fuzz * 0.13 + warp * weaveFade * 0.067;
    float modelRelief = (warp * weaveFade * 0.00026 + dye * 0.00054);
  `,
  metal: `
    float age = carvingNoise(vCarving * 21.0 + 1.9);
    float oxidation = smoothstep(0.51, 0.77, age);
    float flecks = carvingNoise(vCarving * 145.0);
    diffuseColor.rgb *= 0.89 + flecks * 0.16;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.63, 0.46, 0.32), oxidation * 0.65);
    float modelRelief = (flecks - 0.5) * 0.00052;
  `,
};

export function identifyFinish(materialName: string, sculptedCloth: boolean): Finish {
  if (/Gold|Brass|Plate|Mail/.test(materialName)) return "metal";
  if (materialName.endsWith("Brocade") || (sculptedCloth && /Side Cloth|Side Body/.test(materialName))) return "brocade";
  return "stone";
}

export function finishShader(finish: Finish): Compile {
  return (shader) => {
    shader.vertexShader = `varying vec3 vCarving;\n${shader.vertexShader.replace("#include <begin_vertex>", `
      #include <begin_vertex>
      vCarving = transformed;
    `)}`;
    shader.fragmentShader = `${common}\n${shader.fragmentShader.replace("#include <color_fragment>", `
      #include <color_fragment>
      ${surfaces[finish]}
    `).replace("#include <normal_fragment_maps>", `
      #include <normal_fragment_maps>
      vec3 detailDx = dFdx(-vViewPosition);
      vec3 detailDy = dFdy(-vViewPosition);
      vec3 detailCrossX = cross(detailDy, normal);
      vec3 detailCrossY = cross(normal, detailDx);
      float detailDet = dot(detailDx, detailCrossX);
      vec3 detailGradient = dFdx(modelRelief) * detailCrossX + dFdy(modelRelief) * detailCrossY;
      normal = normalize(abs(detailDet) * normal - sign(detailDet) * detailGradient);
    `)}`;
  };
}
