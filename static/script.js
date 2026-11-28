/**
 * CreditScope — Underwriting Intelligence Client
 * Native SVG visualizations with dashed overall base-rate reference lines,
 * dynamic risk scale calibration, and 100% safe DOM construction.
 */

(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  // --- DOM Elements ---
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');
  const mobileToggle = document.getElementById('mobileToggle');
  const mobileMenu = document.getElementById('mobileMenu');
  const navLinks = document.querySelectorAll('.desktop-nav .nav-link');

  const bmCleanedRows = document.getElementById('bmCleanedRows');
  const bmBaseRate = document.getElementById('bmBaseRate');
  const bmThreshold = document.getElementById('bmThreshold');
  const heroGradeSvg = document.getElementById('heroGradeSvg');
  const heroGradeA = document.getElementById('heroGradeA');
  const heroGradeD = document.getElementById('heroGradeD');
  const heroGradeG = document.getElementById('heroGradeG');

  const riskForm = document.getElementById('riskForm');
  const submitBtn = document.getElementById('submitBtn');
  const resetBtn = document.getElementById('resetBtn');
  const formAlert = document.getElementById('formAlert');

  const ageInput = document.getElementById('person_age');
  const incomeInput = document.getElementById('person_income');
  const homeInput = document.getElementById('person_home_ownership');
  const empInput = document.getElementById('person_emp_length');
  const intentInput = document.getElementById('loan_intent');
  const gradeInput = document.getElementById('loan_grade');
  const amountInput = document.getElementById('loan_amnt');
  const rateInput = document.getElementById('loan_int_rate');
  const defaultInput = document.getElementById('cb_person_default_on_file');
  const credHistInput = document.getElementById('cb_person_cred_hist_length');

  const liveDtiDisplay = document.getElementById('liveDtiDisplay');
  const liveDtiBar = document.getElementById('liveDtiBar');

  const resultsSection = document.getElementById('resultsSection');
  const resProbability = document.getElementById('resProbability');
  const resRiskBadge = document.getElementById('resRiskBadge');
  const badgeIcon = document.getElementById('badgeIcon');
  const resCategory = document.getElementById('resCategory');
  const resThresholdText = document.getElementById('resThresholdText');
  const scaleLegendText = document.getElementById('scaleLegendText');
  const segLow = document.getElementById('segLow');
  const segMed = document.getElementById('segMed');
  const segHigh = document.getElementById('segHigh');
  const markerBase = document.getElementById('markerBase');
  const markerBaseTag = document.getElementById('markerBaseTag');
  const markerThresh = document.getElementById('markerThresh');
  const markerThreshTag = document.getElementById('markerThreshTag');
  const borrowerPin = document.getElementById('borrowerPin');
  const pinValue = document.getElementById('pinValue');
  const resSummaryText = document.getElementById('resSummaryText');
  const keyFactorsGrid = document.getElementById('keyFactorsGrid');
  const recommendationsList = document.getElementById('recommendationsList');
  const resNotesList = document.getElementById('resNotesList');

  const insightRowCount = document.getElementById('insightRowCount');
  const insightDefaults = document.getElementById('insightDefaults');
  const insightBaseRate = document.getElementById('insightBaseRate');
  const insightThreshold = document.getElementById('insightThreshold');
  const svgLoanIntent = document.getElementById('svgLoanIntent');
  const svgIncomeTier = document.getElementById('svgIncomeTier');
  const chartHomeOwnership = document.getElementById('chartHomeOwnership');
  const tableLoanTierBody = document.getElementById('tableLoanTierBody');

  const presetButtons = document.querySelectorAll('.btn-preset');

  const LABEL_MAP = {
    MORTGAGE: 'Mortgage',
    OWN: 'Own (outright)',
    RENT: 'Rent',
    OTHER: 'Other',
    DEBTCONSOLIDATION: 'Debt Consolidation',
    EDUCATION: 'Education',
    HOMEIMPROVEMENT: 'Home Improvement',
    MEDICAL: 'Medical',
    PERSONAL: 'Personal',
    VENTURE: 'Venture'
  };
  const formatLabel = (raw) => LABEL_MAP[raw] || raw;

  // --- Active Navigation Tracking ---
  if ('IntersectionObserver' in window && navLinks.length > 0) {
    const sections = Array.from(navLinks)
      .map((link) => document.querySelector(link.getAttribute('href')))
      .filter(Boolean);

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = `#${entry.target.id}`;
            navLinks.forEach((link) => {
              link.classList.toggle('is-active', link.getAttribute('href') === id);
            });
          }
        });
      },
      { rootMargin: '-30% 0px -60% 0px' }
    );

    sections.forEach((sec) => observer.observe(sec));
  }

  // --- Mobile Menu ---
  if (mobileToggle && mobileMenu) {
    mobileToggle.addEventListener('click', () => {
      const isExpanded = mobileToggle.getAttribute('aria-expanded') === 'true';
      mobileToggle.setAttribute('aria-expanded', String(!isExpanded));
      mobileMenu.hidden = isExpanded;
    });

    mobileMenu.querySelectorAll('.mobile-nav-link, .mobile-cta').forEach((link) => {
      link.addEventListener('click', () => {
        mobileToggle.setAttribute('aria-expanded', 'false');
        mobileMenu.hidden = true;
      });
    });
  }

  // --- Live DTI Ratio ---
  function updateLiveDti() {
    const income = parseFloat(incomeInput.value) || 0;
    const amount = parseFloat(amountInput.value) || 0;

    if (income > 0 && amount >= 0) {
      const ratio = amount / income;
      const pct = (ratio * 100).toFixed(2);
      liveDtiDisplay.textContent = `${pct}%`;

      const barWidth = Math.min(100, (ratio / 0.83) * 100);
      liveDtiBar.style.width = `${barWidth}%`;

      if (ratio > 0.83) {
        liveDtiBar.style.backgroundColor = 'var(--risk-high)';
      } else if (ratio > 0.30) {
        liveDtiBar.style.backgroundColor = 'var(--risk-med)';
      } else {
        liveDtiBar.style.backgroundColor = 'var(--primary)';
      }
    } else {
      liveDtiDisplay.textContent = '0.00%';
      liveDtiBar.style.width = '0%';
    }
  }

  incomeInput.addEventListener('input', updateLiveDti);
  amountInput.addEventListener('input', updateLiveDti);
  updateLiveDti();

  // --- API Health Check ---
  async function checkHealth() {
    try {
      const res = await fetch('/api/health');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.status === 'healthy' && data.model_loaded) {
        statusDot.className = 'status-dot ok';
        statusText.textContent = 'Service connected';
      } else {
        statusDot.className = 'status-dot err';
        statusText.textContent = data.error ? 'Model offline' : 'Degraded';
      }
    } catch (err) {
      statusDot.className = 'status-dot err';
      statusText.textContent = 'Service unreachable';
    }
  }

  // --- Safe DOM & SVG Helpers ---
  function clearNode(node) {
    while (node && node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function svgEl(tag, attrs = {}, text = null) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    if (text !== null) el.textContent = text;
    return el;
  }

  function riskColorHex(rate, baseRate, threshold) {
    if (rate >= threshold) return '#B54745';
    if (rate >= baseRate) return '#B7791F';
    return '#287A50';
  }

  // --- Native SVG Vertical Column Chart (Used for Hero Grade & Insights Income) ---
  function renderVerticalColumnSvg(svg, items, { labelKey, baseRate, threshold, width = 480, height = 230 }) {
    if (!svg || !items || !items.length) return;
    clearNode(svg);

    const pad = { top: 22, right: 16, bottom: 32, left: 40 };
    const chartW = width - pad.left - pad.right;
    const chartH = height - pad.top - pad.bottom;

    // Horizontal gridlines (0%, 25%, 50%, 75%, 100%)
    [0, 0.25, 0.5, 0.75, 1.0].forEach((tick) => {
      const y = pad.top + chartH * (1 - tick);
      svg.appendChild(svgEl('line', {
        x1: pad.left, y1: y, x2: pad.left + chartW, y2: y,
        stroke: '#E1E7E2', 'stroke-width': 1
      }));
      svg.appendChild(svgEl('text', {
        x: pad.left - 8, y: y + 4,
        'text-anchor': 'end',
        fill: '#87928B',
        'font-family': 'IBM Plex Mono, monospace',
        'font-size': 10.5
      }, `${Math.round(tick * 100)}%`));
    });

    // Dashed overall base default rate reference line (drawn behind bars & labels)
    const baseY = pad.top + chartH * (1 - baseRate);
    svg.appendChild(svgEl('line', {
      x1: pad.left, y1: baseY, x2: pad.left + chartW, y2: baseY,
      stroke: '#19231E', 'stroke-width': 1.25, 'stroke-dasharray': '4 3', opacity: 0.55
    }));

    // Bars
    const slotW = chartW / items.length;
    const barW = Math.min(36, slotW * 0.56);

    items.forEach((item, idx) => {
      const rate = item.default_rate;
      const barH = Math.max(2, rate * chartH);
      const x = pad.left + idx * slotW + (slotW - barW) / 2;
      const y = pad.top + chartH - barH;
      const fill = riskColorHex(rate, baseRate, threshold);

      const rect = svgEl('rect', {
        x, y, width: barW, height: barH, rx: 3, fill
      });
      const title = svgEl('title', {}, `${item[labelKey]}: ${(rate * 100).toFixed(2)}% (${item.count.toLocaleString()} loans)`);
      rect.appendChild(title);
      svg.appendChild(rect);

      // Value above bar with white halo so reference lines never slice through digits
      svg.appendChild(svgEl('text', {
        x: x + barW / 2, y: y - 6,
        'text-anchor': 'middle',
        fill: '#19231E',
        stroke: '#FFFFFF',
        'stroke-width': 3,
        'paint-order': 'stroke',
        'font-family': 'IBM Plex Mono, monospace',
        'font-size': 10.5,
        'font-weight': 500
      }, `${(rate * 100).toFixed(1)}%`));

      // X-axis label
      svg.appendChild(svgEl('text', {
        x: x + barW / 2, y: pad.top + chartH + 18,
        'text-anchor': 'middle',
        fill: '#66736B',
        'font-family': 'IBM Plex Mono, monospace',
        'font-size': 11
      }, item[labelKey]));
    });
  }

  // --- Native SVG Horizontal Bar Chart (Insights Loan Intent) ---
  function renderHorizontalBarSvg(svg, items, { labelKey, baseRate, threshold, width = 520, height = 240 }) {
    if (!svg || !items || !items.length) return;
    clearNode(svg);

    const pad = { top: 16, right: 54, bottom: 28, left: 138 };
    const chartW = width - pad.left - pad.right;
    const chartH = height - pad.top - pad.bottom;
    const maxAxis = 0.40; // Clean 0-40% scale for intent rates (max ~28.4%)

    [0, 0.1, 0.2, 0.3, 0.4].forEach((tick) => {
      const x = pad.left + (tick / maxAxis) * chartW;
      svg.appendChild(svgEl('line', {
        x1: x, y1: pad.top, x2: x, y2: pad.top + chartH,
        stroke: '#E1E7E2', 'stroke-width': 1
      }));
      svg.appendChild(svgEl('text', {
        x, y: pad.top + chartH + 18,
        'text-anchor': 'middle',
        fill: '#87928B',
        'font-family': 'IBM Plex Mono, monospace',
        'font-size': 10.5
      }, `${Math.round(tick * 100)}%`));
    });

    // Dashed base rate vertical reference line (drawn behind bars & labels)
    const baseX = pad.left + (baseRate / maxAxis) * chartW;
    svg.appendChild(svgEl('line', {
      x1: baseX, y1: pad.top - 4, x2: baseX, y2: pad.top + chartH,
      stroke: '#19231E', 'stroke-width': 1.25, 'stroke-dasharray': '4 3', opacity: 0.55
    }));

    const rowH = chartH / items.length;
    const barH = Math.min(16, rowH * 0.55);

    items.forEach((item, idx) => {
      const rate = item.default_rate;
      const barW = Math.min(chartW, (rate / maxAxis) * chartW);
      const y = pad.top + idx * rowH + (rowH - barH) / 2;
      const fill = rate >= threshold ? '#B54745' : (rate >= baseRate ? '#B7791F' : '#174B38');

      svg.appendChild(svgEl('text', {
        x: pad.left - 10, y: y + barH / 2 + 4,
        'text-anchor': 'end',
        fill: '#19231E',
        'font-family': 'IBM Plex Sans, sans-serif',
        'font-size': 12
      }, formatLabel(item[labelKey])));

      const rect = svgEl('rect', {
        x: pad.left, y, width: barW, height: barH, rx: 3, fill
      });
      rect.appendChild(svgEl('title', {}, `${formatLabel(item[labelKey])}: ${(rate * 100).toFixed(2)}% (${item.count.toLocaleString()} loans)`));
      svg.appendChild(rect);

      svg.appendChild(svgEl('text', {
        x: pad.left + barW + 8, y: y + barH / 2 + 4,
        'text-anchor': 'start',
        fill: '#19231E',
        stroke: '#FFFFFF',
        'stroke-width': 3,
        'paint-order': 'stroke',
        'font-family': 'IBM Plex Mono, monospace',
        'font-size': 11,
        'font-weight': 500
      }, `${(rate * 100).toFixed(1)}%`));
    });
  }

  // --- Load Insights ---
  async function loadInsights() {
    try {
      const res = await fetch('/api/insights');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (bmCleanedRows) bmCleanedRows.textContent = data.row_count.toLocaleString();
      if (bmBaseRate) bmBaseRate.textContent = `${(data.base_default_rate * 100).toFixed(2)}%`;
      if (bmThreshold) bmThreshold.textContent = `${(data.threshold * 100).toFixed(2)}%`;

      // Hero Grade SVG
      if (heroGradeSvg && data.by_loan_grade) {
        renderVerticalColumnSvg(heroGradeSvg, data.by_loan_grade, {
          labelKey: 'loan_grade',
          baseRate: data.base_default_rate,
          threshold: data.threshold,
          width: 480,
          height: 250
        });
      }

      if (insightRowCount) insightRowCount.textContent = data.row_count.toLocaleString();
      if (insightDefaults) insightDefaults.textContent = data.defaults.toLocaleString();
      if (insightBaseRate) insightBaseRate.textContent = `${(data.base_default_rate * 100).toFixed(2)}%`;
      if (insightThreshold) insightThreshold.textContent = `${(data.threshold * 100).toFixed(2)}%`;

      // Insights Chart 1: Loan Purpose SVG
      if (svgLoanIntent && data.by_loan_intent) {
        renderHorizontalBarSvg(svgLoanIntent, data.by_loan_intent, {
          labelKey: 'loan_intent',
          baseRate: data.base_default_rate,
          threshold: data.threshold,
          width: 520,
          height: 240
        });
      }

      // Insights Chart 2: Income Tier Column SVG
      if (svgIncomeTier && data.by_income_bucket) {
        renderVerticalColumnSvg(svgIncomeTier, data.by_income_bucket, {
          labelKey: 'income_bucket',
          baseRate: data.base_default_rate,
          threshold: data.threshold,
          width: 520,
          height: 240
        });
      }

      // Insights Variation 3: Home Ownership Ranked List
      if (chartHomeOwnership && data.by_home_ownership) {
        clearNode(chartHomeOwnership);
        const sorted = [...data.by_home_ownership].sort((a, b) => b.default_rate - a.default_rate);
        sorted.forEach((item) => {
          const row = document.createElement('div');
          row.className = 'ranked-row';

          const lbl = document.createElement('span');
          lbl.className = 'ranked-label';
          lbl.textContent = formatLabel(item.person_home_ownership);

          const track = document.createElement('div');
          track.className = 'ranked-track';
          const fill = document.createElement('div');
          fill.className = `ranked-fill ${item.default_rate >= data.base_default_rate ? 'elevated' : ''}`.trim();
          fill.style.width = `${Math.min(100, item.default_rate * 100)}%`;
          track.appendChild(fill);

          const meta = document.createElement('span');
          meta.className = 'ranked-meta';
          meta.textContent = `${(item.default_rate * 100).toFixed(1)}% (${item.count.toLocaleString()})`;

          row.appendChild(lbl);
          row.appendChild(track);
          row.appendChild(meta);
          chartHomeOwnership.appendChild(row);
        });
      }

      // Insights Variation 4: Loan Amount Tiers Table
      if (tableLoanTierBody && data.by_loan_amount_bucket) {
        clearNode(tableLoanTierBody);
        data.by_loan_amount_bucket.forEach((item) => {
          const tr = document.createElement('tr');

          const tdBucket = document.createElement('td');
          tdBucket.textContent = item.loan_bucket;

          const tdCount = document.createElement('td');
          tdCount.className = 'num-col';
          tdCount.textContent = item.count.toLocaleString();

          const tdRate = document.createElement('td');
          tdRate.className = 'num-col';
          const pill = document.createElement('span');
          pill.className = `rate-pill ${item.default_rate >= data.base_default_rate ? 'elevated' : 'low'}`;
          pill.textContent = `${(item.default_rate * 100).toFixed(1)}%`;
          tdRate.appendChild(pill);

          tr.appendChild(tdBucket);
          tr.appendChild(tdCount);
          tr.appendChild(tdRate);
          tableLoanTierBody.appendChild(tr);
        });
      }
    } catch (err) {
      console.error('Could not load insights:', err);
    }
  }

  // --- Sample Presets (Includes Verified Low, Medium, High Examples) ---
  const PRESET_DATA = {
    low: {
      person_age: 30,
      person_income: 60000,
      person_home_ownership: 'RENT',
      person_emp_length: 5,
      loan_intent: 'PERSONAL',
      loan_grade: 'B',
      loan_amnt: 8000,
      loan_int_rate: '',
      cb_person_default_on_file: 'N',
      cb_person_cred_hist_length: 6
    },
    medium: {
      person_age: 35,
      person_income: 34000,
      person_home_ownership: 'MORTGAGE',
      person_emp_length: 4,
      loan_intent: 'DEBTCONSOLIDATION',
      loan_grade: 'A',
      loan_amnt: 12800,
      loan_int_rate: 8.94,
      cb_person_default_on_file: 'N',
      cb_person_cred_hist_length: 7
    },
    high: {
      person_age: 24,
      person_income: 28000,
      person_home_ownership: 'RENT',
      person_emp_length: 1,
      loan_intent: 'PERSONAL',
      loan_grade: 'D',
      loan_amnt: 15000,
      loan_int_rate: 16.5,
      cb_person_default_on_file: 'Y',
      cb_person_cred_hist_length: 3
    }
  };

  presetButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const presetKey = btn.getAttribute('data-preset');
      const p = PRESET_DATA[presetKey];
      if (!p) return;

      ageInput.value = p.person_age;
      incomeInput.value = p.person_income;
      homeInput.value = p.person_home_ownership;
      empInput.value = p.person_emp_length;
      intentInput.value = p.loan_intent;
      gradeInput.value = p.loan_grade;
      amountInput.value = p.loan_amnt;
      rateInput.value = p.loan_int_rate;
      defaultInput.value = p.cb_person_default_on_file;
      credHistInput.value = p.cb_person_cred_hist_length;

      clearAllErrors();
      updateLiveDti();

      presetButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  // --- Client Validation ---
  function setFieldError(fieldId, errorId, msg) {
    const input = document.getElementById(fieldId);
    const errSpan = document.getElementById(errorId);
    if (input) input.classList.add('is-invalid');
    if (errSpan) errSpan.textContent = msg;
  }

  function clearFieldErrors(fieldId, errorId) {
    const input = document.getElementById(fieldId);
    const errSpan = document.getElementById(errorId);
    if (input) input.classList.remove('is-invalid');
    if (errSpan) errSpan.textContent = '';
  }

  function clearAllErrors() {
    formAlert.hidden = true;
    formAlert.textContent = '';

    [
      ['person_age', 'age-error'],
      ['person_income', 'income-error'],
      ['person_home_ownership', 'home-error'],
      ['person_emp_length', 'emp-error'],
      ['loan_intent', 'intent-error'],
      ['loan_grade', 'grade-error'],
      ['loan_amnt', 'amount-error'],
      ['loan_int_rate', 'rate-error'],
      ['cb_person_default_on_file', 'default-error'],
      ['cb_person_cred_hist_length', 'cred-error']
    ].forEach(([field, err]) => clearFieldErrors(field, err));
  }

  [ageInput, incomeInput, homeInput, empInput, intentInput, gradeInput, amountInput, rateInput, defaultInput, credHistInput].forEach((input) => {
    if (input) {
      input.addEventListener('input', () => {
        input.classList.remove('is-invalid');
        const errId = input.getAttribute('aria-describedby')?.split(' ')?.pop();
        const errSpan = errId ? document.getElementById(errId) : null;
        if (errSpan) errSpan.textContent = '';
      });
    }
  });

  function validateClient(payload) {
    let isValid = true;
    clearAllErrors();

    if (isNaN(payload.person_age) || payload.person_age < 20 || payload.person_age > 94) {
      setFieldError('person_age', 'age-error', 'Age must be between 20 and 94 years.');
      isValid = false;
    }

    if (isNaN(payload.person_income) || payload.person_income < 4000 || payload.person_income > 2000000) {
      setFieldError('person_income', 'income-error', 'Annual income must be between $4,000 and $2,000,000.');
      isValid = false;
    }

    if (isNaN(payload.person_emp_length) || payload.person_emp_length < 0 || payload.person_emp_length > 60) {
      setFieldError('person_emp_length', 'emp-error', 'Employment length must be between 0 and 60 years.');
      isValid = false;
    } else if (payload.person_emp_length > payload.person_age) {
      setFieldError('person_emp_length', 'emp-error', `Employment length (${payload.person_emp_length} yrs) cannot exceed age (${payload.person_age} yrs).`);
      isValid = false;
    }

    if (isNaN(payload.loan_amnt) || payload.loan_amnt < 500 || payload.loan_amnt > 35000) {
      setFieldError('loan_amnt', 'amount-error', 'Loan amount must be between $500 and $35,000.');
      isValid = false;
    }

    if (payload.loan_int_rate !== null) {
      if (isNaN(payload.loan_int_rate) || payload.loan_int_rate < 5.42 || payload.loan_int_rate > 23.22) {
        setFieldError('loan_int_rate', 'rate-error', 'Interest rate must be between 5.42% and 23.22%.');
        isValid = false;
      }
    }

    if (isNaN(payload.cb_person_cred_hist_length) || payload.cb_person_cred_hist_length < 2 || payload.cb_person_cred_hist_length > 30) {
      setFieldError('cb_person_cred_hist_length', 'cred-error', 'Credit history length must be between 2 and 30 years.');
      isValid = false;
    } else if (payload.cb_person_cred_hist_length > payload.person_age) {
      setFieldError('cb_person_cred_hist_length', 'cred-error', `Credit history length (${payload.cb_person_cred_hist_length} yrs) cannot exceed age (${payload.person_age} yrs).`);
      isValid = false;
    }

    if (!isValid) {
      formAlert.textContent = 'Please correct the highlighted field errors before submitting.';
      formAlert.hidden = false;
    }

    return isValid;
  }

  // --- Icons for Risk Badge & Recommendations ---
  function createIconSvg(type) {
    const svg = svgEl('svg', {
      width: 15, height: 15, viewBox: '0 0 24 24',
      fill: 'none', stroke: 'currentColor', 'stroke-width': 2,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true'
    });
    if (type === 'low' || type === 'risk category') {
      svg.appendChild(svgEl('path', { d: 'M22 11.08V12a10 10 0 1 1-5.93-9.14' }));
      svg.appendChild(svgEl('polyline', { points: '22 4 12 14.01 9 11.01' }));
    } else if (type === 'med' || type === 'high') {
      svg.appendChild(svgEl('path', { d: 'M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z' }));
      svg.appendChild(svgEl('line', { x1: 12, y1: 9, x2: 12, y2: 13 }));
      svg.appendChild(svgEl('line', { x1: 12, y1: 17, x2: 12.01, y2: 17 }));
    } else if (type === 'model re-score') {
      svg.appendChild(svgEl('path', { d: 'M12 20V10M18 20V4M6 20v-4' }));
    } else {
      svg.appendChild(svgEl('path', { d: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' }));
    }
    return svg;
  }

  // --- Render Results ---
  function renderResults(data) {
    if (!data) return;

    resultsSection.hidden = false;
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });

    const prob = typeof data.risk_probability === 'number' ? data.risk_probability : 0;
    const baseRate = typeof data.base_rate === 'number' ? data.base_rate : 0.2159;
    const threshold = typeof data.threshold === 'number' ? data.threshold : 0.6952;

    const probPct = (prob * 100).toFixed(1);
    const basePct = (baseRate * 100).toFixed(2);
    const threshPct = (threshold * 100).toFixed(2);

    resProbability.textContent = `${probPct}%`;

    resRiskBadge.className = 'risk-badge';
    clearNode(badgeIcon);
    if (data.risk_category === 'High Risk') {
      resRiskBadge.classList.add('badge-high');
      badgeIcon.appendChild(createIconSvg('high'));
      resCategory.textContent = 'High Risk';
    } else if (data.risk_category === 'Medium Risk') {
      resRiskBadge.classList.add('badge-med');
      badgeIcon.appendChild(createIconSvg('med'));
      resCategory.textContent = 'Medium Risk';
    } else {
      resRiskBadge.classList.add('badge-low');
      badgeIcon.appendChild(createIconSvg('low'));
      resCategory.textContent = 'Low Risk';
    }

    if (resThresholdText) resThresholdText.textContent = `${threshPct}%`;

    const baseNum = parseFloat(basePct);
    const threshNum = parseFloat(threshPct);
    if (segLow && segMed && segHigh && baseNum > 0 && threshNum > baseNum) {
      segLow.style.width = `${baseNum}%`;
      segMed.style.width = `${(threshNum - baseNum).toFixed(2)}%`;
      segHigh.style.width = `${(100 - threshNum).toFixed(2)}%`;

      if (markerBase) markerBase.style.left = `${baseNum}%`;
      if (markerBaseTag) markerBaseTag.textContent = `Base ${(baseRate * 100).toFixed(1)}%`;
      if (markerThresh) markerThresh.style.left = `${threshNum}%`;
      if (markerThreshTag) markerThreshTag.textContent = `Threshold ${(threshold * 100).toFixed(1)}%`;
      if (scaleLegendText) {
        scaleLegendText.textContent = `Low (< ${(baseRate * 100).toFixed(1)}%) \u00B7 Medium display band (${(baseRate * 100).toFixed(1)}%\u2013${(threshold * 100).toFixed(1)}%) \u00B7 High (\u2265 ${(threshold * 100).toFixed(1)}%)`;
      }
    }

    const clampedPct = Math.min(100, Math.max(0, prob * 100));
    borrowerPin.style.left = `${clampedPct}%`;
    pinValue.textContent = `${probPct}%`;

    resSummaryText.textContent = data.assessment_summary || 'Assessment completed.';

    clearNode(keyFactorsGrid);
    if (data.key_factors && Array.isArray(data.key_factors) && data.key_factors.length > 0) {
      data.key_factors.forEach((kf) => {
        const card = document.createElement('div');
        card.className = 'factor-card';

        const head = document.createElement('div');
        head.className = 'factor-card-header';

        const title = document.createElement('span');
        title.className = 'factor-title';
        title.textContent = kf.factor || 'Parameter sensitivity';

        const delta = document.createElement('span');
        const diffNum = parseFloat(kf.diff_pp) || 0;
        const sign = diffNum > 0 ? '+' : '';
        delta.textContent = `${sign}${diffNum.toFixed(2)} pp`;
        delta.className = `factor-delta ${diffNum <= 0 ? 'decrease' : 'increase'}`;

        head.appendChild(title);
        head.appendChild(delta);

        const meta = document.createElement('div');
        meta.className = 'factor-meta';
        const fromSpan = document.createElement('span');
        fromSpan.textContent = `Current: ${kf.borrower_value ?? '—'}`;
        const toSpan = document.createElement('span');
        toSpan.textContent = `Reference: ${kf.reference_value ?? '—'}`;
        meta.appendChild(fromSpan);
        meta.appendChild(toSpan);

        const desc = document.createElement('p');
        desc.className = 'factor-desc';
        desc.textContent = kf.description || '';

        card.appendChild(head);
        card.appendChild(meta);
        card.appendChild(desc);
        keyFactorsGrid.appendChild(card);
      });
    } else {
      const emptyDiv = document.createElement('div');
      emptyDiv.className = 'empty-state';
      emptyDiv.textContent = 'No what-if scenario altered default probability by \u2265 0.5 pp for this borrower profile.';
      keyFactorsGrid.appendChild(emptyDiv);
    }

    clearNode(recommendationsList);
    if (data.recommendations && Array.isArray(data.recommendations) && data.recommendations.length > 0) {
      data.recommendations.forEach((rec) => {
        const card = document.createElement('div');
        card.className = 'recommendation-card';

        const iconBox = document.createElement('div');
        iconBox.className = 'rec-icon';
        iconBox.appendChild(createIconSvg(rec.basis));

        const body = document.createElement('div');
        body.className = 'rec-body';

        const head = document.createElement('div');
        head.className = 'rec-header';

        const title = document.createElement('h4');
        title.className = 'rec-title';
        title.textContent = rec.title || 'Underwriting recommendation';

        const basisBadge = document.createElement('span');
        basisBadge.className = 'rec-basis';
        if (rec.basis === 'model re-score') {
          basisBadge.classList.add('basis-model');
          basisBadge.textContent = 'Model Re-score';
        } else if (rec.basis === 'input check') {
          basisBadge.classList.add('basis-input');
          basisBadge.textContent = 'Input Check';
        } else {
          basisBadge.classList.add('basis-category');
          basisBadge.textContent = 'Risk Category';
        }

        head.appendChild(title);
        head.appendChild(basisBadge);

        const detail = document.createElement('p');
        detail.className = 'rec-detail';
        detail.textContent = rec.detail || '';

        body.appendChild(head);
        body.appendChild(detail);

        card.appendChild(iconBox);
        card.appendChild(body);
        recommendationsList.appendChild(card);
      });
    } else {
      const fallbackCard = document.createElement('div');
      fallbackCard.className = 'recommendation-card';
      const body = document.createElement('div');
      body.className = 'rec-body';
      const fTitle = document.createElement('h4');
      fTitle.className = 'rec-title';
      fTitle.textContent = 'Standard Underwriting Review';
      const fDetail = document.createElement('p');
      fDetail.className = 'rec-detail';
      fDetail.textContent = 'Proceed with standard operational credit protocol.';
      body.appendChild(fTitle);
      body.appendChild(fDetail);
      fallbackCard.appendChild(body);
      recommendationsList.appendChild(fallbackCard);
    }

    clearNode(resNotesList);
    if (data.notes && Array.isArray(data.notes) && data.notes.length > 0) {
      data.notes.forEach((note) => {
        const li = document.createElement('li');
        li.textContent = note;
        resNotesList.appendChild(li);
      });
    }
  }

  // --- Form Submission ---
  let isSubmitting = false;
  riskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const rateVal = rateInput.value.trim();
    const payload = {
      person_age: parseInt(ageInput.value, 10),
      person_income: parseFloat(incomeInput.value),
      person_home_ownership: homeInput.value,
      person_emp_length: parseFloat(empInput.value),
      loan_intent: intentInput.value,
      loan_grade: gradeInput.value,
      loan_amnt: parseFloat(amountInput.value),
      loan_int_rate: rateVal === '' ? null : parseFloat(rateVal),
      cb_person_default_on_file: defaultInput.value,
      cb_person_cred_hist_length: parseInt(credHistInput.value, 10)
    };

    if (!validateClient(payload)) return;

    isSubmitting = true;
    submitBtn.disabled = true;
    submitBtn.classList.add('loading');
    formAlert.hidden = true;

    try {
      const res = await fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        if (res.status === 422) {
          const errData = await res.json().catch(() => ({}));
          handle422Errors(errData);
          throw new Error('Please correct the validation errors below.');
        } else {
          const errData = await res.json().catch(() => ({}));
          const errMsg = errData.detail || `Server error (HTTP ${res.status})`;
          throw new Error(errMsg);
        }
      }

      const data = await res.json();
      renderResults(data);
    } catch (err) {
      formAlert.textContent = err.message || 'An unexpected communication error occurred. Check backend status.';
      formAlert.hidden = false;
    } finally {
      isSubmitting = false;
      submitBtn.disabled = false;
      submitBtn.classList.remove('loading');
    }
  });

  function handle422Errors(errData) {
    if (!errData || !errData.detail || !Array.isArray(errData.detail)) return;

    const fieldMap = {
      person_age: ['person_age', 'age-error'],
      person_income: ['person_income', 'income-error'],
      person_home_ownership: ['person_home_ownership', 'home-error'],
      person_emp_length: ['person_emp_length', 'emp-error'],
      loan_intent: ['loan_intent', 'intent-error'],
      loan_grade: ['loan_grade', 'grade-error'],
      loan_amnt: ['loan_amnt', 'amount-error'],
      loan_int_rate: ['loan_int_rate', 'rate-error'],
      cb_person_default_on_file: ['cb_person_default_on_file', 'default-error'],
      cb_person_cred_hist_length: ['cb_person_cred_hist_length', 'cred-error']
    };

    errData.detail.forEach((err) => {
      const field = err.field || err.loc?.[err.loc.length - 1];
      const msg = err.msg || 'Invalid field value';
      if (field && fieldMap[field]) {
        setFieldError(fieldMap[field][0], fieldMap[field][1], msg);
      } else {
        formAlert.textContent = msg;
        formAlert.hidden = false;
      }
    });
  }

  // --- Reset ---
  resetBtn.addEventListener('click', () => {
    riskForm.reset();
    clearAllErrors();
    updateLiveDti();
    presetButtons.forEach((b) => b.classList.remove('active'));
    resultsSection.hidden = true;
  });

  // --- Init ---
  checkHealth();
  loadInsights();
})();
