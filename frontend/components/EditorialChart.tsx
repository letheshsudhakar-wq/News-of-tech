"use client";
import { useState } from "react";
import type { Dataset } from "@/lib/editorial";
export default function EditorialChart({
  data,
  loading,
  error,
}: {
  data?: Dataset;
  loading?: boolean;
  error?: string;
}) {
  const [type, set] = useState("Bar"),
    [range, limit] = useState(0),
    [active, focus] = useState<number>();
  if (loading)
    return (
      <p role="status" className="animate-pulse h-60">
        Loading chart…
      </p>
    );
  if (error) return <p role="alert">{error}</p>;
  if (!data?.points.length) return <p>No measurements available.</p>;
  const points = data.points.slice(-range);
  const min = Math.min(0, ...points.map((p) => p.value)),
    max = Math.max(0, ...points.map((p) => p.value));
  const y = (v: number) => 145 - (130 * (v - min)) / (max - min || 1);
  const width = 500 / points.length,
    x = (i: number) => width * (i + 0.5);
  const line = points.map((p, i) => x(i) + "," + y(p.value)).join(" ");
  const index = active ?? points.length - 1,
    p = points[index] ?? points.at(-1)!,
    prev = points[index - 1]?.value;
  return (
    <figure>
      <h2>{data.title}</h2>
      <p>{data.summary}</p>
      <div className="flex flex-wrap gap-2 my-3">
        {["Bar", "Line", "Area"].map((t) => (
          <button key={t} aria-pressed={t === type} onClick={() => set(t)}>
            {t}
          </button>
        ))}
        {data.points.length > 1 && (
          <select
            aria-label="Date range"
            value={range}
            onChange={(e) => {
              limit(+e.target.value);
              focus(undefined);
            }}
          >
            <option value="0">All dates</option>
            {data.points.slice(1).map((p, i) => (
              <option key={p.label} value={data.points.length - i - 1}>
                From {p.label}
              </option>
            ))}
          </select>
        )}
      </div>
      <output>
        {p.label} ·{" "}
        <b>
          {p.value} {data.unit}
        </b>
        {!!prev &&
          " · " +
            (((p.value - prev) / Math.abs(prev)) * 100).toFixed(1) +
            "% vs previous"}
      </output>
      <svg
        aria-hidden="true"
        viewBox="0 0 500 155"
        className="w-full text-accent"
      >
        <path d={"M0 " + y(0) + "H500"} stroke="currentColor" />
        {type === "Area" && (
          <polygon
            points={
              x(0) +
              "," +
              y(0) +
              " " +
              line +
              " " +
              x(points.length - 1) +
              "," +
              y(0)
            }
            fill="currentColor"
            opacity=".14"
          />
        )}
        {type !== "Bar" && (
          <polyline
            points={line}
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
          />
        )}
        {points.map((p, i) => (
          <g
            key={p.label}
            onMouseEnter={() => focus(i)}
            onMouseLeave={() => focus(undefined)}
            fill={index === i ? "currentColor" : "#66645f"}
          >
            {type === "Bar" ? (
              <rect
                x={x(i) - width * 0.22}
                width={width * 0.44}
                y={Math.min(y(0), y(p.value))}
                height={Math.abs(y(0) - y(p.value))}
              />
            ) : (
              <circle cx={x(i)} cy={y(p.value)} r="5" />
            )}
            <rect x={width * i} width={width} height="155" fill="transparent">
              <title>{[p.label, p.value, data.unit].join(" ")}</title>
            </rect>
          </g>
        ))}
      </svg>
      <div className="flex overflow-auto">
        {points.map((p, i) => (
          <button
            className="flex-1 whitespace-nowrap"
            key={p.label}
            aria-label={p.label + " " + p.value + " " + data.unit}
            onFocus={() => focus(i)}
            onClick={() => focus(i)}
          >
            {p.label} · {p.value}
          </button>
        ))}
      </div>
      <figcaption className="mt-3 text-xs">
        Source · <a href={data.href}>{data.source}</a> · Updated {data.updated}
      </figcaption>
    </figure>
  );
}
