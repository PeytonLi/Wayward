import { useEffect, useRef } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  stops,
  type Stop,
  goal,
  places,
  rooms,
  type Node,
  type Place,
  type Revision,
  type Side,
} from "./domain";
import { people } from "./Visitor";
/** Height of level 2 above level 1, pulled apart so both floors stay visible. */
const RISE = 14.5;
const spots: Record<Node, [number, number]> = {
  reception: [0, 0],
  west: [-8.5, 0],
  east: [8.5, 0],
  stairs: [13.8, 0],
  pharmacy: [-13, -3.3],
  W: [-8.5, 0],
  E: [8.5, 0],
  S: [13.8, 0],
  J2: [0, 0],
  oncology: [0, 3.3],
  imaging: [0, -3.3],
  cardiology: [-13, -3.3],
  outpatients: [8.5, 3.3],
};
const upper = (n: Node) => rooms[n][1] < 260;
const at = (n: Node, z = spots[n][1]) =>
  new T.Vector3(spots[n][0], upper(n) ? RISE : 0, z);
/** Corners walked between two neighbouring stops. */
function leg(a: Node, b: Node) {
  const from = at(a),
    to = at(b);
  if (upper(a) !== upper(b)) return [from, at(a, -2.2), at(b, -2.2), to];
  if (from.x !== to.x && from.z !== to.z)
    return [from, new T.Vector3(to.x, from.y, from.z), to];
  return [from, to];
}
const skin = ["#e0a780", "#b87352", "#8b5a3c"],
  hair = ["#3a2620", "#f4efe2", "#1d1a1a"];
type Props = {
  r: Revision;
  paths: Node[][];
  arrived: boolean[];
  who: number;
  step: number;
  playing: boolean;
  eye: boolean;
  toggle?: (side: Side) => void;
  /** How many people have scanned the code at a stop. */
  lost: (at: Stop) => number;
  fallback: () => void;
};
type Label = {
  text: string;
  spot: T.Vector3;
  kind: string;
  lift?: Side;
  count?: number;
};
export default function Scene(props: Props) {
  const { r, paths, arrived, who, step, playing, eye, toggle, lost, fallback } =
    props;
  const host = useRef<HTMLDivElement>(null),
    gpu = useRef<T.WebGLRenderer | null>(null),
    tags = useRef<HTMLDivElement>(null),
    walk = useRef<(progress: number) => void>(() => {}),
    angle = useRef(new T.Vector3(10, 25, 35));
  const to = goal(r),
    closed = [...r.closed].sort().join(),
    route = paths.map((p) => p.join()).join("|"),
    here = paths[who][Math.min(step, paths[who].length - 1)],
    // Eye level is a still view, so only that view depends on where they stand.
    stand = eye ? here : undefined;
  const labels: Label[] = [
    { text: "Reception", spot: new T.Vector3(0, 0, 7.6), kind: "room" },
    { text: "Stairs", spot: new T.Vector3(13.8, 3.2, -4), kind: "room" },
    ...(Object.keys(places) as Place[]).map((p) => {
      const spot = at(p);
      return {
        text: places[p].sign,
        spot: new T.Vector3(
          spot.x < 0 ? -14.8 : spot.x,
          spot.y + (spot.z < 0 ? 3.4 : 0),
          spot.z < 0 ? -5 : 7.6,
        ),
        kind: p === to ? "room target" : "room",
      };
    }),
    ...(["West", "East"] as Side[]).map((side) => ({
      text: side + " Lift",
      spot: new T.Vector3(
        side === "West" ? -8.5 : 8.5,
        side === "West" ? 4.3 : 5.2,
        -2,
      ),
      kind: "lift",
      lift: side,
    })),
    ...stops.map((n) => ({
      text: n,
      spot: at(n).add(new T.Vector3(0, 0, 1.6)),
      kind: "lost",
      count: lost(n),
    })),
  ];
  useEffect(() => {
    try {
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFShadowMap;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      gpu.current = renderer;
      host.current!.prepend(renderer.domElement);
      return () => {
        renderer.dispose();
        renderer.domElement.remove();
        gpu.current = null;
      };
    } catch {
      fallback();
    }
  }, []);
  useEffect(() => {
    const renderer = gpu.current,
      box = host.current!;
    if (!renderer) return;
    const scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xfffdfa, 0xc1d5dc, stand ? 2.5 : 1.9));
    const sun = new T.DirectionalLight(0xfff5ed, 1.9);
    sun.position.set(-14, RISE + 24, 16);
    sun.target.position.set(0, RISE / 2, 0);
    sun.castShadow = !stand;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -26,
      right: 26,
      top: 26,
      bottom: -26,
      near: 0.5,
      far: 80,
    });
    sun.shadow.normalBias = 0.03;
    sun.shadow.bias = -0.0003;
    scene.add(sun, sun.target);
    function solid(
      parent: T.Object3D,
      [x, y, z]: number[],
      [w, h, d]: number[],
      color: string,
      glass = 1,
    ) {
      const mesh = new T.Mesh(
        new T.BoxGeometry(w, h, d),
        new T.MeshStandardMaterial({
          color,
          transparent: glass < 1,
          opacity: glass,
          depthWrite: glass === 1,
        }),
      );
      mesh.position.set(x, y, z);
      mesh.castShadow = glass === 1 && y > 0.2;
      mesh.receiveShadow = glass === 1;
      parent.add(mesh);
      return mesh;
    }
    function board(
      parent: T.Object3D,
      text: string,
      [x, y, z]: number[],
      turn: number,
      width = 4.6,
    ) {
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 176;
      const g = c.getContext("2d")!;
      g.fillStyle = "#005c42";
      g.fillRect(0, 0, 1024, 176);
      g.fillStyle = "#fff";
      g.font =
        'bold 100px "Atkinson Hyperlegible Next Variable", Arial, sans-serif';
      g.textAlign = "center";
      g.fillText(text, 512, 122, 980);
      const map = new T.CanvasTexture(c);
      map.colorSpace = T.SRGBColorSpace;
      const mesh = new T.Mesh(
        new T.PlaneGeometry(width, (width * 176) / 1024),
        new T.MeshBasicMaterial({ map }),
      );
      mesh.position.set(x, y, z);
      mesh.rotation.y = turn;
      parent.add(mesh);
    }
    function storey(level: 1 | 2) {
      const f = new T.Group();
      f.position.y = level === 2 ? RISE : 0;
      scene.add(f);
      const put = (p: number[], s: number[], c: string, g?: number) =>
        solid(f, p, s, c, g);
      const tall = stand ? 3.7 : 1.7;
      put([0, -0.3, 0], [36, 0.6, 16], "#f6f4ec");
      put([0, -0.75, 0], [36, 0.3, 16], "#7f9a92");
      put([0, 0.02, 0], [35.8, 0.03, 3], "#cfe5dc");
      // Rooms on each side of the corridor, tinted where the visitor is headed.
      const goalHere = upper(to) === (level === 2);
      if (goalHere) {
        const [x, z] = spots[to];
        const wide = x ? 8.6 : 10.8;
        put(
          [x < 0 ? -13 : x ? 10.5 : 0, 0.025, z < 0 ? -4.7 : 4.7],
          [wide, 0.04, 6.2],
          "#ffe28a",
        );
      }
      put([0, tall / 2, -7.9], [36, tall, 0.25], "#b3cbc4");
      put([-17.9, tall / 2, 0], [0.25, tall, 16], "#a5c0b8");
      if (stand) {
        put([17.9, tall / 2, 0], [0.25, tall, 16], "#a5c0b8");
        put([0, tall / 2, 7.9], [36, tall, 0.25], "#b3cbc4");
        put([0, 3.75, 0], [36, 0.1, 16], "#eef3f1");
        for (let x = -16; x <= 16; x += 4)
          for (const z of [-5, 0, 5]) {
            const lamp = put([x, 3.68, z], [2, 0.05, 0.6], "#ffffff");
            lamp.material.emissive.setHex(0xffffff);
          }
      }
      for (let x = -16; x <= 16; x += 4)
        put([x, tall * 0.55, -7.74], [3.2, tall * 0.5, 0.1], "#cfe6ee");
      for (const x of [-5.6, 5.6])
        for (const z of [-4.8, 4.8]) {
          put([x, tall / 2, z], [0.22, tall, 6], "#b3cbc4");
          put([x, tall, z], [0.28, 0.08, 6], "#5d8177");
        }
      // Lifts and stairs line up between floors.
      for (const side of ["West", "East"] as Side[]) {
        const x = side === "West" ? -8.5 : 8.5,
          shut = r.closed.includes(side);
        put([x, 1.5, -2.9], [3.2, 3, 1.6], shut ? "#c4573b" : "#4f8f84");
        put([x, 1.25, -2.06], [2.3, 2.5, 0.08], "#c3d2d3");
        put([x, 1.25, -2], [0.06, 2.5, 0.06], "#5b7a78");
        if (shut)
          for (const turn of [-0.6, 0.6])
            put([x, 1.3, -1.95], [3, 0.24, 0.08], "#b3261e").rotation.z = turn;
      }
      for (let i = 0; i < 9; i++)
        put(
          [13.8, i * 0.15 + 0.1, -1.6 - i * 0.5],
          [2.8, 0.24, 0.52],
          i % 2 ? "#c9ccc2" : "#dcded5",
        );
      for (const x of [12.35, 15.25])
        put([x, 1.35, -3.6], [0.1, 0.1, 4.6], "#42706e").rotation.x = 0.29;
      const desk = (x: number, z: number) => {
        put([x, 0.5, z], [4, 1, 0.9], "#4f9c90");
        put([x, 1.05, z], [4.2, 0.12, 1.1], "#eed0a0");
        put([x - 1, 1.5, z], [0.9, 0.6, 0.1], "#274541");
        for (const [w, h] of [
          [0.55, 0.16],
          [0.16, 0.55],
        ])
          put([x + 0.9, 0.52, z + 0.48], [w, h, 0.06], "#ffffff");
      };
      const seats = (x: number, z: number) => {
        put([x, 0.45, z], [2.8, 0.3, 1], "#e6b070");
        put([x, 0.95, z + 0.45], [2.8, 0.9, 0.18], "#cb9564");
      };
      const bed = (x: number, z: number) => {
        put([x, 0.5, z], [1.5, 0.4, 2.8], "#ffffff");
        put([x, 0.74, z + 0.4], [1.52, 0.12, 1.9], "#7fb9ad");
        put([x, 0.8, z - 1], [1.1, 0.2, 0.55], "#eaf1f4");
      };
      const plant = (x: number, z: number) => {
        put([x, 0.35, z], [0.7, 0.7, 0.7], "#ca8960");
        for (let i = 0; i < 3; i++) {
          const leaf = new T.Mesh(
            new T.IcosahedronGeometry(0.6 - i * 0.1),
            new T.MeshStandardMaterial({
              color: i % 2 ? "#488b73" : "#68a77e",
            }),
          );
          leaf.position.set(x + Math.sin(i * 2) * 0.3, 1 + i * 0.4, z);
          leaf.castShadow = true;
          f.add(leaf);
        }
      };
      if (!stand) {
        // Painted on the floor, like a car park.
        const c = document.createElement("canvas");
        c.width = 512;
        c.height = 256;
        const g = c.getContext("2d")!;
        g.fillStyle = "#4d8a7a";
        g.font =
          'bold 118px "Atkinson Hyperlegible Next Variable", Arial, sans-serif';
        g.textAlign = "center";
        g.fillText("Level " + level, 256, 168);
        const map = new T.CanvasTexture(c);
        map.colorSpace = T.SRGBColorSpace;
        const paint = new T.Mesh(
          new T.PlaneGeometry(5, 2.5),
          new T.MeshBasicMaterial({ map, transparent: true }),
        );
        paint.rotation.x = -Math.PI / 2;
        paint.position.set(-15.2, 0.06, 0);
        f.add(paint);
      }
      if (level === 1) {
        desk(0, 5);
        desk(-13, -5);
        for (const x of [-13.5, -9, 9, 13.5]) seats(x, 5.5);
        for (const x of [-3, 3]) seats(x, -5.6);
        for (const x of [-4.4, 4.4]) plant(x, 6.4);
        plant(16.6, 6.6);
        plant(0, -6.4);
      } else {
        desk(0, -5);
        desk(0, 5);
        desk(-13, -5);
        desk(8.5, 5);
        for (const x of [-4, 4]) {
          bed(x, -5.6);
          bed(x, 5.4);
        }
        for (const x of [-15.5, -12.5, -9.5]) bed(x, 5.4);
        seats(14, 5.5);
        plant(16.6, 6.6);
        plant(-7, 6.6);
      }
      return f;
    }
    const controls = new OrbitControls(
      stand
        ? new T.PerspectiveCamera(62, 1, 0.05, 100)
        : new T.OrthographicCamera(-20, 20, 12, -12, 0.1, 200),
      renderer.domElement,
    );
    const camera = controls.object;
    let progress = 0;
    const actors: ((progress: number) => void)[] = [];
    if (stand) {
      const f = storey(upper(stand) ? 2 : 1),
        [x, z] = spots[stand],
        y = f.position.y;
      controls.enabled = false;
      if (stand === "J2") {
        // Which side is left depends on the lift they came from.
        const path = paths[who],
          dx = path[path.indexOf("J2") - 1] === "W" ? 1 : -1;
        const turn = dx > 0 ? -Math.PI / 2 : Math.PI / 2;
        solid(f, [dx * 4.4, 2.35, 0], [0.12, 1.9, 5], "#12332c");
        const [left, right] =
          dx > 0
            ? ["← Imaging", "Cancer Centre →"]
            : ["← Cancer Centre", "Imaging →"];
        board(f, left, [dx * 4.3, 2.78, 0], turn);
        board(f, right, [dx * 4.3, 1.92, 0], turn);
        for (const side of [-1.9, 1.9])
          solid(f, [dx * 4.4, 3.5, side], [0.07, 0.5, 0.07], "#395c55");
        camera.position.set(-dx * 0.4, y + 1.6, 0);
        controls.target.set(dx * 4, y + 2, 0);
      } else {
        const south = z > 0,
          dept = z !== 0,
          back = south ? 1 : -1;
        board(
          f,
          rooms[stand][2] +
            (r.closed.some((s) => rooms[stand][2] === s + " Lift")
              ? " · Closed"
              : ""),
          [x, dept ? 2.5 : 3.3, dept ? back * 5.6 : -2],
          south ? Math.PI : 0,
          dept ? 3.6 : 2.8,
        );
        camera.position.set(x, y + 1.6, dept ? -back * 0.6 : 3.4);
        controls.target.set(x, y + 1.7, dept ? back * 5 : -2);
      }
    } else {
      for (const level of [1, 2] as const) storey(level);
      for (const side of ["West", "East"] as Side[])
        solid(
          scene,
          [side === "West" ? -8.5 : 8.5, RISE / 2 + 1.2, -2.9],
          [3.1, RISE - 3.6, 1.5],
          r.closed.includes(side) ? "#c4573b" : "#4f8f84",
          0.2,
        );
      solid(
        scene,
        [13.8, RISE / 2 + 0.4, -3.6],
        [2.8, RISE - 2, 4.4],
        "#8fa8a0",
        0.14,
      );
      paths.forEach((path, i) => {
        const color = people[i].color,
          shift = new T.Vector3((i - 1) * 0.95, 0, (i - 1) * 0.8),
          wide = i === who ? 0.34 : 0.16;
        const legs = path.slice(1).map((n, k) => {
          const points = leg(path[k], n);
          const lengths = points
            .slice(1)
            .map((p, j) => p.distanceTo(points[j]));
          const total = lengths.reduce((a, b) => a + b, 0);
          return points.slice(1).map((end, j) => {
            const mesh = solid(scene, [0, 0, 0], [1, 1, 1], color);
            mesh.castShadow = false;
            return {
              mesh,
              start: points[j],
              end,
              from: lengths.slice(0, j).reduce((a, b) => a + b, 0) / total,
              size: lengths[j] / total,
            };
          });
        });
        const body = new T.Group();
        body.scale.setScalar(i === who ? 1.55 : 1.25);
        scene.add(body);
        solid(body, [0, 1.04, 0], [0.72, 0.88, 0.49], color);
        const limbs = [-1, 1].flatMap((s) => [
          solid(body, [0.19 * s, 0.32, 0], [0.26, 0.62, 0.28], "#213945"),
          solid(body, [0.45 * s, 1, 0], [0.18, 0.7, 0.21], color),
        ]);
        const ball = (size: number, tone: string, cut = Math.PI) => {
          const m = new T.Mesh(
            new T.SphereGeometry(size, 20, 14, 0, Math.PI * 2, 0, cut),
            new T.MeshStandardMaterial({ color: tone }),
          );
          m.position.y = 1.8;
          m.castShadow = true;
          body.add(m);
          return m;
        };
        ball(0.42, skin[i]);
        ball(0.445, hair[i], 1.35);
        if (i === 1) ball(0.2, hair[i]).position.y = 2.32;
        if (i === 2) {
          for (const k of [0, 2]) {
            limbs[k].position.set(limbs[k].position.x, 0.5, 0.42);
            limbs[k].rotation.x = 0.35;
          }
          solid(body, [0, 0.6, 0.05], [0.8, 0.12, 0.8], "#26343a");
          solid(body, [0, 1.05, -0.36], [0.8, 0.9, 0.1], "#26343a");
          for (const s of [-1, 1]) {
            const wheel = new T.Mesh(
              new T.TorusGeometry(0.46, 0.07, 8, 24),
              new T.MeshStandardMaterial({ color: "#26343a" }),
            );
            wheel.position.set(0.58 * s, 0.5, -0.08);
            wheel.rotation.y = Math.PI / 2;
            body.add(wheel);
          }
        }
        actors.push((now) => {
          const moving = now < path.length - 1 && now % 1 > 0;
          let spot = at(path[Math.min(Math.floor(now), path.length - 1)]);
          legs.forEach((parts, k) => {
            for (const { mesh, start, end, from, size } of parts) {
              const t = T.MathUtils.clamp((now - k - from) / size, 0, 1);
              mesh.visible = t > 0;
              if (!t) continue;
              const tip = start.clone().lerp(end, t);
              const span = tip.clone().sub(start);
              mesh.position
                .copy(start)
                .lerp(tip, 0.5)
                .add(shift)
                .add(new T.Vector3(0, 0.09, 0));
              mesh.scale.set(
                Math.abs(span.x) + wide,
                Math.abs(span.y) + 0.08,
                Math.abs(span.z) + wide,
              );
              if (now - k <= 1 && now - k > from) {
                spot = tip;
                const dir = end.clone().sub(start);
                if (Math.abs(dir.y) < 0.1)
                  body.rotation.y = Math.atan2(dir.x, dir.z);
              }
            }
          });
          if (!moving) body.rotation.y = 0.28;
          body.position.copy(spot).add(shift);
          const swing = moving ? Math.sin(now * Math.PI * 6) * 0.55 : 0;
          limbs.forEach((limb, k) => {
            if (i === 2 && k % 2 === 0) return;
            limb.rotation.x = (k === 0 || k === 3 ? 1 : -1) * swing;
          });
          const tag = tags.current?.querySelector<HTMLElement>(
            `[data-person="${i}"]`,
          );
          if (tag) {
            tag.hidden = now < path.length - 1;
            heads[i].copy(body.position).add(new T.Vector3(0, 4.1, 0));
          }
        });
      });
      camera.position.copy(angle.current).add(new T.Vector3(0, RISE / 2, 0));
      controls.target.set(0, RISE / 2, 0);
      controls.enablePan = false;
      // Leave the wheel and vertical swipes to the page so the model never traps scrolling.
      controls.enableZoom = false;
      controls.minPolarAngle = 0.7;
      controls.maxPolarAngle = 1.2;
      controls.minAzimuthAngle = -0.7;
      controls.maxAzimuthAngle = 0.7;
      renderer.domElement.style.touchAction = "pan-y";
    }
    const heads = paths.map(() => new T.Vector3());
    controls.update();
    function draw() {
      camera.updateMatrixWorld();
      const w = box.clientWidth,
        h = box.clientHeight;
      if (!w || !h) return;
      renderer!.render(scene, camera);
      if (stand) return;
      for (const el of tags.current!.children as Iterable<HTMLElement>) {
        const p = (
          el.dataset.person
            ? heads[Number(el.dataset.person)]
            : labels[Number(el.dataset.label)].spot
        )
          .clone()
          .project(camera);
        const half = el.offsetWidth / 2 + 4;
        const x = T.MathUtils.clamp(((p.x + 1) * w) / 2, half, w - half);
        el.style.translate = `${x}px ${((1 - p.y) * h) / 2}px`;
      }
    }
    walk.current = (now) => {
      progress = now;
      for (const act of actors) act(now);
      draw();
    };
    const resize = new ResizeObserver(() => {
      const w = box.clientWidth,
        h = box.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      if (camera instanceof T.PerspectiveCamera) {
        camera.aspect = w / h;
        camera.fov = T.MathUtils.radToDeg(
          2 * Math.atan(Math.max(0.55, 0.7 / camera.aspect)),
        );
      } else if (camera instanceof T.OrthographicCamera) {
        // Fit the whole building, whatever the shape of the window.
        camera.updateMatrixWorld();
        const size = new T.Box3();
        for (const x of [-18, 18])
          for (const y of [-1, RISE + 3.6])
            for (const z of [-8, 8])
              size.expandByPoint(
                new T.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse),
              );
        const mid = size.getCenter(new T.Vector3()),
          span = size.getSize(new T.Vector3());
        const half = Math.max(span.x / 2, (span.y / 2) * (w / h)) * 1.03;
        camera.left = mid.x - half;
        camera.right = mid.x + half;
        camera.top = mid.y + (half * h) / w;
        camera.bottom = mid.y - (half * h) / w;
      }
      camera.updateProjectionMatrix();
      draw();
    });
    resize.observe(box);
    controls.addEventListener("change", draw);
    walk.current(progress);
    return () => {
      if (!stand)
        angle.current = camera.position
          .clone()
          .sub(new T.Vector3(0, RISE / 2, 0));
      controls.dispose();
      resize.disconnect();
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
    };
  }, [route, closed, to, who, stand]);
  useEffect(() => {
    if (!playing) {
      walk.current(step);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const move = (now: number) => {
      const t = Math.min(0.999, (now - start) / 900);
      walk.current(step + Math.max(0, t));
      frame = requestAnimationFrame(move);
    };
    frame = requestAnimationFrame(move);
    return () => cancelAnimationFrame(frame);
  }, [route, closed, to, who, stand, step, playing]);
  return (
    <div className={eye ? "scene eye" : "scene"} ref={host}>
      <p className="sr">
        {eye && here === "J2"
          ? "The junction sign points to Cancer Centre and Imaging."
          : people
              .map((p, i) => {
                const n = paths[i][Math.min(step, paths[i].length - 1)];
                return `${p.name} is at ${rooms[n][2]}, level ${upper(n) ? 2 : 1}.`;
              })
              .join(" ")}
      </p>
      <div className="tags" ref={tags} hidden={eye}>
        {labels.map((l, i) =>
          l.lift ? (
            <button
              key={l.text}
              data-label={i}
              className="tag lift"
              role="switch"
              aria-checked={!r.closed.includes(l.lift)}
              aria-label={l.text}
              title={
                r.closed.includes(l.lift)
                  ? "Reopen this lift"
                  : "Close this lift"
              }
              disabled={!toggle}
              onClick={() => toggle?.(l.lift!)}
            >
              {l.text}
              <i />
            </button>
          ) : (
            <span
              key={l.text}
              data-label={i}
              className={"tag " + l.kind}
              hidden={l.count === 0}
            >
              {l.count ? `${l.count} lost here` : l.text}
            </span>
          ),
        )}
        {people.map((p, i) => (
          <b
            key={p.name}
            data-person={i}
            hidden
            className={
              "tag person " +
              (arrived[i] ? "yes" : "no") +
              (i === who
                ? " front"
                : arrived[i] === arrived[who] &&
                    paths[i].at(-1) === paths[who].at(-1)
                  ? " together"
                  : "")
            }
          >
            {i === who && p.name} {arrived[i] ? "✓" : "✕"}
          </b>
        ))}
      </div>
    </div>
  );
}
