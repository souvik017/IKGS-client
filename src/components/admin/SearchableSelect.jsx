import { useMemo, useState } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';

export default function SearchableSelect({ id, label, options, value, onChange, placeholder = 'Search or choose…', optional = true, className = 'input' }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option._id === value);
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return options.filter((option) => !term || option.title.toLowerCase().includes(term)).slice(0, 50);
  }, [options, query]);

  return (
    <div className="relative">
      {label ? <label className="label" htmlFor={id}>{label}</label> : null}
      <div className="relative">
        <input id={id} className={`${className} pr-16`} role="combobox" aria-expanded={open} aria-controls={`${id}-options`}
          aria-autocomplete="list" placeholder={selected ? selected.title : placeholder}
          value={query} onFocus={() => setOpen(true)} onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
          onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); if (event.key === 'Enter' && filtered[0]) { event.preventDefault(); onChange(filtered[0]._id); setQuery(''); setOpen(false); } }} />
        {value ? <button type="button" aria-label={`Clear ${label || 'selection'}`} className="absolute right-9 top-1/2 -translate-y-1/2 text-navy/50 hover:text-navy" onClick={() => { onChange(''); setQuery(''); }}><X className="h-4 w-4" /></button> : null}
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy/40" />
      </div>
      {open ? <>
        <button type="button" className="fixed inset-0 z-10 cursor-default" aria-label="Close options" onClick={() => setOpen(false)} />
        <ul id={`${id}-options`} role="listbox" className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-navy/15 bg-white p-1 shadow-lg">
          {optional ? <li><button type="button" role="option" aria-selected={!value} className="w-full rounded-md px-3 py-2 text-left text-sm text-navy/60 hover:bg-mist" onClick={() => { onChange(''); setQuery(''); setOpen(false); }}>No service</button></li> : null}
          {filtered.map((option) => <li key={option._id}><button type="button" role="option" aria-selected={value === option._id} className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm text-navy hover:bg-mist" onClick={() => { onChange(option._id); setQuery(''); setOpen(false); }}><span>{option.title}</span>{value === option._id ? <Check className="h-4 w-4 text-royal" /> : null}</button></li>)}
          {!filtered.length ? <li className="px-3 py-2 text-sm text-navy/50">No matching services</li> : null}
        </ul>
      </> : null}
      {selected ? <p className="mt-1 text-xs text-navy/50">Selected: {selected.title}</p> : null}
    </div>
  );
}
