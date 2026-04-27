/**
 * server.js - خادم Node.js لإرسال رسائل SMS عبر Twilio
 * Diabetes Management System - SMS Backend
 *
 * الإعداد:
 * 1. npm install express twilio cors dotenv
 * 2. أنشئ ملف .env بالبيانات التالية
 * 3. node server.js
 *
 * ملف .env المطلوب:
 * TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
 * TWILIO_AUTH_TOKEN=your_auth_token_here
 * TWILIO_PHONE_NUMBER=+1234567890
 * PORT=3001
 */

const express = require('express');
const twilio = require('twilio');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// ============================================================
// MIDDLEWARE
// ============================================================

// تفعيل CORS للسماح بالطلبات من الواجهة الأمامية
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:5500', 'file://'],
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type']
}));

// تفسير JSON body
app.use(express.json());

// ============================================================
// TWILIO CLIENT SETUP
// ============================================================

// التحقق من وجود بيانات Twilio
if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) {
  console.error('⚠️  تحذير: بيانات Twilio غير مضبوطة في ملف .env');
  console.error('   TWILIO_ACCOUNT_SID و TWILIO_AUTH_TOKEN مطلوبان');
}

const twilioClient = process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN
  ? twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN)
  : null;

// ============================================================
// HELPER FUNCTIONS
// ============================================================

/**
 * Format phone number for international use
 * تنسيق رقم الهاتف للاستخدام الدولي
 */
function formatPhoneNumber(phone, defaultCountryCode = '218') {
  // Remove all non-digit characters
  let cleaned = phone.replace(/[^0-9]/g, '');

  // Handle Libyan numbers starting with 0
  if (cleaned.startsWith('0') && cleaned.length === 10) {
    cleaned = defaultCountryCode + cleaned.substring(1);
  }

  // Add + if not present
  if (!cleaned.startsWith('+')) {
    cleaned = '+' + cleaned;
  }

  return cleaned;
}

/**
 * Build reminder SMS message in Arabic
 * بناء رسالة تذكير بالعربية
 */
function buildReminderMessage(patientName, lastHba1c, lastTestDate) {
  const dateStr = lastTestDate
    ? new Date(lastTestDate).toLocaleDateString('ar-SA', { year: 'numeric', month: 'long', day: 'numeric' })
    : null;

  let message = `عميلنا العزيز ${patientName}،\n\n`;
  message += `اقترب موعد تحليلك الدوري لمتابعة مستوى السكر التراكمي.\n`;

  if (lastHba1c) {
    message += `آخر قيمة HbA1c لديك: ${lastHba1c}%`;
    if (dateStr) message += ` (${dateStr})`;
    message += `\n`;
  }

  message += `\nيرجى حجز موعد لإجراء التحاليل الدورية مع طبيبك المعالج.\n`;
  message += `الإهمال في المتابعة قد يؤثر سلباً على صحتك.\n\n`;
  message += `نظام إدارة مرضى السكري 🩺`;

  return message;
}

// ============================================================
// API ROUTES
// ============================================================

/**
 * POST /send-sms
 * إرسال رسالة SMS تذكير للمريض
 *
 * Request body:
 * {
 *   patientName: string,
 *   phone: string,
 *   lastHba1c?: string,
 *   lastTestDate?: string,
 *   customMessage?: string  // اختياري: رسالة مخصصة
 * }
 */
app.post('/send-sms', async (req, res) => {
  const { patientName, phone, lastHba1c, lastTestDate, customMessage } = req.body;

  // التحقق من البيانات المطلوبة
  if (!patientName || !phone) {
    return res.status(400).json({
      success: false,
      error: 'اسم المريض ورقم الهاتف مطلوبان'
    });
  }

  // التحقق من إعداد Twilio
  if (!twilioClient) {
    return res.status(500).json({
      success: false,
      error: 'خدمة SMS غير مضبوطة. يرجى إعداد بيانات Twilio في ملف .env'
    });
  }

  try {
    // تنسيق رقم الهاتف
    const formattedPhone = formatPhoneNumber(phone);

    // بناء الرسالة
    const messageBody = customMessage || buildReminderMessage(patientName, lastHba1c, lastTestDate);

    // إرسال الرسالة عبر Twilio
    const message = await twilioClient.messages.create({
      body: messageBody,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: formattedPhone
    });

    console.log(`✅ SMS sent to ${formattedPhone} | SID: ${message.sid}`);

    res.json({
      success: true,
      messageSid: message.sid,
      to: formattedPhone,
      status: message.status,
      message: 'تم إرسال الرسالة بنجاح'
    });

  } catch (error) {
    console.error('❌ SMS Error:', error.message);

    res.status(500).json({
      success: false,
      error: error.message,
      code: error.code || null,
      message: 'فشل إرسال الرسالة. تحقق من رقم الهاتف وبيانات Twilio.'
    });
  }
});

/**
 * POST /send-bulk-sms
 * إرسال رسائل SMS لعدة مرضى دفعة واحدة
 *
 * Request body:
 * {
 *   patients: [
 *     { name: string, phone: string, lastHba1c?: string, lastTestDate?: string }
 *   ]
 * }
 */
app.post('/send-bulk-sms', async (req, res) => {
  const { patients } = req.body;

  if (!patients || !Array.isArray(patients) || patients.length === 0) {
    return res.status(400).json({
      success: false,
      error: 'قائمة المرضى مطلوبة'
    });
  }

  if (!twilioClient) {
    return res.status(500).json({
      success: false,
      error: 'خدمة SMS غير مضبوطة'
    });
  }

  const results = [];

  for (const patient of patients) {
    if (!patient.name || !patient.phone) {
      results.push({ patient: patient.name, success: false, error: 'بيانات ناقصة' });
      continue;
    }

    try {
      const formattedPhone = formatPhoneNumber(patient.phone);
      const messageBody = buildReminderMessage(patient.name, patient.lastHba1c, patient.lastTestDate);

      const message = await twilioClient.messages.create({
        body: messageBody,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: formattedPhone
      });

      results.push({
        patient: patient.name,
        phone: formattedPhone,
        success: true,
        messageSid: message.sid
      });

      // تأخير بسيط بين الرسائل لتجنب تجاوز حدود الطلبات
      await new Promise(resolve => setTimeout(resolve, 200));

    } catch (error) {
      results.push({
        patient: patient.name,
        success: false,
        error: error.message
      });
    }
  }

  const successCount = results.filter(r => r.success).length;

  res.json({
    success: true,
    sent: successCount,
    failed: results.length - successCount,
    results,
    message: `تم إرسال ${successCount} من أصل ${results.length} رسالة`
  });
});

/**
 * GET /health
 * فحص حالة الخادم
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'نظام إدارة مرضى السكري - خدمة SMS',
    twilioConfigured: !!twilioClient,
    timestamp: new Date().toISOString()
  });
});

/**
 * GET /
 * الصفحة الرئيسية للـ API
 */
app.get('/', (req, res) => {
  res.json({
    name: 'Diabetes Management SMS API',
    version: '2.0',
    endpoints: {
      'POST /send-sms': 'إرسال رسالة تذكير لمريض واحد',
      'POST /send-bulk-sms': 'إرسال رسائل لعدة مرضى',
      'GET /health': 'فحص حالة الخادم'
    }
  });
});

// ============================================================
// START SERVER
// ============================================================

app.listen(PORT, () => {
  console.log('');
  console.log('🩺 نظام إدارة مرضى السكري - خادم SMS');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`✅ الخادم يعمل على المنفذ: ${PORT}`);
  console.log(`🌐 URL: http://localhost:${PORT}`);
  console.log(`📱 Twilio: ${twilioClient ? '✅ مضبوط' : '❌ غير مضبوط (راجع .env)'}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('');
});

module.exports = app;
