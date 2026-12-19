import type { MeshStandardMaterial } from "three";

const sandRelief = `
  varying vec2 vSandPosition;
  float sandHash(vec2 p) {
    p = fract(p * vec2(103.7, 173.3));
    p += dot(p, p + 34.37);
    return fract(p.x * p.y);
  }
  float sandNoise(vec2 p) {
    vec2 cell = floor(p);
    vec2 w = fract(p);
    w = w * w * (3.0 - 2.0 * w);
    return mix(
      mix(sandHash(cell), sandHash(cell + vec2(1.0, 0.0)), w.x),
      mix(sandHash(cell + vec2(0.0, 1.0)), sandHash(cell + vec2(1.0, 1.0)), w.x),
      w.y
    );
  }
`;

export const addSandRelief: MeshStandardMaterial["onBeforeCompile"] = (shader) => {
  shader.vertexShader = `
    varying vec2 vSandPosition;
    ${shader.vertexShader.replace("#include <begin_vertex>", `
      #include <begin_vertex>
      vSandPosition = (modelMatrix * vec4(transformed, 1.0)).xz;
    `)}
  `;

  shader.fragmentShader = `
    ${sandRelief}
    ${shader.fragmentShader.replace("#include <color_fragment>", `
      #include <color_fragment>
      vec2 sand = vSandPosition;
      float crestBend = sandNoise(sand * 0.57) * 8.5 + sandNoise(sand * 1.61) * 3.1;
      float phase = dot(sand, vec2(11.0, 26.0)) + crestBend;
      float rippleStrength = smoothstep(0.23, 0.78, sandNoise(sand * 0.68 + 6.2));
      float detailFade = 1.0 - smoothstep(0.7, 2.7, fwidth(phase));
      float ridge = pow(0.5 + 0.5 * sin(phase), 2.1) * rippleStrength * detailFade;
      float grainFade = 1.0 - smoothstep(0.24, 1.6, length(fwidth(sand * 92.0)));
      float grain = (sandNoise(sand * 92.0) - 0.5) * grainFade;
      float broad = sandNoise(sand * 2.1) * 0.075 + sandNoise(sand * 0.37) * 0.115;
      diffuseColor.rgb *= 0.88 + broad + 0.082 * ridge + 0.072 * grain;
      float relief = ridge * 0.009 + grain * 0.0016;
    `).replace("#include <normal_fragment_maps>", `
      #include <normal_fragment_maps>
      vec3 sandDx = dFdx(-vViewPosition);
      vec3 sandDy = dFdy(-vViewPosition);
      vec3 crossX = cross(sandDy, normal);
      vec3 crossY = cross(normal, sandDx);
      float determinant = dot(sandDx, crossX);
      vec3 gradient = dFdx(relief) * crossX + dFdy(relief) * crossY;
      normal = normalize(abs(determinant) * normal - sign(determinant) * gradient);
    `)}
  `;
};
