import { bulgesOf, flatOf, type Stand } from "./halves.ts";

/** A colour in oklab. `cover` is how much of it covers the ground: some looks have a grey that lets it through. */
export type Lab = readonly [lightness: number, a: number, b: number, cover?: number];

export interface Lit {
  readonly front: Lab;
  readonly back: Lab;
  /** The light's own colour. It stays while the halves go grey. */
  readonly light: Lab;
  readonly onDark: boolean;
  /** How much light there is, how much more for the moment of a change, and how bright the seam is as the halves meet. */
  readonly level: number;
  readonly swell: number;
  readonly meet: number;
  /** How much of it lies on the back half, how grey the halves are, and how far they are from any of the three colours. */
  readonly side: number;
  readonly grey: number;
  readonly pale: number;
}

const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

/**
 * A soft, even glow round the two halves, in their own colour. It fades towards the gap, so the gap shows what is behind
 * the piece. The halves are matte, and a little brighter at their straight sides.
 *
 * `over` covers the ground no more than the light itself does: at the rim, where the glow is next to nothing, more would be black dots.
 */
const FRAGMENT = `precision highp float;
uniform vec4 place,wide;uniform vec3 lit;uniform vec4 front,back,glow,tone;uniform float size,over;
float outside(vec2 q,float r){
vec2 o=vec2(max(q.x>=0.?wide.x:wide.y,.004),r);float k=length(q/o);
return max(k*(k-1.)/max(length(q/(o*o)),1e-4),max(abs(q.y)-r,max(-q.x-wide.y,q.x-wide.x)));}
vec4 at(float level){
vec2 px=(gl_FragCoord.xy-size*.5)*vec2(1.,-1.),p=px/(size*.25);
float r=wide.z,flat_=place.z,unit=size*.25,dust=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
vec2 n=place.xy,t=vec2(-n.y,n.x),s=vec2(dot(p,n),dot(p,t));
vec2 qa=vec2(-s.x-flat_,-s.y-place.w),qb=vec2(s.x-flat_,s.y-place.w);
float da=outside(qa,r),db=outside(qb,r),open=smoothstep(0.,.05,flat_);
float ga=exp(-max(0.,da)*4.6)*mix(1.,smoothstep(0.,.6*r,qa.x+wide.y),open);
float gb=exp(-max(0.,db)*4.6)*mix(1.,smoothstep(0.,.6*r,qb.x+wide.y),open);
float side=glow.w,dark=tone.z;
vec3 col=lit;float a=max(ga*max(0.,1.-side*.7),gb*(1.+side*.25))*(level*.62+glow.y*.3)*(1.-smoothstep(.45,.98,length(px)/(size*.5)))*mix(.5,.62,dark);
for(int i=0;i<2;i++){
bool f=i==1;vec2 q=f?qa:qb;vec4 ink=f?front:back;vec3 base=ink.rgb;float on=clamp(.5-(f?da:db)*unit,0.,1.)*ink.a,deep=max(0.,q.x);
float own=(level*.5+glow.y*.25)*(f?max(0.,1.-side):1.+side*.5)/(1.+deep*deep*5.);
vec3 c=mix(pow(base,vec3(mix(1.12,1.25,dark)))*mix(.9,.74,dark),base,max(tone.x,tone.y));
c=mix(c,mix(base,lit,.6),1.-exp(-own*1.5));
c=mix(c,mix(lit,vec3(1.),.72),exp(-deep*unit/1.3)*min(1.,glow.z)*(1.-open)*wide.w*(1.-smoothstep(r*.7,r*.98,abs(q.y))));
float all=on+a*(1.-on);col=(c*on+col*a*(1.-on))/max(1e-4,all);a=all;}
col=pow(clamp(col,0.,1.),vec3(1./2.2))+(dust-.5)/160.;
if(dark>.5)col=max(col,vec3(.105));
a=clamp(a+(a<.99?(dust-.5)/200.*step(.002,a):0.),0.,1.);
return vec4(clamp(col,0.,1.)*a,a);}
void main(){
vec4 c=at(glow.x);
if(over>0.){vec4 h=at(over);vec3 up=(h.rgb-c.rgb)/max(1.-c.rgb,.002),down=(c.rgb-h.rgb)/max(c.rgb,.002);
float bare=1.-c.a,need=(h.a-c.a)/max(bare,.002),k=max(max(max(up.r,up.g),max(up.b,need)),max(down.r,max(down.g,down.b)));
k=clamp(min(k,need+.004/max(bare,.004)),0.,1.);
c=vec4(clamp(h.rgb-c.rgb*(1.-k),0.,k),k);}
gl_FragColor=c;}`;

type Set = (name: string, values: readonly number[]) => void;
interface Painter {
  readonly canvas: HTMLCanvasElement;
  readonly gl: WebGLRenderingContext;
  readonly set: Set;
}

/** One for all the lights of a page, made when the first large one is drawn. `null` where the browser has none. */
let painter: Painter | null | undefined;

function makePainter(page: Document): Painter | null {
  const canvas = page.createElement("canvas");
  const gl = canvas.getContext("webgl", { antialias: false });
  const program = gl?.createProgram();
  if (!gl || !program) return null;
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "p");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const set: Set = (name, values) => {
    const at = gl.getUniformLocation(program, name);
    if (values.length === 4) gl.uniform4fv(at, values);
    else if (values.length === 3) gl.uniform3fv(at, values);
    else gl.uniform1fv(at, values);
  };
  return { canvas, gl, set };
}

/** In light instead of in what the eye makes of it, where colours add up as they do in the world. */
function toLinear([L, a, b]: Lab): number[] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, 2.6097574011 * m - 1.2684380046 * l - 0.3413193965 * s, 1.707614701 * s - 0.0041960863 * l - 0.7034186147 * m].map((part) => Math.min(1, Math.max(0, part)));
}

/** From one colour to the next it goes through light: brighter, and with half of its colour, so that no third state shows on the way. */
export const throughLight = ([L, a, b]: Lab, pale: number, brightest: number): number[] =>
  toLinear([L + (brightest - L) * 0.85 * pale, a * (1 - 0.5 * pale), b * (1 - 0.5 * pale)]);

/**
 * Draws one light into its canvas, which is twice as wide as the light. `false` where that can't be done, and the flat one has to do.
 * With `over` it is what makes this light one of that level where it lies over it. It may be faded: half of it makes half of the way.
 */
export function paint(canvas: HTMLCanvasElement, width: number, stand: Stand, lit: Lit, over = 0): boolean {
  if (painter?.gl.isContextLost()) painter = undefined; // the browser took it back: another one, next time it is asked
  painter ??= painter === null ? null : makePainter(canvas.ownerDocument);
  const picture = canvas.getContext("2d");
  if (!painter || !picture) return false;
  const { canvas: from, gl, set } = painter;
  for (const one of [from, canvas]) if (one.width !== width || one.height !== width) one.width = one.height = width;
  gl.viewport(0, 0, width, width);
  const [out, back] = bulgesOf(stand);
  const brightest = lit.onDark ? 0.96 : 0.93;
  set("size", [width]);
  set("place", [Math.cos(stand.turn), Math.sin(stand.turn), flatOf(stand) / 6, stand.slip / 6]);
  set("wide", [out / 6, back / 6, stand.radius / 6, Math.max(0, Math.cos(stand.over))]);
  set("front", [...throughLight(lit.front, lit.pale, brightest), lit.front[3] ?? 1]);
  set("back", [...throughLight(lit.back, lit.pale, brightest), lit.back[3] ?? 1]);
  set("lit", throughLight(lit.light, lit.pale, 0.96));
  set("over", [over]);
  set("glow", [lit.level, lit.swell, lit.meet, lit.side]);
  set("tone", [lit.grey, lit.pale, lit.onDark ? 1 : 0, 0]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  picture.clearRect(0, 0, width, width);
  picture.drawImage(from, 0, 0);
  return true;
}
