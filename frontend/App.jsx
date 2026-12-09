import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Asterisk, Building2, ChevronDown, ChevronRight, ChevronsUpDown, Coffee, Layers2, Pencil, Plus, RefreshCw, Search, SlidersHorizontal, Trash2, UserCheck, UsersRound, X } from "lucide-react";

async function request(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(typeof body.detail === "string" ? body.detail : "Something went wrong. Please check your details.");
  }
  return response.status === 204 ? null : response.json();
}

function EmployeeDialog({ employee, onClose, onSave }) {
  const dialog = useRef(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { dialog.current.showModal(); }, []);
  const today = new Date();
  const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  async function submit(event) {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(event.currentTarget));
    for (const key of ["name", "email", "job_title", "department"]) payload[key] = payload[key].trim();
    setSaving(true);
    setError("");
    try { await onSave(employee?.id, payload); } catch (failure) { setError(failure.message); setSaving(false); }
  }

  return <dialog ref={dialog} onClose={onClose} aria-labelledby="dialog-title"><form onSubmit={submit}>
    <div className="dialog-header"><div><div className="eyebrow"><span /> PEOPLE DIRECTORY</div><h2 id="dialog-title">{employee ? "Edit employee" : "Add employee"}</h2><p>{employee ? "Update this person's details." : "Add a new person to your workspace."}</p></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close" title="Close"><X /></button></div>
    <div className="form-grid">
      <label>Full name<input name="name" required maxLength="120" placeholder="e.g. Alex Morgan" defaultValue={employee?.name ?? ""} /></label>
      <label>Email address<input name="email" type="email" required maxLength="255" placeholder="alex@company.com" defaultValue={employee?.email ?? ""} /></label>
      <label>Job title<input name="job_title" required maxLength="120" placeholder="e.g. Product designer" defaultValue={employee?.job_title ?? ""} /></label>
      <label>Department<input name="department" required maxLength="100" placeholder="e.g. Design" defaultValue={employee?.department ?? ""} /></label>
      <label>Status<select name="status" defaultValue={employee?.status ?? "Active"}><option>Active</option><option>On leave</option><option>Inactive</option></select></label>
      <label>Date joined<input name="joined_date" type="date" required defaultValue={employee?.joined_date ?? localDate} /></label>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="dialog-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button type="submit" className="button primary" disabled={saving}>{employee ? "Save changes" : "Add employee"}</button></div>
  </form></dialog>;
}

function Stat({ icon: Icon, tone, label, value, description }) {
  return <div className="stat"><div className={`stat-icon ${tone}`}><Icon /></div><div><span>{label}</span><strong>{value}</strong><small>{description}</small></div></div>;
}

function App() {
  const [employees, setEmployees] = useState([]);
  const [databaseEmployees, setDatabaseEmployees] = useState([]);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [status, setStatus] = useState("");
  const [dialog, setDialog] = useState(null);
  const [message, setMessage] = useState("");
  const [directoryLoaded, setDirectoryLoaded] = useState(false);
  const [databaseLoaded, setDatabaseLoaded] = useState(false);

  async function loadEmployees() {
    await Promise.all([
      request("/api/employees").then((records) => { setEmployees(records); setDirectoryLoaded(true); }).catch((error) => setMessage(`Could not load employees: ${error.message}`)),
      request("/api/database-employees").then((records) => { setDatabaseEmployees(records); setDatabaseLoaded(true); }).catch((error) => setMessage(`Could not load existing database employees: ${error.message}`)),
    ]);
  }

  useEffect(() => { loadEmployees(); }, []);
  useEffect(() => { if (!message) return; const timer = setTimeout(() => setMessage(""), 3500); return () => clearTimeout(timer); }, [message]);

  async function saveEmployee(id, payload) {
    await request(id == null ? "/api/employees" : `/api/employees/${id}`, { method: id == null ? "POST" : "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    setDialog(null);
    setMessage(id == null ? "Employee added." : "Employee updated.");
    await loadEmployees();
  }

  async function deleteEmployee(employee) {
    if (!window.confirm(`Remove ${employee.name} from the employee directory?`)) return;
    try { await request(`/api/employees/${employee.id}`, { method: "DELETE" }); setMessage("Employee removed."); await loadEmployees(); }
    catch (error) { setMessage(error.message); }
  }

  const departments = [...new Set(employees.map((employee) => employee.department))].sort((first, second) => first.localeCompare(second));
  const filtered = employees.filter((employee) => [employee.name, employee.email, employee.job_title, employee.department].some((value) => value.toLowerCase().includes(search.trim().toLowerCase())) && (!department || employee.department === department) && (!status || employee.status === status));
  const colors = [["#e6f0e9", "#4b8061"], ["#f8ede7", "#b77f60"], ["#e9eff6", "#6583a4"], ["#f3edf6", "#9875a2"]];

  return <div className="app-shell">
    <aside className="sidebar"><a className="brand" href="/" aria-label="People home"><span className="brand-mark"><Asterisk /></span><span>people<span className="brand-dot">.</span></span></a><div className="workspace-label">WORKSPACE</div><nav aria-label="Main navigation"><a className="nav-item active" href="/" aria-current="page"><UsersRound /> Employees <span className="nav-count">{employees.length}</span></a></nav><div className="sidebar-bottom"><div className="workspace-icon"><Building2 /></div><div><strong>People workspace</strong><small>Employee management</small></div><ChevronsUpDown className="workspace-chevron" /></div></aside>
    <main className="main"><header className="topbar"><div className="breadcrumb">Workspace <ChevronRight /> <strong>Employees</strong></div><div className="topbar-right"><span className="online-dot" /> PEOPLE OPERATIONS <span className="profile">P</span></div></header><div className="content">
      <div className="page-heading"><div><div className="eyebrow"><span /> YOUR WORKSPACE</div><h1>Employees</h1><p>All your people, in one place.</p></div><button className="button primary" onClick={() => setDialog({})}><Plus /> Add employee</button></div>
      <section className="stats" aria-label="Employee overview"><Stat icon={UsersRound} tone="dark" label="Total employees" value={employees.length} description="People in your workspace" /><Stat icon={UserCheck} tone="green" label="Active employees" value={employees.filter((employee) => employee.status === "Active").length} description="Currently on the team" /><Stat icon={Coffee} tone="orange" label="On leave" value={employees.filter((employee) => employee.status === "On leave").length} description="Taking time away" /><Stat icon={Layers2} tone="blue" label="Departments" value={departments.length} description="Across your organization" /></section>
      <section className="directory"><div className="directory-heading"><div><h2>Employee directory <span>{employees.length}</span></h2><p>Manage and view your team members.</p></div><button className="icon-button" onClick={loadEmployees} title="Refresh employees" aria-label="Refresh employees"><RefreshCw /></button></div>
        <div className="toolbar"><label className="search"><Search /><input type="search" placeholder="Search by name, email or role..." aria-label="Search employees" value={search} onChange={(event) => setSearch(event.target.value)} /></label><div className="filters"><label className="select-wrap"><SlidersHorizontal /><select aria-label="Filter by department" value={department} onChange={(event) => setDepartment(event.target.value)}><option value="">All departments</option>{departments.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown /></label><label className="select-wrap"><select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option>Active</option><option>On leave</option><option>Inactive</option></select><ChevronDown /></label></div></div>
        <div className="table-scroll"><table><thead><tr><th>EMPLOYEE</th><th>JOB TITLE</th><th>DEPARTMENT</th><th>STATUS</th><th>DATE JOINED</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{filtered.map((employee) => {
          const initials = employee.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
          const color = colors[employee.id % colors.length];
          const statusClass = employee.status === "On leave" ? "leave" : employee.status === "Inactive" ? "inactive" : "";
          const date = new Date(`${employee.joined_date}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
          return <tr key={employee.id}><td><div className="person"><span className="avatar" style={{ background: color[0], color: color[1] }}>{initials}</span><div><strong>{employee.name}</strong><small>{employee.email}</small></div></div></td><td>{employee.job_title}</td><td>{employee.department}</td><td><span className={`badge ${statusClass}`}>{employee.status}</span></td><td>{date}</td><td><div className="row-actions"><button type="button" onClick={() => setDialog(employee)} aria-label={`Edit ${employee.name}`} title="Edit employee"><Pencil /></button><button type="button" onClick={() => deleteEmployee(employee)} aria-label={`Delete ${employee.name}`} title="Delete employee"><Trash2 /></button></div></td></tr>;
        })}</tbody></table>{directoryLoaded && filtered.length === 0 && <div className="empty"><div className="empty-icon"><UsersRound /></div><strong>{employees.length ? "No employees found" : "No employees yet"}</strong><p>{employees.length ? "Try adjusting your search or filters." : "Add your first employee to get started."}</p></div>}</div><div className="table-footer"><span>Showing {filtered.length} of {employees.length} employees</span><span>YOUR PEOPLE, ALL TOGETHER</span></div>
      </section>
      <section className="directory" style={{ marginTop: 24 }}><div className="directory-heading"><div><h2>Existing database employees <span>{databaseEmployees.length}</span></h2><p>Read-only records from the EMPLOYEE table.</p></div></div><div className="table-scroll"><table><thead><tr><th>EMPLOYEE ID</th><th>NAME</th><th>SALARY</th></tr></thead><tbody>{databaseEmployees.map((employee, index) => <tr key={index}><td>{employee.id ?? "-"}</td><td>{employee.name ?? "-"}</td><td>{employee.salary == null ? "-" : new Intl.NumberFormat().format(employee.salary)}</td></tr>)}</tbody></table>{databaseLoaded && databaseEmployees.length === 0 && <div className="empty"><strong>No database employees found</strong></div>}</div></section>
      <div className="page-footer"><span>People workspace <span className="footer-dot">&bull;</span> Employee management</span><span>Made for better workdays.</span></div>
    </div></main>
    {dialog && <EmployeeDialog employee={dialog.id == null ? null : dialog} onClose={() => setDialog(null)} onSave={saveEmployee} />}
    {message && <div className="toast" role="status">{message}</div>}
  </div>;
}

createRoot(document.getElementById("root")).render(<App />);