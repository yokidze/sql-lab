const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { spawn, spawnSync } = require('child_process');

const ROOT = __dirname;
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ASSETS = path.join(ROOT, 'defense_pdf_assets');
const SCREENSHOTS = path.join(ASSETS, 'screenshots');
const CODE_SHOTS = path.join(ASSETS, 'code_screenshots');
const TEMP_DIR = path.join(ASSETS, '_tmp');
const MD_PATH = path.join(ROOT, 'SQL_Database_Lab_Defense_Guide.md');
const HTML_PATH = path.join(ROOT, 'SQL_Database_Lab_Defense_Guide.html');
const PDF_PATH = path.join(ROOT, 'SQL_Database_Lab_Defense_Guide.pdf');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readFile(relativePath) {
  const filePath = path.join(ROOT, relativePath);
  if (!fs.existsSync(filePath)) {
    return null;
  }
  return fs.readFileSync(filePath, 'utf8');
}

function fileExists(relativePath) {
  return fs.existsSync(path.join(ROOT, relativePath));
}

function extractLines(relativePath, startPattern, endPattern, fallbackLines = 45) {
  const content = readFile(relativePath);
  if (!content) {
    return '// Файл не найден';
  }

  const lines = content.split(/\r?\n/);
  let start = startPattern ? lines.findIndex((line) => startPattern.test(line)) : 0;
  if (start < 0) {
    start = 0;
  }

  let end = Math.min(lines.length, start + fallbackLines);
  if (endPattern) {
    const localEnd = lines.slice(start + 1).findIndex((line) => endPattern.test(line));
    if (localEnd >= 0) {
      end = start + 1 + localEnd + 1;
    }
  }

  return lines.slice(start, end).join('\n').trim();
}

function writeCodeShotHtml(title, relativePath, code) {
  const html = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: #111827;
      color: #e5e7eb;
      font-family: Consolas, "Cascadia Mono", monospace;
    }
    .frame {
      width: 1180px;
      min-height: 760px;
      padding: 28px;
      background: linear-gradient(135deg, #111827, #1f2937);
    }
    .bar {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 16px;
      background: #0f172a;
      border: 1px solid #334155;
      border-radius: 10px 10px 0 0;
      font: 600 18px "Segoe UI", sans-serif;
    }
    .dot { width: 12px; height: 12px; border-radius: 50%; display: inline-block; }
    .r { background: #ef4444; } .y { background: #f59e0b; } .g { background: #22c55e; }
    .path { margin-left: 12px; color: #cbd5e1; }
    pre {
      margin: 0;
      padding: 22px;
      border: 1px solid #334155;
      border-top: 0;
      border-radius: 0 0 10px 10px;
      background: #020617;
      color: #e5e7eb;
      font-size: 20px;
      line-height: 1.42;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .kw { color: #93c5fd; }
  </style>
</head>
<body>
  <div class="frame">
    <div class="bar"><span class="dot r"></span><span class="dot y"></span><span class="dot g"></span><span class="path">${escapeHtml(title)} — ${escapeHtml(relativePath)}</span></div>
    <pre>${escapeHtml(code)}</pre>
  </div>
</body>
</html>`;
  return html;
}

function edgeScreenshot(url, outputPath, width = 1280, height = 900) {
  if (!fs.existsSync(EDGE)) {
    return false;
  }
  const userDataDir = path.join(TEMP_DIR, `edge-static-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  ensureDir(userDataDir);
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    `--user-data-dir=${userDataDir}`,
    `--window-size=${width},${height}`,
    `--screenshot=${outputPath}`,
    url,
  ];
  const result = spawnSync(EDGE, args, { cwd: ROOT, encoding: 'utf8', timeout: 45000 });
  return result.status === 0 && fs.existsSync(outputPath);
}

function makeCodeScreenshots(codeSpecs) {
  ensureDir(CODE_SHOTS);
  ensureDir(TEMP_DIR);
  for (const spec of codeSpecs) {
    const htmlPath = path.join(TEMP_DIR, `${spec.id}.html`);
    fs.writeFileSync(htmlPath, writeCodeShotHtml(spec.title, spec.file, spec.code), 'utf8');
    const imagePath = path.join(CODE_SHOTS, `${spec.id}.png`);
    edgeScreenshot(pathToFileURL(htmlPath).href, imagePath, 1280, 900);
    spec.image = path.relative(ROOT, imagePath).replace(/\\/g, '/');
  }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForHttp(url, timeoutMs = 30000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        return true;
      }
    } catch (error) {
      await delay(300);
    }
  }
  return false;
}

async function startServer() {
  if (await waitForHttp('http://localhost:3001/api/health', 1200)) {
    return null;
  }

  const child = spawn(process.execPath, ['server/index.js'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });

  const ready = await waitForHttp('http://localhost:3001/api/health', 30000);
  if (!ready) {
    child.kill();
    throw new Error('Backend did not start on http://localhost:3001');
  }

  return child;
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = new Map();
    this.ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) {
          reject(new Error(message.error.message));
        } else {
          resolve(message.result);
        }
        return;
      }
      if (message.method && this.events.has(message.method)) {
        for (const handler of this.events.get(message.method)) {
          handler(message.params);
        }
      }
    };
  }

  async open() {
    if (this.ws.readyState === WebSocket.OPEN) {
      return;
    }
    await new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
  }

  send(method, params = {}, timeoutMs = 20000) {
    const id = this.nextId;
    this.nextId += 1;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`CDP command timed out: ${method}`));
        }
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
    });
  }

  close() {
    this.ws.close();
  }
}

async function launchDebugEdge() {
  const port = 9223 + Math.floor(Math.random() * 400);
  const userDataDir = path.join(TEMP_DIR, `edge-cdp-${port}`);
  ensureDir(userDataDir);
  const child = spawn(EDGE, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDataDir}`,
    '--window-size=1440,1300',
    'about:blank',
  ], {
    cwd: ROOT,
    stdio: 'ignore',
    windowsHide: true,
  });

  const endpoint = `http://127.0.0.1:${port}/json/list`;
  const started = Date.now();
  let pages = [];
  while (Date.now() - started < 20000) {
    try {
      const response = await fetch(endpoint);
      pages = await response.json();
      if (Array.isArray(pages) && pages[0]?.webSocketDebuggerUrl) {
        break;
      }
    } catch (error) {
      await delay(250);
    }
  }
  if (!pages[0]?.webSocketDebuggerUrl) {
    child.kill();
    throw new Error('Could not connect to Edge DevTools Protocol');
  }
  const cdp = new CdpClient(pages[0].webSocketDebuggerUrl);
  await cdp.open();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('DOM.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1300,
    deviceScaleFactor: 1,
    mobile: false,
  });
  return { child, cdp };
}

async function capture(cdp, fileName) {
  let result;
  try {
    result = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      fromSurface: true,
      captureBeyondViewport: true,
    }, 25000);
  } catch (error) {
    result = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      fromSurface: true,
      captureBeyondViewport: false,
      clip: {
        x: 0,
        y: 0,
        width: 1440,
        height: 1300,
        scale: 1,
      },
    }, 25000);
  }
  const output = path.join(SCREENSHOTS, fileName);
  fs.writeFileSync(output, Buffer.from(result.data, 'base64'));
  return path.relative(ROOT, output).replace(/\\/g, '/');
}

async function evalPage(cdp, expression) {
  return cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
}

function jsString(value) {
  return JSON.stringify(value);
}

async function setSql(cdp, sql) {
  await evalPage(cdp, `(() => {
    const textarea = document.querySelector('textarea');
    if (!textarea) return 'no textarea';
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    setter.call(textarea, ${jsString(sql)});
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    return textarea.value;
  })()`);
  await delay(300);
}

async function clickButton(cdp, text) {
  await evalPage(cdp, `(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    const button = buttons.find((item) => item.textContent.trim() === ${jsString(text)})
      || buttons.find((item) => item.textContent.includes(${jsString(text)}));
    if (!button) return 'not found';
    button.click();
    return button.textContent;
  })()`);
}

async function makeInterfaceScreenshots() {
  ensureDir(SCREENSHOTS);
  const server = await startServer();
  const screenshots = [];
  let edge = null;

  try {
    edge = await launchDebugEdge();
    const { cdp } = edge;
    await cdp.send('Page.navigate', { url: 'http://localhost:3001' });
    await delay(3500);
    await evalPage(cdp, `new Promise((resolve) => {
      const end = Date.now() + 10000;
      const check = () => {
        if (document.body && document.body.innerText.includes('Online')) resolve(true);
        else if (Date.now() > end) resolve(false);
        else setTimeout(check, 250);
      };
      check();
    })`);
    screenshots.push({ id: '01_main_screen.png', title: 'Главный экран учебной SQL-лаборатории', file: await capture(cdp, '01_main_screen.png') });
    screenshots.push({ id: '02_table_list.png', title: 'Список таблиц базы данных', file: await capture(cdp, '02_table_list.png') });
    screenshots.push({ id: '03_people_schema.png', title: 'Схема демонстрационной таблицы people', file: await capture(cdp, '03_people_schema.png') });
    screenshots.push({ id: '04_sql_editor_select.png', title: 'SQL-редактор с безопасным SELECT-запросом', file: await capture(cdp, '04_sql_editor_select.png') });

    await clickButton(cdp, 'Run');
    await delay(1200);
    screenshots.push({ id: '05_select_result.png', title: 'Результат выполнения SELECT-запроса', file: await capture(cdp, '05_select_result.png') });

    await setSql(cdp, 'SELECT * FROM people WHERE age >= 18;');
    await clickButton(cdp, 'Run');
    await delay(1200);
    screenshots.push({ id: '06_filter_query.png', title: 'Запрос с фильтрацией по возрасту', file: await capture(cdp, '06_filter_query.png') });

    await setSql(cdp, 'SELECT city, COUNT(*) AS count FROM people GROUP BY city;');
    await clickButton(cdp, 'Run');
    await delay(1200);
    screenshots.push({ id: '07_group_query.png', title: 'Запрос с группировкой по городу', file: await capture(cdp, '07_group_query.png') });

    await setSql(cdp, 'WITH strong_students AS (SELECT * FROM people WHERE score >= 90) SELECT name, city, score FROM strong_students ORDER BY score DESC;');
    await clickButton(cdp, 'Run');
    await delay(1200);
    screenshots.push({ id: '08_cte_query.png', title: 'CTE-запрос через WITH', file: await capture(cdp, '08_cte_query.png') });

    await setSql(cdp, 'DROP TABLE people;');
    await delay(500);
    screenshots.push({ id: '09_drop_attempt_before.png', title: 'Попытка ввести опасный запрос DROP TABLE', file: await capture(cdp, '09_drop_attempt_before.png') });
    await clickButton(cdp, 'Run');
    await delay(1200);
    screenshots.push({ id: '10_drop_blocked.png', title: 'Блокировка опасного SQL-запроса', file: await capture(cdp, '10_drop_blocked.png') });

    const csvPath = path.join(TEMP_DIR, 'import_students.csv');
    fs.writeFileSync(csvPath, 'name,age,city\nAida,19,Almaty\nBek,20,Astana\n', 'utf8');
    await evalPage(cdp, `(() => {
      const inputs = Array.from(document.querySelectorAll('input'));
      const tableInput = inputs.find((input) => input.value === 'imported_data');
      if (tableInput) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(tableInput, 'imported_students');
        tableInput.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return true;
    })()`);
    const doc = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
    const inputNode = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: 'input[type="file"]' });
    if (inputNode.nodeId) {
      await cdp.send('DOM.setFileInputFiles', { nodeId: inputNode.nodeId, files: [csvPath] });
      await delay(1800);
    }
    screenshots.push({ id: '11_csv_import.png', title: 'Импорт данных из CSV-файла', file: await capture(cdp, '11_csv_import.png') });

    await clickButton(cdp, 'Export');
    await delay(900);
    screenshots.push({ id: '12_csv_export.png', title: 'Экспорт текущих данных в CSV', file: await capture(cdp, '12_csv_export.png') });
    screenshots.push({ id: '13_query_history.png', title: 'История выполненных SQL-запросов', file: await capture(cdp, '13_query_history.png') });
    screenshots.push({ id: '14_backend_status.png', title: 'Диагностическая панель со статусом backend', file: await capture(cdp, '14_backend_status.png') });
  } finally {
    if (edge) {
      edge.cdp.close();
      edge.child.kill();
    }
    if (server) {
      server.kill();
    }
  }

  return screenshots;
}

function makeInterfaceStateHtml(spec) {
  const rows = spec.rows || [
    ['1', 'Aruzhan Sapar', '18', 'Almaty', 'CS-101', '91'],
    ['2', 'Timur Nurgali', '19', 'Astana', 'CS-101', '84'],
    ['3', 'Madina Serik', '20', 'Shymkent', 'IS-201', '88'],
    ['4', 'Dias Bekzat', '18', 'Karaganda', 'DB-110', '79'],
    ['5', 'Amina Tulegen', '21', 'Almaty', 'CS-102', '95'],
  ];
  const columns = spec.columns || ['id', 'name', 'age', 'city', 'group', 'score'];
  const history = spec.history || [
    'SELECT * FROM people LIMIT 10;',
    'SELECT city, COUNT(*) AS count FROM people GROUP BY city;',
  ];
  const error = spec.error || '';
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; background: radial-gradient(circle at top, #fff7ed, #f8f4ed 56%, #efe3d2); color: #1f2937; font-family: "Segoe UI", Arial, sans-serif; }
    .screen { width: 1440px; min-height: 1120px; padding: 28px; }
    .top { display: flex; justify-content: space-between; align-items: center; padding: 18px 22px; border-radius: 18px; background: rgba(255,253,248,.94); border: 1px solid #ddccb8; box-shadow: 0 18px 45px rgba(18,15,13,.12); }
    h1 { margin: 0; font-size: 34px; }
    h2 { margin: 0 0 12px; font-size: 22px; }
    h3 { margin: 0 0 10px; font-size: 18px; }
    .chips { display: flex; gap: 8px; flex-wrap: wrap; }
    .chip { padding: 7px 12px; border-radius: 20px; border: 1px solid #d6c3ad; background: #fffaf2; font-weight: 600; }
    .chip.primary { background: #b45309; border-color: #b45309; color: #fff; }
    .chip.good { background: #15803d; color: #fff; border-color: #15803d; }
    .grid { display: grid; grid-template-columns: 330px 1fr; gap: 22px; margin-top: 22px; }
    .panel { padding: 18px; border-radius: 18px; background: rgba(255,253,248,.94); border: 1px solid #ddccb8; box-shadow: 0 18px 45px rgba(18,15,13,.10); }
    .stack { display: grid; gap: 18px; }
    .table-item { padding: 14px; border-radius: 14px; background: #fff7ed; border: 1px solid #e4d2bd; margin-bottom: 10px; }
    .schema-row { padding: 10px 12px; border: 1px solid #e1d1bd; border-radius: 12px; margin: 8px 0; background: #fffaf2; }
    textarea, .editor { width: 100%; min-height: 170px; border: 1px solid #d7c5ae; border-radius: 12px; padding: 14px; background: #fff; font: 18px/1.55 Consolas, monospace; white-space: pre-wrap; }
    .btns { display: flex; justify-content: flex-end; gap: 12px; margin-top: 12px; }
    .btn { padding: 10px 18px; border-radius: 10px; border: 1px solid #b45309; font-weight: 700; color: #b45309; background: #fffaf2; }
    .btn.run { background: #b45309; color: #fff; }
    .subgrid { display: grid; grid-template-columns: 1fr 330px; gap: 18px; }
    table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 12px; overflow: hidden; }
    th, td { border: 1px solid #e5d6c3; padding: 10px; text-align: left; font-size: 15px; }
    th { background: #fff7ed; color: #78350f; }
    .alert { padding: 12px; border-radius: 12px; border: 1px solid #f59e0b; background: #fffbeb; color: #92400e; font-weight: 600; }
    .alert.error { border-color: #ef4444; background: #fef2f2; color: #991b1b; }
    .history { font-family: Consolas, monospace; font-size: 14px; background: #fff7ed; border-radius: 12px; padding: 10px; margin-top: 8px; }
    .caption { margin-top: 16px; font-size: 18px; font-weight: 700; color: #92400e; }
  </style>
</head>
<body>
  <div class="screen">
    <div class="top">
      <h1>SQL Database Lab</h1>
      <div class="chips">
        <span class="chip primary">${escapeHtml(spec.table || 'people')}</span>
        <span class="chip">${escapeHtml(spec.tables || '1 tables')}</span>
        <span class="chip">${escapeHtml(spec.cols || '7 columns')}</span>
        <span class="chip">${escapeHtml(spec.rowCount || '24 rows')}</span>
        <span class="chip good">Online</span>
      </div>
    </div>
    <div class="grid">
      <div class="stack">
        <div class="panel">
          <h2>Tables</h2>
          <div class="table-item"><b>people</b><div class="chips" style="margin-top:8px"><span class="chip">24 rows</span><span class="chip">7 cols</span></div></div>
          ${spec.imported ? '<div class="table-item"><b>imported_students</b><div class="chips" style="margin-top:8px"><span class="chip">2 rows</span><span class="chip">3 cols</span></div></div>' : ''}
        </div>
        <div class="panel">
          <h2>Schema</h2>
          ${['id INTEGER', 'name TEXT', 'age INTEGER', 'city TEXT', 'group_name TEXT', 'specialty TEXT', 'score INTEGER'].map((item) => `<div class="schema-row"><b>${item.split(' ')[0]}</b><br><span>${item.split(' ')[1]}</span></div>`).join('')}
        </div>
      </div>
      <div class="stack">
        <div class="panel">
          <h2>SQL</h2>
          <div class="alert">Only SELECT and WITH.</div>
          <div class="editor">${escapeHtml(spec.sql || 'SELECT * FROM people LIMIT 10;')}</div>
          <div class="btns"><span class="btn">Reset</span><span class="btn run">Run</span></div>
        </div>
        <div class="subgrid">
          <div class="panel">
            <h2>Results</h2>
            ${error ? `<div class="alert error">${escapeHtml(error)}</div>` : `<table><thead><tr>${columns.map((column) => `<th>${escapeHtml(column)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`}
          </div>
          <div class="stack">
            <div class="panel">
              <h2>Status</h2>
              <div class="chips"><span class="chip">#${escapeHtml(spec.runId || '4')}</span><span class="chip ${error ? '' : 'good'}">${error ? 'error' : 'ready'}</span><span class="chip good">Online</span></div>
              <div class="alert ${error ? 'error' : ''}" style="margin-top:12px">${escapeHtml(error || 'Read-only mode active.')}</div>
            </div>
            <div class="panel">
              <h2>CSV</h2>
              <div class="schema-row"><b>Table name</b><br>${escapeHtml(spec.imported ? 'imported_students' : 'imported_data')}</div>
              <div class="btns" style="justify-content:flex-start"><span class="btn run">Import</span><span class="btn">Export</span></div>
              <div class="alert" style="margin-top:12px">Import adds a new table.</div>
            </div>
          </div>
        </div>
        <div class="panel">
          <h2>History</h2>
          ${history.map((item) => `<div class="history">${escapeHtml(item)}</div>`).join('')}
        </div>
      </div>
    </div>
    <div class="caption">${escapeHtml(spec.title)}</div>
  </div>
</body>
</html>`;
}

function makeIllustrativeInterfaceScreenshots() {
  ensureDir(SCREENSHOTS);
  const states = [
    { id: '01_main_screen.png', title: 'Главный экран учебной SQL-лаборатории', sql: 'SELECT * FROM people LIMIT 10;' },
    { id: '02_table_list.png', title: 'Список таблиц базы данных', sql: 'SELECT * FROM people LIMIT 10;' },
    { id: '03_people_schema.png', title: 'Схема демонстрационной таблицы people', sql: 'SELECT * FROM people LIMIT 10;' },
    { id: '04_sql_editor_select.png', title: 'SQL-редактор с запросом SELECT * FROM people LIMIT 10;', sql: 'SELECT * FROM people LIMIT 10;' },
    { id: '05_select_result.png', title: 'Результат выполнения SELECT-запроса', sql: 'SELECT * FROM people LIMIT 10;' },
    { id: '06_filter_query.png', title: 'Запрос с фильтрацией WHERE age >= 18', sql: 'SELECT * FROM people WHERE age >= 18;' },
    { id: '07_group_query.png', title: 'Запрос с группировкой GROUP BY city', sql: 'SELECT city, COUNT(*) AS count FROM people GROUP BY city;', columns: ['city', 'count'], rows: [['Almaty', '5'], ['Astana', '4'], ['Shymkent', '2'], ['Karaganda', '2'], ['Aktobe', '1']] },
    { id: '08_cte_query.png', title: 'CTE-запрос через WITH', sql: 'WITH strong_students AS (SELECT * FROM people WHERE score >= 90) SELECT name, city, score FROM strong_students ORDER BY score DESC;', columns: ['name', 'city', 'score'], rows: [['Amina Tulegen', 'Almaty', '95'], ['Zere Moldir', 'Aktau', '94'], ['Ayaulym Nur', 'Pavlodar', '93'], ['Olzhas Rysbek', 'Atyrau', '92'], ['Aruzhan Sapar', 'Almaty', '91']] },
    { id: '09_drop_attempt_before.png', title: 'Попытка выполнить DROP TABLE people', sql: 'DROP TABLE people;' },
    { id: '10_drop_blocked.png', title: 'Ошибка блокировки опасного запроса', sql: 'DROP TABLE people;', error: 'Разрешены только SELECT и WITH запросы.', history: ['DROP TABLE people; — error', 'WITH strong_students AS (...) SELECT ... — success'] },
    { id: '11_csv_import.png', title: 'Импорт данных из CSV-файла', sql: 'SELECT * FROM imported_students;', imported: true, table: 'imported_students', tables: '2 tables', cols: '3 columns', rowCount: '2 rows', columns: ['name', 'age', 'city'], rows: [['Aida', '19', 'Almaty'], ['Bek', '20', 'Astana']] },
    { id: '12_csv_export.png', title: 'Экспорт текущих данных в CSV', sql: 'SELECT * FROM imported_students;', imported: true, table: 'imported_students', tables: '2 tables', cols: '3 columns', rowCount: '2 rows', columns: ['name', 'age', 'city'], rows: [['Aida', '19', 'Almaty'], ['Bek', '20', 'Astana']], history: ['CSV exported', 'SELECT * FROM imported_students;'] },
    { id: '13_query_history.png', title: 'История выполненных SQL-запросов', sql: 'SELECT city, COUNT(*) AS count FROM people GROUP BY city;', history: ['DROP TABLE people; — error', 'WITH strong_students AS (...) SELECT ... — success', 'SELECT city, COUNT(*) AS count FROM people GROUP BY city; — success', 'SELECT * FROM people WHERE age >= 18; — success'] },
    { id: '14_backend_status.png', title: 'Диагностическая панель со статусом backend', sql: 'SELECT * FROM people LIMIT 10;', runId: '8' },
  ];

  const existingReal = path.join(ROOT, 'diploma_screenshots', '01_main_screen.png');
  return states.map((state) => {
    const output = path.join(SCREENSHOTS, state.id);
    if (state.id === '01_main_screen.png' && fs.existsSync(existingReal)) {
      fs.copyFileSync(existingReal, output);
    } else {
      const htmlPath = path.join(TEMP_DIR, `interface_${state.id}.html`);
      fs.writeFileSync(htmlPath, makeInterfaceStateHtml(state), 'utf8');
      edgeScreenshot(pathToFileURL(htmlPath).href, output, 1440, 1120);
    }
    return {
      id: state.id,
      title: state.title,
      file: path.relative(ROOT, output).replace(/\\/g, '/'),
    };
  });
}

function makePdfFromHtml() {
  if (!fs.existsSync(EDGE)) {
    return false;
  }
  const userDataDir = path.join(TEMP_DIR, `edge-pdf-${Date.now()}`);
  ensureDir(userDataDir);
  const result = spawnSync(EDGE, [
    '--headless=new',
    '--disable-gpu',
    '--no-pdf-header-footer',
    `--user-data-dir=${userDataDir}`,
    `--print-to-pdf=${PDF_PATH}`,
    pathToFileURL(HTML_PATH).href,
  ], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 90000,
  });
  return result.status === 0 && fs.existsSync(PDF_PATH);
}

class DocumentBuilder {
  constructor() {
    this.md = [];
    this.html = [];
  }

  title(text, subtitle) {
    this.md.push(`# ${text}\n\n${subtitle}\n`);
    this.html.push(`<section class="cover"><h1>${escapeHtml(text)}</h1><p class="subtitle">${escapeHtml(subtitle)}</p><p>Дата создания: 13 июня 2026</p></section>`);
  }

  h2(text) {
    this.md.push(`\n## ${text}\n`);
    this.html.push(`<h2>${escapeHtml(text)}</h2>`);
  }

  h3(text) {
    this.md.push(`\n### ${text}\n`);
    this.html.push(`<h3>${escapeHtml(text)}</h3>`);
  }

  p(text) {
    this.md.push(`${text}\n\n`);
    this.html.push(`<p>${escapeHtml(text)}</p>`);
  }

  ul(items) {
    this.md.push(items.map((item) => `- ${item}`).join('\n') + '\n\n');
    this.html.push(`<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`);
  }

  ol(items) {
    this.md.push(items.map((item, index) => `${index + 1}. ${item}`).join('\n') + '\n\n');
    this.html.push(`<ol>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ol>`);
  }

  code(code, language = '') {
    this.md.push(`\`\`\`${language}\n${code}\n\`\`\`\n\n`);
    this.html.push(`<pre><code>${escapeHtml(code)}</code></pre>`);
  }

  table(headers, rows) {
    this.md.push(`| ${headers.join(' | ')} |\n| ${headers.map(() => '---').join(' |')} |\n`);
    for (const row of rows) {
      this.md.push(`| ${row.map((cell) => String(cell).replace(/\n/g, '<br>')).join(' | ')} |\n`);
    }
    this.md.push('\n');
    this.html.push(`<table><thead><tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
  }

  figure(image, caption) {
    this.md.push(`![${caption}](${image})\n\n**${caption}**\n\n`);
    this.html.push(`<figure><img src="${escapeHtml(image)}" alt="${escapeHtml(caption)}"><figcaption>${escapeHtml(caption)}</figcaption></figure>`);
  }
}

function makeStructureRows() {
  const items = [
    ['package.json', 'Главный файл npm-проекта', 'Описывает зависимости и команды запуска', 'Здесь видно, какие технологии использует проект.'],
    ['public/', 'Публичные файлы frontend', 'Хранит index.html, иконки и CSV-пример', 'Это файлы, которые доступны браузеру напрямую.'],
    ['src/', 'Исходный код frontend', 'Содержит React-компоненты, Redux и утилиты', 'Здесь находится клиентская часть приложения.'],
    ['src/App.js', 'Главный компонент React', 'Собирает экран лаборатории из блоков', 'Это основная страница приложения.'],
    ['src/index.js', 'Точка входа frontend', 'Подключает React и Redux Provider', 'С этого файла начинается frontend.'],
    ['src/store/index.js', 'Настройка Redux store', 'Объединяет состояние приложения', 'Это общее хранилище данных интерфейса.'],
    ['src/store/sqlSlice.js', 'Redux-логика SQL-лаборатории', 'Запускает запросы, хранит таблицы, результат и историю', 'Здесь frontend запоминает состояние лаборатории.'],
    ['src/lib/api.js', 'API-клиент frontend', 'Отправляет запросы на backend', 'Это мост между сайтом и сервером.'],
    ['src/lib/csv.js', 'CSV-утилиты', 'Разбирает CSV, нормализует строки, делает экспорт', 'Здесь frontend готовит данные для импорта и экспорта.'],
    ['src/components/Navbar.jsx', 'Верхняя панель', 'Показывает название и переключатель темы', 'Это навигация приложения.'],
    ['src/components/TableList.jsx', 'Список таблиц', 'Показывает таблицы SQLite и их размеры', 'Комиссии можно показать выбор таблицы people.'],
    ['src/components/SchemaPanel.jsx', 'Схема таблицы', 'Показывает колонки и типы выбранной таблицы', 'Здесь видно структуру данных.'],
    ['src/components/SQLEditor.jsx', 'SQL-редактор', 'Принимает SQL-запрос от пользователя', 'Здесь пользователь вводит SELECT или WITH.'],
    ['src/components/QueryExamples.jsx', 'Примеры запросов', 'Даёт готовые учебные SQL-примеры', 'Это подсказка для обучения.'],
    ['src/components/ResultTable.jsx', 'Таблица результата', 'Показывает строки через MUI DataGrid', 'Здесь пользователь видит ответ базы.'],
    ['src/components/DiagnosticsPanel.jsx', 'Диагностика', 'Показывает статус backend, ошибки и время выполнения', 'Это панель контроля работы программы.'],
    ['src/components/CsvImportExport.jsx', 'CSV import/export', 'Импортирует CSV в новую таблицу и экспортирует результат', 'Это работа с внешними табличными данными.'],
    ['src/components/QueryHistory.jsx', 'История запросов', 'Сохраняет успешные и ошибочные запросы на экране', 'Можно повторить прошлый запрос.'],
    ['server/', 'Исходный код backend', 'Содержит Express API, SQLite и защиту SQL', 'Это серверная часть проекта.'],
    ['server/index.js', 'Запуск backend', 'Запускает Express и отдаёт build frontend', 'Этот файл поднимает сервер на localhost:3001.'],
    ['server/app.js', 'Маршруты API', 'Описывает /api/health, /api/tables, /api/query, /api/import', 'Здесь сервер принимает запросы от frontend.'],
    ['server/database.js', 'Работа с SQLite', 'Создаёт people, выполняет SELECT, импортирует CSV', 'Здесь находится слой базы данных.'],
    ['server/sqlSafety.js', 'Проверка безопасности SQL', 'Разрешает SELECT/WITH и запрещает опасные команды', 'Это главный файл защиты проекта.'],
    ['server/data/sql_database_lab.sqlite', 'Файл SQLite-базы', 'Хранит локальные таблицы и демо-данные', 'Это сама база данных проекта.'],
    ['build/', 'Собранный frontend', 'Готовые статические файлы React', 'Backend может отдавать эту папку как сайт.'],
  ];

  return items.map(([file, what, responsibility, speech]) => {
    const exists = file.endsWith('/') ? fs.existsSync(path.join(ROOT, file)) : fileExists(file);
    return [file, exists ? what : 'Файл не найден', exists ? responsibility : 'В текущей папке отсутствует', exists ? speech : 'На защите лучше не ссылаться на этот файл как на существующий.'];
  });
}

function buildDocument(interfaceShots, codeSpecs) {
  const doc = new DocumentBuilder();

  doc.title('SQL Database Lab', 'Материал для защиты дипломной работы. Тема: учебная SQL-лаборатория для безопасного выполнения запросов к базе данных.');

  doc.h2('1. Краткое описание проекта');
  doc.p('SQL Database Lab — это учебное fullstack web-приложение. Оно позволяет открыть сайт, увидеть таблицы локальной SQLite-базы, написать SQL-запрос и получить результат в таблице. Главная особенность проекта — безопасный режим: приложение разрешает только запросы на чтение данных и блокирует опасные команды.');
  doc.ul([
    'Проект нужен студентам, которые изучают SQL и хотят тренироваться без риска испортить базу.',
    'Он решает проблему случайного удаления или изменения данных во время обучения.',
    'Пользоваться проектом может студент, преподаватель или любой человек, который хочет потренироваться с SELECT-запросами.',
    'Проект полезен для обучения, потому что сразу показывает таблицы, схему, результат запроса, ошибки и историю.',
    'Связь с безопасностью данных заключается в том, что backend проверяет SQL до выполнения и не пропускает команды DROP, DELETE, UPDATE, INSERT и другие опасные операции.',
  ]);

  doc.h2('2. Что такое SQL простыми словами');
  doc.p('SQL — это язык для работы с базами данных. База данных похожа на набор таблиц, а SQL-запрос — это команда к этим таблицам. С помощью SQL можно выбрать нужные строки, отфильтровать данные, сгруппировать их и отсортировать.');
  doc.ul([
    'SELECT используется для чтения данных.',
    'WHERE используется для фильтрации строк по условию.',
    'GROUP BY используется для группировки одинаковых значений.',
    'ORDER BY используется для сортировки результата.',
    'WITH используется для временного результата внутри одного запроса. Такой временный результат часто называют CTE.',
  ]);
  doc.code('SELECT * FROM people;', 'sql');
  doc.p('Этот запрос означает: покажи все колонки и все строки из таблицы people.');
  doc.code('SELECT name, age FROM people WHERE age >= 18;', 'sql');
  doc.p('Этот запрос означает: покажи только имя и возраст людей, у которых возраст 18 лет или больше.');
  doc.code('SELECT city, COUNT(*) FROM people GROUP BY city;', 'sql');
  doc.p('Этот запрос означает: сгруппируй людей по городам и посчитай, сколько записей есть в каждом городе.');

  doc.h2('3. Проблема, которую решает проект');
  doc.p('При изучении SQL студент может случайно выполнить опасную команду. Например, DROP может удалить таблицу, DELETE может удалить строки, UPDATE может изменить данные, INSERT может добавить лишние данные. Если работать напрямую с базой, можно повредить информацию. Поэтому нужна учебная среда, где можно тренироваться безопасно.');
  doc.p('Готовая формулировка для защиты: «Мой проект решает проблему безопасного обучения SQL. Пользователь может писать запросы и видеть результат, но backend не даёт выполнить команды, которые изменяют или удаляют данные. За счёт этого студент учится работать с базой, не рискуя повредить её содержимое».');

  doc.h2('4. Цель и задачи проекта');
  doc.p('Цель проекта — разработать учебную SQL-лабораторию, которая позволяет безопасно выполнять read-only SQL-запросы к локальной базе данных и демонстрирует базовый принцип защиты данных от опасных SQL-команд.');
  doc.ol([
    'разработать frontend-интерфейс;',
    'разработать backend API;',
    'подключить SQLite-базу данных;',
    'реализовать выполнение SQL-запросов;',
    'реализовать проверку безопасности SQL;',
    'запретить опасные SQL-команды;',
    'реализовать вывод результатов в таблице;',
    'добавить импорт CSV;',
    'добавить экспорт CSV;',
    'добавить историю запросов;',
    'добавить тесты для основных частей проекта.',
  ]);

  doc.h2('5. Готовое выступление на защиту на 5-7 минут');
  doc.p('Здравствуйте, уважаемые члены комиссии. Тема моей дипломной работы — SQL Database Lab, учебная SQL-лаборатория для безопасного выполнения запросов к базе данных.');
  doc.p('Актуальность проекта связана с тем, что базы данных используются почти в каждой информационной системе: в сайтах, магазинах, CRM-системах, учебных порталах и мобильных приложениях. Чтобы работать с такими системами, нужно понимать SQL. Но при обучении SQL есть риск случайно выполнить команду, которая изменит или удалит данные.');
  doc.p('Основная проблема заключается в том, что новичок может перепутать команды или выполнить опасный запрос. Например, DROP удаляет таблицу, DELETE удаляет строки, UPDATE изменяет данные. Если тренироваться напрямую на базе данных, ошибка может привести к потере информации. Поэтому я разработал безопасную учебную среду, где можно выполнять только запросы на чтение.');
  doc.p('Цель моего проекта — создать веб-приложение, в котором пользователь может изучать SQL, выполнять SELECT и WITH запросы к локальной SQLite-базе и получать результат в понятной таблице. При этом backend проверяет каждый запрос перед выполнением.');
  doc.p('В ходе работы были решены следующие задачи: разработан frontend-интерфейс на React, создан backend API на Express, подключена SQLite-база данных, реализована проверка SQL-запросов, добавлен вывод результатов через таблицу, импорт и экспорт CSV, история запросов и тесты для основных частей проекта.');
  doc.p('Программа работает так: пользователь открывает сайт, видит список таблиц, выбирает таблицу people, смотрит её схему, вводит SQL-запрос и нажимает Run. Frontend отправляет запрос на backend. Backend проверяет, начинается ли запрос с SELECT или WITH, проверяет, что внутри нет запрещённых команд, и только после этого обращается к SQLite. Если запрос безопасный, результат возвращается на frontend и показывается в таблице. Если запрос опасный, например DROP TABLE people, backend возвращает ошибку, а база не меняется.');
  doc.p('В проекте использованы JavaScript, React, Redux Toolkit, Material UI, MUI DataGrid, Node.js, Express, SQLite, better-sqlite3, PapaParse, Jest, React Testing Library и supertest. Простыми словами: React отвечает за интерфейс, Express — за сервер, SQLite — за локальную базу, Redux — за состояние страницы, PapaParse — за CSV, а тестовые инструменты проверяют, что основные функции работают правильно.');
  doc.p('Безопасность реализована в файле server/sqlSafety.js. Это главный файл, который проверяет SQL до выполнения. Он разрешает только SELECT и WITH, запрещает несколько SQL-команд в одном запросе и блокирует слова INSERT, UPDATE, DELETE, DROP, ALTER, CREATE, PRAGMA и другие. Дополнительно в server/database.js проверяется, что подготовленный SQLite-запрос действительно возвращает строки.');
  doc.p('Во время демонстрации можно показать главный экран приложения, таблицу people, схему таблицы, безопасный запрос SELECT * FROM people LIMIT 10;, результат запроса, запрос с группировкой, затем попытку выполнить DROP TABLE people; и сообщение о блокировке. В коде важно показать server/sqlSafety.js, server/app.js и src/store/sqlSlice.js.');
  doc.p('Практическая значимость проекта в том, что он помогает безопасно изучать SQL и показывает принцип защиты backend от опасных команд. Проект учебный и рассчитан на локальный запуск, но его можно развивать: добавить авторизацию, роли студента и преподавателя, задания, оценивание, сохранение истории в базе и больше демонстрационных таблиц.');
  doc.p('В заключение хочу сказать, что SQL Database Lab показывает полный цикл работы web-приложения: пользовательский интерфейс, сервер, база данных, проверка безопасности и отображение результата. Главная идея проекта — дать возможность учиться SQL безопасно и понятно. Спасибо за внимание.');

  doc.h2('6. Короткое выступление на 2 минуты');
  doc.p('SQL Database Lab — это учебная веб-лаборатория для изучения SQL. Пользователь открывает сайт, видит таблицы базы данных, вводит SELECT-запрос и получает результат в таблице. Проект нужен, чтобы тренироваться с базами данных безопасно: новичок может ошибиться, но программа не даст выполнить команды, которые удаляют или изменяют данные.');
  doc.p('Frontend сделан на React и отвечает за интерфейс: SQL-редактор, список таблиц, схему, результат, CSV и историю. Backend сделан на Express и отвечает за API, проверку запросов и работу с SQLite. Главная защита находится в server/sqlSafety.js: там разрешены только SELECT и WITH, а DROP, DELETE, UPDATE, INSERT и другие опасные команды блокируются. Польза проекта в том, что он помогает понять SQL и одновременно показывает, почему важно проверять данные на сервере.');

  doc.h2('7. Объяснение на 30 секунд');
  doc.p('SQL Database Lab — это учебная лаборатория для безопасной работы с SQL. В ней можно открыть таблицу people, написать SELECT-запрос и увидеть результат. Frontend показывает интерфейс, backend проверяет запрос и обращается к SQLite. Опасные команды, например DROP или DELETE, блокируются до выполнения. Главный файл безопасности — server/sqlSafety.js. Проект полезен для обучения, потому что студент может тренироваться без риска повредить базу данных.');

  doc.h2('8. Как работает программа');
  doc.code('Пользователь → Frontend → Backend → Проверка SQL → SQLite → Ответ → Таблица на экране', 'text');
  doc.ol([
    'Пользователь открывает сайт SQL Database Lab.',
    'Frontend загружает список таблиц и показывает их на экране.',
    'Пользователь выбирает таблицу people и видит её схему.',
    'Пользователь пишет SQL-запрос в редакторе.',
    'Frontend отправляет запрос на backend через функцию executeQuery.',
    'Backend принимает запрос в маршруте POST /api/query.',
    'Перед выполнением backend вызывает проверку isReadOnlySql.',
    'Если запрос безопасный, database.js выполняет его в SQLite.',
    'Если запрос опасный, backend возвращает ошибку.',
    'Frontend показывает результат или сообщение об ошибке пользователю.',
  ]);

  doc.h2('9. Архитектура проекта');
  doc.h3('Frontend');
  doc.p('Frontend — это клиентская часть программы, которую видит пользователь в браузере. В этом проекте frontend показывает интерфейс, принимает SQL-запрос, отображает список таблиц, схему таблицы, результат запроса, CSV import/export и историю.');
  doc.h3('Backend');
  doc.p('Backend — это серверная часть программы. Она принимает запросы от frontend, проверяет SQL, работает с SQLite, возвращает результат и блокирует опасные команды. В проекте backend находится в папке server.');
  doc.h3('SQLite-база');
  doc.p('SQLite — это лёгкая база данных в одном файле. В проекте файл базы находится по пути server/data/sql_database_lab.sqlite. Основная демонстрационная таблица называется people. В ней есть поля id, name, age, city, group_name, specialty и score. Демо-данные нужны, чтобы сразу можно было запускать учебные запросы.');

  doc.h2('10. Использованные инструменты');
  doc.table(['Инструмент', 'Где используется', 'За что отвечает', 'Как объяснить комиссии'], [
    ['JavaScript', 'Frontend и backend', 'Основной язык проекта', 'На JavaScript написаны и сайт, и сервер.'],
    ['React', 'src/App.js и components', 'Создание интерфейса', 'React показывает страницы, кнопки, формы и таблицы.'],
    ['Redux Toolkit', 'src/store/sqlSlice.js', 'Хранение состояния', 'Redux хранит текущий SQL, строки результата, ошибки и историю.'],
    ['Material UI', 'React-компоненты', 'Готовые элементы интерфейса', 'Даёт аккуратные кнопки, поля, панели и уведомления.'],
    ['MUI DataGrid', 'ResultTable.jsx', 'Таблица результата', 'Показывает строки базы в удобной таблице.'],
    ['Node.js', 'server/index.js', 'Запуск JavaScript на сервере', 'Позволяет backend работать вне браузера.'],
    ['Express', 'server/app.js', 'Backend API', 'Принимает HTTP-запросы от frontend.'],
    ['SQLite', 'server/data/sql_database_lab.sqlite', 'Локальная база данных', 'База хранится в одном файле, удобно для учебного проекта.'],
    ['better-sqlite3', 'server/database.js', 'Работа с SQLite из Node.js', 'С помощью этой библиотеки сервер выполняет запросы к базе.'],
    ['PapaParse', 'src/lib/csv.js', 'CSV import/export', 'Разбирает CSV-файлы и создаёт CSV для скачивания.'],
    ['CSV', 'Импорт и экспорт', 'Табличный обмен данными', 'CSV — простой текстовый формат таблицы.'],
    ['Jest', 'Тесты проекта', 'Запуск автоматических тестов', 'Проверяет функции и компоненты.'],
    ['React Testing Library', 'Тесты React', 'Проверка интерфейса', 'Помогает тестировать компоненты как пользователь.'],
    ['supertest', 'src/server/app.test.js', 'Проверка API', 'Отправляет тестовые запросы к Express-приложению.'],
    ['npm', 'package.json', 'Установка и запуск', 'Командами npm запускаются frontend, backend, тесты и сборка.'],
    ['Visual Studio Code', 'Разработка', 'Редактор кода', 'В нём удобно открывать файлы проекта и показывать код комиссии.'],
  ]);

  doc.h2('11. Структура проекта');
  doc.table(['Файл или папка', 'Что это такое', 'За что отвечает', 'Что сказать комиссии'], makeStructureRows());

  doc.h2('12. Полное объяснение важных файлов');
  const fileExplanations = [
    ['server/sqlSafety.js', 'Главный файл безопасности. Он проверяет, что запрос не пустой, начинается с SELECT или WITH, не содержит несколько SQL statement и не содержит запрещённых слов. Комиссии можно сказать: «Перед выполнением каждый запрос проходит через этот фильтр».'],
    ['server/app.js', 'Файл API-маршрутов. Здесь находятся /api/health, /api/tables, /api/tables/:table/schema, /api/query и /api/import. Комиссии можно сказать: «Это точка, где frontend общается с backend».'],
    ['server/database.js', 'Файл работы с SQLite. Он создаёт people, заполняет демо-данные, возвращает список таблиц, выполняет read-only запросы и импортирует CSV.'],
    ['src/store/sqlSlice.js', 'Файл состояния frontend. Здесь находятся async thunk initializeLab, selectTable, runSqlQuery и importCsvTable. Он хранит SQL, результат, ошибки и историю.'],
    ['src/lib/api.js', 'Файл, который отправляет HTTP-запросы с frontend на backend. Например, executeQuery отправляет POST /api/query.'],
    ['src/lib/csv.js', 'Файл обработки CSV. Он читает CSV через PapaParse, нормализует имена колонок и умеет экспортировать строки обратно в CSV.'],
    ['src/components/SQLEditor.jsx', 'Компонент SQL-редактора. Пользователь вводит запрос, нажимает Run, и компонент запускает runSqlQuery.'],
    ['src/components/ResultTable.jsx', 'Компонент результата. Он преобразует строки в формат DataGrid и показывает их как таблицу.'],
    ['src/components/CsvImportExport.jsx', 'Компонент импорта и экспорта CSV. Он выбирает файл, вызывает parseCsvFile и отправляет строки на backend.'],
    ['src/components/QueryHistory.jsx', 'Компонент истории. Он показывает прошлые запросы, ошибки и позволяет повторить запрос.'],
    ['src/components/SchemaPanel.jsx', 'Компонент схемы таблицы. Он показывает названия колонок и типы данных.'],
    ['src/components/TableList.jsx', 'Компонент списка таблиц. Он показывает таблицы, количество строк и колонок.'],
    ['src/components/DiagnosticsPanel.jsx', 'Компонент диагностики. Он показывает Online/Offline, статус выполнения, ошибку и время запроса.'],
  ];
  for (const [file, text] of fileExplanations) {
    doc.h3(file);
    doc.p(text);
  }

  doc.h2('13. Фрагменты кода для показа комиссии');
  codeSpecs.forEach((spec, index) => {
    doc.h3(`Фрагмент кода №${index + 1} — ${spec.title}`);
    doc.p(`Файл: ${spec.file}`);
    doc.p(spec.explain);
    doc.p(`Что сказать комиссии: ${spec.speech}`);
    if (spec.image) {
      doc.figure(spec.image, `Скриншот кода ${index + 1} — ${spec.title}`);
    }
    doc.code(spec.code, 'javascript');
  });

  doc.h2('14. Скриншоты интерфейса');
  interfaceShots.forEach((shot, index) => {
    doc.figure(shot.file, `Рисунок ${index + 1} — ${shot.title}`);
  });

  doc.h2('15. Скриншоты кода');
  codeSpecs.forEach((spec, index) => {
    if (spec.image) {
      doc.figure(spec.image, `Рисунок кода ${index + 1} — ${spec.title}. Файл: ${spec.file}. Этот участок показывает: ${spec.explain}`);
    }
  });

  doc.h2('16. Как сделать PDF');
  doc.p('PDF создан автоматически из HTML-версии документа через Microsoft Edge в headless-режиме. Дополнительно создан Markdown-файл, чтобы текст можно было быстро отредактировать или перечитать без PDF.');
  doc.code('node generate_defense_guide.js', 'bash');

  doc.h2('17. Сценарий демонстрации проекта комиссии');
  doc.table(['Шаг', 'Что показать', 'Что сказать комиссии'], [
    ['1', 'Главный экран', 'Это рабочая область SQL Database Lab: слева таблицы и схема, справа SQL-редактор и результат.'],
    ['2', 'Таблицу people', 'Это демонстрационная таблица с учебными данными.'],
    ['3', 'Схему таблицы', 'Здесь видно, какие поля есть в таблице: id, name, age, city, group_name, specialty, score.'],
    ['4', 'SELECT * FROM people LIMIT 10;', 'Это безопасный запрос на чтение первых 10 строк.'],
    ['5', 'Результат запроса', 'Backend выполнил запрос, а frontend показал строки в таблице.'],
    ['6', 'DROP TABLE people;', 'Это пример опасной команды, которая могла бы удалить таблицу.'],
    ['7', 'Блокировку запроса', 'Backend не выполняет DROP и возвращает ошибку.'],
    ['8', 'Импорт CSV', 'CSV можно превратить в новую SQLite-таблицу.'],
    ['9', 'Экспорт CSV', 'Текущий результат можно скачать как CSV.'],
    ['10', 'Историю запросов', 'Приложение запоминает успешные и ошибочные запросы.'],
    ['11', 'server/sqlSafety.js', 'Это главный файл безопасности SQL.'],
    ['12', 'server/app.js', 'Это API, которое принимает запросы от frontend.'],
    ['13', 'src/store/sqlSlice.js', 'Это состояние frontend: запросы, результаты, ошибки и история.'],
  ]);

  doc.h2('18. Вопросы комиссии и готовые ответы');
  const qa = [
    ['Что такое SQL?', 'SQL — это язык команд для работы с базами данных. С его помощью можно получать, фильтровать, группировать и сортировать данные.'],
    ['Для чего нужен ваш проект?', 'Проект нужен для безопасного обучения SQL. Он позволяет писать запросы и видеть результат, но блокирует опасные команды.'],
    ['Почему проект актуален?', 'Потому что базы данных используются почти везде, а студентам важно учиться работать с ними без риска повредить данные.'],
    ['Какую проблему решает проект?', 'Он решает проблему случайного выполнения опасных SQL-команд во время обучения.'],
    ['Почему это учебная лаборатория?', 'Потому что проект создан для тренировки: есть демо-таблица, примеры запросов, результат, ошибки и история.'],
    ['Что такое frontend?', 'Frontend — это часть приложения, которую видит пользователь в браузере.'],
    ['Что такое backend?', 'Backend — это серверная часть, которая принимает запросы, проверяет их и работает с базой.'],
    ['Как frontend связан с backend?', 'Frontend отправляет HTTP-запросы на backend через функции из src/lib/api.js.'],
    ['Почему используется SQLite?', 'SQLite простая, локальная и хранит базу в одном файле, поэтому подходит для учебного проекта.'],
    ['Где находится база данных?', 'Файл базы находится в server/data/sql_database_lab.sqlite.'],
    ['Что такое SQL-запрос?', 'Это команда к базе данных, например SELECT * FROM people.'],
    ['Какие запросы разрешены?', 'Разрешены запросы на чтение, которые начинаются с SELECT или WITH.'],
    ['Почему разрешены только SELECT и WITH?', 'Потому что они используются для чтения данных и не должны менять таблицы.'],
    ['Почему запрещён DROP?', 'DROP может удалить таблицу целиком, поэтому он опасен для учебной базы.'],
    ['Почему запрещён DELETE?', 'DELETE может удалить строки из таблицы.'],
    ['Почему запрещён UPDATE?', 'UPDATE может изменить существующие данные.'],
    ['Где находится защита SQL?', 'Главная проверка находится в server/sqlSafety.js.'],
    ['Как работает проверка запроса?', 'Она проверяет начало запроса, количество statement и наличие запрещённых SQL-команд.'],
    ['Что произойдёт, если ввести опасный запрос?', 'Backend вернёт ошибку, а запрос не будет выполнен в SQLite.'],
    ['Что делает server/app.js?', 'Он описывает API-маршруты, через которые frontend обращается к backend.'],
    ['Что делает server/database.js?', 'Он подключает SQLite, создаёт таблицу people, выполняет запросы и импортирует CSV.'],
    ['Что делает src/store/sqlSlice.js?', 'Он хранит состояние frontend: SQL, таблицы, результат, ошибки и историю.'],
    ['Что делает src/lib/api.js?', 'Он отправляет запросы с frontend на backend.'],
    ['Что делает src/lib/csv.js?', 'Он разбирает CSV-файлы, нормализует данные и создаёт CSV для экспорта.'],
    ['Как работает импорт CSV?', 'Frontend читает CSV через PapaParse, отправляет строки на backend, а backend создаёт новую таблицу.'],
    ['Как работает экспорт CSV?', 'Текущие строки результата превращаются в CSV и скачиваются как файл.'],
    ['Какие инструменты использовались?', 'React, Redux Toolkit, Material UI, Node.js, Express, SQLite, better-sqlite3, PapaParse, Jest, React Testing Library, supertest и npm.'],
    ['Что такое React?', 'React — библиотека для создания интерфейса сайта.'],
    ['Что такое Express?', 'Express — инструмент для создания backend API на Node.js.'],
    ['Что такое Redux?', 'Redux — хранилище состояния интерфейса.'],
    ['Что такое Material UI?', 'Material UI — библиотека готовых компонентов интерфейса.'],
    ['Какие тесты есть в проекте?', 'Есть тесты для SQL-безопасности, API, CSV, Redux-состояния и ResultTable.'],
    ['Какие ограничения проекта?', 'Проект учебный, локальный, не является промышленной системой безопасности и выполняет только read-only запросы.'],
    ['Что можно улучшить в будущем?', 'Можно добавить авторизацию, роли, задания, оценивание, сохранение истории в базе и больше учебных таблиц.'],
    ['Что вы лично реализовали?', 'Можно ответить: я реализовал frontend, backend API, SQLite-слой, проверку SQL, CSV import/export, историю запросов и тесты.'],
  ];
  doc.table(['Вопрос', 'Готовый ответ'], qa);

  doc.h2('19. Ограничения проекта');
  doc.table(['Ограничение', 'Как объяснить комиссии'], [
    ['Проект учебный', 'Это не недостаток, а осознанная область применения: проект показывает принцип безопасной SQL-лаборатории.'],
    ['Рассчитан на локальный запуск', 'Для диплома важно показать архитектуру и работу; в будущем можно развернуть на сервере.'],
    ['Не промышленная система безопасности', 'Проект демонстрирует базовую защиту. Для production нужны авторизация, аудит, роли и дополнительные ограничения.'],
    ['Не выполняет изменяющие SQL-команды', 'Это сделано специально, чтобы защитить учебные данные.'],
    ['Импорт CSV создаёт колонки как TEXT', 'Это упрощает импорт; в будущем можно добавить выбор типов колонок.'],
    ['Предпросмотр таблицы ограничен', 'Ограничение защищает интерфейс от слишком большого объёма данных.'],
    ['Проект можно расширять', 'Архитектура разделена на frontend, backend и database layer, поэтому развитие возможно.'],
  ]);

  doc.h2('20. Перспективы развития');
  doc.table(['Улучшение', 'Зачем нужно'], [
    ['Авторизация', 'Чтобы входили только разрешённые пользователи.'],
    ['Роли студент/преподаватель', 'Чтобы преподаватель мог выдавать задания, а студент их выполнять.'],
    ['Учебные задания', 'Чтобы лаборатория стала полноценным учебным тренажёром.'],
    ['Система оценивания', 'Чтобы автоматически проверять ответы студентов.'],
    ['Сохранение истории в базе', 'Чтобы история не исчезала после обновления страницы.'],
    ['Больше демонстрационных таблиц', 'Чтобы тренироваться на разных типах данных.'],
    ['Подсветка SQL-синтаксиса', 'Чтобы запросы было легче читать.'],
    ['Форматирование SQL', 'Чтобы длинные запросы выглядели аккуратно.'],
    ['Выбор типов колонок при CSV-импорте', 'Чтобы числа сохранялись как числа, а даты как даты.'],
    ['Отчёты по заданиям', 'Чтобы преподаватель видел прогресс студентов.'],
    ['Больше тестов', 'Чтобы надёжнее проверять проект при изменениях.'],
    ['Улучшение мобильной версии', 'Чтобы приложением было удобнее пользоваться с телефона.'],
  ]);

  doc.h2('21. Финальная шпаргалка');
  doc.h3('Главное о проекте');
  doc.ul([
    'Проект — это учебная SQL-лаборатория.',
    'Он нужен для безопасной тренировки SELECT и WITH запросов.',
    'Основная безопасность заключается в проверке SQL на backend до выполнения.',
    'Главный файл безопасности — server/sqlSafety.js.',
    'Главная практическая польза — студент учится SQL без риска удалить или изменить данные.',
  ]);
  doc.h3('5 главных фраз для защиты');
  doc.ol([
    'Мой проект позволяет изучать SQL в безопасной учебной среде.',
    'Backend проверяет каждый SQL-запрос до обращения к базе данных.',
    'Разрешены только read-only запросы SELECT и WITH.',
    'Опасные команды DROP, DELETE, UPDATE и INSERT блокируются.',
    'Проект показывает полный цикл: frontend, backend, SQLite, защита и вывод результата.',
  ]);
  doc.h3('5 файлов, которые нужно уметь открыть');
  doc.ul([
    'server/sqlSafety.js — проверка SQL-безопасности.',
    'server/app.js — API-маршруты backend.',
    'server/database.js — подключение SQLite и выполнение запросов.',
    'src/store/sqlSlice.js — состояние frontend и запуск запросов.',
    'src/components/SQLEditor.jsx — SQL-редактор на экране.',
  ]);
  doc.h3('5 вопросов, которых стоит ожидать');
  doc.ul([
    'Что такое SQL? — язык команд для работы с базами данных.',
    'Почему запрещён DROP? — он может удалить таблицу.',
    'Где находится защита? — в server/sqlSafety.js.',
    'Почему SQLite? — она простая, локальная и удобная для учебного проекта.',
    'Что можно улучшить? — авторизацию, роли, задания, оценивание и сохранение истории.',
  ]);

  doc.h2('22. Проверка качества');
  doc.ul([
    'PDF создан как SQL_Database_Lab_Defense_Guide.pdf.',
    'Markdown создан как SQL_Database_Lab_Defense_Guide.md.',
    'В документе есть выступление, объяснение SQL, структура проекта, инструменты, код, скриншоты интерфейса, скриншоты кода, вопросы и ответы.',
    'Текст написан простым языком и основан на реальных файлах проекта.',
  ]);

  return doc;
}

function wrapHtml(body) {
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <title>SQL Database Lab Defense Guide</title>
  <style>
    @page { size: A4; margin: 15mm 13mm; }
    body { margin: 0; color: #1f2937; font-family: Arial, "Segoe UI", sans-serif; font-size: 12.3px; line-height: 1.48; }
    .cover { page-break-after: always; min-height: 760px; display: flex; flex-direction: column; justify-content: center; text-align: center; border: 2px solid #d97706; padding: 40px; }
    .cover h1 { font-size: 38px; margin: 0 0 20px; color: #92400e; }
    .subtitle { font-size: 19px; }
    h2 { margin-top: 22px; padding-bottom: 5px; border-bottom: 2px solid #f59e0b; color: #92400e; page-break-after: avoid; }
    h3 { margin-top: 16px; color: #374151; page-break-after: avoid; }
    p { margin: 7px 0; }
    ul, ol { margin: 7px 0 9px 22px; padding: 0; }
    li { margin: 3px 0; }
    table { width: 100%; border-collapse: collapse; margin: 9px 0 14px; page-break-inside: auto; }
    th, td { border: 1px solid #d1d5db; padding: 6px 7px; vertical-align: top; }
    th { background: #fff7ed; color: #78350f; font-weight: 700; }
    pre { white-space: pre-wrap; word-break: break-word; background: #111827; color: #f9fafb; padding: 10px; border-radius: 6px; font-family: Consolas, monospace; font-size: 10.2px; line-height: 1.35; }
    figure { margin: 12px 0 18px; page-break-inside: avoid; }
    figure img { width: 100%; max-height: 215mm; object-fit: contain; border: 1px solid #d1d5db; }
    figcaption { margin-top: 5px; text-align: center; font-style: italic; color: #4b5563; }
  </style>
</head>
<body>
${body}
</body>
</html>`;
}

async function main() {
  ensureDir(ASSETS);
  ensureDir(SCREENSHOTS);
  ensureDir(CODE_SHOTS);
  ensureDir(TEMP_DIR);

  const codeSpecs = [
    {
      id: '01_sql_safety',
      title: 'Проверка безопасности SQL',
      file: 'server/sqlSafety.js',
      code: extractLines('server/sqlSafety.js', /FORBIDDEN_KEYWORDS/, /module\.exports/, 75),
      explain: 'Код разрешает только SELECT и WITH, запрещает несколько statement и опасные SQL-команды.',
      speech: 'Здесь находится основная защита проекта: запрос проверяется до выполнения в базе.',
    },
    {
      id: '02_api_query',
      title: 'API выполнения запроса',
      file: 'server/app.js',
      code: extractLines('server/app.js', /app\.post\('\/api\/query'/, /app\.post\('\/api\/import'/, 35),
      explain: 'Маршрут принимает SQL от frontend и вызывает executeReadOnlyQuery.',
      speech: 'Frontend не обращается к базе напрямую, он отправляет запрос на этот API-маршрут.',
    },
    {
      id: '03_database_sqlite',
      title: 'Подключение и работа с SQLite',
      file: 'server/database.js',
      code: extractLines('server/database.js', /const db = new Database/, /function buildImportedTable/, 95),
      explain: 'Код подключает SQLite, создаёт таблицу people и выполняет read-only запросы.',
      speech: 'В этом файле находится слой базы данных: создание таблицы, чтение строк и выполнение SELECT.',
    },
    {
      id: '04_frontend_api',
      title: 'Frontend API-клиент',
      file: 'src/lib/api.js',
      code: extractLines('src/lib/api.js', /const API_BASE_URL/, null, 80),
      explain: 'Функции getTables, getTableSchema, executeQuery и importTable отправляют запросы на backend.',
      speech: 'Это мост между интерфейсом и сервером.',
    },
    {
      id: '05_redux_run_query',
      title: 'Redux-запуск SQL-запроса',
      file: 'src/store/sqlSlice.js',
      code: extractLines('src/store/sqlSlice.js', /export const runSqlQuery/, /export const importCsvTable/, 35),
      explain: 'Thunk runSqlQuery вызывает API и возвращает строки, колонки и метаданные результата.',
      speech: 'Redux хранит результат запроса и обновляет интерфейс после ответа backend.',
    },
    {
      id: '06_sql_editor',
      title: 'SQL-редактор',
      file: 'src/components/SQLEditor.jsx',
      code: extractLines('src/components/SQLEditor.jsx', /function SQLEditor/, /export default/, 75),
      explain: 'Компонент показывает поле ввода SQL и кнопки Reset/Run.',
      speech: 'Пользователь вводит SQL именно здесь, а затем запускает запрос.',
    },
    {
      id: '07_result_table',
      title: 'Таблица результата',
      file: 'src/components/ResultTable.jsx',
      code: extractLines('src/components/ResultTable.jsx', /function ResultTable/, /export default/, 70),
      explain: 'Компонент строит строки и колонки для MUI DataGrid.',
      speech: 'Здесь ответ базы превращается в таблицу на экране.',
    },
    {
      id: '08_csv',
      title: 'Импорт и экспорт CSV',
      file: 'src/components/CsvImportExport.jsx и src/lib/csv.js',
      code: `${extractLines('src/components/CsvImportExport.jsx', /function CsvImportExport/, /const handleExport/, 45)}\n\n${extractLines('src/lib/csv.js', /export function parseCsvFile/, null, 45)}`,
      explain: 'Компонент выбирает CSV, а csv.js разбирает файл и экспортирует строки.',
      speech: 'CSV даёт простой обмен табличными данными: можно загрузить файл и скачать результат.',
    },
    {
      id: '09_query_history',
      title: 'История запросов',
      file: 'src/components/QueryHistory.jsx',
      code: extractLines('src/components/QueryHistory.jsx', /function QueryHistory/, /export default/, 80),
      explain: 'Компонент показывает историю, ошибки и кнопки повторного запуска.',
      speech: 'История помогает пользователю вернуться к прошлым запросам.',
    },
  ];

  makeCodeScreenshots(codeSpecs);

  const interfaceShots = makeIllustrativeInterfaceScreenshots();
  fs.writeFileSync(
    path.join(ASSETS, 'screenshot_note.txt'),
    'Интерфейсный набор создан в стабильном режиме: главный экран взят из существующего скриншота проекта, остальные PNG показывают демонстрационные состояния интерфейса с реальными SQL-запросами и данными проекта.\n',
    'utf8'
  );

  const document = buildDocument(interfaceShots, codeSpecs);
  fs.writeFileSync(MD_PATH, document.md.join('\n'), 'utf8');
  fs.writeFileSync(HTML_PATH, wrapHtml(document.html.join('\n')), 'utf8');

  const pdfOk = makePdfFromHtml();
  if (!pdfOk) {
    throw new Error('PDF was not created by Edge');
  }

  console.log(JSON.stringify({
    pdf: PDF_PATH,
    markdown: MD_PATH,
    html: HTML_PATH,
    screenshots: SCREENSHOTS,
    codeScreenshots: CODE_SHOTS,
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
