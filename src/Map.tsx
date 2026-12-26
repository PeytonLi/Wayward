import { edges, rooms, type Node, type Revision } from "./domain";
/** Flat route map for paper and for browsers without 3D. */
export default function MapView({
  path,
  r,
  color,
}: {
  path: Node[];
  r: Revision;
  color: string;
}) {
  const here = path[path.length - 1];
  const pos = (n: Node) => rooms[n].slice(0, 2).join(",");
  return (
    <svg
      viewBox="0 0 710 440"
      aria-label="Linden Hospital route diagram"
      role="img"
    >
      {[18, 274].map((y, i) => (
        <g key={y}>
          <rect
            x="15"
            y={y}
            width="680"
            height={i ? 150 : 235}
            rx="17"
            fill="#fdfdf8"
            stroke="#d5ded6"
          />
          <text x="34" y={y + 25} className="level">
            {i ? "Level 1" : "Level 2"}
          </text>
        </g>
      ))}
      {edges.map(([a, b, v]) => (
        <polyline
          key={a + b}
          points={pos(a) + " " + pos(b)}
          stroke={v ? "#b3c3be" : "#e3e9e3"}
          strokeWidth={v ? 3 : 22}
          strokeDasharray={v ? "5 6" : ""}
          strokeLinecap="round"
        />
      ))}
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="6"
        strokeLinejoin="round"
        points={path.map(pos).join(" ")}
      />
      {(Object.keys(rooms) as Node[]).map((n) => {
        const [x, y, label] = rooms[n],
          closed = r.closed.some((side) => label === side + " Lift");
        return (
          <g key={n} transform={"translate(" + x + " " + y + ")"}>
            <circle
              r={here === n ? 11 : 6}
              fill={closed ? "#ba422e" : path.includes(n) ? color : "#83958b"}
              stroke="white"
              strokeWidth="2"
            />
            <text
              textAnchor="middle"
              y={n === "pharmacy" ? 24 : -16}
              fill={closed ? "#ba422e" : "#223d35"}
            >
              {label}
              {closed ? " ×" : ""}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
