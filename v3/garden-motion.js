'use strict';

const flowerFrame = { x: 495, y: 574, width: 178, height: 118 };

const gardenVertexShader = `
attribute vec2 position;
varying vec2 uv;
void main() {
  uv = position * vec2(0.5, -0.5) + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const gardenFragmentShader = `
precision mediump float;
uniform sampler2D garden;
uniform vec2 imageSize;
uniform vec4 frame;
uniform float time;
varying vec2 uv;

float petal(vec2 point, vec2 center, vec2 radii) {
  float edge = length((point - center) / radii);
  return 1.0 - smoothstep(0.65, 1.0, edge);
}

void main() {
  vec2 point = frame.xy + uv * frame.zw;

  // Build a soft mask entirely within the face and petals painted in garden.webp.
  // Transparent pixels reveal the unmodified image under this canvas.
  float mask = petal(point, vec2(584.0, 653.0), vec2(54.0, 37.0));
  mask = max(mask, petal(point, vec2(533.0, 655.0), vec2(35.0, 23.0)));
  mask = max(mask, petal(point, vec2(547.0, 612.0), vec2(30.0, 28.0)));
  mask = max(mask, petal(point, vec2(606.0, 607.0), vec2(32.0, 30.0)));
  mask = max(mask, petal(point, vec2(638.0, 641.0), vec2(31.0, 26.0)));
  if (mask <= 0.0) discard;

  // One relaxed nod with a pause. Its pivot is at the collar.
  float beat = sin(clamp((mod(time, 5.2) - 0.5) / 2.1, 0.0, 1.0) * 3.141593);
  float nod = beat * beat;
  vec2 stem = point - vec2(585.0, 680.0);
  vec2 offset = vec2(-stem.y, stem.x) * (0.088 * nod);
  offset.y -= 2.1 * nod + 0.7 * sin(time * 1.6);
  vec3 color = texture2D(garden, (point + offset * mask) / imageSize).rgb;
  gl_FragColor = vec4(color, mask);
}
`;

function createGardenPainter(canvas, photo) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, gardenVertexShader], [gl.FRAGMENT_SHADER, gardenFragmentShader]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);

  const vertices = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo);
  gl.uniform2f(gl.getUniformLocation(program, 'imageSize'), photo.naturalWidth, photo.naturalHeight);
  const { x, y, width: frameWidth, height: frameHeight } = flowerFrame;
  gl.uniform4f(gl.getUniformLocation(program, 'frame'), x, y, frameWidth, frameHeight);
  const time = gl.getUniformLocation(program, 'time');
  let sceneWidth;
  let sceneHeight;

  return {
    draw(seconds, width, height) {
      if (width !== sceneWidth || height !== sceneHeight) {
        sceneWidth = width;
        sceneHeight = height;
        // Match the centered object-fit: cover image underneath the patch.
        const cover = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
        const left = (width - photo.naturalWidth * cover) / 2 + x * cover;
        const top = (height - photo.naturalHeight * cover) / 2 + y * cover;
        const patchWidth = frameWidth * cover;
        const patchHeight = frameHeight * cover;
        Object.assign(canvas.style, {
          left: left + 'px', top: top + 'px', width: patchWidth + 'px', height: patchHeight + 'px'
        });
        const density = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.max(2, Math.round(patchWidth * density));
        canvas.height = Math.max(2, Math.round(patchHeight * density));
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
      gl.uniform1f(time, seconds);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(vertices);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}

function mountGardenMotion(scene) {
  const photo = scene.querySelector('.garden-backdrop');
  const canvas = scene.querySelector('.garden-animation');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!window.IntersectionObserver || !window.ResizeObserver || !reduced.addEventListener) return () => {};
  let painter;
  let initializing = false;
  let failed = false;
  let disposed = false;
  let visible = true;
  let frame = 0;
  let lastFrame = 0;
  let seconds = 0;
  let width = scene.clientWidth;
  let height = scene.clientHeight;

  function draw(now) {
    if (!lastFrame || now - lastFrame >= 31) {
      if (lastFrame) seconds += Math.min(now - lastFrame, 70) / 1000;
      lastFrame = now;
      painter.draw(seconds, width, height);
      canvas.hidden = false;
    }
    frame = requestAnimationFrame(draw);
  }

  async function initialize() {
    initializing = true;
    try {
      await photo.decode();
      if (disposed || reduced.matches) return;
      painter = createGardenPainter(canvas, photo);
      failed = !painter;
    } catch {
      failed = true;
    } finally {
      initializing = false;
    }
    if (!disposed) update();
  }

  function update() {
    const playing = visible && !document.hidden && !reduced.matches && width > 0 && height > 0;
    if (!playing) {
      cancelAnimationFrame(frame);
      frame = lastFrame = 0;
      canvas.hidden = true;
      return;
    }
    if (painter && !frame) frame = requestAnimationFrame(draw);
    if (!painter && !initializing && !failed) initialize();
  }

  function loseContext() {
    painter = null;
    failed = true;
    cancelAnimationFrame(frame);
    frame = lastFrame = 0;
    canvas.hidden = true;
  }

  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  const resize = new ResizeObserver(([entry]) => {
    ({ width, height } = entry.contentRect);
    update();
  });
  intersection.observe(scene);
  resize.observe(scene);
  document.addEventListener('visibilitychange', update);
  reduced.addEventListener('change', update);
  canvas.addEventListener('webglcontextlost', loseContext);
  update();

  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    intersection.disconnect();
    resize.disconnect();
    document.removeEventListener('visibilitychange', update);
    reduced.removeEventListener('change', update);
    canvas.removeEventListener('webglcontextlost', loseContext);
    painter?.dispose();
  };
}
