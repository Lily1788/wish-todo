'use strict';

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
uniform vec2 imageWindow;
uniform float time;
varying vec2 uv;

// Work in the illustration's coordinates so the movement follows the artwork
// even when the browser crops it to fit a different screen shape.
vec2 sway(vec2 point, vec2 center, vec2 radius, vec2 root, float angle, float lift) {
  vec2 stem = (point - root) * vec2(1.0, 1.5);
  vec2 slope = vec2(-stem.y, stem.x) * angle;
  float edge = length((point - center) / radius);
  return (slope / vec2(1.0, 1.5) + vec2(0.0, lift)) * (1.0 - smoothstep(0.62, 1.0, edge));
}

void main() {
  vec2 point = (uv - 0.5) * imageWindow + 0.5;
  vec2 offset = vec2(0.0);

  // The red-flower character nods from its shoulders while its feet stay put.
  float nod = sin(time * 1.82) * 0.125 + sin(time * 3.15 + 0.4) * 0.027;
  float bob = sin(time * 1.82 - 0.65) * 0.006;
  offset += sway(point, vec2(0.77, 0.575), vec2(0.20, 0.115), vec2(0.774, 0.680), nod, bob);

  // Give the clumps of flowers different wind phases and keep their stems rooted.
  offset += sway(point, vec2(0.07, 0.762), vec2(0.16, 0.119), vec2(0.075, 0.866), sin(time * 1.24 + 1.8) * 0.10, 0.0);
  offset += sway(point, vec2(0.90, 0.725), vec2(0.12, 0.113), vec2(0.905, 0.813), sin(time * 1.53 + 0.7) * 0.115, 0.0);
  offset += sway(point, vec2(0.200, 0.657), vec2(0.075, 0.065), vec2(0.200, 0.712), sin(time * 1.70 + 2.9) * 0.21, 0.0);
  offset += sway(point, vec2(0.64, 0.673), vec2(0.071, 0.066), vec2(0.644, 0.724), sin(time * 1.21 + 1.1) * 0.12, 0.0);

  // Mask the water movement to the pond, clear of the stones on its edge.
  vec2 water = (point - vec2(0.154, 0.466)) / vec2(0.205, 0.047);
  float distance = length(water);
  float pond = 1.0 - smoothstep(0.53, 1.0, distance);
  float wave = sin(distance * 17.0 - time * 3.7);
  offset += vec2(sin(point.y * 325.0 - time * 3.4) * 0.0027, wave * 0.0007) * pond;

  vec3 color = texture2D(garden, point + offset).rgb;
  color += vec3(0.094, 0.135, 0.124) * pow(max(0.0, wave), 8.0) * pond;
  gl_FragColor = vec4(color, 1.0);
}
`;

function createGardenPainter(canvas, photo) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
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
  const imageWindow = gl.getUniformLocation(program, 'imageWindow');
  const time = gl.getUniformLocation(program, 'time');
  const ratio = photo.naturalWidth / photo.naturalHeight;

  return {
    draw(seconds, width, height) {
      // Cap resolution and frame rate to keep the background inexpensive on phones.
      const scale = Math.min(window.devicePixelRatio || 1, 1.5, 640 / width, 1000 / height);
      const renderWidth = Math.max(2, Math.round(width * scale));
      const renderHeight = Math.max(2, Math.round(height * scale));
      if (canvas.width !== renderWidth || canvas.height !== renderHeight) {
        canvas.width = renderWidth;
        canvas.height = renderHeight;
        gl.viewport(0, 0, renderWidth, renderHeight);
      }
      const fit = width / height / ratio;
      gl.uniform2f(imageWindow, Math.min(fit, 1), Math.min(1 / fit, 1));
      gl.uniform1f(time, seconds);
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
    scene.classList.toggle('garden-playing', playing);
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
