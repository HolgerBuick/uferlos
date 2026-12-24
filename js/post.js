// Leuchten (Bloom), Farbstimmung und Randabdunklung als Nachbearbeitung. Faellt auf direktes Zeichnen zurueck, wenn das Geraet es nicht kann.
import * as T from '../vendor/three.module.min.js';
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function createPost(gl) {
  const ok = gl.capabilities.isWebGL2 && (gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float'));
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), sc = new T.Scene(); quad.frustumCulled = false; sc.add(quad);
  const mat = (fs, u, x = {}) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;' + fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false, ...x });
  const down = mat(`uniform sampler2D t;uniform vec2 p;uniform float cut;void main(){vec3 c=texture2D(t,v).rgb*4.;c+=texture2D(t,v+p).rgb+texture2D(t,v-p).rgb+texture2D(t,v+vec2(p.x,-p.y)).rgb+texture2D(t,v-vec2(p.x,-p.y)).rgb;c/=8.;float l=max(c.r,max(c.g,c.b));c*=cut>0.?smoothstep(cut,cut*2.2,l):1.;gl_FragColor=vec4(min(c,vec3(12.)),1.);}`, { t: null, p: new T.Vector2(), cut: 0 });
  const up = mat(`uniform sampler2D t;uniform vec2 p;void main(){vec3 c=texture2D(t,v+vec2(p.x*2.,0.)).rgb+texture2D(t,v-vec2(p.x*2.,0.)).rgb+texture2D(t,v+vec2(0.,p.y*2.)).rgb+texture2D(t,v-vec2(0.,p.y*2.)).rgb;c+=2.*(texture2D(t,v+p).rgb+texture2D(t,v-p).rgb+texture2D(t,v+vec2(p.x,-p.y)).rgb+texture2D(t,v-vec2(p.x,-p.y)).rgb);gl_FragColor=vec4(c/12.*.85,1.);}`, { t: null, p: new T.Vector2() }, { blending: T.AdditiveBlending, transparent: true });
  const mix = mat(`uniform sampler2D t,b;uniform float k,hit,slow;uniform vec3 tint;
vec3 aces(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.76)return c;float d=.24,n=1.-d*d/(p+d-.76);c*=n/p;float g=1.-1./(.15*(p-n)+1.);return mix(c,vec3(n),g);}
void main(){vec2 d=v-.5;float r=dot(d,d);vec2 o=d*r*(.001+hit*.05);vec3 c=vec3(texture2D(t,v+o).r,texture2D(t,v).g,texture2D(t,v-o).b)+texture2D(b,v).rgb*k;
float g=dot(c,vec3(.3,.6,.1));c=mix(c,vec3(g)*vec3(.62,.95,1.2),slow*.45);c*=1.-r*.42;c=aces(c*tint);c=mix(c*12.92,1.055*pow(max(c,1e-4),vec3(1./2.4))-.055,step(.0031308,c));
c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.;gl_FragColor=vec4(c,1.);}`, { t: null, b: null, k: .4, hit: 0, slow: 0, tint: new T.Color(1, 1, 1) });
  let main = null, chain = [], on = ok, W = 1, H = 1;
  const pass = (m, to) => { quad.material = m; gl.setRenderTarget(to); gl.render(sc, cam); };
  return {
    ok, get on() { return on; }, set on(v) { on = v && ok; },
    resize(w, h) { W = Math.max(2, w | 0); H = Math.max(2, h | 0); if (!ok) return; main?.dispose(); chain.forEach(c => c.dispose()); const o = { type: T.HalfFloatType, depthBuffer: false };
      main = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: 4 }); chain = []; let a = W, b = H; const n = Math.max(3, Math.min(6, Math.floor(Math.log2(H)) - 4)); for (let i = 0; i < n; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); chain.push(new T.WebGLRenderTarget(a, b, o)); } },
    render(scene, camera, fx) {
      if (!on || !main) { gl.setRenderTarget(null); gl.render(scene, camera); return; }
      gl.setRenderTarget(main); gl.render(scene, camera); const auto = gl.autoClear; gl.autoClear = false;
      let src = main; chain.forEach((c, i) => { down.uniforms.t.value = src.texture; down.uniforms.p.value.set(1 / src.width, 1 / src.height); down.uniforms.cut.value = i ? 0 : 1.05; pass(down, c); src = c; });
      for (let i = chain.length - 1; i > 0; i--) { up.uniforms.t.value = chain[i].texture; up.uniforms.p.value.set(1 / chain[i].width, 1 / chain[i].height); pass(up, chain[i - 1]); }
      const u = mix.uniforms; u.t.value = main.texture; u.b.value = chain[0].texture; u.hit.value = fx.hit; u.slow.value = fx.slow; pass(mix, null); gl.autoClear = auto;
    },
  };
}
