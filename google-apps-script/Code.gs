/**
 * КОВЁР-САМОЛЁТ — приём заявок с лендинга в Google Таблицу.
 *
 * КАК ПОДКЛЮЧИТЬ
 * 1. Создайте Google Таблицу и откройте её.
 * 2. Расширения → Apps Script. Удалите код-заглушку и вставьте этот файл.
 * 3. В CONFIG ниже укажите SPREADSHEET_ID (берётся из URL таблицы:
 *    docs.google.com/spreadsheets/d/ВОТ_ЭТО_ID/edit).
 * 4. Запустите функцию setup() один раз и разрешите доступ.
 *    Она создаст лист «Заявки», шапку и папку для фото.
 * 5. Развернуть → Новое развёртывание → тип «Веб-приложение»:
 *    • Запуск от имени — «Я»;
 *    • Кто имеет доступ — «Все».
 *    Скопируйте URL, который заканчивается на /exec.
 * 6. Вставьте этот URL в FORM_CONFIG.endpoint в assets/js/main.js.
 *
 * ВАЖНО: после изменения кода создавайте новое развёртывание
 * (или обновляйте существующее), иначе Google продолжит отдавать старую версию.
 */

var CONFIG = {
  // ID таблицы. Можно оставить пустым, если скрипт привязан к таблице
  // (Расширения → Apps Script из самой таблицы).
  SPREADSHEET_ID: "ВСТАВЬТЕ_ID_ТАБЛИЦЫ",
  SHEET_NAME: "Заявки",
  PHOTO_FOLDER_NAME: "Ковёр-самолёт — фото заявок",
  MAX_PHOTO_BYTES: 10 * 1024 * 1024,
  MAX_TEXT_LENGTH: 500
};

/**
 * GET нужен для быстрой проверки, что развёртывание работает.
 */
function doGet() {
  return json_({
    ok: true,
    message: "Форма «Ковёр-самолёт» работает. Отправляйте данные методом POST."
  });
}

/**
 * POST — приём заявки с лендинга.
 * Ожидает JSON:
 * {
 *   name, phone, photoName, photoType, photoBase64,
 *   consent, source, sentAt
 * }
 * Поле photoBase64 может быть пустым — фото необязательно.
 */
function doPost(e) {
  try {
    var data = parseRequest_(e);

    var name = clean_(data.name, 120);
    var phone = clean_(data.phone, 40);

    if (!name) throw new Error("Не указано имя");
    if (!phone) throw new Error("Не указан телефон");
    if (!(data.consent === true || data.consent === "true")) {
      throw new Error("Нет согласия на обработку персональных данных");
    }

    var lock = LockService.getScriptLock();
    lock.waitLock(30000);

    try {
      var sheet = getSheet_();
      var photoUrl = "";
      var photoWarning = "";

      // Если фото не удалось сохранить (например, не выданы права на Drive),
      // заявку всё равно записываем, чтобы не потерять клиента.
      try {
        photoUrl = savePhoto_(data);
      } catch (photoError) {
        photoWarning = "Фото не сохранено: " + errorMessage_(photoError);
        Logger.log(photoWarning);
      }

      appendRow_(sheet, [
        new Date(),
        name,
        phone,
        photoUrl || (photoWarning ? "⚠ " + photoWarning : ""),
        "да",
        clean_(data.source, CONFIG.MAX_TEXT_LENGTH)
      ]);

      return json_({
        ok: true,
        photo: Boolean(photoUrl),
        warning: photoWarning || undefined
      });
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    return json_({ ok: false, error: errorMessage_(error) });
  }
}

/**
 * Запустите один раз после вставки кода: создаст лист, шапку и папку.
 * Заодно Google попросит разрешение на доступ к Drive — без него фото не сохраняются.
 */
function setup() {
  var sheet = getSheet_();
  var folder = getPhotoFolder_();

  Logger.log("Готово. Лист: «%s», папка для фото: %s", sheet.getName(), folder.getUrl());
  return "OK";
}

/**
 * Проверка доступа к Google Drive.
 * Запустите вручную: если в логах «Drive доступен», фото будет сохраняться.
 */
function testDrive() {
  var folder = getPhotoFolder_();
  var file = folder.createFile(
    Utilities.newBlob("Проверка доступа к Drive", "text/plain", "aircarpet-test.txt")
  );
  var url = file.getUrl();
  file.setTrashed(true);

  Logger.log("Drive доступен. Тестовый файл: %s", url);
  return "OK: " + url;
}

/* =========================================================
   Внутренние функции
   ========================================================= */

function parseRequest_(e) {
  if (!e) throw new Error("Пустой запрос");

  // Основной формат — JSON в теле запроса.
  if (e.postData && e.postData.contents) {
    try {
      return JSON.parse(e.postData.contents);
    } catch (error) {
      throw new Error("Некорректный JSON в теле запроса");
    }
  }

  // Резерв: обычная HTML-форма без файла.
  if (e.parameter && (e.parameter.name || e.parameter.phone)) {
    return e.parameter;
  }

  throw new Error("Пустой запрос");
}

function getSpreadsheet_() {
  var id = String(CONFIG.SPREADSHEET_ID || "").trim();

  if (id && id.indexOf("ВСТАВЬТЕ") === -1 && id !== "PASTE_SPREADSHEET_ID") {
    return SpreadsheetApp.openById(id);
  }

  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;

  throw new Error("Укажите SPREADSHEET_ID в CONFIG");
}

function getSheet_() {
  var spreadsheet = getSpreadsheet_();
  var sheet = spreadsheet.getSheetByName(CONFIG.SHEET_NAME);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(CONFIG.SHEET_NAME);
    writeHeader_(sheet);
  } else if (sheet.getLastRow() === 0) {
    writeHeader_(sheet);
  }

  return sheet;
}

function writeHeader_(sheet) {
  var headers = ["Дата и время", "Имя", "Телефон", "Фото", "Согласие", "Источник"];

  sheet
    .getRange(1, 1, 1, headers.length)
    .setValues([headers])
    .setFontWeight("bold")
    .setBackground("#0b4f3a")
    .setFontColor("#ffffff");

  sheet.setFrozenRows(1);
  sheet.setColumnWidth(1, 160);
  sheet.setColumnWidth(2, 200);
  sheet.setColumnWidth(3, 170);
  sheet.setColumnWidth(4, 260);
  sheet.setColumnWidth(5, 100);
  sheet.setColumnWidth(6, 320);

  // Телефон и имя храним как текст, чтобы «+7…» не превращался в формулу.
  sheet.getRange("B:D").setNumberFormat("@");
}

function appendRow_(sheet, row) {
  var nextRow = sheet.getLastRow() + 1;

  // Формат «текст» на B:D не даёт Google Таблицам трактовать
  // значения как формулы или числа.
  sheet.getRange(nextRow, 2, 1, 3).setNumberFormat("@");
  sheet.getRange(nextRow, 1, 1, row.length).setValues([row]);
}

function savePhoto_(data) {
  var base64 = String(data.photoBase64 || "").trim();
  if (!base64) return "";

  // На случай, если клиент прислал data URL целиком.
  base64 = base64.replace(/^data:[^;]+;base64,/i, "");

  var type = clean_(data.photoType, 100) || "image/jpeg";
  if (!/^image\//i.test(type)) {
    throw new Error("Фото должно быть изображением");
  }

  var bytes = Utilities.base64Decode(base64);
  if (bytes.length > CONFIG.MAX_PHOTO_BYTES) {
    throw new Error("Фото больше 10 МБ");
  }

  var extension = extensionFor_(type, data.photoName);
  var stamp = Utilities.formatDate(
    new Date(),
    Session.getScriptTimeZone(),
    "yyyy-MM-dd_HH-mm-ss"
  );
  var who = slug_(clean_(data.name, 40)) || "заявка";
  var fileName = stamp + "_" + who + "." + extension;

  var blob = Utilities.newBlob(bytes, type, fileName);
  var file = getPhotoFolder_().createFile(blob);

  // Специально не открываем публичный доступ: фото видны владельцу
  // таблицы и всем, кому он выдал доступ к папке.
  return file.getUrl();
}

function getPhotoFolder_() {
  var name = CONFIG.PHOTO_FOLDER_NAME;
  var folders = DriveApp.getFoldersByName(name);

  if (folders.hasNext()) return folders.next();

  return DriveApp.createFolder(name);
}

function extensionFor_(type, name) {
  var map = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/heic": "heic",
    "image/heif": "heif",
    "image/webp": "webp",
    "image/gif": "gif"
  };

  var normalized = String(type || "").toLowerCase();
  if (map[normalized]) return map[normalized];

  var match = String(name || "").match(/\.([a-z0-9]{2,5})$/i);
  return match ? match[1].toLowerCase() : "jpg";
}

function slug_(value) {
  return String(value || "")
    .replace(/[\\/:*?"<>|]/g, "")
    .replace(/\s+/g, "_")
    .slice(0, 40);
}

function clean_(value, maxLength) {
  var text = value == null ? "" : String(value).trim();
  return text.slice(0, maxLength || CONFIG.MAX_TEXT_LENGTH);
}

function errorMessage_(error) {
  return String(error && error.message ? error.message : error);
}

function json_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}
