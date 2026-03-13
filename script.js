/**
 * نظام إدارة مرضى السكري
 * Diabetes Patient Management System - Main Script
 * Version: 1.0
 */

// ============================================================
// DATA LAYER - localStorage management
// ============================================================

const DB = {
  /**
   * Get all patients from localStorage
   */
  getPatients() {
    try {
      return JSON.parse(localStorage.getItem('dm_patients') || '[]');
    } catch { return []; }
  },

  /**
   * Save all patients to localStorage
   */
  savePatients(patients) {
    localStorage.setItem('dm_patients', JSON.stringify(patients));
  },

  /**
   * Get a single patient by ID
   */
  getPatient(id) {
    return this.getPatients().find(p => p.id === id) || null;
  },

  /**
   * Add or update a patient
   */
  savePatient(patient) {
    const patients = this.getPatients();
    const idx = patients.findIndex(p => p.id === patient.id);
    if (idx >= 0) {
      patients[idx] = patient;
    } else {
      patients.push(patient);
    }
    this.savePatients(patients);
  },

  /**
   * Delete a patient by ID
   */
  deletePatient(id) {
    const patients = this.getPatients().filter(p => p.id !== id);
    this.savePatients(patients);
  },

  /**
   * Generate a unique ID
   */
  newId() {
    return 'pt_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
  }
};

// ============================================================
// ANALYSIS ENGINE
// ============================================================

const Analysis = {
  /**
   * Classify patient status based on HbA1c tests
   * Returns: { status, statusLabel, statusClass, change, changeText, latest, previous }
   */
  analyze(patient) {
    const tests = (patient.tests || []).slice().sort((a, b) => new Date(a.date) - new Date(b.date));

    if (!tests.length) {
      return { status: 'new', statusLabel: 'جديد', statusClass: 'badge-new', change: null, changeText: 'لا توجد تحاليل', latest: null, previous: null };
    }

    const latest = tests[tests.length - 1];
    const previous = tests.length > 1 ? tests[tests.length - 2] : null;

    if (!previous) {
      return {
        status: 'new', statusLabel: 'جديد - قياس أول', statusClass: 'badge-new',
        change: null, changeText: 'القياس الأول', latest, previous: null
      };
    }

    const diff = parseFloat(latest.hba1c) - parseFloat(previous.hba1c);
    const pct = ((diff / parseFloat(previous.hba1c)) * 100).toFixed(1);
    const absDiff = Math.abs(diff).toFixed(2);

    let status, statusLabel, statusClass;

    if (diff <= -0.5) {
      status = 'improved_big';
      statusLabel = 'تحسن كبير';
      statusClass = 'badge-improved-big';
    } else if (diff < 0) {
      status = 'improved_small';
      statusLabel = 'تحسن بسيط';
      statusClass = 'badge-improved-small';
    } else if (diff === 0) {
      status = 'stable';
      statusLabel = 'ثابت';
      statusClass = 'badge-stable';
    } else {
      status = 'worsened';
      statusLabel = 'تدهور';
      statusClass = 'badge-worsened';
    }

    const direction = diff < 0 ? 'انخفض' : diff > 0 ? 'ارتفع' : 'ثابت';
    const changeText = diff !== 0
      ? `${direction} بمقدار ${absDiff}% (${Math.abs(pct)}%)`
      : 'لا تغيير';

    return { status, statusLabel, statusClass, change: diff, changeText, pct, latest, previous };
  },

  /**
   * Get HbA1c color class based on value
   */
  hba1cClass(val) {
    const v = parseFloat(val);
    if (v < 7) return 'hba1c-good';
    if (v < 8) return 'hba1c-warning';
    return 'hba1c-danger';
  },

  /**
   * Get HbA1c label
   */
  hba1cLabel(val) {
    const v = parseFloat(val);
    if (v < 7) return 'ضمن المستهدف';
    if (v < 7.5) return 'مقبول';
    if (v < 8) return 'تحت المراقبة';
    if (v < 9) return 'مرتفع';
    return 'مرتفع جداً';
  },

  /**
   * Generate personalized Arabic recommendations
   */
  getRecommendations(patient, analysisResult) {
    const recs = [];
    const latest = analysisResult.latest;

    if (!latest) {
      recs.push('يرجى إضافة أول قياس HbA1c للمريض.');
      return recs;
    }

    const hba1c = parseFloat(latest.hba1c);
    const fasting = parseFloat(latest.fasting || 0);
    const postprandial = parseFloat(latest.postprandial || 0);
    const { status } = analysisResult;

    // HbA1c-based recommendations
    if (hba1c >= 9) {
      recs.push('يجب مراجعة خطة العلاج فوراً مع الطبيب المعالج نظراً لارتفاع HbA1c الشديد.');
      recs.push('التقيد الصارم بالنظام الغذائي وتقليل الكربوهيدرات البسيطة بشكل جذري.');
    } else if (hba1c >= 8) {
      recs.push('ضبط جرعة الأدوية أو الأنسولين وفق تعليمات الطبيب المعالج.');
      recs.push('زيادة مراقبة سكر الدم المنزلية إلى 3-4 مرات يومياً.');
    } else if (hba1c >= 7) {
      recs.push('الحفاظ على النظام الغذائي الحالي مع تحسينات بسيطة.');
      recs.push('الاستمرار في ممارسة الرياضة المعتدلة لا تقل عن 150 دقيقة أسبوعياً.');
    } else {
      recs.push('الحفاظ على مستوى التحكم الممتاز في سكر الدم.');
      recs.push('الاستمرار بنفس النظام الغذائي وبرنامج التمارين الحالي.');
    }

    // Status-based recommendations
    if (status === 'worsened') {
      recs.push('⚠️ مراجعة عوامل الارتفاع: الالتزام بالدواء، النظام الغذائي، والنشاط البدني.');
      recs.push('جدولة موعد عاجل مع الطبيب المعالج لمراجعة خطة العلاج.');
    } else if (status === 'improved_big' || status === 'improved_small') {
      recs.push('الاستمرار بنفس النهج الذي أدى للتحسن والالتزام به.');
      recs.push('مواصلة المتابعة الدورية كل 3 أشهر.');
    }

    // Fasting glucose recommendations
    if (fasting > 130) {
      recs.push('سكر الصيام مرتفع، يُنصح بمراجعة وجبة المساء وجرعة الدواء المسائية.');
    } else if (fasting > 100) {
      recs.push('سكر الصيام في الحد المقبول، متابعة الالتزام بالدواء قبل النوم إن وُجد.');
    }

    // Postprandial recommendations
    if (postprandial > 180) {
      recs.push('سكر ما بعد الأكل مرتفع، تقليل حجم وجبات الكربوهيدرات والحلويات.');
    }

    // Treatment-based recommendations
    const treatment = (patient.treatment || '').toLowerCase();
    if (treatment.includes('أنسولين') || treatment.includes('insulin')) {
      recs.push('مراجعة توقيت وجرعة حقن الأنسولين مع الطبيب بشكل منتظم.');
    }

    // Diet
    if (patient.diet) {
      recs.push(`الالتزام بالنظام الغذائي الموصوف: ${patient.diet}.`);
    }

    // General
    recs.push('الإقلاع عن التدخين إن وُجد وتجنب التوتر النفسي المزمن.');
    recs.push('الاحتفاظ بسجل يومي لقراءات السكر ومشاركته مع الطبيب.');
    recs.push('إجراء صورة الدم الكاملة والكلى والكبد مرة سنوياً على الأقل.');

    return recs;
  },

  /**
   * Arabic explanation for report
   */
  getExplanation(patient, analysisResult) {
    const { status, change, changeText, latest, previous, pct } = analysisResult;

    if (!latest) return 'لا توجد تحاليل مسجلة بعد.';
    if (!previous) return `تم تسجيل القياس الأول لهذا المريض بقيمة HbA1c = ${latest.hba1c}%. يُرجى متابعة قراءات التحاليل بشكل دوري كل 3 أشهر لتقييم مسار العلاج.`;

    const nameShort = patient.name.split(' ')[0];

    let base = `مقارنةً بالتحليل السابق المؤرخ ${previous.date} (HbA1c = ${previous.hba1c}%)، `;
    base += `سجّل المريض ${nameShort} في آخر تحليل مؤرخ ${latest.date} قيمة HbA1c = ${latest.hba1c}%. `;

    if (status === 'improved_big') {
      base += `يُظهر المريض تحسناً كبيراً وملحوظاً بانخفاض قدره ${Math.abs(change).toFixed(2)} نقطة (${Math.abs(pct)}%)، `;
      base += `وهو مؤشر إيجابي على فاعلية خطة العلاج والالتزام بالنظام الغذائي.`;
    } else if (status === 'improved_small') {
      base += `يُظهر المريض تحسناً بسيطاً بانخفاض قدره ${Math.abs(change).toFixed(2)} نقطة (${Math.abs(pct)}%)، `;
      base += `وهو مؤشر مشجع يستوجب الاستمرار على النهج الحالي.`;
    } else if (status === 'stable') {
      base += `القيمة ثابتة دون تغيير يُذكر، مما يشير إلى استقرار الحالة.`;
    } else {
      base += `⚠️ تدهور ملحوظ بارتفاع قدره ${Math.abs(change).toFixed(2)} نقطة (${Math.abs(pct)}%)، `;
      base += `مما يستدعي مراجعة خطة العلاج فوراً وتقييم أسباب الارتفاع.`;
    }

    return base;
  }
};

// ============================================================
// DASHBOARD STATS
// ============================================================

function getDashboardStats() {
  const patients = DB.getPatients();
  let total = patients.length;
  let improved = 0, worsened = 0, stable = 0, newPt = 0;
  const warningPatients = [];

  patients.forEach(p => {
    const a = Analysis.analyze(p);
    if (a.status === 'improved_big' || a.status === 'improved_small') improved++;
    else if (a.status === 'worsened') { worsened++; warningPatients.push(p); }
    else if (a.status === 'stable') stable++;
    else newPt++;
  });

  return { total, improved, worsened, stable, newPt, warningPatients };
}

// ============================================================
// UI UTILITIES
// ============================================================

/**
 * Show a toast notification
 */
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = `toast ${type !== 'success' ? type : ''}`;
  toast.innerHTML = `<span>${icons[type]}</span><span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

/**
 * Get current page name
 */
function getCurrentPage() {
  const path = window.location.pathname;
  if (path.includes('dashboard')) return 'dashboard';
  if (path.includes('patient')) return 'patient';
  return 'index';
}

/**
 * Format date in Arabic
 */
function formatDate(dateStr) {
  if (!dateStr) return '-';
  try {
    return new Date(dateStr).toLocaleDateString('ar-SA', {
      year: 'numeric', month: 'long', day: 'numeric'
    });
  } catch { return dateStr; }
}

/**
 * HbA1c color bar fill color
 */
function hba1cBarColor(val) {
  const v = parseFloat(val);
  if (v < 7) return '#27ae60';
  if (v < 8) return '#f39c12';
  return '#e74c3c';
}

// ============================================================
// INDEX PAGE - Patient List & Management
// ============================================================

function initIndexPage() {
  loadPatientList();
  setupPatientForm();
}

/**
 * Load and render the patient list
 */
function loadPatientList(filter = '') {
  const container = document.getElementById('patientListContainer');
  if (!container) return;

  let patients = DB.getPatients();
  if (filter) {
    const q = filter.toLowerCase();
    patients = patients.filter(p =>
      p.name.toLowerCase().includes(q) ||
      (p.notes || '').toLowerCase().includes(q)
    );
  }

  if (!patients.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🩺</div>
        <h3>لا يوجد مرضى مسجلون</h3>
        <p>قم بإضافة مريض جديد باستخدام النموذج أعلاه</p>
      </div>`;
    return;
  }

  // Sort by latest HbA1c date desc
  patients.sort((a, b) => {
    const aLast = (a.tests || []).length ? new Date((a.tests.slice(-1)[0]).date) : 0;
    const bLast = (b.tests || []).length ? new Date((b.tests.slice(-1)[0]).date) : 0;
    return bLast - aLast;
  });

  container.innerHTML = patients.map(p => {
    const a = Analysis.analyze(p);
    const hba1cVal = a.latest ? a.latest.hba1c : '-';
    const hba1cClass = a.latest ? Analysis.hba1cClass(hba1cVal) : '';
    const testCount = (p.tests || []).length;
    const barWidth = a.latest ? Math.min((parseFloat(hba1cVal) / 12) * 100, 100) : 0;
    const barColor = a.latest ? hba1cBarColor(hba1cVal) : '#ccc';

    return `
    <div class="patient-row" id="row_${p.id}">
      <div>
        <div class="patient-name">👤 ${escapeHtml(p.name)}</div>
        <div class="patient-meta">
          العمر: ${p.age || '-'} سنة | الوزن: ${p.weight || '-'} كغ | العلاج: ${escapeHtml(p.treatment || '-')}
          ${p.phone ? '| 📞 ' + escapeHtml(p.phone) : ''}
          <br>عدد التحاليل: ${testCount} ${testCount ? `| آخر تحليل: ${formatDate(a.latest?.date)}` : ''}
        </div>
        ${a.latest ? `
        <div class="hba1c-bar" style="max-width:200px;margin-top:6px;">
          <div class="hba1c-bar-fill" style="width:${barWidth}%;background:${barColor};"></div>
        </div>` : ''}
      </div>
      <div class="text-center">
        ${a.latest ? `<span class="${hba1cClass}" style="font-size:1.3rem;font-weight:800;">${hba1cVal}%</span><br>
        <small class="text-muted">HbA1c</small>` : '<small class="text-muted">لا تحاليل</small>'}
      </div>
      <div>
        <span class="badge ${a.statusClass}">${a.statusLabel}</span>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button class="btn btn-primary btn-sm" onclick="openPatient('${p.id}')">📋 عرض</button>
        <button class="btn btn-outline btn-sm" onclick="openEditPatientModal('${p.id}')">✏️ تعديل</button>
        <button class="btn btn-sm" style="background:#fee;border:1px solid #f5c6cb;color:#721c24;" onclick="confirmDeletePatient('${p.id}')">🗑️</button>
      </div>
    </div>`;
  }).join('');
}

/**
 * Setup patient add form
 */
function setupPatientForm() {
  const form = document.getElementById('addPatientForm');
  if (!form) return;

  form.addEventListener('submit', function(e) {
    e.preventDefault();
    const data = new FormData(form);
    const patient = {
      id: DB.newId(),
      name: data.get('name').trim(),
      phone: data.get('phone').trim(),
      age: data.get('age'),
      weight: data.get('weight'),
      treatment: data.get('treatment').trim(),
      diet: data.get('diet').trim(),
      notes: data.get('notes').trim(),
      createdAt: new Date().toISOString(),
      tests: []
    };

    if (!patient.name) { showToast('الرجاء إدخال اسم المريض', 'error'); return; }

    DB.savePatient(patient);
    showToast(`تم إضافة المريض "${patient.name}" بنجاح`);
    form.reset();
    loadPatientList();
  });
}

/**
 * Open edit patient modal
 */
function openEditPatientModal(id) {
  const patient = DB.getPatient(id);
  if (!patient) return;

  const modal = document.getElementById('editPatientModal');
  if (!modal) return;

  document.getElementById('editPatientId').value = patient.id;
  document.getElementById('editName').value = patient.name || '';
  document.getElementById('editPhone').value = patient.phone || '';
  document.getElementById('editAge').value = patient.age || '';
  document.getElementById('editWeight').value = patient.weight || '';
  document.getElementById('editTreatment').value = patient.treatment || '';
  document.getElementById('editDiet').value = patient.diet || '';
  document.getElementById('editNotes').value = patient.notes || '';

  modal.style.display = 'flex';
}

function closeEditModal() {
  const modal = document.getElementById('editPatientModal');
  if (modal) modal.style.display = 'none';
}

function saveEditPatient() {
  const id = document.getElementById('editPatientId').value;
  const patient = DB.getPatient(id);
  if (!patient) return;

  patient.name = document.getElementById('editName').value.trim();
  patient.phone = document.getElementById('editPhone').value.trim();
  patient.age = document.getElementById('editAge').value;
  patient.weight = document.getElementById('editWeight').value;
  patient.treatment = document.getElementById('editTreatment').value.trim();
  patient.diet = document.getElementById('editDiet').value.trim();
  patient.notes = document.getElementById('editNotes').value.trim();

  if (!patient.name) { showToast('الرجاء إدخال اسم المريض', 'error'); return; }

  DB.savePatient(patient);
  closeEditModal();
  showToast('تم تحديث بيانات المريض');
  loadPatientList();
}

/**
 * Delete patient with confirmation
 */
function confirmDeletePatient(id) {
  const patient = DB.getPatient(id);
  if (!patient) return;
  if (confirm(`هل أنت متأكد من حذف ملف المريض "${patient.name}"؟\nلا يمكن التراجع عن هذا الإجراء.`)) {
    DB.deletePatient(id);
    showToast(`تم حذف ملف المريض "${patient.name}"`, 'warning');
    loadPatientList();
    updateDashboardBadge();
  }
}

/**
 * Navigate to patient detail page
 */
function openPatient(id) {
  window.location.href = `patient.html?id=${id}`;
}

/**
 * Search patients
 */
function searchPatients() {
  const q = document.getElementById('searchInput')?.value || '';
  loadPatientList(q);
}

/**
 * Update dashboard warning badge in header
 */
function updateDashboardBadge() {
  const stats = getDashboardStats();
  const badge = document.getElementById('dashboardBadge');
  if (badge) {
    if (stats.worsened > 0) {
      badge.style.display = 'inline-flex';
      badge.textContent = stats.worsened;
    } else {
      badge.style.display = 'none';
    }
  }
}

// ============================================================
// PATIENT DETAIL PAGE
// ============================================================

function initPatientPage() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  if (!id) { window.location.href = 'index.html'; return; }

  const patient = DB.getPatient(id);
  if (!patient) { window.location.href = 'index.html'; return; }

  renderPatientDetail(patient);
}

/**
 * Render full patient detail page
 */
function renderPatientDetail(patient) {
  const a = Analysis.analyze(patient);
  const tests = (patient.tests || []).slice().sort((x, y) => new Date(x.date) - new Date(y.date));

  // Header
  const headerEl = document.getElementById('patientDetailHeader');
  if (headerEl) {
    headerEl.innerHTML = `
      <div class="patient-avatar">👤</div>
      <div class="patient-detail-info">
        <h2>${escapeHtml(patient.name)}</h2>
        <p>العمر: ${patient.age || '-'} سنة | الوزن: ${patient.weight || '-'} كغ | العلاج: ${escapeHtml(patient.treatment || '-')}</p>
        ${patient.phone ? `<p>📞 ${escapeHtml(patient.phone)}</p>` : ''}
        ${patient.diet ? `<p>النظام الغذائي: ${escapeHtml(patient.diet)}</p>` : ''}
        ${patient.notes ? `<p>ملاحظات: ${escapeHtml(patient.notes)}</p>` : ''}
      </div>
      <div style="margin-right:auto;">
        <span class="badge ${a.statusClass}" style="font-size:1rem;padding:8px 18px;">${a.statusLabel}</span>
      </div>`;
  }

  // Analysis box
  const analysisEl = document.getElementById('analysisBox');
  if (analysisEl) {
    if (!a.latest) {
      analysisEl.innerHTML = `<div class="alert alert-info">📊 لم يتم إضافة أي تحاليل بعد. استخدم النموذج أدناه لإضافة أول قياس.</div>`;
    } else {
      const icon = a.status === 'worsened' ? '⚠️' : a.status.includes('improved') ? '✅' : a.status === 'stable' ? '🔵' : 'ℹ️';
      const aClass = a.status === 'worsened' ? 'worsened' : a.status.includes('improved') ? 'improved' : a.status === 'stable' ? 'stable' : 'new';
      const recs = Analysis.getRecommendations(patient, a);
      const explanation = Analysis.getExplanation(patient, a);

      analysisEl.innerHTML = `
        <div class="analysis-highlight ${aClass}">
          <div class="big-icon">${icon}</div>
          <div class="analysis-text">
            <h4>${a.statusLabel} ${a.change !== null ? `| ${a.changeText}` : ''}</h4>
            <p>${explanation}</p>
          </div>
        </div>
        <div class="card-title" style="margin-top:14px;">💡 التوصيات الطبية</div>
        <ul style="padding-right:18px;">
          ${recs.map(r => `<li style="margin-bottom:6px;font-size:0.88rem;">${r}</li>`).join('')}
        </ul>`;
    }
  }

  // Tests table
  renderTestsTable(patient);

  // Chart
  renderPatientChart(patient);
}

/**
 * Render tests table
 */
function renderTestsTable(patient) {
  const tableEl = document.getElementById('testsTableBody');
  if (!tableEl) return;

  const tests = (patient.tests || []).slice().sort((a, b) => new Date(a.date) - new Date(b.date));

  if (!tests.length) {
    document.getElementById('testsTableWrap').innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🔬</div>
        <h3>لا توجد تحاليل مسجلة</h3>
        <p>أضف أول تحليل باستخدام النموذج أدناه</p>
      </div>`;
    return;
  }

  tableEl.innerHTML = tests.map((t, i) => {
    const isLatest = i === tests.length - 1;
    const hba1cCl = Analysis.hba1cClass(t.hba1c);
    return `
    <tr>
      <td>${i + 1} ${isLatest ? '<span class="badge badge-new" style="font-size:0.7rem;">أحدث</span>' : ''}</td>
      <td>${formatDate(t.date)}</td>
      <td><span class="${hba1cCl} fw-bold">${t.hba1c}%</span><br><small class="text-muted">${Analysis.hba1cLabel(t.hba1c)}</small></td>
      <td>${t.fasting || '-'} ${t.fasting ? 'mg/dL' : ''}</td>
      <td>${t.postprandial || '-'} ${t.postprandial ? 'mg/dL' : ''}</td>
      <td>${escapeHtml(t.notes || '-')}</td>
      <td>
        <button class="btn-icon" title="حذف" onclick="deleteTest('${patient.id}', '${t.id}')">🗑️</button>
      </td>
    </tr>`;
  }).join('');
}

/**
 * Add a new test to a patient
 */
function addTest(patientId) {
  const date = document.getElementById('testDate').value;
  const hba1c = document.getElementById('testHba1c').value;
  const fasting = document.getElementById('testFasting').value;
  const postprandial = document.getElementById('testPostprandial').value;
  const notes = document.getElementById('testNotes').value;

  if (!date || !hba1c) {
    showToast('الرجاء تحديد التاريخ وقيمة HbA1c', 'error');
    return;
  }

  const hba1cNum = parseFloat(hba1c);
  if (hba1cNum < 3 || hba1cNum > 20) {
    showToast('قيمة HbA1c يجب أن تكون بين 3 و 20', 'error');
    return;
  }

  const patient = DB.getPatient(patientId);
  if (!patient) return;

  const test = {
    id: 't_' + Date.now(),
    date,
    hba1c: parseFloat(hba1c).toFixed(1),
    fasting: fasting ? parseFloat(fasting) : null,
    postprandial: postprandial ? parseFloat(postprandial) : null,
    notes: notes.trim()
  };

  patient.tests = patient.tests || [];
  patient.tests.push(test);
  DB.savePatient(patient);

  // Reset form
  document.getElementById('testForm').reset();
  document.getElementById('testDate').value = new Date().toISOString().split('T')[0];

  showToast('تم إضافة التحليل بنجاح');
  renderPatientDetail(patient);
}

/**
 * Delete a test from a patient
 */
function deleteTest(patientId, testId) {
  if (!confirm('هل تريد حذف هذا التحليل؟')) return;
  const patient = DB.getPatient(patientId);
  if (!patient) return;
  patient.tests = (patient.tests || []).filter(t => t.id !== testId);
  DB.savePatient(patient);
  showToast('تم حذف التحليل', 'warning');
  renderPatientDetail(patient);
}

/**
 * Render HbA1c line chart
 */
function renderPatientChart(patient) {
  const canvas = document.getElementById('hba1cChart');
  if (!canvas) return;

  const tests = (patient.tests || []).slice().sort((a, b) => new Date(a.date) - new Date(b.date));

  // Destroy old chart if exists
  if (window._patientChart) {
    window._patientChart.destroy();
    window._patientChart = null;
  }

  if (tests.length < 1) {
    canvas.style.display = 'none';
    return;
  }

  canvas.style.display = 'block';

  const labels = tests.map(t => formatDate(t.date));
  const hba1cValues = tests.map(t => parseFloat(t.hba1c));

  const bgColors = hba1cValues.map(v => {
    if (v < 7) return 'rgba(39,174,96,0.12)';
    if (v < 8) return 'rgba(243,156,18,0.12)';
    return 'rgba(231,76,60,0.12)';
  });

  const pointColors = hba1cValues.map(v => {
    if (v < 7) return '#27ae60';
    if (v < 8) return '#f39c12';
    return '#e74c3c';
  });

  window._patientChart = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'HbA1c %',
        data: hba1cValues,
        borderColor: '#0a6e6e',
        backgroundColor: 'rgba(10,110,110,0.08)',
        borderWidth: 2.5,
        pointBackgroundColor: pointColors,
        pointBorderColor: pointColors,
        pointRadius: 7,
        pointHoverRadius: 9,
        tension: 0.35,
        fill: true
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          rtl: true,
          callbacks: {
            label(ctx) {
              const v = ctx.raw;
              return ` HbA1c: ${v}% (${Analysis.hba1cLabel(v)})`;
            }
          }
        },
        annotation: {
          annotations: {
            target: {
              type: 'line',
              yMin: 7, yMax: 7,
              borderColor: 'rgba(39,174,96,0.5)',
              borderWidth: 2,
              borderDash: [6, 3],
              label: { content: 'الهدف 7%', display: true, position: 'end', color: '#27ae60', font: { size: 11 } }
            }
          }
        }
      },
      scales: {
        x: {
          ticks: { font: { family: 'Cairo, Arial' }, maxRotation: 30 },
          grid: { color: 'rgba(0,0,0,0.05)' }
        },
        y: {
          min: Math.max(4, Math.min(...hba1cValues) - 1),
          max: Math.max(...hba1cValues) + 1.5,
          ticks: {
            font: { family: 'Cairo, Arial' },
            callback(val) { return val + '%'; }
          },
          grid: { color: 'rgba(0,0,0,0.06)' }
        }
      }
    }
  });
}

// ============================================================
// REPORT GENERATION
// ============================================================

/**
 * Build and render the printable/PDF report
 */
function generateReport(patientId) {
  const patient = DB.getPatient(patientId);
  if (!patient) return;

  const a = Analysis.analyze(patient);
  const tests = (patient.tests || []).slice().sort((x, y) => new Date(x.date) - new Date(y.date));
  const recs = Analysis.getRecommendations(patient, a);
  const explanation = Analysis.getExplanation(patient, a);
  const reportDate = new Date().toLocaleDateString('ar-SA', { year: 'numeric', month: 'long', day: 'numeric' });

  const container = document.getElementById('reportContent');
  if (!container) return;

  // Build tests table rows
  const testRows = tests.map((t, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>${formatDate(t.date)}</td>
      <td style="font-weight:700;color:${hba1cBarColor(t.hba1c)}">${t.hba1c}%</td>
      <td>${t.fasting || '-'}</td>
      <td>${t.postprandial || '-'}</td>
      <td>${escapeHtml(t.notes || '-')}</td>
    </tr>`).join('');

  // Status badge color
  const statusColors = {
    improved_big: '#155724',
    improved_small: '#0c5460',
    stable: '#4a235a',
    worsened: '#721c24',
    new: '#004085'
  };

  container.innerHTML = `
  <div class="report-wrapper">
    <!-- REPORT HEADER -->
    <div class="report-header-section">
      <div class="report-logo-placeholder" id="reportLogoImg">🏥</div>
      <div class="report-title-block" style="text-align:center;flex:1;">
        <h2>تقرير متابعة مريض السكري</h2>
        <p>نظام إدارة وتحليل مرضى السكري | Diabetes Management System</p>
        <p style="margin-top:6px;font-size:0.78rem;color:#888;">تاريخ التقرير: ${reportDate}</p>
      </div>
      <div style="text-align:left;min-width:80px;">
        <div id="qrCodeContainer" class="qr-container">
          <div class="spinner" style="width:24px;height:24px;margin:8px auto;"></div>
          <p>جاري التحميل...</p>
        </div>
      </div>
    </div>

    <!-- PATIENT INFO -->
    <div class="report-section">
      <div class="report-section-title">👤 بيانات المريض</div>
      <div class="report-info-grid">
        <div class="report-info-item"><span class="label">الاسم الكامل:</span><span>${escapeHtml(patient.name)}</span></div>
        <div class="report-info-item"><span class="label">رقم الهاتف:</span><span>${escapeHtml(patient.phone || '-')}</span></div>
        <div class="report-info-item"><span class="label">العمر:</span><span>${patient.age || '-'} سنة</span></div>
        <div class="report-info-item"><span class="label">الوزن:</span><span>${patient.weight || '-'} كغ</span></div>
        <div class="report-info-item"><span class="label">نوع العلاج:</span><span>${escapeHtml(patient.treatment || '-')}</span></div>
        <div class="report-info-item"><span class="label">النظام الغذائي:</span><span>${escapeHtml(patient.diet || '-')}</span></div>
        <div class="report-info-item"><span class="label">رقم الملف:</span><span style="font-family:monospace;font-size:0.78rem;">${patient.id}</span></div>
        ${patient.notes ? `<div class="report-info-item" style="grid-column:1/-1"><span class="label">ملاحظات:</span><span>${escapeHtml(patient.notes)}</span></div>` : ''}
      </div>
    </div>

    <!-- TESTS TABLE -->
    <div class="report-section">
      <div class="report-section-title">🔬 سجل التحاليل (${tests.length} قياس)</div>
      ${tests.length ? `
      <div class="table-wrap">
        <table class="report-table">
          <thead>
            <tr>
              <th>#</th>
              <th>التاريخ</th>
              <th>HbA1c %</th>
              <th>سكر الصيام (mg/dL)</th>
              <th>سكر بعد الأكل (mg/dL)</th>
              <th>ملاحظات</th>
            </tr>
          </thead>
          <tbody>${testRows}</tbody>
        </table>
      </div>` : `<div class="alert alert-info">لا توجد تحاليل مسجلة.</div>`}
    </div>

    <!-- CHART -->
    ${tests.length >= 2 ? `
    <div class="report-section">
      <div class="report-section-title">📈 منحنى HbA1c عبر الزمن</div>
      <div id="reportChartWrap" style="text-align:center;padding:10px 0;">
        <div class="spinner" style="margin:20px auto;"></div>
        <p style="color:var(--text-muted);font-size:0.82rem;">جاري رسم المخطط...</p>
      </div>
    </div>` : ''}

    <!-- ANALYSIS -->
    <div class="report-section">
      <div class="report-section-title">📊 تحليل الحالة</div>
      <div class="report-analysis-box">
        <p><strong>الحالة الحالية:</strong>
          <span style="color:${statusColors[a.status] || '#333'};font-weight:700;"> ${a.statusLabel}</span>
          ${a.change !== null ? `| <strong>التغيير:</strong> ${a.changeText}` : ''}
        </p>
        <p style="margin-top:10px;">${explanation}</p>
        ${a.latest ? `
        <hr class="divider">
        <p>
          <strong>آخر HbA1c:</strong> <span style="color:${hba1cBarColor(a.latest.hba1c)};font-weight:700;">${a.latest.hba1c}%</span>
          (${Analysis.hba1cLabel(a.latest.hba1c)})
          ${a.previous ? `&nbsp;|&nbsp; <strong>السابق:</strong> ${a.previous.hba1c}%` : ''}
        </p>` : ''}
      </div>
    </div>

    <!-- RECOMMENDATIONS -->
    <div class="report-section">
      <div class="report-section-title">💡 التوصيات الطبية</div>
      <ul class="report-recommendations">
        ${recs.map(r => `<li>${r}</li>`).join('')}
      </ul>
    </div>

    <!-- FOOTER -->
    <div class="report-footer-section">
      <div class="report-signature">
        <div class="sig-line"></div>
        <p>توقيع الطبيب المعالج</p>
        <p style="color:#888;font-size:0.75rem;">اسم الطبيب / الختم الرسمي</p>
      </div>
      <div class="report-stamp-placeholder" id="reportStampImg">
        <p>الختم<br>الرسمي</p>
      </div>
      <div class="report-signature">
        <div class="sig-line"></div>
        <p>مراجعة المريض / ولي الأمر</p>
        <p style="color:#888;font-size:0.75rem;">التوقيع والتاريخ</p>
      </div>
    </div>
  </div>`;

  // Load logo and stamp images
  tryLoadImage('logo.png', 'reportLogoImg', 'report-logo');
  tryLoadImage('stamp.png', 'reportStampImg', 'report-stamp');

  // Generate QR code
  generateQRCode(patient, a);

  // Render chart image into report
  if (tests.length >= 2) {
    renderReportChart(patient);
  }

  // Show report section
  const reportSection = document.getElementById('reportSection');
  if (reportSection) {
    reportSection.style.display = 'block';
    reportSection.scrollIntoView({ behavior: 'smooth' });
  }
}

/**
 * Render a Chart.js chart inside the report and convert it to a static image.
 * Uses an off-screen canvas so it doesn't disturb the interactive chart tab.
 */
function renderReportChart(patient) {
  const wrap = document.getElementById('reportChartWrap');
  if (!wrap) return;

  const tests = (patient.tests || []).slice().sort((a, b) => new Date(a.date) - new Date(b.date));
  if (tests.length < 2) { wrap.innerHTML = ''; return; }

  // Create a hidden canvas for the report chart
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 300;
  canvas.style.display = 'none';
  document.body.appendChild(canvas);

  const labels = tests.map(t => formatDate(t.date));
  const hba1cValues = tests.map(t => parseFloat(t.hba1c));
  const pointColors = hba1cValues.map(v => v < 7 ? '#27ae60' : v < 8 ? '#f39c12' : '#e74c3c');

  const reportChart = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'HbA1c %',
        data: hba1cValues,
        borderColor: '#0a6e6e',
        backgroundColor: 'rgba(10,110,110,0.08)',
        borderWidth: 2.5,
        pointBackgroundColor: pointColors,
        pointBorderColor: pointColors,
        pointRadius: 7,
        tension: 0.35,
        fill: true
      }]
    },
    options: {
      responsive: false,
      animation: {
        onComplete() {
          // Once rendered, export as image and inject into report
          try {
            const imgData = canvas.toDataURL('image/png');
            wrap.innerHTML = `
              <img src="${imgData}"
                style="max-width:100%;height:auto;border-radius:8px;border:1px solid #d1dde8;"
                alt="منحنى HbA1c">
              <p style="font-size:0.75rem;color:#888;margin-top:6px;">
                النقاط الخضراء: ضمن المستهدف (&lt;7%) | البرتقالية: تحت المراقبة (7-8%) | الحمراء: مرتفعة (&gt;8%)
              </p>`;
          } catch(e) {
            wrap.innerHTML = '<p style="color:#999;font-size:0.82rem;">تعذّر عرض الرسم البياني في التقرير.</p>';
          } finally {
            reportChart.destroy();
            canvas.remove();
          }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: { enabled: false }
      },
      scales: {
        x: {
          ticks: { font: { family: 'Arial', size: 11 }, maxRotation: 25 },
          grid: { color: 'rgba(0,0,0,0.05)' }
        },
        y: {
          min: Math.max(4, Math.min(...hba1cValues) - 1),
          max: Math.max(...hba1cValues) + 1.5,
          ticks: {
            font: { family: 'Arial', size: 11 },
            callback(v) { return v + '%'; }
          },
          grid: { color: 'rgba(0,0,0,0.06)' }
        }
      }
    }
  });
}

/**
 * Try to load an image, fall back gracefully
 */
function tryLoadImage(src, containerId, className) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const img = new Image();
  img.onload = () => {
    container.outerHTML = `<img src="${src}" class="${className}" id="${containerId}">`;
  };
  img.src = src;
}

/**
 * Generate QR code with patient summary.
 * Uses QRCode.toDataURL (more reliable offline than toCanvas).
 */
function generateQRCode(patient, analysisResult) {
  const container = document.getElementById('qrCodeContainer');
  if (!container) return;

  const a = analysisResult;
  const summary = [
    'المريض: ' + patient.name,
    'الهاتف: ' + (patient.phone || '-'),
    'العمر: ' + (patient.age || '-'),
    'العلاج: ' + (patient.treatment || '-'),
    a.latest ? ('HbA1c: ' + a.latest.hba1c + '% (' + a.latest.date + ')') : 'لا تحاليل',
    'الحالة: ' + a.statusLabel,
    'التحاليل: ' + (patient.tests || []).length,
    'التقرير: ' + new Date().toLocaleDateString('ar-SA')
  ].join('\n');

  // Try QRCode.toDataURL first (works fully offline, no DOM dependency)
  if (typeof QRCode !== 'undefined' && typeof QRCode.toDataURL === 'function') {
    QRCode.toDataURL(summary, {
      width: 100,
      margin: 1,
      color: { dark: '#0a6e6e', light: '#ffffff' },
      errorCorrectionLevel: 'M'
    }, function(err, url) {
      if (err || !url) {
        container.innerHTML = '<p style="color:#aaa;font-size:0.7rem;padding:8px;">QR غير متاح</p>';
        return;
      }
      container.innerHTML =
        '<img src="' + url + '" width="100" height="100" alt="QR Code"' +
        ' style="display:block;border-radius:4px;">' +
        '<p style="font-size:0.68rem;color:#666;margin-top:4px;">مسح للتفاصيل</p>';
    });
  } else if (typeof QRCode !== 'undefined' && typeof QRCode.toCanvas === 'function') {
    // Fallback: toCanvas approach
    var canvas = document.createElement('canvas');
    container.innerHTML = '';
    container.appendChild(canvas);
    var label = document.createElement('p');
    label.textContent = 'مسح للتفاصيل';
    label.style.cssText = 'font-size:0.68rem;color:#666;margin-top:4px;';
    container.appendChild(label);
    QRCode.toCanvas(canvas, summary, {
      width: 100, margin: 1,
      color: { dark: '#0a6e6e', light: '#ffffff' }
    }, function(err) {
      if (err) container.innerHTML = '<p style="color:#aaa;font-size:0.7rem;">QR غير متاح</p>';
    });
  } else {
    // Library not loaded yet — retry after a short delay
    container.innerHTML = '<p style="color:#aaa;font-size:0.7rem;padding:6px;">جاري تحميل QR...</p>';
    setTimeout(function() { generateQRCode(patient, analysisResult); }, 900);
  }
}

/**
 * Print report
 */
function printReport() {
  window.print();
}

/**
 * Download report as PDF using jsPDF
 */
function downloadPDF(patientId) {
  const patient = DB.getPatient(patientId);
  if (!patient) return;

  showToast('جاري إنشاء ملف PDF...', 'info');

  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const a = Analysis.analyze(patient);
    const tests = (patient.tests || []).slice().sort((x, y) => new Date(x.date) - new Date(y.date));
    const recs = Analysis.getRecommendations(patient, a);
    const reportDate = new Date().toLocaleDateString('ar-SA');

    // Set font to support Arabic (using base64 or workaround)
    // Since jsPDF doesn't natively support Arabic, we'll use html2canvas approach
    const reportEl = document.getElementById('reportContent');
    if (!reportEl) { showToast('لم يتم توليد التقرير بعد', 'error'); return; }

    if (window.html2canvas) {
      html2canvas(reportEl, { scale: 1.5, useCORS: true, backgroundColor: '#ffffff' }).then(canvas => {
        const imgData = canvas.toDataURL('image/png');
        const imgWidth = 210;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        let position = 0;
        const pageHeight = 297;

        doc.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        let heightLeft = imgHeight - pageHeight;

        while (heightLeft > 0) {
          position = heightLeft - imgHeight;
          doc.addPage();
          doc.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
          heightLeft -= pageHeight;
        }

        doc.save(`تقرير_${patient.name.replace(/\s+/g, '_')}_${new Date().toLocaleDateString('ar-SA').replace(/\//g, '-')}.pdf`);
        showToast('تم تحميل PDF بنجاح');
      }).catch(() => {
        showToast('تعذر إنشاء PDF', 'error');
      });
    } else {
      showToast('مكتبة html2canvas غير محملة، يرجى استخدام طباعة المتصفح', 'warning');
    }
  } catch (e) {
    console.error(e);
    showToast('تعذر إنشاء PDF. استخدم الطباعة بدلاً عن ذلك.', 'warning');
  }
}

// ============================================================
// DASHBOARD PAGE
// ============================================================

function initDashboardPage() {
  renderDashboard();
}

function renderDashboard() {
  const stats = getDashboardStats();
  const patients = DB.getPatients();

  // Stats
  setElText('statTotal', stats.total);
  setElText('statImproved', stats.improved);
  setElText('statWorsened', stats.worsened);
  setElText('statStable', stats.stable + stats.newPt);

  // Warning alerts
  const alertsEl = document.getElementById('dashboardAlerts');
  if (alertsEl) {
    if (stats.warningPatients.length) {
      alertsEl.innerHTML = stats.warningPatients.map(p => `
        <div class="alert alert-danger">
          ⚠️ المريض <strong>${escapeHtml(p.name)}</strong> يُظهر تدهوراً في HbA1c.
          <a href="patient.html?id=${p.id}" class="btn btn-sm btn-danger" style="margin-right:12px;">عرض الملف</a>
        </div>`).join('');
    } else {
      alertsEl.innerHTML = stats.total ? `<div class="alert alert-success">✅ جميع المرضى في حالة مستقرة أو محسّنة.</div>` : '';
    }
  }

  // Patient table
  const tableEl = document.getElementById('dashboardTableBody');
  if (!tableEl) return;

  if (!patients.length) {
    tableEl.innerHTML = `<tr><td colspan="7" class="text-center text-muted" style="padding:30px;">لا يوجد مرضى مسجلون</td></tr>`;
    return;
  }

  const sorted = [...patients].sort((a, b) => {
    const aA = Analysis.analyze(a);
    const bA = Analysis.analyze(b);
    // Show worsened first
    if (aA.status === 'worsened' && bA.status !== 'worsened') return -1;
    if (bA.status === 'worsened' && aA.status !== 'worsened') return 1;
    return 0;
  });

  tableEl.innerHTML = sorted.map((p, i) => {
    const a = Analysis.analyze(p);
    const hba1cVal = a.latest ? a.latest.hba1c : '-';
    const hba1cCl = a.latest ? Analysis.hba1cClass(hba1cVal) : '';

    return `
    <tr>
      <td>${i + 1}</td>
      <td>
        <strong>${escapeHtml(p.name)}</strong><br>
        <small class="text-muted">${p.age ? p.age + ' سنة' : ''}</small>
      </td>
      <td>${escapeHtml(p.treatment || '-')}</td>
      <td>
        ${a.latest ? `<span class="${hba1cCl}" style="font-size:1.1rem;font-weight:800;">${hba1cVal}%</span>
        <br><small class="text-muted">${formatDate(a.latest.date)}</small>` : '<span class="text-muted">-</span>'}
      </td>
      <td><span class="badge ${a.statusClass}">${a.statusLabel}</span></td>
      <td>${(p.tests || []).length}</td>
      <td>
        <a href="patient.html?id=${p.id}" class="btn btn-primary btn-sm">📋 عرض</a>
      </td>
    </tr>`;
  }).join('');
}

// ============================================================
// UTILITIES
// ============================================================

function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function setElText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

// ============================================================
// PAGE INITIALIZATION
// ============================================================

document.addEventListener('DOMContentLoaded', function () {
  // Determine which page we're on
  const body = document.body;
  const page = body.dataset.page;

  // Set today's date as default for test form
  const testDateInput = document.getElementById('testDate');
  if (testDateInput && !testDateInput.value) {
    testDateInput.value = new Date().toISOString().split('T')[0];
  }

  if (page === 'index') initIndexPage();
  else if (page === 'dashboard') initDashboardPage();
  else if (page === 'patient') initPatientPage();

  // Always update dashboard badge
  updateDashboardBadge();

  // Search input listener
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', searchPatients);
  }

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeEditModal();
    }
  });
});

// Expose functions globally
window.openPatient = openPatient;
window.openEditPatientModal = openEditPatientModal;
window.closeEditModal = closeEditModal;
window.saveEditPatient = saveEditPatient;
window.confirmDeletePatient = confirmDeletePatient;
window.addTest = addTest;
window.deleteTest = deleteTest;
window.generateReport = generateReport;
window.printReport = printReport;
window.downloadPDF = downloadPDF;
window.searchPatients = searchPatients;
window.renderDashboard = renderDashboard;
