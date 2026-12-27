"use client";
import { useEffect, useRef } from "react";
type Point = readonly [number, number];
const routes: Point[][] = [
  [
    [-20, 135],
    [65, 185],
    [113, 157],
    [205, 210],
  ],
  [
    [495, 92],
    [414, 139],
    [385, 122],
    [306, 168],
  ],
  [
    [204, 262],
    [123, 307],
    [95, 291],
    [-10, 351],
  ],
  [
    [145, 282],
    [215, 323],
    [245, 305],
    [303, 272],
    [378, 294],
    [411, 275],
    [500, 326],
  ],
];
export function Packets() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
    });
    if (!gl) return;
    const shaders: WebGLShader[] = [];
    const program = gl.createProgram(),
      buffer = gl.createBuffer();
    if (!program || !buffer) return;
    for (const [type, src] of [
      [
        gl.VERTEX_SHADER,
        "attribute vec2 point; attribute float stage; varying float s; uniform float size; void main(){gl_Position=vec4(point,0.,1.); gl_PointSize=size; s=stage;}",
      ],
      [
        gl.FRAGMENT_SHADER,
        "precision mediump float; varying float s; uniform vec3 healthy; uniform vec3 drift; uniform vec3 patch; void main(){float r=distance(gl_PointCoord,vec2(.5)); if(r>.5)discard; vec3 ink=s<.5?healthy:(s<1.5?drift:patch);gl_FragColor=vec4(ink,1.-smoothstep(.24,.5,r));}",
      ],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) return;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      shaders.push(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [attr, count, offset] of [
      ["point", 2, 0],
      ["stage", 1, 8],
    ] as const) {
      const pos = gl.getAttribLocation(program, attr);
      gl.enableVertexAttribArray(pos);
      gl.vertexAttribPointer(pos, count, gl.FLOAT, false, 12, offset);
    }
    const pixel = document.createElement("canvas");
    pixel.width = pixel.height = 1;
    const ctx = pixel.getContext("2d")!;
    for (const [name, token] of [
      ["healthy", "signal"],
      ["drift", "drift"],
      ["patch", "patch"],
    ]) {
      ctx.fillStyle = getComputedStyle(canvas).getPropertyValue(
        "--accent-" + token,
      );
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      gl.uniform3f(
        gl.getUniformLocation(program, name),
        r / 255,
        g / 255,
        b / 255,
      );
    }
    const resize = new ResizeObserver(() => {
      const dpr = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(gl.getUniformLocation(program, "size"), 5 * dpr);
    });
    resize.observe(canvas);
    let frame = 0;
    function draw(time: number) {
      const vertices: number[] = [];
      routes.forEach((route, i) => {
        const progress = ((time / 4800 + i * 0.31) % 1) * (route.length - 1),
          index = Math.floor(progress),
          f = progress - index;
        const [x, y] = route[index],
          [nx, ny] = route[index + 1];
        vertices.push(
          (x + (nx - x) * f) / 240 - 1,
          1 - (y + (ny - y) * f) / 217.5,
          i === 3 && progress < 2 ? 1 : i === 3 && progress < 4 ? 2 : 0,
        );
      });
      gl!.clear(gl!.COLOR_BUFFER_BIT);
      gl!.bufferData(
        gl!.ARRAY_BUFFER,
        new Float32Array(vertices),
        gl!.DYNAMIC_DRAW,
      );
      gl!.drawArrays(gl!.POINTS, 0, routes.length);
      frame = requestAnimationFrame(draw);
    }
    let visible = false;
    const sync = () => {
      cancelAnimationFrame(frame);
      if (visible && !motion.matches) frame = requestAnimationFrame(draw);
      else gl.clear(gl.COLOR_BUFFER_BIT);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(canvas);
    motion.addEventListener("change", sync);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
      motion.removeEventListener("change", sync);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      shaders.forEach((s) => gl.deleteShader(s));
    };
  }, []);
  return <canvas ref={ref} className="packets" aria-hidden="true" />;
}
