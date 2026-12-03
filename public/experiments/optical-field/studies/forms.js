/* edge is negative inside the sheet. height is the actual orthographic depth.
   along and across are material coordinates carried by the deforming surface. */
export const forms = {
  aperture: {
    seconds: 16, phase: 0.28,
    geometry: `
Profile shape(vec2 p, int layer) {
  if (layer == 0) {
    vec2 q = turn(p-vec2(-.18,.005),.30) / vec2(1.36,.67);
    q.x += .13*q.y*q.y;
    q.y += (.27+.045*beat.x)*q.x*q.x - .08*q.x;
    float radius = length(q);
    vec2 d = q / max(radius,.001);
    float s2 = 2.*d.x*d.y, c2 = d.x*d.x-d.y*d.y;
    float s3 = d.y*(3.-4.*d.y*d.y);
    float crease = s2*beat.x + c2*beat.z;
    float spine = .755 + .088*d.x + .080*s2 - .046*s3 + .068*crease;
    float halfWidth = .214 + .119*d.y - .061*c2 + .036*crease;
    float across = (radius-spine)/halfWidth;
    float v = clamp(across,-1.08,1.08);
    float twist = .10 + .27*(d.x-.33*d.y) + .16*crease;
    float arch = .22 + .11*s2 + .085*d.y*beat.y;
    float height = 1.26 + .22*d.y + .09*c2 + twist*v + arch*(1.-v*v);
    return Profile(cutDistance(radius-spine,halfWidth)*.77,height,d.x-.45*d.y,v);
  }
  vec2 q=turn(p-vec2(.16,-.18),-.30)/vec2(1.40,.59);
  q.y-=.14*q.x*q.x;
  float radius=length(q);
  vec2 d=q/max(radius,.001);
  float s2=2.*d.x*d.y, c2=d.x*d.x-d.y*d.y;
  float roll=s2*beat.y-c2*cos(phase-.87);
  float spine=.82+.105*d.x-.10*s2+.055*roll;
  // The back shell opens where its two cut edges converge into a single tip.
  float halfWidth=.104+.150*d.y+.042*d.x+.038*c2+.026*roll;
  float v=clamp((radius-spine)/max(.025,halfWidth),-1.08,1.08);
  float height=-.75+.15*d.x+(.17*d.x-.10*d.y+.14*roll)*v-.21*v*v;
  return Profile(cutDistance(radius-spine,halfWidth)*.72,height,d.x+.25*d.y,v);
}`},
  cantilever: {
    seconds: 18, phase: -0.63,
    geometry: `
Profile shape(vec2 p, int layer) {
  if (layer == 0) {
    vec2 q = turn(p-vec2(-.10,.055),.265);
    float u = q.x/1.52;
    float root = smoothstep(-.96,.04,u);
    float lift = sin(2.65*u-phase+.52);
    float spine = -.12 + .14*u + .18*u*u + .105*sin(3.*u-.45) + .14*root*lift;
    float halfWidth = .38 + .169*cos(2.2*u+.27) - .096*u + .057*lift;
    float across = (q.y-spine)/halfWidth;
    float v = clamp(across,-1.08,1.08);
    float crease = v + .32*sin(2.65*u+.08) - .22*root*lift;
    float height = 1.14 + .20*u + (.25*u+.18*lift)*v + .47*sqrt(crease*crease+.040) - .23*v*v;
    return Profile(leafCut(across,u)*halfWidth,height,u,v);
  }
  vec2 q = turn(p-vec2(-.025,-.24),-.125);
  float u = q.x/1.50;
  float flex = sin(2.10*u-phase-.65);
  float spine = -.07 - .12*u + .20*u*u -.61*exp(-2.*(u+1.)*(u+1.)) + .12*flex*smoothstep(-1.,.04,u);
  float halfWidth = .245 - .10*u + .053*cos(2.2*u+.58) + .03*flex;
  float across = (q.y-spine)/halfWidth;
  float v = clamp(across,-1.08,1.08);
  float height = -.63 - .21*u + (.12-.27*u+.13*flex)*v - .25*v*v;
  return Profile(leafCut(across,u)*halfWidth,height,u,v);
}`},
  undertow: {
    seconds: 20, phase: 0.85,
    geometry: `
Profile shape(vec2 p, int layer) {
  if (layer == 0) {
    vec2 q = turn(p-vec2(-.46,.02),1.07);
    float u = q.x;
    float wave = sin(2.48*u-phase+.55);
    float spine = .07+.40*sin(1.96*u+.32)-.19*u + (.14+.04*cos(2.*u))*wave
      + .10*exp(-2.*(u+.42)*(u+.42))*beat.x;
    float halfWidth = .43 + .16*sin(1.47*u+.46) + .073*wave;
    if (mineral) {
      float middle=exp(-1.9*(u-.12)*(u-.12));
      spine-=.22*middle*bow+.10*smoothstep(-.3,1.,u)*extension;
      halfWidth+=.055*middle*bow;
    }
    float lower=0.;
    if (refinedTeal) {
      // Ease the inside of the lower bend over a broad radius. At reading
      // distance this shifts the spine by at most .022 scene units. Both
      // rims move together, retaining the full width of the glass.
      float belly=(u+1.13)/.65;
      float bend=exp(-belly*belly)*(1.-smoothstep(-.40,-.06,u));
      spine+=bend*(.022+.077*extension);
      lower=1.-smoothstep(-.83,-.07,u);
      wave=mix(wave,sin(2.48*u-phase+.55+.75*extension),lower);
    }
    float across = (q.y-spine)/halfWidth;
    float v = clamp(across,-1.08,1.08);
    float crease = v-.21-(.30-.045*lower)*sin(2.2*u+.16)-(.18-.025*lower)*wave;
    float height = 1.25 + .18*sin(1.57*u) + (.15+.26*sin(1.6*u-.25)+.18*wave)*v
      - .41*sqrt(crease*crease+.047+.061*lower) + .14*v*v;
    return Profile(cutDistance(q.y-spine,halfWidth),height,u,v);
  }
  vec2 q = turn(p-vec2(.19,-.15),-.42);
  float u = q.x;
  float wave = sin(1.74*u-rearPhase-.86);
  float spine = .08 + .30*u*u + .33*sin(1.75*u-.4) + .17*wave;
  float halfWidth = .41+.18*cos(1.47*u+.48)+.074*wave;
  if (mineral) {
    float shoulder=exp(-1.7*(u-.48)*(u-.48));
    spine+=.19*shoulder*answer+.28*smoothstep(-.4,1.35,u)*extension;
    halfWidth-=.064*shoulder*answer;
  }
  float across = (q.y-spine)/halfWidth;
  float v = clamp(across,-1.08,1.08);
  float height = -.8+.17*cos(1.52*u)+(.20+.28*sin(1.75*u-.54)+.18*wave)*v+.29*(1.-v*v);
  return Profile(cutDistance(q.y-spine,halfWidth),height,u,v);
}`},
};
