/** Optional newsletter tick box for booking forms. Starts empty: people choose it themselves. */
export function NewsletterCheckbox({ className = "" }: { className?: string }) {
  return (
    <label className={`flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-700 ${className}`}>
      <input name="newsletter" type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-brand-blue-600" />
      <span>Email me about new trips, about once a month. I can unsubscribe any time. (Optional)</span>
    </label>
  );
}
