import { useState } from 'react';
import toast from 'react-hot-toast';
import { Download, Eye, Filter, Plus, RefreshCw, FileText, Trash2 } from 'lucide-react';
import PageHeader from '../../components/admin/PageHeader';
import DataTable from '../../components/admin/DataTable';
import Pagination from '../../components/admin/Pagination';
import StatusBadge from '../../components/admin/StatusBadge';
import Modal from '../../components/admin/Modal';
import QuotationEditor from '../../components/admin/QuotationEditor';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import useResource from '../../hooks/useResource';
import { del, fetchPdf, fetchPdfBlob, get, post, put } from '../../lib/api';
import { formatDate } from '../../lib/format';

const STATUSES = ['draft', 'sent', 'accepted', 'rejected', 'expired'];
export default function Quotations() {
  const { rows, pagination, loading, error, page, setPage, search, setSearch, filters, updateFilter, reload } = useResource('/quotations');
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false); const [detail, setDetail] = useState(null); const [content, setContent] = useState('<p></p>'); const [preview, setPreview] = useState(null); const [confirmDelete, setConfirmDelete] = useState(null);
  const submit = async e => { e.preventDefault(); setBusy(true); try { await post('/quotations', { content }); toast.success('Quotation created'); setOpen(false); setContent('<p></p>'); reload(); } catch (err) { toast.error(err.message); } finally { setBusy(false); } };
  const changeStatus = async (row, status) => { try { await put(`/quotations/${row._id}/status`, { status }); toast.success('Status updated'); reload(); } catch (err) { toast.error(err.message); } };
  const viewDetail = async row => { try { const res = await get(`/quotations/${row._id}`); setDetail(res.data.quotation); } catch (err) { toast.error(err.message); } };
  const download = async row => { try { await fetchPdf(`/quotations/${row._id}/pdf`, { download: true }); } catch (err) { toast.error(err.message); } };
  const previewPdf = async row => { try { const blob = await fetchPdfBlob(`/quotations/${row._id}/pdf`); setPreview({ url: URL.createObjectURL(blob), number: row.quotationNumber }); } catch (err) { toast.error(err.message); } };
  const closePreview = () => { if (preview?.url) URL.revokeObjectURL(preview.url); setPreview(null); };
  const removeQuotation = async () => { if (!confirmDelete) return; setBusy(true); try { await del(`/quotations/${confirmDelete._id}`); toast.success('Quotation deleted'); setConfirmDelete(null); reload(); } catch (err) { toast.error(err.message); } finally { setBusy(false); } };
  const columns = [
    { key: 'quotationNumber', header: 'Number', render: r => <span className="font-mono text-xs">{r.quotationNumber}</span> },
    { key: 'customer', header: 'Customer', render: r => r.customer?.name || r.recipientName || 'Custom quotation' },
    { key: 'createdAt', header: 'Created', render: r => formatDate(r.createdAt) },
    { key: 'status', header: 'Status', render: r => <StatusBadge status={r.status} /> },
    { key: 'actions', header: '', className: 'text-right whitespace-nowrap', render: r => <div className="flex justify-end gap-2"><select className="rounded-lg border border-navy/15 px-2 py-1 text-xs" value={r.status} onChange={e => changeStatus(r, e.target.value)} aria-label={`Status for ${r.quotationNumber}`}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select><button type="button" className="link" title="View content" onClick={() => viewDetail(r)}><Eye className="h-4 w-4" /></button><button type="button" className="link" title="Preview PDF" onClick={() => previewPdf(r)}><FileText className="h-4 w-4" /></button><button type="button" className="link" title="Download PDF" onClick={() => download(r)}><Download className="h-4 w-4" /></button><button type="button" className="link text-red-600" title="Delete quotation" onClick={() => setConfirmDelete(r)}><Trash2 className="h-4 w-4" /></button></div> },
  ];
  return <>
    <PageHeader title="Quotations" description="Write and export custom quotations."><button type="button" className="btn-primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> New Quotation</button></PageHeader>
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center"><input type="search" className="input sm:max-w-xs" placeholder="Search quotation number…" value={search} onChange={e => setSearch(e.target.value)} /><div className="flex items-center gap-2"><Filter className="h-4 w-4 text-navy/40" /><select className="input sm:w-40" value={filters.status || ''} onChange={e => updateFilter('status', e.target.value || undefined)}><option value="">All statuses</option>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></div><button type="button" className="btn-ghost" onClick={reload}><RefreshCw className="h-4 w-4" /> Refresh</button></div>
    {error && <p className="mb-3 text-sm text-red-600">{error}</p>}<DataTable columns={columns} rows={rows} loading={loading} emptyMessage="No quotations found." /><Pagination pagination={pagination} onPageChange={setPage} />
    <Modal open={open} title="New Quotation" onClose={() => setOpen(false)} size="xl" footer={<><button type="button" className="btn-outline" onClick={() => setOpen(false)}>Cancel</button><button type="submit" form="quotation-form" className="btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create quotation'}</button></>}><form id="quotation-form" onSubmit={submit}><QuotationEditor value={content} onChange={setContent} /></form></Modal>
    <Modal open={Boolean(detail)} title={detail ? `Quotation ${detail.quotationNumber}` : ''} onClose={() => setDetail(null)} size="xl">{detail && <div className="space-y-3"><div className="flex justify-between"><span className="text-sm text-navy/60">{formatDate(detail.createdAt)}</span><StatusBadge status={detail.status} /></div><QuotationEditor value={detail.content || '<p></p>'} editable={false} /></div>}</Modal>
    <Modal open={Boolean(preview)} title={preview ? `Quotation PDF · ${preview.number}` : 'Quotation PDF preview'} onClose={closePreview} size="xl" footer={preview && <><button type="button" className="btn-outline" onClick={closePreview}>Close</button><a className="btn-primary" href={preview.url} download={`${preview.number}.pdf`}><Download className="h-4 w-4"/>Download PDF</a></>}>{preview && <iframe title={`Quotation ${preview.number} PDF preview`} src={preview.url} className="h-[78dvh] min-h-[480px] w-full rounded-lg border border-navy/10" />}</Modal>
    <ConfirmDialog open={Boolean(confirmDelete)} title="Delete quotation?" message={confirmDelete ? `Delete ${confirmDelete.quotationNumber}? This cannot be undone.` : ''} confirmLabel="Delete quotation" busy={busy} onConfirm={removeQuotation} onClose={() => setConfirmDelete(null)} />
  </>;
}
