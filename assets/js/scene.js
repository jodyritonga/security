// A cloud of phones that lines up into one address from exactly one viewpoint.
//
// Every phone is an instanced slab; its outline is drawn in the fragment shader, so
// lines stay sharp at any size. The address is not a texture on a phone: it is
// projected into the scene from a fixed viewpoint, like paint from a projector. Seen
// from that viewpoint it looks flat and whole. Seen from anywhere else it falls apart.
(() => {
  const W = 72, H = 154, T = 7, R = 11; // one phone, in millimetres
  const FOV = 24;
  const rad = (d) => (d * Math.PI) / 180;

  const random = (s) => () => {
    s = Math.imul(s ^ (s >>> 15), 1 | s);
    s ^= s + Math.imul(s ^ (s >>> 7), 61 | s);
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  };

  // A camera on a sphere around the origin, looking in. Angles in degrees.
  function camera(yaw, pitch, D, aspect) {
    const [a, b] = [rad(yaw), rad(pitch)];
    const [cy, sy, cp, sp] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    const x = [cy, 0, -sy], y = [-sy * sp, cp, -cy * sp], z = [sy * cp, sp, cy * cp];
    const f = 1 / Math.tan(rad(FOV) / 2), n = 60, F = 5000;
    const A = (F + n) / (n - F), B = (2 * F * n) / (n - F), g = f / aspect;
    const m = new Float32Array(16);
    for (let c = 0; c < 3; c += 1) m.set([g * x[c], f * y[c], A * z[c], -z[c]], c * 4);
    m.set([0, 0, -A * D + B, D], 12);
    return { m, x, y, z, D, tx: aspect / f, ty: 1 / f };
  }
  const project = ({ m }, p) => {
    const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, w];
  };
  // The point seen at (nx, ny), at distance t in front of the camera.
  const unproject = (c, nx, ny, t) => [0, 1, 2].map((i) => c.x[i] * nx * c.tx * t + c.y[i] * ny * c.ty * t + c.z[i] * (c.D - t));

  const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const face = (c, p, inset) => CORNERS.map(([i, j]) => project(c, [p[0] + i * (W / 2 - inset), p[1] + j * (H / 2 - inset), p[2] + T / 2]));
  const covers = (q, x, y) => {
    for (let i = 0; i < 4; i += 1) {
      const a = q[i], b = q[(i + 1) % 4];
      if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) <= 0) return false;
    }
    return true;
  };

  // Place phones until each address has a screen behind every part of it, then
  // scatter a few more. `clear` keeps the space behind text empty.
  function place(cams, boxes, clear, o) {
    const rand = random(o.seed), phones = [];
    const hidesText = (p) => clear.some(([k, x0, y0, x1, y1]) => {
      const q = face(cams[k], p, 0);
      if (q.some((e) => e[2] < 80)) return true;
      const X = q.map((e) => e[0]), Y = q.map((e) => e[1]);
      return Math.max(...X) > x0 && Math.min(...X) < x1 && Math.max(...Y) > y0 && Math.min(...Y) < y1;
    });
    const clash = (p) => phones.some((q) => Math.abs(p[0] - q[0]) < W + 6 && Math.abs(p[1] - q[1]) < H + 6 && Math.abs(p[2] - q[2]) < o.gap);
    cams.forEach((c, k) => {
      const [bx, by, bw, bh] = boxes[k];
      let cells = [];
      for (let i = 0; i <= 60; i += 1) for (let j = 0; j <= 12; j += 1) cells.push([bx + bw * (i / 60 - 0.5), by + bh * (j / 12 - 0.5)]);
      const cover = (p) => { const q = face(c, p, 3); cells = cells.filter((e) => !covers(q, e[0], e[1])); };
      phones.forEach(cover);
      for (let n = 0; cells.length && n < 200; n += 1) {
        const cell = cells[Math.floor(rand() * cells.length)];
        let best, most = 0;
        for (let t = 0; t < 22; t += 1) {
          const p = unproject(c, cell[0], cell[1], c.D + (rand() * 2 - 1) * o.depth);
          p[0] += (rand() - 0.5) * W * 0.8;
          p[1] += (rand() - 0.5) * H * 0.8;
          if (Math.abs(p[2]) > o.depth || clash(p) || hidesText(p)) continue;
          const q = face(c, p, 3), hit = cells.reduce((s, e) => s + covers(q, e[0], e[1]), 0);
          if (hit > most) { most = hit; best = p; }
        }
        if (best) { phones.push(best); cover(best); }
      }
    });
    const want = phones.length + o.extra;
    for (let n = 0; n < 6000 && phones.length < want; n += 1) {
      const p = o.spread.map((s) => (rand() * 2 - 1) * s);
      if (!clash(p) && !hidesText(p)) phones.push(p);
    }
    return phones;
  }

  // A slab with rounded corners: position and normal per vertex.
  function slab() {
    const ring = [], out = [], z = T / 2;
    [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]].forEach(([i, j, a]) => {
      for (let k = 0; k <= 7; k += 1) {
        const c = Math.cos(rad(a + (90 * k) / 7)), s = Math.sin(rad(a + (90 * k) / 7));
        ring.push([i * (W / 2 - R) + R * c, j * (H / 2 - R) + R * s, c, s]);
      }
    });
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      out.push(0, 0, z, 0, 0, 1, a[0], a[1], z, 0, 0, 1, b[0], b[1], z, 0, 0, 1);
      out.push(0, 0, -z, 0, 0, -1, b[0], b[1], -z, 0, 0, -1, a[0], a[1], -z, 0, 0, -1);
      out.push(a[0], a[1], z, a[2], a[3], 0, a[0], a[1], -z, a[2], a[3], 0, b[0], b[1], -z, b[2], b[3], 0);
      out.push(a[0], a[1], z, a[2], a[3], 0, b[0], b[1], -z, b[2], b[3], 0, b[0], b[1], z, b[2], b[3], 0);
    });
    return new Float32Array(out);
  }

  const VERTEX = `#version 300 es
    layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 o;
    uniform mat4 view, a, b;
    out vec3 q, N; out vec4 A, B; out float w; flat out float turn;
    void main() { vec4 g = vec4(p + o, 1.); gl_Position = view * g; A = a * g; B = b * g; q = p; N = n; w = gl_Position.w;
      turn = fract(sin(dot(o, vec3(12.99, 78.23, 37.72))) * 4375.85); }`;

  const FRAGMENT = `#version 300 es
    precision highp float; precision highp sampler2DShadow;
    in vec3 q, N; in vec4 A, B; in float w; flat in float turn; out vec4 color;
    uniform vec3 ground, body, ink, red; uniform vec2 fog; uniform vec4 boxA, boxB; uniform vec3 mixing; uniform float px;
    uniform sampler2D wordsA, wordsB; uniform sampler2DShadow depthA, depthB;
    float box(vec2 p, vec2 h, float r) { vec2 d = abs(p) - h + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
    float line(float d, float s) { return 1. - smoothstep(s * px - .5, s * px + .5, abs(d) / fwidth(d)); }
    // r: is the address painted here; g: is this one of its letters
    vec2 paint(sampler2D words, sampler2DShadow depth, vec4 P, vec4 r, float whole) {
      vec3 u = P.xyz / P.w; vec2 m = (u.xy - r.xy) / r.zw + .5;
      vec2 v = texture(words, vec2(m.x, 1. - m.y)).rg;
      if (any(greaterThan(abs(m - .5), vec2(.5)))) v = vec2(0.);
      return v * mix(texture(depth, vec3(u.xy * .5 + .5, u.z * .5 + .5 - .0005)), 1., whole);
    }
    void main() {
      float l, shade = 1.; vec3 base = body;
      if (N.z > .5) {
        float d = box(q.xy, vec2(${W / 2}., ${H / 2}.), ${R}.);
        l = max(line(d + .7 * px * fwidth(d), .7), .5 * line(d + 2.8, .5));
        l = max(l, .6 * line(length(q.xy - vec2(0., ${H / 2 - 8}.)) - 1.9, .5));
        l = max(l, .34 * line(box(q.xy - vec2(0., ${H / 2 - 20}.), vec2(28., 4.6), 4.6), .5));
      } else {
        float e = ${T / 2} - abs(q.z), thick = ${T}. / fwidth(q.z) / px;
        l = N.z < -.5 ? 0. : mix(.85, line(e - .7 * px * fwidth(e), .7), smoothstep(2.5, 5., thick)); // too thin for two lines: one base = mix(body, ground, .65); shade = .6;
        if (abs(N.x) > .9) l = max(l, .5 * line(box(vec2(q.y - 26., q.z), vec2(11., 1.4), 1.4), .5));
      }
      float far = smoothstep(fog.x, fog.y, w);
      // Phones switch from the first address to the second one by one.
      float second = smoothstep(turn - .04, turn + .04, mixing.x * 1.08 - .04);
      vec2 u = paint(wordsA, depthA, A, boxA, mixing.y) * vec2(1. - second, 1.), v = paint(wordsB, depthB, B, boxB, mixing.z) * vec2(second, 1.);
      vec3 c = mix(mix(base, ink, l * (1. - .88 * far) * .92), ground, far * .55);
      c = mix(c, mix(ink * shade, ground, max(u.y, l * .42)), u.x);
      c = mix(c, mix(red * shade, ground, max(v.y, l * .42)), v.x);
      color = vec4(c, 1.);
    }`;

  const DEPTH_VERTEX = `#version 300 es
    layout(location=0) in vec3 p; layout(location=2) in vec3 o; uniform mat4 view; void main() { gl_Position = view * vec4(p + o, 1.); }`;
  const DEPTH_FRAGMENT = `#version 300 es
    precision mediump float; void main() {}`;

  // options: labels (1 or 2 canvases: red = painted, green = letters), views, boxes,
  // clear, colors, distance(aspect), and the numbers used by place().
  window.Viewpoint = function Viewpoint(canvas, o) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) return null;

    const program = (...sources) => {
      const p = gl.createProgram();
      sources.forEach((source, i) => {
        const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
        gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(p, s);
      });
      gl.linkProgram(p);
      return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
    };
    const main = program(VERTEX, FRAGMENT), depth = program(DEPTH_VERTEX, DEPTH_FRAGMENT);
    if (!main || !depth) return null;
    const names = {};
    const at = (name) => (names[name] ??= gl.getUniformLocation(main, name));

    const mesh = slab();
    gl.bindVertexArray(gl.createVertexArray());
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    [0, 1].forEach((i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); });
    const places = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, places);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(2, 1);

    const set = (pairs) => pairs.forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    const clamp = [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]];
    const textures = [0, 1, 2, 3].map(() => gl.createTexture());
    const bind = (i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, textures[i]); };
    const smooth = gl.getExtension('EXT_texture_filter_anisotropic');
    [0, 1].forEach((i) => {
      bind(i);
      if (o.labels[i]) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, o.labels[i]);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      gl.generateMipmap(gl.TEXTURE_2D);
      set([[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], ...clamp]);
      if (smooth) gl.texParameterf(gl.TEXTURE_2D, smooth.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    });
    // What each viewpoint can see. Paint only lands on the first surface it meets.
    const SIZE = 2048;
    const frames = [2, 3].map((i) => {
      bind(i);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SIZE, SIZE, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      set([[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], ...clamp]);
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, textures[i], 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      return f;
    });
    gl.enable(gl.DEPTH_TEST);

    let count = 0, aspect = 1, D = 1300;
    const drawAll = () => gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.length / 6, count);

    return {
      canvas,
      // Lay the phones out for the current size of the canvas.
      build() {
        const scale = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(canvas.clientWidth * scale);
        canvas.height = Math.round(canvas.clientHeight * scale);
        aspect = canvas.width / canvas.height;
        D = o.distance(aspect);
        const cams = o.labels.map((_, i) => camera(...o.views[i], D, aspect));
        const boxes = o.boxes(aspect).map(([x, y, w], i) => [x, y, w, (w * aspect * o.labels[i].height) / o.labels[i].width]);
        const phones = place(cams, boxes, o.clear(), { ...o, spread: [Math.max(300, D * 0.42 * aspect), D * 0.34, 430] });
        count = phones.length;
        gl.bindBuffer(gl.ARRAY_BUFFER, places);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(phones.flat()), gl.STATIC_DRAW);
        gl.useProgram(depth);
        gl.viewport(0, 0, SIZE, SIZE);
        cams.forEach((c, i) => {
          gl.bindFramebuffer(gl.FRAMEBUFFER, frames[i]);
          gl.clear(gl.DEPTH_BUFFER_BIT);
          gl.uniformMatrix4fv(gl.getUniformLocation(depth, 'view'), false, c.m);
          drawAll();
        });
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.useProgram(main);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(...o.colors.ground, 1);
        gl.uniformMatrix4fv(at('a'), false, cams[0].m);
        gl.uniformMatrix4fv(at('b'), false, (cams[1] || cams[0]).m);
        gl.uniform4fv(at('boxA'), boxes[0]);
        gl.uniform4fv(at('boxB'), boxes[1] || boxes[0]);
        ['wordsA', 'wordsB', 'depthA', 'depthB'].forEach((n, i) => { bind(i); gl.uniform1i(at(n), i); });
        Object.entries(o.colors).forEach(([n, v]) => gl.uniform3fv(at(n), v));
        gl.uniform2f(at('fog'), D * 0.85, D * 1.5);
        gl.uniform1f(at('px'), scale);
        return count;
      },
      // mixing: how many phones show the second address (0 to 1), then how close the camera is to each viewpoint
      draw(yaw, pitch, mixing, near = 1) {
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(at('view'), false, camera(yaw, pitch, D * near, aspect).m);
        gl.uniform3fv(at('mixing'), mixing);
        drawAll();
      },
    };
  };
})();
