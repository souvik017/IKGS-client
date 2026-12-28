import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Download, Eye, Filter, Pencil, Plus, RefreshCw, Wallet, Trash2 } from 'lucide-react';

import PageHeader from '../../components/admin/PageHeader';
import DataTable from '../../components/admin/DataTable';
import Pagination from '../../components/admin/Pagination';
import StatusBadge from '../../components/admin/StatusBadge';
import Modal from '../../components/admin/Modal';
import useResource from '../../hooks/useResource';
import { get, post, put } from '../../lib/api';
import { currency, formatDate, statusStyle, titleCase } from '../../lib/format';
import { useSearchParams } from 'react-router-dom';

const PAYMENT_STATUSES = ['unpaid', 'partially-paid', 'paid'];
const blankItem = () => ({ item: '', quantity: 1, unitPrice: 0, discount: 0, description: '', hsnSac: '998512', unit: 'NOS' });
const blankAccount = () => ({ name: '', tradeName: '', email: '', phone: '', contactNo: '', address: '', city: '', state: '', zipCode: '', country: 'India', panNo: '', gstin: '', gstType: 'unregistered' });
const todayInput = () => new Date().toISOString().slice(0, 10);
const accountFromCustomer = (customer) => ({ name: customer?.name || '', tradeName: customer?.tradeName || '', email: customer?.email || '', phone: customer?.phone || '', contactNo: customer?.contactNo || '', address: customer?.address?.street || '', city: customer?.address?.city || '', state: customer?.address?.state || '', zipCode: customer?.address?.zipCode || '', country: customer?.address?.country || 'India', panNo: customer?.panNo || '', gstin: customer?.gstin || '', gstType: customer?.gstType || 'unregistered' });

export default function Invoices() {
  const { rows, pagination, loading, error, page, setPage, search, setSearch, filters, updateFilter, reload } =
    useResource('/invoices');
  const [searchParams] = useSearchParams();

  const [customers, setCustomers] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [services, setServices] = useState([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [paymentFor, setPaymentFor] = useState(null);
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [viewInvoice, setViewInvoice] = useState(null);
  const [pdfPreview, setPdfPreview] = useState(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [payment, setPayment] = useState({ date: todayInput(), mode: 'cash', amount: '' });
  const [activeService, setActiveService] = useState(null);

  const [form, setForm] = useState({
    mode: 'general',
    billType: 'gst',
    billToType: 'customer-account',
    customer: '',
    accountDetails: blankAccount(),
    appointment: '',
    billingPeriod: '',
    items: [blankItem()],
    payments: [],
    discount: '',
    taxRate: '',
    terms: '',
    dueDate: '',
    shipTo: { name: '', address: '' },
  });

  useEffect(() => {
    get('/customers', { limit: 100 }).then((res) => setCustomers(res.data)).catch(() => setCustomers([]));
    get('/appointments', { limit: 100 }).then((res) => setAppointments(res.data)).catch(() => setAppointments([]));
    get('/services', { limit: 100 }).then((res) => setServices(res.data)).catch(() => setServices([]));
  }, []);

  useEffect(() => {
    const customer = searchParams.get('customer');
    const appointment = searchParams.get('appointment');
    if (customer || appointment) {
      setForm(prev => ({ ...prev, mode: appointment ? 'appointment' : 'general', customer: customer || '', appointment: appointment || '' }));
      setOpen(true);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!form.customer || form.billToType !== 'customer-account') return;
    get(`/customers/${form.customer}`).then((res) => setForm((prev) => prev.customer === form.customer ? { ...prev, accountDetails: accountFromCustomer(res.data.customer) } : prev)).catch(() => {});
  }, [form.customer, form.billToType]);

  useEffect(() => {
    if (form.mode !== 'appointment' || !form.appointment) return;
    const appointment = appointments.find((entry) => entry._id === form.appointment);
    if (!appointment?.customer?._id) return;
    setForm((prev) => prev.customer ? prev : { ...prev, customer: appointment.customer._id, accountDetails: accountFromCustomer(appointment.customer) });
  }, [appointments, form.appointment, form.mode]);

  useEffect(() => {
    const appointment=appointments.find(a=>a._id===form.appointment);
    if(form.mode==='appointment'&&appointment?.service?.title&&form.items.length===1&&!form.items[0].item){
      setForm(prev=>({...prev,items:[{...blankItem(),item:appointment.service.title,description:appointment.jobNotes||''}]}));
    }
  }, [appointments,form.appointment,form.items,form.mode]);

  const updateItem = (index, patch) => {
    setForm((prev) => {
      const items = [...prev.items];
      items[index] = { ...items[index], ...patch };
      return { ...prev, items };
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const invoiceItems=form.items.map(i=>({item:i.item,description:i.description,quantity:Number(i.quantity),unitPrice:Number(i.unitPrice),discount:Number(i.discount)||0,hsnSac:i.hsnSac,unit:i.unit}));
      if(editingInvoice){
        await put(`/invoices/${editingInvoice._id}`,{items:invoiceItems,discount:Number(form.discount)||0,taxRate:form.billType==='non-gst'?0:(Number(form.taxRate)||0),billType:form.billType,billToType:form.billToType,accountDetails:form.accountDetails,payments:form.payments,dueDate:form.dueDate||null,billingPeriod:form.billingPeriod,terms:form.terms,shipTo:form.shipTo});
        toast.success('Invoice updated');
      } else if (form.mode === 'appointment') {
        await post('/invoices/appointment', { appointment: form.appointment, customer: form.customer || undefined, billType:form.billType, billToType:form.billToType, accountDetails:form.accountDetails, payments:form.payments, items: invoiceItems, shipTo:form.shipTo, discount:Number(form.discount)||0, taxRate:form.billType==='non-gst'?0:(Number(form.taxRate)||undefined), terms:form.terms||undefined, dueDate:form.dueDate||undefined });
      } else {
        await post('/invoices', {
          customer: form.customer || undefined,
          billType:form.billType,
          billToType:form.billToType,
          accountDetails:form.accountDetails,
          payments:form.payments,
          billingPeriod: form.billingPeriod,
          shipTo:form.shipTo,
          items: invoiceItems,
          discount:Number(form.discount)||0,
          taxRate:form.billType==='non-gst'?0:(Number(form.taxRate)||undefined),
          terms:form.terms||undefined,
          dueDate:form.dueDate||undefined,
        });
      }
      if(!editingInvoice)toast.success('Invoice created');
      setOpen(false);
      setEditingInvoice(null);
      setForm({ mode: 'general', billType: 'gst', billToType: 'customer-account', customer: '', accountDetails: blankAccount(), appointment: '', billingPeriod: '', items: [blankItem()], payments: [], discount: '', taxRate: '', terms: '', dueDate: '', shipTo: { name: '', address: '' } });
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const showInvoice=async(row)=>{try{const res=await get(`/invoices/${row._id}`);setViewInvoice(res.data.invoice);}catch(err){toast.error(err.message);}};
  const editInvoice=async(row)=>{try{const res=await get(`/invoices/${row._id}`);const invoice=res.data.invoice;setEditingInvoice(invoice);const savedPayments=invoice.payments?.length?invoice.payments:(Number(invoice.amountPaid)>0?[{date:invoice.createdAt,mode:invoice.paymentMethod||'cash',amount:invoice.amountPaid}]:[]);setForm({mode:invoice.invoiceType||'general',billType:invoice.billType||'gst',billToType:invoice.billToType||'customer-account',customer:invoice.customer?._id||'',accountDetails:invoice.accountDetails?.name?invoice.accountDetails:accountFromCustomer(invoice.customer),appointment:invoice.appointment?._id||'',billingPeriod:invoice.billingPeriod||'',items:(invoice.items||[]).map(i=>({item:i.item,description:i.description||'',quantity:i.quantity,unitPrice:i.unitPrice,discount:i.discount||0,hsnSac:i.hsnSac||'998512',unit:i.unit||'NOS'})),payments:savedPayments.map(p=>({date:new Date(p.date||invoice.createdAt).toISOString().slice(0,10),mode:p.mode,amount:p.amount})),discount:invoice.discount||0,taxRate:invoice.taxRate||'',terms:invoice.terms||'',dueDate:invoice.dueDate?new Date(invoice.dueDate).toISOString().slice(0,10):'',shipTo:{name:invoice.shipTo?.name||'',address:invoice.shipTo?.address||''}});setOpen(true);}catch(err){toast.error(err.message);}};

  const openPayment = (row) => {
    setPaymentFor(row);
    setPayment({ date: todayInput(), mode: 'cash', amount: row.balanceDue || 0 });
  };

  const submitPayment = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await put(`/invoices/${paymentFor._id}/payment`, { payment: { ...payment, amount: Number(payment.amount) } });
      toast.success('Payment updated');
      setPaymentFor(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const previewPdf = async (row) => {
    setPdfBusy(true);
    try {
      const [invoiceRes, settingsRes, renderer, invoiceModule] = await Promise.all([
        get(`/invoices/${row._id}`), get('/settings'), import('@react-pdf/renderer'), import('../../components/admin/TaxInvoicePdf'),
      ]);
      const TaxInvoicePdf = invoiceModule.default;
      const blob = await renderer.pdf(<TaxInvoicePdf invoice={invoiceRes.data.invoice} settings={settingsRes.data.settings} />).toBlob();
      const url = URL.createObjectURL(blob);
      setPdfPreview({ url, filename: `${row.invoiceNumber}.pdf` });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPdfBusy(false);
    }
  };
  const closePdfPreview=()=>{if(pdfPreview?.url)URL.revokeObjectURL(pdfPreview.url);setPdfPreview(null);};

  const columns = [
    { key: 'invoiceNumber', header: 'Number', render: (r) => <span className="font-mono text-xs">{r.invoiceNumber}</span> },
    { key: 'customer', header: 'Bill to', render: (r) => r.customer?.name || r.accountDetails?.name || (r.billToType==='cash'?'Cash':'—') },
    { key: 'invoiceType', header: 'Type', render: (r) => <span className="capitalize">{r.billType || r.invoiceType}</span> },
    { key: 'total', header: 'Total', render: (r) => currency(r.total) },
    { key: 'balanceDue', header: 'Balance', render: (r) => currency(r.balanceDue) },
    { key: 'paymentStatus', header: 'Payment', render: (r) => <StatusBadge status={r.paymentStatus} /> },
    {
      key: 'actions',
      header: '',
      className: 'text-right whitespace-nowrap',
      render: (r) => (
        <div className="flex justify-end gap-2">
          <button type="button" className="link" title="View invoice" aria-label={`View ${r.invoiceNumber}`} onClick={() => showInvoice(r)}><Eye className="h-4 w-4" /></button>
          <button type="button" className="link" title="Edit invoice" aria-label={`Edit ${r.invoiceNumber}`} onClick={() => editInvoice(r)}><Pencil className="h-4 w-4" /></button>
          <button type="button" className="link" title={r.payments?.length>=2?'Maximum two payments recorded':'Record payment'} disabled={r.payments?.length>=2} onClick={() => openPayment(r)}>
            <Wallet className="h-4 w-4" />
          </button>
          <button type="button" className="link" title="Preview and download PDF" aria-label={`Preview PDF for ${r.invoiceNumber}`} disabled={pdfBusy} onClick={() => previewPdf(r)}>
            <Download className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  const estimate = form.items.reduce(
    (sum, i) => sum + Number(i.quantity) * Number(i.unitPrice) - (Number(i.discount) || 0),
    0
  );

  return (
    <>
      <PageHeader title="Invoices" description="Appointment-based and general billing.">
        <button type="button" className="btn-primary" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> New Invoice
        </button>
      </PageHeader>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="search"
          className="input sm:max-w-xs"
          placeholder="Search invoice number…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-navy/40" />
          <select className="input sm:w-44" value={filters.paymentStatus || ''} onChange={(e) => updateFilter('paymentStatus', e.target.value || undefined)}>
            <option value="">All payment states</option>
            {PAYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>{titleCase(s)}</option>
            ))}
          </select>
        </div>
        <button type="button" className="btn-ghost" onClick={reload}>
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>

      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

      <DataTable columns={columns} rows={rows} loading={loading} emptyMessage="No invoices found." />
      <Pagination pagination={pagination} onPageChange={setPage} />

      {/* Create invoice */}
      <Modal
        open={open}
        title={editingInvoice ? `Edit Invoice — ${editingInvoice.invoiceNumber}` : 'New Invoice'}
        onClose={() => {setOpen(false);setEditingInvoice(null);}}
        size="lg"
        footer={
          <>
            <button type="button" className="btn-outline" onClick={() => {setOpen(false);setEditingInvoice(null);}}>Cancel</button>
            <button type="submit" form="invoice-form" className="btn-primary" disabled={busy}>
              {busy ? (editingInvoice ? 'Saving…' : 'Creating…') : (editingInvoice ? 'Save changes' : 'Create invoice')}
            </button>
          </>
        }
      >
        <form id="invoice-form" onSubmit={submit} className="max-h-[calc(100dvh-12rem)] space-y-5 overflow-y-auto pr-1 sm:max-h-[calc(100dvh-13rem)]">
          {!editingInvoice&&<div className="flex gap-2">
            {[
              { key: 'general', label: 'General / monthly' },
              { key: 'appointment', label: 'From appointment' },
            ].map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setForm({ ...form, mode: m.key })}
                className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-semibold transition ${
                  form.mode === m.key ? 'border-royal bg-royal/5 text-royal' : 'border-navy/15 text-navy/60'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>}

          {!editingInvoice&&form.mode === 'appointment' ? (
            <div>
              <label className="label" htmlFor="i-appointment">Appointment *</label>
              <select
                id="i-appointment"
                required
                className="input"
                value={form.appointment}
                onChange={(e) => setForm({ ...form, appointment: e.target.value })}
              >
                <option value="">Select appointment</option>
                {appointments.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.appointmentId} — {a.customer?.name||a.booking?.name||'Booking'} ({formatDate(a.date)})
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          {!editingInvoice&&form.mode === 'general'&&<label className="label">Billing period<input className="input" placeholder="e.g. 2026-09" value={form.billingPeriod} onChange={e=>setForm({...form,billingPeriod:e.target.value})}/></label>}
          <section className="space-y-4 rounded-xl border border-navy/10 p-4">
            <div className="grid gap-3 sm:grid-cols-2"><label className="label">Bill type<select className="input" value={form.billType} onChange={e=>setForm({...form,billType:e.target.value,taxRate:e.target.value==='non-gst'?'0':form.taxRate})}><option value="gst">GST bill</option><option value="non-gst">Non-GST bill</option></select></label><label className="label">Bill to<select className="input" value={form.billToType} onChange={e=>setForm({...form,billToType:e.target.value,...(e.target.value==='cash'&&!form.accountDetails.name?{accountDetails:{...form.accountDetails,name:'Cash'}}:{})})}><option value="customer-account">Customer A/c</option><option value="cash">Cash</option></select></label></div>
            {form.billToType==='customer-account'&&<label className="label">Select customer account<select className="input" value={form.customer} onChange={e=>{const customer=customers.find(c=>c._id===e.target.value);setForm({...form,customer:e.target.value,accountDetails:customer?accountFromCustomer(customer):blankAccount()});}}><option value="">Enter account details manually</option>{customers.map(c=><option key={c._id} value={c._id}>{c.name} · {c.phone||c.email||c.customerId}</option>)}</select></label>}
            {form.customer&&form.billToType==='customer-account'&&<div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-950"><b>{form.accountDetails.name}</b><p>{[form.accountDetails.address,form.accountDetails.city,form.accountDetails.state,form.accountDetails.zipCode,form.accountDetails.country].filter(Boolean).join(', ')||'No billing address saved'}</p><p>{form.accountDetails.email} {form.accountDetails.phone&&`· ${form.accountDetails.phone}`}</p><p>{form.accountDetails.gstin&&`GSTIN ${form.accountDetails.gstin}`} {form.accountDetails.panNo&&`· PAN ${form.accountDetails.panNo}`}</p><span className="text-xs text-blue-800">Customer details were fetched and saved on this invoice.</span></div>}
            {(form.billToType==='cash'||!form.customer)&&<div className="grid gap-3 sm:grid-cols-2"><label className="label">Account / bill name{form.billToType==='customer-account'?' *':''}<input required={form.billToType==='customer-account'} className="input" value={form.accountDetails.name} onChange={e=>setForm({...form,accountDetails:{...form.accountDetails,name:e.target.value}})}/></label><label className="label">Trade name<input className="input" value={form.accountDetails.tradeName} onChange={e=>setForm({...form,accountDetails:{...form.accountDetails,tradeName:e.target.value}})}/></label><label className="label sm:col-span-2">Billing address<input className="input" value={form.accountDetails.address} onChange={e=>setForm({...form,accountDetails:{...form.accountDetails,address:e.target.value}})}/></label><label className="label">City<input className="input" value={form.accountDetails.city} onChange={e=>setForm({...form,accountDetails:{...form.accountDetails,city:e.target.value}})}/></label><label className="label">State<input className="input" value={form.accountDetails.state} onChange={e=>setForm({...form,accountDetails:{...form.accountDetails,state:e.target.value}})}/></label><label className="label">PIN code<input inputMode="numeric" className="input" value={form.accountDetails.zipCode} onChange={e=>setForm({...form,accountDetails:{...form.accountDetails,zipCode:e.target.value}})}/></label><label className="label">Country<input className="input" value={form.accountDetails.country} onChange={e=>setForm({...form,accountDetails:{...form.accountDetails,country:e.target.value}})}/></label><label className="label">Email<input type="email" className="input" value={form.accountDetails.email} onChange={e=>setForm({...form,accountDetails:{...form.accountDetails,email:e.target.value}})}/></label><label className="label">Phone<input className="input" value={form.accountDetails.phone} onChange={e=>setForm({...form,accountDetails:{...form.accountDetails,phone:e.target.value}})}/></label><label className="label">PAN<input className="input" value={form.accountDetails.panNo} onChange={e=>setForm({...form,accountDetails:{...form.accountDetails,panNo:e.target.value.toUpperCase()}})}/></label><label className="label">GSTIN<input className="input" value={form.accountDetails.gstin} onChange={e=>setForm({...form,accountDetails:{...form.accountDetails,gstin:e.target.value.toUpperCase()}})}/></label></div>}
          </section>
          <div className="grid gap-3 rounded-xl border border-navy/10 p-3 sm:grid-cols-2"><label className="label">Ship to name<input className="input" value={form.shipTo.name} onChange={e=>setForm({...form,shipTo:{...form.shipTo,name:e.target.value}})} placeholder="Company or recipient"/></label><label className="label sm:col-span-2">Ship to address<textarea className="input" rows="2" value={form.shipTo.address} onChange={e=>setForm({...form,shipTo:{...form.shipTo,address:e.target.value}})} placeholder="Delivery / service location"/></label></div>
          <div><span className="label">Invoice line items</span><div className="space-y-3">{form.items.map((item,index)=><div key={index} className="grid min-w-0 grid-cols-2 gap-3 rounded-xl border border-navy/10 p-3 lg:grid-cols-12">
            <div className="relative col-span-2 min-w-0 lg:col-span-3"><label className="label" htmlFor={`i-item-${index}`}>Service or item *</label><input id={`i-item-${index}`} className="input w-full min-w-0 pr-9" placeholder="Search services or type an item" required value={item.item} onFocus={()=>setActiveService(index)} onChange={e=>{updateItem(index,{item:e.target.value});setActiveService(index);}}/><button type="button" className="absolute right-2 top-7 text-red-600" onClick={()=>setForm({...form,items:form.items.filter((_,i)=>i!==index)})} disabled={form.items.length===1} aria-label="Remove line item"><Trash2 className="h-4 w-4"/></button>{activeService===index&&<div className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border border-navy/15 bg-white p-1 shadow-lg">{services.filter(s=>!item.item||s.title.toLowerCase().includes(item.item.toLowerCase())).map(s=><button type="button" key={s._id} className="block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-mist" onClick={()=>{updateItem(index,{item:s.title,description:item.description||s.shortDescription||s.description||''});setActiveService(null);}}>{s.title}</button>)}</div>}</div>
            <label className="label col-span-1 min-w-0 lg:col-span-1">Qty<input type="number" min="1" className="input w-full min-w-0" value={item.quantity} onChange={e=>updateItem(index,{quantity:e.target.value})}/></label>
            <label className="label col-span-1 min-w-0 lg:col-span-1">Unit price<input type="number" min="0" step="0.01" className="input w-full min-w-0" value={item.unitPrice} onChange={e=>updateItem(index,{unitPrice:e.target.value})}/></label>
            <label className="label col-span-1 min-w-0 lg:col-span-1">Discount<input type="number" min="0" step="0.01" className="input w-full min-w-0" value={item.discount} onChange={e=>updateItem(index,{discount:e.target.value})}/></label>
            <label className="label col-span-1 min-w-0 lg:col-span-2">HSN/SAC<input className="input w-full min-w-0" value={item.hsnSac} onChange={e=>updateItem(index,{hsnSac:e.target.value})}/></label>
            <label className="label col-span-1 min-w-0 lg:col-span-1">Unit<input className="input w-full min-w-0" value={item.unit} onChange={e=>updateItem(index,{unit:e.target.value})}/></label>
            <label className="label col-span-2 min-w-0 lg:col-span-3">Description<input className="input w-full min-w-0" value={item.description} onChange={e=>updateItem(index,{description:e.target.value})}/></label>
          </div>)}</div><button type="button" className="link mt-2 text-sm" onClick={()=>setForm({...form,items:[...form.items,blankItem()]})}><Plus className="inline h-3.5 w-3.5"/> Add item</button></div>
          <div className="grid gap-3 sm:grid-cols-2"><label className="label">Due date<input type="date" className="input" value={form.dueDate} onChange={e=>setForm({...form,dueDate:e.target.value})}/></label><label className="label">Document discount<input type="number" min="0" step="0.01" className="input" value={form.discount||''} onChange={e=>setForm({...form,discount:e.target.value})}/></label><label className="label">Tax rate (%)<input type="number" min="0" max="100" step="0.01" className="input" value={form.taxRate||''} onChange={e=>setForm({...form,taxRate:e.target.value})}/></label><label className="label">Terms<textarea className="input" rows="1" value={form.terms||''} onChange={e=>setForm({...form,terms:e.target.value})}/></label></div>
          <section className="space-y-3 rounded-xl border border-navy/10 p-4"><div className="flex items-center justify-between gap-3"><div><h3 className="font-semibold text-navy">Payment details</h3><p className="text-xs text-navy/50">Add up to two payments. Leave empty if unpaid.</p></div>{form.payments.length<2&&<button type="button" className="btn-outline min-h-10" onClick={()=>setForm({...form,payments:[...form.payments,{date:todayInput(),mode:'cash',amount:''}]})}><Plus className="h-4 w-4"/>Add payment</button>}</div>{form.payments.map((entry,index)=><div key={index} className="grid gap-3 rounded-lg bg-mist p-3 sm:grid-cols-[1fr_1fr_1fr_auto]"><label className="label">Date<input required type="date" className="input" value={entry.date} onChange={e=>setForm({...form,payments:form.payments.map((p,i)=>i===index?{...p,date:e.target.value}:p)})}/></label><label className="label">Mode<select className="input" value={entry.mode} onChange={e=>setForm({...form,payments:form.payments.map((p,i)=>i===index?{...p,mode:e.target.value}:p)})}>{['cash','upi','bank-transfer','cheque','card','other'].map(mode=><option key={mode} value={mode}>{titleCase(mode)}</option>)}</select></label><label className="label">Amount<input required type="number" min="0.01" step="0.01" className="input" value={entry.amount} onChange={e=>setForm({...form,payments:form.payments.map((p,i)=>i===index?{...p,amount:e.target.value}:p)})}/></label><button type="button" className="btn-ghost self-end text-red-600" onClick={()=>setForm({...form,payments:form.payments.filter((_,i)=>i!==index)})}>Remove</button></div>)}</section>
          <p className="text-right text-sm text-navy/60">Estimated subtotal after item discounts: <b className="text-navy">{currency(estimate)}</b> <span className="text-xs"> · Final tax and totals are calculated by server</span></p>
        </form>
      </Modal>

      <Modal open={Boolean(viewInvoice)} title={viewInvoice?`Invoice ${viewInvoice.invoiceNumber}`:'Invoice details'} onClose={()=>setViewInvoice(null)} size="lg" footer={<><button type="button" className="btn-outline" onClick={()=>setViewInvoice(null)}>Close</button>{viewInvoice&&<button type="button" className="btn-outline" onClick={()=>{const row=viewInvoice;setViewInvoice(null);editInvoice(row);}}><Pencil className="h-4 w-4"/>Edit invoice</button>}</>}>
        {viewInvoice&&<div className="max-h-[65dvh] space-y-5 overflow-y-auto pr-1"><div className="grid gap-3 rounded-xl bg-mist p-4 sm:grid-cols-2"><p><span className="text-sm text-navy/55">Bill to</span><br/><b>{viewInvoice.accountDetails?.name||viewInvoice.customer?.name||(viewInvoice.billToType==='cash'?'Cash':'—')}</b><br/><span className="text-xs">{[viewInvoice.accountDetails?.address,viewInvoice.accountDetails?.city,viewInvoice.accountDetails?.state,viewInvoice.accountDetails?.zipCode,viewInvoice.accountDetails?.country].filter(Boolean).join(', ')}</span></p><p><span className="text-sm text-navy/55">Bill type / invoice</span><br/><b className="capitalize">{viewInvoice.billType||viewInvoice.invoiceType} · {viewInvoice.invoiceType}</b></p><p><span className="text-sm text-navy/55">Created</span><br/><b>{formatDate(viewInvoice.createdAt)}</b></p><p><span className="text-sm text-navy/55">Due date</span><br/><b>{viewInvoice.dueDate?formatDate(viewInvoice.dueDate):'—'}</b></p><p><span className="text-sm text-navy/55">Ship to</span><br/><b>{viewInvoice.shipTo?.name||'—'}</b><br/>{viewInvoice.shipTo?.address||'—'}</p>{viewInvoice.appointment&&<p><span className="text-sm text-navy/55">Appointment</span><br/><b>{viewInvoice.appointment.appointmentId||'—'}</b></p>}{viewInvoice.billingPeriod&&<p><span className="text-sm text-navy/55">Billing period</span><br/><b>{viewInvoice.billingPeriod}</b></p>}</div><div className="overflow-x-auto rounded-xl border border-navy/10"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-mist"><tr><th className="p-3">Service / item</th><th className="p-3">HSN/SAC</th><th className="p-3">Qty</th><th className="p-3">Unit</th><th className="p-3">Unit price</th><th className="p-3">Discount</th><th className="p-3 text-right">Amount</th></tr></thead><tbody>{viewInvoice.items?.map((item,i)=><tr key={i} className="border-t border-navy/10"><td className="p-3"><b>{item.item}</b>{item.description&&<div className="text-xs text-navy/55">{item.description}</div>}</td><td className="p-3">{item.hsnSac||'—'}</td><td className="p-3">{item.quantity}</td><td className="p-3">{item.unit||'—'}</td><td className="p-3">{currency(item.unitPrice)}</td><td className="p-3">{currency(item.discount)}</td><td className="p-3 text-right">{currency(item.lineTotal)}</td></tr>)}</tbody></table></div><div className="ml-auto max-w-xs space-y-1 text-right text-sm"><p>Subtotal <b>{currency(viewInvoice.subtotal)}</b></p><p>Discount <b>{currency(viewInvoice.discount+viewInvoice.lineDiscountTotal)}</b></p><p>Tax <b>{currency(viewInvoice.tax)}</b></p><p>Round off <b>{currency(viewInvoice.roundOff||0)}</b></p><p className="border-t pt-2 text-lg">TOTAL AMOUNT <b>{currency(viewInvoice.total)}</b></p>{Number(viewInvoice.amountPaid)>0&&<><p>Amount Paid <b>{currency(viewInvoice.amountPaid)}</b></p><p>Balance / Amount to be Paid <b>{currency(viewInvoice.balanceDue)}</b></p></>}<p className="capitalize">Status: {titleCase(viewInvoice.paymentStatus)}</p></div>{viewInvoice.payments?.length>0&&<section className="rounded-xl border border-navy/10 p-3"><h3 className="mb-2 font-semibold">Payment details</h3>{viewInvoice.payments.map((p,i)=><p key={p._id||i} className="flex justify-between border-t border-navy/5 py-2 text-sm"><span>{formatDate(p.date)} · {titleCase(p.mode)}</span><b>{currency(p.amount)}</b></p>)}</section>}{viewInvoice.terms&&<div><h3 className="font-semibold">Terms</h3><p className="whitespace-pre-wrap text-sm text-navy/70">{viewInvoice.terms}</p></div>}</div>}
      </Modal>

      <Modal open={Boolean(pdfPreview)} title={pdfPreview?`Invoice preview — ${pdfPreview.filename}`:'Invoice preview'} onClose={closePdfPreview} size="lg" footer={pdfPreview&&<><button type="button" className="btn-outline" onClick={closePdfPreview}>Close</button><a className="btn-primary" href={pdfPreview.url} download={pdfPreview.filename}><Download className="h-4 w-4"/>Download PDF</a></>}>
        {pdfPreview&&<iframe title={`PDF preview ${pdfPreview.filename}`} src={pdfPreview.url} className="h-[70dvh] min-h-[360px] w-full rounded-lg border border-navy/10"/>}
      </Modal>

      {/* Payment */}
      <Modal
        open={Boolean(paymentFor)}
        title={paymentFor ? `Record payment — ${paymentFor.invoiceNumber}` : ''}
        onClose={() => setPaymentFor(null)}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-outline" onClick={() => setPaymentFor(null)}>Cancel</button>
            <button type="submit" form="payment-form" className="btn-primary" disabled={busy}>
              {busy ? 'Saving…' : 'Save payment'}
            </button>
          </>
        }
      >
        {paymentFor ? (
          <form id="payment-form" onSubmit={submitPayment} className="space-y-4">
            <div className="flex justify-between text-sm">
              <span className="text-navy/60">Invoice total</span>
              <span className="font-semibold text-navy">{currency(paymentFor.total)}</span>
            </div>
            <div className="flex justify-between text-sm"><span className="text-navy/60">Amount paid</span><b>{currency(paymentFor.amountPaid)}</b></div>
            <div className="flex justify-between text-sm"><span className="text-navy/60">Balance to be paid</span><b>{currency(paymentFor.balanceDue)}</b></div>
            <p className="text-xs text-navy/50">Payment {((paymentFor.payments?.length||0)+1)} of 2</p>
            {(paymentFor.payments||[]).map((row,index)=><div key={row._id||index} className="flex justify-between rounded-lg bg-mist p-2 text-xs"><span>{formatDate(row.date)} · {titleCase(row.mode)}</span><b>{currency(row.amount)}</b></div>)}
            <label className="label">Date<input required type="date" className="input" value={payment.date} onChange={e=>setPayment({...payment,date:e.target.value})}/></label>
            <label className="label">Mode<select className="input" value={payment.mode} onChange={e=>setPayment({...payment,mode:e.target.value})}>{['cash','upi','bank-transfer','cheque','card','other'].map(mode=><option key={mode} value={mode}>{titleCase(mode)}</option>)}</select></label>
            <label className="label">Amount<input required type="number" min="0.01" max={paymentFor.balanceDue} step="0.01" className="input" value={payment.amount} onChange={e=>setPayment({...payment,amount:e.target.value})}/></label>
          </form>
        ) : null}
      </Modal>
    </>
  );
}
