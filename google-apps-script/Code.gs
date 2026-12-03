/**
 * BG Barbería — backend OPCIONAL de turnos en Google Sheets (Google Apps Script).
 * Pegar este archivo en Extensiones → Apps Script de una planilla de Google.
 * Pasos completos en CONFIGURAR.md.
 *
 * GET  ?action=booked&date=YYYY-MM-DD  → { ok: true, booked: ["16:00", ...] }
 * POST (JSON como text/plain) { action: "book", ... } → { ok: true } | { ok: false, error: "taken" | "invalid" | "server" }
 *
 * Panel del barbero (/panel en la web), protegido con PIN:
 * POST { action: "list", pin, date }              → { ok: true, bookings: [...] }
 * POST { action: "status", pin, id, status }      → { ok: true } (status: pendiente | confirmado | cancelado)
 * Errores: "pin" (PIN incorrecto), "locked" (muchos intentos fallidos), "no-pin" (falta configurar el PIN).
 * El PIN se guarda en Configuración del proyecto → Propiedades de la secuencia de comandos → PANEL_PIN
 * (mínimo 6 dígitos). Nunca va en el código ni en la web.
 *
 * Las solicitudes se guardan con Estado = "pendiente" y YA bloquean ese horario en la web.
 * Para liberar un horario, cancelalo desde el panel (o cambiá el Estado a "cancelado" en la planilla).
 */
var SHEET_NAME = 'Turnos';
var TZ = 'America/Argentina/Mendoza';
var HEADERS = ['Registrado', 'Fecha', 'Hora', 'Servicio', 'Modalidad', 'Precio', 'Nombre', 'Teléfono', 'Dirección', 'Ubicación', 'Estado', 'ID'];
var COL_STATUS = 11; // columnas en base 1
var COL_ID = 12;
var STATUSES = ['pendiente', 'confirmado', 'cancelado'];
var MAX_PIN_FAILS = 8; // intentos fallidos permitidos cada 15 minutos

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
  } else if (sh.getRange(1, COL_ID).getValue() !== 'ID') {
    sh.getRange(1, COL_ID).setValue('ID'); // planillas creadas con la versión anterior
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
  var rows = sh.getRange(2, 1, last - 1, COL_STATUS).getValues();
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
    if (d.action === 'list' || d.action === 'status') return panel_(d);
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
      safe_(d.name), safe_(d.phone), safe_(d.address), safe_(d.coords), 'pendiente', newId_()
    ]]);
    statusRule_(sh.getRange(row, COL_STATUS));
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: 'server' });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

/* ------------------------- Panel del barbero ------------------------- */

function newId_() {
  return Utilities.getUuid().replace(/-/g, '').slice(0, 10);
}

// Menú desplegable con los estados válidos (para cuando se edita la planilla a mano).
function statusRule_(range) {
  range.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build());
}

// Compara el PIN con PANEL_PIN. Tras MAX_PIN_FAILS intentos fallidos se bloquea 15 minutos.
function checkPin_(pin) {
  var expected = String(PropertiesService.getScriptProperties().getProperty('PANEL_PIN') || '').trim();
  if (expected.length < 6) return 'no-pin';
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('pin-fails') || 0);
  if (fails >= MAX_PIN_FAILS) return 'locked';
  if (String(pin || '') !== expected) {
    cache.put('pin-fails', String(fails + 1), 15 * 60);
    return 'pin';
  }
  return '';
}

function panel_(d) {
  var pinError = checkPin_(d.pin);
  if (pinError) return json_({ ok: false, error: pinError });
  var sh = getSheet_();

  if (d.action === 'list') {
    var date = String(d.date || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json_({ ok: false, error: 'invalid' });
    var last = sh.getLastRow();
    if (last < 2) return json_({ ok: true, bookings: [] });
    var rows = sh.getRange(2, 1, last - 1, HEADERS.length).getValues();
    var out = [];
    rows.forEach(function (r, i) {
      if (norm_(r[1], 'yyyy-MM-dd') !== date) return;
      var id = String(r[COL_ID - 1] || '');
      if (!id) {
        // Filas viejas sin ID: se les asigna uno la primera vez que se ven en el panel.
        id = newId_();
        sh.getRange(i + 2, COL_ID).setValue(id);
      }
      out.push({
        id: id, date: date, time: norm_(r[2], 'HH:mm'), service: String(r[3]), mode: String(r[4]),
        price: Number(r[5]) || null, name: String(r[6]), phone: String(r[7]), address: String(r[8]),
        coords: String(r[9]), status: String(r[10]).toLowerCase() || 'pendiente'
      });
    });
    out.sort(function (a, b) { return a.time < b.time ? -1 : a.time > b.time ? 1 : 0; });
    return json_({ ok: true, bookings: out });
  }

  // action === 'status'
  var status = String(d.status || '').toLowerCase();
  var id = String(d.id || '');
  if (STATUSES.indexOf(status) === -1 || !id) return json_({ ok: false, error: 'invalid' });
  var lastRow = sh.getLastRow();
  if (lastRow < 2) return json_({ ok: false, error: 'not-found' });
  var ids = sh.getRange(2, COL_ID, lastRow - 1, 1).getValues();
  for (var k = 0; k < ids.length; k++) {
    if (String(ids[k][0]) === id) {
      // Volver a "pendiente"/"confirmado" un turno cancelado solo si ese horario no lo tomó otro.
      if (status !== 'cancelado') {
        var row = sh.getRange(k + 2, 1, 1, COL_STATUS).getValues()[0];
        var wasCancelled = String(row[10]).toLowerCase() === 'cancelado';
        if (wasCancelled && bookedTimes_(sh, norm_(row[1], 'yyyy-MM-dd')).indexOf(norm_(row[2], 'HH:mm')) !== -1) {
          return json_({ ok: false, error: 'taken' });
        }
      }
      sh.getRange(k + 2, COL_STATUS).setValue(status);
      return json_({ ok: true });
    }
  }
  return json_({ ok: false, error: 'not-found' });
}
