/**
 * Thread shaders. One instanced draw: instance = thread, vertex = (segment, side) of a
 * screen-space ribbon. No vertex buffers at all: u and side come from gl_VertexID.
 *
 * Layout texture (RGBA32F, 32 x 16): row = layoutIndex * 8 + lane, texel = knot (x, y, hw, glow).
 * String texture (RG16F, nodes x strings): R = pluck displacement px, G = energy.
 */

export const VERTEX = /* glsl */ `#version 300 es
precision highp float;
precision highp int;

uniform sampler2D uLayout;
uniform sampler2D uString;
uniform vec4 uMeta[16];     // per lane: slotStart, slotEnd, tone (-1 = default mix), opacity
uniform vec4 uFx[2];        // intensity, front, pulses, braid
uniform float uBlend;
uniform vec2 uRes;          // viewport css px
uniform float uDpr;
uniform float uTime;
uniform float uThreads;
uniform float uSegments;
uniform float uPluck;
uniform float uLife;        // 0 = reduced motion (no wander)
uniform vec4 uIntro;        // spread, front, weave, glyph

out vec4 vA;                // u, slot, hash, side
out vec4 vB;                // tension, glow, intensity, front
out vec3 vC;                // pulses, px.x, px.y
out vec2 vD;                // tone (0..1 across the palette), opacity

vec4 knot(int row, int i) {
  return texelFetch(uLayout, ivec2(clamp(i, 0, 31), row), 0);
}

void evalLane(int row, float u, out vec4 c, out vec2 tn) {
  float f = clamp(u, 0.0, 1.0) * 31.0;
  int i = min(int(floor(f)), 30);
  float t = f - float(i);
  vec4 p0 = knot(row, i - 1);
  vec4 p1 = knot(row, i);
  vec4 p2 = knot(row, i + 1);
  vec4 p3 = knot(row, i + 2);
  float t2 = t * t;
  float t3 = t2 * t;
  c = 0.5 * (2.0 * p1 + (p2 - p0) * t + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2 + (3.0 * p1 - p0 - 3.0 * p2 + p3) * t3);
  vec4 d = 0.5 * ((p2 - p0) + 2.0 * (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t + 3.0 * (3.0 * p1 - p0 - 3.0 * p2 + p3) * t2);
  tn = d.xy;
}

int laneOf(int layoutIndex, float slot) {
  int base = layoutIndex * 8;
  int lane = 0;
  for (int r = 0; r < 8; r++) {
    vec4 m = uMeta[base + r];
    if (slot >= m.x && slot < m.y) lane = r;
  }
  return lane;
}

// Thread position for one layout. Returns center in xy, ribbon position in zw.
vec4 placeIn(int layoutIndex, float slot, float u, float braid, float hash, out float glow, out vec2 look) {
  int lane = laneOf(layoutIndex, slot);
  vec4 meta = uMeta[layoutIndex * 8 + lane];
  vec4 c; vec2 tn;
  evalLane(layoutIndex * 8 + lane, u, c, tn);
  float span = max(meta.y - meta.x, 1e-4);
  float local = ((slot - meta.x) / span) * 2.0 - 1.0;
  float twist = sin(u * 22.0 + hash * 6.2831 + uTime * 0.35 * uLife);
  // Braid works in px (capped), so a full-screen field only jitters while a thin cable twists.
  float lateral = mix(local * c.z, twist * min(c.z, 22.0), braid * 0.85);
  vec2 nrm = normalize(vec2(-tn.y, tn.x) + vec2(1e-5));
  glow = c.w;
  look = meta.zw;
  return vec4(c.xy, c.xy + nrm * lateral);
}

vec2 threadPos(float u, float slot, float hash, out float tension, out float glow, out vec4 fx, out vec2 look) {
  float jit = fract(hash * 7.31);
  float lead = uBlend * 1.75 - u * 0.6 - jit * 0.15;
  float c = clamp(lead, 0.0, 1.0);
  float m = c * c * (3.0 - 2.0 * c);

  float gA; float gB; vec2 lA; vec2 lB;
  vec4 a = placeIn(0, slot, u, uFx[0].w, hash, gA, lA);
  vec4 b = placeIn(1, slot, u, uFx[1].w, hash, gB, lB);
  // Lane look: tone -1 means "default mix", which is this thread's own violet..indigo tone.
  float defTone = fract(hash * 3.17) / 3.0;
  float toneA = lA.x < 0.0 ? defTone : lA.x;
  float toneB = lB.x < 0.0 ? defTone : lB.x;
  look = vec2(mix(toneA, toneB, m), mix(lA.y, lB.y, m));
  vec2 center = mix(a.xy, b.xy, m);
  vec2 pos = mix(a.zw, b.zw, m);
  // Intro: every thread starts collapsed on the centerline, then forks outward.
  pos = mix(center, pos, uIntro.x);

  glow = mix(gA, gB, m);
  fx = mix(uFx[0], uFx[1], m);

  // Slow organic wander so the field never looks drawn by a ruler.
  float wander = sin(u * 7.0 + hash * 40.0 + uTime * 0.55) * 2.6 + sin(u * 13.0 - hash * 17.0 + uTime * 0.31) * 1.4;
  pos.y += wander * uLife * uIntro.x * (0.35 + 0.65 * smoothstep(0.0, 0.4, fx.x));

  vec2 st = texture(uString, vec2(u, slot)).rg;
  pos.y += st.r * uPluck * uIntro.x;
  tension = clamp(abs(st.r) * 0.018 + st.g * 0.004, 0.0, 1.0) * uPluck;
  return pos;
}

void main() {
  float slot = (float(gl_InstanceID) + 0.5) / uThreads;
  float hash = fract(sin(slot * 311.7 + 17.0) * 43758.5453);
  int seg = gl_VertexID >> 1;
  float side = float((gl_VertexID & 1) * 2 - 1);
  float u = float(seg) / uSegments;
  float e = 0.5 / uSegments;

  float tension; float glow; vec4 fx;
  float t0; float g0; vec4 f0; vec2 l0; vec2 look;
  vec2 p = threadPos(u, slot, hash, tension, glow, fx, look);
  // A fully hidden lane draws nothing at all (no fill, no stray light).
  if (look.y < 0.003) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec2 pa = threadPos(max(u - e, 0.0), slot, hash, t0, g0, f0, l0);
  vec2 pb = threadPos(min(u + e, 1.0), slot, hash, t0, g0, f0, l0);

  vec2 dir = pb - pa;
  float len = length(dir);
  dir = len > 1e-4 ? dir / len : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);

  float halfW = 3.6 + tension * 2.5;      // css px, includes the soft halo
  vec2 q = p + nrm * side * halfW;

  vec2 clip = vec2(q.x / uRes.x * 2.0 - 1.0, 1.0 - q.y / uRes.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);

  vA = vec4(u, slot, hash, side);
  vB = vec4(tension, glow, fx.x, min(fx.y, uIntro.y));
  vC = vec3(fx.z, p.x, p.y);
  vD = look;
}
`;

export const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;

uniform sampler2D uText;
uniform vec2 uRes;
uniform float uPhase;       // pulse clock (time integrated with scroll speed)
uniform float uTime;
uniform float uLife;
uniform vec4 uIntro;        // spread, front, weave, glyph
uniform vec4 uHi0;          // x, hw, strength, hue (claims band)
uniform vec4 uHi1;          // x, hw, strength, hue (review gate)
uniform vec2 uHiAxis;       // per band: 0 = vertical (at x), 1 = horizontal (at y)

in vec4 vA;
in vec4 vB;
in vec3 vC;
in vec2 vD;
out vec4 outColor;

const vec3 VIOLET = vec3(0.486, 0.227, 0.929);
const vec3 INDIGO = vec3(0.388, 0.325, 0.949);
const vec3 LAV    = vec3(0.714, 0.667, 0.998);
const vec3 CREAM  = vec3(0.988, 0.976, 0.910);
const vec3 EMBER  = vec3(1.0, 0.656, 0.276);

// Brand palette across tone 0..1: violet, indigo, cream, ember.
vec3 palette(float t) {
  float x = clamp(t, 0.0, 1.0) * 3.0;
  if (x < 1.0) return mix(VIOLET, INDIGO, x);
  if (x < 2.0) return mix(INDIGO, CREAM, x - 1.0);
  return mix(CREAM, EMBER, x - 2.0);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 band(vec4 h, float axis, vec2 p, vec3 base) {
  float d = (mix(p.x, p.y, axis) - h.x) / max(h.y, 1.0);
  float w = exp(-d * d) * h.z;
  vec3 tint = mix(CREAM, EMBER, h.w);
  return base + tint * w * 1.25;
}

void main() {
  float u = vA.x;
  float slot = vA.y;
  float hash = vA.z;
  float d = abs(vA.w);
  float tension = vB.x;
  float glow = vB.y;
  float intensity = vB.z;
  float front = vB.w;

  // Cross-section profile: hot hairline core + soft halo.
  float core = 1.0 - smoothstep(0.1, 0.2, d);
  float halo = exp(-d * d * 7.0) * 0.28;
  float profile = core * 0.85 + halo;

  // Lit part vs unbuilt scaffold, with a bright head riding the front.
  float lit = 1.0 - smoothstep(front - 0.012, front + 0.003, u);
  float head = exp(-pow((u - front) / 0.014, 2.0)) * (1.0 - smoothstep(0.96, 1.0, front));
  float base = mix(0.1, 0.62, lit);

  // Travelling pulses: a subset of threads carry a comet.
  float carries = step(hash, 0.35 + 0.55 * vC.x);
  float speed = 0.07 + 0.13 * fract(hash * 13.7);
  float head2 = fract(uPhase * speed + fract(hash * 5.13) * 3.0);
  float behind = head2 - u;
  float comet = behind >= 0.0 ? exp(-behind * 14.0) : exp(-behind * behind * 9000.0);
  float pulse = comet * carries * vC.x * lit;

  vec3 tint = palette(vD.x);
  vec3 col = tint * base * glow;
  col += LAV * pulse * 0.95;
  col = mix(col, CREAM, clamp(tension * 0.85, 0.0, 0.85) * lit);
  col += CREAM * head * 1.1;

  col = band(uHi0, uHiAxis.x, vC.yz, col);
  col = band(uHi1, uHiAxis.y, vC.yz, col);

  // Intro weave: threads that cross the name light up in cream, left to right.
  // Uniform branch: after the intro the mask is never sampled.
  if (uIntro.w > 0.001) {
    vec2 scr = vec2(vC.y, vC.z) / uRes;
    float cover = texture(uText, scr).r;
    float sweep = 1.0 - smoothstep(uIntro.z * 1.3 - 0.3, uIntro.z * 1.3, scr.x);
    col += CREAM * cover * uIntro.w * sweep * 1.15;
  }

  col *= intensity * profile * vD.y;
  // Faint dither: additive blending on near-black bands badly otherwise.
  col += (hash12(gl_FragCoord.xy + uTime) - 0.5) / 255.0 * 1.5 * step(0.001, profile * vD.y);
  outColor = vec4(max(col, 0.0), 1.0);
}
`;
