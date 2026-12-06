// Utilidades mínimas para un quad de pantalla completa con un fragment shader.

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

export const NOISE = `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++){ v += a * noise(p); p = p * 2.03 + 1.7; a *= .5; } return v; }
float starLayer(vec2 g, float density, float size, float t){
  vec2 id = floor(g), f = fract(g) - .5;
  float h = hash(id);
  vec2 o = (vec2(hash(id + 3.1), hash(id + 7.7)) - .5) * .7;
  float d = length(f - o);
  return step(1. - density, h) * smoothstep(size, 0., d) * (.55 + .45 * sin(t * (1. + h * 3.) + h * 40.));
}
`;

export function createQuad(canvas, fragSource) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false });
  if (!gl) return null;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, 'precision highp float;\n' + NOISE + fragSource));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const locs = {};
  const loc = (name) => (name in locs ? locs[name] : (locs[name] = gl.getUniformLocation(prog, name)));

  return {
    gl,
    // Ajusta el tamaño interno del canvas a una fracción de su tamaño CSS.
    resize(scale) {
      const w = Math.max(1, Math.round(canvas.clientWidth * scale));
      const h = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      return [w, h];
    },
    set(name, ...v) {
      const l = loc(name);
      if (l === null) return;
      if (v[0] instanceof Float32Array) gl.uniform4fv(l, v[0]);
      else gl[`uniform${v.length}f`](l, ...v);
    },
    draw() { gl.drawArrays(gl.TRIANGLES, 0, 3); },
  };
}
