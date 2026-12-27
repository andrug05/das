'use strict';

/*
 * Read-only UI client.
 * The API below is a proposed bridge contract, not a native ATM API.
 * Keep bridgeBase empty until the transport and authentication are verified.
 */
const CONFIG = {
  bridgeBase: '',
  requestTimeoutMs: 12000,
  pollIntervalMs: 1200,
  maxPolls: 50
};

const $ = (id) => document.getElementById(id);
let dasDocument = null;
let busy = false;

function log(message) {
  const item = document.createElement('li');
  item.textContent = new Date().toLocaleTimeString() + ' — ' + message;
  $('log').prepend(item);
}

function setBusy(value) {
  busy = value;
  $('readBtn').disabled = value || !CONFIG.bridgeBase;
  $('refreshBtn').disabled = value || !CONFIG.bridgeBase;
  $('saveBtn').disabled = value || !dasDocument;
}

function setConnection(ok, text) {
  const el = $('connection');
  el.textContent = text;
  el.className = 'pill ' + (ok ? 'good' : 'warn');
}

async function api(path, options = {}) {
  if (!CONFIG.bridgeBase) throw new Error('ATM bridge не настроен');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CONFIG.requestTimeoutMs);
  try {
    const response = await fetch(CONFIG.bridgeBase.replace(/\/$/, '') + path, {
      ...options,
      signal: controller.signal,
      headers: { 'Accept': 'application/json', ...(options.headers || {}) }
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function refreshStatus() {
  setBusy(true);
  try {
    const status = await api('/api/atm/status');
    setConnection(!!status.connected, status.connected ? 'Подключено' : 'ATM недоступен');
    $('dasState').textContent = status.dasPresent === true ? 'Есть' : status.dasPresent === false ? 'Не найден' : 'Неизвестно';
    $('lastOperation').textContent = status.checkedAt || 'Проверено';
    log('Статус ATM получен');
  } catch (error) {
    setConnection(false, 'Нет связи');
    log('Проверка связи: ' + error.message);
  } finally {
    setBusy(false);
  }
}

async function readDas() {
  if (busy) return;
  setBusy(true);
  dasDocument = null;
  $('dasState').textContent = 'Чтение…';
  $('dasSize').textContent = '—';
  $('preview').textContent = 'Запрос чтения отправлен. Ожидание ответа ATM…';
  log('Запуск read-only запроса DAS');
  try {
    const started = await api('/api/atm/das/read', { method: 'POST' });
    if (!started.requestId) throw new Error('Bridge не вернул requestId');
    let result = null;
    for (let i = 0; i < CONFIG.maxPolls; i++) {
      await new Promise(resolve => setTimeout(resolve, CONFIG.pollIntervalMs));
      result = await api('/api/atm/das/result/' + encodeURIComponent(started.requestId));
      if (['success', 'failed', 'not_found'].includes(result.state)) break;
    }
    if (!result || result.state !== 'success' || typeof result.content !== 'string') {
      throw new Error(result?.message || 'Чтение не завершено или документ отсутствует');
    }
    dasDocument = result.content;
    $('dasState').textContent = 'Прочитан';
    $('dasSize').textContent = (result.size || new Blob([dasDocument]).size) + ' байт';
    $('lastOperation').textContent = new Date().toLocaleString();
    $('preview').textContent = dasDocument.slice(0, 12000);
    log('DAS получен: ' + $('dasSize').textContent);
  } catch (error) {
    $('dasState').textContent = 'Ошибка / нет ответа';
    $('preview').textContent = error.message;
    log('Ошибка: ' + error.message);
  } finally {
    setBusy(false);
  }
}

function saveXml() {
  if (!dasDocument) return;
  const blob = new Blob([dasDocument], { type: 'application/xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ATM_DAS_' + new Date().toISOString().replace(/[:.]/g, '-') + '.xml';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  log('XML сохранён через браузер/WebView');
}

$('readBtn').addEventListener('click', readDas);
$('saveBtn').addEventListener('click', saveXml);
$('refreshBtn').addEventListener('click', refreshStatus);

setBusy(false);
if (!CONFIG.bridgeBase) {
  $('readBtn').disabled = true;
  $('refreshBtn').disabled = true;
  log('Bridge API пока не подключён; чтение не имитируется.');
}
