# CreditScope

**CreditScope** is a credit risk underwriting and decision-support web application built with **FastAPI**, **XGBoost**, **scikit-learn**, and vanilla **HTML/CSS/JavaScript**. It scores borrower profiles with a calibrated machine learning pipeline, runs batched what-if sensitivity analyses, and presents dataset analytics and underwriting recommendations.

---

## Key Features

- **Calibrated Default Probability**: Uses a 5-fold sigmoid-calibrated `CalibratedClassifierCV` wrapping a `ColumnTransformer` + tuned `XGBClassifier` pipeline (`credit_risk_model.pkl`) with a saved decision threshold (`best_threshold.pkl`, `0.6952`).
- **Server-Side Feature Derivation & Validation**: Validates all 10 user-facing inputs via Pydantic (`person_age`, `person_income`, `person_home_ownership`, `person_emp_length`, `loan_intent`, `loan_grade`, `loan_amnt`, optional `loan_int_rate`, `cb_person_default_on_file`, `cb_person_cred_hist_length`), enforces `emp_length <= age` and `cred_hist <= age`, and derives `loan_percent_income = round(loan_amnt / person_income, 4)` server-side.
- **Batched What-If Sensitivity & Recommendations**: Evaluates borrower counterfactuals (loan amount `-25%` and `-50%`, median DTI loan sizing, median interest rate, clean default history, +1 loan grade) in a single batched `predict_proba` call, surfacing model sensitivity factors ($\ge 0.5\text{ pp}$) and model-backed + heuristic recommendations.
- **Portfolio Analytics (`/api/insights`)**: Computes live aggregates from the cleaned dataset (`31,522` rows, `6,807` defaults, `21.59%` base default rate) across loan grade, home ownership, loan purpose, income tiers, and loan amount tiers.
- **Responsive Editorial UI**: Native SVG charts with dashed `21.59%` base-rate reference lines, a dynamic horizontal probability continuum scale, accessible keyboard focus states, and safe DOM rendering (`textContent` / `createElementNS`).

---

## Project Structure

```text
Credit-Risk-Assesment-using-SHAP-main/
├── main.py                    # FastAPI app, lifespan model loading, validation & sensitivity engine
├── credit_risk_model.pkl      # Pre-trained CalibratedClassifierCV (scikit-learn 1.6.1, xgboost 3.4.1)
├── best_threshold.pkl         # Saved classification threshold (~0.6952)
├── credit_risk_dataset.csv    # Raw credit risk dataset (32,581 rows)
├── Credit_Risk.ipynb          # Training and evaluation notebook
├── requirements.txt           # Pinned Python dependencies
├── runtime.txt                # Runtime specification
├── render.yaml                # Render deployment configuration
├── test_browser_suite.mjs     # Automated Chrome DevTools Protocol UI & responsive test suite
└── static/
    ├── index.html             # Semantic single-page UI
    ├── style.css              # Design tokens and responsive styles
    └── script.js              # Client validation, SVG charts, and API integration
```

---

## Model & Dataset Summary

- **Dataset Cleaning**: From `32,581` raw rows (`32,416` after deduplication), filtering ages `18–100`, `person_emp_length <= 60` and `<= person_age`, and `loan_amnt > 0` produces **`31,522` cleaned rows** with **`6,807` defaults** (**`21.59%`** base default rate).
- **Risk Bands**:
  - **Low Risk**: Probability $< 21.59\%$ (below portfolio base default rate)
  - **Medium Risk (Display Band)**: $21.59\% \le \text{Probability} < 69.52\%$ (underwriter review band; not a third model class)
  - **High Risk**: Probability $\ge 69.52\%$ (meets or exceeds saved threshold; binary prediction `1`)
- **Recomputed Hold-Out Metrics** (`80/20` stratified split, `random_state=42`, `6,305` test rows, `1,362` defaults, evaluated at `0.6952` threshold):
  - **ROC-AUC**: `0.9525`
  - **Accuracy**: `93.88%`
  - **Precision**: `96.65%`
  - **Recall**: `74.23%`
  - **F1-Score**: `0.8397`

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Returns `status`, `model_loaded`, `threshold`, and `error`. |
| `GET` | `/api/insights` | Returns cleaned dataset aggregates, segment default rates, and hold-out metrics. |
| `POST` | `/api/predict` | Scores a `LoanApplication` payload and returns probability, risk category, summary, `key_factors[]`, `recommendations[]`, and `notes[]`. |
| `POST` | `/predict` | Legacy alias for `/api/predict`. |

---

## Local Setup & Running

### Prerequisites
- **Python 3.12+** (required by `xgboost==3.4.1` wheels)
- **macOS Apple Silicon**: `libomp` OpenMP runtime (`brew install libomp`)

### Start the Server
```bash
cd Credit-Risk-Assesment-using-SHAP-main
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

uvicorn main:app --host 0.0.0.0 --port 8000
```

Then open [http://localhost:8000](http://localhost:8000) in your browser.

### Render Deployment
Configured in `render.yaml`:
```bash
uvicorn main:app --host 0.0.0.0 --port $PORT
```

---

## Browser & Functional Testing

An automated Chrome DevTools Protocol test suite (`test_browser_suite.mjs`) verifies `/api/health`, `/api/insights` charts, Low/Medium/High risk form submissions, reset behavior, zero console/network errors, and responsive layouts at `1440px`, `1024px`, `768px`, and `390px`:

```bash
node test_browser_suite.mjs
```

---

## Disclaimer

This application provides machine-learning-based risk assessments for informational and decision-support purposes. Predictions should not be treated as the sole basis for lending decisions.
