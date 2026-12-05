/* ============================================================
   نظام إدارة سيارات الإسعاف — النواة المشتركة
   بدون أي مكتبات خارجية. يعمل من الملف مباشرة أو من استضافة.
   ============================================================ */
(function (global) {
  'use strict';

  /* ---------------- أدوات عامة ---------------- */

  var AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
                   'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  function uid(prefix) {
    return (prefix || 'x') + '_' + Date.now().toString(36) + '_' +
           Math.random().toString(36).slice(2, 8);
  }

  function esc(s) {
    if (s === null || s === undefined) return '';
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // "2026-08-21" -> كائن تاريخ محلي (تفادي انزياح المنطقة الزمنية)
  function parseDay(iso) {
    if (!iso) return null;
    var p = String(iso).split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }

  function toISODay(d) {
    if (!d) return '';
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function today() { return toISODay(new Date()); }
  function shiftDayISO(iso, n) { var d = parseDay(iso); d.setDate(d.getDate() + n); return toISODay(d); }

  function fmtDay(iso) {
    var d = parseDay(iso);
    if (!d) return '—';
    return AR_DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + AR_MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }

  function fmtDayShort(iso) {
    var d = parseDay(iso);
    if (!d) return '—';
    return AR_DAYS[d.getDay()] + ' ' + d.getDate() + '/' + (d.getMonth() + 1);
  }

  // "16:30" -> "٤:٣٠ م" بصيغة عربية مقروءة
  function fmtTime(hhmm) {
    if (!hhmm) return '—';
    var p = String(hhmm).split(':');
    var h = +p[0], m = p[1] || '00';
    var suffix = h < 12 ? 'ص' : 'م';
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    return h12 + ':' + m + ' ' + suffix;
  }

  function fmtStamp(ts) {
    if (!ts) return '—';
    var d = new Date(ts);
    return fmtDayShort(toISODay(d)) + ' — ' +
           fmtTime(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'));
  }

  function fmtClock(ts) {
    if (!ts) return '—';
    var d = new Date(ts);
    return fmtTime(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'));
  }

  // "منذ كام" بالعربي
  function ago(ts) {
    if (!ts) return 'لا يوجد';
    var s = Math.floor((Date.now() - ts) / 1000);
    if (s < 0) s = 0;
    if (s < 45) return 'الآن';
    if (s < 90) return 'منذ دقيقة';
    var m = Math.round(s / 60);
    if (m < 60) return 'منذ ' + m + ' دقيقة';
    var h = Math.round(m / 60);
    if (h < 24) return 'منذ ' + h + ' ساعة';
    var d = Math.round(h / 24);
    return 'منذ ' + d + ' يوم';
  }

  /* مدة بالدقايق -> نص عربي مقروء ("٣ ساعات و١٥ دقيقة") */
  function fmtMins(m) {
    m = Math.round(Math.abs(Number(m) || 0));
    if (m < 60) return m + ' دقيقة';
    var h = Math.floor(m / 60), r = m % 60;
    var hs = h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : (h <= 10 ? h + ' ساعات' : h + ' ساعة');
    return hs + (r ? ' و' + r + ' دقيقة' : '');
  }

  function money(n) {
    n = Number(n) || 0;
    return n.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' ج';
  }

  function num(n, digits) {
    n = Number(n) || 0;
    return n.toLocaleString('en-US', { maximumFractionDigits: digits === undefined ? 1 : digits });
  }

  /* المسافة بين نقطتين بالمتر — صيغة هافرساين */
  function distance(lat1, lng1, lat2, lng2) {
    if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return null;
    var R = 6371000;
    var toRad = Math.PI / 180;
    var dLat = (lat2 - lat1) * toRad;
    var dLng = (lng2 - lng1) * toRad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  function fmtDistance(m) {
    if (m == null) return '—';
    if (m < 1000) return m + ' م';
    return (m / 1000).toFixed(m < 10000 ? 2 : 1) + ' كم';
  }

  /* استخراج إحداثيات من رابط جوجل مابس أو نص "30.09, 31.32" */
  function parseCoords(text) {
    if (!text) return null;
    text = String(text).trim();
    var pats = [
      /@(-?\d+\.\d+),\s*(-?\d+\.\d+)/,          // .../@30.089,31.328,17z
      /[?&]q=(-?\d+\.\d+),\s*(-?\d+\.\d+)/,      // ...?q=30.089,31.328
      /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,          // ...!3d30.089!4d31.328
      /^\s*(-?\d+\.\d+)\s*[, ]\s*(-?\d+\.\d+)\s*$/
    ];
    for (var i = 0; i < pats.length; i++) {
      var m = text.match(pats[i]);
      if (m) {
        var la = parseFloat(m[1]), ln = parseFloat(m[2]);
        if (la >= -90 && la <= 90 && ln >= -180 && ln <= 180) return { lat: la, lng: ln };
      }
    }
    return null;
  }

  /* ---------------- المخزن ---------------- */

  var NS = 'amb_v1_';

  /* رقم نسخة الكود اللي شغالة على الجهاز ده — من ?v= في رابط core.js */
  var APP_VER = (function () {
    try {
      var s = document.currentScript && document.currentScript.src;
      var m = s && s.match(/[?&]v=(\d+)/);
      return m ? m[1] : '';
    } catch (e) { return ''; }
  })();

  var COLLECTIONS = ['vehicles', 'staff', 'venues', 'assignments',
                     'attendance', 'maintenance', 'fuel', 'incidents', 'tracks', 'payouts',
                     'dayReports', 'cash'];

  /* ---------------- سجل التعديلات (من عمل إيه، من أنهي جهاز، ومتى) ----------------
     كل إضافة أو تعديل أو حذف بيتكتب له سجل مستقل في مجموعة «audit» وبيتزامن
     مع باقي الأجهزة. السجلات بتتضاف بس — مفيش شاشة بتعدّل أو تمسح منها.
     مفيش حسابات مستخدمين في النظام، فالهوية هنا هي الجهاز: كل جهاز بياخد
     رقم ثابت واسم يقدر المدير يغيّره. */

  var AUDIT_COL = 'audit';
  var AUDIT_OFF = { tracks: 1, audit: 1 };     /* مسار السيارات ضخم ومش «تعديل» */
  var AUDIT_KEEP_DAYS = 90;                    /* المعروض محلياً؛ السحابة بتحتفظ بكل حاجة */
  var AUDIT_MAX_LOCAL = 4000;

  var COL_NAMES = {
    vehicles: 'السيارات', staff: 'الأفراد', venues: 'الملاعب والأندية', assignments: 'جدول المباريات',
    attendance: 'الحضور والانصراف', maintenance: 'الصيانة', fuel: 'التفويل', incidents: 'البلاغات والملاحظات',
    payouts: 'مستحقات الفريق', dayReports: 'تقارير اليوم', cash: 'الخزنة', settings: 'الإعدادات', system: 'النظام'
  };

  var FIELD_NAMES = {
    name: 'الاسم', plate: 'اللوحة', model: 'الموديل', year: 'سنة الصنع', status: 'الحالة', odometer: 'العداد',
    fuelType: 'نوع الوقود', tankSize: 'سعة التانك', color: 'اللون', notes: 'ملاحظات', role: 'الوظيفة',
    phone: 'الموبايل', nid: 'الرقم القومي', ratePerJob: 'مكافأة المباراة', bonusPerJob: 'بونص المباراة',
    license: 'رقم الرخصة', licenseExp: 'انتهاء الرخصة', address: 'العنوان', countsAttendance: 'يُحسب في الحضور',
    contact: 'مسؤول التواصل', defaultFee: 'مبلغ المباراة الافتراضي', radius: 'نطاق الموقع', lat: 'خط العرض',
    lng: 'خط الطول', date: 'التاريخ', time: 'الوقت', duration: 'المدة (دقيقة)', venueId: 'الملعب',
    vehicleId: 'السيارة', sport: 'الرياضة', fee: 'مبلغ المباراة', crew: 'الطاقم', scope: 'النطاق',
    payStatus: 'حالة التحصيل', payMethod: 'طريقة الدفع', payAmount: 'المبلغ المستلم', payDate: 'تاريخ الاستلام',
    payTo: 'مين استلم', payRef: 'رقم التحويل', payDue: 'موعد دفع النادي', payNotes: 'ملاحظات التحصيل',
    payCrew: 'مكافآت الطاقم', payExtra: 'مصاريف تانية', payExtraNote: 'سبب المصاريف', sportRates: 'المكافآت حسب الرياضة',
    amount: 'المبلغ', category: 'البند', dir: 'داخل / خارج', counted: 'المعدود فعلاً',
    staffId: 'الفرد', kind: 'النوع', note: 'ملاحظة', type: 'النوع', cost: 'التكلفة', workshop: 'الورشة',
    parts: 'قطع الغيار', nextDate: 'الصيانة الجاية (تاريخ)', nextKm: 'الصيانة الجاية (عداد)',
    liters: 'اللترات', price: 'سعر اللتر', total: 'الإجمالي', station: 'المحطة', driverId: 'السائق',
    description: 'الوصف', severity: 'الخطورة', from: 'من', to: 'إلى', jobs: 'عدد المباريات', rate: 'الأجر',
    earned: 'المستحق', autoBonus: 'البونص التلقائي', bonus: 'بونص يدوي', bonusReason: 'سبب البونص',
    deduction: 'الخصم', deductionReason: 'سبب الخصم', paidDate: 'تاريخ الصرف', method: 'طريقة الصرف',
    text: 'النص', durationSec: 'مدة التسجيل (ث)', company: 'اسم الشركة', garage: 'الجراج',
    defaultRadius: 'النطاق الافتراضي', pingSeconds: 'فترة إرسال الموقع', lateGraceMin: 'سماحية التأخير (دقيقة)',
    arriveBeforeMin: 'الوصول قبل المباراة (دقيقة)', weekStart: 'بداية الأسبوع', defaultRates: 'المكافآت الافتراضية',
    bonusRule: 'قاعدة البونص', defaultBonuses: 'البونص الافتراضي', ownerPin: 'الرقم السري للقفل', admins: 'حسابات المديرين', acct: 'حساب الدخول', acctReq: 'طلب تسجيل', staffLogin: 'الدخول بالحساب للفريق'
  };
  /* حقول إعدادات اسمها بيتكرر مع حقل مهمة (autoBonus) — نفرّق بالمجموعة */
  var SETTINGS_FIELD_NAMES = { autoBonus: 'بونص تلقائي لكل مباراة', bonusPerJob: 'قيمة البونص العامة' };

  var AUDIT_SKIP_KEYS = { _id: 1, _ts: 1, _del: 1, acctLast: 1, cBy: 1, cAt: 1 };   /* آخر دخول بيتغير مع كل دخول — مش تعديل */
  var AUDIT_SECRET = { ownerPin: 1, admins: 1, acct: 1 };          /* بنسجّل إنه اتغيّر من غير ما نكتب قيمته */
  var LOCK_COLS = { assignments: 1, cash: 1, fuel: 1, maintenance: 1 };   /* فلوسها بتتقفل مع اعتماد اليوم */
  var LOCK_PAY_KEYS = { payStatus: 1, payDate: 1, payMethod: 1, payAmount: 1, payNote: 1, payTo: 1 };   /* التحصيل بيتقفل على يوم التحصيل */

  var ID_COLS = { venueId: 'venues', vehicleId: 'vehicles', staffId: 'staff', driverId: 'staff' };

  function fieldName(col, k) {
    if (col === 'settings' && SETTINGS_FIELD_NAMES[k]) return SETTINGS_FIELD_NAMES[k];
    return FIELD_NAMES[k] || k;
  }

  function hash(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  /* لقطة مسطّحة للسجل: مفتاح -> [بصمة المقارنة، النص المعروض].
     النصوص الطويلة (تسجيلات صوتية base64 مثلاً) بتتختصر عشان الذاكرة. */
  function auditSnap(rec) {
    var m = {};
    if (!rec) return m;
    Object.keys(rec).forEach(function (k) {
      if (AUDIT_SKIP_KEYS[k]) return;
      var v = rec[k];
      if (v === undefined) return;
      var s = (v !== null && typeof v === 'object') ? JSON.stringify(v) : String(v === null ? '' : v);
      if (s.length > 160) m[k] = [s.length + ':' + hash(s), s.slice(0, 140) + '…'];
      else m[k] = [s, s];
    });
    return m;
  }

  /* قيمة مقروءة للعرض — بتحوّل المعرّفات لأسماء */
  function auditShow(col, k, raw) {
    if (raw === undefined || raw === null || raw === '') return '—';
    var s = String(raw);
    if (raw === 'true') return 'نعم';
    if (raw === 'false') return 'لا';
    if (ID_COLS[k]) {
      var r = Store.byId(ID_COLS[k], s);
      return r && !r._del && r.name ? r.name : '(محذوف)';
    }
    if (k === 'crew') {
      try {
        var arr = JSON.parse(s);
        if (Array.isArray(arr)) {
          return arr.map(function (id) {
            var r = Store.byId('staff', id); return r && !r._del && r.name ? r.name : '(محذوف)';
          }).join('، ') || '—';
        }
      } catch (e) { }
    }
    if (k === 'payCrew') {
      try {
        var pc = JSON.parse(s);
        return Object.keys(pc).map(function (id) {
          var r = Store.byId('staff', id);
          return (r && !r._del && r.name ? r.name : '(محذوف)') + ' ' + pc[id];
        }).join('، ') || '—';
      } catch (e) { }
    }
    if (k === 'ownerPin') return '••••';
    if (k === 'audio') return 'تسجيل صوتي';
    return s.length > 140 ? s.slice(0, 140) + '…' : s;
  }

  function auditDiff(col, prev, cur) {
    var out = [];
    var keys = {};
    Object.keys(prev || {}).concat(Object.keys(cur || {})).forEach(function (k) { keys[k] = 1; });
    Object.keys(keys).forEach(function (k) {
      var a = prev && prev[k], b = cur && cur[k];
      var af = a ? a[0] : '', bf = b ? b[0] : '';
      if (af === bf) return;
      var secret = AUDIT_SECRET[k];
      out.push([fieldName(col, k),
                secret ? '' : auditShow(col, k, a ? a[1] : ''),
                secret ? '' : auditShow(col, k, b ? b[1] : '')]);
    });
    return out;
  }

  /* اسم يعرّف السجل لشخص بيقرأ السجل — مش معرّف تقني */
  function auditLabel(col, rec) {
    if (!rec) return '';
    function nm(c, id) { var r = id && Store.byId(c, id); return r && !r._del ? r.name : ''; }
    var s;
    switch (col) {
      case 'vehicles': s = rec.name + (rec.plate ? ' (' + rec.plate + ')' : ''); break;
      case 'staff':    s = rec.name + (rec.role ? ' — ' + rec.role : ''); break;
      case 'venues':   s = rec.name; break;
      case 'assignments':
        s = (nm('venues', rec.venueId) || 'مهمة') + ' — ' + (rec.date || '') + ' ' + (rec.time || ''); break;
      case 'attendance':
        s = (nm('staff', rec.staffId) || 'فرد') + ' — ' + (rec.kind || '') + ' ' + (rec.date || ''); break;
      case 'maintenance':
        s = (nm('vehicles', rec.vehicleId) || 'سيارة') + ' — ' + (rec.type || 'صيانة'); break;
      case 'fuel':
        s = (nm('vehicles', rec.vehicleId) || 'سيارة') + ' — ' + (rec.date || '') + (rec.liters ? ' (' + rec.liters + ' لتر)' : ''); break;
      case 'incidents':
        s = (nm('vehicles', rec.vehicleId) || 'سيارة') + ' — ' + (rec.type || rec.kind || 'بلاغ'); break;
      case 'payouts':
        s = (nm('staff', rec.staffId) || 'فرد') + ' — ' + (rec.from || '') + ' → ' + (rec.to || ''); break;
      case 'dayReports':
        s = (rec.date || '') + ' — ' + (rec.kind === 'voice' ? 'تسجيل صوتي' : 'ملاحظة'); break;
      case 'cash':
        s = (rec.category || 'حركة خزنة') + ' — ' + (rec.date || '') + (rec.amount ? ' (' + rec.amount + ' ج)' : ''); break;
      default: s = rec.name || rec._id;
    }
    return String(s || rec._id || '').replace(/\s+/g, ' ').trim();
  }

  var Device = {
    _d: null,

    _autoName: function () {
      var ua = (navigator && navigator.userAgent) || '';
      var os = /Windows/i.test(ua) ? 'ويندوز' : /Android/i.test(ua) ? 'أندرويد' :
               /iPhone/i.test(ua) ? 'آيفون' : /iPad/i.test(ua) ? 'آيباد' :
               /Mac/i.test(ua) ? 'ماك' : /Linux/i.test(ua) ? 'لينكس' : 'جهاز';
      var br = /Edg\//i.test(ua) ? 'Edge' : /OPR\//i.test(ua) ? 'Opera' : /Firefox/i.test(ua) ? 'Firefox' :
               /Chrome/i.test(ua) ? 'Chrome' : /Safari/i.test(ua) ? 'Safari' : '';
      return os + (br ? ' · ' + br : '');
    },

    page: function () {
      try { return /driver/i.test(location.pathname) ? 'driver' : 'dash'; } catch (e) { return 'dash'; }
    },

    get: function () {
      if (this._d) return this._d;
      var d = null;
      try { d = JSON.parse(localStorage.getItem(NS + 'device') || 'null'); } catch (e) { }
      if (!d || !d.id) {
        var code = Math.random().toString(36).slice(2, 6).toUpperCase();
        d = { id: 'dv_' + Date.now().toString(36) + '_' + code.toLowerCase(), code: code, name: '', auto: this._autoName() };
        try { localStorage.setItem(NS + 'device', JSON.stringify(d)); } catch (e) { }
      }
      this._d = d;
      return d;
    },

    /* الاسم اللي بيظهر في السجل: اللي كتبه المدير، وإلا الاسم التلقائي + كود قصير يفرّق بين جهازين متشابهين */
    name: function () {
      var d = this.get();
      var n = d.name ? d.name : d.auto + ' #' + d.code;
      /* لو مدير داخل بحسابه، اسمه بيظهر في سجل التعديلات قبل اسم الجهاز */
      return global.AMB_USER ? global.AMB_USER + ' — ' + n : n;
    },

    rename: function (n) {
      var d = this.get();
      d.name = String(n || '').trim().slice(0, 40);
      try { localStorage.setItem(NS + 'device', JSON.stringify(d)); } catch (e) { }
    }
  };

  var Audit = {
    colNames: COL_NAMES,
    Device: Device,

    /* act: add | edit | del | auto | bulk | import | wipe */
    log: function (act, col, rid, label, changes, extra) {
      try {
        var d = Device.get();
        var e = {
          at: Date.now(), dev: d.id, dn: Device.name(), pg: Device.page(),
          a: act, c: col, r: rid || '', l: label || '',
          ch: (changes || []).slice(0, 14)
        };
        if (extra) Object.keys(extra).forEach(function (k) { e[k] = extra[k]; });
        /* المعرّف بيحمل رقم الجهاز — مستحيل جهازين يتصادموا حتى لو الساعة واحدة */
        e._id = 'aud_' + e.at.toString(36) + '_' + d.code.toLowerCase() + Math.random().toString(36).slice(2, 5);
        Store.put(AUDIT_COL, e);
      } catch (err) { console.warn('audit', err); }
    },

    /* بعد أي كتابة: قارن بآخر حالة معروفة، سجّل الفرق، وحدّث اللقطة.
       silent = كتابة داخلية (بذور أولية) بنحدّث اللقطة من غير تسجيل. */
    track: function (col, rec, silent) {
      if (AUDIT_OFF[col] || !rec || !rec._id) return;
      var snaps = Store._snap[col] || (Store._snap[col] = {});
      var prev = snaps[rec._id] || null;
      var cur = auditSnap(rec);
      snaps[rec._id] = cur;
      if (silent) return;
      var label = auditLabel(col, rec);
      if (!prev) {
        var ch = [];
        Object.keys(cur).forEach(function (k) {
          if (cur[k][1] === '' || k === 'audio') return;
          var shown = auditShow(col, k, cur[k][1]);
          if (shown !== '—') ch.push([fieldName(col, k), '', shown]);
        });
        this.log('add', col, rec._id, label, ch);
      } else {
        var diff = auditDiff(col, prev, cur);
        if (!diff.length) return;
        this.log('edit', col, rec._id, label, diff);
      }
    },

    /* حفظ دفعة: لو أكتر من ٥ سجلات اتغيّروا بنسجّلهم سطر واحد (استيراد مثلاً) */
    trackBatch: function (col, recs) {
      if (AUDIT_OFF[col]) return;
      var self = this;
      var snaps = Store._snap[col] || (Store._snap[col] = {});
      var items = [];
      recs.forEach(function (rec) {
        var prev = snaps[rec._id] || null;
        var cur = auditSnap(rec);
        snaps[rec._id] = cur;
        var diff = prev ? auditDiff(col, prev, cur) : null;
        if (prev && !diff.length) return;
        items.push({ rec: rec, isNew: !prev, diff: diff });
      });
      if (!items.length) return;
      if (items.length <= 5) {
        items.forEach(function (it) {
          if (it.isNew) {
            var ch = [];
            var c = snaps[it.rec._id];
            Object.keys(c).forEach(function (k) {
              if (c[k][1] === '') return;
              var shown = auditShow(col, k, c[k][1]);
              if (shown !== '—') ch.push([fieldName(col, k), '', shown]);
            });
            self.log('add', col, it.rec._id, auditLabel(col, it.rec), ch);
          } else {
            self.log('edit', col, it.rec._id, auditLabel(col, it.rec), it.diff);
          }
        });
        return;
      }
      var added = items.filter(function (i) { return i.isNew; }).length;
      var names = items.slice(0, 12).map(function (i) { return [auditLabel(col, i.rec), '', i.isNew ? 'جديد' : 'معدّل']; });
      this.log('bulk', col, '', 'تعديل ' + items.length + ' سجل دفعة واحدة (' + added + ' جديد)', names, { n: items.length });
    },

    /* تعديل جزئي (Store.patch). auto = النظام نفسه (إنهاء المهام اللي وقتها خلص) */
    trackPatch: function (col, rec, before, auto) {
      var cur = auditSnap(rec);
      Store._snap[col] = Store._snap[col] || {};
      Store._snap[col][rec._id] = cur;
      var diff = auditDiff(col, before, cur);
      if (!diff.length) return;
      this.log(auto ? 'auto' : 'edit', col, rec._id, auditLabel(col, rec), diff);
    },

    logDelete: function (col, rid, label, gone) {
      var ch = [];
      Object.keys(gone).forEach(function (k) {
        if (gone[k][1] === '' || k === 'audio') return;
        var shown = auditShow(col, k, gone[k][1]);
        if (shown !== '—') ch.push([fieldName(col, k), shown, '']);
      });
      this.log('del', col, rid, label, ch);
    },

    /* السجلات القديمة بتتشال من الجهاز بس (السحابة بتحتفظ بيها) عشان التخزين المحلي */
    prune: function () {
      var cutoff = Date.now() - AUDIT_KEEP_DAYS * 86400000;
      var list = Store.load(AUDIT_COL);
      var kept = list.filter(function (r) { return (r.at || 0) >= cutoff; });
      if (kept.length > AUDIT_MAX_LOCAL) {
        kept.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
        kept = kept.slice(0, AUDIT_MAX_LOCAL);
      }
      if (kept.length === list.length) return 0;
      var n = list.length - kept.length;
      Store._cache[AUDIT_COL] = kept;
      Store.save(AUDIT_COL);
      return n;
    },

    /* كل السجلات (الأحدث أولاً) */
    list: function () {
      return Store.load(AUDIT_COL).filter(function (r) { return r && !r._del && r.at; })
        .sort(function (a, b) { return b.at - a.at; });
    }
  };

  var Store = {
    _cache: {},
    _snap: {},
    _listeners: [],
    _saveTimers: {},

    load: function (col) {
      if (this._cache[col]) return this._cache[col];
      var raw = null;
      try { raw = localStorage.getItem(NS + col); } catch (e) { }
      var arr = [];
      if (raw) { try { arr = JSON.parse(raw) || []; } catch (e) { arr = []; } }
      this._cache[col] = arr;
      this._snapInit(col, arr);
      return arr;
    },

    /* لقطة «قبل» لكل سجل — لازم تتاخد وقت التحميل لأن الشاشات بتعدّل
       الكائن نفسه في الذاكرة ثم تنادي put، فمفيش «قبل» تاني نقارن بيه. */
    _snapInit: function (col, list) {
      if (AUDIT_OFF[col]) return;
      var m = {};
      (list || []).forEach(function (r) { if (r && r._id && !r._del) m[r._id] = auditSnap(r); });
      this._snap[col] = m;
    },

    _snapSet: function (col, rec) {
      if (AUDIT_OFF[col] || !rec || !rec._id) return;
      var m = this._snap[col] || (this._snap[col] = {});
      if (rec._del) delete m[rec._id]; else m[rec._id] = auditSnap(rec);
    },

    save: function (col) {
      try {
        localStorage.setItem(NS + col, JSON.stringify(this._cache[col] || []));
      } catch (e) {
        console.warn('تعذر الحفظ محلياً', e);
        toast('مساحة التخزين ممتلئة — اعمل نسخة احتياطية وامسح السجلات القديمة', 'error');
      }
    },

    /* حفظ مؤجّل — استلام مئات السجلات من المزامنة مرة واحدة ما يعملش مئات الكتابات */
    _saveSoon: function (col) {
      var self = this;
      if (col !== AUDIT_COL) { this.save(col); return; }
      if (this._saveTimers[col]) return;
      this._saveTimers[col] = setTimeout(function () {
        delete self._saveTimers[col];
        self.save(col);
      }, 400);
    },

    /* كل السجلات غير المحذوفة */
    all: function (col) {
      return this.load(col).filter(function (r) { return !r._del; });
    },

    /* بما فيها المحذوفة — للمزامنة والنسخ الاحتياطي */
    raw: function (col) { return this.load(col); },

    byId: function (col, id) {
      var list = this.load(col);
      for (var i = 0; i < list.length; i++) if (list[i]._id === id) return list[i];
      return null;
    },

    /* إضافة أو تعديل */
    /* قفل الأيام المعتمدة — لوحة المدير بتحط this.lock = { locked(iso), bypass() }.
       بيرجّع رسالة لو التعديل ده بيلمس فلوس يوم معتمد، وإلا ''. */
    lockMsg: function (col, id, next, act) {
      var L = this.lock;
      if (!L || !LOCK_COLS[col]) return '';
      try { if (L.bypass && L.bypass()) return ''; } catch (e) { return ''; }
      var prev = id ? (this._snap[col] || {})[id] || null : null;
      var nx = next ? auditSnap(next) : null;
      function pv(k) { return prev && prev[k] ? prev[k][0] : ''; }
      function nv(k) { return nx && nx[k] ? nx[k][0] : ''; }
      if (col === 'cash' && (nv('type') || pv('type')) in { settle: 1, opening: 1 }) return '';
      var days = [];
      if (col === 'assignments') {
        var keys = {};
        Object.keys(prev || {}).concat(Object.keys(nx || {})).forEach(function (k) { keys[k] = 1; });
        var other = act === 'del', pay = act === 'del';
        Object.keys(keys).forEach(function (k) {
          if (k.charAt(0) === '_' || AUDIT_SKIP_KEYS[k] || pv(k) === nv(k)) return;
          if (LOCK_PAY_KEYS[k]) pay = true; else other = true;
        });
        /* المباراة القديمة (استثناء) بتتضاف وتتعدّل في يومها حتى لو اليوم معتمد — التحصيل بس هو اللي بيتقفل */
        var legacy = (next && next.legacy) || pv('legacy');
        if (other && !legacy) days.push(pv('date'), nv('date'));
        if (pay) {
          if (pv('payStatus') === 'محصّل') days.push(pv('payDate') || pv('date'));
          if (nv('payStatus') === 'محصّل') days.push(nv('payDate') || nv('date'));
        }
      } else {
        var ch = act === 'del' || !prev;
        if (!ch) Object.keys(prev).concat(Object.keys(nx || {})).forEach(function (k) {
          if (k.charAt(0) !== '_' && !AUDIT_SKIP_KEYS[k] && pv(k) !== nv(k)) ch = true;
        });
        if (ch) days.push(pv('date'), nv('date'));
      }
      for (var i = 0; i < days.length; i++) {
        if (days[i] && L.locked(days[i])) {
          return 'يوم ' + days[i] + ' اتعتمد ومقفول — ممنوع إضافة أو تعديل فلوسه. ' +
            'سجّل البند بتاريخ النهارده واكتب في الملاحظة إنه يخص يوم ' + days[i] + '، أو اطلب من المالك.';
        }
      }
      return '';
    },
    _blocked: function (col, id, next, act, opts) {
      if (opts && (opts.silent || opts.unlock || opts.auto)) return false;
      var m = this.lockMsg(col, id, next, act);
      if (!m) return false;
      try { toast(m, 'error', 9000); } catch (e) { }
      return true;
    },

    put: function (col, obj, opts) {
      opts = opts || {};
      if (this._blocked(col, obj && obj._id, obj, obj && obj._id ? 'edit' : 'add', opts)) return null;
      /* مين أضاف المباراة وإمتى — بيتسجل مرة واحدة وقت الإضافة */
      if (col === 'assignments' && !obj._id && !opts.silent && !obj.cBy) {
        obj.cBy = global.AMB_USER || Device.name();
        obj.cAt = Date.now();
      }
      var list = this.load(col);
      if (!obj._id) obj._id = uid(col.slice(0, 3));
      if (!opts.keepTs) obj._ts = Date.now();
      var found = false;
      for (var i = 0; i < list.length; i++) {
        if (list[i]._id === obj._id) { list[i] = obj; found = true; break; }
      }
      if (!found) list.push(obj);
      this.save(col);
      Audit.track(col, obj, !!opts.silent);
      if (!opts.silent) { this._emit(col); Sync.push(col, obj); }
      return obj;
    },

    /* حفظ مجموعة سجلات دفعة واحدة — كتابة واحدة وإشعار واحد بدل عشرات */
    putBatch: function (col, records) {
      var list = this.load(col);
      var idx = {};
      list.forEach(function (r, i) { idx[r._id] = i; });
      var audited = [];
      records.forEach(function (obj) {
        if (!obj._id) obj._id = uid(col.slice(0, 3));
        obj._ts = Date.now();
        if (idx[obj._id] !== undefined) list[idx[obj._id]] = obj;
        else { idx[obj._id] = list.length; list.push(obj); }
        audited.push(obj);
      });
      this.save(col);
      Audit.trackBatch(col, audited);
      records.forEach(function (obj) { Sync.push(col, obj); });
      this._emit(col);
      return records.length;
    },

    /* حذف ناعم — نحتفظ بعلامة عشان المزامنة تعرف تحذف من الأجهزة التانية */
    remove: function (col, id, opts) {
      var rec = this.byId(col, id);
      if (!rec) return;
      if (!rec._del && this._blocked(col, id, null, 'del', opts)) return false;
      /* الاسم والتفاصيل لازم تتاخد قبل التفريغ — بعده مفيش حاجة تتقري */
      var wasLive = !rec._del;
      var label = wasLive ? auditLabel(col, rec) : '';
      var gone = (wasLive && !AUDIT_OFF[col]) ? auditSnap(rec) : null;
      // نفرّغ الحقول ونسيب العلامة فقط
      for (var k in rec) if (k !== '_id') delete rec[k];
      rec._del = true;
      rec._ts = Date.now();
      this.save(col);
      this._snapSet(col, rec);
      if (gone) Audit.logDelete(col, id, label, gone);
      this._emit(col);
      Sync.push(col, rec);
    },

    /* تعديل حقول محددة بس — بدون ما نلمس باقي السجل.
       مهم للأجهزة اللي عندها نسخة منقوصة (موبايل السائق مثلاً):
       لو رفع السجل كامل هيمسح الحقول اللي مش شايفها. */
    patch: function (col, id, fields, opts) {
      var rec = this.byId(col, id);
      if (!rec) return null;
      if (this._blocked(col, id, Object.assign({}, rec, fields), 'edit', opts)) return null;
      var before = (!AUDIT_OFF[col] && !rec._del) ? auditSnap(rec) : null;
      var payload = {};
      Object.keys(fields).forEach(function (k) { payload[k] = fields[k]; });
      payload._id = id;
      payload._ts = Date.now();
      Object.keys(payload).forEach(function (k) { rec[k] = payload[k]; });
      rec._pt = payload._ts;   /* علامة محلية: آخر تغيير كان جزئي — ممنوع السجل كله يترفع بسببه */
      rec._pf = Object.keys(fields);
      this.save(col);
      if (before) Audit.trackPatch(col, rec, before, !!(opts && opts.auto));
      this._emit(col);
      Sync.patchRemote(col, id, payload);
      return rec;
    },

    /* دمج حقول جاية من تحديث جزئي */
    mergeFields: function (col, id, fields) {
      var list = this.load(col);
      for (var i = 0; i < list.length; i++) {
        if (list[i]._id === id) {
          if ((fields._ts || 0) >= (list[i]._ts || 0)) {
            Object.keys(fields).forEach(function (k) { list[i][k] = fields[k]; });
            this._snapSet(col, list[i]);
            this._saveSoon(col);
            return true;
          }
          return false;
        }
      }
      if (fields._id) { list.push(fields); this._snapSet(col, fields); this._saveSoon(col); return true; }
      return false;
    },

    /* دمج سجل قادم من المزامنة — الأحدث يفوز */
    merge: function (col, rec) {
      if (!rec || !rec._id) return false;
      var list = this.load(col);
      for (var i = 0; i < list.length; i++) {
        if (list[i]._id === rec._id) {
          /* لو آخر تغيير هنا كان جزئي، نسخة السحابة بنفس الوقت هي الصح (فيها باقي الحقول) */
          if ((rec._ts || 0) > (list[i]._ts || 0) ||
              (list[i]._pt && list[i]._pt === list[i]._ts && (rec._ts || 0) >= (list[i]._ts || 0))) {
            list[i] = rec; this._snapSet(col, rec); this._saveSoon(col); return true;
          }
          return false;
        }
      }
      list.push(rec);
      this._snapSet(col, rec);
      this._saveSoon(col);
      return true;
    },

    /* نسخة السحابة تحل محل اللي هنا مهما كان التوقيت — للمطابقة الكاملة بس */
    adopt: function (col, rec) {
      if (!rec || !rec._id) return false;
      var list = this.load(col);
      for (var i = 0; i < list.length; i++) {
        if (list[i]._id === rec._id) {
          if (JSON.stringify(list[i]) === JSON.stringify(rec)) return false;
          list[i] = rec; this._snapSet(col, rec); this._saveSoon(col); return true;
        }
      }
      list.push(rec); this._snapSet(col, rec); this._saveSoon(col);
      return true;
    },

    onChange: function (fn) { this._listeners.push(fn); },
    _emit: function (col) {
      this._listeners.forEach(function (fn) { try { fn(col); } catch (e) { console.error(e); } });
    },

    /* الإعدادات */
    settings: function () {
      var raw = null;
      try { raw = localStorage.getItem(NS + 'settings'); } catch (e) { }
      var s = {};
      if (raw) { try { s = JSON.parse(raw) || {}; } catch (e) { } }
      if (!s.garage) s.garage = { name: 'الجراج', lat: null, lng: null, radius: 200 };
      if (s.defaultRadius == null) s.defaultRadius = 200;
      if (s.pingSeconds == null) s.pingSeconds = 20;
      if (s.company == null) s.company = 'شركة الإسعاف';
      if (s.lateGraceMin == null) s.lateGraceMin = 15;   // يُعتبر متأخراً بعد كام دقيقة من موعد الوصول
      if (s.arriveBeforeMin == null) s.arriveBeforeMin = 30; // المفروض يوصل قبل المباراة بكام دقيقة
      if (s.weekStart == null) s.weekStart = 6;          // الأسبوع يبدأ السبت
      if (s.defaultRates == null) s.defaultRates = {};   // أجر المباراة الافتراضي لكل وظيفة
      if (s.autoBonus == null) s.autoBonus = false;      // بونص تلقائي لكل مباراة
      if (s.bonusPerJob == null) s.bonusPerJob = 0;      // قيمته العامة
      if (s.defaultBonuses == null) s.defaultBonuses = {}; // أو حسب الوظيفة
      if (s.bonusRule == null) s.bonusRule = 'done';     // done | attended | ontime
      return s;
    },

    saveSettings: function (s, opts) {
      opts = opts || {};
      /* المقارنة بالإعدادات بعد ما القيم الافتراضية تتملي — عشان الافتراضي ما يتحسبش تعديل */
      var prevRaw = this.settings();
      var before = opts.silent ? null : auditSnap(this.settings());
      s._id = 'main';

      /* جهاز لسه ما استلمش الإعدادات من السحابة (جهاز جديد أو كاش فاضي):
         ممنوع يرفع حاجة ولا يدّي نسخته توقيت جديد — كان بيرفع الإعدادات
         الافتراضية فوق بتاعة السحابة ويمسح الحسابات والمكافآت والرقم السري.
         التعديل بيتحفظ ويترفع لوحده أول ما الإعدادات توصل. */
      if (!opts.silent && Sync.config() && !Sync.settingsReady) {
        var held = this._heldSettings || (this._heldSettings = {});
        Object.keys(s).forEach(function (k) {
          if (k.charAt(0) === '_') return;
          if (JSON.stringify(s[k]) !== JSON.stringify(prevRaw[k])) held[k] = s[k];
        });
        s._ts = prevRaw._ts || 0;
        try { localStorage.setItem(NS + 'settings', JSON.stringify(s)); } catch (e) { }
        this._emit('settings');
        return;
      }

      if (!opts.keepTs) s._ts = Date.now();
      try { localStorage.setItem(NS + 'settings', JSON.stringify(s)); } catch (e) { }
      if (before) {
        var diff = auditDiff('settings', before, auditSnap(this.settings()));
        if (diff.length) Audit.log('edit', 'settings', 'main', 'الإعدادات', diff);
      }
      this._emit('settings');
      /* بنرفع الحقول اللي اتغيرت بس، مش الإعدادات كلها — جهاز نسخته قديمة
         كان بيرجّع كل حاجة لنسخته لمجرد إنه غيّر حقل واحد. */
      if (!opts.silent) {
        var fields = {}, n = 0;
        Object.keys(s).concat(Object.keys(prevRaw)).forEach(function (k) {
          if (k.charAt(0) === '_' || k in fields) return;
          if (JSON.stringify(s[k]) !== JSON.stringify(prevRaw[k])) { fields[k] = s[k] === undefined ? null : s[k]; n++; }
        });
        if (n) { fields._ts = s._ts; fields._id = 'main'; Sync.patchRemote('settings', 'main', fields); }
      }
    },

    /* أول ما إعدادات السحابة توصل: نسخة السحابة هي الأساس، وأي تعديل اتعمل
       قبلها على الجهاز ده بيتحط فوقها ويترفع لوحده */
    _settingsArrived: function (remote) {
      if (Sync.settingsReady) return;
      if (remote && remote._id) this.saveSettings(remote, { keepTs: true, silent: true });
      Sync.settingsReady = true;
      var held = this._heldSettings; this._heldSettings = null;
      if (held && Object.keys(held).length) {
        var st = this.settings();
        Object.keys(held).forEach(function (k) {
          /* approveFrom الافتراضي ما يغطّيش على قيمة السحابة */
          if (k === 'approveFrom' && st.approveFrom) return;
          st[k] = held[k];
        });
        this.saveSettings(st);
      }
      this._emit('settings');
    },

    exportAll: function () {
      var out = { _app: 'ambulance-system', _v: 1, _at: Date.now(), settings: this.settings() };
      COLLECTIONS.forEach(function (c) { out[c] = Store.raw(c); });
      return out;
    },

    importAll: function (data, mode) {
      if (!data || data._app !== 'ambulance-system') throw new Error('الملف ليس نسخة احتياطية صالحة');
      var added = 0;
      COLLECTIONS.forEach(function (c) {
        var incoming = data[c] || [];
        if (mode === 'replace') {
          Store._cache[c] = incoming;
          Store._snapInit(c, incoming);
          Store.save(c);
          added += incoming.length;
        } else {
          incoming.forEach(function (r) { if (Store.merge(c, r)) added++; });
        }
      });
      if (data.settings) this.saveSettings(data.settings);
      Audit.log('import', 'system', '', 'استيراد نسخة احتياطية (' + (mode === 'replace' ? 'استبدال كامل' : 'دمج') + ')', [], { n: added });
      this._emit('*');
      return added;
    },

    wipe: function () {
      Audit.log('wipe', 'system', '', 'مسح كل بيانات الجهاز ده');
      COLLECTIONS.forEach(function (c) {
        Store._cache[c] = [];
        Store._snap[c] = {};
        try { localStorage.removeItem(NS + c); } catch (e) { }
      });
      this._emit('*');
    },

    /* نقاط المسار بتتراكم بسرعة — نمسح القديم محلياً عشان التخزين ميتملاش.
       ده تنظيف محلي فقط؛ النسخة اللي على السحابة بتفضل. */
    pruneTracks: function (days) {
      var cutoff = Date.now() - (days || 10) * 86400000;
      var list = this.load('tracks');
      var kept = list.filter(function (r) { return (r.ts || 0) >= cutoff; });
      if (kept.length === list.length) return 0;
      var removed = list.length - kept.length;
      this._cache['tracks'] = kept;
      this.save('tracks');
      return removed;
    }
  };

  /* ---------------- المزامنة عبر Firebase (REST + بث حي) ---------------- */
  /* لا نستخدم أي SDK — مجرد fetch و EventSource على واجهة REST القياسية */

  var Sync = {
    cfg: null,
    token: null,
    tokenExp: 0,
    refreshToken: null,
    status: 'off',      // off | connecting | live | error
    streams: {},
    queue: [],
    _statusListeners: [],

    /* إعداد مدمج — عشان أي جهاز يفتح الرابط يتوصّل لوحده من غير ما حد يكتب حاجة.
       الحماية من القواعد في Firebase مش من إخفاء المفتاح (ده مفتاح ويب عام بطبيعته). */
    DEFAULT_CFG: {
      databaseURL: 'https://olympic-institute-default-rtdb.firebaseio.com',
      apiKey: 'AIzaSyAN59yHmyPTS1hogXKOBkzR0sPn_fdG3Bw'
    },

    /* القاعدة القديمة (ambulance-system-11fbc) كانت محجوبة على شبكة WE —
       الاسم بالذات مش النطاق. اتنقلنا هنا في 2026-08-27 وكل البيانات جت معانا. */

    config: function () {
      if (this.cfg) return this.cfg;
      var raw = null;
      try { raw = localStorage.getItem(NS + 'fb'); } catch (e) { }
      if (raw) {
        try { this.cfg = JSON.parse(raw); } catch (e) { this.cfg = null; }
      }
      /* قواعد قديمة اتخلينا عنها — أي جهاز لسه متخزن عليه واحدة منها
         بيتحوّل تلقائياً للجديدة. من غير ده الأجهزة القديمة هتفضل بتحاول
         تكلّم قاعدة محجوبة للأبد. */
      var RETIRED = ['ambulance-system-11fbc'];
      if (this.cfg && this.cfg.databaseURL) {
        for (var i = 0; i < RETIRED.length; i++) {
          if (this.cfg.databaseURL.indexOf(RETIRED[i]) > -1) {
            this.cfg = null;
            try { localStorage.removeItem(NS + 'fb'); } catch (e) { }
            break;
          }
        }
      }
      /* لو مفيش إعداد محفوظ على الجهاز ده، استخدم المدمج */
      if (!this.cfg || !this.cfg.databaseURL || !this.cfg.apiKey) {
        this.cfg = this.DEFAULT_CFG;
      }
      return this.cfg;
    },

    setConfig: function (cfg) {
      this.cfg = cfg;
      try {
        if (cfg) localStorage.setItem(NS + 'fb', JSON.stringify(cfg));
        else localStorage.removeItem(NS + 'fb');
      } catch (e) { }
    },

    onStatus: function (fn) { this._statusListeners.push(fn); },
    _setStatus: function (s, msg) {
      this.status = s; this.statusMsg = msg || '';
      this._statusListeners.forEach(function (fn) { try { fn(s, msg); } catch (e) { } });
    },

    dbUrl: function (path) {
      var c = this.config();
      if (!c) return null;
      var base = c.databaseURL.replace(/\/+$/, '');
      var url = base + '/' + path + '.json';
      if (this.token) url += (url.indexOf('?') > -1 ? '&' : '?') + 'auth=' + encodeURIComponent(this.token);
      return url;
    },

    /* دخول مجهول — لا يحتاج بريد ولا كلمة سر، ويسمح بقواعد أمان محترمة */
    signIn: function () {
      var c = this.config();
      if (!c || !c.apiKey) return Promise.resolve(null);
      var self = this;
      return fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + encodeURIComponent(c.apiKey), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ returnSecureToken: true })
      }).then(function (r) {
        if (!r.ok) return r.json().then(function (e) {
          throw new Error((e.error && e.error.message) || 'فشل الدخول');
        });
        return r.json();
      }).then(function (d) {
        self.token = d.idToken;
        self.refreshToken = d.refreshToken;
        self.tokenExp = Date.now() + (Number(d.expiresIn || 3600) - 300) * 1000;
        return d.idToken;
      });
    },

    ensureToken: function () {
      var c = this.config();
      if (!c || !c.apiKey) return Promise.resolve(null);
      if (this.token && Date.now() < this.tokenExp) return Promise.resolve(this.token);
      if (this.refreshToken) {
        var self = this;
        return fetch('https://securetoken.googleapis.com/v1/token?key=' + encodeURIComponent(c.apiKey), {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(this.refreshToken)
        }).then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('تعذر تجديد الجلسة')); })
          .then(function (d) {
            self.token = d.id_token;
            self.refreshToken = d.refresh_token;
            self.tokenExp = Date.now() + (Number(d.expires_in || 3600) - 300) * 1000;
            return self.token;
          }).catch(function () { return self.signIn(); });
      }
      return this.signIn();
    },

    /* الاتصال وفتح البث الحي للمجموعات المطلوبة */
    /* fetch بمهلة إجبارية.
       من غيرها الطلب ممكن يفضل معلّق للأبد على الشبكات المتقطعة، فلا الـ then
       ولا الـ catch بيشتغلوا — والسجل بيضيع من غير ما يترفع ومن غير ما يدخل
       طابور إعادة المحاولة. ده كان أخطر عيب في المزامنة. */
    fetchT: function (url, opts, ms) {
      return new Promise(function (resolve, reject) {
        var done = false;
        var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        if (ctl) { opts = opts || {}; opts.signal = ctl.signal; }
        var timer = setTimeout(function () {
          if (done) return;
          done = true;
          if (ctl) { try { ctl.abort(); } catch (e) { } }
          reject(new Error('انتهت المهلة'));
        }, ms || 15000);
        fetch(url, opts).then(function (r) {
          if (done) return;
          done = true; clearTimeout(timer); resolve(r);
        }).catch(function (e) {
          if (done) return;
          done = true; clearTimeout(timer); reject(e);
        });
      });
    },

    /* طلب حقيقي صغير لقاعدة البيانات بمهلة — بيفرّق بين «الشبكة شغالة»
       و«القاعدة بترد». بعض الشبكات بتسيب الطلب معلّق للأبد من غير خطأ،
       فالمهلة ضرورية عشان مانفضلش مستنيين رد مش جاي. */
    probe: function (ms) {
      var self = this;
      var url = this.dbUrl('fleet') + '&shallow=true';
      return new Promise(function (resolve) {
        var done = false;
        var timer = setTimeout(function () {
          if (!done) { done = true; resolve(false); }
        }, ms || 12000);
        fetch(url).then(function (r) {
          if (done) return;
          done = true; clearTimeout(timer); resolve(!!r && r.ok);
        }).catch(function () {
          if (done) return;
          done = true; clearTimeout(timer); resolve(false);
        });
      });
    },

    /* WebSocket هو الطريق الأساسي دلوقتي. الطريقة القديمة (HTTP) بتفضل
       كاحتياطي لو المكتبة ما اتحملتش لأي سبب. */
    useWS: false,
    /* true بعد ما إعدادات السحابة توصل الجهاز ده (أو نتأكد إنها مش موجودة) */
    settingsReady: false,

    connect: function (collections) {
      var c = this.config();
      if (!c || !c.databaseURL) { this._setStatus('off'); return Promise.resolve(false); }
      var self = this;
      this._setStatus('connecting');
      /* لوحة المدير (من غير قايمة محددة) بتسحب سجل التعديلات كمان؛ صفحة المسعف لأ */
      this.auditOn = !collections;
      var cols = collections || COLLECTIONS.concat([AUDIT_COL]);
      this._cols = cols;

      if (global.AMB_WS && global.AMB_WS.available()) {
        return global.AMB_WS.start(self, Store, COLLECTIONS, c, cols).then(function () {
          self.useWS = true;
          self.flush();                 /* أي حاجة عالقة من الطريقة القديمة */
          self.reconcile(cols);         /* ارفع أي سجل على الجهاز ده ومش في السحابة */
          self.beat();
          if (self.auditOn) self.watchDevices();
          return true;
        }).catch(function (err) {
          console.warn('WebSocket فشل — رجعنا للطريقة القديمة', err);
          self.useWS = false;
          return self._connectHttp(cols);
        });
      }
      return this._connectHttp(cols);
    },

    _connectHttp: function (collections) {
      var c = this.config();
      if (!c || !c.databaseURL) { this._setStatus('off'); return Promise.resolve(false); }
      var self = this;
      var cols = collections || COLLECTIONS;
      return this.ensureToken().then(function () {
        /* اختبار حقيقي قبل ما نقول «مباشر».
           من غيره الحالة كانت بتبقى live لمجرد إن التوكن اتجاب، حتى لو الجهاز
           مش بيوصل لقاعدة البيانات أصلاً — فالمستخدم يفتكر إنه بيزامن وهو لأ. */
        return self.probe().then(function (okNet) {
          if (!okNet) {
            self._setStatus('error', 'الجهاز ده مش بيوصل لقاعدة البيانات — الشغل عليه محلي مش مشترك');
            return false;
          }
          cols.forEach(function (col) { self.stream(col); });
          self._setStatus('live');
          self.flush();
        /* رفع أولي: أي سجل موجود على الجهاز ده ومش موجود في السحابة يترفع.
           بيحل مشكلة البيانات اللي اتعملت والمزامنة لسه واقفة — كانت بتفضل
           محلية للأبد لأن الرفع بيحصل وقت التعديل بس. */
          self.syncUpMissing(cols);
          self.syncSettings();
          self.stream('settings');
          // تجديد الجلسة دورياً وإعادة فتح البث
          clearInterval(self._renew);
          self._renew = setInterval(function () {
            if (Date.now() > self.tokenExp - 60000) {
              self.ensureToken().then(function () {
                Object.keys(self.streams).forEach(function (col) { self.stream(col, true); });
              });
            }
          }, 60000);
          return true;
        });
      }).catch(function (err) {
        console.error(err);
        self._setStatus('error', err.message);
        return false;
      });
    },

    disconnect: function () {
      var self = this;
      Object.keys(this.streams).forEach(function (col) {
        try { self.streams[col].close(); } catch (e) { }
      });
      this.streams = {};
      clearInterval(this._renew);
      this._setStatus('off');
    },

    /* بث حي عبر Server-Sent Events — يوصل التغيير فوراً بدون تحديث الصفحة */
    stream: function (col, force) {
      var url = this.dbUrl('fleet/' + col);
      if (!url) return;
      if (this.streams[col]) {
        if (!force) return;
        try { this.streams[col].close(); } catch (e) { }
      }
      var self = this;
      var es = new EventSource(url);
      this.streams[col] = es;

      es.addEventListener('put', function (e) { self._apply(col, e.data, false); });
      es.addEventListener('patch', function (e) { self._apply(col, e.data, true); });
      es.addEventListener('auth_revoked', function () {
        self.ensureToken().then(function () { self.stream(col, true); });
      });
      es.onerror = function () {
        if (self.status === 'live') self._setStatus('error', 'انقطع الاتصال — جاري إعادة المحاولة');
      };
      es.onopen = function () { if (self.status !== 'live') self._setStatus('live'); };
    },

    /* منقّي اختياري بتحطه الصفحة — بيشيل حقول من السجل قبل ما تتخزن على الجهاز.
       صفحة السائق بتستخدمه عشان بيانات الفلوس ما تتحفظش على موبايله أصلاً. */
    sanitize: null,

    _clean: function (col, rec) {
      if (!this.sanitize || !rec || typeof rec !== 'object') return rec;
      return this.sanitize(col, rec) || rec;
    },

    _apply: function (col, dataStr, isPatch) {
      var msg;
      try { msg = JSON.parse(dataStr); } catch (e) { return; }
      var path = msg.path || '/';
      var data = msg.data;
      var changed = false;
      var self = this;

      /* الإعدادات سجل واحد — مش بتمر على Store.merge بتاع القوايم */
      if (col === 'settings') {
        var inc = (path === '/') ? (data && data.main) : data;
        if (!this.settingsReady) { if (path === '/' || (inc && inc._id)) Store._settingsArrived(inc && inc._id ? inc : null); return; }
        if (inc && inc._id) {
          var cur = Store.settings();
          if ((inc._ts || 0) > (cur._ts || 0)) {
            Store.saveSettings(inc, { keepTs: true, silent: true });
            Store._emit('settings');
          }
        }
        return;
      }

      if (path === '/') {
        // لقطة كاملة للمجموعة
        if (data && typeof data === 'object') {
          Object.keys(data).forEach(function (k) {
            if (Store.merge(col, self._clean(col, data[k]))) changed = true;
          });
        }
      } else if (data && typeof data === 'object') {
        var id = path.replace(/^\//, '').split('/')[0];
        if (isPatch) {
          // تحديث جزئي — ندمج الحقول بس من غير ما نمسح الباقي
          if (Store.mergeFields(col, id, self._clean(col, data))) changed = true;
        } else if (data._id) {
          if (Store.merge(col, self._clean(col, data))) changed = true;
        }
      }
      if (changed) Store._emit(col);
    },

    /* رفع تعديل جزئي */
    patchRemote: function (col, id, fields) {
      if (this.useWS && global.AMB_WS) return global.AMB_WS.patch(col, id, fields);
      if (!this.config() || !id) return;
      var self = this;
      this.ensureToken().then(function () {
        return fetch(self.dbUrl('fleet/' + col + '/' + id), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(fields)
        });
      }).then(function (r) {
        if (!r || !r.ok) throw new Error('فشل الرفع');
      }).catch(function () {
        self.queue.push({ col: col, id: id, fields: fields, isPatch: true });
        self._saveQueue();
      });
    },

    /* رفع سجل — لو النت مقطوع نحطه في الطابور */
    push: function (col, rec) {
      if (!this.config() || !rec || !rec._id) return Promise.resolve(false);
      var self = this;

      /* المسار الجديد: المكتبة بتضمن التسليم حتى لو الشبكة راحت وجت،
         وبتحفظ الكتابة محلياً لحد ما توصل. مافيش داعي لطابور يدوي. */
      if (this.useWS && global.AMB_WS) {
        return global.AMB_WS.put(col, rec).then(function (ok) {
          if (ok) self._unqueue(col, rec._id);
          else { self._enqueue({ col: col, rec: rec }); self._notify(); }
          return ok;
        });
      }

      /* قفل لكل سجل — لو نفس السجل اتبعت وهو لسه طاير، مانبعتوش تاني.
         من غيره الطلبات بتتكدس والطابور بيتكرر. */
      this._inflight = this._inflight || {};
      var k = col + '/' + rec._id;
      if (this._inflight[k]) return this._inflight[k];
      var p = this.ensureToken().then(function () {
        var url = self.dbUrl('fleet/' + col + '/' + rec._id);
        var opts = {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(rec)
        };
        /* محاولة أولى قصيرة (٧ ثواني) — على الشبكة المتقطعة الطلب إما بيعدي
           بسرعة أو بيعلّق. مافيش داعي نستنى ١٥ ثانية قبل ما نجرب تاني.
           لو فشلت، محاولة تانية فورية بمهلة أطول. */
        return self.fetchT(url, opts, 7000).catch(function () {
          return self.fetchT(url, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(rec)
          }, 13000);
        });
      }).then(function (r) {
        if (!r || !r.ok) throw new Error('فشل الرفع');
        self._unqueue(col, rec._id);
        /* الرفع نجح — لازم الحالة ترجع «مباشر».
           من غير السطر ده كانت أول تأخيرة بتسيب اللافتة ظاهرة للأبد. */
        if (!self.queue.length && self.status !== 'live') self._setStatus('live');
        return true;
      }).catch(function () {
        /* المهلة بتضمن إننا نوصل هنا حتى لو الشبكة سابت الطلب معلّق.
           مابنصرّخش من أول تأخيرة — الشبكة المتقطعة بتنجح من التانية غالباً.
           التحذير بيظهر بس لما السجل يفضل عالق فترة (شوف stuckFor). */
        self._enqueue({ col: col, rec: rec });
        self._notify();
        return false;
      }).then(function (ok) {
        delete self._inflight[k];
        return ok;
      });
      this._inflight[k] = p;
      return p;
    },

    /* الطابور: سجل واحد لكل معرّف — الأحدث بيستبدل الأقدم.
       بنحتفظ بوقت أول محاولة عشان نعرف السجل عالق من امتى. */
    _enqueue: function (item) {
      var id = item.rec && item.rec._id;
      var since = 0;
      if (id) this.queue = this.queue.filter(function (q) {
        if (q.col === item.col && q.rec && q.rec._id === id) { since = q._since || 0; return false; }
        return true;
      });
      item._since = since || Date.now();
      this.queue.push(item);
      this._saveQueue();
    },

    _unqueue: function (col, id) {
      var before = this.queue.length;
      this.queue = this.queue.filter(function (q) {
        return !(q.col === col && q.rec && q.rec._id === id);
      });
      if (this.queue.length !== before) { this._saveQueue(); this._notify(); }
    },

    pending: function () { return (this.queue || []).length; },

    /* أقدم سجل عالق من كام ثانية — التحذير بيتبني عليه مش على أول فشل */
    stuckFor: function () {
      var q = this.queue || [];
      if (!q.length) return 0;
      var oldest = Math.min.apply(null, q.map(function (x) { return x._since || Date.now(); }));
      return Math.round((Date.now() - oldest) / 1000);
    },

    /* بلّغ الواجهة إن الطابور اتغير من غير ما نغيّر الحالة */
    _notify: function () {
      var self = this;
      this._statusListeners.forEach(function (fn) {
        try { fn(self.status, self.statusMsg); } catch (e) { }
      });
    },

    _saveQueue: function () {
      try { localStorage.setItem(NS + 'queue', JSON.stringify(this.queue.slice(-500))); } catch (e) { }
    },

    _loadQueue: function () {
      try {
        var raw = localStorage.getItem(NS + 'queue');
        this.queue = raw ? JSON.parse(raw) : [];
      } catch (e) { this.queue = []; }
    },

    /* إفراغ الطابور لما النت يرجع */
    flush: function () {
      if (!this.config() || !this.queue.length || this._flushing) return;
      var self = this;
      this._flushing = true;
      /* مابنفضّيش الطابور قبل التأكد — كل عنصر بيخرج منه لما يرفع بنجاح فقط
         (push بينادي _unqueue). لو الصفحة اتقفلت في النص، البيانات لسه محفوظة. */
      var batch = this.queue.slice();
      return Promise.all(batch.map(function (item) {
        if (item.isPatch) return Promise.resolve(self.patchRemote(item.col, item.id, item.fields));
        return self.push(item.col, item.rec);
      })).then(function () {
        self._flushing = false;
        if (!self.queue.length && self.status === 'error') self._setStatus('live');
        return self.queue.length;
      }).catch(function () { self._flushing = false; return self.queue.length; });
    },

    /* ---- الأجهزة المرتبطة ---- */
    devices: {},

    /* بصمة بسيطة لبيانات الجهاز: عدد السجلات الحية وآخر تعديل لكل نوع */
    sums: function () {
      var out = {};
      (this._cols || COLLECTIONS).forEach(function (col) {
        if (col === 'tracks' || col === 'audit' || col === 'settings') return;
        var n = 0, mx = 0;
        Store.raw(col).forEach(function (r) {
          if (!r) return;
          if (!r._del) n++;
          if ((r._ts || 0) > mx) mx = r._ts;
        });
        out[col] = [n, mx];
      });
      return out;
    },

    beat: function () {
      if (!(this.useWS && global.AMB_WS)) return;
      var d = Device.get();
      global.AMB_WS.beat({ _id: d.id, name: Device.name(), pg: Device.page(), at: Date.now(), sums: this.sums(),
                           v: APP_VER, q: this.pending() });
    },

    watchDevices: function () {
      var self = this;
      if (this._watchingDev || !this.useWS || !global.AMB_WS) return;
      this._watchingDev = global.AMB_WS.watchDevices(function (data) {
        self.devices = data || {};
        Store._emit('devices');
      });
    },

    /* مطابقة المحلي بالسحابة في مسار WebSocket.
       المسار ده كان بيرفع السجل لحظة حفظه بس — فأي مباراة اتحفظت والنت واقف أو الصفحة
       اتقفلت قبل ما توصل كانت بتفضل على الجهاز ده لوحده للأبد (مكتبة الويب ما بتحفظش
       الكتابات المعلّقة بعد إغلاق الصفحة). هنا بنقارن ونرفع الناقص:
       - أي سجل مش موجود في السحابة (كل الأجهزة).
       - أي سجل على الجهاز أحدث من اللي في السحابة، بما فيه الحذف (لوحة المدير بس —
         صفحة المسعف نسختها منقوصة وماينفعش تدهس سجل كامل). */
    reconcile: function (collections) {
      var self = this;
      if (!(this.useWS && global.AMB_WS)) return Promise.resolve(0);
      if (this._reconciling) return this._reconciling;
      var canOverwrite = !!this.auditOn;
      var cols = (collections || COLLECTIONS).filter(function (c) { return c !== 'tracks' && c !== 'settings'; });
      var pushed = 0;
      this._reconciling = Promise.all(cols.map(function (col) {
        return global.AMB_WS.fetchAll(col).then(function (remote) {
          if (remote === null) return;
          var todo = Store.raw(col).filter(function (rec) {
            if (!rec || !rec._id) return false;
            var r = remote[rec._id];
            if (!r) return !rec._del;
            /* تغيير جزئي (زي التقفيل التلقائي) بيترفع لوحده — رفع السجل كله كان بيكتب
               نسخة الجهاز القديمة فوق السحابة ويمسح الطاقم والتحصيل */
            if (rec._pt && rec._pt === rec._ts) {
              /* لو السحابة لسه ما وصلهاش، نرفع الحقول اللي اتغيّرت بس */
              if ((rec._ts || 0) > (r._ts || 0) && rec._pf) {
                var part = { _id: rec._id, _ts: rec._ts };
                rec._pf.forEach(function (k) { if (rec[k] !== undefined) part[k] = rec[k]; });
                self.patchRemote(col, rec._id, part);
              }
              return false;
            }
            return canOverwrite && (rec._ts || 0) > (r._ts || 0);
          });
          /* والعكس كمان: أي سجل في السحابة أحدث من اللي هنا (أو مش موجود هنا خالص)
             بينزل. قبل كده المطابقة كانت بترفع بس — فالجهاز اللي فاته تحديث وهو
             مقفول كان بيفضل مختلف لحد ما البث يجيبله نفس السجل بالصدفة. */
          var localById = {};
          Store.raw(col).forEach(function (rec) { if (rec && rec._id) localById[rec._id] = rec; });
          var pulled = false;
          Object.keys(remote).forEach(function (k) {
            var r = remote[k];
            if (!r || !r._id) return;
            var loc = localById[r._id];
            if (!loc || (r._ts || 0) > (loc._ts || 0)) {
              if (Store.merge(col, self._clean(col, r))) pulled = true;
            } else if ((r._ts || 0) === (loc._ts || 0) && !!r._del !== !!loc._del) {
              /* نفس التوقيت بس واحد ممسوح والتاني لأ — السحابة هي الحكم */
              if (Store.adopt(col, self._clean(col, r))) pulled = true;
            }
          });
          if (pulled) Store._emit(col);
          return Promise.all(todo.map(function (rec) {
            return self.push(col, rec).then(function (ok) { if (ok) pushed++; });
          }));
        });
      })).then(function () {
        self._reconciling = null; self._lastReconcile = Date.now();
        if (pushed) {
          try { global.AMB && AMB.toast && AMB.toast('✓ اترفع ' + pushed + ' سجل كان محفوظ على الجهاز ده بس', 'ok'); } catch (e) { }
        }
        return pushed;
      }).catch(function () { self._reconciling = null; return 0; });
      return this._reconciling;
    },

    /* مطابقة كاملة مع السحابة: اللي على الجهاز ده بس (أو أحدث ومحتاج يترفع) بيطلع الأول
       عشان مايضيعش شغل، وبعدها كل سجل تاني بياخد نسخة السحابة بالظبط. النتيجة: الجهاز
       ده نسخة طبق الأصل من السحابة. بتشتغل لوحدها لما حد يدوس «طابق كل الأجهزة». */
    hardResync: function () {
      var self = this;
      if (!(this.useWS && global.AMB_WS)) return Promise.resolve(null);
      if (this._hardRunning) return this._hardRunning;
      var canOverwrite = !!this.auditOn;
      var cols = (this._cols || COLLECTIONS).filter(function (c) {
        return c !== 'tracks' && c !== 'settings' && c !== AUDIT_COL;
      });
      var st = { pushed: 0, fixed: 0, failed: 0 };
      this._hardRunning = Promise.all(cols.map(function (col) {
        return global.AMB_WS.fetchAll(col).then(function (remote) {
          if (remote === null) { st.failed++; return; }
          var list = Store.load(col), seen = {}, changed = false;
          for (var i = 0; i < list.length; i++) {
            var rec = list[i];
            if (!rec || !rec._id) continue;
            seen[rec._id] = 1;
            var r = remote[rec._id];
            if (!r) {
              if (!rec._del) { self.push(col, rec); st.pushed++; }
              continue;
            }
            var newer = (rec._ts || 0) > (r._ts || 0);
            if (newer && rec._pt && rec._pt === rec._ts && rec._pf) {
              var part = { _id: rec._id, _ts: rec._ts };
              rec._pf.forEach(function (k) { if (rec[k] !== undefined) part[k] = rec[k]; });
              self.patchRemote(col, rec._id, part); st.pushed++;
              continue;
            }
            if (newer) {
              /* أحدث هنا: لوحة المدير بترفعه. صفحة المسعف بتسيبه زي ما هو — شايفة نسخة منقوصة
                 من المهمة ومينفعش تكتبها كاملة فوق السحابة؛ تعديلاتها بتطلع كحقول (فوق) */
              if (canOverwrite) { self.push(col, rec); st.pushed++; }
              continue;
            }
            var c = self._clean(col, r);
            if (JSON.stringify(rec) !== JSON.stringify(c)) {
              list[i] = c; Store._snapSet(col, c); changed = true; st.fixed++;
            }
          }
          Object.keys(remote).forEach(function (k) {
            var r = remote[k];
            if (!r || !r._id || seen[r._id]) return;
            var c = self._clean(col, r);
            list.push(c); Store._snapSet(col, c); changed = true; st.fixed++;
          });
          if (changed) { Store.save(col); Store._emit(col); }
        });
      })).then(function () {
        self._hardRunning = null;
        if (!st.failed) self._lastReconcile = Date.now();
        self.beat();
        return st;
      }).catch(function () { self._hardRunning = null; return null; });
      return this._hardRunning;
    },

    /* أمر «طابق كل الأجهزة»: وقته بيتحفظ في الإعدادات، وكل جهاز يشوفه وهو مفتوح
       (أو أول ما يتفتح) بيعمل مطابقة كاملة مرة واحدة. */
    checkResyncOrder: function () {
      var self = this;
      if (!this.settingsReady || !(this.useWS && global.AMB_WS)) return;
      var at = Number(Store.settings().resyncAt) || 0;
      var done = 0;
      try { done = Number(localStorage.getItem(NS + 'hardSync')) || 0; } catch (e) { }
      if (!at || at <= done || this._hardRunning) return;
      this.hardResync().then(function (r) {
        if (!r || r.failed) return;   /* هيحاول تاني في الدقيقة الجاية */
        try { localStorage.setItem(NS + 'hardSync', String(at)); } catch (e) { }
        try {
          global.AMB && AMB.toast && AMB.toast('✓ الجهاز ده اتطابق مع السحابة' +
            (r.fixed ? ' — اتصلّح ' + r.fixed + ' سجل' : '') + (r.pushed ? '، واترفع ' + r.pushed : ''), 'ok', 6000);
        } catch (e) { }
      });
    },

    /* سحب كامل مرة واحدة — للصفحات اللي مش محتاجة بث حي */
    /* يقارن المحلي بالسحابي ويرفع الناقص بس — إضافة فقط، مابيمسحش ومابيدهسش
       أي سجل موجود في السحابة، فآمن إنه يشتغل على أي جهاز في أي وقت. */
    syncUpMissing: function (collections) {
      var self = this;
      var cols = collections || COLLECTIONS;
      var pushed = 0;
      return this.ensureToken().then(function () {
        return Promise.all(cols.map(function (col) {
          var local = Store.all(col) || [];
          if (!local.length) return Promise.resolve();
          return self.fetchT(self.dbUrl('fleet/' + col) + '&shallow=true', null, 15000)
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (remote) {
              if (remote === null) return;      /* مقدرناش نقرأ — نستنى، أحسن من رفع أعمى */
              var have = remote || {};
              var missing = local.filter(function (rec) { return rec && rec._id && !have[rec._id]; });
              if (!missing.length) return;
              /* بنعدّ النجاح الفعلي مش النية — العدّاد كان بيتزود قبل ما الرفع يخلص */
              return Promise.all(missing.map(function (rec) {
                return self.push(col, rec).then(function (ok) { if (ok) pushed++; });
              }));
            }).catch(function () { });
        }));
      }).then(function () {
        if (pushed) {
          self._setStatus('live', 'اترفع ' + pushed + ' سجل كان محلي');
          try { global.AMB && AMB.toast && AMB.toast('✓ اترفع ' + pushed + ' سجل كان محفوظ على الجهاز ده بس', 'ok'); } catch (e) { }
        }
        return pushed;
      }).catch(function () { return 0; });
    },

    /* الإعدادات سجل واحد مش قايمة، فليها مسار خاص.
       الأحدث بالتوقيت هو اللي يكسب — نفس منطق باقي السجلات. */
    syncSettings: function () {
      var self = this;
      return this.ensureToken().then(function () {
        return self.fetchT(self.dbUrl('fleet/settings/main'), null, 15000);
      }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (remote) {
          var local = Store.settings();
          if (!self.settingsReady) {
            /* أول تحميل: السحابة هي الأساس. مفيش إعدادات خالص = قاعدة جديدة */
            Store._settingsArrived(remote && remote._id ? remote : null);
            if (!(remote && remote._id)) self.push('settings', Store.settings());
            return 'نزلت';
          }
          if (remote && remote._id) {
            if ((remote._ts || 0) > (local._ts || 0)) {
              Store.saveSettings(remote, { keepTs: true, silent: true });
              Store._emit('settings');
              return 'نزلت';
            }
            if ((local._ts || 0) > (remote._ts || 0)) { self.push('settings', local); return 'اترفعت'; }
            return 'متطابقة';
          }
          /* مفيش إعدادات في السحابة — ارفع بتاعت الجهاز ده */
          self.push('settings', local);
          return 'اترفعت أول مرة';
        }).catch(function () { return 'فشلت'; });
    },

    pullOnce: function (col) {
      var self = this;
      if (this.useWS && global.AMB_WS) return global.AMB_WS.pull(this, Store, col);
      return this.ensureToken().then(function () {
        return fetch(self.dbUrl('fleet/' + col));
      }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          var changed = false;
          if (data) Object.keys(data).forEach(function (k) {
            if (Store.merge(col, self._clean(col, data[k]))) changed = true;
          });
          if (changed) Store._emit(col);
          return changed;
        }).catch(function () { return false; });
    }
  };

  /* ---------------- النسخ الاحتياطي السحابي اليومي ----------------
     لوحة المدير بتاخد لقطة كاملة من السحابة مرة في اليوم وتحطها في مكان منفصل
     محدش يقدر يعدّله ولا يمسحه (القواعد في firebase-rules.json). لو البيانات
     اتمسحت أو اتبوظت نرجع لأي نسخة من آخر ٦٠ يوم، وأول نسخة من كل شهر بتفضل.
     نقاط المسار مش داخلة: حجمها كبير ومش بيانات تشغيل. */

  var BACKUP_COLS = COLLECTIONS.filter(function (c) { return c !== 'tracks'; });
  var BACKUP_EVERY = 20 * 3600000;   /* «كل يوم» — ٢٠ ساعة عشان الميعاد مايزحفش كل يوم شوية */
  var BACKUP_KEEP_DAYS = 60;         /* لازم يطابق الرقم في firebase-rules.json */
  var BACKUP_KEEP_MIN = 10;          /* آخر ١٠ نسخ مابتتمسحش مهما كانت قديمة */

  /* شكل ثابت للسجل من غير _ts ومن غير الحقول الفاضية — Firebase بيشيل null
     والقوايم الفاضية، فمن غير ده كل سجل فيه crew: [] هيبان كأنه اتغيّر. */
  function canon(v) {
    if (v === null || v === undefined) return '';
    if (typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    var parts = [];
    Object.keys(v).sort().forEach(function (k) {
      if (k === '_ts') return;
      var c = canon(v[k]);
      if (c === '' || c === '[]' || c === '{}') return;
      parts.push(JSON.stringify(k) + ':' + c);
    });
    return '{' + parts.join(',') + '}';
  }

  /* الرقم السري الحالي بيفضل زي ما هو — استرجاع إعدادات قديمة مايغيّرش القفل */
  function withPin(s, pin) {
    var o = JSON.parse(JSON.stringify(s));
    if (pin) o.ownerPin = pin; else delete o.ownerPin;
    return o;
  }

  var Backup = {
    KEEP_DAYS: BACKUP_KEEP_DAYS,
    last: null,      /* آخر نسخة معروفة من الفهرس */
    error: '',       /* سبب آخر فشل — بيظهر في الرئيسية والإعدادات */

    ready: function () { return !!(Sync.useWS && global.AMB_WS); },

    /* كل النسخ من الأحدث للأقدم — null لو القراءة فشلت */
    list: function () {
      var self = this;
      if (!this.ready()) return Promise.resolve(null);
      return global.AMB_WS.backupIndex().then(function (idx) {
        if (idx === null) return null;
        var list = Object.keys(idx).map(function (k) { var m = idx[k] || {}; m.key = k; return m; })
          .filter(function (m) { return m.at; })
          .sort(function (a, b) { return b.at - a.at; });
        self.last = list[0] || null;
        return list;
      });
    },

    /* لقطة من السحابة نفسها مش من الجهاز — الجهاز ممكن يكون ناقص أو متأخر.
       بنفس شكل «تنزيل نسخة احتياطية» عشان الملف ينفع في الاسترجاع العادي كمان. */
    snapshot: function () {
      var self = this;
      if (!this.ready()) return Promise.resolve(false);
      if (this._busy) return this._busy;
      var out = { _app: 'ambulance-system', _v: 1, _at: Date.now(), _src: 'cloud' };
      var counts = {};
      this._busy = Promise.all(BACKUP_COLS.concat(['settings']).map(function (col) {
        return global.AMB_WS.fetchAll(col).then(function (data) {
          if (data === null) throw new Error('تعذر قراءة ' + (COL_NAMES[col] || col) + ' من السحابة');
          /* من غير إعدادات في السحابة مانحطش {} — الاسترجاع كان هيرجّعها للافتراضي */
          if (col === 'settings') { if (data.main) out.settings = data.main; return; }
          out[col] = Object.keys(data).map(function (k) { return data[k]; }).filter(function (r) { return r && r._id; });
          counts[col] = out[col].filter(function (r) { return !r._del; }).length;
        });
      })).then(function () {
        var json = JSON.stringify(out);
        var d = Device.get();
        var key = today() + '_' + Date.now().toString(36) + '_' + d.code.toLowerCase();
        var meta = { by: Device.name(), dev: d.id, size: json.length, n: counts };
        return global.AMB_WS.backupPut(key, meta, json).then(function (ok) {
          if (!ok) throw new Error('Firebase رفض النسخة — غالباً القواعد الجديدة لسه ماتنشرتش');
          meta.key = key; meta.at = Date.now();
          self.last = meta; self.error = '';
          return true;
        });
      }).catch(function (e) {
        self.error = (e && e.message) || 'فشل غير معروف';
        return false;
      }).then(function (ok) { self._busy = null; return ok; });
      return this._busy;
    },

    /* من لوحة المدير بعد الاتصال وكل كام ساعة: لو آخر نسخة أقدم من يوم، خد واحدة */
    auto: function () {
      var self = this;
      if (!this.ready()) return Promise.resolve(false);
      return this.list().then(function (list) {
        if (list === null) {
          self.error = 'تعذر قراءة قايمة النسخ — غالباً القواعد الجديدة لسه ماتنشرتش';
          return false;
        }
        if (list[0] && Date.now() - list[0].at < BACKUP_EVERY) { self.error = ''; return false; }
        return self.snapshot().then(function (ok) {
          if (ok) self.prune(list);
          return ok;
        });
      });
    },

    /* بنمسح اللي عدّى عليه ٦٠ يوم، ونسيب آخر ١٠ نسخ وأول نسخة من كل شهر.
       يوم زيادة عشان فرق الساعة بين الجهاز والسيرفر مايخليش القاعدة ترفض. */
    prune: function (list) {
      if (!list || list.length <= BACKUP_KEEP_MIN) return;
      var cutoff = Date.now() - (BACKUP_KEEP_DAYS + 1) * 86400000;
      var monthly = {};
      /* القايمة من الأحدث للأقدم، فاللي بيفضل في كل شهر هو أقدم نسخة فيه */
      list.forEach(function (m) { monthly[toISODay(new Date(m.at)).slice(0, 7)] = m.key; });
      list.slice(BACKUP_KEEP_MIN).forEach(function (m) {
        if (m.at >= cutoff || monthly[toISODay(new Date(m.at)).slice(0, 7)] === m.key) return;
        global.AMB_WS.backupDrop(m.key);
      });
    },

    /* محتوى نسخة — بنفس شكل ملف «تنزيل نسخة احتياطية» */
    get: function (key) {
      if (!this.ready()) return Promise.resolve(null);
      return global.AMB_WS.backupGet(key).then(function (rec) {
        if (!rec || typeof rec.data !== 'string') return null;
        try { return JSON.parse(rec.data); } catch (e) { return null; }
      });
    },

    /* إيه اللي هيرجع: أي سجل كان في النسخة واتمسح أو اتعدّل بعدها.
       اللي اتضاف بعد النسخة مابنلمسوش — الاسترجاع مابيمسحش حاجة. */
    plan: function (data) {
      var out = { total: 0, cols: {}, settings: false };
      BACKUP_COLS.forEach(function (col) {
        var recs = (data[col] || []).filter(function (r) {
          if (!r || !r._id || r._del) return false;
          var cur = Store.byId(col, r._id);
          return !cur || cur._del || canon(r) !== canon(cur);
        });
        if (recs.length) { out.cols[col] = recs; out.total += recs.length; }
      });
      if (data.settings && data.settings._id) {
        var cur = Store.settings();
        out.settings = canon(withPin(data.settings, cur.ownerPin)) !== canon(cur);
      }
      return out;
    },

    /* السجلات بتتكتب بتوقيت جديد عشان تكسب على كل الأجهزة وتترفع للسحابة */
    restore: function (data, label) {
      var p = this.plan(data);
      Object.keys(p.cols).forEach(function (col) {
        Store.putBatch(col, p.cols[col].map(function (r) { return JSON.parse(JSON.stringify(r)); }));
      });
      if (p.settings) Store.saveSettings(withPin(data.settings, Store.settings().ownerPin));
      Audit.log('import', 'system', '', 'استرجاع نسخة سحابية' + (label ? ' من ' + label : '') +
        ' (' + p.total + ' سجل' + (p.settings ? ' + الإعدادات' : '') + ')', [], { n: p.total });
      return p.total;
    },

    /* آخر مرة اتنزّل فيها ملف نسخة على الجهاز ده — النسخة الوحيدة اللي برة Firebase */
    markExport: function () { try { localStorage.setItem(NS + 'lastExport', String(Date.now())); } catch (e) { } },
    lastExport: function () { try { return Number(localStorage.getItem(NS + 'lastExport')) || 0; } catch (e) { return 0; } }
  };

  Sync._loadQueue();
  global.addEventListener && global.addEventListener('online', function () { Sync.flush(); Sync.reconcile(); });

  /* ---- إعادة المزامنة عند الرجوع للصفحة ----
     متصفحات الموبايل بتوقف الاتصال الحي لما التبويب يروح للخلفية أو الشاشة تتقفل،
     ومابتبلّغش الصفحة. فلما ترجع، البث يبقى ميت والشاشة بتوريك بيانات قديمة
     والمؤشر لسه أخضر. ده كان سبب اختلاف الأجهزة عن بعضها.
     الحل: أول ما الصفحة ترجع للواجهة، نتأكد ونسحب من جديد. */
  var _lastResync = 0;
  function resync(force) {
    if (!Sync.config()) return;
    if (!force && Date.now() - _lastResync < 8000) return;   /* مانكررش بلا داعي */
    _lastResync = Date.now();

    /* مع WebSocket المكتبة بتتكفّل بإعادة الاتصال والحالة الحقيقية جاية من
       `.info/connected`. الفحص القديم (HTTP) كان بيفشل على شبكات المستخدم
       وبيدهس الحالة الصح بـ«خطأ» — فبنتخطاه تماماً هنا. */
    if (Sync.useWS && global.AMB_WS) {
      COLLECTIONS.forEach(function (col) { global.AMB_WS.pull(Sync, Store, col); });
      Sync.flush();
      /* مطابقة كاملة كل ٥ دقايق، وفوراً لو المستخدم ضغط على مؤشر المزامنة */
      if (force || Date.now() - (Sync._lastReconcile || 0) > 300000) Sync.reconcile();
      return;
    }

    Sync.probe(9000).then(function (ok) {
      if (!ok) { Sync._setStatus('error', 'الاتصال مقطوع'); return; }
      /* افتح البث من جديد — القديم غالباً مات وإحنا نايمين */
      Object.keys(Sync.streams).forEach(function (col) { Sync.stream(col, true); });
      Sync._setStatus('live');
      /* واسحب كل حاجة عشان اللي فات وإحنا في الخلفية يوصل */
      COLLECTIONS.forEach(function (col) { Sync.pullOnce(col); });
      Sync.syncSettings();
      Sync.flush();
    });
  }
  Sync.resync = resync;

  if (global.document) {
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) resync();
    });
  }
  global.addEventListener && global.addEventListener('focus', function () { resync(); });
  global.addEventListener && global.addEventListener('pageshow', function () { resync(true); });

  /* وشبكة أمان: سحب دوري كل دقيقة حتى لو البث شغال — رخيص وبيضمن التطابق */
  setInterval(function () { resync(); Sync.beat(); Sync.checkResyncOrder(); }, 60000);

  /* أمر «طابق كل الأجهزة» بيوصل مع الإعدادات — نشيّك أول ما تتغيّر */
  Store.onChange(function (col) {
    if (col === 'settings') setTimeout(function () { Sync.checkResyncOrder(); }, 500);
  });

  /* ---- تحديث تلقائي لما نسخة جديدة تترفع ----
     كل جهاز كان بيفضل شغال بالكود القديم لحد ما حد يعمل تحديث للصفحة بإيده،
     فالأجهزة كانت بتحسب وتعرض بطرق مختلفة. دلوقتي كل ١٠ دقايق (وكل ما الصفحة
     ترجع للواجهة) بنشوف رقم النسخة على الموقع؛ لو أحدث، بنحدّث لوحدنا في وقت
     آمن: مفيش نافذة مفتوحة، ولا حد بيكتب، ولا حاجة لسه ما اترفعتش. */
  var _newVer = null, _lastVerCheck = 0;
  function busyNow() {
    if (Sync.pending && Sync.pending() > 0) return true;
    if (document.querySelector('.modal-bg, .modal')) return true;
    var a = document.activeElement;
    return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
  }
  function tryReload() {
    if (!_newVer || busyNow()) return false;
    try { sessionStorage.setItem(NS + 'reloadedTo', _newVer); } catch (e) { }
    location.reload();
    return true;
  }
  function showUpdateBar() {
    if (document.getElementById('updBar')) return;
    var b = document.createElement('div');
    b.id = 'updBar'; b.className = 'upd-bar no-print';
    b.innerHTML = '🔄 فيه نسخة جديدة من السيستم — <button type="button">حدّث دلوقتي</button>';
    b.querySelector('button').onclick = function () { location.reload(); };
    document.body.appendChild(b);
  }
  function checkUpdate(force) {
    if (!APP_VER || !/^https?:$/.test(location.protocol)) return;
    if (!force && Date.now() - _lastVerCheck < 600000) return;
    _lastVerCheck = Date.now();
    fetch(location.pathname + '?nc=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (t) {
        var m = t && t.match(/js\/core\.js\?v=(\d+)/);
        if (!m || Number(m[1]) <= Number(APP_VER)) return;
        /* لو لسه محدّثين للنسخة دي والملف القديم لسه في الكاش — مانلفّش في دايرة */
        var tried = null;
        try { tried = sessionStorage.getItem(NS + 'reloadedTo'); } catch (e) { }
        _newVer = m[1];
        if (tried === _newVer) { showUpdateBar(); return; }
        if (!tryReload()) showUpdateBar();
      }).catch(function () { });
  }
  if (global.document) {
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) return;
      if (_newVer) tryReload(); else checkUpdate(false);
    });
    setTimeout(function () { checkUpdate(true); }, 20000);
    setInterval(function () { if (_newVer) tryReload(); else checkUpdate(false); }, 120000);
  }

  /* إعادة محاولة دورية — على الشبكات المتقطعة الطلب بينجح من التالتة أو الرابعة.
     من غير ده السجل اللي فشل بيفضل في الطابور لحد ما المستخدم يعمل تعديل تاني. */
  /* إعادة محاولة متباعدة: سريعة في الأول (٣ ثواني) وبتطول تدريجياً لحد دقيقة.
     كده الهفوة العابرة بتتصلح في ثواني، والانقطاع الطويل مابيستهلكش بطارية. */
  (function () {
    var wait = 3000;
    function tick() {
      if (Sync.pending && Sync.pending() && Sync.config()) {
        Sync.flush();
        wait = Math.min(wait * 1.6, 60000);
      } else {
        wait = 3000;
      }
      setTimeout(tick, wait);
    }
    setTimeout(tick, wait);
  })();

  /* ---------------- الموقع الجغرافي ---------------- */

  var Geo = {
    supported: function () { return 'geolocation' in navigator; },

    once: function (opts) {
      return new Promise(function (resolve, reject) {
        if (!navigator.geolocation) return reject(new Error('الجهاز لا يدعم تحديد الموقع'));
        navigator.geolocation.getCurrentPosition(
          function (p) {
            resolve({
              lat: p.coords.latitude, lng: p.coords.longitude,
              acc: Math.round(p.coords.accuracy || 0),
              speed: p.coords.speed == null ? null : Math.round(p.coords.speed * 3.6),
              heading: p.coords.heading == null ? null : Math.round(p.coords.heading),
              ts: p.timestamp || Date.now()
            });
          },
          function (err) { reject(new Error(Geo.errText(err))); },
          Object.assign({ enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }, opts || {})
        );
      });
    },

    watch: function (cb, errCb) {
      if (!navigator.geolocation) { errCb && errCb(new Error('الجهاز لا يدعم تحديد الموقع')); return null; }
      return navigator.geolocation.watchPosition(
        function (p) {
          cb({
            lat: p.coords.latitude, lng: p.coords.longitude,
            acc: Math.round(p.coords.accuracy || 0),
            speed: p.coords.speed == null ? null : Math.round(p.coords.speed * 3.6),
            heading: p.coords.heading == null ? null : Math.round(p.coords.heading),
            ts: p.timestamp || Date.now()
          });
        },
        function (err) { errCb && errCb(new Error(Geo.errText(err))); },
        { enableHighAccuracy: true, timeout: 30000, maximumAge: 5000 }
      );
    },

    clear: function (id) { if (id != null && navigator.geolocation) navigator.geolocation.clearWatch(id); },

    errText: function (err) {
      if (!err) return 'خطأ غير معروف';
      if (err.code === 1) return 'رفضت إذن الموقع — افتح إعدادات المتصفح واسمح بالوصول للموقع';
      if (err.code === 2) return 'تعذر تحديد الموقع — تأكد أن الـ GPS مفتوح وأنك في مكان مكشوف';
      if (err.code === 3) return 'انتهت المهلة — حاول مرة أخرى';
      return err.message || 'خطأ في تحديد الموقع';
    }
  };

  /* ---------------- تنبيهات على الشاشة ---------------- */

  function toast(msg, kind, ms) {
    var host = document.getElementById('toasts');
    if (!host) {
      host = document.createElement('div');
      host.id = 'toasts';
      document.body.appendChild(host);
    }
    var t = document.createElement('div');
    t.className = 'toast ' + (kind || 'info');
    t.textContent = msg;
    host.appendChild(t);
    setTimeout(function () {
      t.classList.add('out');
      setTimeout(function () { t.remove(); }, 300);
    }, ms || (kind === 'error' ? 6000 : 3200));
  }

  /* ---------------- منطق المجال (مشترك بين المدير والسائق) ---------------- */

  var Model = {

    vehicleName: function (id) {
      var v = Store.byId('vehicles', id);
      return v && !v._del ? v.name : '—';
    },

    staffName: function (id) {
      var s = Store.byId('staff', id);
      return s && !s._del ? s.name : '—';
    },

    venueName: function (id) {
      var v = Store.byId('venues', id);
      return v && !v._del ? v.name : '—';
    },

    venue: function (id) {
      var v = Store.byId('venues', id);
      return v && !v._del ? v : null;
    },

    /* مين بيتحسب في تقارير الحضور والانصراف.
       السواقين والممرضين مستثنيين افتراضياً — حركتهم بتتسجّل كحركة سيارة مش حضور،
       ويقدر المدير يغيّر ده لأي فرد من شاشة الأفراد. */
    NO_ATTENDANCE_ROLES: { 'سائق': true, 'ممرض': true, 'فني': true },

    countsAttendance: function (staffId) {
      var s = Store.byId('staff', staffId);
      if (!s || s._del) return false;
      if (s.countsAttendance === true) return true;
      if (s.countsAttendance === false) return false;
      return !Model.NO_ATTENDANCE_ROLES[s.role];
    },

    /* مهام يوم معين مرتبة بالوقت */
    assignmentsOn: function (iso) {
      return Store.all('assignments')
        .filter(function (a) { return a.date === iso; })
        .sort(function (a, b) { return (a.time || '').localeCompare(b.time || ''); });
    },

    /* تقارير اليوم (ملاحظات مكتوبة وتسجيلات صوتية) مرتبة بوقت الإضافة */
    dayReports: function (iso) {
      return Store.all('dayReports')
        .filter(function (r) { return r.date === iso; })
        .sort(function (a, b) { return (a._ts || 0) - (b._ts || 0); });
    },

    assignmentsBetween: function (fromIso, toIso) {
      return Store.all('assignments').filter(function (a) {
        return a.date >= fromIso && a.date <= toIso;
      }).sort(function (a, b) {
        return (a.date + a.time).localeCompare(b.date + b.time);
      });
    },

    /* المهمة الحالية أو القادمة لعربية معينة */
    currentAssignment: function (vehicleId) {
      var t = today();
      var list = this.assignmentsOn(t).filter(function (a) {
        return a.vehicleId === vehicleId && a.status !== 'ملغاة';
      });
      // الجارية أولاً
      for (var i = 0; i < list.length; i++) if (list[i].status === 'جارية') return list[i];
      for (var j = 0; j < list.length; j++) if (list[j].status !== 'منتهية') return list[j];
      return null;
    },

    /* كشف تعارض: نفس العربية في مهمتين متقاربتين */
    conflicts: function (assignment) {
      if (!assignment.vehicleId || !assignment.date || !assignment.time) return [];
      var mins = function (t) { var p = t.split(':'); return (+p[0]) * 60 + (+p[1] || 0); };
      var start = mins(assignment.time);
      var dur = Number(assignment.duration) || 120;
      var self = this;
      return this.assignmentsOn(assignment.date).filter(function (a) {
        if (a._id === assignment._id) return false;
        if (a.vehicleId !== assignment.vehicleId) return false;
        if (a.status === 'ملغاة') return false;
        if (!a.time) return false;
        var s2 = mins(a.time), d2 = Number(a.duration) || 120;
        return start < s2 + d2 && s2 < start + dur;
      });
    },

    /* تعارض طاقم: نفس الفرد في مهمتين */
    crewConflicts: function (assignment) {
      var crew = assignment.crew || [];
      if (!crew.length || !assignment.date || !assignment.time) return [];
      var mins = function (t) { var p = t.split(':'); return (+p[0]) * 60 + (+p[1] || 0); };
      var start = mins(assignment.time);
      var dur = Number(assignment.duration) || 120;
      var out = [];
      this.assignmentsOn(assignment.date).forEach(function (a) {
        if (a._id === assignment._id || a.status === 'ملغاة' || !a.time) return;
        var s2 = mins(a.time), d2 = Number(a.duration) || 120;
        if (!(start < s2 + d2 && s2 < start + dur)) return;
        var shared = (a.crew || []).filter(function (id) { return crew.indexOf(id) > -1; });
        if (shared.length) out.push({ assignment: a, staff: shared });
      });
      return out;
    },

    /* تقفيل تلقائي لأي مهمة "مجدولة" فات وقتها (تاريخ المباراة + مدتها) —
       بيغيّر حقل status بس (زي S.patch العادي) وما بيلمسش أي حقل تاني ولا مهمة
       "جارية" أو "منتهية" أو "ملغاة" أصلاً. */
    autoFinishExpired: function () {
      /* لازم نشتغل على نسخة السحابة: الجهاز اللي بقاله فترة مقفول بيكون معاه نسخة قديمة،
         ولو قفّل منها كان بيرجّع الطاقم والمبلغ والتحصيل القديم. من غير اتصال مش بنعمل حاجة. */
      if (!(Sync.useWS && global.AMB_WS)) return;
      if (this._finishing) return;
      var self = this, t = Date.now();
      var any = Store.all('assignments').some(function (a) {
        if (a.status !== 'مجدولة' || !a.date || !a.time) return false;
        var d = parseDay(a.date); if (!d) return false;
        var p = String(a.time).split(':'); d.setHours(+p[0] || 0, +p[1] || 0, 0, 0);
        return t >= d.getTime() + (Number(a.duration) || 120) * 60000;
      });
      if (!any) return;
      this._finishing = global.AMB_WS.fetchAll('assignments').then(function (remote) {
        self._finishing = null;
        if (!remote) return;
        Object.keys(remote).forEach(function (k) {
          var r = remote[k];
          if (r && r._id && Store.merge('assignments', Sync._clean('assignments', r))) Store._emit('assignments');
        });
        self._finishNow(remote);
      }).catch(function () { self._finishing = null; });
    },
    _finishNow: function (remote) {
      var now = Date.now();
      Store.all('assignments').forEach(function (a) {
        if (a.status !== 'مجدولة' || !a.date || !a.time) return;
        var r = remote[a._id];
        if (!r || r.status !== 'مجدولة' || (r._ts || 0) > (a._ts || 0)) return;
        var d = parseDay(a.date);
        if (!d) return;
        var p = String(a.time).split(':');
        d.setHours(+p[0] || 0, +p[1] || 0, 0, 0);
        var end = d.getTime() + (Number(a.duration) || 120) * 60000;
        if (now >= end) Store.patch('assignments', a._id, { status: 'منتهية' }, { auto: true });
      });
    },

    /* آخر إشارة موقع لعربية */
    lastPing: function (vehicleId) {
      var t = Store.all('tracks').filter(function (r) { return r.vehicleId === vehicleId; });
      if (!t.length) return null;
      return t.reduce(function (a, b) { return (a.ts || 0) > (b.ts || 0) ? a : b; });
    },

    /* مسار عربية خلال فترة */
    track: function (vehicleId, fromTs, toTs) {
      return Store.all('tracks').filter(function (r) {
        return r.vehicleId === vehicleId && r.ts >= fromTs && r.ts <= (toTs || Date.now());
      }).sort(function (a, b) { return a.ts - b.ts; });
    },

    /* سجلات حضور مهمة */
    attendanceFor: function (assignmentId) {
      return Store.all('attendance')
        .filter(function (r) { return r.assignmentId === assignmentId; })
        .sort(function (a, b) { return a.ts - b.ts; });
    },

    /* آخر عداد معروف لعربية (من التفويل أو الصيانة) */
    odometer: function (vehicleId) {
      var best = 0;
      Store.all('fuel').forEach(function (f) {
        if (f.vehicleId === vehicleId && Number(f.odometer) > best) best = Number(f.odometer);
      });
      Store.all('maintenance').forEach(function (m) {
        if (m.vehicleId === vehicleId && Number(m.odometer) > best) best = Number(m.odometer);
      });
      var v = Store.byId('vehicles', vehicleId);
      if (v && Number(v.odometer) > best) best = Number(v.odometer);
      return best;
    },

    /* متوسط الاستهلاك: كم لكل لتر — يحتاج تعبئتين على الأقل بعدادات مسجلة */
    consumption: function (vehicleId) {
      var f = Store.all('fuel')
        .filter(function (r) { return r.vehicleId === vehicleId && Number(r.odometer) > 0 && Number(r.liters) > 0; })
        .sort(function (a, b) { return Number(a.odometer) - Number(b.odometer); });
      if (f.length < 2) return null;
      var km = Number(f[f.length - 1].odometer) - Number(f[0].odometer);
      // لترات كل التعبئات ما عدا الأولى (الأولى ملّت التانك قبل بداية القياس)
      var liters = 0;
      for (var i = 1; i < f.length; i++) liters += Number(f[i].liters);
      if (km <= 0 || liters <= 0) return null;
      return { kmPerLiter: km / liters, km: km, liters: liters, fills: f.length };
    },

    /* تنبيهات الصيانة المستحقة */
    dueMaintenance: function () {
      var out = [];
      var t = new Date();
      Store.all('maintenance').forEach(function (m) {
        if (m.status === 'تمت' && !m.nextDate && !m.nextKm) return;
        var v = Store.byId('vehicles', m.vehicleId);
        if (!v || v._del) return;
        var odo = Model.odometer(m.vehicleId);

        if (m.nextKm && Number(m.nextKm) > 0) {
          var remain = Number(m.nextKm) - odo;
          if (remain <= 1000) {
            out.push({
              vehicleId: m.vehicleId, record: m,
              reason: remain <= 0 ? 'تجاوزت الموعد بـ ' + num(-remain, 0) + ' كم'
                                  : 'باقي ' + num(remain, 0) + ' كم',
              overdue: remain <= 0, kind: 'كم'
            });
          }
        }
        if (m.nextDate) {
          var d = parseDay(m.nextDate);
          var days = Math.round((d - t) / 86400000);
          if (days <= 14) {
            out.push({
              vehicleId: m.vehicleId, record: m,
              reason: days < 0 ? 'متأخرة ' + (-days) + ' يوم' : (days === 0 ? 'مستحقة اليوم' : 'باقي ' + days + ' يوم'),
              overdue: days < 0, kind: 'تاريخ'
            });
          }
        }
      });
      return out.sort(function (a, b) { return (b.overdue ? 1 : 0) - (a.overdue ? 1 : 0); });
    },

    /* ---------- الأسبوع ومستحقات الفريق ---------- */

    /* حدود الأسبوع اللي واقع فيه تاريخ معيّن.
       weekStart: 0 الأحد ... 6 السبت (الافتراضي السبت زي ما الشغل ماشي هنا) */
    weekRange: function (iso, weekStart) {
      var ws = (weekStart == null) ? 6 : Number(weekStart);
      var d = parseDay(iso) || new Date();
      var diff = (d.getDay() - ws + 7) % 7;
      var from = new Date(d.getFullYear(), d.getMonth(), d.getDate() - diff);
      var to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 6);
      return { from: toISODay(from), to: toISODay(to) };
    },

    shiftWeek: function (range, weeks, weekStart) {
      var d = parseDay(range.from);
      d.setDate(d.getDate() + weeks * 7);
      return this.weekRange(toISODay(d), weekStart);
    },

    /* مباريات فرد معيّن خلال فترة — المكلَّف بيها وغير ملغاة */
    jobsOfStaff: function (staffId, fromIso, toIso) {
      return this.assignmentsBetween(fromIso, toIso).filter(function (a) {
        return a.status !== 'ملغاة' && (a.crew || []).indexOf(staffId) > -1;
      });
    },

    /* أجر المباراة الواحدة للفرد — من بياناته، وإلا الافتراضي حسب الوظيفة */
    rateOf: function (staffId) {
      var s = Store.byId('staff', staffId);
      if (!s || s._del) return 0;
      if (Number(s.ratePerJob) > 0) return Number(s.ratePerJob);
      var st = Store.settings();
      var byRole = st.defaultRates || {};
      return Number(byRole[s.role]) || 0;
    },

    /* الأجر اللي بيتحط تلقائي لفرد في مباراة: أجره الخاص لو متسجل في بياناته،
       وإلا أجر وظيفته في الرياضة دي (الكرة الطائرة مثلاً)، وإلا أجر وظيفته العام */
    defaultPay: function (staffId, sport) {
      var s = Store.byId('staff', staffId);
      if (!s || s._del) return 0;
      if (Number(s.ratePerJob) > 0) return Number(s.ratePerJob);
      var st = Store.settings();
      var bySport = (sport && st.sportRates && st.sportRates[sport]) || {};
      if (Number(bySport[s.role]) > 0) return Number(bySport[s.role]);
      return Number((st.defaultRates || {})[s.role]) || 0;
    },

    /* أجر فرد في مهمة: المكتوب في المهمة نفسها (payCrew)، وإلا الافتراضي.
       المهام القديمة اللي اتعملت قبل الخانة دي بتاخد الافتراضي. */
    payOf: function (job, staffId) {
      var pc = job && job.payCrew;
      if (pc && pc[staffId] != null && pc[staffId] !== '') return Number(pc[staffId]) || 0;
      return this.defaultPay(staffId, job && job.sport);
    },

    /* حساب المباراة: أجور الطاقم + المصاريف التانية، والربح = المبلغ − التكلفة */
    jobCost: function (job) {
      var self = this, crew = 0;
      (job.crew || []).forEach(function (sid) { crew += self.payOf(job, sid); });
      var extra = Number(job.payExtra) || 0;
      return { crew: crew, extra: extra, total: crew + extra,
               profit: (Number(job.fee) || 0) - crew - extra };
    },

    /* بونص المباراة الواحدة — نفس منطق الأجر */
    bonusRateOf: function (staffId) {
      var st = Store.settings();
      if (!st.autoBonus) return 0;
      var s = Store.byId('staff', staffId);
      if (!s || s._del) return 0;
      if (s.bonusPerJob === 0) return 0;                    // صفر صريح = مستثنى
      if (Number(s.bonusPerJob) > 0) return Number(s.bonusPerJob);
      var byRole = st.defaultBonuses || {};
      return Number(byRole[s.role]) || Number(st.bonusPerJob) || 0;
    },

    /* شرح شرط استحقاق البونص */
    bonusRuleText: function (rule) {
      return {
        done:     'كل مباراة انتهت',
        attended: 'كل مباراة انتهت وسجّل فيها حضوره',
        ontime:   'كل مباراة انتهت وسجّل حضوره في الميعاد'
      }[rule || 'done'];
    },

    /* ملخص فرد في أسبوع: كام مباراة، كام حضور متحقق، كام تأخير، والمستحق */
    staffWeek: function (staffId, fromIso, toIso) {
      var st = Store.settings();
      var jobs = this.jobsOfStaff(staffId, fromIso, toIso);
      var attAll = Store.all('attendance');
      var counts = this.countsAttendance(staffId);

      var bonusRate = this.bonusRateOf(staffId);
      var rule = st.bonusRule || 'done';
      var grace = st.lateGraceMin || 15;

      var verified = 0, late = 0, lateMin = 0, outside = 0, bonusJobs = 0;
      var rows = jobs.map(function (j) {
        var recs = attAll.filter(function (r) {
          return r.assignmentId === j._id && r.staffId === staffId;
        });
        var arrive = recs.filter(function (r) { return r.kind === 'arrive_venue'; })[0];
        var depart = recs.filter(function (r) { return r.kind === 'depart_garage'; })[0];
        var showed = !!(arrive || depart);
        if (showed) verified++;

        var lateBy = null;
        if (arrive && counts) {
          var target = parseDay(j.date);
          var tp = (j.time || '00:00').split(':');
          target.setHours(+tp[0], +tp[1] || 0, 0, 0);
          var mustBy = target.getTime() - (st.arriveBeforeMin || 30) * 60000;
          lateBy = Math.round((arrive.ts - mustBy) / 60000);
          if (lateBy > (st.lateGraceMin || 15)) { late++; lateMin += lateBy; }
        }
        if (arrive && arrive.valid === false) outside++;

        /* استحقاق البونص التلقائي */
        var done = (j.status === 'منتهية');
        var earnsBonus = false, whyNot = '';
        if (bonusRate > 0) {
          if (!done) whyNot = 'المباراة لسه ما اتقفلتش';
          else if (rule !== 'done' && !showed) whyNot = 'ما سجّلش حضور';
          else if (rule === 'ontime' && lateBy != null && lateBy > grace) whyNot = 'وصل متأخر';
          else earnsBonus = true;
        }
        if (earnsBonus) bonusJobs++;

        return { job: j, arrive: arrive, depart: depart, showed: showed, lateBy: lateBy,
                 earnsBonus: earnsBonus, whyNoBonus: whyNot, pay: Model.payOf(j, staffId) };
      });

      /* الأجر من المكتوب في كل مهمة — ممكن يختلف من مباراة لمباراة (الكرة الطائرة مثلاً).
         rate = أجر المباراة لو كله واحد، وnull لو مختلف */
      var earned = rows.reduce(function (a, r) { return a + r.pay; }, 0);
      var rate = !rows.length ? this.rateOf(staffId)
               : rows.every(function (r) { return r.pay === rows[0].pay; }) ? rows[0].pay : null;
      return {
        staffId: staffId, from: fromIso, to: toIso,
        jobs: jobs.length, verified: verified, missed: jobs.length - verified,
        late: late, avgLate: late ? Math.round(lateMin / late) : 0, outside: outside,
        countsAttendance: counts, rate: rate, earned: earned,
        bonusRate: bonusRate, bonusRule: rule,
        bonusJobs: bonusJobs, autoBonus: bonusJobs * bonusRate,
        rows: rows.sort(function (a, b) {
          return (a.job.date + a.job.time).localeCompare(b.job.date + b.job.time);
        })
      };
    },

    /* هل الأسبوع ده اتصرف للفرد ده؟ */
    payoutFor: function (staffId, fromIso, toIso) {
      var list = Store.all('payouts').filter(function (p) {
        return p.staffId === staffId && p.from === fromIso && p.to === toIso;
      });
      return list.length ? list[0] : null;
    },

    /* ملخص مالي لفترة */
    finance: function (fromIso, toIso) {
      var revenue = 0, jobs = 0, crewCost = 0, extraCost = 0, self = this;
      this.assignmentsBetween(fromIso, toIso).forEach(function (a) {
        if (a.status === 'ملغاة') return;
        revenue += Number(a.fee) || 0;
        jobs++;
        var c = self.jobCost(a);
        crewCost += c.crew; extraCost += c.extra;
      });
      var fuelCost = 0, liters = 0;
      Store.all('fuel').forEach(function (f) {
        if (f.date >= fromIso && f.date <= toIso) {
          fuelCost += Number(f.total) || 0;
          liters += Number(f.liters) || 0;
        }
      });
      var maintCost = 0;
      Store.all('maintenance').forEach(function (m) {
        if (m.date >= fromIso && m.date <= toIso) maintCost += Number(m.cost) || 0;
      });
      /* المصروفات والإيرادات اللي بتتكتب في الخزنة بإيد (إيجار، تليفونات...) */
      var otherOut = 0, otherIn = 0;
      Store.all('cash').forEach(function (c) {
        if (c.date < fromIso || c.date > toIso) return;
        if (c.type === 'expense') otherOut += Number(c.amount) || 0;
        else if (c.type === 'income') otherIn += Number(c.amount) || 0;
      });
      /* الأجور بتتحسب على المباريات اللي في الفترة نفسها، زي الإيراد بالظبط */
      var expenses = crewCost + extraCost + fuelCost + maintCost + otherOut;
      return {
        revenue: revenue, jobs: jobs, crewCost: crewCost, extraCost: extraCost,
        fuelCost: fuelCost, liters: liters, maintCost: maintCost,
        otherOut: otherOut, otherIn: otherIn,
        expenses: expenses, net: revenue + otherIn - expenses
      };
    },

    /* ---------- الخزنة العامة ---------- */

    /* أنواع الحركات اللي بتتكتب بإيد. المصروف والإيراد التاني بيدخلوا في الربح؛
       الباقي حركة فلوس بس (سحب المالك، إيداع، جرد، رصيد افتتاحي) */
    CASH_TYPES: {
      expense:  { t: 'مصروف',          dir: 'out' },
      income:   { t: 'إيراد تاني',      dir: 'in' },
      withdraw: { t: 'سحب المالك',      dir: 'out' },
      deposit:  { t: 'إيداع في الخزنة', dir: 'in' },
      adjust:   { t: 'تسوية جرد' },
      opening:  { t: 'رصيد افتتاحي' }
    },

    /* المبلغ اللي اتحصّل فعلاً من مباراة */
    paidOf: function (a) {
      var n = Number(a.payAmount);
      return n > 0 ? n : (Number(a.fee) || 0);
    },

    /* آخر رصيد افتتاحي — الخزنة بتتحسب منه، وأي حركة قبل تاريخه مش داخلة */
    cashOpening: function () {
      var list = Store.all('cash').filter(function (c) { return c.type === 'opening' && c.date; });
      list.sort(function (a, b) { return a.date === b.date ? (b._ts || 0) - (a._ts || 0) : b.date.localeCompare(a.date); });
      return list[0] || null;
    },

    /* كل فلوس دخلت أو خرجت من الخزنة في فترة — من مصادرها، من غير ما حد يكتبها تاني:
       تحصيل المباريات، مصاريف المباريات، صرف المستحقات، البنزين، الصيانة، والحركات اليدوية */
    cashMoves: function (fromIso, toIso) {
      var out = [];
      function add(date, amount, dir, src, label, col, ref) {
        amount = Number(amount) || 0;
        if (amount <= 0 || !date || date < fromIso || date > toIso) return;
        out.push({ date: date, amount: amount, dir: dir, src: src, label: label, col: col, ref: ref });
      }
      Store.all('assignments').forEach(function (a) {
        if (a.status === 'ملغاة') return;
        var vn = Model.venueName(a.venueId);
        if (a.payStatus === 'محصّل') {
          add(a.payDate || a.date, Model.paidOf(a), 'in', 'match',
              'تحصيل مباراة ' + vn + (a.payMethod && a.payMethod !== 'كاش' ? ' (' + a.payMethod + ')' : ''), 'assignments', a._id);
        }
        /* المباراة القديمة (استثناء): مكافآتها ومصاريفها اتصرفت قبل السيستم — مش بتتخصم من الخزنة */
        if (a.legacy) return;
        add(a.date, a.payExtra, 'out', 'extra',
            'مصاريف مباراة ' + vn + (a.payExtraNote ? ' — ' + a.payExtraNote : ''), 'assignments', a._id);
        /* مكافآت الطاقم بتتصرف يوم المباراة نفسها — مفيش صرف أسبوعي */
        add(a.date, Model.jobCost(a).crew, 'out', 'crew', 'مكافآت طاقم مباراة ' + vn, 'assignments', a._id);
      });
      Store.all('fuel').forEach(function (f) {
        add(f.date, f.total, 'out', 'fuel', 'بنزين ' + Model.vehicleName(f.vehicleId) + (f.station ? ' — ' + f.station : ''), 'fuel', f._id);
      });
      Store.all('maintenance').forEach(function (m) {
        add(m.date, m.cost, 'out', 'maint', 'صيانة ' + Model.vehicleName(m.vehicleId) + (m.type ? ' — ' + m.type : ''), 'maintenance', m._id);
      });
      Store.all('cash').forEach(function (c) {
        if (c.type === 'opening' || c.type === 'settle') return;   /* التصفية سجل، مش حركة فلوس */
        var d = Model.CASH_TYPES[c.type] || Model.CASH_TYPES.expense;
        add(c.date, c.amount, c.dir || d.dir || 'out', c.type || 'expense',
            d.t + (c.category ? ' — ' + c.category : '') + (c.note ? ' (' + c.note + ')' : ''), 'cash', c._id);
      });
      return out.sort(function (a, b) { return a.date.localeCompare(b.date); });
    },

    /* رصيد الخزنة آخر يوم atIso (النهارده لو مش محدد). null لو اليوم قبل الرصيد الافتتاحي */
    cashBalance: function (atIso) {
      atIso = atIso || today();
      var op = this.cashOpening();
      if (op && atIso < op.date) return null;
      var bal = op ? Number(op.amount) || 0 : 0;
      this.cashMoves(op ? op.date : '0000-00-00', atIso).forEach(function (m) {
        bal += m.dir === 'in' ? m.amount : -m.amount;
      });
      return bal;
    },

    /* كشف الخزنة لفترة — قاعدة واحدة: كل حاجة بتتحسب يوم ما الفلوس دخلت أو خرجت فعلاً.
       رصيد أول المدة + الإيراد المحصّل − المصروفات = الصافي
       الصافي − سحب المالك + إيداع ± تسوية جرد = رصيد آخر المدة */
    cashStatement: function (fromIso, toIso) {
      var op = this.cashOpening();
      var r = { from: fromIso, to: toIso, before: false, start: null, end: null,
                collected: 0, collectedJobs: [], otherIn: 0, crew: 0, extra: 0, fuel: 0, maint: 0, otherOut: 0,
                withdraw: 0, deposit: 0, adjust: 0, moves: [] };
      if (op && toIso < op.date) { r.before = true; }
      var f = op && fromIso < op.date ? op.date : fromIso;
      r.moves = this.cashMoves(f, toIso);
      if (!r.before) r.start = op && f === op.date ? Number(op.amount) || 0 : (this.cashBalance(shiftDayISO(f, -1)) || 0);
      r.moves.forEach(function (m) {
        var v = m.amount, s = m.src;
        if (s === 'match') { r.collected += v; r.collectedJobs.push(m); }
        else if (s === 'income') r.otherIn += v;
        else if (s === 'crew') r.crew += v;
        else if (s === 'extra') r.extra += v;
        else if (s === 'fuel') r.fuel += v;
        else if (s === 'maint') r.maint += v;
        else if (s === 'withdraw') r.withdraw += v;
        else if (s === 'deposit') r.deposit += v;
        else if (s === 'adjust') r.adjust += m.dir === 'in' ? v : -v;
        else r.otherOut += v;   /* مصروف (عادي أو يومي) */
      });
      r.revenue = r.collected + r.otherIn;
      r.expenses = r.crew + r.extra + r.fuel + r.maint + r.otherOut;
      r.net = r.revenue - r.expenses;
      if (!r.before) r.end = r.start + r.net - r.withdraw + r.deposit + r.adjust;
      return r;
    },

    /* فلوس مباريات محصّلة ولسه مع السواقين (عهدة) — لكل واحد لوحده */
    custody: function () {
      var by = {};
      Store.all('assignments').forEach(function (a) {
        if (a.status === 'ملغاة' || a.payStatus !== 'مع السواق') return;
        var k = a.payTo || '_';
        if (!by[k]) by[k] = { staffId: a.payTo || '', amount: 0, jobs: [] };
        by[k].amount += Model.paidOf(a);
        by[k].jobs.push(a);
      });
      return Object.keys(by).map(function (k) { return by[k]; })
        .sort(function (a, b) { return b.amount - a.amount; });
    },

    /* حساب يوم: مبارياته (المبلغ − الطاقم − مصاريفها) ومصروفات اليوم، والمتبقي */
    dayAccount: function (iso) {
      var rows = this.assignmentsOn(iso).filter(function (a) { return a.status !== 'ملغاة'; })
        .map(function (j) { return { job: j, cost: Model.jobCost(j) }; });
      function sum(list, k) { return list.reduce(function (a, r) { return a + (Number(r[k]) || 0); }, 0); }
      var fuel = Store.all('fuel').filter(function (f) { return f.date === iso && Number(f.total) > 0; });
      var maint = Store.all('maintenance').filter(function (m) { return m.date === iso && Number(m.cost) > 0; });
      var other = Store.all('cash').filter(function (c) {
        return c.date === iso && (c.type === 'expense' || c.type === 'income');
      });
      var r = {
        rows: rows, fuel: fuel, maint: maint, other: other,
        revenue: rows.reduce(function (a, x) { return a + (Number(x.job.fee) || 0); }, 0),
        crew: rows.reduce(function (a, x) { return a + x.cost.crew; }, 0),
        extra: rows.reduce(function (a, x) { return a + x.cost.extra; }, 0),
        fuelT: sum(fuel, 'total'), maintT: sum(maint, 'cost'),
        otherOut: sum(other.filter(function (c) { return c.type === 'expense'; }), 'amount'),
        otherIn: sum(other.filter(function (c) { return c.type === 'income'; }), 'amount')
      };
      r.net = r.revenue + r.otherIn - r.crew - r.extra - r.fuelT - r.maintT - r.otherOut;
      return r;
    }
  };

  /* ---------------- بذرة البيانات الأولى ---------------- */

  /* force = true معناها «اعمل البيانات الافتراضية غصب» — بتتستخدم بعد المسح اليدوي بس.
     من غيرها: لو المزامنة متظبطة، السحابة هي المصدر — نستنى السحب بدل ما نعمل
     بيانات محلية تتكرر مع اللي جاي من القاعدة. */
  function seedIfEmpty(force) {
    if (Store.raw('vehicles').length || Store.raw('venues').length) return false;
    if (!force && Sync.config()) return false;

    [
      { name: 'إسعاف 1', plate: '', model: '', year: '', color: '#e63946', status: 'متاح', odometer: 0, fuelType: 'سولار', tankSize: 70 },
      { name: 'إسعاف 2', plate: '', model: '', year: '', color: '#1d75d8', status: 'متاح', odometer: 0, fuelType: 'سولار', tankSize: 70 },
      { name: 'إسعاف 3', plate: '', model: '', year: '', color: '#2a9d5c', status: 'متاح', odometer: 0, fuelType: 'سولار', tankSize: 70 }
    ].forEach(function (v) { Store.put('vehicles', v, { silent: true }); });

    // الأندية من جدولك الحالي — المواقع فاضية عن قصد، تُضبط من داخل النظام
    ['ليفلز', 'الطيران', 'بلاتينيوم', 'هيليوبوليس', 'الشمس', 'الحضارات',
     'الإنتاج الحربي', 'المستعمرة', 'هايكستب', 'مركز شباب السلام',
     'سانتوس', 'الأميرية', 'هيليوليدو'
    ].forEach(function (n) {
      Store.put('venues', {
        name: n, address: '', lat: null, lng: null,
        radius: 200, contact: '', phone: '', defaultFee: 0, notes: ''
      }, { silent: true });
    });

    Store._emit('*');
    return true;
  }

  /* ---------------- حسابات الفريق (رقم موبايل + رقم سري 4 أرقام) ---------------- */

  /* بصمة الرقم السري — الرقم نفسه مش بيتخزن في أي حتة */
  function hashPin(salt, pin) {
    var txt = 'amb|' + salt + '|' + pin;
    if (global.crypto && crypto.subtle && global.TextEncoder) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      });
    }
    var h = 5381;
    for (var i = 0; i < txt.length; i++) h = ((h * 33) ^ txt.charCodeAt(i)) >>> 0;
    return Promise.resolve('x' + h.toString(16));
  }
  function newSalt() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
  /* آخر 10 أرقام من الموبايل — عشان 010… و+2010… يتطابقوا */
  function phoneKey(p) { return String(p || '').replace(/\D/g, '').slice(-10); }

  /* ---------------- التصدير ---------------- */

  global.AMB = {
    AR_DAYS: AR_DAYS, AR_MONTHS: AR_MONTHS, COLLECTIONS: COLLECTIONS, APP_VER: APP_VER,
    uid: uid, esc: esc, toast: toast,
    parseDay: parseDay, toISODay: toISODay, today: today,
    fmtDay: fmtDay, fmtDayShort: fmtDayShort, fmtTime: fmtTime,
    fmtStamp: fmtStamp, fmtClock: fmtClock, ago: ago, fmtMins: fmtMins,
    money: money, num: num, distance: distance, fmtDistance: fmtDistance,
    parseCoords: parseCoords,
    Store: Store, Sync: Sync, Geo: Geo, Model: Model, Audit: Audit, Backup: Backup,
    seedIfEmpty: seedIfEmpty,
    hashPin: hashPin, newSalt: newSalt, phoneKey: phoneKey,
    deviceId: function () { return Device.get().id; },
    deviceName: function () { var d = Device.get(); return d.name || d.auto; }
  };

})(window);
