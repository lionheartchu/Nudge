export const vertex = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;

export function createOpticalProgram(gl, material, vertexSource = vertex) {
  const program = gl.createProgram();
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, material]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    return program;
  } catch (error) {
    gl.deleteProgram(program);
    throw error;
  }
}

// The original field and the composition studies look through glass of the same IOR.
export const glassCore = `
vec2 refractedOffset(vec3 normal, float distance) {
  vec3 ray = refract(vec3(0.,0.,-1.),normal,1./1.48);
  return ray.xy / max(.3,-ray.z) * distance;
}
vec3 transmitGlass(vec3 through, vec3 absorption, float thickness) {
  return through * exp(-absorption * thickness);
}
vec3 exposeGlass(vec3 color) {
  return pow(1.-exp(-1.24*color),vec3(1./2.2));
}`;

export const fragment = `#version 300 es
precision highp float;
uniform vec2 resolution;
uniform float time, closeup, separation;
uniform int layers;
out vec4 pixel;
${glassCore}

struct Sheet { float v; float z; vec3 normal; float width; };

// Orthographic intersections with two ruled, cambered surfaces. The varying transverse
// slope twists each sheet. Its analytic partial derivatives give an actual 3-D normal.
Sheet intersectSheet(vec2 p, int id) {
  float x = p.x;
  float cy, dy, w, dw, z, dz, twist, dt, camber, dc;
  float gap = separation - .42;
  if (id == 0) {
    float a = 1.34*x + .36 + .19*sin(time*.60);
    float b = 1.48*x - .38 + .30*sin(time*.52 + .5);
    float c = .97*x + time*.36;
    cy = .37*x + .43*sin(a) + .09 + .115*sin(time*.54) + gap*.48;
    dy = .37 + .5762*cos(a);
    w = .32 + .14*cos(b); dw = -.2072*sin(b);
    z = .46 + .18*sin(c); dz = .1746*cos(c);
    twist = .59*sin(b + .42); dt = .8732*cos(b + .42);
    camber = .27 + .10*cos(c); dc = -.097*sin(c);
  } else {
    float a = 1.13*x - .24 + .16*sin(time*.43 + 1.);
    float b = 1.40*x + .52 - .27*sin(time*.48);
    float c = 1.05*x - time*.33;
    cy = .49*cos(a) - .21*x - .27 - .09*sin(time*.47 + .4) - gap*.55;
    dy = -.5537*sin(a) - .21;
    w = .245 + .13*sin(b); dw = .182*cos(b);
    z = -.48 + .17*cos(c); dz = -.1785*sin(c);
    twist = .47*cos(b-.40); dt = -.658*sin(b-.40);
    camber = -.23 + .075*sin(c); dc = .07875*cos(c);
  }
  float v = (p.y - cy) / w;
  float s = clamp(v, -1., 1.);
  float zy = (twist - 2.*camber*s) / w;
  float zx = dz + dt*s + dc*(1.-s*s) - zy*(dy + dw*s);
  return Sheet(v, z + twist*s + camber*(1.-s*s), normalize(vec3(-zx, -zy, 1.)), w);
}

vec3 ground(vec2 p) {
  float wash = exp(-dot((p-vec2(.48,.14))*vec2(.73,1.15),(p-vec2(.48,.14))*vec2(.73,1.15)));
  return mix(vec3(.008,.003,.015),vec3(.036,.011,.043),wash);
}

// Reflections of a studio window, two narrow strip lights and a warm side wall.
vec3 studio(vec3 ray) {
  vec2 uv = vec2(atan(ray.x,ray.z), asin(clamp(ray.y,-1.,1.)));
  float u = uv.x + .23*uv.y;
  float pane = exp(-5.8*pow(abs(u + .65),2.)) * smoothstep(-1.3,-.27,uv.y);
  float silk = exp(-2.4*pow(abs(u-1.35),2.)) * (1.-smoothstep(-.65,1.25,uv.y));
  float strip = exp(-25.*abs(u+.19-.17*uv.y)) + .63*exp(-48.*abs(u-.90+.32*uv.y));
  float warm = exp(-4.*pow(abs(u+1.92),2.)) * (.36+.64*smoothstep(-.4,1.,uv.y));
  return vec3(.026,.020,.038) + pane*vec3(.93,.89,1.11) + silk*vec3(.46,.40,.67)
    + strip*vec3(1.8,1.48,1.45) + warm*vec3(1.26,.55,.27);
}

vec3 finishGlass(vec3 through, vec2 p, Sheet s, int id) {
  bool violet = id == 0;
  vec3 tint = violet ? vec3(.34,.16,.81) : vec3(1.05,.54,.24);
  vec3 absorb = violet ? vec3(.55,.98,.05) : vec3(.04,.42,.82);
  float facing = s.normal.z;
  float rim = abs(s.v);
  float thickness = .28 + .24*(1.-min(1.,rim)) + .14/max(.23,facing);
  vec3 transmitted = transmitGlass(through,absorb,thickness);
  vec3 reflected = reflect(vec3(0.,0.,-1.),s.normal);
  vec3 lights = studio(reflected);
  float fresnel = .07 + .58*pow(1.-facing,3.);
  vec3 body = transmitted + lights*(fresnel + .19)*mix(vec3(1.),tint,.28);
  // Grazing side illumination makes the bend legible even in front of empty space.
  float soft = pow(.5+.5*dot(s.normal,normalize(vec3(-.47,.83,.32))),3.5);
  body += tint * (.042 + .62*soft);
  // The bent flanks pick up separate warm and violet windows.
  float incidence = dot(s.normal,normalize(vec3(-.30,.89,.34))) - .65;
  float windowX = p.x + (violet?.34:-.64) + .14*sin(time*.36);
  float warmWindow = exp(-10.*incidence*incidence);
  float pool = exp(-2.7*windowX*windowX);
  body += pool * warmWindow * (violet ? vec3(.13,.055,.038) : vec3(.49,.18,.036));
  float edge = exp(-140.*abs(rim-.989));
  float bevel = exp(-27.*abs(rim-.958));
  float inner = exp(-185.*abs(rim-.932));
  float edgeLight = .3 + .7*pow(.5+.5*sin(p.x*2.1 + s.v*1.5 + (violet?.4:1.3)),2.);
  vec3 glint = mix(violet?vec3(.88,.68,1.23):vec3(1.35,.80,.46),vec3(1.2,1.13,.95),edgeLight);
  body *= 1.-.23*exp(-70.*abs(rim-.916));
  return body + glint*(edge*1.8 + bevel*.39 + inner*.32)*(.40 + edgeLight);
}

float coverage(Sheet s, float px) {
  return 1.-smoothstep(1.-px/s.width,1.+px/s.width,abs(s.v));
}

vec3 behind(vec2 p, int id, float frontDepth, float px) {
  vec3 base = ground(p);
  Sheet s = intersectSheet(p,id);
  float weight = coverage(s,px);
  if (weight <= 0. || s.z > frontDepth + .01) return base;
  return mix(base,finishGlass(base,p,s,id),weight);
}

void main() {
  float zoom = mix(1.,1.95,closeup);
  vec2 p = (2.*gl_FragCoord.xy - resolution) / resolution.y / zoom;
  p += mix(vec2(-.035,.01), vec2(-.14,.085), closeup);
  float px = 1.9 / resolution.y / zoom;
  Sheet violet = intersectSheet(p,0), amber = intersectSheet(p,1);
  float v = layers == 2 ? 0. : coverage(violet,px);
  float a = layers == 1 ? 0. : coverage(amber,px);
  vec3 base = ground(p);
  vec3 color = base;
  if (max(v,a)>0.) {
    int id = v>0. && (a<=0. || violet.z>=amber.z) ? 0 : 1;
    Sheet near = violet;
    if (id==1) near = amber;
    int farId = 1-id;
    vec3 naturalBack = layers==0 ? behind(p,farId,near.z,px) : base;
    vec2 travel = refractedOffset(near.normal,.34+.23*min(abs(near.v),1.));
    vec3 through = ground(p+travel);
    if (layers==0) {
      through = behind(p+travel,farId,near.z,px);
      // Restrict spectral separation to a refracted rear edge.
      Sheet far = intersectSheet(p+travel,farId);
      // A transmitted band concentrates at the curved back rim. Its locus follows
      // both normals as the sheets move independently, including when paused apart.
      float crossing = step(far.z,near.z+.01) * coverage(far,px) * (1.-smoothstep(.85,1.,abs(near.v)));
      float focalOffset = far.v - .61*near.v - .20;
      float focus = exp(-12.*focalOffset*focalOffset);
      float flare = exp(-41.*abs(far.v+.75-.17*near.v));
      through += crossing * (focus*vec3(1.04,.31,.052) + flare*vec3(.95,.48,.17))
        * (.42+.58*(1.-abs(dot(near.normal,far.normal))));
      if (abs(abs(far.v)-1.)<.11) {
        through.r = behind(p+travel*1.012,farId,near.z,px).r;
        through.b = behind(p+travel*.987,farId,near.z,px).b;
      }
    }
    color = mix(naturalBack,finishGlass(through,p,near,id),id==0?v:a);
  }
  // Soft shoulder keeps the rims distinct from the very dark plum ground.
  color = exposeGlass(color);
  pixel = vec4(color,1.);
}`;
