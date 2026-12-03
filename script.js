'use strict';

/* ---------- Helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const store = {
  get: k => { try { return JSON.parse(localStorage.getItem('shms_' + k)) || []; } catch (e) { return []; } },
  set: (k, v) => { try { localStorage.setItem('shms_' + k, JSON.stringify(v)); } catch (e) { toast('Storage error: ' + e.message, 'danger'); } }
};
const pad = n => String(n).padStart(2, '0');
const pad4 = n => String(n).padStart(4, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayOffset = n => { const x = new Date(); x.setDate(x.getDate() + n); return iso(x); };
const today = () => dayOffset(0);
const uid = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = d => d ? new Date(d + 'T00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
const nm = (ent, id) => (store.get(ent).find(x => x.id === id) || {}).name || '—';
const badge = s => `<span class="badge status-${String(s).toLowerCase()}">${esc(s)}</span>`;
const avatar = (n, photo, cls = '') => photo
  ? `<img src="${esc(photo)}" class="avatar ${cls}" alt="">`
  : `<span class="avatar ${cls}">${esc(String(n).replace(/^Dr\.?\s*/i, '').split(' ').map(w => w[0] || '').slice(0, 2).join('').toUpperCase())}</span>`;
const tableHtml = (heads, rows) => rows.length
  ? `<table class="table table-hover align-middle mb-0"><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`
  : `<div class="empty"><i class="fa-regular fa-folder-open"></i><p class="mb-0">No records found</p></div>`;
const link = (fn, id, t) => `<a href="#" class="fw-semibold text-decoration-none" onclick="${fn}('${id}');return false">${esc(t)}</a>`;
const DEMO_NOTE = 'DEMO DATA — This is sample data for a college project demonstration. It is not a real medical record and contains no medical advice.';
const INACTIVE = ['Cancelled', 'Rejected'];

const SLOTS = [];
for (let h = 9; h < 17; h++) ['00', '30'].forEach(m => {
  if (h === 13) return; // lunch break
  SLOTS.push(`${pad(h > 12 ? h - 12 : h)}:${m} ${h < 12 ? 'AM' : 'PM'}`);
});
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function availDays(s = '') {
  if (/weekend/i.test(s)) return [0, 6];
  if (s.includes(' - ')) {
    const [a, b] = s.split(' - ').map(x => WD.indexOf(x.trim()));
    if (a < 0 || b < 0) return [0, 1, 2, 3, 4, 5, 6];
    const r = []; for (let i = a; i !== (b + 1) % 7; i = (i + 1) % 7) r.push(i); r.push(b); return r;
  }
  return s.split(',').map(x => WD.indexOf(x.trim())).filter(i => i >= 0);
}

const ADMIN = { email: 'admin@hospital.com', pass: 'admin123' };

/* ---------- ID generators ---------- */
const maxNum = (list, key, re) => Math.max(...list.map(x => +((re.exec(x[key] || '') || [0, 0])[1])));
const nextPid = () => 'PAT-' + pad4(Math.max(0, maxNum(store.get('patients'), 'id', /^PAT-(\d+)$/)) + 1);
const nextToken = () => 'TKN-' + (Math.max(1000, maxNum(store.get('appointments'), 'token', /^TKN-(\d+)$/)) + 1);

/* ---------- Demo data + migration ---------- */
function seed() {
  if (!localStorage.getItem('shms_init')) {
    store.set('departments', ['Cardiology', 'Neurology', 'Orthopedics', 'Pediatrics', 'General Medicine', 'Dermatology'].map((name, i) => ({ id: 'd' + (i + 1), name })));
    store.set('doctors', [
      { id: 'dr1', name: 'Dr. Rajesh Sharma', departmentId: 'd1', specialization: 'Interventional Cardiologist', qualification: 'MBBS, MD, DM (Cardiology)', availability: 'Mon - Fri' },
      { id: 'dr2', name: 'Dr. Anita Verma', departmentId: 'd2', specialization: 'Neurologist', qualification: 'MBBS, MD, DM (Neurology)', availability: 'Mon - Sat' },
      { id: 'dr3', name: 'Dr. Suresh Patil', departmentId: 'd3', specialization: 'Orthopedic Surgeon', qualification: 'MBBS, MS (Ortho)', availability: 'Tue, Thu, Sat' },
      { id: 'dr4', name: 'Dr. Meera Iyer', departmentId: 'd4', specialization: 'Child Specialist', qualification: 'MBBS, DCH, MD (Pediatrics)', availability: 'Mon - Sat' },
      { id: 'dr5', name: 'Dr. Vikram Singh', departmentId: 'd5', specialization: 'Physician', qualification: 'MBBS, MD (Medicine)', availability: 'Mon - Fri' },
      { id: 'dr6', name: 'Dr. Neha Gupta', departmentId: 'd6', specialization: 'Dermatologist', qualification: 'MBBS, MD (Dermatology)', availability: 'Mon, Wed, Fri' }
    ]);
    store.set('patients', [
      { id: 'p1', name: 'Amit Kumar', age: 45, gender: 'Male', phone: '9876543210', email: 'amit.kumar@example.com' },
      { id: 'p2', name: 'Priya Mehta', age: 32, gender: 'Female', phone: '9823456781', email: 'priya.mehta@example.com' },
      { id: 'p3', name: 'Rohan Joshi', age: 8, gender: 'Male', phone: '9765432109', email: 'rohan.joshi@example.com' },
      { id: 'p4', name: 'Sunita Devi', age: 60, gender: 'Female', phone: '9988776655', email: 'sunita.devi@example.com' },
      { id: 'p5', name: 'Karan Malhotra', age: 28, gender: 'Male', phone: '9812345670', email: 'karan.m@example.com' },
      { id: 'p6', name: 'Fatima Khan', age: 39, gender: 'Female', phone: '9871203456', email: 'fatima.khan@example.com' }
    ]);
    store.set('appointments', [
      { id: 'a1', patientId: 'p1', departmentId: 'd1', doctorId: 'dr1', date: dayOffset(-3), slot: '10:00 AM', status: 'Completed' },
      { id: 'a2', patientId: 'p2', departmentId: 'd6', doctorId: 'dr6', date: dayOffset(-1), slot: '11:30 AM', status: 'Completed' },
      { id: 'a3', patientId: 'p3', departmentId: 'd4', doctorId: 'dr4', date: dayOffset(0), slot: '09:30 AM', status: 'Approved' },
      { id: 'a4', patientId: 'p4', departmentId: 'd2', doctorId: 'dr2', date: dayOffset(1), slot: '02:00 PM', status: 'Pending' },
      { id: 'a5', patientId: 'p5', departmentId: 'd3', doctorId: 'dr3', date: dayOffset(2), slot: '03:30 PM', status: 'Pending' },
      { id: 'a6', patientId: 'p6', departmentId: 'd5', doctorId: 'dr5', date: dayOffset(-2), slot: '12:00 PM', status: 'Cancelled' },
      { id: 'a7', patientId: 'p2', departmentId: 'd5', doctorId: 'dr5', date: dayOffset(-35), slot: '10:30 AM', status: 'Completed' },
      { id: 'a8', patientId: 'p4', departmentId: 'd1', doctorId: 'dr1', date: dayOffset(-65), slot: '11:00 AM', status: 'Completed' },
      { id: 'a9', patientId: 'p5', departmentId: 'd5', doctorId: 'dr5', date: dayOffset(-95), slot: '09:00 AM', status: 'Completed' }
    ]);
    store.set('records', [
      { id: 'r1', patientId: 'p1', doctorId: 'dr1', date: dayOffset(-3), diagnosis: 'Hypertension', history: 'Family history of heart disease. Smoker for 10 years.', notes: 'BP 150/95. Advised diet changes and follow-up in 2 weeks. (Demo data)', prescriptions: [{ name: 'Sample Medicine A', dosage: '5 mg once daily', duration: '30 days' }] },
      { id: 'r2', patientId: 'p2', doctorId: 'dr6', date: dayOffset(-1), diagnosis: 'Contact Dermatitis', history: 'No known drug allergies.', notes: 'Rash on forearms. Avoid new cosmetics. (Demo data)', prescriptions: [{ name: 'Sample Cream B', dosage: 'Apply twice daily', duration: '7 days' }] },
      { id: 'r3', patientId: 'p1', doctorId: 'dr5', date: dayOffset(-40), diagnosis: 'Viral Fever', history: 'Fever and body ache for 3 days.', notes: 'Rest and fluids advised. Recovered fully. (Demo data)' },
      { id: 'r4', patientId: 'p4', doctorId: 'dr2', date: dayOffset(-20), diagnosis: 'Migraine', history: 'Recurring headaches for 6 months.', notes: 'Keep a headache diary. Review in one month. (Demo data)' }
    ]);
    localStorage.setItem('shms_init', '1');
  }
  migrate();
}

// Upgrades data saved by the earlier version without losing anything
function migrate() {
  if (localStorage.getItem('shms_v2')) return;
  try {
    const pts = store.get('patients'), map = {};
    let n = Math.max(0, maxNum(pts, 'id', /^PAT-(\d+)$/));
    pts.forEach(p => { if (!/^PAT-\d+$/.test(p.id)) map[p.id] = 'PAT-' + pad4(++n); });
    store.set('patients', pts.map((p, i) => ({ ...p, id: map[p.id] || p.id, status: p.status || 'Active', history: p.history || '', createdAt: p.createdAt || dayOffset(-(pts.length - i) * 7) })));
    const apps = store.get('appointments');
    let t = Math.max(1000, maxNum(apps, 'token', /^TKN-(\d+)$/));
    store.set('appointments', apps.map(a => ({ ...a, patientId: map[a.patientId] || a.patientId, token: a.token || 'TKN-' + (++t) })));
    store.set('records', store.get('records').map(r => ({ ...r, patientId: map[r.patientId] || r.patientId, prescriptions: r.prescriptions || [] })));
    store.set('doctors', store.get('doctors').map(d => ({ ...d, photo: d.photo || '' })));
    localStorage.setItem('shms_v2', '1');
  } catch (e) { console.error('Migration error', e); }
}

/* ---------- Theme ---------- */
function applyTheme() {
  const t = localStorage.getItem('shms_theme') || 'light';
  document.documentElement.setAttribute('data-bs-theme', t);
  const i = $('#themeBtn i'); if (i) i.className = 'fa-solid ' + (t === 'dark' ? 'fa-sun' : 'fa-moon');
}
function toggleTheme() {
  localStorage.setItem('shms_theme', document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'light' : 'dark');
  applyTheme();
}

/* ---------- Entity configuration ---------- */
const delBtn = (e, id) => `<button class="btn btn-sm btn-outline-danger" title="Delete" onclick="removeItem('${e}','${id}')"><i class="fa-solid fa-trash"></i></button>`;
const editBtn = (e, id) => `<button class="btn btn-sm btn-outline-primary" title="Edit" onclick="openForm('${e}','${id}')"><i class="fa-solid fa-pen"></i></button>`;
const deptOpts = () => store.get('departments').map(d => [d.id, d.name]);
const apptRec = id => store.get('appointments').find(a => a.id === id) || {};

const CFG = {
  patients: {
    label: 'Patient', genId: nextPid, defaults: () => ({ createdAt: today() }),
    fields: [
      { k: 'name', l: 'Full Name', req: 1 },
      { k: 'age', l: 'Age', type: 'number', req: 1, min: 0, max: 120 },
      { k: 'gender', l: 'Gender', type: 'select', req: 1, opts: () => ['Male', 'Female', 'Other'].map(v => [v, v]) },
      { k: 'phone', l: 'Phone', req: 1, pattern: /^[6-9]\d{9}$/, msg: 'Enter a valid 10-digit mobile number' },
      { k: 'email', l: 'Email', type: 'email', req: 1, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, msg: 'Enter a valid email address' },
      { k: 'status', l: 'Patient Status', type: 'select', req: 1, opts: () => ['Active', 'Inactive', 'Discharged'].map(v => [v, v]) },
      { k: 'history', l: 'Medical History (demo)', type: 'textarea' }
    ],
    heads: ['ID', 'Name', 'Age', 'Gender', 'Phone', 'Email', 'Status'],
    cols: r => [`<small class="text-muted">${esc(r.id)}</small>`, `<span class="d-flex align-items-center gap-2">${avatar(r.name, '', 'avatar-sm')}${link('openPatient', r.id, r.name)}</span>`, r.age, r.gender, esc(r.phone), esc(r.email), badge(r.status || 'Active')],
    search: r => r.name + ' ' + r.id,
    extra: r => !$('#filter-pstatus').value || (r.status || 'Active') === $('#filter-pstatus').value,
    actions: r => `<button class="btn btn-sm btn-outline-secondary" title="View profile" onclick="openPatient('${r.id}')"><i class="fa-solid fa-eye"></i></button> <button class="btn btn-sm btn-outline-secondary" title="Print" onclick="printPatient('${r.id}')"><i class="fa-solid fa-print"></i></button> ${editBtn('patients', r.id)} ${delBtn('patients', r.id)}`,
    csv: r => ({ ID: r.id, Name: r.name, Age: r.age, Gender: r.gender, Phone: r.phone, Email: r.email, Status: r.status, Registered: r.createdAt, History: r.history })
  },
  doctors: {
    label: 'Doctor', prefix: 'DR',
    fields: [
      { k: 'name', l: 'Doctor Name', req: 1 },
      { k: 'photo', l: 'Photo', type: 'photo' },
      { k: 'departmentId', l: 'Department', type: 'select', req: 1, opts: deptOpts },
      { k: 'specialization', l: 'Specialization', req: 1 },
      { k: 'qualification', l: 'Qualification', req: 1 },
      { k: 'availability', l: 'Availability', type: 'select', req: 1, opts: () => ['Mon - Fri', 'Mon - Sat', 'Mon, Wed, Fri', 'Tue, Thu, Sat', 'Weekends Only'].map(v => [v, v]) }
    ],
    heads: ['Name', 'Department', 'Specialization', 'Qualification', 'Availability'],
    cols: r => [`<span class="d-flex align-items-center gap-2">${avatar(r.name, r.photo, 'avatar-sm')}${link('openDoctor', r.id, r.name)}</span>`, esc(nm('departments', r.departmentId)), esc(r.specialization), esc(r.qualification), `<span class="badge bg-success-subtle text-success-emphasis">${esc(r.availability)}</span>`],
    search: r => r.name + ' ' + r.specialization,
    extra: r => !$('#filter-ddept').value || r.departmentId === $('#filter-ddept').value,
    actions: r => `<button class="btn btn-sm btn-outline-secondary" title="Profile" onclick="openDoctor('${r.id}')"><i class="fa-solid fa-eye"></i></button> ${editBtn('doctors', r.id)} ${delBtn('doctors', r.id)}`,
    csv: r => ({ ID: r.id, Name: r.name, Department: nm('departments', r.departmentId), Specialization: r.specialization, Qualification: r.qualification, Availability: r.availability })
  },
  departments: {
    label: 'Department', prefix: 'D',
    fields: [{ k: 'name', l: 'Department Name', req: 1 }],
    heads: ['Department', 'Doctors'],
    cols: r => [`<i class="fa-solid fa-building text-primary me-2"></i>${esc(r.name)}`, store.get('doctors').filter(d => d.departmentId === r.id).length],
    search: r => r.name,
    actions: r => delBtn('departments', r.id),
    validate: (d, id) => store.get('departments').some(x => x.id !== id && x.name.toLowerCase() === d.name.toLowerCase()) ? 'Department already exists' : '',
    csv: r => ({ ID: r.id, Department: r.name })
  },
  appointments: {
    label: 'Appointment', prefix: 'A', defaults: () => ({ status: 'Pending', token: nextToken() }),
    fields: [
      { k: 'patientId', l: 'Patient', type: 'select', req: 1, opts: () => store.get('patients').map(p => [p.id, p.name + ' (' + p.id + ')']) },
      { k: 'departmentId', l: 'Department', type: 'select', req: 1, opts: deptOpts },
      { k: 'doctorId', l: 'Doctor', type: 'select', req: 1, opts: () => store.get('doctors').map(d => [d.id, d.name]) },
      { k: 'date', l: 'Appointment Date', type: 'date', req: 1 },
      { k: 'slot', l: 'Time Slot', type: 'slots', req: 1 }
    ],
    heads: ['Token', 'Patient', 'Doctor', 'Department', 'Date', 'Time', 'Status'],
    cols: r => [`<b class="text-primary">${esc(r.token)}</b>`, esc(nm('patients', r.patientId)), esc(nm('doctors', r.doctorId)), esc(nm('departments', r.departmentId)), fmtDate(r.date), r.slot, badge(r.status)],
    search: r => nm('patients', r.patientId) + ' ' + nm('doctors', r.doctorId) + ' ' + r.token,
    extra: r => (!$('#filter-date').value || r.date === $('#filter-date').value) && (!$('#filter-status').value || r.status === $('#filter-status').value),
    sort: (a, b) => b.date.localeCompare(a.date),
    actions: apptActions,
    onOpen: () => {
      $('#f_date').min = today();
      $('#f_departmentId').addEventListener('change', fillDoctors);
      $('#f_doctorId').addEventListener('change', fillSlots);
      $('#f_date').addEventListener('change', fillSlots);
    },
    validate: (d, id) => {
      const doc = store.get('doctors').find(x => x.id === d.doctorId);
      if (d.date < today()) return 'Date cannot be in the past';
      if (doc && !availDays(doc.availability).includes(new Date(d.date + 'T00:00').getDay())) return `${doc.name} is not available on this day (${doc.availability})`;
      return store.get('appointments').some(a => a.id !== id && !INACTIVE.includes(a.status) && a.doctorId === d.doctorId && a.date === d.date && a.slot === d.slot)
        ? 'This doctor already has an appointment in that time slot' : '';
    },
    csv: r => ({ Token: r.token, Patient: nm('patients', r.patientId), Doctor: nm('doctors', r.doctorId), Department: nm('departments', r.departmentId), Date: r.date, Time: r.slot, Status: r.status })
  },
  reschedule: {
    label: 'Appointment', src: 'appointments',
    fields: [{ k: 'date', l: 'New Date', type: 'date', req: 1 }, { k: 'slot', l: 'New Time Slot', type: 'slots', req: 1 }],
    onOpen: () => { $('#f_date').min = today(); $('#f_date').addEventListener('change', fillSlots); },
    validate: (d, id) => CFG.appointments.validate({ ...apptRec(id), ...d }, id),
    save: (d, id) => {
      const a = apptRec(id);
      store.set('appointments', store.get('appointments').map(x => x.id === id ? { ...x, ...d } : x));
      addNotif(`Appointment ${a.token} rescheduled to ${fmtDate(d.date)}, ${d.slot}`);
      toast('Appointment rescheduled');
    }
  },
  records: {
    label: 'Medical Record', prefix: 'R',
    fields: [
      { k: 'patientId', l: 'Patient', type: 'select', req: 1, opts: () => store.get('patients').map(p => [p.id, p.name + ' (' + p.id + ')']) },
      { k: 'doctorId', l: 'Doctor', type: 'select', req: 1, opts: () => store.get('doctors').map(d => [d.id, d.name]) },
      { k: 'date', l: 'Date of Consultation', type: 'date', req: 1 },
      { k: 'diagnosis', l: 'Diagnosis', req: 1 },
      { k: 'history', l: 'Medical History', type: 'textarea' },
      { k: 'notes', l: 'Consultation Notes', type: 'textarea', req: 1 },
      { k: 'prescriptions', l: 'Prescription Details (entered manually — demo)', type: 'meds' }
    ],
    heads: ['Date', 'Patient', 'Doctor', 'Diagnosis', 'Medicines'],
    cols: r => [fmtDate(r.date), esc(nm('patients', r.patientId)), esc(nm('doctors', r.doctorId)), esc(r.diagnosis), (r.prescriptions || []).length],
    search: r => nm('patients', r.patientId) + ' ' + nm('doctors', r.doctorId) + ' ' + r.diagnosis,
    sort: (a, b) => b.date.localeCompare(a.date),
    actions: r => `<button class="btn btn-sm btn-outline-secondary" title="View" onclick="viewRecord('${r.id}')"><i class="fa-solid fa-eye"></i></button> <button class="btn btn-sm btn-outline-secondary" title="Print" onclick="printRecord('${r.id}')"><i class="fa-solid fa-print"></i></button> ${editBtn('records', r.id)} ${delBtn('records', r.id)}`,
    csv: r => ({ Date: r.date, Patient: nm('patients', r.patientId), Doctor: nm('doctors', r.doctorId), Diagnosis: r.diagnosis, History: r.history, Notes: r.notes, Prescriptions: (r.prescriptions || []).map(m => `${m.name} ${m.dosage} ${m.duration}`).join('; ') })
  }
};

function apptActions(r) {
  const open = r.status === 'Pending' || r.status === 'Approved';
  let h = '';
  if (r.status === 'Pending') h += `<button class="btn btn-sm btn-outline-success" title="Approve" onclick="setStatus('${r.id}','Approved')"><i class="fa-solid fa-check"></i></button> <button class="btn btn-sm btn-outline-danger" title="Reject" onclick="setStatus('${r.id}','Rejected')"><i class="fa-solid fa-circle-xmark"></i></button> `;
  if (r.status === 'Approved') h += `<button class="btn btn-sm btn-outline-primary" title="Mark completed" onclick="setStatus('${r.id}','Completed')"><i class="fa-solid fa-circle-check"></i></button> `;
  if (open) h += `<button class="btn btn-sm btn-outline-info" title="Reschedule" onclick="openForm('reschedule','${r.id}')"><i class="fa-solid fa-calendar-day"></i></button> <button class="btn btn-sm btn-outline-warning" title="Cancel" onclick="setStatus('${r.id}','Cancelled')"><i class="fa-solid fa-ban"></i></button> `;
  return h + `<button class="btn btn-sm btn-outline-secondary" title="Print receipt" onclick="printReceipt('${r.id}')"><i class="fa-solid fa-receipt"></i></button> ${delBtn('appointments', r.id)}`;
}

/* ---------- List rendering ---------- */
function render(entity) {
  const c = CFG[entity];
  if (entity === 'doctors') fillDeptFilter();
  const q = ($('#search-' + entity)?.value || '').trim().toLowerCase();
  const rows = store.get(entity).filter(r => c.search(r).toLowerCase().includes(q) && (!c.extra || c.extra(r)));
  if (c.sort) rows.sort(c.sort);
  $('#table-' + entity).innerHTML = tableHtml([...c.heads, '<span class="float-end">Actions</span>'],
    rows.map(r => `<tr>${c.cols(r).map(v => `<td>${v}</td>`).join('')}<td class="text-end text-nowrap">${c.actions(r)}</td></tr>`));
}
function fillDeptFilter() {
  const s = $('#filter-ddept'), cur = s.value;
  s.innerHTML = '<option value="">All Departments</option>' + deptOpts().map(o => `<option value="${o[0]}" ${o[0] === cur ? 'selected' : ''}>${esc(o[1])}</option>`).join('');
}

/* ---------- Dashboard ---------- */
function renderDashboard() {
  const pts = store.get('patients'), docs = store.get('doctors'), apps = store.get('appointments');
  const cnt = s => apps.filter(a => a.status === s).length;
  const h = new Date().getHours();
  $('#greeting').textContent = (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + ', Admin';
  const cards = [
    ['Total Patients', pts.length, 'fa-user-injured', '#0d6efd'],
    ['Total Doctors', docs.length, 'fa-user-doctor', '#198754'],
    ['Appointments', apps.length, 'fa-calendar-days', '#6f42c1'],
    ['Pending', cnt('Pending'), 'fa-hourglass-half', '#fd7e14'],
    ['Completed', cnt('Completed'), 'fa-circle-check', '#20c997'],
    ['Cancelled', cnt('Cancelled'), 'fa-ban', '#dc3545']
  ];
  $('#statCards').innerHTML = cards.map(([l, v, i, c], n) => `
    <div class="col-6 col-md-4 col-xl-2"><div class="card stat-card" style="animation-delay:${n * 60}ms">
      <div class="stat-icon" style="background:${c}"><i class="fa-solid ${i}"></i></div>
      <div><h3>${v}</h3><small>${l}</small></div></div></div>`).join('');

  // Monthly chart (last 6 months)
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    months.push([d.toLocaleString('en', { month: 'short' }), apps.filter(a => a.date.startsWith(key)).length]);
  }
  const mm = Math.max(1, ...months.map(m => m[1]));
  $('#monthChart').innerHTML = `<div class="cols">${months.map(([l, v]) => `<div class="col-bar"><b>${v}</b><div class="fill" style="height:${v / mm * 75}%"></div><span class="text-muted mt-1">${l}</span></div>`).join('')}</div>`;

  // Status doughnut
  const sts = [['Pending', '#ffc107'], ['Approved', '#0d6efd'], ['Completed', '#198754'], ['Cancelled', '#dc3545'], ['Rejected', '#fd7e14']];
  let acc = 0;
  const stops = apps.length ? sts.map(([s, c]) => { const p = cnt(s) / apps.length * 100, seg = `${c} ${acc}% ${acc + p}%`; acc += p; return seg; }).join(',') : 'var(--soft) 0 100%';
  $('#statusChart').innerHTML = `<div class="donut" data-total="${apps.length}" style="background:conic-gradient(${stops})"></div>
    <div class="legend">${sts.map(([s, c]) => `<span><i style="background:${c}"></i>${s} (${cnt(s)})</span>`).join('')}</div>`;

  // Department stats
  const deps = store.get('departments').map(d => [d.name, apps.filter(a => a.departmentId === d.id).length, docs.filter(x => x.departmentId === d.id).length]);
  const max = Math.max(1, ...deps.map(d => d[1]));
  $('#deptChart').innerHTML = deps.length ? deps.map(([n, v, dc]) => `
    <div class="bar-row"><div class="lbl">${esc(n)}<br><small class="text-muted">${dc} doctor${dc === 1 ? '' : 's'}</small></div>
    <div class="bar-track"><div class="bar-fill" style="width:${v / max * 100}%"></div></div><b>${v}</b></div>`).join('') : '<div class="empty">No departments</div>';

  const regs = [...pts].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 5);
  $('#regTable').innerHTML = tableHtml(['ID', 'Patient', 'Age / Gender', 'Registered'],
    regs.map(p => `<tr><td><small class="text-muted">${esc(p.id)}</small></td><td>${link('openPatient', p.id, p.name)}</td><td>${p.age} / ${p.gender}</td><td>${fmtDate(p.createdAt)}</td></tr>`));
  const recent = [...apps].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  $('#recentTable').innerHTML = tableHtml(['Token', 'Patient', 'Doctor', 'Date', 'Time', 'Status'],
    recent.map(r => `<tr><td><b class="text-primary">${esc(r.token)}</b></td><td>${esc(nm('patients', r.patientId))}</td><td>${esc(nm('doctors', r.doctorId))}</td><td>${fmtDate(r.date)}</td><td>${r.slot}</td><td>${badge(r.status)}</td></tr>`));
}

/* ---------- Profiles ---------- */
const openPatient = id => showPage('patient', id);
const openDoctor = id => showPage('doctor', id);
const medsTable = m => (m && m.length) ? `<div class="table-responsive"><table class="table table-sm mb-2"><thead><tr><th>Medicine</th><th>Dosage</th><th>Duration</th></tr></thead><tbody>${m.map(x => `<tr><td>${esc(x.name)}</td><td>${esc(x.dosage)}</td><td>${esc(x.duration)}</td></tr>`).join('')}</tbody></table></div>` : '';

function recordCard(r) {
  return `<div class="timeline-item"><div class="d-flex justify-content-between flex-wrap"><b>${esc(r.diagnosis)}</b><small class="text-muted">${fmtDate(r.date)}</small></div>
    <small class="text-muted">${esc(nm('doctors', r.doctorId))}</small><p class="mb-2 mt-1">${esc(r.notes)}</p>${medsTable(r.prescriptions)}
    <button class="btn btn-sm btn-outline-secondary" onclick="viewRecord('${r.id}')"><i class="fa-solid fa-eye me-1"></i>View</button>
    <button class="btn btn-sm btn-outline-secondary" onclick="printRecord('${r.id}')"><i class="fa-solid fa-print me-1"></i>Print</button></div>`;
}

function renderPatient(id) {
  const p = store.get('patients').find(x => x.id === id);
  if (!p) return showPage('patients');
  const apps = store.get('appointments').filter(a => a.patientId === id).sort((a, b) => b.date.localeCompare(a.date));
  const recs = store.get('records').filter(r => r.patientId === id).sort((a, b) => b.date.localeCompare(a.date));
  $('#patientProfile').innerHTML = `
    <button class="btn btn-link px-0 mb-2" onclick="showPage('patients')"><i class="fa-solid fa-arrow-left me-1"></i>Back to patients</button>
    <div class="card p-3 p-md-4 mb-3"><div class="d-flex flex-wrap gap-3 align-items-center">
      ${avatar(p.name, '', 'avatar-lg')}
      <div class="flex-grow-1"><h4 class="mb-1">${esc(p.name)}</h4><div class="text-muted">${esc(p.id)} &middot; ${badge(p.status || 'Active')}</div>
        <div class="mt-2 small"><i class="fa-solid fa-cake-candles me-1"></i>${p.age} yrs &middot; ${esc(p.gender)} &nbsp; <i class="fa-solid fa-phone me-1"></i>${esc(p.phone)} &nbsp; <i class="fa-solid fa-envelope me-1"></i>${esc(p.email)} &nbsp; <i class="fa-solid fa-calendar me-1"></i>Registered ${fmtDate(p.createdAt)}</div></div>
      <div class="d-flex gap-2 flex-wrap">
        <button class="btn btn-primary" onclick="openForm('appointments',null,{patientId:'${p.id}'})"><i class="fa-solid fa-calendar-plus me-1"></i>Book</button>
        <button class="btn btn-outline-primary" onclick="openForm('records',null,{patientId:'${p.id}'})"><i class="fa-solid fa-file-circle-plus me-1"></i>Add Record</button>
        <button class="btn btn-outline-secondary" onclick="openForm('patients','${p.id}')"><i class="fa-solid fa-pen me-1"></i>Edit</button>
        <button class="btn btn-outline-secondary" onclick="printPatient('${p.id}')"><i class="fa-solid fa-print me-1"></i>Print</button>
      </div></div></div>
    <div class="row g-3"><div class="col-lg-5"><div class="card p-3 h-100"><h6 class="fw-bold">Medical History <span class="badge bg-warning-subtle text-warning-emphasis">Demo</span></h6><p class="mb-0">${esc(p.history) || '<span class="text-muted">No history recorded.</span>'}</p></div></div>
    <div class="col-lg-7"><div class="card p-3 h-100"><h6 class="fw-bold mb-3">Appointments (${apps.length})</h6><div class="table-responsive">${tableHtml(['Token', 'Doctor', 'Date', 'Time', 'Status', ''],
      apps.map(a => `<tr><td><b class="text-primary">${esc(a.token)}</b></td><td>${esc(nm('doctors', a.doctorId))}</td><td>${fmtDate(a.date)}</td><td>${a.slot}</td><td>${badge(a.status)}</td><td><button class="btn btn-sm btn-outline-secondary" title="Receipt" onclick="printReceipt('${a.id}')"><i class="fa-solid fa-receipt"></i></button></td></tr>`))}</div></div></div></div>
    <div class="card p-3 mt-3"><h6 class="fw-bold mb-3">Consultation Records (${recs.length}) <span class="badge bg-warning-subtle text-warning-emphasis">Demo data</span></h6>${recs.length ? recs.map(recordCard).join('') : '<div class="empty py-3">No records yet</div>'}</div>`;
}

let cal = { y: new Date().getFullYear(), m: new Date().getMonth() };
function calNav(d) { cal.m += d; if (cal.m < 0) { cal.m = 11; cal.y--; } if (cal.m > 11) { cal.m = 0; cal.y++; } renderDoctor(current.id); }
function calendarHtml(doc) {
  const days = availDays(doc.availability);
  const apps = store.get('appointments').filter(a => a.doctorId === doc.id && !INACTIVE.includes(a.status));
  const first = new Date(cal.y, cal.m, 1).getDay(), n = new Date(cal.y, cal.m + 1, 0).getDate();
  let cells = WD.map(d => `<div class="cal-h">${d}</div>`).join('') + '<div></div>'.repeat(first);
  for (let d = 1; d <= n; d++) {
    const date = `${cal.y}-${pad(cal.m + 1)}-${pad(d)}`, av = days.includes(new Date(cal.y, cal.m, d).getDay()), c = apps.filter(a => a.date === date).length;
    cells += `<div class="cal-day ${av ? 'avail' : ''} ${date === today() ? 'today' : ''}" title="${av ? 'Available' : 'Not available'}${c ? ', ' + c + ' booked' : ''}">${d}${c ? `<span class="cal-dot">${c}</span>` : ''}</div>`;
  }
  return `<div class="d-flex justify-content-between align-items-center mb-2"><button class="btn btn-sm btn-light" onclick="calNav(-1)"><i class="fa-solid fa-chevron-left"></i></button><b>${new Date(cal.y, cal.m, 1).toLocaleString('en', { month: 'long', year: 'numeric' })}</b><button class="btn btn-sm btn-light" onclick="calNav(1)"><i class="fa-solid fa-chevron-right"></i></button></div>
    <div class="cal">${cells}</div><div class="small text-muted mt-2"><span class="badge status-completed">Available</span> green days &middot; number = booked appointments</div>`;
}

function renderDoctor(id) {
  const d = store.get('doctors').find(x => x.id === id);
  if (!d) return showPage('doctors');
  const apps = store.get('appointments').filter(a => a.doctorId === id).sort((a, b) => b.date.localeCompare(a.date));
  $('#doctorProfile').innerHTML = `
    <button class="btn btn-link px-0 mb-2" onclick="showPage('doctors')"><i class="fa-solid fa-arrow-left me-1"></i>Back to doctors</button>
    <div class="card p-3 p-md-4 mb-3"><div class="d-flex flex-wrap gap-3 align-items-center">
      ${avatar(d.name, d.photo, 'avatar-lg')}
      <div class="flex-grow-1"><h4 class="mb-1">${esc(d.name)}</h4><div class="text-muted">${esc(d.specialization)} &middot; ${esc(nm('departments', d.departmentId))}</div>
        <div class="mt-2 small"><i class="fa-solid fa-graduation-cap me-1"></i>${esc(d.qualification)} &nbsp; <i class="fa-solid fa-clock me-1"></i>${esc(d.availability)}</div></div>
      <div class="d-flex gap-2"><button class="btn btn-primary" onclick="openForm('appointments',null,{doctorId:'${d.id}',departmentId:'${d.departmentId}'})"><i class="fa-solid fa-calendar-plus me-1"></i>Book</button>
      <button class="btn btn-outline-secondary" onclick="openForm('doctors','${d.id}')"><i class="fa-solid fa-pen me-1"></i>Edit</button></div></div></div>
    <div class="row g-3"><div class="col-lg-5"><div class="card p-3 h-100"><h6 class="fw-bold mb-3">Availability Calendar</h6>${calendarHtml(d)}</div></div>
    <div class="col-lg-7"><div class="card p-3 h-100"><h6 class="fw-bold mb-3">Appointment History (${apps.length})</h6><div class="table-responsive">${tableHtml(['Token', 'Patient', 'Date', 'Time', 'Status'],
      apps.map(a => `<tr><td><b class="text-primary">${esc(a.token)}</b></td><td>${link('openPatient', a.patientId, nm('patients', a.patientId))}</td><td>${fmtDate(a.date)}</td><td>${a.slot}</td><td>${badge(a.status)}</td></tr>`))}</div></div></div></div>`;
}

/* ---------- Navigation ---------- */
const TITLES = { dashboard: 'Dashboard', patients: 'Patient Management', patient: 'Patient Profile', doctors: 'Doctor Management', doctor: 'Doctor Profile', departments: 'Department Management', appointments: 'Appointment Management', records: 'Medical Records' };
const PARENT = { patient: 'patients', doctor: 'doctors' };
let current = { page: 'dashboard' };

function showPage(p, id) {
  current = { page: p, id };
  $$('.page').forEach(s => s.classList.add('d-none'));
  $('#page-' + p).classList.remove('d-none');
  $$('#sidebar .nav-link').forEach(a => a.classList.toggle('active', a.dataset.page === (PARENT[p] || p)));
  $('#pageTitle').textContent = TITLES[p];
  closeMenu();
  renderPage();
  window.scrollTo(0, 0);
}
function renderPage() {
  const { page, id } = current;
  if (page === 'dashboard') renderDashboard();
  else if (page === 'patient') renderPatient(id);
  else if (page === 'doctor') renderDoctor(id);
  else render(page);
}
function refreshAll() { renderPage(); renderNotifs(); }
const closeMenu = () => $('#sidebar').classList.remove('open');

/* ---------- Add / Edit form ---------- */
let editing = null, formModal, viewModal, pendingPhoto = '';

function medRow(m = {}) {
  return `<div class="row g-2 mb-2 med-row"><div class="col-5"><input class="form-control form-control-sm m-name" placeholder="Medicine name" value="${esc(m.name)}"></div><div class="col-3"><input class="form-control form-control-sm m-dose" placeholder="Dosage" value="${esc(m.dosage)}"></div><div class="col-3"><input class="form-control form-control-sm m-dur" placeholder="Duration" value="${esc(m.duration)}"></div><div class="col-1"><button type="button" class="btn btn-sm btn-outline-danger" onclick="this.closest('.med-row').remove()">&times;</button></div></div>`;
}

function fieldHtml(f, v) {
  const id = 'f_' + f.k;
  let inp;
  if (f.type === 'select')
    inp = `<select class="form-select" id="${id}"><option value="">Select...</option>${(f.opts ? f.opts() : []).map(o => `<option value="${esc(o[0])}" ${o[0] === v ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
  else if (f.type === 'textarea') inp = `<textarea class="form-control" rows="3" id="${id}">${esc(v)}</textarea>`;
  else if (f.type === 'slots') inp = `<input type="hidden" id="${id}" value="${esc(v)}"><div class="slot-grid" id="slotGrid"></div>`;
  else if (f.type === 'photo') inp = `<input type="file" accept="image/*" class="form-control" id="${id}"><div class="mt-2" id="photoPrev"></div>`;
  else if (f.type === 'meds') inp = `<div id="${id}">${(v || []).map(medRow).join('')}</div><button type="button" class="btn btn-sm btn-outline-primary" onclick="$('#f_prescriptions').insertAdjacentHTML('beforeend',medRow())"><i class="fa-solid fa-plus me-1"></i>Add Medicine</button>`;
  else inp = `<input class="form-control" type="${f.type || 'text'}" id="${id}" value="${esc(v)}" ${f.min != null ? `min="${f.min}" max="${f.max}"` : ''}>`;
  return `<div class="mb-3"><label class="form-label fw-semibold">${f.l}${f.req ? ' <span class="text-danger">*</span>' : ''}</label>${inp}<div class="invalid-feedback"></div></div>`;
}

function openForm(entity, id, pre) {
  const c = CFG[entity];
  const rec = id ? (store.get(c.src || entity).find(r => r.id === id) || {}) : (pre || {});
  editing = { entity, id, doctorId: rec.doctorId };
  const act = entity === 'reschedule' ? 'Reschedule ' : id ? 'Edit ' : entity === 'appointments' ? 'Book ' : 'Add ';
  $('#modalTitle').textContent = act + c.label;
  $('#formFields').innerHTML = (entity === 'records' ? '<div class="alert alert-warning py-2 small">Demo data only. Enter prescription details manually; nothing is generated automatically.</div>' : '')
    + c.fields.map(f => fieldHtml(f, rec[f.k])).join('');
  pendingPhoto = rec.photo || '';
  const ph = $('#f_photo');
  if (ph) { showPhotoPrev(); ph.addEventListener('change', () => loadPhoto(ph.files[0])); }
  if (c.onOpen) c.onOpen();
  if (entity === 'appointments') fillDoctors();
  if (entity === 'appointments' || entity === 'reschedule') fillSlots();
  formModal.show();
}

function showPhotoPrev() { $('#photoPrev').innerHTML = pendingPhoto ? `<img src="${esc(pendingPhoto)}" class="avatar-img" alt="">` : ''; }
function loadPhoto(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) return toast('Please choose an image file', 'danger');
  const r = new FileReader();
  r.onload = () => {
    const img = new Image();
    img.onload = () => {
      const s = 160, cv = document.createElement('canvas'); cv.width = cv.height = s;
      const k = Math.max(s / img.width, s / img.height), w = img.width * k, h = img.height * k;
      cv.getContext('2d').drawImage(img, (s - w) / 2, (s - h) / 2, w, h);
      pendingPhoto = cv.toDataURL('image/jpeg', .8); showPhotoPrev();
    };
    img.onerror = () => toast('Could not read that image', 'danger');
    img.src = r.result;
  };
  r.readAsDataURL(file);
}

function fillDoctors() {
  const dep = $('#f_departmentId').value, sel = $('#f_doctorId'), cur = sel.value;
  sel.innerHTML = '<option value="">Select...</option>' + store.get('doctors').filter(d => !dep || d.departmentId === dep)
    .map(d => `<option value="${d.id}" ${d.id === cur ? 'selected' : ''}>${esc(d.name)} — ${esc(d.availability)}</option>`).join('');
  fillSlots();
}
function fillSlots() {
  const doc = $('#f_doctorId')?.value || editing.doctorId, date = $('#f_date').value, cur = $('#f_slot');
  const self = editing.entity === 'reschedule' ? editing.id : null;
  const booked = store.get('appointments').filter(a => a.id !== self && a.doctorId === doc && a.date === date && !INACTIVE.includes(a.status)).map(a => a.slot);
  if (booked.includes(cur.value)) cur.value = '';
  $('#slotGrid').innerHTML = SLOTS.map(s => `<button type="button" class="slot ${s === cur.value ? 'active' : ''}" ${booked.includes(s) ? 'disabled title="Already booked"' : ''} onclick="pickSlot(this,'${s}')">${s}</button>`).join('');
}
function pickSlot(b, s) { $('#f_slot').value = s; $$('#slotGrid .slot').forEach(x => x.classList.toggle('active', x === b)); }

function handleSubmit(e) {
  e.preventDefault();
  const { entity, id } = editing, c = CFG[entity];
  let ok = true;
  const data = {};
  c.fields.forEach(f => {
    const el = $('#f_' + f.k);
    let v, m = '';
    if (f.type === 'meds') {
      v = $$('.med-row', el).map(r => ({ name: $('.m-name', r).value.trim(), dosage: $('.m-dose', r).value.trim(), duration: $('.m-dur', r).value.trim() })).filter(x => x.name || x.dosage);
      if (v.some(x => !x.name || !x.dosage)) m = 'Each medicine needs a name and a dosage';
      data[f.k] = v;
    } else if (f.type === 'photo') {
      data[f.k] = pendingPhoto;
    } else {
      v = el.value.trim();
      if (f.req && !v) m = f.type === 'slots' ? 'Please pick a time slot' : 'This field is required';
      else if (v && f.pattern && !f.pattern.test(v)) m = f.msg;
      else if (v && f.type === 'number' && (+v < f.min || +v > f.max)) m = `Enter a value between ${f.min} and ${f.max}`;
      data[f.k] = f.type === 'number' && v !== '' ? +v : v;
    }
    const fb = el.closest('.mb-3').querySelector('.invalid-feedback');
    el.classList.toggle('is-invalid', !!m);
    fb.textContent = m; fb.style.display = m ? 'block' : 'none';
    if (m) ok = false;
  });
  if (!ok) return;
  const err = c.validate ? c.validate(data, id) : '';
  if (err) return toast(err, 'danger');
  try {
    if (c.save) { c.save(data, id); }
    else {
      let list = store.get(entity), newRec = null;
      if (id) list = list.map(r => r.id === id ? { ...r, ...data } : r);
      else { newRec = { id: c.genId ? c.genId() : uid(c.prefix), ...(c.defaults ? c.defaults() : {}), ...data }; list.push(newRec); }
      store.set(entity, list);
      toast(`${c.label} ${id ? 'updated' : 'added'} successfully`);
      addNotif(entity === 'appointments' && newRec ? `Appointment ${newRec.token} booked for ${nm('patients', newRec.patientId)}` : `${c.label} ${id ? 'updated' : 'added'}: ${data.name || data.diagnosis || ''}`);
    }
    formModal.hide();
    refreshAll();
  } catch (ex) { toast('Something went wrong: ' + ex.message, 'danger'); }
}

/* ---------- Actions ---------- */
function removeItem(entity, id) {
  if (entity === 'departments' && store.get('doctors').some(d => d.departmentId === id))
    return toast('Cannot delete: doctors are assigned to this department', 'danger');
  if (!confirm('Are you sure you want to delete this ' + CFG[entity].label.toLowerCase() + '?')) return;
  store.set(entity, store.get(entity).filter(r => r.id !== id));
  const key = entity === 'patients' ? 'patientId' : entity === 'doctors' ? 'doctorId' : null;
  if (key) ['appointments', 'records'].forEach(t => store.set(t, store.get(t).filter(r => r[key] !== id)));
  toast('Deleted successfully', 'warning');
  addNotif(`${CFG[entity].label} deleted`);
  if (current.id === id) return showPage(entity === 'patients' ? 'patients' : 'doctors');
  refreshAll();
}
function setStatus(id, status) {
  const a = apptRec(id);
  store.set('appointments', store.get('appointments').map(x => x.id === id ? { ...x, status } : x));
  toast(`Appointment ${status.toLowerCase()}`);
  addNotif(`Appointment ${a.token} ${status.toLowerCase()} (${nm('patients', a.patientId)})`);
  refreshAll();
}
function clearFilters() { ['search-appointments', 'filter-date', 'filter-status'].forEach(i => $('#' + i).value = ''); render('appointments'); }

function viewRecord(id) {
  const r = store.get('records').find(x => x.id === id);
  if (!r) return;
  $('#viewBody').innerHTML = `<div class="alert alert-warning py-2 small mb-3">${DEMO_NOTE}</div>
    <p class="mb-1"><b>Patient:</b> ${esc(nm('patients', r.patientId))}</p><p class="mb-1"><b>Doctor:</b> ${esc(nm('doctors', r.doctorId))}</p><p class="mb-3"><b>Date:</b> ${fmtDate(r.date)}</p>
    <h6 class="text-primary">Diagnosis</h6><p>${esc(r.diagnosis)}</p>
    <h6 class="text-primary">Medical History</h6><p>${esc(r.history) || '—'}</p>
    <h6 class="text-primary">Consultation Notes</h6><p>${esc(r.notes)}</p>
    <h6 class="text-primary">Prescription Details</h6>${medsTable(r.prescriptions) || '<p class="text-muted">None recorded</p>'}
    <button class="btn btn-outline-secondary btn-sm" onclick="printRecord('${r.id}')"><i class="fa-solid fa-print me-1"></i>Print</button>`;
  viewModal.show();
}

/* ---------- Print & export ---------- */
const PRINT_CSS = 'body{font-family:Segoe UI,Arial,sans-serif;padding:28px;color:#1f2d3d}h1{color:#0a3d91;margin:0}h2{color:#0a3d91;border-bottom:2px solid #0d6efd;padding-bottom:4px;margin-top:22px}table{width:100%;border-collapse:collapse;margin-top:8px}td,th{border:1px solid #cfd8e6;padding:7px;text-align:left;font-size:14px}th{background:#eaf2ff}.demo{background:#fff3cd;border:1px solid #ffe69c;padding:8px;margin:14px 0;font-size:13px}.head{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0d6efd;padding-bottom:10px}.tok{font-size:34px;font-weight:700;color:#0d6efd}';
const docHead = t => `<div class="head"><div><h1>Smart Hospital</h1><small>${t}</small></div><small>Printed: ${new Date().toLocaleString('en-IN')}</small></div><div class="demo">${DEMO_NOTE}</div>`;
const kv = (k, v) => `<tr><th style="width:35%">${k}</th><td>${esc(v)}</td></tr>`;
function printDoc(title, body) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;width:0;height:0;border:0';
  document.body.appendChild(f);
  const d = f.contentDocument;
  d.open(); d.write(`<html><head><title>${esc(title)}</title><style>${PRINT_CSS}</style></head><body>${body}</body></html>`); d.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 1500); }, 300);
}
function printPatient(id) {
  const p = store.get('patients').find(x => x.id === id); if (!p) return;
  const apps = store.get('appointments').filter(a => a.patientId === id), recs = store.get('records').filter(r => r.patientId === id);
  printDoc('Patient ' + p.id, docHead('Patient Details') + `<h2>${esc(p.name)} (${esc(p.id)})</h2><table>${kv('Age', p.age)}${kv('Gender', p.gender)}${kv('Phone', p.phone)}${kv('Email', p.email)}${kv('Status', p.status)}${kv('Registered', fmtDate(p.createdAt))}${kv('Medical History', p.history || '—')}</table>
    <h2>Appointments</h2><table><tr><th>Token</th><th>Doctor</th><th>Date</th><th>Time</th><th>Status</th></tr>${apps.map(a => `<tr><td>${esc(a.token)}</td><td>${esc(nm('doctors', a.doctorId))}</td><td>${fmtDate(a.date)}</td><td>${a.slot}</td><td>${esc(a.status)}</td></tr>`).join('') || '<tr><td colspan="5">None</td></tr>'}</table>
    <h2>Consultation Records</h2><table><tr><th>Date</th><th>Doctor</th><th>Diagnosis</th></tr>${recs.map(r => `<tr><td>${fmtDate(r.date)}</td><td>${esc(nm('doctors', r.doctorId))}</td><td>${esc(r.diagnosis)}</td></tr>`).join('') || '<tr><td colspan="3">None</td></tr>'}</table>`);
}
function printReceipt(id) {
  const a = apptRec(id); if (!a.id) return;
  printDoc('Receipt ' + a.token, docHead('Appointment Receipt') + `<div style="text-align:center;margin:18px 0">Token Number<div class="tok">${esc(a.token)}</div></div><table>${kv('Patient', nm('patients', a.patientId) + ' (' + a.patientId + ')')}${kv('Doctor', nm('doctors', a.doctorId))}${kv('Department', nm('departments', a.departmentId))}${kv('Date', fmtDate(a.date))}${kv('Time Slot', a.slot)}${kv('Status', a.status)}</table><p style="margin-top:20px;font-size:13px">Please arrive 15 minutes before your slot and carry this receipt.</p>`);
}
function printRecord(id) {
  const r = store.get('records').find(x => x.id === id); if (!r) return;
  printDoc('Medical Record', docHead('Medical Record') + `<table>${kv('Patient', nm('patients', r.patientId) + ' (' + r.patientId + ')')}${kv('Doctor', nm('doctors', r.doctorId))}${kv('Consultation Date', fmtDate(r.date))}${kv('Diagnosis', r.diagnosis)}${kv('Medical History', r.history || '—')}${kv('Consultation Notes', r.notes)}</table>
    <h2>Prescription Details</h2>${(r.prescriptions || []).length ? `<table><tr><th>Medicine</th><th>Dosage</th><th>Duration</th></tr>${r.prescriptions.map(m => `<tr><td>${esc(m.name)}</td><td>${esc(m.dosage)}</td><td>${esc(m.duration)}</td></tr>`).join('')}</table>` : '<p>None recorded.</p>'}`);
}
function download(name, type, data) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
function exportCSV(entity) {
  const rows = store.get(entity).map(CFG[entity].csv);
  if (!rows.length) return toast('Nothing to export', 'warning');
  const q = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const h = Object.keys(rows[0]);
  download(entity + '.csv', 'text/csv', [h.map(q).join(','), ...rows.map(r => h.map(k => q(r[k])).join(','))].join('\n'));
  toast('Exported ' + entity + '.csv');
}
function exportBackup() {
  const o = {};
  ['patients', 'doctors', 'departments', 'appointments', 'records', 'notifications'].forEach(k => o[k] = store.get(k));
  download('smart-hospital-backup.json', 'application/json', JSON.stringify(o, null, 2));
  toast('Backup exported');
}
function resetDemo() {
  if (!confirm('This erases ALL current data and restores the demo data. Continue?')) return;
  Object.keys(localStorage).filter(k => k.startsWith('shms_') && k !== 'shms_theme').forEach(k => localStorage.removeItem(k));
  seed(); showPage('dashboard'); renderNotifs(); toast('Demo data restored');
}

/* ---------- Notifications & reminders ---------- */
function addNotif(msg) {
  const list = store.get('notifications');
  list.unshift({ id: uid('n'), msg, time: Date.now(), read: false });
  store.set('notifications', list.slice(0, 30));
}
function reminders() {
  const t = today(), tm = dayOffset(1);
  return store.get('appointments').filter(a => ['Pending', 'Approved'].includes(a.status) && (a.date === t || a.date === tm))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(a => `${a.date === t ? 'Today' : 'Tomorrow'}, ${a.slot}: ${nm('patients', a.patientId)} with ${nm('doctors', a.doctorId)}`);
}
function renderNotifs() {
  const rem = reminders(), acts = store.get('notifications'), pend = store.get('appointments').filter(a => a.status === 'Pending').length;
  const unread = acts.filter(n => !n.read).length;
  const b = $('#notifBadge'), total = rem.length + unread + (pend ? 1 : 0);
  b.textContent = total; b.classList.toggle('d-none', !total);
  $('#notifList').innerHTML =
    (pend ? `<div class="notif-item unread"><i class="fa-solid fa-hourglass-half text-warning me-2"></i>${pend} appointment(s) awaiting approval</div>` : '') +
    rem.map(m => `<div class="notif-item unread"><i class="fa-solid fa-bell text-primary me-2"></i><b>Reminder</b> — ${esc(m)}</div>`).join('') +
    acts.map(n => `<div class="notif-item ${n.read ? '' : 'unread'}">${esc(n.msg)}<br><small class="text-muted">${ago(n.time)}</small></div>`).join('') ||
    '<div class="empty py-4">No notifications</div>';
}
function markNotifsRead() { store.set('notifications', store.get('notifications').map(n => ({ ...n, read: true }))); renderNotifs(); }
function clearNotifs() { store.set('notifications', []); renderNotifs(); }

/* ---------- Global search ---------- */
function globalSearch(raw) {
  const q = raw.trim().toLowerCase(), box = $('#gsResults');
  if (q.length < 2) return box.classList.add('d-none');
  const has = s => String(s).toLowerCase().includes(q);
  const groups = [
    ['Patients', 'fa-user-injured', store.get('patients').filter(p => has(p.name) || has(p.id) || has(p.phone)).slice(0, 5).map(p => [`gsGo('patient','${p.id}')`, `${p.name} <small class="text-muted">${p.id}</small>`])],
    ['Doctors', 'fa-user-doctor', store.get('doctors').filter(d => has(d.name) || has(d.specialization)).slice(0, 5).map(d => [`gsGo('doctor','${d.id}')`, `${d.name} <small class="text-muted">${d.specialization}</small>`])],
    ['Appointments', 'fa-calendar-check', store.get('appointments').filter(a => has(a.token) || has(nm('patients', a.patientId)) || has(nm('doctors', a.doctorId))).slice(0, 5).map(a => [`gsGo('appointment','${a.token}')`, `${a.token} <small class="text-muted">${nm('patients', a.patientId)} · ${fmtDate(a.date)}</small>`])],
    ['Records', 'fa-file-medical', store.get('records').filter(r => has(r.diagnosis) || has(nm('patients', r.patientId))).slice(0, 5).map(r => [`gsGo('record','${r.id}')`, `${r.diagnosis} <small class="text-muted">${nm('patients', r.patientId)}</small>`])]
  ].filter(g => g[2].length);
  box.innerHTML = groups.length ? groups.map(([t, i, items]) => `<div class="gs-group">${t}</div>${items.map(([fn, label]) => `<a class="gs-item" onclick="${fn}"><i class="fa-solid ${i} text-primary me-2"></i>${esc(label).replace(/&lt;(\/?)small( class=&quot;text-muted&quot;)?&gt;/g, (m, s) => s ? '</small>' : '<small class="text-muted">')}</a>`).join('')}`).join('')
    : '<div class="p-3 text-muted">No results found</div>';
  box.classList.remove('d-none');
}
function gsGo(type, id) {
  $('#gsResults').classList.add('d-none'); $('#globalSearch').value = '';
  if (type === 'patient') openPatient(id);
  else if (type === 'doctor') openDoctor(id);
  else if (type === 'record') viewRecord(id);
  else { showPage('appointments'); $('#search-appointments').value = id; render('appointments'); }
}

/* ---------- Toast ---------- */
function toast(msg, type = 'success') {
  const el = document.createElement('div');
  el.className = `toast align-items-center text-bg-${type} border-0`;
  el.innerHTML = `<div class="d-flex"><div class="toast-body">${esc(msg)}</div><button class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>`;
  $('#toasts').appendChild(el);
  new bootstrap.Toast(el, { delay: 2800 }).show();
  el.addEventListener('hidden.bs.toast', () => el.remove());
}

/* ---------- Auth ---------- */
function showApp() {
  $('#loginPage').classList.add('d-none');
  $('#app').classList.remove('d-none');
  showPage('dashboard');
  renderNotifs();
  const rem = reminders();
  if (rem.length) setTimeout(() => toast(`Reminder: ${rem.length} upcoming appointment(s) today/tomorrow`, 'primary'), 600);
}
function handleLogin(e) {
  e.preventDefault();
  const email = $('#loginEmail').value.trim(), pass = $('#loginPass').value, err = $('#loginError');
  let msg = '';
  if (!email || !pass) msg = 'Please enter both email and password';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) msg = 'Enter a valid email address';
  else if (email.toLowerCase() !== ADMIN.email || pass !== ADMIN.pass) msg = 'Invalid email or password';
  err.textContent = msg; err.classList.toggle('d-none', !msg);
  if (msg) return;
  sessionStorage.setItem('shms_auth', '1');
  showApp();
  toast('Welcome back, Admin!');
}
function logout() {
  sessionStorage.removeItem('shms_auth');
  $('#app').classList.add('d-none');
  $('#loginPage').classList.remove('d-none');
  $('#loginForm').reset();
}

/* ---------- Init ---------- */
applyTheme();
document.addEventListener('DOMContentLoaded', () => {
  seed();
  applyTheme();
  formModal = new bootstrap.Modal('#formModal');
  viewModal = new bootstrap.Modal('#viewModal');
  $('#loginForm').addEventListener('submit', handleLogin);
  $('#modalForm').addEventListener('submit', handleSubmit);
  $('#logoutBtn').addEventListener('click', logout);
  $('#logoutLink').addEventListener('click', e => { e.preventDefault(); logout(); });
  $('#themeBtn').addEventListener('click', toggleTheme);
  $('#globalSearch').addEventListener('input', e => globalSearch(e.target.value));
  document.addEventListener('click', e => { if (!e.target.closest('.gs-wrap')) $('#gsResults').classList.add('d-none'); });
  if (localStorage.getItem('shms_collapsed') === '1') document.body.classList.add('collapsed');
  $('#menuBtn').addEventListener('click', () => {
    if (window.innerWidth < 992) $('#sidebar').classList.toggle('open');
    else { document.body.classList.toggle('collapsed'); localStorage.setItem('shms_collapsed', document.body.classList.contains('collapsed') ? '1' : '0'); }
  });
  $('#overlay').addEventListener('click', closeMenu);
  $$('#sidebar .nav-link').forEach(a => a.addEventListener('click', e => { e.preventDefault(); showPage(a.dataset.page); }));
  if (sessionStorage.getItem('shms_auth')) showApp();
});