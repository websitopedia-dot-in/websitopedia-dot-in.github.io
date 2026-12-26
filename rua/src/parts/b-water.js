/* ---------- sky and water: one picture over the whole screen, split at the line ---------- */
const RINGS = 7;
const backU = {
  tB: { value: null }, uRes: { value: new Vector2(1, 1) }, uLine: { value: 0 }, uPx: { value: 200 }, uRoll: { value: 0 }, uT: { value: 0 }, uX: { value: 0 },
  uS0: { value: col('#fff') }, uS1: { value: col('#fff') }, uW0: { value: col('#fff') }, uW1: { value: col('#fff') },
  uRain: { value: 0 }, uNight: { value: 0 }, uSun: { value: new Vector4(0, 0.4, 0, 0) }, uSunC: { value: col('#fff') }, uCalm: { value: 1 }, uSame: { value: 0 }, uMoon: { value: 0 },
  uR: { value: Array.from({ length: RINGS }, () => new Vector4(0, -9, 99, 0)) },
};
const backMat = new ShaderMaterial({ uniforms: backU, depthTest: false, depthWrite: false,
  vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `
  uniform sampler2D tB; uniform vec2 uRes; uniform float uLine,uPx,uRoll,uT,uX,uRain,uNight,uCalm,uSame,uMoon; uniform vec3 uS0,uS1,uW0,uW1,uSunC; uniform vec4 uSun; uniform vec4 uR[${RINGS}];
  float h1(float n){return fract(sin(n*12.9898)*43758.5453);} float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
  // low rounded hills with forest on them, in three rows
  float ridge(float x,float k){return n1(x*.55+k*31.)*.62+n1(x*1.5+k*17.)*.26+n1(x*13.+k*7.)*.016+n1(x*31.+k*3.)*.008;}
  vec3 land(vec3 c,vec3 far,vec3 near,vec2 q,float px){
    for(int i=0;i<3;i++){float k=float(i),t=(k+1.)/3.; float h=(.62-.17*k)*ridge(q.x*(.55+.25*k)+uX*(.05+.05*k),k)-.02; vec3 g=mix(c,near,.13+.2*t); g=mix(g,far,.35*smoothstep(h,0.,q.y)); c=mix(c,g,smoothstep(px,-px,q.y-h));} return c; }
  void main(){
    vec2 q=(gl_FragCoord.xy-vec2(uRes.x*.5,uRes.y-uLine))/uPx; float cr=cos(uRoll),sr=sin(uRoll); q=vec2(cr*q.x+sr*q.y,-sr*q.x+cr*q.y); float px=1./uPx,H=uRes.y/uPx*.5; vec3 c;
    if(q.y>0.){
      float t=pow(clamp(q.y/H,0.,1.),.7); c=mix(uS1,uS0,t);
      if(uSun.w>0.){float d=length(q-uSun.xy); c+=uSunC*uSun.w*(.55*exp(-d*d*2.2)+.35*exp(-d*.9)); c=mix(c,uSunC*1.15,uSun.z*smoothstep(.21,.205,d));}
      if(uNight>0.){vec2 g=q*9.+vec2(uX*.35,0.),i=floor(g); float s=h2(i); vec2 o=vec2(h2(i+3.),h2(i+7.))*.7+.15; float d=length(fract(g)-o); c+=uNight*step(.72,s)*smoothstep(.055*(s-.5)*2.,0.,d)*(.6+.4*sin(uT*1.4+s*60.))*smoothstep(.1,.6,q.y); 
        vec2 m=q-uSun.xy; float d2=length(m),cut=length(m-vec2(.085,.05)); c=mix(c,vec3(1.,.95,.8),uMoon*smoothstep(.2,.194,d2)*smoothstep(.19,.2,cut));}
      c=land(c,uS1,uS0*.34+vec3(.0,.02,.02),q,px*1.4);
      c=mix(c,uS1,.55*smoothstep(.1,0.,q.y)*(1.-uSame));
    } else {
      float y=-q.y, dep=clamp(y/H,0.,1.), per=1./(y+.07);
      // the surface: long slow swell, finer towards us, then the rings
      vec2 w=vec2(q.x*per,per*2.3); float a=n2(w*vec2(1.1,2.2)+vec2(uT*.22,-uT*.35)),b=n2(w*vec2(2.6,5.)-vec2(uT*.3,uT*.5)); vec2 off=vec2(a-.5,b-.5)*vec2(.05,.075)*(.25+dep*1.1)*uCalm; float gl=0.;
      for(int i=0;i<${RINGS};i++){vec4 r=uR[i]; if(r.z>5.)continue; float s=.5+max(-r.y,0.)*.9; vec2 d=(q-r.xy)*vec2(1.,3.1)/s; float l=length(d)+1e-4,e=l-r.z*.62; float k=r.w*exp(-e*e*26.)*exp(-r.z*1.1); float wv=cos(e*26.); off+=d/l*vec2(1.,.32)*wv*k*.085*s; gl+=max(wv,0.)*k*.8;}
      if(uRain>.01){for(int j=0;j<2;j++){float fj=float(j); vec2 g=vec2(q.x*per*1.6,log(y+.05)*2.4)*(1.7+fj*.8)+fj*5.3; vec2 i=floor(g); float s=h2(i+fj*9.),tt=fract(uT*(.55+.5*s)+s*7.); vec2 d=fract(g)-.5-(vec2(h2(i+2.),h2(i+5.))-.5)*.4; d.y*=1.5; float l=length(d)+1e-4,e=l-tt*.36; float k=uRain*exp(-e*e*1500.)*(1.-tt)*(1.-tt)*step(.55,s); off+=d/l*k*.03*(.3+dep); gl+=k*.42;}}
      float mir=y+off.y; c=mix(uW0,uW1,pow(clamp(mir/H,0.,1.),.75)); 
      c=land(c,uW0,uW1*.3,vec2(q.x+off.x,max(mir,0.)*1.15),px*2.);
      vec2 o=vec2(cr*off.x-sr*off.y,sr*off.x+cr*off.y)*uPx/uRes; vec2 uv=gl_FragCoord.xy/uRes+o; vec4 r=texture2D(tB,uv);
      c=c*(1.-r.a)+mix(r.rgb,c*r.a,.07+.12*dep);
      c+=gl*mix(uW0,vec3(1.),.45)*.5; c=mix(c,uW0*1.1,(1.-uSame)*.5*exp(-y*38.));
      // light lying on the water under the bright part of the sky, broken into short bright strokes
      float px1=q.x-uSun.x,str=n2(vec2(q.x*per*1.1+uT*.12,log(y+.03)*17.-uT*.25)); str=smoothstep(.66,.86,str*.66+.42*n2(vec2(q.x*per*4.,log(y+.03)*40.+uT*.4))); c+=mix(uW0,vec3(1.),.55)*str*(.36*exp(-px1*px1*2.6)+.07)*(1.-.45*dep)*(1.-uSame*.7)*smoothstep(0.,.05,y);
    }
    gl_FragColor=vec4(c+(h2(gl_FragCoord.xy)-.5)/255.,1.);
    #include <colorspace_fragment>
  }` });
let ringAt = 0;
function ring(x, y, k = 1) { const r = backU.uR.value[ringAt++ % RINGS]; r.set(x, y, 0, k); }
