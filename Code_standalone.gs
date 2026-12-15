/**
 * 2027 EICU 시니어 오프 원티드 — Google Apps Script 백엔드
 * ---------------------------------------------------------
 * 저장소: 스프레드시트 첫 번째 탭
 *   A: date (YYYY-MM-DD) | B: name | C: memo | D: updated_at (ISO) | E: created_at (ISO)
 *
 * 사용법
 *  1) 구글 시트 "2027 EICU 시니어 오프 원티드" 를 연다.
 *  2) 확장 프로그램 → Apps Script → 이 파일 내용을 통째로 붙여넣고 저장.
 *  3) 배포 → 새 배포 → 웹 앱
 *       · 실행 계정: 나
 *       · 액세스 권한: 전체 공개(Anyone)   ← 7명이 함께 쓰려면 반드시 "Anyone"
 *     → 배포 후 나오는 웹 앱 URL(.../exec)을 복사.
 *  4) index.html 의  const API_URL = "";  안에 그 URL을 붙여넣는다.
 *
 * 프런트는 CORS preflight 를 피하려고 Content-Type: text/plain 으로 POST 한다.
 */

var SHEET_ID = '1Ze6DnqGth2recT7ru0tTeyo7JDDSOTxZiDznbQ6iRMk';
var SHEET_NAME = '';                 // 비우면 첫 번째 탭 사용
var TZ = 'Asia/Seoul';
var ROSTER = ['김영경', '구지영', '김락희', '정하림', '윤인선', '정도연', '임찬미'];
var HEADER = ['date', 'name', 'memo', 'updated_at', 'created_at'];
var MEMO_MAX = 80;
var LOCK_MS = 8000;
var ADMIN_NAME = '정하림';
var AUTH_KEY = 'EICU2027_PIN_HASHES_V1';
var PIN_LEN = 4;
var OPINION_SHEET = '의견';
var OPINION_MAX = 200;
var OPINION_HEADER = ['time', 'text', 'name'];

/** PIN 해시 — name|pin 의 SHA-256 (16진수) */
function hashPin_(name, pin) {
  var raw = String(name) + '|' + String(pin);
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw, Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    hex += (b < 16 ? '0' : '') + b.toString(16);
  }
  return hex;
}

/** 이름별 PIN 해시표 (Script Properties, 스크립트 소유자만 볼 수 있음) */
function readAuth_() {
  var raw = PropertiesService.getScriptProperties().getProperty(AUTH_KEY);
  if (!raw) return {};
  try { return JSON.parse(raw) || {}; } catch (e) { return {}; }
}

function isAuthed_(name, pin) {
  if (ROSTER.indexOf(name) === -1) return false;
  var p = String(pin == null ? '' : pin).trim();
  if (!new RegExp('^\\d{' + PIN_LEN + '}$').test(p)) return false;
  var map = readAuth_();
  return !!map[name] && map[name] === hashPin_(name, p);
}

/** 탭을 얻고, 비어 있으면 헤더를 채운다. */
function getSheet_() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = (SHEET_NAME && ss.getSheetByName(SHEET_NAME)) || ss.getSheets()[0];
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, HEADER.length).setValues([HEADER]);
    sh.setFrozenRows(1);
  } else if (String(sh.getRange(1, HEADER.length).getValue()).trim() !== HEADER[HEADER.length - 1]) {
    // 기존 시트 A1:D1 헤더에 created_at(E1)만 덧붙인다
    sh.getRange(1, HEADER.length).setValue(HEADER[HEADER.length - 1]);
  }
  return sh;
}

/** 시트 전체를 items 배열로 읽는다. */
function readItems_(sh) {
  var last = sh.getLastRow();
  if (last < 2) return [];
  var values = sh.getRange(2, 1, last - 1, HEADER.length).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var date = normalizeDate_(row[0]);
    var name = String(row[1] || '').trim();
    if (!date || !name) continue;
    out.push({
      date: date,
      name: name,
      memo: String(row[2] || ''),
      updated_at: toIso_(row[3]),
      created_at: toIso_(row[4]) || toIso_(row[3])
    });
  }
  out.sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return ROSTER.indexOf(a.name) - ROSTER.indexOf(b.name);
  });
  return out;
}

/** '의견' 탭 — 익명 한마디. 없으면 만든다. */
function getOpinionSheet_() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = ss.getSheetByName(OPINION_SHEET);
  if (!sh) sh = ss.insertSheet(OPINION_SHEET);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, OPINION_HEADER.length).setValues([OPINION_HEADER]);
    sh.setFrozenRows(1);
  } else if (String(sh.getRange(1, OPINION_HEADER.length).getValue()).trim() !== OPINION_HEADER[OPINION_HEADER.length - 1]) {
    // 기존 A·B 2열 시트에 name(C1)만 붙인다
    sh.getRange(1, OPINION_HEADER.length).setValue(OPINION_HEADER[OPINION_HEADER.length - 1]);
  }
  return sh;
}

/** '의견' 탭의 한마디를 시간순으로 읽는다. name 이 비었으면 익명. */
function readOpinions_() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = ss.getSheetByName(OPINION_SHEET);
  if (!sh) return [];
  var last = sh.getLastRow();
  if (last < 2) return [];
  var values = sh.getRange(2, 1, last - 1, OPINION_HEADER.length).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var text = String(values[i][1] == null ? '' : values[i][1]).trim();
    if (!text) continue;
    out.push({ time: toIso_(values[i][0]), text: text, name: String(values[i][2] == null ? '' : values[i][2]).trim() });
  }
  return out;
}

/** YYYY-MM-DD 로 맞춘다. 시트가 날짜 서식이면 Date 로 들어온다. */
function normalizeDate_(v) {
  if (v instanceof Date || Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  var s = String(v || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  var m = s.match(/^(\d{4})[.\/](\d{1,2})[.\/](\d{1,2})$/);
  if (m) {
    return m[1] + '-' + pad2_(m[2]) + '-' + pad2_(m[3]);
  }
  return '';
}

function toIso_(v) {
  if (v instanceof Date || Object.prototype.toString.call(v) === '[object Date]') return v.toISOString();
  var s = String(v || '').trim();
  return s;
}

function pad2_(n) {
  n = String(n);
  return n.length < 2 ? '0' + n : n;
}

function nowIso_() {
  return new Date().toISOString();
}

/** 해당 (date, name) 행의 시트 행 번호(1-based). 없으면 -1. */
function findRow_(values, date, name) {
  for (var i = 0; i < values.length; i++) {
    if (normalizeDate_(values[i][0]) === date && String(values[i][1] || '').trim() === name) {
      return i + 2; // 헤더 한 줄 건너뛰기
    }
  }
  return -1;
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/** GET — 전체 목록 + 익명 한마디 */
function doGet(e) {
  try {
    var sh = getSheet_();
    var ops = [];
    try { ops = readOpinions_(); } catch (err2) { ops = []; }
    return jsonOut_({ ok: true, items: readItems_(sh), opinions: ops, server_time: nowIso_() });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/**
 * POST — { action: 'toggle' | 'set_memo' | 'login' | 'list' | 'add_opinion' | 'delete_opinion', date, name, memo, pin, text, time }
 * login       : name + PIN 이 맞는지 확인만 한다 (쓰기 없음)
 * toggle      : 있으면 삭제, 없으면 추가 (본인 PIN 필요)
 * set_memo    : 있으면 메모 수정, 없으면 메모와 함께 추가 ('' 이면 메모 비움, 본인 PIN 필요)
 * add_opinion : 익명 한마디 추가 (PIN 필요 없음)
 * delete_opinion : 익명 한마디 삭제 (관리자 정하림 PIN 필요)
 * 언제나 최신 전체 items 를 함께 돌려준다.
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  var locked = false;
  try {
    locked = lock.tryLock(LOCK_MS);
    if (!locked) {
      return jsonOut_({ ok: false, error: 'lock_timeout', message: '다른 사람이 저장 중입니다. 잠시 뒤 다시 시도해 주세요.' });
    }

    var body = {};
    if (e && e.postData && e.postData.contents) {
      try {
        body = JSON.parse(e.postData.contents);
      } catch (err) {
        return jsonOut_({ ok: false, error: 'bad_json' });
      }
    }

    var action = String(body.action || 'list');
    if (['list', 'login', 'change_pin', 'reset_pin', 'toggle', 'set_memo', 'add_opinion', 'delete_opinion'].indexOf(action) === -1) {
      return jsonOut_({ ok: false, error: 'bad_action' });
    }
    var sh = getSheet_();
    var changed = 'none';

    if (action === 'list') {
      return jsonOut_({ ok: true, items: readItems_(sh), opinions: readOpinions_(), changed: changed, server_time: nowIso_() });
    }

    // 한마디 — 익명이면 이름·PIN 없이, 이름으로 남기면 name+PIN 확인
    if (action === 'add_opinion') {
      var otext = String(body.text == null ? '' : body.text).replace(/\s+/g, ' ').trim();
      if (!otext) return jsonOut_({ ok: false, error: 'empty_text', message: '내용을 적어 주세요.' });
      otext = otext.slice(0, OPINION_MAX);
      var oname = String(body.name || '').trim();
      if (oname) {
        if (ROSTER.indexOf(oname) === -1) return jsonOut_({ ok: false, error: 'unknown_name' });
        if (!isAuthed_(oname, body.pin)) return jsonOut_({ ok: false, error: 'auth', message: 'PIN이 맞지 않아요.' });
      }
      var osh = getOpinionSheet_();
      osh.appendRow([nowIso_(), otext, oname]);
      return jsonOut_({ ok: true, opinions: readOpinions_(), server_time: nowIso_() });
    }

    var name = String(body.name || '').trim();

    // 로그인 확인 — 이름 + PIN
    if (action === 'login') {
      if (ROSTER.indexOf(name) === -1) return jsonOut_({ ok: false, error: 'unknown_name' });
      if (!isAuthed_(name, body.pin)) return jsonOut_({ ok: false, error: 'bad_pin', message: 'PIN이 맞지 않아요.' });
      return jsonOut_({ ok: true, name: name, server_time: nowIso_() });
    }

    // 익명 한마디 삭제 — 관리자(정하림)만
    if (action === 'delete_opinion') {
      if (name !== ADMIN_NAME) return jsonOut_({ ok: false, error: 'forbidden' });
      if (!isAuthed_(name, body.pin)) return jsonOut_({ ok: false, error: 'auth', message: 'PIN이 맞지 않아요.' });
      var dsh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(OPINION_SHEET);
      var dtime = String(body.time || '').trim();
      var dtext = String(body.text || '').trim();
      var dremoved = false;
      if (dsh && dtext) {
        var dlast = dsh.getLastRow();
        if (dlast >= 2) {
          var dvals = dsh.getRange(2, 1, dlast - 1, OPINION_HEADER.length).getValues();
          for (var di = dvals.length - 1; di >= 0; di--) {
            var rtext = String(dvals[di][1] == null ? '' : dvals[di][1]).trim();
            var rtime = toIso_(dvals[di][0]);
            if (rtext === dtext && (!dtime || rtime === dtime)) { dsh.deleteRow(di + 2); dremoved = true; break; }
          }
        }
      }
      return jsonOut_({ ok: true, removed: dremoved, opinions: readOpinions_(), server_time: nowIso_() });
    }

    // 본인 PIN 바꾸기 — 현재 PIN이 맞아야 새 PIN으로 바꿔 준다
    if (action === 'change_pin') {
      if (ROSTER.indexOf(name) === -1) return jsonOut_({ ok: false, error: 'unknown_name' });
      if (!isAuthed_(name, body.pin)) return jsonOut_({ ok: false, error: 'auth', message: 'PIN이 맞지 않아요.' });
      var newPin = String(body.new_pin == null ? '' : body.new_pin).trim();
      if (!new RegExp('^\\d{' + PIN_LEN + '}$').test(newPin)) {
        return jsonOut_({ ok: false, error: 'bad_new_pin', message: '새 PIN은 숫자 4자리여야 해요.' });
      }
      var authMap = readAuth_();
      authMap[name] = hashPin_(name, newPin);
      PropertiesService.getScriptProperties().setProperty(AUTH_KEY, JSON.stringify(authMap));
      return jsonOut_({ ok: true, name: name, server_time: nowIso_() });
    }

    // 관리자(정하림)가 잊어버린 사람의 PIN을 새 랜덤 4자리로 초기화
    if (action === 'reset_pin') {
      if (name !== ADMIN_NAME) return jsonOut_({ ok: false, error: 'forbidden' });
      if (!isAuthed_(name, body.pin)) return jsonOut_({ ok: false, error: 'auth', message: 'PIN이 맞지 않아요.' });
      var target = String(body.target || '').trim();
      if (ROSTER.indexOf(target) === -1 || target === ADMIN_NAME) return jsonOut_({ ok: false, error: 'unknown_target' });
      var newPin = String(Math.floor(1000 + Math.random() * 9000));
      var resetMap = readAuth_();
      resetMap[target] = hashPin_(target, newPin);
      PropertiesService.getScriptProperties().setProperty(AUTH_KEY, JSON.stringify(resetMap));
      return jsonOut_({ ok: true, target: target, new_pin: newPin, server_time: nowIso_() });
    }

    var date = normalizeDate_(body.date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return jsonOut_({ ok: false, error: 'bad_date' });
    }
    if (date.indexOf('2027-') !== 0) {
      return jsonOut_({ ok: false, error: 'out_of_year' });
    }
    if (ROSTER.indexOf(name) === -1) {
      return jsonOut_({ ok: false, error: 'unknown_name' });
    }
    // 쓰기는 본인 PIN 이 맞아야만 — 다른 사람 이름으로는 불가능
    if (!isAuthed_(name, body.pin)) {
      return jsonOut_({ ok: false, error: 'auth', message: 'PIN이 맞지 않아요.' });
    }

    var last = sh.getLastRow();
    var values = last >= 2 ? sh.getRange(2, 1, last - 1, HEADER.length).getValues() : [];
    var rowIndex = findRow_(values, date, name);
    var memo = String(body.memo == null ? '' : body.memo).slice(0, MEMO_MAX);

    if (action === 'toggle') {
      if (rowIndex > 0) {
        sh.deleteRow(rowIndex);
        changed = 'removed';
      } else {
        var nowAdd = nowIso_();
        sh.appendRow([date, name, memo, nowAdd, nowAdd]);
        changed = 'added';
      }
    } else { // set_memo
      if (rowIndex > 0) {
        // created_at이 비어 있는 기존 행은 수정 전 updated_at을 등록일로 옮겨 둔다
        if (!values[rowIndex - 2][4]) {
          sh.getRange(rowIndex, 5).setValue(values[rowIndex - 2][3] || nowIso_());
        }
        sh.getRange(rowIndex, 3).setValue(memo);
        sh.getRange(rowIndex, 4).setValue(nowIso_());
        changed = 'memo_updated';
      } else {
        var nowMemo = nowIso_();
        sh.appendRow([date, name, memo, nowMemo, nowMemo]);
        changed = 'added';
      }
    }

    return jsonOut_({
      ok: true,
      changed: changed,
      date: date,
      name: name,
      items: readItems_(sh),
      server_time: nowIso_()
    });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    if (locked) {
      try { lock.releaseLock(); } catch (err2) {}
    }
  }
}

/** 편의: 시트 헤더를 강제로 맞추고 싶을 때 Apps Script 편집기에서 한 번 실행. */
function setupSheet() {
  var sh = getSheet_();
  sh.getRange(1, 1, 1, HEADER.length).setValues([HEADER]);
  sh.setFrozenRows(1);
  SpreadsheetApp.openById(SHEET_ID).toast('헤더를 확인했습니다.', '2027 오프 원티드', 5);
}
