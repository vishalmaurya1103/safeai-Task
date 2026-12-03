'use client';

import { RotateCcw } from 'lucide-react';
import { Button } from './ui/button';
import { Segmented } from './ui/segmented';
import { addDays } from '@/lib/dates';

const PRESETS = [
  { value: '7', label: '7 days' },
  { value: '14', label: '14 days' },
  { value: '30', label: '30 days' },
];

export default function Toolbar({ bounds, value, onChange, onReset, dirty }) {
  const activePreset = PRESETS.find(
    (preset) =>
      value.to === bounds.to &&
      value.from === clampFrom(bounds, Number(preset.value)),
  )?.value;

  const applyPreset = (days) =>
    onChange({ ...value, from: clampFrom(bounds, Number(days)), to: bounds.to });

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <Segmented
        value={activePreset ?? ''}
        onChange={applyPreset}
        options={PRESETS}
        idPrefix="window"
      />

      <div className="flex items-center gap-1.5">
        <DateField
          id="from"
          label="From"
          value={value.from}
          min={bounds.from}
          max={value.to}
          onChange={(from) => onChange({ ...value, from })}
        />
        <span aria-hidden className="h-px w-2 bg-rule-strong" />
        <DateField
          id="to"
          label="To"
          value={value.to}
          min={value.from}
          max={bounds.to}
          onChange={(to) => onChange({ ...value, to })}
        />
      </div>

      {dirty ? (
        <Button variant="ghost" size="sm" onClick={onReset}>
          <RotateCcw className="size-3.5" />
          Reset
        </Button>
      ) : null}
    </div>
  );
}

function DateField({ id, label, value, min, max, onChange }) {
  return (
    <div className="flex items-center gap-1.5">
      <label htmlFor={id} className="text-[12px] text-muted">
        {label}
      </label>
      <input
        id={id}
        type="date"
        // Empty string, not null: React warns on a controlled input with no value.
        value={value ?? ''}
        min={min ?? undefined}
        max={max ?? undefined}
        onChange={(event) => event.target.value && onChange(event.target.value)}
        className="h-8 rounded-md border border-rule bg-panel px-2 font-mono text-[12px] text-ink tnum transition-colors hover:border-rule-strong"
      />
    </div>
  );
}

function clampFrom(bounds, days) {
  const earliest = addDays(bounds.to, -(days - 1));
  return earliest < bounds.from ? bounds.from : earliest;
}
