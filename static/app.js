const $ = (selector) => document.querySelector(selector);
const dialog = $("#employee-dialog");
const form = $("#employee-form");
let employees = [];
let editingId = null;
let toastTimer;

function icons() {
  if (window.lucide) window.lucide.createIcons();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[character]);
}

function notify(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3500);
}

async function request(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(typeof body.detail === "string" ? body.detail : "Something went wrong. Please check your details.");
  }
  return response.status === 204 ? null : response.json();
}

async function loadEmployees() {
  try {
    employees = await request("/api/employees");
    render();
  } catch (error) {
    notify(`Could not load employees: ${error.message}`);
  }
  try {
    const databaseEmployees = await request("/api/database-employees");
    $("#database-count").textContent = databaseEmployees.length;
    $("#database-empty").hidden = databaseEmployees.length !== 0;
    $("#database-rows").innerHTML = databaseEmployees.map((employee) => `<tr><td>${escapeHtml(employee.id ?? "-")}</td><td>${escapeHtml(employee.name ?? "-")}</td><td>${escapeHtml(employee.salary == null ? "-" : new Intl.NumberFormat().format(employee.salary))}</td></tr>`).join("");
  } catch (error) {
    notify(`Could not load existing database employees: ${error.message}`);
  }
}

function render() {
  const departments = [...new Set(employees.map((employee) => employee.department))].sort((a, b) => a.localeCompare(b));
  const departmentFilter = $("#department-filter");
  const previousDepartment = departmentFilter.value;
  departmentFilter.innerHTML = '<option value="">All departments</option>' + departments.map((department) => `<option value="${escapeHtml(department)}">${escapeHtml(department)}</option>`).join("");
  departmentFilter.value = departments.includes(previousDepartment) ? previousDepartment : "";
  const query = $("#search").value.trim().toLowerCase();
  const status = $("#status-filter").value;
  const filtered = employees.filter((employee) => [employee.name, employee.email, employee.job_title, employee.department].some((value) => value.toLowerCase().includes(query)) && (!departmentFilter.value || employee.department === departmentFilter.value) && (!status || employee.status === status));
  $("#total-count").textContent = employees.length;
  $("#nav-count").textContent = employees.length;
  $("#directory-count").textContent = employees.length;
  $("#active-count").textContent = employees.filter((employee) => employee.status === "Active").length;
  $("#leave-count").textContent = employees.filter((employee) => employee.status === "On leave").length;
  $("#department-count").textContent = departments.length;
  $("#results-count").textContent = `Showing ${filtered.length} of ${employees.length} employees`;
  $("#empty").hidden = filtered.length !== 0;
  $("#empty-title").textContent = employees.length ? "No employees found" : "No employees yet";
  $("#empty-description").textContent = employees.length ? "Try adjusting your search or filters." : "Add your first employee to get started.";
  const colors = [["#e6f0e9", "#4b8061"], ["#f8ede7", "#b77f60"], ["#e9eff6", "#6583a4"], ["#f3edf6", "#9875a2"]];
  $("#employee-rows").innerHTML = filtered.map((employee) => {
    const initials = employee.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    const color = colors[employee.id % colors.length];
    const statusClass = employee.status === "On leave" ? "leave" : employee.status === "Inactive" ? "inactive" : "";
    const date = new Date(`${employee.joined_date}T00:00:00`).toLocaleDateString(undefined, {month: "short", day: "numeric", year: "numeric"});
    return `<tr><td><div class="person"><span class="avatar" style="background:${color[0]};color:${color[1]}">${escapeHtml(initials)}</span><div><strong>${escapeHtml(employee.name)}</strong><small>${escapeHtml(employee.email)}</small></div></div></td><td>${escapeHtml(employee.job_title)}</td><td>${escapeHtml(employee.department)}</td><td><span class="badge ${statusClass}">${escapeHtml(employee.status)}</span></td><td>${escapeHtml(date)}</td><td><div class="row-actions"><button type="button" data-action="edit" data-id="${employee.id}" aria-label="Edit ${escapeHtml(employee.name)}" title="Edit employee"><i data-lucide="pencil"></i></button><button type="button" data-action="delete" data-id="${employee.id}" aria-label="Delete ${escapeHtml(employee.name)}" title="Delete employee"><i data-lucide="trash-2"></i></button></div></td></tr>`;
  }).join("");
  icons();
}

function openForm(employee = null) {
  editingId = employee ? employee.id : null;
  form.reset();
  $("#form-error").hidden = true;
  $("#dialog-title").textContent = employee ? "Edit employee" : "Add employee";
  $("#dialog-description").textContent = employee ? "Update this person's details." : "Add a new person to your workspace.";
  $("#save-employee").textContent = employee ? "Save changes" : "Add employee";
  if (employee) {
    for (const field of ["name", "email", "job_title", "department", "status", "joined_date"]) form.elements[field].value = employee[field];
  } else {
    const today = new Date();
    form.elements.joined_date.value = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  dialog.showModal();
}

$("#add-employee").addEventListener("click", () => openForm());
$("#close-dialog").addEventListener("click", () => dialog.close());
$("#cancel-dialog").addEventListener("click", () => dialog.close());
$("#refresh").addEventListener("click", loadEmployees);
$("#search").addEventListener("input", render);
$("#status-filter").addEventListener("change", render);
$("#department-filter").addEventListener("change", render);
document.addEventListener("keydown", (event) => { if (event.key === "/" && !dialog.open && !["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName)) { event.preventDefault(); $("#search").focus(); } });
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = Object.fromEntries(new FormData(form));
  for (const key of ["name", "email", "job_title", "department"]) payload[key] = payload[key].trim();
  const button = $("#save-employee");
  button.disabled = true;
  try {
    await request(editingId === null ? "/api/employees" : `/api/employees/${editingId}`, {method: editingId === null ? "POST" : "PUT", headers: {"Content-Type": "application/json"}, body: JSON.stringify(payload)});
    dialog.close();
    notify(editingId === null ? "Employee added." : "Employee updated.");
    await loadEmployees();
  } catch (error) {
    $("#form-error").textContent = error.message;
    $("#form-error").hidden = false;
  } finally { button.disabled = false; }
});
$("#employee-rows").addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const employee = employees.find((item) => item.id === Number(button.dataset.id));
  if (!employee) return;
  if (button.dataset.action === "edit") return openForm(employee);
  if (!confirm(`Remove ${employee.name} from the employee directory?`)) return;
  try {
    await request(`/api/employees/${employee.id}`, {method: "DELETE"});
    notify("Employee removed.");
    await loadEmployees();
  } catch (error) { notify(error.message); }
});
icons();
loadEmployees();