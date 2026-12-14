import * as THREE from './assets/three/three.module.min.js'

const figure = document.querySelector('.glyph')
const source = figure.querySelector('img')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

async function animateGlyph() {
  await source.decode()
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { alpha: true })
  if (!context) return
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true })
  const scene = new THREE.Scene()
  const camera = new THREE.Camera()

  // Sample ink density from the original drawing, including the sparse right edge.
  const sample = document.createElement('canvas')
  const w = sample.width = source.naturalWidth
  const h = sample.height = source.naturalHeight
  const ctx = sample.getContext('2d')
  ctx.drawImage(source, 0, 0)
  const pixels = ctx.getImageData(0, 0, w, h).data
  const positions = []
  for (let i = 0; i < w*h; i++) {
    const ink = 1 - pixels[4*i]/255
    if (ink > .04) positions.push((i%w)/w, Math.floor(i/w)/h, ink)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  const uniforms = {
    phase: { value: 0 }, size: { value: 1 },
    pointer: { value: new THREE.Vector2(-1,-1) }, pressure: { value: 0 }
  }
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthTest: false,
    vertexShader: `
      uniform float phase, pressure, size;
      uniform vec2 pointer;
      varying float light;
      void main(){
        vec2 p = position.xy;
        vec2 seed = fract(sin(vec2(dot(p,vec2(76.7,192.1)),dot(p,vec2(39.3,91.4))))*42758.5);
        float front = .26 + .19*cos(phase);
        float air = smoothstep(front-.14,front+.19,p.x+.04*sin(9.*p.y+phase));
        vec2 d = (p-pointer)*vec2(1.8,1.);
        float touch = pressure*exp(-18.*dot(d,d));
        float lift = min(1., air+touch);
        float depth = (seed.y-.5)*lift;
        p.x += lift*seed.x*seed.x*(.11-.08*cos(phase)) + .06*depth;
        p.y += lift*(.04*sin(phase+seed.x*6.28+5.*p.x)+.19*depth);
        p += touch*vec2(-d.y,d.x)*.58;
        light = position.z*(1.-lift*(.22+.54*seed.x))* (1.-smoothstep(.84,1.,p.x));
        gl_Position = vec4(2.*p.x-1.,1.-2.*p.y,depth,1.);
        gl_PointSize = max(1.,size*(1.45+lift*(.4+depth)));
      }`,
    fragmentShader: `
      varying float light;
      void main(){
        float soft = 1.-smoothstep(.26,.68,length(gl_PointCoord-.5));
        gl_FragColor = vec4(.94,.93,.90,light*soft);
      }`
  })
  const glyph = new THREE.Points(geometry,material)
  glyph.frustumCulled = false
  scene.add(glyph)
  figure.append(canvas)
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,2))
    renderer.setSize(figure.clientWidth,figure.clientHeight,false)
    uniforms.size.value = canvas.width/w
  }
  new ResizeObserver(resize).observe(figure)
  resize()
  function disturb(e){
    const rect = canvas.getBoundingClientRect()
    uniforms.pointer.value.set((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height)
    uniforms.pressure.value = 1
  }
  canvas.onpointerdown = canvas.onpointermove = disturb
  let previous = 0
  function frame(now){
    const dt = Math.min(.06,(now-previous)/1000)
    previous = now
    uniforms.phase.value = (uniforms.phase.value+dt*Math.PI/10)%(Math.PI*2)
    uniforms.pressure.value *= Math.exp(-dt*1.5)
    renderer.render(scene,camera)
    figure.classList.add('ready')
  }
  let visible = false
  function update(){
    const active = visible && !reduced.matches && !document.hidden && !context.isContextLost()
    renderer.setAnimationLoop(active ? frame : null)
    if (!active) figure.classList.remove('ready')
  }
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update() }).observe(figure)
  reduced.addEventListener('change',update)
  document.addEventListener('visibilitychange',update)
  canvas.addEventListener('webglcontextlost',update)
  canvas.addEventListener('webglcontextrestored',update)
}
animateGlyph().catch(console.error)
