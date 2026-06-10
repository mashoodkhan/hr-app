import React, { useState, useEffect, useCallback } from 'react';

const API = import.meta.env.VITE_API_URL || '';

const COLORS = ['#6366f1','#8b5cf6','#ec4899','#f59e0b','#10b981','#3b82f6','#ef4444','#14b8a6','#f97316','#a855f7'];

/* ── helpers ──────────────────────────────────────────────────────────────── */
const fmt = n => n ? `₹${Number(n).toLocaleString('en-IN')}` : '—';
const initials = e => `${e.first_name?.[0] || ''}${e.last_name?.[0] || ''}`.toUpperCase();

async function apiFetch(path, opts = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

/* ── CSS ──────────────────────────────────────────────────────────────────── */
const css = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Inter', sans-serif; background: #0f1117; color: #e2e8f0; min-height: 100vh; }
  :root {
    --bg: #0f1117; --surface: #1a1d2e; --surface2: #242740;
    --border: #2d3154; --accent: #6366f1; --accent2: #8b5cf6;
    --text: #e2e8f0; --muted: #8892b0; --success: #10b981; --danger: #ef4444;
  }
  .app { display: flex; flex-direction: column; min-height: 100vh; }
  /* Nav */
  nav { background: var(--surface); border-bottom: 1px solid var(--border); padding: 0 2rem; height: 60px; display: flex; align-items: center; justify-content: space-between; position: sticky; top: 0; z-index: 100; }
  .nav-brand { font-size: 1.25rem; font-weight: 700; background: linear-gradient(135deg, var(--accent), var(--accent2)); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
  .nav-tabs { display: flex; gap: 0.25rem; }
  .nav-tab { background: none; border: none; color: var(--muted); padding: 0.4rem 1rem; border-radius: 6px; cursor: pointer; font-size: 0.875rem; font-weight: 500; transition: all 0.15s; }
  .nav-tab:hover { color: var(--text); background: var(--surface2); }
  .nav-tab.active { color: var(--accent); background: rgba(99,102,241,0.12); }
  /* Main */
  main { flex: 1; padding: 2rem; max-width: 1400px; margin: 0 auto; width: 100%; }
  /* Stats */
  .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; margin-bottom: 2rem; }
  .stat-card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 1.25rem 1.5rem; }
  .stat-label { font-size: 0.75rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 0.5rem; }
  .stat-value { font-size: 2rem; font-weight: 700; }
  .stat-value.accent { color: var(--accent); }
  .stat-value.success { color: var(--success); }
  .stat-value.purple { color: var(--accent2); }
  /* Toolbar */
  .toolbar { display: flex; gap: 1rem; margin-bottom: 1.5rem; align-items: center; flex-wrap: wrap; }
  .search-box { flex: 1; min-width: 220px; position: relative; }
  .search-box input { width: 100%; background: var(--surface); border: 1px solid var(--border); color: var(--text); padding: 0.6rem 1rem 0.6rem 2.5rem; border-radius: 8px; font-size: 0.875rem; outline: none; transition: border-color 0.15s; }
  .search-box input:focus { border-color: var(--accent); }
  .search-box::before { content: '🔍'; position: absolute; left: 0.75rem; top: 50%; transform: translateY(-50%); font-size: 0.8rem; }
  select { background: var(--surface); border: 1px solid var(--border); color: var(--text); padding: 0.6rem 1rem; border-radius: 8px; font-size: 0.875rem; outline: none; cursor: pointer; }
  select:focus { border-color: var(--accent); }
  .btn { padding: 0.6rem 1.25rem; border-radius: 8px; border: none; font-size: 0.875rem; font-weight: 600; cursor: pointer; transition: all 0.15s; display: inline-flex; align-items: center; gap: 0.4rem; }
  .btn-primary { background: var(--accent); color: #fff; }
  .btn-primary:hover { background: #5558e3; }
  .btn-danger { background: transparent; border: 1px solid var(--danger); color: var(--danger); }
  .btn-danger:hover { background: var(--danger); color: #fff; }
  .btn-ghost { background: transparent; border: 1px solid var(--border); color: var(--muted); }
  .btn-ghost:hover { border-color: var(--accent); color: var(--accent); }
  .btn-sm { padding: 0.35rem 0.75rem; font-size: 0.75rem; }
  /* Employee grid */
  .emp-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1rem; }
  .emp-card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 1.5rem; transition: border-color 0.15s, transform 0.15s; cursor: pointer; position: relative; }
  .emp-card:hover { border-color: var(--accent); transform: translateY(-2px); }
  .emp-card-header { display: flex; align-items: center; gap: 1rem; margin-bottom: 1rem; }
  .avatar { width: 48px; height: 48px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 1rem; color: #fff; flex-shrink: 0; }
  .emp-name { font-weight: 600; font-size: 1rem; margin-bottom: 0.2rem; }
  .emp-role { font-size: 0.8rem; color: var(--muted); }
  .emp-dept { display: inline-block; background: rgba(99,102,241,0.15); color: var(--accent); border-radius: 20px; padding: 0.2rem 0.65rem; font-size: 0.72rem; font-weight: 600; margin-bottom: 0.75rem; }
  .emp-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; font-size: 0.78rem; }
  .emp-meta-item { color: var(--muted); }
  .emp-meta-item span { color: var(--text); font-weight: 500; }
  .status-badge { display: inline-flex; align-items: center; gap: 0.3rem; padding: 0.2rem 0.6rem; border-radius: 20px; font-size: 0.72rem; font-weight: 600; position: absolute; top: 1rem; right: 1rem; }
  .status-active { background: rgba(16,185,129,0.15); color: var(--success); }
  .status-inactive { background: rgba(239,68,68,0.15); color: var(--danger); }
  .status-onleave { background: rgba(245,158,11,0.15); color: #f59e0b; }
  /* Dept grid */
  .dept-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 1rem; }
  .dept-card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 1.5rem; }
  .dept-name { font-size: 1.1rem; font-weight: 700; margin-bottom: 0.75rem; }
  .dept-stats { display: flex; gap: 1.5rem; }
  .dept-stat { font-size: 0.8rem; color: var(--muted); }
  .dept-stat strong { display: block; font-size: 1.25rem; font-weight: 700; color: var(--text); }
  /* Modal */
  .overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.7); z-index: 200; display: flex; align-items: center; justify-content: center; padding: 1rem; }
  .modal { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; width: 100%; max-width: 560px; max-height: 90vh; overflow-y: auto; padding: 2rem; }
  .modal-title { font-size: 1.25rem; font-weight: 700; margin-bottom: 1.5rem; }
  .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
  .form-field { display: flex; flex-direction: column; gap: 0.4rem; }
  .form-field.full { grid-column: 1 / -1; }
  label { font-size: 0.8rem; color: var(--muted); font-weight: 500; }
  input, textarea, select.form-select { background: var(--surface2); border: 1px solid var(--border); color: var(--text); padding: 0.6rem 0.875rem; border-radius: 8px; font-size: 0.875rem; width: 100%; outline: none; font-family: inherit; }
  input:focus, textarea:focus, select.form-select:focus { border-color: var(--accent); }
  .form-actions { display: flex; gap: 0.75rem; justify-content: flex-end; margin-top: 1.5rem; }
  /* Detail panel */
  .detail-panel { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; padding: 2rem; }
  .detail-header { display: flex; align-items: center; gap: 1.5rem; margin-bottom: 2rem; padding-bottom: 1.5rem; border-bottom: 1px solid var(--border); }
  .avatar-lg { width: 80px; height: 80px; font-size: 1.75rem; }
  .detail-name { font-size: 1.5rem; font-weight: 700; }
  .detail-role { color: var(--muted); margin-top: 0.25rem; }
  .detail-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.25rem; }
  .detail-item label { font-size: 0.75rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; }
  .detail-item .val { font-size: 0.95rem; font-weight: 600; margin-top: 0.3rem; }
  /* Empty */
  .empty { text-align: center; padding: 4rem 2rem; color: var(--muted); }
  .empty-icon { font-size: 3rem; margin-bottom: 1rem; }
  /* Toast */
  .toast { position: fixed; bottom: 2rem; right: 2rem; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 1rem 1.5rem; font-size: 0.875rem; z-index: 300; box-shadow: 0 8px 32px rgba(0,0,0,0.4); animation: slideIn 0.2s ease; }
  .toast.success { border-color: var(--success); color: var(--success); }
  .toast.error { border-color: var(--danger); color: var(--danger); }
  @keyframes slideIn { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
  /* Loading */
  .spinner { width: 32px; height: 32px; border: 3px solid var(--border); border-top-color: var(--accent); border-radius: 50%; animation: spin 0.7s linear infinite; margin: 4rem auto; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .emp-card-actions { display: flex; gap: 0.5rem; margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--border); }
  @media (max-width: 768px) {
    .stats { grid-template-columns: repeat(2,1fr); }
    .form-grid { grid-template-columns: 1fr; }
    .detail-grid { grid-template-columns: 1fr 1fr; }
  }
`;

/* ── Toast ────────────────────────────────────────────────────────────────── */
function Toast({ msg, type, onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 3000); return () => clearTimeout(t); }, [onClose]);
  return <div className={`toast ${type}`}>{type === 'success' ? '✅' : '❌'} {msg}</div>;
}

/* ── Employee Form Modal ──────────────────────────────────────────────────── */
function EmpModal({ emp, departments, onSave, onClose }) {
  const blank = { first_name:'', last_name:'', email:'', phone:'', role:'', department_id:'', salary:'', start_date:'', status:'active' };
  const [form, setForm] = useState(emp ? { ...emp, department_id: emp.department_id || '' } : blank);
  const [saving, setSaving] = useState(false);

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    if (!form.first_name || !form.last_name || !form.email) return alert('Name and email are required');
    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } finally { setSaving(false); }
  };

  return (
    <div className="overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-title">{emp ? 'Edit Employee' : 'Add Employee'}</div>
        <div className="form-grid">
          <div className="form-field"><label>First Name*</label><input value={form.first_name} onChange={set('first_name')} /></div>
          <div className="form-field"><label>Last Name*</label><input value={form.last_name} onChange={set('last_name')} /></div>
          <div className="form-field full"><label>Email*</label><input type="email" value={form.email} onChange={set('email')} /></div>
          <div className="form-field"><label>Phone</label><input value={form.phone || ''} onChange={set('phone')} /></div>
          <div className="form-field"><label>Role</label><input value={form.role || ''} onChange={set('role')} /></div>
          <div className="form-field">
            <label>Department</label>
            <select className="form-select" value={form.department_id} onChange={set('department_id')}>
              <option value="">— Select —</option>
              {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div className="form-field"><label>Salary (₹)</label><input type="number" value={form.salary || ''} onChange={set('salary')} /></div>
          <div className="form-field"><label>Start Date</label><input type="date" value={form.start_date?.split('T')[0] || ''} onChange={set('start_date')} /></div>
          <div className="form-field">
            <label>Status</label>
            <select className="form-select" value={form.status} onChange={set('status')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="onleave">On Leave</option>
            </select>
          </div>
        </div>
        <div className="form-actions">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </div>
    </div>
  );
}

/* ── Employee Card ────────────────────────────────────────────────────────── */
function EmpCard({ emp, onEdit, onDelete, onClick }) {
  const statusClass = { active: 'status-active', inactive: 'status-inactive', onleave: 'status-onleave' }[emp.status] || 'status-active';
  return (
    <div className="emp-card" onClick={onClick}>
      <span className={`status-badge ${statusClass}`}>● {emp.status}</span>
      <div className="emp-card-header">
        <div className="avatar" style={{ background: emp.avatar_color || '#6366f1' }}>{initials(emp)}</div>
        <div>
          <div className="emp-name">{emp.first_name} {emp.last_name}</div>
          <div className="emp-role">{emp.role || '—'}</div>
        </div>
      </div>
      {emp.department_name && <div className="emp-dept">{emp.department_name}</div>}
      <div className="emp-meta">
        <div className="emp-meta-item">Salary<br/><span>{fmt(emp.salary)}</span></div>
        <div className="emp-meta-item">Since<br/><span>{emp.start_date ? new Date(emp.start_date).getFullYear() : '—'}</span></div>
        <div className="emp-meta-item" style={{gridColumn:'1/-1'}}>Email<br/><span style={{wordBreak:'break-all'}}>{emp.email}</span></div>
      </div>
      <div className="emp-card-actions" onClick={e => e.stopPropagation()}>
        <button className="btn btn-ghost btn-sm" onClick={() => onEdit(emp)}>✏️ Edit</button>
        <button className="btn btn-danger btn-sm" onClick={() => onDelete(emp.id)}>🗑 Delete</button>
      </div>
    </div>
  );
}

/* ── Employee Detail ──────────────────────────────────────────────────────── */
function EmpDetail({ emp, onEdit, onBack }) {
  if (!emp) return null;
  const statusClass = { active: 'status-active', inactive: 'status-inactive', onleave: 'status-onleave' }[emp.status] || 'status-active';
  return (
    <div className="detail-panel">
      <div style={{ marginBottom:'1rem' }}>
        <button className="btn btn-ghost btn-sm" onClick={onBack}>← Back</button>
      </div>
      <div className="detail-header">
        <div className="avatar avatar-lg" style={{ background: emp.avatar_color || '#6366f1' }}>{initials(emp)}</div>
        <div style={{ flex: 1 }}>
          <div className="detail-name">{emp.first_name} {emp.last_name}</div>
          <div className="detail-role">{emp.role || '—'}</div>
          {emp.department_name && <div className="emp-dept" style={{marginTop:'0.5rem'}}>{emp.department_name}</div>}
        </div>
        <span className={`status-badge ${statusClass}`}>● {emp.status}</span>
        <button className="btn btn-primary btn-sm" onClick={() => onEdit(emp)}>✏️ Edit</button>
      </div>
      <div className="detail-grid">
        <div className="detail-item"><label>Email</label><div className="val">{emp.email}</div></div>
        <div className="detail-item"><label>Phone</label><div className="val">{emp.phone || '—'}</div></div>
        <div className="detail-item"><label>Salary</label><div className="val">{fmt(emp.salary)}</div></div>
        <div className="detail-item"><label>Start Date</label><div className="val">{emp.start_date ? new Date(emp.start_date).toLocaleDateString('en-IN') : '—'}</div></div>
        <div className="detail-item"><label>Department</label><div className="val">{emp.department_name || '—'}</div></div>
        <div className="detail-item"><label>Employee ID</label><div className="val">#EMP{String(emp.id).padStart(4,'0')}</div></div>
      </div>
    </div>
  );
}

/* ── Departments Tab ──────────────────────────────────────────────────────── */
function DepartmentsTab({ departments, reload }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', budget: '' });
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!form.name) return;
    setSaving(true);
    try {
      await apiFetch('/api/departments', { method: 'POST', body: JSON.stringify(form) });
      setForm({ name: '', budget: '' });
      setShowForm(false);
      reload();
    } finally { setSaving(false); }
  };

  return (
    <div>
      <div className="toolbar">
        <h2 style={{ flex: 1, fontSize: '1.1rem', fontWeight: 700 }}>Departments ({departments.length})</h2>
        <button className="btn btn-primary" onClick={() => setShowForm(true)}>+ Add Department</button>
      </div>
      {showForm && (
        <div className="overlay" onClick={e => e.target === e.currentTarget && setShowForm(false)}>
          <div className="modal" style={{ maxWidth: '400px' }}>
            <div className="modal-title">New Department</div>
            <div className="form-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="form-field"><label>Name*</label><input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
              <div className="form-field"><label>Annual Budget (₹)</label><input type="number" value={form.budget} onChange={e => setForm(f => ({ ...f, budget: e.target.value }))} /></div>
            </div>
            <div className="form-actions">
              <button className="btn btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={submit} disabled={saving}>{saving ? 'Saving…' : 'Create'}</button>
            </div>
          </div>
        </div>
      )}
      <div className="dept-grid">
        {departments.map(d => (
          <div key={d.id} className="dept-card">
            <div className="dept-name">{d.name}</div>
            <div className="dept-stats">
              <div className="dept-stat"><strong>{d.employee_count}</strong>Employees</div>
              <div className="dept-stat"><strong>{fmt(d.budget)}</strong>Budget</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── App ──────────────────────────────────────────────────────────────────── */
export default function App() {
  const [tab, setTab] = useState('employees');
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterDept, setFilterDept] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [modal, setModal] = useState(null);   // null | 'add' | emp object
  const [selected, setSelected] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => setToast({ msg, type });

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [emps, depts, st] = await Promise.all([
        apiFetch('/api/employees'),
        apiFetch('/api/departments'),
        apiFetch('/api/stats'),
      ]);
      setEmployees(emps);
      setDepartments(depts);
      setStats(st);
    } catch (e) { showToast(e.message, 'error'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const filtered = employees.filter(e => {
    const q = search.toLowerCase();
    const matchSearch = !q || `${e.first_name} ${e.last_name} ${e.email} ${e.role}`.toLowerCase().includes(q);
    const matchDept = !filterDept || String(e.department_id) === filterDept;
    const matchStatus = !filterStatus || e.status === filterStatus;
    return matchSearch && matchDept && matchStatus;
  });

  const saveEmployee = async (form) => {
    if (form.id) {
      await apiFetch(`/api/employees/${form.id}`, { method: 'PUT', body: JSON.stringify(form) });
      showToast('Employee updated');
    } else {
      await apiFetch('/api/employees', { method: 'POST', body: JSON.stringify(form) });
      showToast('Employee added');
    }
    await loadAll();
    setSelected(null);
  };

  const deleteEmployee = async (id) => {
    if (!confirm('Delete this employee?')) return;
    await apiFetch(`/api/employees/${id}`, { method: 'DELETE' });
    showToast('Employee deleted');
    await loadAll();
    setSelected(null);
  };

  return (
    <>
      <style>{css}</style>
      <div className="app">
        <nav>
          <span className="nav-brand">⚡ HRCore</span>
          <div className="nav-tabs">
            {['employees','departments'].map(t => (
              <button key={t} className={`nav-tab${tab === t ? ' active' : ''}`} onClick={() => { setTab(t); setSelected(null); }}>
                {t === 'employees' ? '👥 Employees' : '🏢 Departments'}
              </button>
            ))}
          </div>
        </nav>

        <main>
          {/* Stats */}
          {stats && (
            <div className="stats">
              <div className="stat-card"><div className="stat-label">Total Employees</div><div className="stat-value accent">{stats.total_employees}</div></div>
              <div className="stat-card"><div className="stat-label">Active</div><div className="stat-value success">{stats.active_employees}</div></div>
              <div className="stat-card"><div className="stat-label">Departments</div><div className="stat-value purple">{stats.total_departments}</div></div>
              <div className="stat-card"><div className="stat-label">Avg Salary</div><div className="stat-value" style={{fontSize:'1.4rem'}}>{fmt(stats.avg_salary)}</div></div>
            </div>
          )}

          {tab === 'employees' && (
            selected ? (
              <EmpDetail emp={selected} onEdit={e => setModal(e)} onBack={() => setSelected(null)} />
            ) : (
              <>
                <div className="toolbar">
                  <div className="search-box">
                    <input placeholder="Search name, role, email…" value={search} onChange={e => setSearch(e.target.value)} />
                  </div>
                  <select value={filterDept} onChange={e => setFilterDept(e.target.value)}>
                    <option value="">All Depts</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                  <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
                    <option value="">All Status</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="onleave">On Leave</option>
                  </select>
                  <button className="btn btn-primary" onClick={() => setModal('add')}>+ Add Employee</button>
                </div>
                {loading ? <div className="spinner" /> : filtered.length === 0 ? (
                  <div className="empty"><div className="empty-icon">🔍</div><p>No employees found</p></div>
                ) : (
                  <div className="emp-grid">
                    {filtered.map(e => (
                      <EmpCard key={e.id} emp={e}
                        onEdit={emp => setModal(emp)}
                        onDelete={deleteEmployee}
                        onClick={() => setSelected(e)} />
                    ))}
                  </div>
                )}
              </>
            )
          )}

          {tab === 'departments' && (
            <DepartmentsTab departments={departments} reload={loadAll} />
          )}
        </main>

        {modal && (
          <EmpModal
            emp={modal === 'add' ? null : modal}
            departments={departments}
            onSave={saveEmployee}
            onClose={() => setModal(null)}
          />
        )}

        {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      </div>
    </>
  );
}
