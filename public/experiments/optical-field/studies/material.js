import { glassCore } from '../optics.js';
import { forms } from './forms.js';

// Uniform studio walls and physical glass are shared. Each silhouette has its own
// cut, its own deformation, and a different position relative to the same lights.
export function studyFragment(name, chapter = false, room = '') {
  const form = forms[name];
  return `#version 300 es
precision highp float;
uniform vec2 resolution;
uniform float time;
uniform vec2 passage;
uniform float plum;
out vec4 pixel;
const bool chapter = ${chapter ? 'true' : 'false'};
const bool mineral = ${room.startsWith('mineral-') ? 'true' : 'false'};
const bool refinedTeal = ${room === 'mineral-teal-refined' ? 'true' : 'false'};
const bool blueRoom = ${room === 'mineral-blue' ? 'true' : 'false'};
const int study = ${['aperture','cantilever','undertow'].indexOf(name)};
const float cycle = ${form.seconds.toFixed(1)};
float phase, rearPhase, px;
float bow, answer, extension;
vec4 beat;

${glassCore}
struct Profile { float edge; float height; float along; float across; };
struct Glass { Profile cut; vec3 face; vec3 exitFace; vec2 outward; float depthToEdge; float cover; };
vec2 turn(vec2 p, float a) {
  float c=cos(a), s=sin(a);
  return vec2(c*p.x+s*p.y,-s*p.x+c*p.y);
}
// The squared contour has the same cut but no derivative cusp down its middle.
// This matters when the back face approaches the front face at a pointed tip.
float cutDistance(float crosswise, float reach) {
  return (crosswise*crosswise-reach*abs(reach)) /
         (length(vec2(crosswise,.018))+length(vec2(reach,.018)));
}
float leafCut(float across, float u) {
  float tip=1.-u*u;
  float reach=sign(tip)*pow(abs(tip),mix(.71,1.12,smoothstep(-.88,.71,u)));
  return cutDistance(across,reach);
}
${form.geometry}

// Differentiate the same surface that draws the silhouette. This remains valid
// for the second lookup through the first sheet, whose ray coordinates are bent.
float glassThickness(Profile cut, int layer) {
  float shoulder=(study==2?.21:.136)+.038*(.5+.5*sin(2.35*cut.along-phase-.6));
  float lip=smoothstep(-.012,shoulder,-cut.edge);
  float ridge=cut.across-.22*sin(2.6*cut.along-phase)-.20;
  return .012 + lip*(.045+(layer==0?.148:.108)*exp(-4.0*ridge*ridge));
}
Glass sampleGlass(vec2 p, int layer, Profile cut) {
  float h=.00125;
  Profile x=shape(p+vec2(h,0.),layer), y=shape(p+vec2(0.,h),layer);
  vec2 slope=(vec2(x.height,y.height)-cut.height)/h;
  float thickness=glassThickness(cut,layer);
  vec2 backSlope=slope-(vec2(glassThickness(x,layer),glassThickness(y,layer))-thickness)/h;
  vec2 gradient=(vec2(x.edge,y.edge)-cut.edge)/h;
  float magnitude=max(length(gradient),.12);
  float distance=-cut.edge/magnitude;
  return Glass(cut,normalize(vec3(-slope,1.)),normalize(vec3(-backSlope,1.)),gradient/magnitude,distance,
               smoothstep(-.70*px,.70*px,distance));
}
float sq(float x) { return x*x; }
vec3 ground(vec2 p) {
  if (study==1) {
    float pool=exp(-.65*sq(p.x+.52)-1.45*sq(p.y-.37));
    vec3 wall=mix(vec3(.43,.405,.40),vec3(1.12,1.10,1.06),pool*.71+.14);
    // The studio wall receives different penumbrae from the two cut depths.
    float high=shape(p+vec2(-.073,.16),0).edge;
    float low=shape(p+vec2(-.030,.064),1).edge;
    wall*=1.-.23*(1.-smoothstep(-.08,.13,high));
    wall*=1.-.16*(1.-smoothstep(-.04,.066,low));
    return wall+vec3(.089,.068,.040)*exp(-sq((low-.018)/.032));
  }
  if (study==2) {
    float pool=exp(-.48*sq(p.x-1.02)-.95*sq(p.y-.56));
    if (mineral) {
      vec3 shadow=blueRoom ? vec3(.0036,.0055,.016) : vec3(.0021,.0073,.0122);
      vec3 wall=blueRoom ? vec3(.035,.055,.105) : vec3(.019,.083,.100);
      return mix(shadow,wall,pool);
    }
    if (chapter) {
      vec3 shadow=mix(vec3(.0034,.0061,.0084),vec3(.0099,.0057,.0145),plum);
      vec3 wall=mix(vec3(.030,.051,.053),vec3(.049,.030,.052),plum);
      return mix(shadow,wall,pool);
    }
    return mix(vec3(.0025,.0050,.0080),vec3(.032,.058,.060),pool);
  }
  float pool=exp(-.55*sq(p.x-.33)-.88*sq(p.y-.26));
  return mix(vec3(.007,.0025,.012),vec3(.039,.017,.038),pool);
}

// Angular studio sources are continuous across all azimuths. A flag and three
// elongated sources produce reflections only where the surface normal sees them.
float panel(vec3 ray, vec3 aim, vec3 up, vec2 size) {
  aim=normalize(aim);
  vec3 right=normalize(cross(up,aim));
  vec3 vertical=cross(aim,right);
  float towards=dot(ray,aim);
  vec2 p=vec2(dot(ray,right),dot(ray,vertical))/(size*max(.18,towards));
  return exp(-sq(sq(p.x)) - sq(p.y))*smoothstep(.08,.50,towards);
}
vec3 studio(vec3 ray, float lower, float across) {
  vec3 key=vec3(-.56+.10*beat.w,.72,.55);
  if (mineral) {
    // Cool skylight through a narrow opening and a shorter polished strip.
    // Warm light enters at the refracted crossing, outside this reflection rig.
    vec3 ice=blueRoom ? vec3(.72,.86,1.15) : vec3(.66,1.00,1.14);
    vec3 aim=normalize(key);
    vec3 upright=cross(aim,normalize(cross(vec3(-.28,1.,.10),aim)));
    float cut=dot(ray,upright)+.045*dot(ray,aim);
    float sky=panel(ray,key,vec3(-.28,1.,.10),vec2(.97,.215));
    float silver=sky*exp(-sq((cut-.024)/.024));
    sky*=mix(.18,1.,smoothstep(-.052,.024,cut));
    float slit=panel(ray,vec3(.58,-.49+.10*beat.w,.66),vec3(.31,.85,.08),vec2(.84,.024));
    if (refinedTeal) {
      // Flag the returning side of the lower reflection. The outer bank still
      // catches the window and its echo through the back face of the glass.
      float openSide=smoothstep(.10,.72,across);
      float incidence=dot(ray,normalize(vec3(.10,.71,-.61)));
      float aperture=openSide*smoothstep(-.16,.72,ray.y+.36*ray.z);
      float bankLight=smoothstep(-.55,.10,incidence);
      sky=mix(sky,.055*sky+.56*aperture*bankLight,lower);
      silver=mix(silver,.07*silver+.43*aperture*exp(-sq((incidence+.10)/.085)),lower);
      slit*=mix(1.,.13+.70*openSide,lower);
    }
    float edge=panel(ray,vec3(-.80,.28,-.36),vec3(.2,1.,.12),vec2(.75,.14));
    vec3 wall=mix(vec3(.009,.017,.035),vec3(.15,.22,.32),smoothstep(-.56,.92,ray.y));
    return wall + ice*(2.40*sky + 1.8*silver + 3.85*slit) + vec3(.48,.37,.91)*edge;
  }
  float window=panel(ray,key,vec3(-.28,1.,.10),vec2(1.25,chapter?.31:.43));
  float blade=panel(ray,vec3(.58,-.49+.10*beat.w,.66),vec3(.31,.85,.08),vec2(1.65,chapter?.050:.075));
  if (chapter) {
    // A flag covers one side of the window. Its reflected cut is sharper than the
    // open side and follows the changing glass normal through the intersection.
    vec3 aim=normalize(key);
    vec3 edge=cross(aim,normalize(cross(vec3(-.28,1.,.10),aim)));
    float uncover=smoothstep(-.061,.043,dot(ray,edge)+.045*dot(ray,aim));
    window*=mix(.29,1.,uncover);
    blade=.40*blade+.60*smoothstep(.20,.82,blade);
  }
  float bounce=panel(ray,vec3(.56,.68,-.34),vec3(-.55,1.,.12),vec2(1.35,.36));
  float flag=panel(ray,vec3(-.46,-.45,.72),vec3(-.15,1.,.1),vec2(.92,.30));
  vec3 fill=mix(vec3(.020,.017,.024),vec3(.14,.135,.15),smoothstep(-.83,.82,ray.y));
  if(study==1) fill=mix(vec3(.025,.024,.041),vec3(.70,.71,.73),smoothstep(-.68,.9,ray.y));
  vec3 cold=study==2 ? vec3(.83,1.01,1.12) : vec3(1.02,.98,1.11);
  return fill*(1.-.96*flag) + 2.85*window*cold + blade*vec3(3.25,2.95,2.59)
         + bounce*vec3(1.85,.87,.42);
}
float concentration(Profile cut, int layer) {
  float field=layer==0 ? -.26 - .79*cut.along + .72*cut.across : .22+.62*cut.along-.74*cut.across;
  if(study==2) field=layer==0 ? -.40-.44*cut.along+.93*cut.across : .06+.80*cut.along+.34*cut.across;
  return smoothstep(-.65,.82,field);
}
vec3 shade(Glass s, vec3 through, int layer) {
  bool front=layer==0;
  float charge=concentration(s.cut,layer);
  float bevelWidth=study==2 ? .034 : .022;
  float bevel=1.-smoothstep(0.,bevelWidth,s.depthToEdge);
  vec3 normal=normalize(mix(s.face,normalize(vec3(s.outward,.22)),.82*bevel));
  float facing=max(normal.z,.015);
  float fresnel=.041+.81*pow(1.-facing,3.2);
  float lower=refinedTeal && front ? 1.-smoothstep(-.34,.08,s.cut.along) : 0.;
  vec3 reflected=studio(reflect(vec3(0.,0.,-1.),normal),lower,s.cut.across);
  vec3 absorption=front ? vec3(.80,1.42,.13) : vec3(.08,.70,1.34);
  vec3 scatter=front ? vec3(.37,.18,.83) : vec3(1.00,.56,.22);
  if(study==2 && !front) {
    absorption=vec3(.40,.37,.58);
    scatter=vec3(.55,.74,.66);
  }
  if (mineral) {
    absorption=front ? vec3(.67,1.98,.049) : vec3(.57,.16,.045);
    scatter=front ? (blueRoom ? vec3(.49,.30,1.32) : vec3(.42,.235,1.35)) : vec3(.22,.55,.76);
    if (refinedTeal && front) {
      absorption=vec3(.57,1.78,.068);
      scatter=vec3(.53,.30,1.50);
    }
  }
  float density=(.065+1.18*charge)*(.52+.27/max(.26,facing));
  vec3 transmission=transmitGlass(through,absorption,density);
  // A wedge has two different normals. At grazing incidence its back face
  // reflects the studio back into the glass. A finite source softens the
  // critical angle while leaving the physical cut of the silhouette sharp.
  vec3 inside=refract(vec3(0.,0.,-1.),s.face,1./1.48);
  float incidence=clamp(dot(-inside,s.exitFace),0.,1.);
  float critical=1.-1.48*1.48*(1.-incidence*incidence);
  float exitCos=sqrt(.5*(critical+sqrt(critical*critical+.007))+ .0001);
  float rs=sq((1.48*incidence-exitCos)/(1.48*incidence+exitCos));
  float rp=sq((incidence-1.48*exitCos)/(incidence+1.48*exitCos));
  float internal=mix(.82,.5*(rs+rp),smoothstep(-.26,.13,critical));
  vec3 internalLight=studio(reflect(inside,s.exitFace),lower,s.cut.across);
  if (mineral && !front) internalLight*=vec3(1.18,1.37,1.40);
  vec3 body=mix(transmission,transmitGlass(internalLight,absorption,density*.45),internal)*(1.-.78*fresnel)
            + reflected*(fresnel+.080);
  float shoulder=pow(clamp(.5+.5*dot(s.face,normalize(vec3(-.49,.80,.35))),0.,1.),3.);
  body+=charge*scatter*(.024+.24*shoulder)*(study==1?.55:(chapter?.66:1.));
  if (mineral) {
    // The curved flank collects a violet side light. The thin face stays clear.
    float bank=smoothstep(-.60,.86,dot(s.face,normalize(vec3(-.86,.33,.20))));
    float side=s.cut.across-.29*sin(2.35*s.cut.along-phase);
    float path=(1.-exp(-density))*(.09+.91*bank*bank);
    if (front) path*=.28+.84*exp(-2.7*sq(side+.36));
    body+=scatter*path*(front?.83:.29);
    if (refinedTeal && !front) {
      // The warm strip is lit on the rear glass itself. The second ray
      // lookup through the front glass displaces and filters the same light.
      float arrive=smoothstep(.19,.48,passage.y);
      float depart=smoothstep(.51,.80,passage.x);
      vec3 source=mix(mix(vec3(.44,.88,.34),vec3(.12,.62,.78),arrive),
                      vec3(-.59,-.58,.58),depart);
      vec3 ray=reflect(vec3(0.,0.,-1.),s.face);
      float strip=panel(ray,source,vec3(.29,1.,-.16),vec2(.93,mix(.15,.10,depart)));
      float shoulderLight=panel(ray,source,vec3(.29,1.,-.16),vec2(.91,.34));
      float reach=smoothstep(-1.12,-.66,s.cut.along)*(1.-smoothstep(-.32,.08,s.cut.along));
      float release=1.-.45*smoothstep(.69,.90,passage.y);
      body+=vec3(1.57,.83,.46)*reach*release*(.39*strip+.09*shoulderLight);
    }
  }
  // A polished, locally thick edge. Its glint fades as the rim turns away.
  vec2 lamp=normalize(vec2(-.54+.18*beat.w,.75));
  float rimLight=smoothstep(-.52,.92,dot(s.outward,lamp));
  float hair=exp(-sq(s.depthToEdge/max(1.15*px,.0025)));
  float inner=exp(-sq((s.depthToEdge-.62*bevelWidth)/(.17*bevelWidth)));
  vec3 silver=mix(vec3(.92,1.00,1.04),front?vec3(.92,.76,1.09):vec3(1.21,.85,.52),charge*.58);
  if(mineral) silver=front ? vec3(.93,.82,1.26) : vec3(.72,1.02,1.14);
  return body*(1.-.14*inner*(1.-rimLight)) + silver*(hair*(.09+1.17*rimLight)+inner*.34*rimLight);
}

vec3 rearAt(vec2 p, Profile cut) {
  vec3 back=ground(p);
  if(cut.edge>3.*px) return back;
  Glass far=sampleGlass(p,1,cut);
  vec2 refracted=refractedOffset(far.face,.26*smoothstep(0.,.050,far.depthToEdge));
  vec3 lit=shade(far,ground(p+refracted),1);
  return mix(back,lit,far.cover);
}

void main() {
  phase=time*(6.28318530718/cycle)+${form.phase.toFixed(3)};
  rearPhase=phase;
  vec2 p=(2.*gl_FragCoord.xy-resolution)/resolution.y;
  px=2./resolution.y;
  if (chapter) {
    // The first sheet gathers briefly before opening. The other depth answers
    // later, even when the reader stops scrolling in the middle of the bend.
    float front=passage.x, back=passage.y;
    float gather=smoothstep(.025,.18,front)*(1.-smoothstep(.18,.34,front));
    float open=smoothstep(.18,.52,front), release=smoothstep(.64,.97,front);
    phase=.85-.42*gather+2.16*open+1.80*release;
    rearPhase=.85-.20*gather+2.16*smoothstep(.24,.62,back)+1.80*smoothstep(.71,.99,back);
    if (mineral) {
      float approach=smoothstep(.14,.41,front);
      float respond=smoothstep(.29,.52,back);
      extension=smoothstep(.62,.94,front);
      bow=approach*(1.-extension)-.28*gather;
      answer=respond*(1.-smoothstep(.67,.98,back));
      phase=.43-.32*gather+2.10*approach+1.78*extension;
      rearPhase=.53+1.96*respond+2.0*smoothstep(.65,.99,back);
    }
    // Frame the crossing in the right-hand field. The left is real studio space.
    float aspect=resolution.x/resolution.y;
    vec2 centre=vec2(.47*aspect+.19+.18*(1.-open)+.11*release,
                     .035-.16*(1.-open)+.095*release);
    float scale=mix(.94,1.0,open);
    if (mineral) {
      scale/= .88;
      centre+=vec2(.12*extension,.11*extension);
    }
    p=(p-centre)*scale;
    px*=scale;
  }
  beat=vec4(sin(phase),sin(phase-.87),cos(phase),sin(phase-1.34));
  if (chapter) beat.w=sin(rearPhase-1.34);
  if (mineral) {
    float reading=smoothstep(.42,.49,passage.x)*(1.-smoothstep(.54,.62,passage.x));
    beat.w+=.13*reading*sin(.49*time);
  }
  Profile frontCut=shape(p,0), rearCut=shape(p,1);
  vec3 natural=rearAt(p,rearCut);
  vec3 color=natural;
  if(frontCut.edge<3.*px) {
    Glass near=sampleGlass(p,0,frontCut);
    // These cuts are mounted at separate depths. The thickness tends to zero
    // continuously through the polished lip before the outer silhouette ends.
    float edgeRun=smoothstep(0.,study==2?.072:.048,near.depthToEdge);
    float gap=clamp(near.cut.height-rearCut.height,.5,3.);
    vec2 rawTravel=refractedOffset(near.face,.22+.10*gap);
    float depth=max(0.,near.depthToEdge);
    // Limit the change in ray travel across the lip. A short smoothstep alone
    // can fold the sample coordinates back on themselves and put a hook in the rear rim.
    vec2 travel=rawTravel*(depth/sqrt(dot(rawTravel,rawTravel)+depth*depth+.00006));
    vec2 hit=p+travel;
    Profile rearHit=shape(hit,1);
    vec3 through=rearAt(hit,rearHit);
    // Channel separation is applied as a *difference* of coverages. It never
    // overwrites an accumulated light channel at an arbitrary band threshold.
    float nearEdge=1.-smoothstep(.012,.065,abs(rearHit.edge));
    if(nearEdge>0.) {
      float amount=.010*edgeRun;
      vec3 red=rearAt(hit+amount*travel,shape(hit+amount*travel,1));
      vec3 blue=rearAt(hit-amount*travel,shape(hit-amount*travel,1));
      through+=nearEdge*vec3(red.r-through.r,0.,blue.b-through.b);
    }
    float overlap=smoothstep(-px,.020,-rearHit.edge)*edgeRun;
    float focus=exp(-10.*sq(near.cut.across-.52*rearHit.across-.10-.13*beat.y));
    float gate=smoothstep(-.32,.57,.60*rearHit.along-.37*near.cut.along+.4);
    vec3 caustic=study==2 ? vec3(.66,.54,.35) : vec3(.69,.36,.105);
    if (mineral) {
      // Short champagne caustic just inside the rear wall's refracted lip.
      float rim=exp(-sq((rearHit.edge+.023)/.036));
      float meeting=exp(-sq((near.cut.along-.66)/.37))*rim;
      caustic=vec3(1.75,.83,.55);
      focus=.07*focus+meeting*(1.25+.72*answer);
    }
    through+=overlap*gate*focus*caustic*(.37+.40*(1.-near.face.z));
    color=mix(natural,shade(near,through,0),near.cover);
    if (mineral) {
      // A warm return on the polished lip is visible where the two edges meet.
      float joint=exp(-sq(rearHit.edge/.023)-sq(depth/.125));
      float shoulder=smoothstep(.21,.62,near.cut.along);
      color+=near.cover*joint*shoulder*vec3(1.30,.66,.41);
    }
  }
  pixel=vec4(exposeGlass(max(color,vec3(0.))),1.);
}`;
}
