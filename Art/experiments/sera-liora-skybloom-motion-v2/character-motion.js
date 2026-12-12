'use strict';
// Presentation experiment only: one intact photographic plate, no game state.
// Coordinates below refer to the approved 1672 x 941 composition. Compact
// interior masks deliberately leave silhouettes, faces and contact points fixed.
(function () {
  const vertex = `
    attribute vec2 position;
    varying vec2 uv;
    void main() {
      uv = position * .5 + .5;
      gl_Position = vec4(position.x, -position.y, 0., 1.);
    }
  `;
  const fragment = `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D plate;
    uniform float time;
    uniform float strength;
    // C1 compact support: no displacement or derivative jump at mask edges.
    float oval(vec2 p, vec2 center, vec2 radius) {
      vec2 q = (p-center)/radius;
      float r = dot(q,q);
      return 1.-smoothstep(.12,1.,r);
    }
    float wave(float phase) {
      // One seamless three-second loop, zero displacement at its first frame.
      return .5*(sin(time*2.09439510239+phase)-sin(phase));
    }
    void main() {
      vec2 p = uv*vec2(1672.,941.);
      vec2 d = vec2(0.);
      float leftBreath = wave(.15);
      float rightBreath = wave(1.15);
      float leftChest = oval(p,vec2(414.,291.),vec2(48.,55.));
      float rightChest = oval(p,vec2(596.,288.),vec2(43.,52.));
      // Broad, low strain within fabric; waist, shoulders and arms stay pinned.
      d += leftChest*leftBreath*vec2((p.x-414.)*.018,-1.65);
      d += rightChest*rightBreath*vec2((p.x-596.)*.020,-1.8);
      // Loose interior locks only. Hair roots, face outlines and outermost
      // wisps are anchored because a single plate has no background behind them.
      float darkHair = max(
        oval(p,vec2(369.,166.),vec2(20.,34.)),
        oval(p,vec2(374.,204.),vec2(17.,24.)));
      float warmHair = max(
        oval(p,vec2(533.,212.),vec2(20.,45.)),
        max(oval(p,vec2(547.,286.),vec2(18.,47.)),
            oval(p,vec2(565.,374.),vec2(14.,56.))));
      float coolHair = max(
        oval(p,vec2(663.,240.),vec2(18.,37.)),
        oval(p,vec2(680.,295.),vec2(14.,39.)));
      d += darkHair*vec2(1.65*wave(.7),.35*wave(1.0));
      d += warmHair*vec2(2.15*wave(.35),.55*wave(.8));
      d += coolHair*vec2(1.9*wave(1.1),.45*wave(1.5));
      // Explicit exclusion zones are additional protection against future mask
      // tuning: facial features, linked hands/arms, dangling hand and railing hand.
      float pinned = max(
        oval(p,vec2(452.,166.),vec2(46.,65.)),
        oval(p,vec2(596.,142.),vec2(47.,73.)));
      pinned = max(pinned,oval(p,vec2(499.,343.),vec2(42.,39.)));
      pinned = max(pinned,oval(p,vec2(553.,493.),vec2(31.,65.)));
      pinned = max(pinned,oval(p,vec2(763.,430.),vec2(62.,28.)));
      d *= (1.-pinned)*strength;
      // Inverse sampling keeps a continuous opaque plate: no alpha cutouts,
      // uncovered pixels or overlapping silhouettes. Outside support uv is exact.
      gl_FragColor = texture2D(plate,(p-d)/vec2(1672.,941.));
    }
  `;

  window.createCharacterMotion = function createCharacterMotion(image) {
    const surface = document.createElement('canvas');
    const gl = surface.getContext('webgl', {
      alpha: false, antialias: false, depth: false,
      stencil: false, preserveDrawingBuffer: true
    });
    const diagnostics = {
      renderer: gl ? 'webgl inverse displacement' : 'static canvas fallback',
      sourceWidth: image.naturalWidth || image.width,
      sourceHeight: image.naturalHeight || image.height,
      periodSeconds: 3,
      note: 'Interior fabric and hair motion only; silhouettes and faces are pinned.'
    };
    let contextUnavailable = false;
    surface.addEventListener('webglcontextlost', () => {
      contextUnavailable = true;
      diagnostics.renderer = 'static canvas fallback (context lost; reload preview)';
    });
    if (!gl) return {
      diagnostics,
      draw(ctx, x, y, w, h) { ctx.drawImage(image, x, y, w, h); }
    };
    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const message = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error('Character motion shader: ' + message);
      }
      return shader;
    }
    const vs = compile(gl.VERTEX_SHADER, vertex);
    const fs = compile(gl.FRAGMENT_SHADER, fragment);
    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error('Character motion program: ' + gl.getProgramInfoLog(program));
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1
    ]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.uniform1i(gl.getUniformLocation(program, 'plate'), 0);
    const timeLocation = gl.getUniformLocation(program, 'time');
    const strengthLocation = gl.getUniformLocation(program, 'strength');
    return {
      diagnostics,
      draw(ctx, x, y, w, h, t, strength = 1) {
        // Fixed sampling grid avoids resolution changes while the camera moves.
        const width = image.naturalWidth;
        const height = image.naturalHeight;
        if (surface.width !== width || surface.height !== height) {
          surface.width = width;
          surface.height = height;
        }
        if (contextUnavailable || gl.isContextLost()) {
          diagnostics.renderer = 'static canvas fallback (context lost)';
          ctx.drawImage(image, x, y, w, h);
          return;
        }
        gl.viewport(0, 0, width, height);
        gl.uniform1f(timeLocation, Number.isFinite(t) ? t % 3 : 0);
        // Prevent integration mistakes from producing large anatomical warps.
        gl.uniform1f(strengthLocation, Number.isFinite(strength) ? Math.max(0, Math.min(1.5, strength)) : 1);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        ctx.drawImage(surface, x, y, w, h);
      },
      dispose() {
        gl.deleteTexture(texture);
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
      }
    };
  };
}());
