import * as THREE from './assets/three/three.module.min.js'

const canvas = document.querySelector('canvas')
const renderer = new THREE.WebGLRenderer({canvas, alpha:true})
const scene = new THREE.Scene()
const camera = new THREE.Camera()
const uniforms = {
  phase:{value:0}, aspect:{value:1}, pixel:{value:1},
  hand:{value:new THREE.Vector2()}, force:{value:0}
}

// Each row is a continuous thread. Stable random offsets keep the dust
// attached to its parent thread even when the surface opens up.
const mobile = matchMedia('(max-width: 700px)').matches
const rows = mobile ? 144 : 232
const samples = mobile ? 800 : 1440
const points = new Float32Array(rows*samples*3)
for(let i=0;i<rows;i++){
  const v = 2*(i+Math.random()*.75)/rows-1
  for(let j=0;j<samples;j++){
    const k = 3*(i*samples+j)
    points[k] = 2.4*(j+Math.random())/samples-1.2
    points[k+1] = v
    points[k+2] = Math.random()
  }
}
const geometry = new THREE.BufferGeometry()
geometry.setAttribute('position',new THREE.BufferAttribute(points,3))
const material = new THREE.ShaderMaterial({
  uniforms, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false,
  vertexShader:`
  uniform float phase, aspect, pixel, force;
  uniform vec2 hand;
  varying vec4 ink;
  void main(){
    float t=phase, x=position.x, v=position.y, seed=position.z;
    float portrait=1.-smoothstep(.5,1.3,aspect);
    float strand=fract(sin(137.1*v)*1375.3);
    float a=4.2*x+1.7*sin(2.9*x-t)+t+v*1.9;
    float r=(.32+.14*cos(4.*x+t))*v;
    float z=r*cos(a);
    float y=.245*sin(3.45*x-t+.5)+.085*sin(6.*x+2.*t)
            +r*sin(a)+.055*sin(8.*x+4.*v+t)+.13*x;
    vec2 p=vec2(x+.18*z,y)/(1.-.28*z);
    p.y*=1.-.44*portrait;
    p.y+=portrait*(.38*x-.06);
    vec2 d=(p-hand)*vec2(aspect,1.);
    float pull=force*exp(-3.8*length(d));
    p+=pull*vec2(-d.y/aspect,d.x)*2.3;
    // A moving band of noise unravels the weave and closes behind it.
    float band=exp(-5.*pow(abs(x-.72*cos(t)+.24*v),2.));
    float loose=clamp(.018+.48*band+.9*pull+.35*pow(strand,12.),0.,1.);
    float dust=pow(seed,5.);
    vec2 drift=vec2(sin(seed*7851.+t),cos(seed*3812.-t));
    p+=drift*dust*loose*vec2(.48/aspect,.72);
    float bright=(.11+.42*pow(strand,4.))*(.74+z)*(.95-.6*dust);
    vec3 color=mix(vec3(.55,.66,.83),vec3(1.,.91,.74),smoothstep(-.32,.29,z));
    if(abs(v-.42)<.009){color=vec3(1.,.21,.055);bright=.88;}
    ink=vec4(color,bright*mix(1.48,1.22,portrait));
    gl_Position=vec4(p,z,1.);
    gl_PointSize=pixel*(1.35+seed*.8+1.5*dust*loose);
  }`,
  fragmentShader:`
  varying vec4 ink;
  void main(){
    float falloff=1.-smoothstep(.04,.5,length(gl_PointCoord-.5));
    gl_FragColor=vec4(ink.rgb,ink.a*falloff);
  }`
})
const field = new THREE.Points(geometry,material)
field.frustumCulled=false
scene.add(field)
function resize(){
  const {clientWidth:w,clientHeight:h}=canvas
  const ratio=Math.min(devicePixelRatio,2)
  renderer.setPixelRatio(ratio)
  renderer.setSize(w,h,false)
  uniforms.aspect.value=w/h
  uniforms.pixel.value=ratio*Math.max(.85,w/(mobile?500:1400))
}
resize()
window.addEventListener('resize',resize)
const target=new THREE.Vector2()
let impulse=0
function touch(e){
  target.set(2*e.clientX/canvas.clientWidth-1,1-2*e.clientY/canvas.clientHeight)
  impulse=1
}
canvas.onpointermove=canvas.onpointerdown=touch
canvas.onpointerleave=e=>{if(e.pointerType==="mouse") impulse=0}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let previous=0
renderer.setAnimationLoop(now=>{
  const dt=Math.min(.05,(now-previous)/1000)
  previous=now
  if(!reduced.matches) uniforms.phase.value=(uniforms.phase.value+dt*Math.PI/16)%(2*Math.PI)
  uniforms.hand.value.lerp(target,1-Math.exp(-dt*7))
  uniforms.force.value+=(impulse-uniforms.force.value)*(1-Math.exp(-dt*4))
  impulse*=Math.exp(-dt*.85)
  renderer.render(scene,camera)
})
