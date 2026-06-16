const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = __dirname;
const OUT_DIR = path.join(ROOT, 'diploma_screenshots');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const DEBUG_PORT = 9333;

fs.mkdirSync(OUT_DIR, { recursive: true });

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http
      .get(url, (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch (error) {
            reject(error);
          }
        });
      })
      .on('error', reject);
  });
}

async function waitForDebugger() {
  for (let i = 0; i < 40; i += 1) {
    try {
      return await getJson(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
    } catch (error) {
      await wait(250);
    }
  }
  throw new Error('Edge remote debugger did not start');
}

function createClient(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();

  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) {
        reject(new Error(message.error.message));
      } else {
        resolve(message.result);
      }
    }
  };

  return new Promise((resolve, reject) => {
    ws.onopen = () => {
      resolve({
        send(method, params = {}) {
          id += 1;
          ws.send(JSON.stringify({ id, method, params }));
          return new Promise((res, rej) => pending.set(id, { resolve: res, reject: rej }));
        },
        close() {
          ws.close();
        },
      });
    };
    ws.onerror = reject;
  });
}

async function evaluate(client, expression) {
  return client.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
}

async function screenshot(client, fileName) {
  const result = await client.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  });
  fs.writeFileSync(path.join(OUT_DIR, fileName), Buffer.from(result.data, 'base64'));
}

async function runQuery(client, sql) {
  const escaped = JSON.stringify(sql);
  await evaluate(
    client,
    `
      (() => {
        const textarea = document.querySelector('textarea');
        const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
        setter.call(textarea, ${escaped});
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        textarea.dispatchEvent(new Event('change', { bubbles: true }));
        const runButton = [...document.querySelectorAll('button')].find((button) => button.textContent.trim() === 'Run');
        runButton.click();
      })()
    `
  );
  await wait(1300);
}

async function main() {
  const userDataDir = path.join(ROOT, '.edge-presentation-profile');
  const edge = spawn(EDGE, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--window-size=1440,1200',
    'about:blank',
  ]);

  try {
    await waitForDebugger();
    const pages = await getJson(`http://127.0.0.1:${DEBUG_PORT}/json`);
    const client = await createClient(pages[0].webSocketDebuggerUrl);

    await client.send('Page.enable');
    await client.send('Runtime.enable');
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 1200,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await client.send('Page.navigate', { url: 'http://localhost:3000' });
    await wait(3500);

    await evaluate(client, 'window.scrollTo(0, 0)');
    await screenshot(client, '01_main_screen.png');

    await runQuery(client, 'SELECT * FROM people LIMIT 10;');
    await evaluate(client, 'window.scrollTo(0, 480)');
    await screenshot(client, '02_select_query_result.png');

    await evaluate(client, 'window.scrollTo(0, 0)');
    await runQuery(client, 'SELECT city, COUNT(*) AS count FROM people GROUP BY city;');
    await evaluate(client, 'window.scrollTo(0, 480)');
    await screenshot(client, '03_group_by_result.png');

    await evaluate(client, 'window.scrollTo(0, 0)');
    await runQuery(client, 'WITH strong_students AS (SELECT * FROM people WHERE score >= 90) SELECT name, city, score FROM strong_students ORDER BY score DESC;');
    await evaluate(client, 'window.scrollTo(0, 480)');
    await screenshot(client, '04_with_query_result.png');

    await evaluate(client, 'window.scrollTo(0, 0)');
    await runQuery(client, 'DROP TABLE people;');
    await evaluate(client, 'window.scrollTo(0, 420)');
    await screenshot(client, '05_blocked_drop_query.png');

    await evaluate(client, 'window.scrollTo(0, document.body.scrollHeight)');
    await wait(600);
    await screenshot(client, '06_query_history.png');

    client.close();
  } finally {
    edge.kill();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
