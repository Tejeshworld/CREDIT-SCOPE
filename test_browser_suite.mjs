import fs from 'fs';
import path from 'path';

const ARTIFACT_DIR = '/Users/kantatejesh/.gemini/antigravity/brain/e70e1b67-e78d-41a2-990d-4a09e300f13a';

class ChromeCDP {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.msgId = 1;
    this.callbacks = new Map();
    this.consoleLogs = [];
  }

  async connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.onopen = () => resolve();
      this.ws.onerror = (err) => reject(err);
      this.ws.onmessage = (msg) => {
        const data = JSON.parse(msg.data);
        if (data.id && this.callbacks.has(data.id)) {
          const { resolve, reject } = this.callbacks.get(data.id);
          this.callbacks.delete(data.id);
          if (data.error) reject(data.error);
          else resolve(data.result);
        } else if (data.method === 'Runtime.consoleAPICalled') {
          this.consoleLogs.push(data.params);
        } else if (data.method === 'Log.entryAdded') {
          this.consoleLogs.push(data.params.entry);
        }
      };
    });
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.msgId++;
      this.callbacks.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expr) {
    const res = await this.send('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
      awaitPromise: true,
    });
    return res.result?.value;
  }

  async screenshot(filePath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    const buf = Buffer.from(res.data, 'base64');
    fs.writeFileSync(filePath, buf);
    console.log(`Saved screenshot: ${filePath} (${buf.length} bytes)`);
  }

  async setViewport(width, height, deviceScaleFactor = 1, isMobile = false) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor, mobile: isMobile,
    });
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

async function runSuite() {
  console.log('--- Starting Master Visual & Functional Verification Suite ---');
  const newTabRes = await fetch('http://127.0.0.1:9222/json/new', { method: 'PUT' });
  const tab = await newTabRes.json();

  const cdp = new ChromeCDP(tab.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');

  // 1. Desktop 1440px Hero & SVG
  await cdp.setViewport(1440, 900, 1, false);
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8001' });
  await new Promise((r) => setTimeout(r, 1800));

  const statusText = await cdp.eval('document.getElementById("statusText").textContent');
  const heroBars = await cdp.eval('document.querySelectorAll("#heroGradeSvg rect").length');
  console.log(`Status: "${statusText}", Hero SVG bars: ${heroBars}`);
  if (statusText !== 'Service connected') throw new Error(`Bad status: ${statusText}`);
  if (heroBars !== 7) throw new Error(`Expected 7 hero SVG bars, got ${heroBars}`);
  await cdp.screenshot(path.join(ARTIFACT_DIR, 'final_01_hero_1440px.png'));

  // 2. Test Low-Risk (blank interest rate), Medium-Risk, High-Risk
  for (const [preset, expectedCat] of [['low', 'Low Risk'], ['high', 'High Risk'], ['medium', 'Medium Risk']]) {
    await cdp.eval(`document.querySelector('.btn-preset[data-preset="${preset}"]').click()`);
    await new Promise((r) => setTimeout(r, 200));
    await cdp.eval('document.getElementById("submitBtn").click()');
    await new Promise((r) => setTimeout(r, 1200));
    const cat = await cdp.eval('document.getElementById("resCategory").textContent');
    const prob = await cdp.eval('document.getElementById("resProbability").textContent');
    const recs = await cdp.eval('document.querySelectorAll("#recommendationsList .recommendation-card").length');
    console.log(`Preset "${preset}" -> ${prob} (${cat}), ${recs} recommendations`);
    if (cat !== expectedCat) throw new Error(`Expected ${expectedCat}, got ${cat}`);
    if (recs < 1) throw new Error('Recommendations empty');
  }
  await cdp.screenshot(path.join(ARTIFACT_DIR, 'final_02_results_1440px.png'));

  // 3. Reset & Reload check
  await cdp.eval('document.getElementById("resetBtn").click()');
  await new Promise((r) => setTimeout(r, 300));
  if (!(await cdp.eval('document.getElementById("resultsSection").hidden'))) {
    throw new Error('Reset failed to hide results');
  }

  // 4. Insights SVG & varied layouts
  await cdp.eval('document.getElementById("insights").scrollIntoView({ behavior: "instant" })');
  await new Promise((r) => setTimeout(r, 600));
  const intentRects = await cdp.eval('document.querySelectorAll("#svgLoanIntent rect").length');
  const incRects = await cdp.eval('document.querySelectorAll("#svgIncomeTier rect").length');
  const homeRows = await cdp.eval('document.querySelectorAll("#chartHomeOwnership .ranked-row").length');
  const loanRows = await cdp.eval('document.querySelectorAll("#tableLoanTierBody tr").length');
  console.log(`Insights: intent=${intentRects}, income=${incRects}, home=${homeRows}, loan=${loanRows}`);
  if (intentRects !== 6 || incRects !== 5 || homeRows !== 4 || loanRows !== 5) {
    throw new Error('Insights visualizations incomplete');
  }
  await cdp.screenshot(path.join(ARTIFACT_DIR, 'final_03_insights_1440px.png'));

  // 5. Methodology & About
  await cdp.eval('document.getElementById("methodology").scrollIntoView({ behavior: "instant" })');
  await new Promise((r) => setTimeout(r, 400));
  await cdp.screenshot(path.join(ARTIFACT_DIR, 'final_04_methodology_1440px.png'));

  // 6. Responsive checks: 1024px, 768px (mobile menu), 390px
  await cdp.setViewport(1024, 768, 1, false);
  await cdp.eval('document.getElementById("overview").scrollIntoView({ behavior: "instant" })');
  await new Promise((r) => setTimeout(r, 400));
  const sw1024 = await cdp.eval('document.documentElement.scrollWidth');
  if (sw1024 > 1024) throw new Error(`1024px overflow: ${sw1024}`);
  await cdp.screenshot(path.join(ARTIFACT_DIR, 'final_05_tablet_1024px.png'));

  await cdp.setViewport(768, 1024, 1, false);
  await new Promise((r) => setTimeout(r, 300));
  await cdp.eval('document.getElementById("mobileToggle").click()');
  await new Promise((r) => setTimeout(r, 300));
  if (await cdp.eval('document.getElementById("mobileMenu").hidden')) {
    throw new Error('Mobile menu did not open at 768px');
  }
  await cdp.screenshot(path.join(ARTIFACT_DIR, 'final_06_tablet_768px_menu.png'));
  await cdp.eval('document.getElementById("mobileToggle").click()');

  await cdp.setViewport(390, 844, 2, true);
  await cdp.eval('document.getElementById("overview").scrollIntoView({ behavior: "instant" })');
  await new Promise((r) => setTimeout(r, 400));
  const sw390 = await cdp.eval('document.documentElement.scrollWidth');
  console.log(`Mobile 390px scrollWidth: ${sw390}`);
  if (sw390 > 390) throw new Error(`390px overflow: ${sw390}`);
  await cdp.screenshot(path.join(ARTIFACT_DIR, 'final_07_mobile_390px_hero.png'));

  // 7. Page reload verification
  await cdp.send('Page.reload');
  await new Promise((r) => setTimeout(r, 1500));
  const reloadStatus = await cdp.eval('document.getElementById("statusText").textContent');
  if (reloadStatus !== 'Service connected') throw new Error(`Reload status error: ${reloadStatus}`);

  const errors = cdp.consoleLogs.filter((l) => l.level === 'error' || l.type === 'error');
  console.log(`Console errors: ${errors.length}`);
  if (errors.length > 0) {
    throw new Error(`Console errors: ${JSON.stringify(errors)}`);
  }

  cdp.close();
  await fetch(`http://127.0.0.1:9222/json/close/${tab.id}`, { method: 'PUT' });
  console.log('--- ALL MASTER VISUAL & FUNCTIONAL CHECKS PASSED! ---');
}

runSuite().catch((err) => {
  console.error('Suite failed:', err);
  process.exit(1);
});
