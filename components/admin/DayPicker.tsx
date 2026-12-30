import { weekdays } from "@/content/tripBuilder";

/** Which weekdays a partner keeps places for us. All ticked means every day. */
export function DayPicker({ name, days }: { name: string; days: number[] | null }) {
  return (
    <fieldset>
      <legend className="block text-sm font-medium text-slate-700">On these days</legend>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
        {weekdays.map((day, i) => <label key={day} className="flex items-center gap-1.5 text-sm text-slate-700"><input type="checkbox" name={name} value={i} defaultChecked={!days || days.includes(i)} />{day}</label>)}
      </div>
    </fieldset>
  );
}
