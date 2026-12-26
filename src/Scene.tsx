import { useEffect, useRef } from "react";
import * as T from "three";
import { rooms, type Node, type Revision } from "./domain";
import { people } from "./Visitor";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
export default function Scene({
  path,
  r,
  who,
  eye,
  next,
  fallback,
}: {
  path: Node[];
  who: number;
  r: Revision;
  eye: boolean;
  next?: Node;
  fallback: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const gpu = useRef<T.WebGLRenderer | null>(null);
  const orbit = useRef({ angle: new T.Vector3(20, 34, 33), zoom: 1 });
  useEffect(() => {
    try {
      const renderer = new T.WebGLRenderer({ antialias: true });
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFShadowMap;
      gpu.current = renderer;
      ref.current!.appendChild(renderer.domElement);
      return () => {
        renderer.dispose();
        renderer.domElement.remove();
        gpu.current = null;
      };
    } catch {
      fallback();
    }
  }, []);
  const signature = path.join(",");
  useEffect(() => {
    const host = ref.current!;
    const renderer = gpu.current;
    if (!renderer) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const scene = new T.Scene(),
      here = path[path.length - 1],
      upper = rooms[here][1] < 260;
    scene.background = new T.Color(eye ? "#e6f0ee" : "#e3ece8");
    scene.add(new T.HemisphereLight(0xfffdfa, 0xc1d5dc, eye ? 2.5 : 1.75));
    const sun = new T.DirectionalLight(0xfff5ed, 1.95);
    sun.position.set(-10, 22, 12);
    sun.castShadow = !eye;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, {
      left: -21,
      right: 21,
      top: 19,
      bottom: -19,
      near: 0.5,
      far: 60,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.025;
    sun.shadow.bias = -0.00025;
    sun.shadow.autoUpdate = false;
    sun.shadow.needsUpdate = true;
    scene.add(sun);
    const camera = eye
      ? new T.PerspectiveCamera(64, 1, 0.05, 100)
      : new T.OrthographicCamera(-20, 20, 12, -12, 0.1, 150);
    function box(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: string,
    ) {
      const mesh = new T.Mesh(
        new T.BoxGeometry(w, h, d),
        new T.MeshStandardMaterial({ color }),
      );
      mesh.position.set(x, y, z);
      mesh.castShadow = y > 0.2;
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    }
    const pins: { sprite: T.Sprite; base: T.Vector3; aspect: number }[] = [];
    function label(
      text: string,
      x: number,
      y: number,
      z: number,
      color = "#193c38",
      scale = 1,
    ) {
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 128;
      const g = c.getContext("2d")!;
      const face = '"Atkinson Hyperlegible Next Variable", Arial, sans-serif';
      g.font = "bold 70px " + face;
      const width = eye ? 768 : Math.ceil(g.measureText(text).width) + 84;
      c.width = width;
      g.fillStyle = color;
      g.beginPath();
      g.roundRect(0, 0, width, 128, eye ? 8 : 27);
      g.fill();
      g.font = eye ? "bold 66px " + face : "bold 70px " + face;
      g.fillStyle = "white";
      g.textAlign = "center";
      g.fillText(text, width / 2, 87, width - 40);
      const map = new T.CanvasTexture(c);
      map.colorSpace = T.SRGBColorSpace;
      const sprite = new T.Sprite(
        new T.SpriteMaterial({ map, depthTest: false, depthWrite: false }),
      );
      sprite.position.set(x, y, z);
      sprite.scale.set(6 * scale, scale, 1);
      sprite.renderOrder = 3;
      if (!eye)
        pins.push({
          sprite,
          base: sprite.position.clone(),
          aspect: width / 128,
        });
      scene.add(sprite);
    }
    function point(n: Node) {
      const [x, z] = rooms[n];
      return new T.Vector3((x - 320) / 19, 0.1, (z - (upper ? 165 : 370)) / 15);
    }
    box(0, -0.57, 0, 36, 0.55, 16, "#94aaa7");
    box(0, -0.2, 0, 36, 0.4, 16, "#eceee4");
    box(0, 0.014, 0, 35.9, 0.01, 2.9, "#c4e0d9");
    for (const z of [-1.48, 1.48])
      box(0, 0.019, z, 35.9, 0.01, 0.055, "#639889");
    if (eye) {
      box(0, 3.7, 0, 36, 0.18, 16, "#e8eeed");
      for (let x = -16; x <= 16; x += 4)
        for (let z = -6; z <= 6; z += 3) {
          const light = box(x, 3.58, z, 2, 0.05, 0.62, "#ffffff");
          light.material.emissive.setHex(0xffffff);
        }
    }
    for (const side of [-1, 1]) {
      box(
        17.9 * side,
        eye ? 1.8 : 0.65,
        0,
        0.2,
        eye ? 3.6 : 1.3,
        16,
        "#b4cec7",
      );
      box(17.76 * side, 1, 0, 0.12, 2.1, 2, "#48746d");
      box(17.64 * side, 1.55, 0, 0.15, 0.65, 1.4, "#c4e4eb");
      for (const z of [-3, 3])
        box(17.7 * side, 0.87, z, 0.14, 0.1, 3, "#bc8d63");
    }
    for (let x = -17; x <= 17; x++)
      box(x, 0.006, 0, 0.015, 0.01, 16, "#dbd9ce");
    for (let z = -7; z <= 7; z++) box(0, 0.006, z, 36, 0.01, 0.015, "#dbd9ce");
    for (const x of [-6, 6, 15, -15]) {
      for (const z of [-5, 5]) {
        if (x === 15 && z < 0) continue;
        const height = eye ? 3.6 : 2.15;
        box(x, height / 2, z, 0.18, height, 5, "#aac4bc");
        box(x, height, z, 0.21, 0.07, 5, "#42665f");
        box(x, 0.85, z, 0.34, 0.09, 4.9, "#c59662");
        box(x, 0.09, z, 0.24, 0.18, 5, "#48756a");
      }
    }
    box(0, eye ? 1.8 : 1.15, -7.9, 36, eye ? 3.6 : 2.3, 0.2, "#9dbab5");
    if (eye) box(0, 1.8, 7.9, 36, 3.6, 0.2, "#9dbab5");
    for (let x = -16; x <= 16; x += 4) {
      box(x, 1.4, -7.76, 3.6, 1.4, 0.1, "#b8d9e4");
      box(x, 1.4, -7.68, 0.06, 1.4, 0.07, "#faffff");
      box(x, 0.6, -7.65, 3.7, 0.1, 0.4, "#ecf3ee");
    }
    for (const x of [-8.1, 8.1, -3.4, 3.4]) {
      box(x, 0.42, 4, 2.4, 0.65, 1.1, "#cb9564");
      box(x, 0.94, 4.48, 2.4, 0.9, 0.2, "#deaf79");
      for (const off of [-0.8, 0, 0.8])
        box(x + off, 0.79, 4, 0.74, 0.16, 0.8, "#f0bd78");
      box(x, 0.36, -4, 0.7, 0.72, 0.7, "#ca8960");
      for (let i = 0; i < 4; i++) {
        const leaf = new T.Mesh(
          new T.IcosahedronGeometry(0.54),
          new T.MeshStandardMaterial({ color: i % 2 ? "#488b73" : "#68a77e" }),
        );
        leaf.position.set(x + Math.sin(i * 2) * 0.36, 1 + i * 0.2, -4);
        scene.add(leaf);
      }
    }
    for (const n of Object.keys(rooms) as Node[]) {
      if (rooms[n][1] < 260 !== upper) continue;
      const { x, z } = point(n),
        name = rooms[n][2],
        closed = r.closed.some((s) => name === s + " Lift");
      if (name.includes("Lift")) {
        box(x, 1.48, -2.2, 3.6, 3, 1.5, closed ? "#bd6043" : "#588c86");
        box(x, 2.71, -1.42, 1.1, 0.34, 0.14, "#173331");
        box(x, 2.71, -1.34, 0.67, 0.12, 0.04, closed ? "#ee552d" : "#83dca9");
        box(x + 1.52, 1.18, -1.38, 0.18, 0.42, 0.14, "#234442");
        for (const dir of [-1, 1])
          box(x + dir * 0.64, 1.21, -1.42, 1.24, 2.42, 0.1, "#b4c7cb");
        if (closed)
          for (const dir of [-1, 1])
            box(x, 1.18, -1.31, 3, 0.15, 0.06, "#cc472a").rotation.z =
              dir * 0.55;
      } else if (name === "Stairs") {
        for (let i = 0; i < 9; i++) {
          box(x, i * 0.12, -1 - i * 0.48, 2.6, 0.23, 0.51, "#c6c7be");
          box(x, i * 0.12 + 0.12, -0.79 - i * 0.48, 2.6, 0.02, 0.09, "#526b68");
        }
        for (const offset of [-1.27, 1.27]) {
          for (const i of [0, 4, 8])
            box(
              x + offset,
              i * 0.12 + 0.53,
              -1 - i * 0.48,
              0.06,
              0.9,
              0.06,
              "#527775",
            );
          box(x + offset, 1.46, -2.92, 0.1, 0.1, 4.05, "#42706e").rotation.x =
            Math.atan(0.25);
        }
      } else if (n !== "J2") {
        box(x, 0.46, z + 0.94, 3.8, 0.92, 0.9, "#509c91");
        box(x, 0.96, z + 0.94, 4, 0.12, 1.1, "#eed0a0");
        box(x - 0.92, 1.16, z + 0.95, 0.1, 0.42, 0.1, "#345452");
        box(x - 0.92, 1.43, z + 0.95, 0.86, 0.52, 0.12, "#274541");
        box(x - 0.92, 1.43, z + 1.02, 0.76, 0.41, 0.02, "#aed6da");
        for (const [w, h] of [
          [0.52, 0.14],
          [0.14, 0.52],
        ])
          box(x + 0.8, 0.5, z + 1.4, w, h, 0.06, "#f5fffa");
      }
      if (!eye)
        label(
          closed ? "× " + name : name,
          x,
          name.includes("Lift") ? 4.2 : n === "J2" || n === here ? 4 : 2.85,
          z,
          closed ? "#ad4526" : n === "J2" ? "#146b53" : "#183938",
          n === "J2" ? 0.65 : 0.85,
        );
    }
    const points = path.filter((n) => rooms[n][1] < 260 === upper).map(point);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        m = a.clone().lerp(b, 0.5);
      box(
        m.x,
        0.04,
        m.z,
        Math.abs(a.x - b.x) + 0.22,
        0.06,
        Math.abs(a.z - b.z) + 0.22,
        people[who].color,
      );
    }
    const p = point(here);
    const controls = new OrbitControls(camera, renderer.domElement);
    let frame = 0;
    if (eye) {
      const east = r.side === "East";
      camera.position.set(p.x, 1.55, p.z);
      if (here === "J2") {
        const dx = east ? -1 : 1;
        controls.target.set(dx * 4, 1.9, 0);
        for (const z of [-1.85, 1.85])
          box(dx * 4.1, 3.06, z, 0.06, 1.2, 0.06, "#395c55");
        box(dx * 4.1, 2, 0, 0.11, 1.76, 4.92, "#153731");
        label(
          east ? "← Cancer Centre" : "Cancer Centre →",
          dx * 4,
          2.42,
          0,
          "#006747",
          0.77,
        );
        label(
          east ? "Imaging →" : "← Imaging",
          dx * 4,
          1.58,
          0,
          "#006747",
          0.77,
        );
      } else {
        const transport =
          rooms[here][2].includes("Lift") || rooms[here][2] === "Stairs";
        camera.position.z += transport ? 1.45 : 2.96;
        controls.target.set(p.x, transport ? 1.32 : 1.65, p.z);
        label(
          rooms[here][2] +
            (r.closed.some((s) => rooms[here][2] === s + " Lift")
              ? " · Closed"
              : ""),
          p.x,
          transport ? 2.2 : 2.08,
          p.z + (transport ? -1.33 : 0.92),
          "#17423a",
          transport ? 0.54 : 0.39,
        );
      }
      controls.enabled = false;
    } else {
      camera.position.copy(orbit.current.angle);
      camera.zoom = orbit.current.zoom;
      controls.maxPolarAngle = 1.38;
      controls.enablePan = false;
      // Leave the wheel and vertical swipes to the page so the model never traps scrolling.
      controls.enableZoom = false;
      renderer.domElement.style.touchAction = "pan-y";
      const walker = new T.Group();
      scene.add(walker);
      walker.position.copy(p);
      walker.add(box(0, 1.04, 0, 0.72, 0.88, 0.49, people[who].color));
      const legs = [-1, 1].map((i) =>
        box(0.19 * i, 0.32, 0, 0.26, 0.62, 0.28, "#213945"),
      );
      const arms = [-1, 1].map((i) =>
        box(0.45 * i, 1, 0, 0.18, 0.7, 0.21, people[who].color),
      );
      walker.add(...legs, ...arms);
      const head = new T.Mesh(
        new T.SphereGeometry(0.42),
        new T.MeshStandardMaterial({
          color: ["#e0a780", "#c98a66", "#8b5a3c"][who],
        }),
      );
      head.position.set(0, 1.8, 0);
      walker.add(head);
      const hair = new T.Mesh(
        new T.SphereGeometry(0.435, 16, 12, 0, Math.PI * 2, 0, 1.35),
        new T.MeshStandardMaterial({
          color: ["#3a2620", "#f4efe2", "#1d1a1a"][who],
        }),
      );
      hair.position.copy(head.position);
      walker.add(hair);
      const wheels: T.Mesh[] = [];
      if (who === 2) {
        for (const leg of legs) {
          leg.position.set(leg.position.x, 0.5, 0.42);
          leg.rotation.x = 0.35;
        }
        walker.add(
          box(0, 0.6, 0.05, 0.8, 0.12, 0.8, "#26343a"),
          box(0, 1.05, -0.36, 0.8, 0.9, 0.1, "#26343a"),
        );
        for (const i of [-1, 1]) {
          const wheel = new T.Mesh(
            new T.TorusGeometry(0.46, 0.07, 8, 24),
            new T.MeshStandardMaterial({ color: "#26343a" }),
          );
          wheel.position.set(0.58 * i, 0.5, -0.08);
          wheel.rotation.y = Math.PI / 2;
          wheels.push(wheel);
        }
        walker.add(...wheels);
      }
      const ring = new T.Mesh(
        new T.RingGeometry(0.72, 0.86, 48),
        new T.MeshBasicMaterial({
          color: people[who].color,
          side: T.DoubleSide,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      walker.add(ring);
      if (
        next &&
        rooms[next][1] < 260 === upper &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        const to = point(next),
          start = performance.now();
        walker.lookAt(to);
        const move = (now: number) => {
          const t = Math.min(1, (now - start) / 880);
          const swing = Math.sin(t * Math.PI * 6);
          walker.position.lerpVectors(p, to, t);
          if (!wheels.length) walker.position.y += Math.abs(swing) * 0.065;
          for (let i = 0; i < 2; i++) {
            if (!wheels.length)
              legs[i].rotation.x = (i ? 1 : -1) * swing * 0.58;
            arms[i].rotation.x = (i ? -1 : 1) * swing * 0.46;
          }
          draw();
          if (t < 1) frame = requestAnimationFrame(move);
        };
        frame = requestAnimationFrame(move);
      }
    }
    controls.update();
    const draw = () => {
      if (camera instanceof T.OrthographicCamera) {
        camera.updateMatrixWorld();
        const w = host.clientWidth,
          h = host.clientHeight;
        if (!w || !h) return;
        const unit = (camera.right - camera.left) / (w * camera.zoom);
        const px = Math.min(23, Math.max(17, w * 0.032));
        const occupied: { x: number; y: number; half: number }[] = [];
        for (const { sprite, base, aspect } of pins) {
          const ndc = base.clone().project(camera);
          const half = (px * aspect) / 2;
          let y = ((1 - ndc.y) * h) / 2;
          const x = Math.max(
            half + 4,
            Math.min(w - half - 4, ((ndc.x + 1) * w) / 2),
          );
          sprite.visible = Math.abs(ndc.x) < 1.06 && Math.abs(ndc.y) < 1.06;
          if (!sprite.visible) continue;
          y = Math.max(px / 2 + 4, Math.min(y, h - px / 2 - 4));
          for (
            let i = 0;
            i < 10 &&
            occupied.some(
              (p) =>
                Math.abs(p.x - x) < p.half + half + 3 &&
                Math.abs(p.y - y) < px + 2,
            );
            i++
          ) {
            y += px + 3;
            if (y > h - px / 2) y = px / 2 + 4;
          }
          occupied.push({ x, y, half });
          sprite.position
            .set((x / w) * 2 - 1, 1 - (y / h) * 2, ndc.z)
            .unproject(camera);
          sprite.scale.set(unit * px * aspect, unit * px, 1);
        }
      }
      renderer.render(scene, camera);
    };
    const resize = new ResizeObserver(() => {
      const w = host.clientWidth,
        h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      if (camera instanceof T.PerspectiveCamera) {
        camera.aspect = w / h;
        camera.fov = T.MathUtils.radToDeg(
          2 * Math.atan(Math.max(0.59, 0.71 / camera.aspect)),
        );
      } else {
        const width = Math.max(42, (28 * w) / h);
        camera.left = -width / 2;
        camera.right = width / 2;
        camera.top = (width * h) / w / 2;
        camera.bottom = -camera.top;
      }
      camera.updateProjectionMatrix();
      draw();
    });
    resize.observe(host);
    controls.addEventListener("change", draw);
    return () => {
      if (!eye)
        orbit.current = { angle: camera.position.clone(), zoom: camera.zoom };
      cancelAnimationFrame(frame);
      controls.dispose();
      resize.disconnect();
      scene.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Sprite) {
          o.geometry.dispose();
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
    };
  }, [signature, r, who, eye, next]);
  return (
    <div
      className="scene"
      ref={ref}
      role="img"
      aria-label={
        eye && path[path.length - 1] === "J2"
          ? "Junction seen at eye level. The sign points to Cancer Centre and Imaging."
          : people[who].name + " at " + rooms[path[path.length - 1]][2]
      }
    />
  );
}
