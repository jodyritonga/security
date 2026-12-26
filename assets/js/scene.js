// One tidy row of phones, seen from two sides.
//
// From the first viewpoint the phones stand side by side and their screens hold one
// address. From the second they stand side by side again, in another order, and hold
// a different one. Both rows are exact: every phone sits where a line of sight from
// the first view crosses one from the second. In between you see how far apart they
// really are.
//
// The addresses are projected into the scene like paint from a projector, and all
// outlines are drawn in the fragment shader, so lines stay sharp at any size.
(() => {
  const W = 72, H = 154, T = 7, R = 11; // one phone, in millimetres
  const rad = (d) => (d * Math.PI) / 180;

  // A camera at distance D, looking at the origin, that sees `tall` millimetres there.
  // Far away it is close to a flat engineering view; near by, perspective takes over.
  function camera(yaw, pitch, D, tall, aspect) {
    const [a, b] = [rad(yaw), rad(pitch)];
    const [cy, sy, cp, sp] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    const x = [cy, 0, -sy], y = [-sy * sp, cp, -cy * sp], z = [sy * cp, sp, cy * cp];
    const f = (2 * D) / tall, n = Math.max(40, D - 2600), F = D + 2600;
    const A = (F + n) / (n - F), B = (2 * F * n) / (n - F), g = f / aspect;
    const m = new Float32Array(16);
    for (let c = 0; c < 3; c += 1) m.set([g * x[c], f * y[c], A * z[c], -z[c]], c * 4);
    m.set([0, 0, -A * D + B, D], 12);
    return m;
  }
  // The row, fitted between `top` and `bottom` (parts of the canvas height, from the
  // top), and where each phone really is.
  function arrange(aspect, angle, { top, bottom }) {
    const [c, z] = [Math.cos(rad(angle)), Math.sin(rad(angle))], narrow = aspect < 1;
    const step = W * c + T * z + 4;
    const tall = Math.max(((narrow ? 3.12 : 9.3) * step) / aspect, H / Math.min(0.6, (bottom - top) * 0.94));
    const n = Math.ceil((tall * aspect) / step / 2) * 2 + 1, middle = (n - 1) / 2, y = tall * (0.5 - (top + bottom) / 2);
    // The second order: a fixed shuffle that keeps neighbours apart.
    const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => ((i * 0.618 + 0.21) % 1) - ((j * 0.618 + 0.21) % 1));
    const phones = order.map((j, i) => {
      const u = (i - middle) * step, v = (j - middle) * step;
      return [(u + v) / (2 * c), y, (u - v) / (2 * z)];
    });
    return { tall, y, phones, step, face: W * c, lean: (T / 2) * z, per: narrow ? 6 : 2 };
  }

  // An address, set so that every letter sits whole on one phone. Red channel: the
  // pill. Green channel: its letters. Sizes in millimetres along the row.
  function write({ text, lock }, row, side) {
    const cell = row.face / row.per, em = Math.min((cell / 0.6) * 0.93, 47), high = em * (row.per > 2 ? 2 : 1.7), half = text.length / 2;
    const at = (i) => { const phone = Math.floor((i + row.per / 2) / row.per); return phone * row.step + side * row.lean + (i + 0.5 - phone * row.per) * cell; };
    const first = at(-half - (lock ? 1 : 0)) - cell / 2, last = at(half - 1) + cell / 2, pad = high * 0.36, edge = 3;
    const [left, right] = [first - pad - edge, last + pad + edge], k = Math.min(4096 / (right - left), 700 / high), e = edge * k;
    const canvas = document.createElement('canvas'), x = canvas.getContext('2d');
    canvas.width = Math.round((right - left) * k); canvas.height = Math.round((high + 2 * edge) * k);
    x.fillStyle = '#000'; x.fillRect(0, 0, canvas.width, canvas.height);
    x.globalCompositeOperation = 'lighter';
    x.fillStyle = '#f00'; x.beginPath(); x.roundRect(e, e, canvas.width - 2 * e, canvas.height - 2 * e, canvas.height / 2 - e); x.fill();
    x.fillStyle = x.strokeStyle = '#0f0'; x.font = `500 ${em * k}px "Geist Mono"`; x.textAlign = 'center';
    [...text].forEach((letter, i) => x.fillText(letter, (at(i - half) - left) * k, canvas.height / 2 + em * k * 0.3));
    if (lock) {
      const f = em * k, X = (at(-half - 1) - left) * k - f * (row.per > 2 ? 0.36 : 0.26), Y = canvas.height / 2;
      x.beginPath(); x.roundRect(X, Y - f * 0.06, f * 0.52, f * 0.39, f * 0.07); x.fill();
      x.lineWidth = f * 0.085; x.beginPath(); x.moveTo(X + f * 0.1, Y - f * 0.06); x.lineTo(X + f * 0.1, Y - f * 0.15);
      x.arc(X + f * 0.26, Y - f * 0.15, f * 0.16, Math.PI, 0); x.lineTo(X + f * 0.42, Y - f * 0.06); x.stroke();
    }
    return { canvas, x: (left + right) / 2, wide: right - left, high: high + 2 * edge };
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
    uniform vec3 ground, body, ink, red; uniform vec2 fog; uniform float haze; uniform vec4 boxA, boxB; uniform float turned, travel, px;
    uniform sampler2D wordsA, wordsB; uniform sampler2DShadow depthA, depthB;
    float box(vec2 p, vec2 h, float r) { vec2 d = abs(p) - h + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
    float line(float d, float s) { return 1. - smoothstep(s * px - .5, s * px + .5, abs(d) / fwidth(d)); }
    // x: is the address painted here; y: is this one of its letters
    vec2 paint(sampler2D words, sampler2DShadow depth, vec4 P, vec4 r, float roll) {
      vec3 u = P.xyz / P.w; vec2 m = (u.xy - vec2(0., roll) - r.xy) / r.zw + .5;
      vec2 v = texture(words, vec2(m.x, 1. - m.y)).rg;
      if (any(greaterThan(abs(m - .5), vec2(.5)))) v = vec2(0.);
      return v * texture(depth, vec3(u.xy * .5 + .5, u.z * .5 + .5 - .0005));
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
        l = N.z < -.5 ? 0. : mix(.85, line(e - .7 * px * fwidth(e), .7), smoothstep(2.5, 5., thick)); // too thin for two lines: one base = mix(body, ground, .65); shade = .55;
        if (abs(N.x) > .9) l = max(l, .5 * line(box(vec2(q.y - 26., q.z), vec2(11., 1.4), 1.4), .5));
      }
      float far = smoothstep(fog.x, fog.y, w) * haze;
      // Each phone rolls the first address out at the top while the second comes in below.
      float second = smoothstep(turn * .5, turn * .5 + .5, turned);
      vec2 u = paint(wordsA, depthA, A, boxA, second * travel), v = paint(wordsB, depthB, B, boxB, (second - 1.) * travel);
      vec3 c = mix(mix(base, ink, l * (1. - .88 * far) * .92), ground, far * .55);
      c = mix(c, mix(ink * shade, ground, max(u.y, l * .42)), u.x);
      c = mix(c, mix(red * shade, ground, max(v.y, l * .42)), v.x);
      color = vec4(c, 1.);
    }`;

  const DEPTH_VERTEX = `#version 300 es
    layout(location=0) in vec3 p; layout(location=2) in vec3 o; uniform mat4 view; void main() { gl_Position = view * vec4(p + o, 1.); }`;
  const DEPTH_FRAGMENT = `#version 300 es
    precision mediump float; void main() {}`;

  // options: words (two addresses), angle, colors, and room(): the free part of the canvas.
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

    const FLAT = 120000, NEAR = 2300;
    let count = 0, aspect = 1, tall = 400;
    const drawAll = () => gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.length / 6, count);

    return {
      canvas,
      // Lay the phones out for the current size of the canvas.
      build() {
        const scale = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(canvas.clientWidth * scale);
        canvas.height = Math.round(canvas.clientHeight * scale);
        aspect = canvas.width / canvas.height;
        const row = arrange(aspect, o.angle, o.room());
        tall = row.tall; count = row.phones.length;
        const cams = [-o.angle, o.angle].map((yaw) => camera(yaw, 0, FLAT, tall, aspect));
        const labels = o.words.map((word, i) => write(word, row, i ? -1 : 1));
        labels.forEach(({ canvas: words }, i) => { bind(i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, words); gl.generateMipmap(gl.TEXTURE_2D); });
        const boxes = labels.map((l) => [(2 * l.x) / (tall * aspect), (2 * row.y) / tall, (2 * l.wide) / (tall * aspect), (2 * l.high) / tall]);
        gl.bindBuffer(gl.ARRAY_BUFFER, places);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(row.phones.flat()), gl.STATIC_DRAW);
        gl.useProgram(depth);
        gl.viewport(0, 0, SIZE, SIZE);
        cams.forEach((c, i) => {
          gl.bindFramebuffer(gl.FRAMEBUFFER, frames[i]);
          gl.clear(gl.DEPTH_BUFFER_BIT);
          gl.uniformMatrix4fv(gl.getUniformLocation(depth, 'view'), false, c);
          drawAll();
        });
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.useProgram(main);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(...o.colors.ground, 1);
        gl.uniformMatrix4fv(at('a'), false, cams[0]);
        gl.uniformMatrix4fv(at('b'), false, cams[1]);
        gl.uniform4fv(at('boxA'), boxes[0]);
        gl.uniform4fv(at('boxB'), boxes[1]);
        ['wordsA', 'wordsB', 'depthA', 'depthB'].forEach((n, i) => { bind(i); gl.uniform1i(at(n), i); });
        Object.entries(o.colors).forEach(([n, v]) => gl.uniform3fv(at(n), v));
        gl.uniform1f(at('px'), scale);
        gl.uniform1f(at('travel'), (H + labels[0].high) / tall);
        return count;
      },
      // turned: 0 shows the first address, 1 the second. depth: 0 is the flat view, 1 is
      // the camera close by.
      draw(yaw, pitch, turned, depth) {
        const D = 1 / ((1 - depth) / FLAT + depth / NEAR);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(at('view'), false, camera(yaw, pitch, D, tall, aspect));
        gl.uniform2f(at('fog'), D - 200, D + 1500);
        gl.uniform1f(at('haze'), depth);
        gl.uniform1f(at('turned'), turned);
        drawAll();
      },
    };
  };
})();
