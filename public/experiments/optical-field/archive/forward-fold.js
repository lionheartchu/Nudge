import { createOpticalProgram, glassCore } from '../optics.js';

// A flat arm, a circular bend and a second tangent arm form each plate. The
// narrower longitudinal return and the rounded cut edges belong to the mesh.
const glassVertex = `#version 300 es
precision highp float;
layout(location=0) in vec4 section;   // travel, across, edge cosine and sine
layout(location=1) in float endCap;
uniform vec2 passage, resolution;
uniform int layer;
out vec3 point, face, backFace;
out float across, polished;
out float skin;

float ease(float start, float end, float progress) {
  float t=clamp((progress-start)/(end-start),0.,1.);
  return t*t*t*(t*(t*6.-15.)+10.);
}
void main() {
  bool front=layer==0;
  float gathered=1.-(front ? ease(.14,.43,passage.x) : ease(.20,.47,passage.y));
  float opened=front ? ease(.505,.735,passage.x) : ease(.525,.755,passage.y);
  float anchor=.50*resolution.x/resolution.y;
  vec3 origin, incoming, outgoing;
  vec2 arms, rake, slopes;
  float radius, halfWidth, crease, roundness;
  if (front) {
    origin=vec3(anchor-.23+.16*gathered+.095*opened,-.18-.12*gathered+.13*opened,1.05);
    incoming=vec3(.48-.18*gathered+.32*opened,.78,.40+.19*gathered-.20*opened);
    outgoing=vec3(.86-.20*gathered,.45+.27*gathered+.19*opened,-.36+.25*opened);
    radius=.90+.17*opened;
    halfWidth=.54; skin=.024; arms=vec2(2.15,1.24); rake=vec2(.21,-.48);
    slopes=vec2(-.27,.55-.13*opened); crease=.055; roundness=.13;
  } else {
    origin=vec3(anchor-.025+.10*gathered+.45*opened,.07-.20*gathered+.22*opened,-1.05);
    incoming=vec3(-.41+.34*gathered-.22*opened,.53+.13*opened,-.73+.23*opened);
    outgoing=vec3(.34+.27*gathered+.35*opened,.85-.14*gathered-.09*opened,.35+.21*gathered);
    radius=.74+.18*opened;
    halfWidth=.435; skin=.021; arms=vec2(1.06,1.62); rake=vec2(.48,.37);
    slopes=vec2(-.40,.20); crease=.10; roundness=.17;
  }
  vec3 a=normalize(incoming), b=normalize(outgoing);
  vec3 side=normalize(cross(a,b)), inward=cross(side,a);
  float angle=acos(clamp(dot(a,b),-.999,.999));
  float x=section.y*(halfWidth-skin)+section.w*skin;
  float s=mix(-arms.x+rake.x*x,radius*angle+arms.y+rake.y*x,section.x);
  float turn=clamp(s/radius,0.,angle);
  vec3 tangent=cos(turn)*a+sin(turn)*inward;
  vec3 normal=-sin(turn)*a+cos(turn)*inward;
  vec3 arc=radius*(sin(turn)*a+(1.-cos(turn))*inward);
  vec3 spine=origin+arc+min(0.,s)*a+max(0.,s-radius*angle)*b;
  // Hyperbolic fillet between two tangent flanks. The same cross section
  // determines both position and normal as it travels around the main bend.
  float diagonal=front ? .12 : -.052;
  float k=x-crease-diagonal*s, r=length(vec2(k,roundness));
  float delta=.5*(slopes.y-slopes.x);
  float depth=slopes.x*x+delta*(k+r);
  float slope=slopes.x+delta*(1.+k/r);
  vec3 glassNormal=normalize(normal-slope*side+(slope-slopes.x)*diagonal*tangent);
  vec3 widthTangent=normalize(side+slope*normal);
  point=spine+x*side+depth*normal+section.z*skin*glassNormal;
  face=normalize(section.z*glassNormal+section.w*widthTangent);
  float endDistance=min(s+arms.x-rake.x*x,radius*angle+arms.y+rake.y*x-s);
  float cut=section.x<.5 ? rake.x : rake.y;
  vec3 cutFace=(section.x<.5 ? -1. : 1.)*normalize(tangent-cut*widthTangent);
  float chamfer=1.-smoothstep(0.,skin*.63,endDistance);
  face=endCap!=0. ? cutFace : normalize(face+chamfer*.82*cutFace);
  // Curvature on the two principal sections gives the normal the refracted
  // ray sees on exit. The polished flank is exactly parallel on a straight run.
  vec3 looking=vec3(0.,0.,-1.);
  vec3 n=faceforward(face,looking,face), inside=refract(looking,n,1./1.48);
  float path=2.*skin/max(.25,-dot(n,inside));
  float bend=smoothstep(-.17,.23,s)*(1.-smoothstep(radius*angle-.23,radius*angle+.17,s));
  float kAlong=bend/(radius-depth)/length(vec2(1.,slope));
  float kAcross=delta*roundness*roundness/pow(r*length(vec2(1.,slope)),3.);
  vec3 change=kAlong*dot(inside,tangent)*tangent+kAcross*dot(inside,widthTangent)*widthTangent;
  backFace=normalize(n-sign(dot(n,glassNormal))*path*change*(1.-max(abs(section.w),abs(endCap))));
  across=x/halfWidth;
  polished=max(abs(section.w),max(.52*chamfer,abs(endCap)));
  gl_Position=vec4(point.x*resolution.y/resolution.x,point.y,-point.z*.12,1.);
}`;

const ink = `
vec3 ink(vec2 p) {
  float lift=smoothstep(-1.6,2.6,p.x+.24*p.y);
  return mix(vec3(.0049,.0063,.015),vec3(.0205,.0218,.034),lift);
}
float grain(vec2 pixel) {
  return (fract(52.9829189*fract(dot(pixel,vec2(.06711056,.00583715))))-.5)/255.;
}`;

const glassFragment = `#version 300 es
precision highp float;
precision highp int;
uniform int layer;
uniform vec2 resolution;
uniform sampler2D rearImage;
in vec3 point, face, backFace;
in float across, polished, skin;
out vec4 pixel;
${glassCore}
${ink}
float fresnel(float angle) { return .038+.962*pow(1.-clamp(angle,0.,1.),5.); }
float card(vec3 ray, vec3 aim, vec3 up, vec2 size, vec2 feather) {
  aim=normalize(aim);
  vec3 right=normalize(cross(up,aim)), rise=cross(aim,right);
  float f=dot(ray,aim);
  vec2 uv=abs(vec2(dot(ray,right),dot(ray,rise)))/(max(.07,f)*size);
  vec2 light=1.-smoothstep(1.-feather,1.+feather,uv);
  return light.x*light.y*smoothstep(.04,.32,f);
}
vec3 studioRay(vec3 p, vec3 d) {
  float b=dot(p,d);
  return normalize(p+(sqrt(max(.01,b*b+24.-dot(p,p)))-b)*d);
}
vec3 studio(vec3 dir) {
  vec3 room=mix(vec3(.016,.018,.032),vec3(.21,.23,.28),smoothstep(-.66,.94,dir.y));
  vec3 up=vec3(-.18,1.,.26);
  float silk=card(dir,vec3(.87,-.39,-.21),up,vec2(.69,.45),vec2(.51,.70));
  float lilac=card(dir,vec3(-.68,.47,-.56),up,vec2(.82,.43),vec2(.59,.72));
  float slit=card(dir,vec3(-.78,.37,-.29),vec3(.28,.21,.94),vec2(.70,.054),vec2(.72,.62));
  float peach=card(dir,vec3(.45,.51,-.73),vec3(.73,-.52,.23),vec2(.63,.33),vec2(.54,.76));
  float edge=card(dir,vec3(.92,-.35,.12),vec3(.25,.95,.10),vec2(.037,.46),vec2(.48,.77));
  // A tall book light runs along the return. The white lip of the reflector
  // is seen separately from the lilac reflected field on the broad flank.
  vec3 stand=vec3(-.04,1.,.10);
  float flank=card(dir,vec3(-.92,-.10,.36),stand,vec2(.19,.53),vec2(.91,.83));
  float lip=card(dir,vec3(-.97,-.11,.21),stand,vec2(.018,.41),vec2(.64,.88));
  return room+vec3(1.40,2.41,2.48)*silk+vec3(1.55,1.05,2.95)*lilac
             +vec3(3.10,2.98,3.70)*slit+vec3(2.65,1.38,.72)*peach+vec3(2.20,2.57,2.60)*edge
             +vec3(1.25,.81,2.56)*flank+vec3(2.2,2.12,2.75)*lip;
}
vec3 sampleRear(vec2 uv) {
  vec2 scene=(2.*uv-1.)*vec2(resolution.x/resolution.y,1.);
  vec2 margin=min(uv,1.-uv)*resolution;
  float inside=smoothstep(.0,2.,min(margin.x,margin.y));
  vec3 encoded=texture(rearImage,uv).rgb;
  vec3 linear=-log(max(vec3(.001),1.-pow(encoded,vec3(2.2))))/1.24;
  return mix(ink(scene),linear,inside);
}
void main() {
  vec3 view=vec3(0.,0.,-1.), n=normalize(face);
  n=faceforward(n,view,n);
  float facing=max(.001,-dot(n,view));
  vec3 reflectedRay=studioRay(point,reflect(view,n));
  vec3 reflected=studio(reflectedRay);
  vec3 inside=refract(view,n,1./1.48);
  float path=2.*skin/max(.25,-dot(n,inside));
  vec2 travel=inside.xy*path;
  // Sample the back normal at the refracted exit. On the long flanks the
  // faces are parallel. In a bend the ray leaves at a new angle.
  vec3 exitNormal=normalize(backFace);
  vec3 outgoing=refract(inside,exitNormal,1.48);
  vec2 rayOffset=outgoing.xy/max(.30,-outgoing.z);
  float critical=1.-1.48*1.48*(1.-pow(clamp(-dot(inside,exitNormal),0.,1.),2.));
  vec3 through;
  bool front=layer==0;
  if (front) {
    vec2 screen=gl_FragCoord.xy/resolution;
    vec2 toUV=.5*resolution.y/resolution;
    vec2 offset=(travel+rayOffset*clamp(point.z+1.,.65,2.8))*toUV;
    through=sampleRear(screen+offset);
    // A faint second image of the real rear edge makes the thickness legible
    // where both plates meet. On open studio space both paths see the same ink.
    vec3 innerReturn=sampleRear(screen+offset+(2.*travel+.12*rayOffset)*toUV);
    through=mix(through,innerReturn,.033+.07*(1.-facing));
  } else {
    through=ink(point.xy+travel+2.*rayOffset);
    // An apricot bounce opposite the cut crosses the counterfold and is then
    // visible a second time, displaced and filtered through the violet plate.
    vec3 lamp=studioRay(point*1.65,reflect(view,n));
    float bounce=card(lamp,vec3(.58,.39,-.72),vec3(.82,-.48,.28),vec2(.67,.43),vec2(.66,.74));
    float flag=smoothstep(-.92,.23,across);
    through+=vec3(1.15,.55,.25)*bounce*(.09+.91*flag);
  }
  float internal=mix(.82,fresnel(max(0.,-dot(outgoing,exitNormal))),smoothstep(-.04,.10,critical));
  vec3 exitReflection=studio(studioRay(point+inside*path,reflect(view,exitNormal)));
  through=mix(through,exitReflection,internal);
  vec3 dye=front ? vec3(.45,1.48,.065) : vec3(.25,.065,.095);
  float opticalLength=path*(front ? mix(3.8,12.,smoothstep(-.95,.90,across)) : 5.)*(1.+polished);
  vec3 transmission=transmitGlass(through,dye,opticalLength);
  float edgeLight=exp(-2.35*(1.-across))*(.19+.48*facing);
  float fill=.012+.063*(1.-facing)+edgeLight+.09*polished;
  vec3 pigment=front ? vec3(.37,.17,1.0) : vec3(.20,.37,.40);
  vec3 lit=mix(transmission,reflected,fresnel(facing))+.055*reflected+pigment*fill;
  pixel=vec4(exposeGlass(max(lit,vec3(0.)))+grain(gl_FragCoord.xy),1.);
}`;

const backdrop = `#version 300 es
precision highp float;
uniform vec2 resolution;
uniform sampler2D rearImage;
uniform bool copyRear;
out vec4 pixel;
${glassCore}
${ink}
void main() {
  vec2 uv=gl_FragCoord.xy/resolution;
  vec2 p=(2.*gl_FragCoord.xy-resolution)/resolution.y;
  pixel=vec4(copyRear ? texture(rearImage,uv).rgb : exposeGlass(ink(p))+grain(gl_FragCoord.xy),1.);
}`;

// A closed perimeter gives both skins, round polished long edges and raked ends.
// End vertices are duplicated so the machined end faces have their own normals.
function plateMesh() {
  const vertices=[], indices=[], ring=[];
  const widthSteps=48, lipSteps=12, lengthSteps=112;
  for (let i=0;i<=widthSteps;i++) ring.push([-1+2*i/widthSteps,1,0]);
  for (let i=1;i<=lipSteps;i++) {
    const a=Math.PI*i/lipSteps;
    ring.push([1,Math.cos(a),Math.sin(a)]);
  }
  for (let i=1;i<=widthSteps;i++) ring.push([1-2*i/widthSteps,-1,0]);
  for (let i=1;i<lipSteps;i++) {
    const a=Math.PI*(1+i/lipSteps);
    ring.push([-1,Math.cos(a),Math.sin(a)]);
  }
  const size=ring.length;
  const rows=[0,.002];
  for (let i=1;i<lengthSteps;i++) rows.push(i/lengthSteps);
  rows.push(.998,1);
  for (let row=0;row<rows.length;row++) {
    for (let j=0;j<size;j++) {
      vertices.push(rows[row],...ring[j],0);
      if (row===rows.length-1) continue;
      const a=row*size+j, b=row*size+(j+1)%size;
      indices.push(a,b,a+size,b,b+size,a+size);
    }
  }
  for (const end of [0,1]) {
    const start=vertices.length/5;
    for (const section of ring) vertices.push(end,...section,end===0 ? -1 : 1);
    // Cap the width in short strips. A fan could cut across the curved return.
    for (let j=0;j<widthSteps;j++) {
      const top=start+j, bottom=start+widthSteps+lipSteps+widthSteps-j;
      indices.push(top,top+1,bottom,bottom,top+1,bottom-1);
    }
    for (const edge of [widthSteps,widthSteps*2+lipSteps]) {
      for (let j=1;j<lipSteps;j++) indices.push(start+edge,start+(edge+j)%size,start+(edge+j+1)%size);
    }
  }
  return { vertices:new Float32Array(vertices),indices:new Uint16Array(indices) };
}

export function createForwardFold(gl) {
  const glass=createOpticalProgram(gl,glassFragment,glassVertex);
  const wall=createOpticalProgram(gl,backdrop);
  const mesh=plateMesh(), vao=gl.createVertexArray(), quad=gl.createVertexArray();
  const vertex=gl.createBuffer(), element=gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,vertex);
  gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,4,gl.FLOAT,false,20,0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1,1,gl.FLOAT,false,20,16);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,element);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
  const rear=gl.createTexture(), resolved=gl.createFramebuffer(), studio=gl.createFramebuffer();
  const color=gl.createRenderbuffer(), depth=gl.createRenderbuffer();
  const samples=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
  gl.bindTexture(gl.TEXTURE_2D,rear);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,resolved);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,rear,0);
  gl.bindFramebuffer(gl.FRAMEBUFFER,studio);
  gl.bindRenderbuffer(gl.RENDERBUFFER,color);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,color);
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  const size=gl.getUniformLocation(glass,'resolution'), pose=gl.getUniformLocation(glass,'passage');
  const layer=gl.getUniformLocation(glass,'layer'), roomSize=gl.getUniformLocation(wall,'resolution');
  const copyRear=gl.getUniformLocation(wall,'copyRear');
  let width=0,height=0;
  function resize(w,h) {
    gl.bindTexture(gl.TEXTURE_2D,rear);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    for (const [buffer,format] of [[color,gl.RGBA8],[depth,gl.DEPTH_COMPONENT16]]) {
      gl.bindRenderbuffer(gl.RENDERBUFFER,buffer);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,format,w,h);
    }
    for (const target of [resolved,studio]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER,target);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw new Error('Optical render target unavailable');
    }
    width=w; height=h;
  }
  function room(copy) {
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(wall);
    gl.bindVertexArray(quad);
    gl.uniform2f(roomSize,width,height);
    gl.uniform1i(copyRear,copy ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function surface(id,front,back) {
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(glass);
    gl.bindVertexArray(vao);
    gl.uniform2f(size,width,height);
    gl.uniform2f(pose,front,back);
    gl.uniform1i(layer,id);
    gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0);
  }
  return {
    draw(w,h,front,back) {
      if (width!==w || height!==h) resize(w,h);
      gl.bindFramebuffer(gl.FRAMEBUFFER,studio);
      room(false);
      surface(1,front,back);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,resolved);
      gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.bindTexture(gl.TEXTURE_2D,rear);
      room(true);
      surface(0,front,back);
    },
    dispose() {
      gl.deleteTexture(rear); gl.deleteFramebuffer(studio); gl.deleteFramebuffer(resolved);
      gl.deleteRenderbuffer(color); gl.deleteRenderbuffer(depth);
      gl.deleteBuffer(vertex); gl.deleteBuffer(element); gl.deleteVertexArray(vao); gl.deleteVertexArray(quad);
      gl.deleteProgram(wall); gl.deleteProgram(glass);
    },
  };
}
