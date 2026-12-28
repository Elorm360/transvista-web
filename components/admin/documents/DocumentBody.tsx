import { Fragment } from "react";
import type { DocumentBlock, ScheduleRow } from "@/lib/documents/types";

function Rich({ text }: { text: string }) {
  return text.split("**").map((part, i) => (i % 2 ? <strong key={i} className="font-semibold text-slate-900">{part}</strong> : <Fragment key={i}>{part}</Fragment>));
}

/** An agreement's text, sized for reading on a phone. */
export default function DocumentBody({ body, schedule }: { body: DocumentBlock[]; schedule: ScheduleRow[] | null }) {
  return (
    <div className="space-y-3 text-[15px] leading-7 text-slate-700">
      {body.map((block, i) => {
        switch (block.t) {
          case "h1":
            return <h2 key={i} className="border-t border-slate-200 pt-8 text-xl font-semibold text-slate-900">{block.x}</h2>;
          case "h2":
            return <h3 key={i} className="pt-4 text-base font-semibold text-brand-blue-700">{block.x}</h3>;
          case "h3":
            return <h4 key={i} className="pt-2 font-semibold text-slate-900">{block.x}</h4>;
          case "p":
            return <p key={i} className="whitespace-pre-line"><Rich text={block.x} /></p>;
          case "ul":
            return <ul key={i} className="list-disc space-y-1 pl-5">{block.i.map((item, j) => <li key={j}><Rich text={item} /></li>)}</ul>;
          case "ip":
            if (!schedule) return <div key={i} className="space-y-2"><p className="rounded-lg bg-slate-50 px-3 py-2 text-sm">You fill this in just before you sign, below.</p><p>If none: {block.none}</p></div>;
            if (schedule.length === 0) return <p key={i}><strong className="font-semibold text-slate-900">None.</strong> {block.none}</p>;
            return (
              <ol key={i} className="list-decimal space-y-2 pl-5">
                {schedule.map((row, j) => (
                  <li key={j}><strong className="font-semibold text-slate-900">{row.description}</strong><br />Created: {row.period}. Owner: {row.owner}. Intended company use: {row.use}.</li>
                ))}
              </ol>
            );
        }
      })}
    </div>
  );
}
