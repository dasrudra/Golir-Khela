/** The finishing pass: soft glow around the lights, darker corners and a little film grain. */
import * as THREE from 'three'

const VERTEX = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`
const HEADER = `
varying vec2 vUv;
uniform sampler2D image;
uniform sampler2D glow;
uniform vec2 offset;
uniform float time;`

/** Keeps only the bright parts. Values are capped so that small lamps do not flicker. */
const BRIGHT = `${HEADER}
void main() {
  vec3 c = min(texture2D(image, vUv).rgb, vec3(4.0));
  float light = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(c * smoothstep(0.55, 1.3, light), 1.0);
}`
const BLUR = `${HEADER}
void main() {
  vec3 c = texture2D(image, vUv).rgb * 0.2;
  for (int i = 1; i < 6; i++) {
    float f = float(i);
    float w = 0.16 * exp(-f * f * 0.09);
    c += (texture2D(image, vUv + offset * f * 1.5).rgb + texture2D(image, vUv - offset * f * 1.5).rgb) * w;
  }
  gl_FragColor = vec4(c * 0.86, 1.0);
}`
const FINISH = `${HEADER}
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
void main() {
  gl_FragColor = vec4(texture2D(image, vUv).rgb + texture2D(glow, vUv).rgb * 0.45, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec3 c = gl_FragColor.rgb;
  vec2 fromCentre = vUv - 0.5;
  c *= 1.0 - dot(fromCentre, fromCentre) * 0.62;
  float light = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(vec3(light), c, 1.1);
  c += vec3(-0.012, 0.002, 0.014) * (1.0 - light);
  c += (grain(vUv) - 0.5) * 0.022;
  gl_FragColor = vec4(c, 1.0);
}`

const filter = (fragmentShader: string, toneMapped = false) =>
  new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped,
    vertexShader: VERTEX,
    fragmentShader,
    uniforms: {
      image: { value: null },
      glow: { value: null },
      offset: { value: new THREE.Vector2() },
      time: { value: 0 },
    },
  })

const create = () => {
  const half = { type: THREE.HalfFloatType }
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
  const scene = new THREE.Scene()
  screen.frustumCulled = false
  scene.add(screen)
  return {
    main: new THREE.WebGLRenderTarget(1, 1, { ...half, samples: 4 }),
    a: new THREE.WebGLRenderTarget(1, 1, { ...half, depthBuffer: false }),
    b: new THREE.WebGLRenderTarget(1, 1, { ...half, depthBuffer: false }),
    bright: filter(BRIGHT),
    blur: filter(BLUR),
    finish: filter(FINISH, true),
    size: new THREE.Vector2(),
    camera: new THREE.Camera(),
    screen,
    scene,
  }
}
let fx: ReturnType<typeof create> | null = null

export const renderWithGlow = (
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  time: number,
) => {
  const f = (fx ??= create())
  const { x: width, y: height } = renderer.getDrawingBufferSize(f.size)
  const w = Math.max(2, width >> 2)
  const h = Math.max(2, height >> 2)
  f.main.setSize(width, height)
  f.a.setSize(w, h)
  f.b.setSize(w, h)
  const pass = (material: THREE.ShaderMaterial, from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget | null) => {
    material.uniforms.image.value = from.texture
    f.screen.material = material
    renderer.setRenderTarget(to)
    renderer.render(f.scene, f.camera)
  }
  renderer.setRenderTarget(f.main)
  renderer.render(scene, camera)
  pass(f.bright, f.main, f.a)
  for (const spread of [1, 2.6]) {
    f.blur.uniforms.offset.value.set(spread / w, 0)
    pass(f.blur, f.a, f.b)
    f.blur.uniforms.offset.value.set(0, spread / h)
    pass(f.blur, f.b, f.a)
  }
  f.finish.uniforms.glow.value = f.a.texture
  f.finish.uniforms.time.value = time % 10
  pass(f.finish, f.main, null)
}
