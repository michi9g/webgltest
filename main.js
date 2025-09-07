"use strict";

const w=1600;
const h=900;
const up=[0,1,0];
const camSpeed=0.1;
const halfPI=Math.PI/2;

let c={};

const vertexShaderSource = `#version 300 es
in vec4 a_position;

void main() {
  gl_Position = a_position;
}
`;

const fragmentShaderSource = `#version 300 es
precision highp float;

uniform vec3 camPos;
uniform vec3 camDir;
uniform vec3 camRight;
uniform vec3 camUp;
out vec4 outColor;

#define MAX_DIST 100.
#define MAX_STEPS 500
#define HIT_DIST 0.001

#define W ${w}.
#define H ${h}.
#define UP vec3(0.,1.,0.)
#define AMBIENT_LIGHT (0.2*vec3(1.,1.,1.))
#define POINT_LIGHT (0.8*vec3(1.,1.,1.))
#define POINT_LIGHT_POS (3.*vec3(1.,1.,1.))

float sdDodec(vec3 p,float r){
	float G=sqrt(5.)*.5+.5;
	vec3 n=normalize(vec3(G,1,0));
	float d=0.;
    p=abs(p);
    d=max(d,dot(p,n));
    d=max(d,dot(p,n.yzx));
    d=max(d,dot(p,n.zxy));
	return d-r;
}

float sdIcosa(vec3 p,float r){
	float G=sqrt(5.)*.5+.5;
	vec3 n=normalize(vec3(G,1./G,0));
	float d=0.;
    p=abs(p);
    d=max(d,dot(p,n));
    d=max(d,dot(p,n.yzx));
    d=max(d,dot(p,n.zxy));
	d=max(d,dot(p,normalize(vec3(1))));
    return d-r;
}

float sdBox( vec3 p, vec3 b )
{
  vec3 q = abs(p) - b;
  return length(max(q,0.0)) + min(max(q.x,max(q.y,q.z)),0.0);
}

float sdf(vec3 p){
    float d;
    //d=sdDodec(p,1.);
    d=sdIcosa(p,1.);
    //d=length(p)-1.;
    //d=min(d,p.y);
    d=min(d,-sdBox(p,4.*vec3(1.,1.,1.)));
    return d;
}

float rayMarch(vec3 ro, vec3 rd){
    float d=0.;
    for(int i=0;i<MAX_STEPS;i++){
        float dist=sdf(ro+d*rd);
        d+=dist;
        if(d>MAX_DIST)return MAX_DIST;
        if(dist<HIT_DIST)return d;
    }
    return MAX_DIST;
}

vec3 calcNormal(vec3 p) // for function f(p)
{
    const float h = 0.0001; // replace by an appropriate value
    const vec2 k = vec2(1,-1);
    return normalize( k.xyy*sdf( p + k.xyy*h ) + 
                      k.yyx*sdf( p + k.yyx*h ) + 
                      k.yxy*sdf( p + k.yxy*h ) + 
                      k.xxx*sdf( p + k.xxx*h ) );
}

void main() {
    vec2 uv=2.*gl_FragCoord.xy/H;
    uv.x-=W/H;
    uv.y-=1.;

    vec3 rd=normalize(camDir+uv.x*camRight+uv.y*camUp);
    float d=rayMarch(camPos,rd);
    vec3 p=camPos+d*rd;
    vec3 n=calcNormal(p);

    vec3 col=vec3(0.);
    if(d!=MAX_DIST){
        //vec3 tex=max(n,0.);
        vec3 tex=vec3(1.);
        col+=tex*AMBIENT_LIGHT;

        float point_light=max(dot(n,normalize(POINT_LIGHT_POS-p)),0.);
        point_light*=point_light*point_light*point_light;
        col+=tex*POINT_LIGHT*point_light;
    }
    outColor=vec4(col,1.);
}
`;

function createShader(gl, type, source) {
  let shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  let success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
  if (success) {
    return shader;
  }

  console.log(gl.getShaderInfoLog(shader));  // eslint-disable-line
  gl.deleteShader(shader);
  return undefined;
}

function createProgram(gl, vertexShader, fragmentShader) {
  let program = gl.createProgram();
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  let success = gl.getProgramParameter(program, gl.LINK_STATUS);
  if (success) {
    return program;
  }

  console.log(gl.getProgramInfoLog(program));  // eslint-disable-line
  gl.deleteProgram(program);
  return undefined;
}

function clamp(x,a,b){
    return Math.min(Math.max(x, a), b);
}
function vadd(a,b){
    return [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
}
function vcross(a,b){
    return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
}
function vdot(a,b){
    return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
}
function vdot2(v){
    return vdot(v,v);
}
function vlen(v){
    return Math.sqrt(vdot2(v));
}
function vmult(v,s){
    return [v[0]*s,v[1]*s,v[2]*s];
}
function vnorm(v){
    return vmult(v,1/vlen(v));
}

function keydown(ev){
    switch(ev.code){
        case "KeyW":
            c.camPos=vadd(c.camPos,vmult(c.camPlaneDir,camSpeed));
            break;
        case "KeyA":
            c.camPos=vadd(c.camPos,vmult(c.camRight,-camSpeed));
            break;
        case "KeyS":
            c.camPos=vadd(c.camPos,vmult(c.camPlaneDir,-camSpeed));
            break;
        case "KeyD":
            c.camPos=vadd(c.camPos,vmult(c.camRight,camSpeed));
            break;
        case "Space":
            c.camPos=vadd(c.camPos,vmult(up,camSpeed));
            break;
        case "KeyX":
            c.camPos=vadd(c.camPos,vmult(up,-camSpeed));
            break;
        default:
            return;
    }
    c.gl.uniform3fv(c.camPosLoc,c.camPos);
}

function mousemove(ev){
    c.camAltitude=clamp(c.camAltitude-ev.movementY/100,-halfPI,halfPI);
    c.camAzimuth=(c.camAzimuth+ev.movementX/100)%(2*Math.PI);

    c.camPlaneDir[0]=Math.cos(c.camAzimuth);
    c.camPlaneDir[2]=Math.sin(c.camAzimuth);
    const cosAlt=Math.cos(c.camAltitude);

    c.camDir[0]=c.camPlaneDir[0]*cosAlt;
    c.camDir[1]=Math.sin(c.camAltitude);
    c.camDir[2]=c.camPlaneDir[2]*cosAlt;

    c.camRight=vnorm(vcross(c.camDir,up));
    c.camUp=vnorm(vcross(c.camRight,c.camDir));

    c.gl.uniform3fv(c.camDirLoc,c.camDir);
    c.gl.uniform3fv(c.camRightLoc,c.camRight);
    c.gl.uniform3fv(c.camUpLoc,c.camUp);
}

function main() {
    let canvas = document.getElementById("canvas");
    canvas.width=w;
    canvas.height=h;

    document.addEventListener("pointerlockchange", ()=>{
        if(document.pointerLockElement===canvas) document.addEventListener("mousemove", mousemove, false);
        else document.removeEventListener("mousemove", mousemove, false);
    }, false);
    canvas.addEventListener("click", async () => {
        await canvas.requestPointerLock();
    });
    document.onkeydown=keydown;


    let gl = canvas.getContext("webgl2");
    if(!gl) return;

    let vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource);
    let fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource);

    let program = createProgram(gl, vertexShader, fragmentShader);

    // look up where the vertex data needs to go.
    let positionAttributeLocation = gl.getAttribLocation(program, "a_position");

    c.camPosLoc = gl.getUniformLocation(program, "camPos");
    c.camDirLoc = gl.getUniformLocation(program, "camDir");
    c.camRightLoc = gl.getUniformLocation(program, "camRight");
    c.camUpLoc = gl.getUniformLocation(program, "camUp");

    // Create a buffer and put three 2d clip space points in it
    let positionBuffer = gl.createBuffer();

    // Bind it to ARRAY_BUFFER (think of it as ARRAY_BUFFER = positionBuffer)
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);

    let positions = [
    -1, -1,
    3, -1,
    -1, 3
    ];
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

    // Create a vertex array object (attribute state)
    let vao = gl.createVertexArray();

    // and make it the one we're currently working with
    gl.bindVertexArray(vao);

    // Turn on the attribute
    gl.enableVertexAttribArray(positionAttributeLocation);

    // Tell the attribute how to get data out of positionBuffer (ARRAY_BUFFER)
    let size = 2;          // 2 components per iteration
    let type = gl.FLOAT;   // the data is 32bit floats
    let normalize = false; // don't normalize the data
    let stride = 0;        // 0 = move forward size * sizeof(type) each iteration to get the next position
    let offset = 0;        // start at the beginning of the buffer
    gl.vertexAttribPointer(
    positionAttributeLocation, size, type, normalize, stride, offset);

    //webglUtils.resizeCanvasToDisplaySize(gl.canvas);

    // Tell WebGL how to convert from clip space to pixels
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);

    // Tell it to use our program (pair of shaders)
    gl.useProgram(program);

    // Bind the attribute/buffer set we want.
    gl.bindVertexArray(vao);

    c.gl=gl;
    c.camPos=[0,0,3];
    c.camDir=vnorm([0,0,-1]);
    c.camPlaneDir=vnorm([0,0,-1]);
    c.camRight=vnorm(vcross(c.camDir,up));
    c.camUp=vnorm(vcross(c.camRight,c.camDir));
    c.camAltitude=0;
    c.camAzimuth=-halfPI;

    c.gl.uniform3fv(c.camPosLoc,c.camPos);
    c.gl.uniform3fv(c.camDirLoc,c.camDir);
    c.gl.uniform3fv(c.camRightLoc,c.camRight);
    c.gl.uniform3fv(c.camUpLoc,c.camUp);

    requestAnimationFrame(frame);
}

function frame(ts){

    c.gl.drawArrays(c.gl.TRIANGLES, 0, 3);

    requestAnimationFrame(frame);
}

main();