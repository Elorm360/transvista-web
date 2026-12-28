"use client";

import { useEffect, useRef, useState } from "react";

const INK = "#1b2a5e";

/**
 * Draw a signature with a finger, pen or mouse. Always dark ink on white, in
 * dark mode too, so it reads properly on the PDF.
 */
export default function SignaturePad({ label, value, onChange }: { label: string; value: string | null; onChange: (value: string | null) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const length = useRef(0);
  const [drawing, setDrawing] = useState(!value);

  // Match the drawing surface to its size on screen, so lines stay sharp.
  useEffect(() => {
    const el = canvas.current;
    if (!drawing || !el) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    el.width = el.clientWidth * ratio;
    el.height = el.clientHeight * ratio;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.4;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.strokeStyle = ctx.fillStyle = INK;
    length.current = 0;
  }, [drawing]);

  function point(event: React.PointerEvent) {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }
  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    last.current = point(event);
  }
  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    const ctx = canvas.current?.getContext("2d");
    if (!last.current || !ctx) return;
    const next = point(event);
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(next.x, next.y);
    ctx.stroke();
    length.current += Math.hypot(next.x - last.current.x, next.y - last.current.y);
    last.current = next;
  }
  function end() {
    if (!last.current) return;
    last.current = null;
    // A stray tap isn't a signature.
    if (length.current > 60 && canvas.current) onChange(canvas.current.toDataURL("image/png"));
  }
  function clear() {
    const el = canvas.current;
    if (el) el.getContext("2d")?.clearRect(0, 0, el.width, el.height);
    length.current = 0;
    onChange(null);
    setDrawing(true);
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-slate-700">{label}</span>
        <button type="button" onClick={clear} className="-my-2 min-h-11 shrink-0 whitespace-nowrap px-2 text-sm font-semibold text-brand-blue-700 hover:underline">
          {drawing ? "Clear" : "Draw it again"}
        </button>
      </div>
      <div className="relative h-44 overflow-hidden rounded-xl border-2 border-dashed border-slate-300" style={{ background: "#fff" }}>
        {drawing ? (
          <>
            <canvas
              ref={canvas}
              role="img"
              aria-label={`${label}: draw here`}
              className="h-full w-full touch-none"
              onPointerDown={start}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
            />
            {!value && <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-sm" style={{ color: "#64748b" }}>Sign here with your finger</p>}
          </>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          value && <img src={value} alt="Your signature" className="h-full w-full object-contain p-2" />
        )}
      </div>
    </div>
  );
}
