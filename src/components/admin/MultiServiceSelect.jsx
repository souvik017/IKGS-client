import { Check } from 'lucide-react';

export default function MultiServiceSelect({ id, label = 'Services', options = [], value = [], onChange, hint = 'Choose one or more services.' }) {
  const selected = Array.isArray(value) ? value : value ? [value] : [];
  const toggle = (serviceId) => onChange(selected.includes(serviceId) ? selected.filter((id) => id !== serviceId) : [...selected, serviceId]);
  return <fieldset className="space-y-2">
    <legend className="label">{label}</legend>
    <div id={id} className="grid max-h-48 gap-2 overflow-y-auto rounded-xl border border-navy/10 p-2 sm:grid-cols-2">
      {options.map((service) => {
        const checked = selected.includes(service._id);
        return <label key={service._id} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${checked ? 'border-royal bg-royal/5 text-royal' : 'border-transparent bg-mist text-navy/75'}`}>
          <input type="checkbox" checked={checked} onChange={() => toggle(service._id)} className="h-4 w-4 accent-blue-700" />
          <span className="min-w-0 flex-1">{service.title}</span>{checked && <Check className="h-4 w-4 shrink-0" />}
        </label>;
      })}
      {!options.length && <p className="p-2 text-sm text-navy/50">No services available.</p>}
    </div>
    <p className="text-xs text-navy/50">{selected.length ? `${selected.length} service${selected.length === 1 ? '' : 's'} selected` : hint}</p>
  </fieldset>;
}
