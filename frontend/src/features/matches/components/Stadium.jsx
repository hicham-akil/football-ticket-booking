import { sections } from "../model/seatGuide.js";
const colors = ["red", "yellow", "blue", "purple", "teal", "orange"];
export function zoneColor(index) {
  return "var(--color-zone-" + colors[index % colors.length] + ")";
}

// Sample rounded rectangles along the same rays so the aisles line up across tiers.
function point(angle, depth) {
  const x = Math.sin(angle),
    y = -Math.cos(angle);
  const scale = Math.pow(x ** 4 + y ** 4, -0.25);
  return [350 + x * scale * (342 - depth), 250 + y * scale * (242 - depth)];
}
function sector(from, to, depth) {
  const angles = Array.from({ length: 9 }, (_, i) => from + ((to - from) * i) / 8);
  const outer = angles.map((angle) => point(angle, depth));
  const inner = angles.reverse().map((angle) => point(angle, depth + 29));
  return "M" + outer.concat(inner).join("L") + "Z";
}
export function Stadium({
  stands,
  selectedZone,
  highlight,
  onHighlight,
  onChange,
  busy,
}) {
  const count = stands.length;
  const layout = sections(stands);
  if (!count) return null;
  return (
    <svg
      viewBox="0 0 700 500"
      aria-hidden="true"
      className="block w-full"
      onMouseLeave={() => onHighlight(null)}
    >
      {stands.map(({ zoneId }, index) => {
        const active = zoneId === selectedZone;
        const { width, angle, blocks } = layout[index];
        return (
          <g
            key={zoneId}
            data-zone={zoneId}
            fill={zoneColor(index)}
            stroke={active ? "var(--color-ink)" : "white"}
            strokeWidth={active ? 3 : 2}
            className={
              "motion-safe:transition-opacity motion-safe:duration-150 " +
              (busy ? "" : "cursor-pointer")
            }
            opacity={highlight === zoneId ? 1 : active ? 0.95 : 0.23}
            onMouseEnter={() => onHighlight(zoneId)}
            onClick={() => !busy && onChange(zoneId)}
          >
            <title>{stands[index].zoneName}</title>
            {Array.from({ length: blocks }, (_, block) => {
              const from = angle + (width * block) / blocks;
              const to = angle + (width * (block + 1)) / blocks;
              return (
                <g key={block}>
                  {[0, 32, 64].map((depth) => (
                    <path key={depth} d={sector(from, to, depth)} />
                  ))}
                </g>
              );
            })}
          </g>
        );
      })}
      <g onMouseEnter={() => onHighlight(null)}>
        <rect
          x="121"
          y="101"
          width="458"
          height="298"
          rx="14"
          fill="var(--color-pitch)"
        />
        {Array.from({ length: 10 }, (_, i) => (
          <rect
            key={i}
            x={135 + 43 * i}
            y="115"
            width="43"
            height="270"
            fill={i % 2 ? "var(--color-grass)" : "var(--color-grass-light)"}
          />
        ))}
        <g stroke="white" strokeWidth="2" fill="none" opacity=".88">
          <rect x="143" y="123" width="414" height="254" />
          <path d="M350 123V377M143 174H214V326H143M143 216H170V284H143M557 174H486V326H557M557 216H530V284H557M214 219Q241 250 214 281M486 219Q459 250 486 281M143 234H134V266H143M557 234H566V266H557" />
          <circle cx="350" cy="250" r="36" />
          {[186, 350, 514].map((x) => (
            <circle key={x} cx={x} cy="250" r="2" fill="white" />
          ))}
        </g>
      </g>
    </svg>
  );
}
