/**
 * نظام إدارة مرضى السكري - النسخة المحسّنة
 * Diabetes Patient Management System - Enhanced Version 2.0
 *
 * التحسينات:
 * - حقول جديدة: الجنس، التدخين، الأدوية، رقم الملف
 * - أنواع تحاليل متعددة: HbA1c، السكر، الكلى، الكبد، مقاومة الأنسولين
 * - تشخيص ذكي: طبيعي / ما قبل السكري / مريض سكري
 * - توصيات ذكية ديناميكية بالعربية
 * - مخططات بار متعددة المحاور
 * - لوحة تحكم محسّنة مع بحث
 * - تنبيهات المتابعة (90 يوماً)
 * - دعم WhatsApp
 * - تقارير محسّنة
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
   * Get a patient by file number
   */
  getPatientByFileNumber(fileNumber) {
    return this.getPatients().find(p => p.fileNumber === fileNumber) || null;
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
   * Generate a unique patient ID
   */
  newId() {
    return 'pt_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
  },

  /**
   * Generate a unique file number (e.g., DM-2024-0001)
   */
  newFileNumber() {
    const year = new Date().getFullYear();
    const patients = this.getPatients();
    const count = patients.length + 1;
    return `DM-${year}-${String(count).padStart(4, '0')}`;
  }
};

// ============================================================
// TEST TYPES CONFIGURATION
// أنواع التحاليل وحدودها المرجعية
// ============================================================

const TEST_TYPES = {
  hba1c: {
    label: 'HbA1c %',
    unit: '%',
    min: 3,
    max: 20,
    step: 0.1,
    ranges: [
      { max: 5.7, label: 'طبيعي', class: 'hba1c-good', color: '#27ae60' },
      { max: 6.4, label: 'ما قبل السكري', class: 'hba1c-warning', color: '#f39c12' },
      { max: 20, label: 'مريض سكري', class: 'hba1c-danger', color: '#e74c3c' }
    ]
  },
  fasting: {
    label: 'سكر الصيام',
    unit: 'mg/dL',
    min: 40,
    max: 600,
    step: 1,
    ranges: [
      { max: 100, label: 'طبيعي', class: 'hba1c-good', color: '#27ae60' },
      { max: 125, label: 'ما قبل السكري', class: 'hba1c-warning', color: '#f39c12' },
      { max: 600, label: 'مرتفع', class: 'hba1c-danger', color: '#e74c3c' }
    ]
  },
  postprandial: {
    label: 'سكر بعد الأكل',
    unit: 'mg/dL',
    min: 40,
    max: 800,
    step: 1,
    ranges: [
      { max: 140, label: 'طبيعي', class: 'hba1c-good', color: '#27ae60' },
      { max: 199, label: 'مرتفع قليلاً', class: 'hba1c-warning', color: '#f39c12' },
      { max: 800, label: 'مرتفع', class: 'hba1c-danger', color: '#e74c3c' }
    ]
  },
  kidney: {
    label: 'وظائف الكلى (Creatinine)',
    unit: 'mg/dL',
    min: 0.1,
    max: 15,
    step: 0.01,
    ranges: [
      { max: 1.2, label: 'طبيعي', class: 'hba1c-good', color: '#27ae60' },
      { max: 2.0, label: 'تحت المراقبة', class: 'hba1c-warning', color: '#f39c12' },
      { max: 15, label: 'مرتفع', class: 'hba1c-danger', color: '#e74c3c' }
    ]
  },
  liver: {
    label: 'وظائف الكبد (ALT)',
    unit: 'U/L',
    min: 1,
    max: 500,
    step: 1,
    ranges: [
      { max: 40, label: 'طبيعي', class: 'hba1c-good', color: '#27ae60' },
      { max: 80, label: 'مرتفع قليلاً', class: 'hba1c-warning', color: '#f39c12' },
      { max: 500, label: 'مرتفع', class: 'hba1c-danger', color: '#e74c3c' }
    ]
  },
  insulin_resistance: {
    label: 'مقاومة الأنسولين (HOMA-IR)',
    unit: '',
    min: 0.1,
    max: 20,
    step: 0.1,
    ranges: [
      { max: 2.0, label: 'طبيعي', class: 'hba1c-good', color: '#27ae60' },
      { max: 4.0, label: 'مقاومة معتدلة', class: 'hba1c-warning', color: '#f39c12' },
      { max: 20, label: 'مقاومة شديدة', class: 'hba1c-danger', color: '#e74c3c' }
    ]
  }
};

/**
 * Get the range info for a test value
 */
function getTestRange(testType, value) {
  const config = TEST_TYPES[testType];
  if (!config) return { label: '-', class: '', color: '#888' };
  const v = parseFloat(value);
  for (const range of config.ranges) {
    if (v <= range.max) return range;
  }
  return config.ranges[config.ranges.length - 1];
}

// ============================================================
// ANALYSIS ENGINE - محرك التحليل المحسّن
// ============================================================

const Analysis = {

  /**
   * Get HbA1c diagnosis based on value
   * التشخيص بناءً على قيمة HbA1c
   */
  getDiagnosis(hba1cValue) {
    const v = parseFloat(hba1cValue);
    if (v < 5.7) return { label: 'طبيعي', class: 'badge-new', color: '#2980b9' };
    if (v < 6.5) return { label: 'ما قبل السكري', class: 'badge-improved-small', color: '#f39c12' };
    return { label: 'مريض سكري', class: 'badge-worsened', color: '#e74c3c' };
  },

  /**
   * Analyze patient status based on HbA1c tests
   * تحليل حالة المريض بناءً على تاريخ التحاليل
   */
  analyze(patient) {
    // Filter only HbA1c tests for status tracking
    const tests = (patient.tests || [])
      .filter(t => t.type === 'hba1c' || !t.type) // backward compat
      .slice()
      .sort((a, b) => new Date(a.date) - new Date(b.date));

    if (!tests.length) {
      return {
        status: 'new',
        statusLabel: 'جديد',
        statusClass: 'badge-new',
        change: null,
        changeText: 'لا توجد تحاليل HbA1c',
        latest: null,
        previous: null,
        diagnosis: null
      };
    }

    const latest = tests[tests.length - 1];
    const previous = tests.length > 1 ? tests[tests.length - 2] : null;
    const diagnosis = this.getDiagnosis(latest.value || latest.hba1c);

    if (!previous) {
      return {
        status: 'new',
        statusLabel: 'جديد - قياس أول',
        statusClass: 'badge-new',
        change: null,
        changeText: 'القياس الأول',
        latest,
        previous: null,
        diagnosis
      };
    }

    // Support both old (hba1c) and new (value) field names
    const latestVal = parseFloat(latest.value || latest.hba1c);
    const prevVal = parseFloat(previous.value || previous.hba1c);
    const diff = latestVal - prevVal;
    const pct = ((diff / prevVal) * 100).toFixed(1);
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
    } else if (Math.abs(diff) < 0.5) {
      // Fluctuating if change < 0.5 (new rule)
      status = 'stable';
      statusLabel: diff === 0 ? 'ثابت' : 'متذبذب';
      statusLabel = Math.abs(diff) < 0.1 ? 'ثابت' : 'متذبذب';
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

    return { status, statusLabel, statusClass, change: diff, changeText, pct, latest, previous, diagnosis };
  },

  /**
   * Get HbA1c color class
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
    if (v < 5.7) return 'طبيعي';
    if (v < 6.5) return 'ما قبل السكري';
    if (v < 7) return 'ضمن المستهدف';
    if (v < 7.5) return 'مقبول';
    if (v < 8) return 'تحت المراقبة';
    if (v < 9) return 'مرتفع';
    return 'مرتفع جداً';
  },

  /**
   * Generate dynamic Arabic recommendations
   * توليد توصيات طبية ديناميكية بالعربية
   * تراعي: التدخين، الأدوية، قيمة HbA1c، الحالة
   */
  getRecommendations(patient, analysisResult) {
    const recs = [];
    const latest = analysisResult.latest;
    const isSmoker = patient.smoker === 'yes';
    const medications = patient.medications || [];
    const hasMedications = medications.length > 0;

    if (!latest) {
      recs.push('يرجى إضافة أول قياس HbA1c للمريض لتمكين التحليل الكامل.');
      return recs;
    }

    const hba1c = parseFloat(latest.value || latest.hba1c);
    const { status, diagnosis } = analysisResult;
    const genderLabel = patient.gender === 'female' ? 'المريضة' : 'المريض';

    // --- توصيات بناءً على التشخيص ---
    if (diagnosis && diagnosis.label === 'طبيعي') {
      recs.push(`مستوى السكر التراكمي ضمن الحدود الطبيعية. يُنصح ${genderLabel} بالحفاظ على هذا المستوى من خلال النظام الغذائي الصحي والنشاط البدني المنتظم.`);
    } else if (diagnosis && diagnosis.label === 'ما قبل السكري') {
      recs.push(`يقع ${genderLabel} في مرحلة ما قبل السكري. هذه مرحلة يمكن فيها عكس المسار تماماً من خلال تعديلات جوهرية في نمط الحياة قبل أن تتطور الحالة.`);
      recs.push('تقليل الوزن بنسبة 5-7% إن كان هناك وزن زائد، حيث يُثبت علمياً أنه يخفض خطر الإصابة بالسكري بشكل كبير.');
    }

    // --- توصيات بناءً على قيمة HbA1c ---
    if (hba1c >= 9) {
      recs.push(`HbA1c مرتفع بشكل شديد (${hba1c}%). يجب مراجعة خطة العلاج الكاملة فوراً مع الطبيب المعالج والتقيد الصارم بالتعليمات العلاجية.`);
      recs.push('التقليل الجذري من الكربوهيدرات البسيطة والسكريات المضافة في الوجبات اليومية.');
      recs.push('زيادة مراقبة سكر الدم المنزلية إلى 4 مرات يومياً على الأقل وتسجيل القراءات.');
    } else if (hba1c >= 8) {
      recs.push(`قيمة HbA1c (${hba1c}%) تستوجب مراجعة جرعة الأدوية أو الأنسولين مع الطبيب المعالج.`);
      recs.push('زيادة وتيرة مراقبة سكر الدم المنزلية إلى 3-4 مرات يومياً وربط القراءات بالوجبات.');
    } else if (hba1c >= 7) {
      recs.push(`قيمة HbA1c (${hba1c}%) في المدى المقبول، مع ضرورة العمل على الوصول إلى أقل من 7%.`);
      recs.push('الحفاظ على النظام الغذائي الحالي مع تحسينات بسيطة، مثل تقليل الوجبات الخفيفة الليلية.');
    } else {
      recs.push(`قيمة HbA1c (${hba1c}%) ممتازة وضمن الهدف العلاجي. حافظ على هذا الإنجاز.`);
      recs.push('الاستمرار بنفس النظام الغذائي وبرنامج التمارين الذي أدى لهذه النتيجة.');
    }

    // --- توصيات بناءً على الحالة (تحسن / تدهور / تذبذب) ---
    if (status === 'worsened') {
      recs.push(`⚠️ لوحظ تدهور في آخر قياسين. يرجى مراجعة مدى الالتزام بالدواء والنظام الغذائي ومستوى النشاط البدني.`);
      recs.push('جدولة موعد عاجل مع الطبيب المعالج خلال الأسبوع القادم لمراجعة خطة العلاج.');
    } else if (status === 'stable' && analysisResult.change !== 0) {
      recs.push('القيمة متذبذبة بشكل طفيف. تأكد من الانتظام في تناول الأدوية وانتظام مواعيد الوجبات.');
    } else if (status === 'improved_big') {
      recs.push('تحسن ملحوظ ومشجع! استمر على نفس النهج وحافظ على زخم التحسن.');
      recs.push('مواصلة المتابعة الدورية كل 3 أشهر للتأكد من استدامة التحسن.');
    } else if (status === 'improved_small') {
      recs.push('تحسن بسيط في الاتجاه الصحيح. المثابرة على الالتزام ستؤدي إلى تحسن أكبر في القياس القادم.');
    }

    // --- توصيات بناءً على الأدوية ---
    if (hasMedications) {
      const medList = medications.join('، ');
      recs.push(`الالتزام بمواعيد الأدوية الموصوفة (${medList}) بدقة وعدم إيقافها أو تعديل الجرعة دون استشارة الطبيب.`);

      // توصية خاصة بالأنسولين
      const hasInsulin = medications.some(m => m.includes('أنسولين') || m.toLowerCase().includes('insulin'));
      if (hasInsulin) {
        recs.push('مراجعة توقيت وجرعة حقن الأنسولين مع الطبيب بشكل منتظم، وتخزينه بشكل صحيح في الثلاجة.');
      }
    }

    // --- توصيات التدخين (فقط إن كان مدخناً) ---
    if (isSmoker) {
      recs.push('🚭 التدخين يزيد مقاومة الأنسولين ويُصعّب التحكم بالسكر بشكل كبير. الإقلاع عن التدخين سيُحسن قيمة HbA1c بشكل ملحوظ خلال 3 أشهر.');
      recs.push('استشر طبيبك حول برامج الإقلاع عن التدخين أو العلاجات المساعدة المتاحة.');
    }

    // --- توصيات عامة ---
    recs.push('ممارسة الرياضة المعتدلة (المشي السريع، السباحة) لا تقل عن 150 دقيقة أسبوعياً موزعة على 5 أيام.');
    recs.push('الاحتفاظ بسجل يومي لقراءات السكر ومشاركته مع الطبيب في كل زيارة.');
    recs.push('إجراء فحوصات دورية سنوية: صورة دم كاملة، وظائف كلى وكبد، دهنيات الدم، فحص العيون والأعصاب.');

    return recs;
  },

  /**
   * Arabic clinical explanation for report
   * شرح سريري بالعربية للتقرير
   */
  getExplanation(patient, analysisResult) {
    const { status, change, changeText, latest, previous, pct } = analysisResult;

    if (!latest) return 'لا توجد تحاليل HbA1c مسجلة بعد.';

    const latestVal = parseFloat(latest.value || latest.hba1c);
    const diagnosis = this.getDiagnosis(latestVal);
    const genderLabel = patient.gender === 'female' ? 'المريضة' : 'المريض';

    if (!previous) {
      return `تم تسجيل القياس الأول لـ${genderLabel} بقيمة HbA1c = ${latestVal}%، مما يُصنّف الحالة على أنها "${diagnosis.label}". يُرجى متابعة قراءات التحاليل بشكل دوري كل 3 أشهر لتقييم مسار العلاج.`;
    }

    const prevVal = parseFloat(previous.value || previous.hba1c);
    const nameShort = patient.name.split(' ')[0];

    let base = `مقارنةً بالتحليل السابق المؤرخ ${previous.date} (HbA1c = ${prevVal}%)، `;
    base += `سجّل${patient.gender === 'female' ? 'ت' : ''} ${nameShort} في آخر تحليل مؤرخ ${latest.date} قيمة HbA1c = ${latestVal}% (${diagnosis.label}). `;

    if (status === 'improved_big') {
      base += `يُظهر المريض تحسناً كبيراً وملحوظاً بانخفاض قدره ${Math.abs(change).toFixed(2)} نقطة (${Math.abs(pct)}%)، وهو مؤشر إيجابي على فاعلية خطة العلاج والالتزام بالنظام الغذائي.`;
    } else if (status === 'improved_small') {
      base += `يُظهر تحسناً بسيطاً بانخفاض قدره ${Math.abs(change).toFixed(2)} نقطة (${Math.abs(pct)}%)، وهو مؤشر مشجع يستوجب الاستمرار على النهج الحالي.`;
    } else if (status === 'stable') {
      const isFluctuating = Math.abs(change) >= 0.1;
      if (isFluctuating) {
        base += `القيمة متذبذبة بفارق ${Math.abs(change).toFixed(2)} نقطة، مما يشير إلى عدم استقرار كافٍ في الاستجابة للعلاج.`;
      } else {
        base += `القيمة ثابتة دون تغيير يُذكر، مما يشير إلى استقرار الحالة.`;
      }
    } else {
      base += `⚠️ تدهور ملحوظ بارتفاع قدره ${Math.abs(change).toFixed(2)} نقطة (${Math.abs(pct)}%)، مما يستدعي مراجعة خطة العلاج فوراً وتقييم أسباب الارتفاع.`;
    }

    return base;
  },

  /**
   * Check if patient needs follow-up (90 days since last test)
   * فحص ما إذا كان المريض يحتاج متابعة (90 يوماً)
   */
  needsFollowUp(patient) {
    const tests = patient.tests || [];
    if (!tests.length) return true; // No tests at all

    // Get the most recent test date across all types
    const sortedTests = tests.slice().sort((a, b) => new Date(b.date) - new Date(a.date));
    const lastTestDate = new Date(sortedTests[0].date);
    const today = new Date();
    const daysDiff = Math.floor((today - lastTestDate) / (1000 * 60 * 60 * 24));

    return { needsFollowUp: daysDiff >= 90, daysSince: daysDiff, lastTestDate: sortedTests[0].date };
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
  const followUpPatients = [];

  patients.forEach(p => {
    const a = Analysis.analyze(p);
    if (a.status === 'improved_big' || a.status === 'improved_small') improved++;
    else if (a.status === 'worsened') { worsened++; warningPatients.push(p); }
    else if (a.status === 'stable') stable++;
    else newPt++;

    // Check follow-up
    const fu = Analysis.needsFollowUp(p);
    if (fu === true || fu.needsFollowUp) {
      followUpPatients.push({ patient: p, daysSince: fu.daysSince || null });
    }
  });

  return { total, improved, worsened, stable, newPt, warningPatients, followUpPatients };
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
  }, 3500);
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

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Set element text by ID
 */
function setElText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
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
      (p.notes || '').toLowerCase().includes(q) ||
      (p.fileNumber || '').toLowerCase().includes(q) // Search by file number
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

  // Sort by latest test date descending
  patients.sort((a, b) => {
    const aTests = (a.tests || []);
    const bTests = (b.tests || []);
    const aLast = aTests.length ? new Date(aTests.slice().sort((x,y) => new Date(y.date)-new Date(x.date))[0].date) : 0;
    const bLast = bTests.length ? new Date(bTests.slice().sort((x,y) => new Date(y.date)-new Date(x.date))[0].date) : 0;
    return bLast - aLast;
  });

  container.innerHTML = patients.map(p => {
    const a = Analysis.analyze(p);
    const hba1cVal = a.latest ? (a.latest.value || a.latest.hba1c) : '-';
    const hba1cClass = a.latest ? Analysis.hba1cClass(hba1cVal) : '';
    const testCount = (p.tests || []).length;
    const barWidth = a.latest ? Math.min((parseFloat(hba1cVal) / 12) * 100, 100) : 0;
    const barColor = a.latest ? hba1cBarColor(hba1cVal) : '#ccc';
    const followUp = Analysis.needsFollowUp(p);
    const needsFollowUp = followUp === true || (followUp && followUp.needsFollowUp);

    // Gender icon
    const genderIcon = p.gender === 'female' ? '👩' : p.gender === 'male' ? '👨' : '👤';
    // Smoker indicator
    const smokerBadge = p.smoker === 'yes' ? '<span class="badge" style="background:#fdf2f0;color:#721c24;font-size:0.7rem;">🚭 مدخن</span>' : '';

    return `
    <div class="patient-row ${a.status === 'worsened' ? 'patient-row-warning' : ''}" id="row_${p.id}">
      <div>
        <div class="patient-name">${genderIcon} ${escapeHtml(p.name)}
          ${p.fileNumber ? `<span style="font-size:0.75rem;color:var(--text-muted);font-weight:400;margin-right:8px;">#${p.fileNumber}</span>` : ''}
          ${smokerBadge}
          ${needsFollowUp ? '<span class="badge badge-worsened" style="font-size:0.68rem;">⏰ يحتاج متابعة</span>' : ''}
        </div>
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
        <small class="text-muted">HbA1c</small>
        ${a.diagnosis ? `<br><span class="badge ${a.diagnosis.class}" style="font-size:0.68rem;margin-top:3px;">${a.diagnosis.label}</span>` : ''}
        ` : '<small class="text-muted">لا تحاليل</small>'}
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

    // Parse medications: comma-separated string to array
    const medsRaw = data.get('medications') || '';
    const medications = medsRaw.split(',').map(m => m.trim()).filter(Boolean);

    const patient = {
      id: DB.newId(),
      fileNumber: DB.newFileNumber(),
      name: data.get('name').trim(),
      phone: data.get('phone').trim(),
      age: data.get('age'),
      weight: data.get('weight'),
      gender: data.get('gender') || '',
      smoker: data.get('smoker') || 'no',
      medications,
      treatment: data.get('treatment').trim(),
      diet: data.get('diet').trim(),
      notes: data.get('notes').trim(),
      createdAt: new Date().toISOString(),
      tests: []
    };

    if (!patient.name) { showToast('الرجاء إدخال اسم المريض', 'error'); return; }

    DB.savePatient(patient);
    showToast(`تم إضافة المريض "${patient.name}" برقم ملف ${patient.fileNumber}`);
    form.reset();
    loadPatientList();
    updateDashboardBadge();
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
  document.getElementById('editGender').value = patient.gender || '';
  document.getElementById('editSmoker').value = patient.smoker || 'no';
  document.getElementById('editMedications').value = (patient.medications || []).join(', ');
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

  const medsRaw = document.getElementById('editMedications').value || '';
  const medications = medsRaw.split(',').map(m => m.trim()).filter(Boolean);

  patient.name = document.getElementById('editName').value.trim();
  patient.phone = document.getElementById('editPhone').value.trim();
  patient.age = document.getElementById('editAge').value;
  patient.weight = document.getElementById('editWeight').value;
  patient.gender = document.getElementById('editGender').value;
  patient.smoker = document.getElementById('editSmoker').value;
  patient.medications = medications;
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

  // Migrate old-format tests: ensure they have a 'type' and 'value'
  patient.tests = (patient.tests || []).map(t => {
    if (!t.type) {
      // Old format: has hba1c field
      return { ...t, type: 'hba1c', value: t.hba1c || t.value };
    }
    return t;
  });

  // Gender label
  const genderLabel = patient.gender === 'female' ? 'أنثى' : patient.gender === 'male' ? 'ذكر' : '-';
  const smokerLabel = patient.smoker === 'yes' ? 'مدخن 🚭' : 'غير مدخن';
  const medsDisplay = (patient.medications || []).join('، ') || '-';

  // Header
  const headerEl = document.getElementById('patientDetailHeader');
  if (headerEl) {
    const followUp = Analysis.needsFollowUp(patient);
    const needsFollowUp = followUp === true || (followUp && followUp.needsFollowUp);
    const daysSince = followUp && followUp.daysSince;

    headerEl.innerHTML = `
      <div class="patient-avatar">${patient.gender === 'female' ? '👩' : '👨'}</div>
      <div class="patient-detail-info">
        <h2>${escapeHtml(patient.name)}
          ${patient.fileNumber ? `<span style="font-size:0.9rem;opacity:0.7;font-weight:400;">(${patient.fileNumber})</span>` : ''}
        </h2>
        <p>العمر: ${patient.age || '-'} سنة | الوزن: ${patient.weight || '-'} كغ | الجنس: ${genderLabel} | التدخين: ${smokerLabel}</p>
        <p>العلاج: ${escapeHtml(patient.treatment || '-')} | الأدوية: ${escapeHtml(medsDisplay)}</p>
        ${patient.phone ? `<p>📞 ${escapeHtml(patient.phone)}</p>` : ''}
        ${patient.diet ? `<p>النظام الغذائي: ${escapeHtml(patient.diet)}</p>` : ''}
        ${patient.notes ? `<p>ملاحظات: ${escapeHtml(patient.notes)}</p>` : ''}
        ${needsFollowUp ? `
        <div style="margin-top:10px;padding:8px 12px;background:rgba(231,76,60,0.15);border-radius:8px;border:1px solid rgba(231,76,60,0.3);">
          ⏰ آخر تحليل منذ ${daysSince || '90+'} يوماً — المريض يحتاج إلى متابعة دورية
          ${patient.phone ? `
          <button class="btn btn-sm btn-danger no-print" style="margin-right:10px;" onclick="sendWhatsAppReminder('${patient.id}')">📱 إرسال تذكير واتساب</button>` : ''}
        </div>` : ''}
      </div>
      <div style="margin-right:auto;display:flex;flex-direction:column;gap:8px;align-items:flex-end;">
        <span class="badge ${a.statusClass}" style="font-size:1rem;padding:8px 18px;">${a.statusLabel}</span>
        ${a.diagnosis ? `<span class="badge ${a.diagnosis.class}" style="font-size:0.85rem;padding:6px 14px;">${a.diagnosis.label}</span>` : ''}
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
            ${a.diagnosis ? `<span class="badge ${a.diagnosis.class}" style="margin-bottom:6px;">${a.diagnosis.label}</span>` : ''}
            <p>${explanation}</p>
          </div>
        </div>
        <div class="card-title" style="margin-top:14px;">💡 التوصيات الطبية الذكية</div>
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
 * Render tests table - supports multiple test types
 */
function renderTestsTable(patient) {
  const wrap = document.getElementById('testsTableWrap');
  if (!wrap) return;

  const tests = (patient.tests || []).slice().sort((a, b) => new Date(a.date) - new Date(b.date));

  if (!tests.length) {
    wrap.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🔬</div>
        <h3>لا توجد تحاليل مسجلة</h3>
        <p>أضف أول تحليل باستخدام النموذج أدناه</p>
      </div>`;
    return;
  }

  wrap.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>التاريخ</th>
            <th>نوع التحليل</th>
            <th>القيمة</th>
            <th>التقييم</th>
            <th>ملاحظات</th>
            <th>حذف</th>
          </tr>
        </thead>
        <tbody>
          ${tests.map((t, i) => {
            const isLatest = i === tests.length - 1;
            const typeConfig = TEST_TYPES[t.type] || TEST_TYPES.hba1c;
            const rangeInfo = getTestRange(t.type || 'hba1c', t.value || t.hba1c);
            const val = t.value || t.hba1c;

            return `
            <tr>
              <td>${i + 1} ${isLatest ? '<span class="badge badge-new" style="font-size:0.7rem;">أحدث</span>' : ''}</td>
              <td>${formatDate(t.date)}</td>
              <td><strong>${typeConfig.label}</strong></td>
              <td>
                <span class="${rangeInfo.class}" style="font-weight:700;font-size:1.05rem;">${val} ${typeConfig.unit}</span>
              </td>
              <td><span class="badge" style="background:${rangeInfo.color}22;color:${rangeInfo.color};border:1px solid ${rangeInfo.color}44;">${rangeInfo.label}</span></td>
              <td>${escapeHtml(t.notes || '-')}</td>
              <td>
                <button class="btn-icon" title="حذف" onclick="deleteTest('${patient.id}', '${t.id}')">🗑️</button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
}

/**
 * Add a new test (any type) to a patient
 */
function addTest(patientId) {
  const testType = document.getElementById('testType').value;
  const date = document.getElementById('testDate').value;
  const value = document.getElementById('testValue').value;
  const notes = document.getElementById('testNotes').value;

  if (!date || !value || !testType) {
    showToast('الرجاء تحديد نوع التحليل، التاريخ، والقيمة', 'error');
    return;
  }

  const typeConfig = TEST_TYPES[testType];
  const numVal = parseFloat(value);

  if (typeConfig && (numVal < typeConfig.min || numVal > typeConfig.max)) {
    showToast(`القيمة يجب أن تكون بين ${typeConfig.min} و ${typeConfig.max} ${typeConfig.unit}`, 'error');
    return;
  }

  const patient = DB.getPatient(patientId);
  if (!patient) return;

  const test = {
    id: 't_' + Date.now(),
    type: testType,
    date,
    value: numVal.toFixed(testType === 'hba1c' || testType === 'insulin_resistance' || testType === 'kidney' ? 2 : 0),
    // Keep hba1c field for backward compatibility
    hba1c: testType === 'hba1c' ? numVal.toFixed(1) : undefined,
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
  updateDashboardBadge();

  // Update value input placeholder based on selected type
  updateTestValueField();
}

/**
 * Update test value input field based on selected test type
 */
function updateTestValueField() {
  const typeSelect = document.getElementById('testType');
  const valueInput = document.getElementById('testValue');
  const unitLabel = document.getElementById('testValueUnit');
  const referenceGuide = document.getElementById('testReferenceGuide');

  if (!typeSelect || !valueInput) return;

  const testType = typeSelect.value;
  if (!testType) return;

  const config = TEST_TYPES[testType];
  if (!config) return;

  valueInput.min = config.min;
  valueInput.max = config.max;
  valueInput.step = config.step;
  valueInput.placeholder = `مثال: ${config.min + (config.max - config.min) / 3}`;

  if (unitLabel) unitLabel.textContent = config.unit || '';

  // Update reference guide
  if (referenceGuide) {
    const ranges = config.ranges.map((r, i) => {
      const prev = i > 0 ? config.ranges[i-1].max : config.min;
      return `<span style="color:${r.color};margin-left:12px;">● ${prev === config.min ? '< ' + r.max : prev + '–' + r.max} ${config.unit}: ${r.label}</span>`;
    });
    referenceGuide.innerHTML = `<strong>دليل ${config.label}:</strong> ${ranges.join('')}`;
  }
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
 * Render multi-dataset bar chart for all test types
 * مخطط بار متعدد المحاور لجميع أنواع التحاليل
 */
function renderPatientChart(patient) {
  const canvas = document.getElementById('hba1cChart');
  if (!canvas) return;

  const tests = (patient.tests || []).slice().sort((a, b) => new Date(a.date) - new Date(b.date));

  // Destroy old chart
  if (window._patientChart) {
    window._patientChart.destroy();
    window._patientChart = null;
  }

  if (tests.length < 1) {
    canvas.style.display = 'none';
    return;
  }

  canvas.style.display = 'block';

  // Group tests by type
  const typeGroups = {};
  tests.forEach(t => {
    const type = t.type || 'hba1c';
    if (!typeGroups[type]) typeGroups[type] = [];
    typeGroups[type].push(t);
  });

  // Get all unique dates
  const allDates = [...new Set(tests.map(t => t.date))].sort();
  const labels = allDates.map(d => formatDate(d));

  // Chart colors per type
  const typeColors = {
    hba1c: { bg: 'rgba(10,110,110,0.75)', border: '#0a6e6e' },
    fasting: { bg: 'rgba(41,128,185,0.75)', border: '#2980b9' },
    postprandial: { bg: 'rgba(142,68,173,0.75)', border: '#8e44ad' },
    kidney: { bg: 'rgba(231,76,60,0.75)', border: '#e74c3c' },
    liver: { bg: 'rgba(243,156,18,0.75)', border: '#f39c12' },
    insulin_resistance: { bg: 'rgba(39,174,96,0.75)', border: '#27ae60' }
  };

  // Build datasets
  const datasets = Object.entries(typeGroups).map(([type, typeTests]) => {
    const config = TEST_TYPES[type] || TEST_TYPES.hba1c;
    const colors = typeColors[type] || typeColors.hba1c;

    // Map each date to its value (null if no test on that date)
    const data = allDates.map(date => {
      const test = typeTests.find(t => t.date === date);
      return test ? parseFloat(test.value || test.hba1c) : null;
    });

    return {
      label: config.label,
      data,
      backgroundColor: colors.bg,
      borderColor: colors.border,
      borderWidth: 1.5,
      borderRadius: 5,
      spanGaps: false
    };
  });

  window._patientChart = new Chart(canvas, {
    type: 'bar',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          labels: {
            font: { family: 'Cairo, Arial', size: 12 },
            padding: 16,
            usePointStyle: true
          }
        },
        tooltip: {
          rtl: true,
          callbacks: {
            label(ctx) {
              const type = Object.keys(typeGroups)[ctx.datasetIndex];
              const config = TEST_TYPES[type] || TEST_TYPES.hba1c;
              const range = getTestRange(type, ctx.raw);
              return ` ${config.label}: ${ctx.raw} ${config.unit} (${range.label})`;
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
          beginAtZero: false,
          ticks: {
            font: { family: 'Cairo, Arial' },
            callback(val) { return val; }
          },
          grid: { color: 'rgba(0,0,0,0.06)' }
        }
      }
    }
  });
}

// ============================================================
// FOLLOW-UP & WHATSAPP
// ============================================================

/**
 * Send WhatsApp reminder for a patient
 * فتح واتساب برسالة تذكير جاهزة
 */
function sendWhatsAppReminder(patientId) {
  const patient = DB.getPatient(patientId);
  if (!patient) return;

  const a = Analysis.analyze(patient);
  const lastHba1c = a.latest ? `آخر HbA1c: ${a.latest.value || a.latest.hba1c}%` : 'لا يوجد تحليل سابق';

  const message = encodeURIComponent(
    `عميلنا العزيز ${patient.name}،\n\n` +
    `اقترب موعد التحليل الدوري الخاص بك.\n` +
    `${lastHba1c}\n` +
    `يرجى حجز موعد لإجراء التحاليل الدورية.\n\n` +
    `نظام إدارة مرضى السكري 🩺`
  );

  // Format phone number (remove leading zero, add country code if needed)
  let phone = (patient.phone || '').replace(/[^0-9]/g, '');
  if (phone.startsWith('0')) phone = '218' + phone.substring(1); // Libyan default
  if (!phone) {
    showToast('لا يوجد رقم هاتف مسجل لهذا المريض', 'error');
    return;
  }

  window.open(`https://wa.me/${phone}?text=${message}`, '_blank');
}

// ============================================================
// DASHBOARD PAGE
// ============================================================

function initDashboardPage() {
  renderDashboard();
}

/**
 * Render full dashboard
 */
function renderDashboard() {
  const stats = getDashboardStats();
  const patients = DB.getPatients();

  // Get search filter from dashboard search input
  const searchVal = (document.getElementById('dashboardSearch')?.value || '').toLowerCase();

  // Stats counters
  setElText('statTotal', stats.total);
  setElText('statImproved', stats.improved);
  setElText('statWorsened', stats.worsened);
  setElText('statStable', stats.stable + stats.newPt);

  // Warning alerts for deteriorated patients
  const alertsEl = document.getElementById('dashboardAlerts');
  if (alertsEl) {
    let html = '';

    // Deteriorated patients alerts
    if (stats.warningPatients.length) {
      html += stats.warningPatients.map(p => `
        <div class="alert alert-danger">
          ⚠️ المريض <strong>${escapeHtml(p.name)}</strong>
          ${p.fileNumber ? `(${p.fileNumber})` : ''}
          يُظهر تدهوراً في HbA1c.
          <a href="patient.html?id=${p.id}" class="btn btn-sm btn-danger" style="margin-right:12px;">عرض الملف</a>
        </div>`).join('');
    }

    // Follow-up alerts
    if (stats.followUpPatients.length) {
      html += stats.followUpPatients.slice(0, 5).map(({ patient: p, daysSince }) => `
        <div class="alert alert-warning">
          ⏰ المريض <strong>${escapeHtml(p.name)}</strong>
          ${p.fileNumber ? `(${p.fileNumber})` : ''}
          ${daysSince ? `لم يُجرِ تحاليل منذ ${daysSince} يوماً.` : 'لا توجد تحاليل مسجلة.'}
          <a href="patient.html?id=${p.id}" class="btn btn-sm" style="background:#f39c12;color:white;margin-right:8px;">عرض</a>
          ${p.phone ? `<button class="btn btn-sm btn-outline" onclick="sendWhatsAppReminder('${p.id}')">📱 واتساب</button>` : ''}
        </div>`).join('');
    }

    if (!html && stats.total) {
      html = `<div class="alert alert-success">✅ جميع المرضى في حالة مستقرة أو محسّنة.</div>`;
    }

    alertsEl.innerHTML = html;
  }

  // Filter patients by search
  let filteredPatients = patients;
  if (searchVal) {
    filteredPatients = patients.filter(p =>
      p.name.toLowerCase().includes(searchVal) ||
      (p.fileNumber || '').toLowerCase().includes(searchVal)
    );
  }

  // Patient table - sort worsened first, then by name
  const sorted = [...filteredPatients].sort((a, b) => {
    const aA = Analysis.analyze(a);
    const bA = Analysis.analyze(b);
    if (aA.status === 'worsened' && bA.status !== 'worsened') return -1;
    if (bA.status === 'worsened' && aA.status !== 'worsened') return 1;
    return a.name.localeCompare(b.name, 'ar');
  });

  const tableEl = document.getElementById('dashboardTableBody');
  if (!tableEl) return;

  if (!sorted.length) {
    tableEl.innerHTML = `<tr><td colspan="8" class="text-center text-muted" style="padding:30px;">لا يوجد مرضى مطابقون للبحث</td></tr>`;
    return;
  }

  tableEl.innerHTML = sorted.map((p, i) => {
    const a = Analysis.analyze(p);
    const hba1cVal = a.latest ? (a.latest.value || a.latest.hba1c) : '-';
    const hba1cCl = a.latest ? Analysis.hba1cClass(hba1cVal) : '';
    const isWorsened = a.status === 'worsened';
    const followUp = Analysis.needsFollowUp(p);
    const needsFollowUp = followUp === true || (followUp && followUp.needsFollowUp);
    const genderIcon = p.gender === 'female' ? '👩' : p.gender === 'male' ? '👨' : '👤';

    return `
    <tr style="${isWorsened ? 'background:#fff5f5;' : ''}">
      <td>${i + 1}</td>
      <td>
        <strong>${genderIcon} ${escapeHtml(p.name)}</strong><br>
        <small class="text-muted">${p.fileNumber || ''} ${p.age ? '| ' + p.age + ' سنة' : ''}</small>
        ${needsFollowUp ? '<br><span class="badge badge-worsened" style="font-size:0.65rem;margin-top:3px;">⏰ يحتاج متابعة</span>' : ''}
      </td>
      <td>${escapeHtml(p.treatment || '-')}</td>
      <td>
        ${a.latest ? `<span class="${hba1cCl}" style="font-size:1.1rem;font-weight:800;">${hba1cVal}%</span>
        <br><small class="text-muted">${formatDate(a.latest.date)}</small>` : '<span class="text-muted">-</span>'}
      </td>
      <td>
        ${a.diagnosis ? `<span class="badge ${a.diagnosis.class}">${a.diagnosis.label}</span>` : '-'}
      </td>
      <td><span class="badge ${a.statusClass}">${a.statusLabel}</span></td>
      <td>${(p.tests || []).length}</td>
      <td>
        <a href="patient.html?id=${p.id}" class="btn btn-primary btn-sm">📋 عرض</a>
        ${p.phone ? `<button class="btn btn-sm btn-outline" onclick="sendWhatsAppReminder('${p.id}')" title="إرسال تذكير واتساب" style="margin-top:4px;">📱</button>` : ''}
      </td>
    </tr>`;
  }).join('');
}

// ============================================================
// REPORT GENERATION - التقرير المحسّن
// ============================================================

/**
 * Build and render the printable/PDF report with enhanced data
 */
function generateReport(patientId) {
  const patient = DB.getPatient(patientId);
  if (!patient) return;

  const a = Analysis.analyze(patient);
  // Filter only HbA1c for main analysis, show all in table
  const allTests = (patient.tests || []).slice().sort((x, y) => new Date(x.date) - new Date(y.date));
  const hba1cTests = allTests.filter(t => !t.type || t.type === 'hba1c');
  const recs = Analysis.getRecommendations(patient, a);
  const explanation = Analysis.getExplanation(patient, a);
  const reportDate = new Date().toLocaleDateString('ar-SA', { year: 'numeric', month: 'long', day: 'numeric' });

  const genderLabel = patient.gender === 'female' ? 'أنثى' : patient.gender === 'male' ? 'ذكر' : '-';
  const smokerLabel = patient.smoker === 'yes' ? 'نعم 🚭' : 'لا';
  const medsDisplay = (patient.medications || []).join('، ') || '-';

  const container = document.getElementById('reportContent');
  if (!container) return;

  // Build test rows for all test types
  const testRows = allTests.map((t, i) => {
    const typeConfig = TEST_TYPES[t.type || 'hba1c'] || TEST_TYPES.hba1c;
    const rangeInfo = getTestRange(t.type || 'hba1c', t.value || t.hba1c);
    const val = t.value || t.hba1c;
    return `
    <tr>
      <td>${i + 1}</td>
      <td>${formatDate(t.date)}</td>
      <td><strong>${typeConfig.label}</strong></td>
      <td style="font-weight:700;color:${rangeInfo.color}">${val} ${typeConfig.unit}</td>
      <td>${rangeInfo.label}</td>
      <td>${escapeHtml(t.notes || '-')}</td>
    </tr>`;
  }).join('');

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

    <!-- PATIENT INFO - ENHANCED -->
    <div class="report-section">
      <div class="report-section-title">👤 بيانات المريض</div>
      <div class="report-info-grid">
        <div class="report-info-item"><span class="label">الاسم الكامل:</span><span>${escapeHtml(patient.name)}</span></div>
        <div class="report-info-item"><span class="label">رقم الملف:</span><span style="font-family:monospace;">${patient.fileNumber || patient.id}</span></div>
        <div class="report-info-item"><span class="label">رقم الهاتف:</span><span>${escapeHtml(patient.phone || '-')}</span></div>
        <div class="report-info-item"><span class="label">العمر:</span><span>${patient.age || '-'} سنة</span></div>
        <div class="report-info-item"><span class="label">الوزن:</span><span>${patient.weight || '-'} كغ</span></div>
        <div class="report-info-item"><span class="label">الجنس:</span><span>${genderLabel}</span></div>
        <div class="report-info-item"><span class="label">التدخين:</span><span>${smokerLabel}</span></div>
        <div class="report-info-item"><span class="label">نوع العلاج:</span><span>${escapeHtml(patient.treatment || '-')}</span></div>
        <div class="report-info-item" style="grid-column:1/-1"><span class="label">الأدوية:</span><span>${escapeHtml(medsDisplay)}</span></div>
        ${patient.diet ? `<div class="report-info-item" style="grid-column:1/-1"><span class="label">النظام الغذائي:</span><span>${escapeHtml(patient.diet)}</span></div>` : ''}
        ${patient.notes ? `<div class="report-info-item" style="grid-column:1/-1"><span class="label">ملاحظات:</span><span>${escapeHtml(patient.notes)}</span></div>` : ''}
      </div>
    </div>

    <!-- DIAGNOSIS & STATUS -->
    <div class="report-section">
      <div class="report-section-title">🩺 التشخيص والحالة</div>
      <div class="report-analysis-box" style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
        <div>
          <p style="font-size:0.85rem;color:#666;">التشخيص</p>
          <p style="font-size:1.2rem;font-weight:700;color:${a.diagnosis ? a.diagnosis.color || '#333' : '#333'}">
            ${a.diagnosis ? a.diagnosis.label : 'لا يوجد تحاليل'}
          </p>
        </div>
        <div>
          <p style="font-size:0.85rem;color:#666;">الحالة مقارنةً بالسابق</p>
          <p style="font-size:1.2rem;font-weight:700;color:${statusColors[a.status] || '#333'}">
            ${a.statusLabel}
          </p>
        </div>
        ${a.latest ? `
        <div>
          <p style="font-size:0.85rem;color:#666;">آخر HbA1c</p>
          <p style="font-size:1.2rem;font-weight:700;color:${hba1cBarColor(a.latest.value || a.latest.hba1c)}">
            ${a.latest.value || a.latest.hba1c}%
          </p>
        </div>
        <div>
          <p style="font-size:0.85rem;color:#666;">التغيير</p>
          <p style="font-size:1rem;font-weight:600;">${a.change !== null ? a.changeText : '-'}</p>
        </div>` : ''}
      </div>
    </div>

    <!-- TESTS TABLE - ALL TYPES -->
    <div class="report-section">
      <div class="report-section-title">🔬 سجل التحاليل (${allTests.length} قياس)</div>
      ${allTests.length ? `
      <div class="table-wrap">
        <table class="report-table">
          <thead>
            <tr>
              <th>#</th>
              <th>التاريخ</th>
              <th>نوع التحليل</th>
              <th>القيمة</th>
              <th>التقييم</th>
              <th>ملاحظات</th>
            </tr>
          </thead>
          <tbody>${testRows}</tbody>
        </table>
      </div>` : `<div class="alert alert-info">لا توجد تحاليل مسجلة.</div>`}
    </div>

    <!-- CHART -->
    ${allTests.length >= 2 ? `
    <div class="report-section">
      <div class="report-section-title">📊 مخطط التحاليل عبر الزمن</div>
      <div id="reportChartWrap" style="text-align:center;padding:10px 0;">
        <div class="spinner" style="margin:20px auto;"></div>
        <p style="color:var(--text-muted);font-size:0.82rem;">جاري رسم المخطط...</p>
      </div>
    </div>` : ''}

    <!-- ANALYSIS EXPLANATION -->
    <div class="report-section">
      <div class="report-section-title">📊 تحليل الحالة السريري</div>
      <div class="report-analysis-box">
        <p style="line-height:1.9;">${explanation}</p>
      </div>
    </div>

    <!-- RECOMMENDATIONS - SMART & DYNAMIC -->
    <div class="report-section">
      <div class="report-section-title">💡 التوصيات الطبية الذكية</div>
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
  if (allTests.length >= 2) {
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
 * Render a bar chart image inside the report
 */
function renderReportChart(patient) {
  const wrap = document.getElementById('reportChartWrap');
  if (!wrap) return;

  const tests = (patient.tests || []).slice().sort((a, b) => new Date(a.date) - new Date(b.date));
  if (tests.length < 2) { wrap.innerHTML = ''; return; }

  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 320;
  canvas.style.display = 'none';
  document.body.appendChild(canvas);

  // Group by type
  const typeGroups = {};
  tests.forEach(t => {
    const type = t.type || 'hba1c';
    if (!typeGroups[type]) typeGroups[type] = [];
    typeGroups[type].push(t);
  });

  const allDates = [...new Set(tests.map(t => t.date))].sort();
  const labels = allDates.map(d => formatDate(d));

  const typeColors = {
    hba1c: { bg: 'rgba(10,110,110,0.75)', border: '#0a6e6e' },
    fasting: { bg: 'rgba(41,128,185,0.75)', border: '#2980b9' },
    postprandial: { bg: 'rgba(142,68,173,0.75)', border: '#8e44ad' },
    kidney: { bg: 'rgba(231,76,60,0.75)', border: '#e74c3c' },
    liver: { bg: 'rgba(243,156,18,0.75)', border: '#f39c12' },
    insulin_resistance: { bg: 'rgba(39,174,96,0.75)', border: '#27ae60' }
  };

  const datasets = Object.entries(typeGroups).map(([type, typeTests]) => {
    const config = TEST_TYPES[type] || TEST_TYPES.hba1c;
    const colors = typeColors[type] || typeColors.hba1c;
    const data = allDates.map(date => {
      const test = typeTests.find(t => t.date === date);
      return test ? parseFloat(test.value || test.hba1c) : null;
    });
    return {
      label: config.label,
      data,
      backgroundColor: colors.bg,
      borderColor: colors.border,
      borderWidth: 1.5,
      borderRadius: 4,
      spanGaps: false
    };
  });

  const reportChart = new Chart(canvas, {
    type: 'bar',
    data: { labels, datasets },
    options: {
      responsive: false,
      animation: {
        onComplete() {
          try {
            const imgData = canvas.toDataURL('image/png');
            wrap.innerHTML = `
              <img src="${imgData}"
                style="max-width:100%;height:auto;border-radius:8px;border:1px solid #d1dde8;"
                alt="مخطط التحاليل">`;
          } catch(e) {
            wrap.innerHTML = '<p style="color:#999;font-size:0.82rem;">تعذّر عرض الرسم البياني في التقرير.</p>';
          } finally {
            reportChart.destroy();
            canvas.remove();
          }
        }
      },
      plugins: {
        legend: { display: true, labels: { font: { family: 'Arial', size: 11 } } },
        tooltip: { enabled: false }
      },
      scales: {
        x: { ticks: { font: { family: 'Arial', size: 10 }, maxRotation: 25 } },
        y: { beginAtZero: false, ticks: { font: { family: 'Arial', size: 10 } } }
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
 * Generate QR code with enhanced patient summary
 */
function generateQRCode(patient, analysisResult) {
  const container = document.getElementById('qrCodeContainer');
  if (!container) return;

  const a = analysisResult;
  const latestVal = a.latest ? (a.latest.value || a.latest.hba1c) : '-';

  const summary = [
    'المريض: ' + patient.name,
    'رقم الملف: ' + (patient.fileNumber || '-'),
    'الهاتف: ' + (patient.phone || '-'),
    'العمر: ' + (patient.age || '-'),
    'الجنس: ' + (patient.gender === 'female' ? 'أنثى' : patient.gender === 'male' ? 'ذكر' : '-'),
    'التدخين: ' + (patient.smoker === 'yes' ? 'نعم' : 'لا'),
    'العلاج: ' + (patient.treatment || '-'),
    a.latest ? ('HbA1c: ' + latestVal + '% (' + a.latest.date + ')') : 'لا تحاليل HbA1c',
    'التشخيص: ' + (a.diagnosis ? a.diagnosis.label : '-'),
    'الحالة: ' + a.statusLabel,
    'التحاليل: ' + (patient.tests || []).length,
    'التقرير: ' + new Date().toLocaleDateString('ar-SA')
  ].join('\n');

  if (typeof QRCode !== 'undefined' && typeof QRCode.toDataURL === 'function') {
    QRCode.toDataURL(summary, {
      width: 100, margin: 1,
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
  } else {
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
 * Download report as PDF using html2canvas + jsPDF
 */
function downloadPDF(patientId) {
  const patient = DB.getPatient(patientId);
  if (!patient) return;

  showToast('جاري إنشاء ملف PDF...', 'info');

  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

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
// PAGE INITIALIZATION
// ============================================================

document.addEventListener('DOMContentLoaded', function () {
  const body = document.body;
  const page = body.dataset.page;

  // Set today's date as default for test form
  const testDateInput = document.getElementById('testDate');
  if (testDateInput && !testDateInput.value) {
    testDateInput.value = new Date().toISOString().split('T')[0];
  }

  // Wire up test type change to update value field
  const testTypeSelect = document.getElementById('testType');
  if (testTypeSelect) {
    testTypeSelect.addEventListener('change', updateTestValueField);
  }

  if (page === 'index') initIndexPage();
  else if (page === 'dashboard') initDashboardPage();
  else if (page === 'patient') initPatientPage();

  updateDashboardBadge();

  // Search input listener (index page)
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', searchPatients);
  }

  // Dashboard search input
  const dashboardSearch = document.getElementById('dashboardSearch');
  if (dashboardSearch) {
    dashboardSearch.addEventListener('input', renderDashboard);
  }

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeEditModal();
  });
});

// ============================================================
// GLOBAL FUNCTION EXPORTS
// ============================================================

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
window.sendWhatsAppReminder = sendWhatsAppReminder;
window.updateTestValueField = updateTestValueField;
