'use strict';
// Presentation experiment only: one intact photographic plate, no game state.
// Coordinates below refer to the approved 1672 x 941 composition. Compact
// head masks preserve facial proportions; contact points remain fixed.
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
    // Broad head regions have a constant displacement across facial features.
    float box(vec2 p, vec2 low, vec2 high, float feather) {
      vec2 enter = smoothstep(low-vec2(feather),low,p);
      vec2 leave = 1.-smoothstep(high,high+vec2(feather),p);
      return enter.x*enter.y*leave.x*leave.y;
    }
    float edgeDistance(vec2 p, vec2 a, vec2 b) { vec2 v=b-a; return (v.x*(p.y-a.y)-v.y*(p.x-a.x))/length(v); }
    float leftSilhouette(vec2 p) { float d=10000.;
      d=min(d,edgeDistance(p,vec2(350.,124.),vec2(385.,100.)));
      d=min(d,edgeDistance(p,vec2(385.,100.),vec2(421.,96.)));
      d=min(d,edgeDistance(p,vec2(421.,96.),vec2(452.,100.)));
      d=min(d,edgeDistance(p,vec2(452.,100.),vec2(474.,110.)));
      d=min(d,edgeDistance(p,vec2(474.,110.),vec2(491.,148.)));
      d=min(d,edgeDistance(p,vec2(491.,148.),vec2(471.,187.)));
      d=min(d,edgeDistance(p,vec2(471.,187.),vec2(451.,225.)));
      d=min(d,edgeDistance(p,vec2(451.,225.),vec2(382.,233.)));
      d=min(d,edgeDistance(p,vec2(382.,233.),vec2(345.,212.)));
      d=min(d,edgeDistance(p,vec2(345.,212.),vec2(341.,151.)));
      d=min(d,edgeDistance(p,vec2(341.,151.),vec2(350.,124.)));
      return smoothstep(0.,7.,d); }
    float rightSilhouette(vec2 p) { float d=10000.;
      d=min(d,edgeDistance(p,vec2(516.,126.),vec2(546.,88.)));
      d=min(d,edgeDistance(p,vec2(546.,88.),vec2(586.,73.)));
      d=min(d,edgeDistance(p,vec2(586.,73.),vec2(606.,79.)));
      d=min(d,edgeDistance(p,vec2(606.,79.),vec2(628.,108.)));
      d=min(d,edgeDistance(p,vec2(628.,108.),vec2(637.,146.)));
      d=min(d,edgeDistance(p,vec2(637.,146.),vec2(642.,221.)));
      d=min(d,edgeDistance(p,vec2(642.,221.),vec2(593.,239.)));
      d=min(d,edgeDistance(p,vec2(593.,239.),vec2(520.,232.)));
      d=min(d,edgeDistance(p,vec2(520.,232.),vec2(500.,182.)));
      d=min(d,edgeDistance(p,vec2(500.,182.),vec2(505.,146.)));
      d=min(d,edgeDistance(p,vec2(505.,146.),vec2(516.,126.)));
      return smoothstep(0.,7.,d); }
    void main() {
      vec2 p = uv*vec2(1672.,941.);
      float beat = time*2.09439510239;
      float leftBreath = sin(beat);
      float rightBreath = .72*(sin(beat+.65)-sin(.65));
      vec2 leftShift=vec2(2.8*leftBreath,-5.2*leftBreath);
      vec2 rightShift=vec2(-3.1*rightBreath,-5.0*rightBreath);
      float leftHead=box(p,vec2(333.,79.),vec2(501.,231.),27.);
      float rightHead=box(p,vec2(528.,65.),vec2(642.,219.),27.);
      float leftBody=oval(p,vec2(408.,267.),vec2(106.,159.));
      float rightBody=oval(p,vec2(605.,284.),vec2(82.,144.));
      vec2 d = max(leftHead,leftBody)*leftShift + max(rightHead,rightBody)*rightShift;
      // Shoulders and upper torso now follow the head, tapering toward the waist.
      d.x += leftBody*leftBreath*(p.x-408.)*.022;
      d.x += rightBody*rightBreath*(p.x-605.)*.024;
      float darkHair=max(oval(p,vec2(350.,172.),vec2(33.,52.)),oval(p,vec2(369.,217.),vec2(30.,35.)));
      float warmHair=max(oval(p,vec2(530.,256.),vec2(27.,72.)),oval(p,vec2(562.,377.),vec2(26.,94.)));
      float coolHair=max(oval(p,vec2(666.,240.),vec2(32.,58.)),oval(p,vec2(684.,308.),vec2(25.,62.)));
      d += darkHair*vec2(7.0*wave(.5),1.2*wave(.9));
      d += warmHair*vec2(10.0*wave(.3),1.8*wave(.7));
      d += coolHair*vec2(9.0*wave(.9),1.5*wave(1.3));
      // Rigid facial cores override fabric/hair influences, preserving proportions.
      float faceLeft=box(p,vec2(407.,108.),vec2(490.,219.),12.);
      float faceRight=box(p,vec2(554.,87.),vec2(633.,205.),12.);
      d=mix(d,leftShift,faceLeft);
      d=mix(d,rightShift,faceRight);
      // Contact points remain fixed, with transitions outside the visible hands.
      float pinned=max(box(p,vec2(476.,316.),vec2(526.,368.),22.),box(p,vec2(733.,414.),vec2(800.,446.),20.));
      pinned=max(pinned,box(p,vec2(534.,459.),vec2(581.,547.),18.));
      // Keep overhead canopy and nearby buildings out of the upper-head field.
      float silhouette=max(leftSilhouette(p),rightSilhouette(p));
      d *= mix(silhouette,1.,smoothstep(213.,247.,p.y));
      d *= (1.-pinned)*strength;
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
      note: 'Visible upper-body sway, rigid head translation and hair motion. Hands and feet pinned; heads intentionally move.'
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
