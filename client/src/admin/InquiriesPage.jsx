import React, { useState, useEffect, useMemo } from 'react';
import { apiGet, apiPatch, apiDelete } from './api.js';
import { useToast } from './components.jsx';

const SERVICES = [
  'ALL',
  'Logo Design',
  'Brand Identity',
  'Visual Identity',
  'Web Design and Development',
  'Other',
];

const STATUSES = ['ALL', 'New', 'Contacted', 'In Progress', 'Closed'];

export default function InquiriesPage() {
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedInquiry, setSelectedInquiry] = useState(null);

  const { showToast } = useToast();

  const fetchInquiries = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (serviceFilter !== 'ALL') params.append('service', serviceFilter);
      if (statusFilter !== 'ALL') params.append('status', statusFilter);
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);

      const data = await apiGet(`/admin/inquiries?${params.toString()}`);
      setInquiries(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('[Fetch Inquiries Error]:', err);
      showToast('Failed to load inquiries', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInquiries();
  }, [serviceFilter, statusFilter, startDate, endDate]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchInquiries();
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const handleStatusChange = async (id, newStatus) => {
    try {
      const updated = await apiPatch(`/admin/inquiries/${id}/status`, { status: newStatus });
      setInquiries((prev) => prev.map((item) => (item._id === id ? updated : item)));
      if (selectedInquiry?._id === id) {
        setSelectedInquiry(updated);
      }
      showToast('Status updated', 'success');
    } catch (err) {
      console.error('[Update Status Error]:', err);
      showToast('Failed to update status', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this inquiry?')) return;
    try {
      await apiDelete(`/admin/inquiries/${id}`);
      setInquiries((prev) => prev.filter((item) => item._id !== id));
      if (selectedInquiry?._id === id) setSelectedInquiry(null);
      showToast('Inquiry deleted', 'success');
    } catch (err) {
      console.error('[Delete Inquiry Error]:', err);
      showToast('Failed to delete inquiry', 'error');
    }
  };

  // Export to Excel / CSV format (opens natively in Microsoft Excel, Numbers, and Google Sheets)
  const exportToExcel = () => {
    if (!inquiries.length) {
      showToast('No inquiries to export', 'error');
      return;
    }

    const headers = [
      'ID',
      'Date Submitted',
      'Name',
      'Company / Brand',
      'Email',
      'Phone',
      'Service',
      'Budget',
      'Status',
      'Message',
    ];

    const escapeCsv = (val) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const rows = inquiries.map((item) => [
      item._id,
      new Date(item.createdAt).toLocaleString(),
      item.name,
      item.company || '',
      item.email,
      item.phone || '',
      item.service,
      (item.budget || '').replace(/^\$/, '₹'),
      item.status || 'New',
      item.message || '',
    ]);

    const csvContent = [
      headers.map(escapeCsv).join(','),
      ...rows.map((r) => r.map(escapeCsv).join(',')),
    ].join('\r\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Evakee_Inquiries_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast('Exported inquiries successfully', 'success');
  };

  const resetFilters = () => {
    setSearch('');
    setServiceFilter('ALL');
    setStatusFilter('ALL');
    setStartDate('');
    setEndDate('');
  };

  return (
    <div className="adm-inquiries-page">
      <div className="adm-page-header">
        <div className="adm-page-header-info">
          <h1 className="adm-title">Client Inquiries</h1>
          <p className="adm-subtitle">
            Manage inquiries, project briefs, and leads received through the Contact page.
          </p>
        </div>
        <div className="adm-page-header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={exportToExcel}
            disabled={!inquiries.length}
          >
            <span>↓</span> Export Excel (CSV)
          </button>
          <button type="button" className="btn btn-ghost" onClick={fetchInquiries}>
            Refresh
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="adm-card adm-inquiry-filters">
        <div className="adm-filter-form">
          <div className="adm-filter-group search-group">
            <label>Search</label>
            <input
              type="text"
              placeholder="Search name, company, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="adm-input"
            />
          </div>

          <div className="adm-filter-group">
            <label>Service</label>
            <select
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
              className="adm-select"
            >
              {SERVICES.map((s) => (
                <option key={s} value={s}>
                  {s === 'ALL' ? 'All Services' : s}
                </option>
              ))}
            </select>
          </div>

          <div className="adm-filter-group">
            <label>Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="adm-select"
            >
              {STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st === 'ALL' ? 'All Statuses' : st}
                </option>
              ))}
            </select>
          </div>

          <div className="adm-filter-group">
            <label>From Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="adm-input"
            />
          </div>

          <div className="adm-filter-group">
            <label>To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="adm-input"
            />
          </div>

          <div className="adm-filter-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={resetFilters}
              title="Reset all filters"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Content Area: Table + Detail Modal */}
      {loading ? (
        <div className="spinner" style={{ margin: '60px auto' }} />
      ) : inquiries.length === 0 ? (
        <div className="adm-card" style={{ textAlign: 'center', padding: '60px 20px' }}>
          <p style={{ color: 'var(--adm-text-muted)', fontSize: '15px', margin: 0 }}>
            No inquiries match your current filters.
          </p>
        </div>
      ) : (
        <div className="adm-card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Client / Brand</th>
                  <th>Service</th>
                  <th>Budget</th>
                  <th>Contact</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {inquiries.map((inq) => (
                  <tr key={inq._id} onClick={() => setSelectedInquiry(inq)} style={{ cursor: 'pointer' }}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '12px', color: 'var(--adm-text-muted)' }}>
                      {new Date(inq.createdAt).toLocaleDateString()}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{inq.name}</div>
                      {inq.company && (
                        <div style={{ fontSize: '12px', color: 'var(--adm-text-muted)' }}>
                          {inq.company}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="adm-badge">{inq.service}</span>
                    </td>
                    <td style={{ fontWeight: 500 }}>
                      {(inq.budget || '').replace(/^\$/, '₹')}
                    </td>
                    <td style={{ fontSize: '13px' }}>
                      <div>{inq.email}</div>
                      {inq.phone && (
                        <div style={{ fontSize: '12px', color: 'var(--adm-text-muted)' }}>
                          {inq.phone}
                        </div>
                      )}
                    </td>
                    <td>
                      <select
                        className={`adm-status-select status-${(inq.status || 'New').toLowerCase().replace(/\s+/g, '-')}`}
                        value={inq.status || 'New'}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => handleStatusChange(inq._id, e.target.value)}
                      >
                        <option value="New">New</option>
                        <option value="Contacted">Contacted</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Closed">Closed</option>
                      </select>
                    </td>
                    <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setSelectedInquiry(inq)}
                        style={{ marginRight: '6px' }}
                      >
                        View
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(inq._id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Inquiry Detail Modal */}
      {selectedInquiry && (
        <div className="adm-modal-backdrop" onClick={() => setSelectedInquiry(null)}>
          <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <div>
                <h2>{selectedInquiry.name}</h2>
                {selectedInquiry.company && (
                  <p className="adm-modal-sub">{selectedInquiry.company}</p>
                )}
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setSelectedInquiry(null)}
              >
                ✕
              </button>
            </div>

            <div className="adm-modal-body">
              <div className="adm-detail-grid">
                <div>
                  <label>Email</label>
                  <p>
                    <a href={`mailto:${selectedInquiry.email}`} style={{ color: 'var(--accent, #BFD16A)' }}>
                      {selectedInquiry.email}
                    </a>
                  </p>
                </div>
                <div>
                  <label>Phone</label>
                  <p>
                    {selectedInquiry.phone ? (
                      <a href={`tel:${selectedInquiry.phone}`}>{selectedInquiry.phone}</a>
                    ) : (
                      '—'
                    )}
                  </p>
                </div>
                <div>
                  <label>Service Requested</label>
                  <p>{selectedInquiry.service}</p>
                </div>
                <div>
                  <label>Budget</label>
                  <p>{(selectedInquiry.budget || '').replace(/^\$/, '₹')}</p>
                </div>
                <div>
                  <label>Date Received</label>
                  <p>{new Date(selectedInquiry.createdAt).toLocaleString()}</p>
                </div>
                <div>
                  <label>Status</label>
                  <select
                    className="adm-select"
                    style={{ marginTop: '4px' }}
                    value={selectedInquiry.status || 'New'}
                    onChange={(e) => handleStatusChange(selectedInquiry._id, e.target.value)}
                  >
                    <option value="New">New</option>
                    <option value="Contacted">Contacted</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>
              </div>

              <div style={{ marginTop: '20px' }}>
                <label>Message / Scope</label>
                <div className="adm-message-box">
                  {selectedInquiry.message || 'No additional message provided.'}
                </div>
              </div>
            </div>

            <div className="adm-modal-footer">
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => handleDelete(selectedInquiry._id)}
              >
                Delete Inquiry
              </button>
              <a
                href={`mailto:${selectedInquiry.email}?subject=Regarding your project inquiry on Evakee`}
                className="btn btn-primary btn-sm"
              >
                Reply via Email
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

