"use client";

import { Plus, Trash2 } from "lucide-react";
import {
  MAX_PRICE_LINES,
  partnerOfferOptions,
  paymentMethodOptions,
  paymentOptions,
  priceBasisOptions,
  pricingConfig,
  type PartnerPricing,
  type PriceLine,
} from "@/lib/partners/pricing";
import type { PartnerType } from "@/lib/partners/config";
import { cn } from "@/lib/utils";

const inputClass =
  "h-12 w-full rounded-xl border border-border bg-white px-3.5 text-base text-brand-blue-600 outline-none transition placeholder:text-slate-400 focus:border-sunrise focus:ring-[3px] focus:ring-sunrise/40";
const labelClass = "block text-sm font-semibold text-slate-800";
const hintClass = "mt-1 text-sm font-normal leading-6 text-slate-500";

/**
 * The "Your prices" part of the partner form: a price list with rows made for
 * each partner type, then the business terms (trade rates, groups, payment).
 */
export function PricingEditor({
  type,
  value,
  onChange,
}: {
  type: PartnerType;
  value: PartnerPricing;
  onChange: (next: PartnerPricing) => void;
}) {
  const config = pricingConfig[type];
  const presetCount = config.presets.length;
  const set = <K extends keyof PartnerPricing>(key: K, v: PartnerPricing[K]) => onChange({ ...value, [key]: v });

  const setLine = (index: number, patch: Partial<PriceLine>) =>
    set("lines", value.lines.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  const addLine = () => set("lines", [...value.lines, { item: "", unit: config.units[0], amount: null, note: "" }]);
  const removeLine = (index: number) => set("lines", value.lines.filter((_, i) => i !== index));

  const presets = value.lines.slice(0, presetCount);
  const extras = value.lines.slice(presetCount);
  const priced = value.lines.filter((l) => l.item.trim() && l.amount !== null).length;

  return (
    <div className="space-y-8">
      <p className="rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
        All prices are in Ghana cedis (GHS). Clear prices help us plan trips and quote travellers faster. You can update them
        any time by messaging us. We only share prices with travellers as part of a full trip price, never your price list.
      </p>

      {/* Price list */}
      <div>
        <h3 className="text-base font-semibold text-brand-blue-600">{config.title}</h3>
        <p className={hintClass}>{config.intro}</p>

        {presetCount > 0 && (
          <div className="mt-4 space-y-3">
            {presets.map((line, i) => (
              <LineRow key={i} index={i} line={line} units={config.units} preset notePlaceholder={config.notePlaceholder}
                itemPlaceholder={config.itemPlaceholder} onChange={(p) => setLine(i, p)} />
            ))}
          </div>
        )}

        <div className={cn(presetCount > 0 && "mt-6")}>
          {presetCount > 0 && <h4 className="text-sm font-semibold text-slate-800">{config.extraTitle}</h4>}
          <p className={cn(hintClass, presetCount === 0 && "mt-3")}>{config.extraHint}</p>
          {extras.length > 0 && (
            <div className="mt-3 space-y-3">
              {extras.map((line, j) => {
                const i = presetCount + j;
                return (
                  <LineRow key={i} index={i} line={line} units={config.units} notePlaceholder={config.notePlaceholder}
                    itemPlaceholder={config.itemPlaceholder} onChange={(p) => setLine(i, p)} onRemove={() => removeLine(i)} />
                );
              })}
            </div>
          )}
          {value.lines.length < MAX_PRICE_LINES && (
            <button type="button" onClick={addLine}
              className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 text-sm font-semibold text-brand-blue-600 transition hover:border-brand-orange-400 hover:bg-brand-orange-50">
              <Plus className="h-4 w-4" aria-hidden="true" />Add a price
            </button>
          )}
        </div>

        <label className="mt-5 flex gap-3 rounded-xl border border-slate-200 p-4 text-sm leading-6 text-slate-700">
          <input type="checkbox" checked={value.quoteOnly} onChange={(e) => set("quoteOnly", e.target.checked)} className="mt-1 h-4 w-4 accent-brand-orange-600" />
          <span>
            <span className="font-semibold text-slate-800">My prices depend on each request</span>
            <span className="block text-slate-500">Tick this if you prefer to quote for each trip. You can still add your usual prices above as a guide.</span>
          </span>
        </label>
      </div>

      {/* Terms */}
      <div className="grid gap-6 border-t border-slate-200 pt-8 sm:grid-cols-2">
        <Choice
          label="The prices above are"
          required={priced > 0}
          name="priceBasis"
          options={priceBasisOptions}
          value={value.priceBasis}
          onChange={(v) => set("priceBasis", v as PartnerPricing["priceBasis"])}
        />
        <div>
          <Choice
            label="Can you offer TransVista a better rate?"
            hint="We bring you regular groups, so many partners offer a discount or commission."
            name="partnerOffer"
            options={partnerOfferOptions}
            value={value.partnerOffer}
            onChange={(v) => set("partnerOffer", v as PartnerPricing["partnerOffer"])}
          />
          {(value.partnerOffer === "discount" || value.partnerOffer === "commission") && (
            <label className={cn(labelClass, "mt-3")}>
              {value.partnerOffer === "discount" ? "Discount" : "Commission"} (%)
              <PercentInput value={value.offerPercent} onChange={(v) => set("offerPercent", v)} placeholder="10" />
            </label>
          )}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className={labelClass}>
          Group price starts from (people)
          <input type="number" min={1} inputMode="numeric" value={value.groupFrom ?? ""} placeholder="15"
            onChange={(e) => set("groupFrom", e.target.value === "" ? null : Number(e.target.value))} className={cn(inputClass, "mt-2")} />
        </label>
        <label className={labelClass}>
          Group price or saving
          <input value={value.groupOffer} maxLength={160} placeholder="For example: GHS 40 per person, or 10% off"
            onChange={(e) => set("groupOffer", e.target.value)} className={cn(inputClass, "mt-2")} />
        </label>
        {config.showFreePlaces && (
          <label className={labelClass}>
            Free places for group leaders
            <span className="mt-2 flex items-center gap-2 text-sm font-normal text-slate-600">
              1 free for every
              <input type="number" min={1} inputMode="numeric" value={value.freePlaceEvery ?? ""} placeholder="20"
                onChange={(e) => set("freePlaceEvery", e.target.value === "" ? null : Number(e.target.value))} className={cn(inputClass, "w-24")} />
              paying
            </span>
          </label>
        )}
        {config.showChildAges && (
          <label className={labelClass}>
            Who counts as a child?
            <input value={value.childAges} maxLength={80} placeholder="For example: ages 4–12, under 4 free"
              onChange={(e) => set("childAges", e.target.value)} className={cn(inputClass, "mt-2")} />
          </label>
        )}
        <label className={labelClass}>
          The price includes
          <input value={value.includes} maxLength={300} placeholder={config.includesPlaceholder}
            onChange={(e) => set("includes", e.target.value)} className={cn(inputClass, "mt-2")} />
        </label>
        <label className={labelClass}>
          Not included
          <input value={value.excludes} maxLength={300} placeholder={config.excludesPlaceholder}
            onChange={(e) => set("excludes", e.target.value)} className={cn(inputClass, "mt-2")} />
        </label>
      </div>

      <div className="grid gap-6 border-t border-slate-200 pt-8 sm:grid-cols-2">
        <div>
          <Choice
            label="How you like to be paid"
            name="payment"
            options={paymentOptions}
            value={value.payment}
            onChange={(v) => set("payment", v as PartnerPricing["payment"])}
          />
          {value.payment === "deposit" && (
            <label className={cn(labelClass, "mt-3")}>
              Deposit (%)
              <PercentInput value={value.depositPercent} onChange={(v) => set("depositPercent", v)} placeholder="50" />
            </label>
          )}
        </div>
        <div className="space-y-5">
          <fieldset>
            <legend className={labelClass}>Payment methods you accept</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {paymentMethodOptions.map((m) => (
                <label key={m} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:border-brand-orange-300">
                  <input type="checkbox" checked={value.paymentMethods.includes(m)} className="h-4 w-4 accent-brand-orange-600"
                    onChange={(e) => set("paymentMethods", e.target.checked ? [...value.paymentMethods, m] : value.paymentMethods.filter((x) => x !== m))} />
                  {m}
                </label>
              ))}
            </div>
          </fieldset>
          <label className={labelClass}>
            Prices valid until (optional)
            <input type="date" value={value.validUntil} onChange={(e) => set("validUntil", e.target.value)} className={cn(inputClass, "mt-2")} />
          </label>
          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input type="checkbox" checked={value.seasonal} onChange={(e) => set("seasonal", e.target.checked)} className="h-4 w-4 accent-brand-orange-600" />
            My prices change in busy seasons or holidays
          </label>
        </div>
      </div>
    </div>
  );
}

function LineRow({
  index, line, units, preset, itemPlaceholder, notePlaceholder, onChange, onRemove,
}: {
  index: number;
  line: PriceLine;
  units: string[];
  preset?: boolean;
  itemPlaceholder: string;
  notePlaceholder: string;
  onChange: (patch: Partial<PriceLine>) => void;
  onRemove?: () => void;
}) {
  const id = `price-${index}`;
  // Fixed ticket rows (attractions): the name is set, only the price is typed.
  const fixed = Boolean(preset && line.item.startsWith("Entry:"));
  return (
    <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,0.9fr)_minmax(0,1fr)_auto] sm:items-start sm:p-4">
      <label className="block" htmlFor={`${id}-item`}>
        <span className="sr-only">What it is</span>
        <input id={`${id}-item`} value={line.item} maxLength={120} placeholder={itemPlaceholder} readOnly={fixed}
          onChange={(e) => onChange({ item: e.target.value })}
          className={cn(inputClass, fixed && "border-transparent bg-slate-50 font-semibold")} />
        {!fixed && <input value={line.note} maxLength={160} placeholder={notePlaceholder} aria-label="Detail (optional)"
          onChange={(e) => onChange({ note: e.target.value })} className={cn(inputClass, "mt-2 h-10 text-sm")} />}
      </label>
      <label className="block">
        <span className="sr-only">Price in GHS</span>
        <span className="relative block">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">GHS</span>
          <input type="number" min={0} step="0.01" inputMode="decimal" value={line.amount ?? ""} placeholder="0"
            onChange={(e) => onChange({ amount: e.target.value === "" ? null : Number(e.target.value) })}
            className={cn(inputClass, "pl-14 tabular-nums")} />
        </span>
      </label>
      <label className="block">
        <span className="sr-only">Charged</span>
        <select value={line.unit} onChange={(e) => onChange({ unit: e.target.value })} className={inputClass}>
          {units.map((u) => <option key={u} value={u}>{u}</option>)}
        </select>
      </label>
      {onRemove ? (
        <button type="button" onClick={onRemove} aria-label={`Remove ${line.item || "this price"}`}
          className="inline-flex h-12 w-12 items-center justify-center justify-self-end rounded-xl text-slate-400 transition hover:bg-red-50 hover:text-red-600">
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : <span className="hidden w-12 sm:block" aria-hidden="true" />}
    </div>
  );
}

function Choice({
  label, hint, name, options, value, onChange, required,
}: {
  label: string;
  hint?: string;
  name: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
}) {
  return (
    <fieldset>
      <legend className={labelClass}>
        {label}
        {required && <span className="text-red-700" aria-hidden="true"> *</span>}
      </legend>
      {hint && <p className={hintClass}>{hint}</p>}
      <div className="mt-2 space-y-2">
        {options.map((o) => (
          <label key={o.value}
            className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2 text-sm font-medium transition",
              value === o.value ? "border-brand-orange-500 bg-brand-orange-50 text-brand-blue-700" : "border-slate-200 text-slate-700 hover:border-brand-orange-300")}>
            <input type="radio" name={`p_${name}`} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="h-4 w-4 accent-brand-orange-600" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function PercentInput({ value, onChange, placeholder }: { value: number | null; onChange: (v: number | null) => void; placeholder: string }) {
  return (
    <span className="relative mt-2 block w-32">
      <input type="number" min={0} max={100} step="0.5" inputMode="decimal" value={value ?? ""} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} className={cn(inputClass, "pr-9")} />
      <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">%</span>
    </span>
  );
}
