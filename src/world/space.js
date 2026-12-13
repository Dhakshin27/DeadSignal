import * as THREE from 'three';

const NOISE = `
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float v=0.,a=.5;for(int i=0;i<3;i++){v+=a*noise(p);p*=2.03;a*=.5;}return v;}`;

export function makeEarth(radius, position) {
  const group = new THREE.Group(); group.position.copy(position);
  const sun = new THREE.Vector3(-0.45, 0.65, 0.6).normalize();
  const mat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, sun: { value: sun } },
    vertexShader: `varying vec3 vP;varying vec3 vN;varying vec3 vW;
      void main(){vP=normalize(position);vN=normalize(mat3(modelMatrix)*normal);
      vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform float time;uniform vec3 sun;varying vec3 vP;varying vec3 vN;varying vec3 vW;${NOISE}
      void main(){
        float a=time*.004;mat3 r=mat3(cos(a),0,sin(a),0,1,0,-sin(a),0,cos(a));
        vec3 p=r*vP;
        float land=fbm(p*5.+vec3(3.1,1.7,8.2));
        float detail=fbm(p*19.);
        vec3 ocean=mix(vec3(.010,.050,.140),vec3(.018,.115,.235),detail);
        vec3 ground=mix(vec3(.055,.110,.050),vec3(.210,.165,.095),smoothstep(.4,.62,detail));
        vec3 col=mix(ocean,ground,smoothstep(.505,.53,land+detail*.04));
        float c=fbm(p*8.+vec3(fbm(p*5.)*2.6)+vec3(time*.002));
        col=mix(col,vec3(.82,.85,.88),smoothstep(.50,.72,c));
        float d=max(dot(vN,sun),0.);
        col*=.05+d*1.25;
        float rim=pow(1.-max(dot(normalize(cameraPosition-vW),vN),0.),2.6);
        col=mix(col,vec3(.22,.50,.95),rim*(.25+d*.75));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), mat));
  const halo = new THREE.ShaderMaterial({
    transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `varying vec3 vN;varying vec3 vW;void main(){vN=normalize(mat3(modelMatrix)*normal);
      vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vN;varying vec3 vW;void main(){
      float d=dot(normalize(vW-cameraPosition),vN);
      float i=pow(clamp(d/.34,0.,1.),2.4);
      gl_FragColor=vec4(vec3(.20,.48,1.)*i,i);}`,
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(radius * 1.045, 48, 32), halo));
  group.userData.update = (t) => { mat.uniforms.time.value = t; };
  return group;
}

export function makeStars(count = 1800, radius = 260) {
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    v.randomDirection().multiplyScalar(radius);
    pos.set([v.x, v.y, v.z], i * 3);
    const b = Math.pow(Math.random(), 3) * 0.9 + 0.1;
    col.set([b, b, b * (0.9 + Math.random() * 0.25)], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size: 1.3, sizeAttenuation: false, vertexColors: true, depthWrite: false }));
}
