// Pose mesh in local coordinates, with weighted joints and fixed paws.
export function rig(px: number) {
  const el = document.createElement('canvas')
  el.width = el.height = px
  const g = el.getContext('webgl', {
    depth: false,
    antialias: false,
    alpha: true,
    premultipliedAlpha: true,
  })
  if (!g) return
  const vertex = `attribute vec2 uv;varying vec2 v;uniform vec4 motion;uniform vec4 face;
 vec2 rotate(vec2 p,vec2 o,float a){float c=cos(a),s=sin(a);return o+mat2(c,s,-s,c)*(p-o);}
 void main(){
 v=uv;vec2 p=uv;
 float tail=face.w<0.?0.:(1.-smoothstep(.04,.36,p.x))*smoothstep(.25,.65,p.y);
 float wing=max(0.,face.w)*(1.-smoothstep(.09,.54,p.y))*(1.-smoothstep(.28,.69,p.x));
 float head=(face.w<0.?1.:smoothstep(.34,.68,p.x))*(1.-smoothstep(.38,.73,p.y));
 float torso=1.-smoothstep(.5,.96,p.y);
 p=mix(p,rotate(p,vec2(.33,.64),motion.z),tail);
 p=mix(p,rotate(p,vec2(.42,.45),motion.w),wing);
 p=mix(p,rotate(p,vec2(.57,.49),motion.y),head);
 p.y-=motion.x*torso;p.x+=(p.x-.46)*motion.x*torso;
 p.x+=face.z*.016*(1.-smoothstep(.01,.065,length(uv-face.xy)));
 gl_Position=vec4((p.x-.5)*1.72,(.5-p.y)*1.72,0.,1.);}`
  const frag = `precision mediump float; varying vec2 v;uniform sampler2D tex;uniform vec3 tint;
 void main(){vec4 c=texture2D(tex,v);float edge=1.-texture2D(tex,v-vec2(.005,.004)).a;gl_FragColor=vec4(c.rgb*(1.+tint*.092)+edge*c.a*tint*.55,c.a);}`
  const program = g.createProgram()!
  for (const [type, code] of [
    [g.VERTEX_SHADER, vertex],
    [g.FRAGMENT_SHADER, frag],
  ] as const) {
    const s = g.createShader(type)!
    g.shaderSource(s, code)
    g.compileShader(s)
    if (!g.getShaderParameter(s, g.COMPILE_STATUS)) return
    g.attachShader(program, s)
    g.deleteShader(s)
  }
  g.linkProgram(program)
  if (!g.getProgramParameter(program, g.LINK_STATUS)) return
  g.useProgram(program)
  const mesh: number[] = []
  for (let x = 0; x < 44; x++)
    for (let y = 0; y < 44; y++)
      for (const n of [0, 1, 2, 2, 1, 3]) mesh.push((x + (n % 2)) / 44, (y + (n >> 1)) / 44)
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer())
  g.bufferData(g.ARRAY_BUFFER, new Float32Array(mesh), g.STATIC_DRAW)
  const uv = g.getAttribLocation(program, 'uv')
  g.enableVertexAttribArray(uv)
  g.vertexAttribPointer(uv, 2, g.FLOAT, false, 0, 0)
  const [motion, face, tint] = ['motion', 'face', 'tint'].map((k) => g.getUniformLocation(program, k)),
    cache = new Map<HTMLImageElement, WebGLTexture>()
  return {
    dispose: () => g.getExtension('WEBGL_lose_context')?.loseContext(),
    draw(
      img: HTMLImageElement,
      t: number,
      nod: number,
      eye: number[],
      look: number,
      wings: boolean,
      c: number[],
      panda = false,
    ) {
      if (g.isContextLost()) return
      if (!cache.has(img)) {
        const tex = g.createTexture()!
        cache.set(img, tex)
        g.bindTexture(g.TEXTURE_2D, tex)
        g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1)
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img)
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR)
        for (const x of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T])
          g.texParameteri(g.TEXTURE_2D, x, g.CLAMP_TO_EDGE)
      }
      g.bindTexture(g.TEXTURE_2D, cache.get(img)!)
      g.uniform4f(
        motion,
        0.015 * Math.sin(t * 2.5),
        nod + 0.045 * Math.sin(t * 1.7),
        0.115 * Math.cos(t * 3),
        0.1 * Math.sin(t * 3.6) + nod * 0.6,
      )
      g.uniform4f(face, eye[0], eye[1], look, panda ? -1 : +wings)
      g.uniform3fv(tint, c)
      g.clear(g.COLOR_BUFFER_BIT)
      g.drawArrays(g.TRIANGLES, 0, mesh.length / 2)
      return el
    },
  }
}
