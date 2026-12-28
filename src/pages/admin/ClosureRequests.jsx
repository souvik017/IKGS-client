import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Check, ExternalLink, MapPin, RefreshCw, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/admin/PageHeader';
import { get, put } from '../../lib/api';
import { currency, formatDate } from '../../lib/format';
import Modal from '../../components/admin/Modal';

function PhotoLocation({ location }) {
  if (!location || !Number.isFinite(Number(location.latitude)) || !Number.isFinite(Number(location.longitude))) {
    return <p className="mt-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">GPS location was not recorded for this photo.</p>;
  }
  const lat = Number(location.latitude);
  const lon = Number(location.longitude);
  const bbox = `${lon - 0.004},${lat - 0.004},${lon + 0.004},${lat + 0.004}`;
  const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${encodeURIComponent(`${lat},${lon}`)}`;
  return <div className="mt-2 max-w-full overflow-hidden rounded-lg border border-navy/10"><iframe title={`Photo location ${lat}, ${lon}`} src={mapUrl} loading="lazy" className="h-32 w-full border-0 sm:h-36"/><a className="flex items-center gap-1 px-3 py-2 text-xs font-medium text-royal" href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`} target="_blank" rel="noreferrer"><MapPin className="h-3.5 w-3.5"/>{lat.toFixed(6)}, {lon.toFixed(6)} · Open larger map</a></div>;
}

export default function ClosureRequests() {
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState('');
  const load = () => get('/closures', { status: 'pending-review', limit: 100 }).then((result) => setRows(result.data || [])).catch((error) => toast.error(error.message));
  useEffect(() => { load(); }, []);

  const action = async (row, kind) => {
    let reason = '';
    if (kind === 'reject') {
      reason = window.prompt('Reason for rejection (shown to employee):') || '';
      if (!reason.trim()) return;
    }
    setBusy(`${row._id}:${kind}`);
    try {
      await put(`/closures/${row._id}/${kind}`, kind === 'reject' ? { reason } : {});
      toast.success(kind === 'approve' ? 'Appointment finally closed' : 'Request returned to employee');
      setSelected(null);
      load();
    } catch (error) { toast.error(error.message); }
    finally { setBusy(''); }
  };

  const [selected, setSelected] = useState(null);
  return <>
    <PageHeader title="Closure requests" description="Review appointment details, issued and returned materials, Cloudinary photos and capture locations before closing. ">
      <button className="btn-outline" onClick={load}><RefreshCw className="h-4 w-4"/>Refresh</button>
    </PageHeader>
    <div className="card overflow-hidden p-0">
      {rows.length === 0 ? <div className="p-6 text-sm text-navy/60">No appointment close requests are waiting for review.</div> : <>
      <div className="hidden overflow-x-auto md:block"><table className="min-w-full text-left text-sm"><thead className="bg-mist text-xs uppercase tracking-wide text-navy/55"><tr><th className="p-4">Appointment</th><th className="p-4">Customer / service</th><th className="p-4">Employee</th><th className="p-4">Submitted</th><th className="p-4">Photos</th><th className="p-4"></th></tr></thead><tbody>{rows.map((row)=><tr key={row._id} className="border-t border-navy/5"><td className="p-4 font-mono font-semibold">{row.appointment?.appointmentId||'Appointment'}</td><td className="p-4">{row.appointment?.customer?.name||row.appointment?.clientName||row.appointment?.booking?.name||'Customer'}<span className="block text-xs text-navy/50">{row.appointment?.service?.title||'Service not recorded'}</span></td><td className="p-4">{row.appointment?.employee?.name||'—'}</td><td className="p-4">{formatDate(row.completedAt,true)}</td><td className="p-4">{row.images?.length||0} photos</td><td className="p-4 text-right"><button className="btn-outline" onClick={()=>setSelected(row)}>Review request</button></td></tr>)}</tbody></table></div>
      <div className="divide-y divide-navy/5 md:hidden">{rows.map(row=><button key={row._id} className="block w-full p-4 text-left" onClick={()=>setSelected(row)}><div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-navy">{row.appointment?.appointmentId||'Appointment'}</p><p className="mt-1 text-sm text-navy/70">{row.appointment?.customer?.name||row.appointment?.clientName||row.appointment?.booking?.name||'Customer'} · {row.appointment?.service?.title||'Service'}</p><p className="mt-1 text-xs text-navy/50">{row.appointment?.employee?.name||'Unassigned'} · {formatDate(row.completedAt,true)} · {row.images?.length||0} photos</p></div><span className="badge shrink-0 bg-amber-100 text-amber-800">Pending</span></div></button>)}</div>
      </>}
    </div>
    <Modal open={Boolean(selected)} title={selected ? `Review ${selected.appointment?.appointmentId||'closure request'}` : ''} onClose={()=>setSelected(null)} size="screen" footer={selected ? <><button className="btn-outline" onClick={()=>setSelected(null)}>Close</button><button className="btn-outline" disabled={!!busy} onClick={()=>action(selected,'reject')}><X className="h-4 w-4"/>Reject</button><button className="btn-primary" disabled={!selected.invoice||!!busy} title={!selected.invoice?'Create an invoice before approving':''} onClick={()=>action(selected,'approve')}><Check className="h-4 w-4"/>{busy===`${selected._id}:approve`?'Approving…':'Approve & close'}</button></> : null}>
    {selected && (()=>{ const row=selected;
        const appointment = row.appointment || {};
        const invoice = row.invoice;
        const photos = row.images || [];
        const materials = appointment.materials || [];
        const customer = appointment.customer?.name || appointment.clientName || appointment.booking?.name || 'Customer';
        const phone = appointment.customer?.phone || appointment.clientPhone || appointment.booking?.phone;
        return <article className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-bold text-navy">{appointment.appointmentId || 'Appointment'}</h2><span className="badge bg-amber-100 text-amber-800">Pending review</span></div>
              <p className="mt-2 text-sm text-navy/70">{customer}{phone ? ` · ${phone}` : ''} · {appointment.services?.length ? appointment.services.map(s=>s.title).join(', ') : appointment.service?.title || 'Service not recorded'}</p>
              <p className="mt-1 text-sm text-navy/60">{formatDate(appointment.date)} {appointment.time || ''} · {appointment.address || 'No service location provided'}</p>
              <p className="mt-1 text-sm text-navy/60">Assigned to: {appointment.employee?.name || '—'} · Submitted by: {row.submittedBy?.name || appointment.employee?.name || 'employee'} · {formatDate(row.completedAt, true)}</p>
              {appointment.jobNotes ? <p className="mt-2 rounded-lg bg-mist p-3 text-sm text-navy/70"><b>Job notes:</b> {appointment.jobNotes}</p> : null}
              {row.closingRemarks ? <p className="mt-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-950"><b>Employee close summary:</b> {row.closingRemarks}</p> : null}
            </div>
          </div>

          {invoice ? <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">Invoice {invoice.invoiceNumber} · {currency(invoice.total)} · {invoice.paymentStatus}</p> : <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Appointment invoice required before approval.<Link className="ml-2 inline-flex items-center gap-1 font-semibold underline" to={`/admin/invoices?appointment=${appointment._id}`}>Create invoice <ExternalLink className="h-3 w-3"/></Link></div>}

          <section>
            <h3 className="mb-3 font-bold text-navy">Materials issued, used, and returned</h3>
            {materials.length ? <div className="overflow-x-auto rounded-xl border border-navy/10"><table className="min-w-full text-left text-sm"><thead className="bg-mist text-xs text-navy/60"><tr><th className="p-3">Item</th><th className="p-3">Issued</th><th className="p-3">Used</th><th className="p-3">Returned to stock</th><th className="p-3">Notes</th><th className="p-3">Issued by</th><th className="p-3">Return recorded by</th></tr></thead><tbody>{materials.map((material, index) => <tr key={material._id || `${material.item}-${index}`} className="border-t border-navy/5"><td className="p-3 font-medium">{material.item?.itemName || material.itemName}</td><td className="p-3">{material.quantity} {material.item?.unit || material.unit}</td><td className="p-3">{material.reconciledAt ? `${material.usedQuantity} ${material.item?.unit || material.unit}` : 'Awaiting reconciliation'}</td><td className="p-3">{material.reconciledAt ? `${material.returnedQuantity} ${material.item?.unit || material.unit}` : 'Awaiting reconciliation'}</td><td className="p-3">{material.usageNotes || '—'}</td><td className="p-3">{material.assignedBy?.name || '—'}</td><td className="p-3">{material.returnedBy?.name || '—'}</td></tr>)}</tbody></table></div> : <p className="rounded-lg bg-mist p-3 text-sm text-navy/55">No inventory materials were issued to this appointment.</p>}
          </section>

          <section>
            <h3 className="mb-3 font-bold text-navy">Site photos and GPS capture locations ({photos.length})</h3>
            {photos.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{photos.map((image, index) => {
              const location = (row.photoLocations || []).find((entry) => entry.image === image);
              return <div key={`${image}-${index}`} className="min-w-0 overflow-hidden rounded-xl border border-navy/10"><a href={image} target="_blank" rel="noreferrer"><img src={image} alt={`Service completion photo ${index + 1}`} className="h-40 w-full bg-mist object-cover sm:h-44"/></a><div className="p-3"><p className="text-sm font-semibold text-navy">Photo {index + 1}{location?.capturedAt ? ` · ${formatDate(location.capturedAt, true)}` : ''}</p><PhotoLocation location={location}/></div></div>;
            })}</div> : <p className="text-sm text-navy/55">No photos were attached.</p>}
          </section>
        </article>;
    })()}
    </Modal>
  </>;
}
