/**
 * BG Barbería — backend OPCIONAL de turnos en Google Sheets (Google Apps Script).
 * Pegar este archivo en Extensiones → Apps Script de una planilla de Google.
 * Pasos completos en CONFIGURAR.md.
 *
 * GET  ?action=booked&date=YYYY-MM-DD  → { ok: true, booked: ["16:00", ...] }
 * POST (JSON como text/plain) { action: "book", ... } → { ok: true } | { ok: false, error: "taken" | "invalid" | "server" }
 *
 * Las solicitudes se guardan con Estado = "pendiente" y YA bloquean ese horario en la web.
 * Para liberar un horario, cambiá el Estado a "cancelado" en la planilla.
 */
var SHEET_NAME = 'Turnos';
var TZ = 'America/Argentina/Mendoza';
var HEADERS = ['Registrado', 'Fecha', 'Hora', 'Servicio', 'Modalidad', 'Precio', 'Nombre', 'Teléfono', 'Dirección', 'Ubicación', 'Estado'];

// Mantener sincronizado con SCHEDULE en lib/config.ts (0 = domingo … 6 = sábado). Cada rango es [apertura, cierre).
var SCHEDULE = {
  0: [],
  1: [[15, 21]], 2: [[15, 21]], 3: [[15, 21]], 4: [[15, 21]], 5: [[15, 21]],
  6: [[10, 13], [15, 21]]
};

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
  }
  return sh;
}

// Sheets puede convertir "2026-10-15" / "16:00" en Date: se normaliza siempre a texto.
function norm_(value, pattern) {
  if (Object.prototype.toString.call(value) === '[object Date]') return Utilities.formatDate(value, TZ, pattern);
  return String(value).trim();
}

// Evita que un texto del usuario se interprete como fórmula en la planilla.
function safe_(value) {
  var s = String(value == null ? '' : value).trim().slice(0, 300);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function bookedTimes_(sh, date) {
  var last = sh.getLastRow();
  if (last < 2) return [];
  var rows = sh.getRange(2, 1, last - 1, HEADERS.length).getValues();
  var out = [];
  rows.forEach(function (r) {
    var status = String(r[10]).toLowerCase();
    if (norm_(r[1], 'yyyy-MM-dd') === date && status !== 'cancelado') out.push(norm_(r[2], 'HH:mm'));
  });
  return out;
}

function isScheduled_(date, time) {
  var ranges = SCHEDULE[new Date(date + 'T12:00:00Z').getUTCDay()] || [];
  var parts = time.split(':');
  var start = Number(parts[0]) * 60 + Number(parts[1]);
  return ranges.some(function (r) {
    return start >= r[0] * 60 && start + 60 <= r[1] * 60 && (start - r[0] * 60) % 60 === 0;
  });
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action === 'booked' && /^\d{4}-\d{2}-\d{2}$/.test(p.date || '')) {
    return json_({ ok: true, booked: bookedTimes_(getSheet_(), p.date) });
  }
  return json_({ ok: false, error: 'invalid' });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.action !== 'book') return json_({ ok: false, error: 'invalid' });

    var date = String(d.date || '');
    var time = String(d.time || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time) || !isScheduled_(date, time) ||
        String(d.name || '').trim().length < 2 || String(d.phone || '').replace(/\D/g, '').length < 8) {
      return json_({ ok: false, error: 'invalid' });
    }

    var sh = getSheet_();
    if (bookedTimes_(sh, date).indexOf(time) !== -1) return json_({ ok: false, error: 'taken' });

    var row = sh.getLastRow() + 1;
    sh.getRange(row, 2, 1, 2).setNumberFormat('@'); // Fecha y Hora como texto
    sh.getRange(row, 1, 1, HEADERS.length).setValues([[
      new Date(), date, time, safe_(d.service), safe_(d.mode), Number(d.price) || '',
      safe_(d.name), safe_(d.phone), safe_(d.address), safe_(d.coords), 'pendiente'
    ]]);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: 'server' });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}
