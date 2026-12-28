import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CalendarPlus, Filter, RefreshCw } from 'lucide-react';

import PageHeader from '../../components/admin/PageHeader';
import DataTable from '../../components/admin/DataTable';
import Pagination from '../../components/admin/Pagination';
import StatusBadge from '../../components/admin/StatusBadge';
import Modal from '../../components/admin/Modal';
import useResource from '../../hooks/useResource';
import { get, post, put } from '../../lib/api';
import { formatDate, toDateInput } from '../../lib/format';
import MultiServiceSelect from '../../components/admin/MultiServiceSelect';

const STATUSES = ['new', 'pending', 'confirmed', 'completed', 'cancelled'];

export default function Bookings() {
  const { rows, pagination, loading, error, page, setPage, search, setSearch, filters, updateFilter, reload } =
    useResource('/bookings');

  const [selected, setSelected] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [services, setServices] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [convertOpen, setConvertOpen] = useState(false);
  const [convertForm, setConvertForm] = useState({ date: '', time: '', employee: '', address: '', jobNotes: '', services: [], materials: [] });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    get('/employees', { active: 'true', limit: 100 })
      .then((res) => setEmployees(res.data))
      .catch(() => setEmployees([]));
    get('/services', { active: 'true', limit: 100 }).then((res) => setServices(res.data)).catch(() => setServices([]));
    get('/inventory/items', { active: 'true', limit: 100 }).then((res) => setInventory(res.data)).catch(() => setInventory([]));
  }, []);

  const updateStatus = async (booking, status) => {
    try {
      await put(`/bookings/${booking._id}/status`, { status });
      toast.success(`Booking marked ${status}`);
      if (status === 'confirmed' && !booking.hasAppointment) openConvert(booking);
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openConvert = (booking) => {
    setSelected(booking);
    setConvertForm({
      date: toDateInput(booking.preferredDate) || toDateInput(new Date()),
      time: booking.preferredTime || '',
      employee: '',
      address: booking.address || '',
      jobNotes: '',
      services: (booking.services?.length ? booking.services : booking.service ? [booking.service] : []).map((s) => s?._id || s),
      materials: [],
    });
    setConvertOpen(true);
  };

  const submitConvert = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await post(`/bookings/${selected._id}/convert`, {
        ...convertForm,
        materials: convertForm.materials.filter((line) => line.itemId && Number(line.quantity) > 0),
      });
      toast.success('Appointment created');
      setConvertOpen(false);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { key: 'bookingId', header: 'Reference', render: (r) => <span className="font-mono text-xs">{r.bookingId}</span> },
    {
      key: 'name',
      header: 'Customer',
      render: (r) => (
        <div>
          <p className="font-medium text-navy">{r.name}</p>
          <p className="text-xs text-navy/50">{r.phone || r.email || '—'}</p>
        </div>
      ),
    },
    { key: 'service', header: 'Services', render: (r) => (r.services?.length ? r.services.map(s=>s.title).join(', ') : r.service?.title) || '—' },
    { key: 'preferredDate', header: 'Preferred', render: (r) => `${formatDate(r.preferredDate)}${r.preferredTime ? ` • ${r.preferredTime}` : ''}` },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: '',
      className: 'text-right whitespace-nowrap',
      render: (r) => (
        <div className="flex justify-end gap-2">
          <select
            className="rounded-lg border border-navy/15 px-2 py-1 text-xs"
            value={r.status}
            onChange={(e) => updateStatus(r, e.target.value)}
            aria-label={`Update status for ${r.bookingId}`}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          {r.status === 'confirmed' && !r.hasAppointment ? <button type="button" className="link text-sm" onClick={() => openConvert(r)} title="Convert to appointment"><CalendarPlus className="h-4 w-4" /></button> : null}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Bookings" description="Bookings submitted online or entered by staff." />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="search"
          className="input sm:max-w-xs"
          placeholder="Search name, phone, reference…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-navy/40" />
          <select className="input sm:w-44" value={filters.status || ''} onChange={(e) => updateFilter('status', e.target.value || undefined)}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <button type="button" className="btn-ghost" onClick={reload}>
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>

      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

      <DataTable columns={columns} rows={rows} loading={loading} emptyMessage="No bookings found." />
      <Pagination pagination={pagination} onPageChange={setPage} />

      <Modal
        open={convertOpen}
        title={selected ? `Convert ${selected.bookingId} to appointment` : ''}
        onClose={() => setConvertOpen(false)}
        footer={
          <>
            <button type="button" className="btn-outline" onClick={() => setConvertOpen(false)}>Cancel</button>
            <button type="submit" form="convert-form" className="btn-primary" disabled={busy}>
              {busy ? 'Creating…' : 'Create appointment'}
            </button>
          </>
        }
      >
        <form id="convert-form" onSubmit={submitConvert} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="c-date">Date *</label>
              <input id="c-date" type="date" required className="input" value={convertForm.date} onChange={(e) => setConvertForm({ ...convertForm, date: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="c-time">Time</label>
              <select id="c-time" className="input" value={convertForm.time} onChange={(e) => setConvertForm({ ...convertForm, time: e.target.value })}>
                <option value="">Use booking preference / flexible</option>
                {Array.from({ length: 11 }, (_, index) => {
                  const hour = index + 8;
                  const label = `${hour > 12 ? hour - 12 : hour}:00 ${hour >= 12 ? 'PM' : 'AM'}`;
                  return <option key={label} value={label}>{label}</option>;
                })}
              </select>
            </div>
          </div>
          <MultiServiceSelect id="c-services" options={services} value={convertForm.services} onChange={(services) => setConvertForm({ ...convertForm, services })} />
          <div>
            <label className="label" htmlFor="c-address">Detailed service location *</label>
            <textarea id="c-address" required rows={2} className="input" value={convertForm.address} onChange={(e) => setConvertForm({ ...convertForm, address: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="c-employee">Assign employee</label>
            <select id="c-employee" className="input" value={convertForm.employee} onChange={(e) => setConvertForm({ ...convertForm, employee: e.target.value })}>
              <option value="">Unassigned</option>
              {employees.map((emp) => (
                <option key={emp._id} value={emp._id}>{emp.name}</option>
              ))}
            </select>
          </div>
          <section className="space-y-3 rounded-xl border border-navy/10 p-4">
            <div className="flex items-center justify-between"><div><h3 className="font-semibold text-navy">Inventory items</h3><p className="text-xs text-navy/55">Selected quantities will be issued from stock to this appointment.</p></div><button type="button" className="btn-ghost text-sm" onClick={() => setConvertForm({ ...convertForm, materials: [...convertForm.materials, { itemId: '', quantity: 1, notes: '' }] })}>Add item</button></div>
            {convertForm.materials.map((line, index) => <div key={index} className="grid gap-2 sm:grid-cols-[1fr_100px_1fr_auto]">
              <select className="input" value={line.itemId} onChange={(e) => setConvertForm({ ...convertForm, materials: convertForm.materials.map((m, i) => i === index ? { ...m, itemId: e.target.value } : m) })}><option value="">Select inventory item</option>{inventory.map((item) => <option key={item._id} value={item._id}>{item.itemName} · {item.quantity} {item.unit} available</option>)}</select>
              <input aria-label="Quantity" type="number" min="0.01" step="0.01" className="input" value={line.quantity} onChange={(e) => setConvertForm({ ...convertForm, materials: convertForm.materials.map((m, i) => i === index ? { ...m, quantity: e.target.value } : m) })} />
              <input aria-label="Usage notes" className="input" placeholder="Usage notes" value={line.notes} onChange={(e) => setConvertForm({ ...convertForm, materials: convertForm.materials.map((m, i) => i === index ? { ...m, notes: e.target.value } : m) })} />
              <button type="button" className="btn-outline" onClick={() => setConvertForm({ ...convertForm, materials: convertForm.materials.filter((_, i) => i !== index) })}>Remove</button>
            </div>)}
          </section>
          <div>
            <label className="label" htmlFor="c-notes">Job notes</label>
            <textarea id="c-notes" rows={3} className="input" value={convertForm.jobNotes} onChange={(e) => setConvertForm({ ...convertForm, jobNotes: e.target.value })} />
          </div>
        </form>
      </Modal>
    </>
  );
}
