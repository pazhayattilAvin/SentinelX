# SentinelX

**Predictive maintenance for industrial machinery** · Built by [Avin](https://github.com/pazhayattilAvin)

Which machine should an operator inspect first? SentinelX ranks equipment by estimated failure risk over the next 24 hours. An operator can inspect the six sensor readings behind an estimate, compare trends, acknowledge an alert and create an inspection task.

**[Open the live demo](https://sentinelx-avin.onrender.com/)** · [Quick start](#quick-start) · [Screenshots](#screenshots) · [CSV format](#csv-format) · [Model evaluation](#model-evaluation) · [Deployment](#deploy-on-render)

![Fleet overview with 20 simulated machines, a selected CNC mill and 24 hours of temperature readings](docs/screenshots/fleet-overview.jpg)

> **Demo data** · The default factory is simulated. Scores illustrate the workflow and have no validation on physical equipment. Use independent engineering review before making maintenance or safety decisions.

## Try the workflow

1. Open **Overview** to see 20 machines across five production lines. Select a machine using its name, or press **Ctrl+K** to search by ID, name or line.
2. Select **M-004** and switch between temperature, vibration, pressure, RPM, power and coolant temperature. Choose a time range and hover over the trace for exact values.
3. Open the machine image to review the factors increasing the risk score. Select **Work order** to assign an inspection, set a due date and track completion.
4. Open **Data & model → Train on sample** to run a separate 12-day training exercise. Review the holdout results before selecting **Use snapshot**. Choose **Switch to simulation** to return.
5. To test your own data, download **CSV template** and select **Import CSV**. Check skipped records, duplicate timestamps and label counts before applying the snapshot.

## Screenshots

| Machine inspection | Model training |
| --- | --- |
| [![Machine risk and individual sensor readings](docs/screenshots/machine-inspection.jpg)](docs/screenshots/machine-inspection.jpg) | [![Holdout metrics for the labelled training example](docs/screenshots/model-evaluation.jpg)](docs/screenshots/model-evaluation.jpg) |
| Six readings and the strongest upward contributions to the score. | Test-set precision, recall, F1 and the counts behind them. |

[![Fleet analytics by line and highest-risk machines](docs/screenshots/fleet-analytics.jpg)](docs/screenshots/fleet-analytics.jpg)

The screenshots show the running application with generated telemetry. The machine illustrations are illustrative assets.

## Quick start

Clone the repository and serve the static application over HTTP. There are no runtime packages, API keys or database services to configure.

```bash
git clone https://github.com/pazhayattilAvin/SentinelX.git
cd SentinelX
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [localhost on port 8080](http://127.0.0.1:8080) in a current browser with module workers, IndexedDB and TextDecoderStream support. Opening index.html directly from disk can prevent the modules from loading.

### Tests

Use Node.js 22 or newer. The build checks the entry points and runs the test suite. The deployable assets already live in `dist/`.

```bash
npm test
npm run build
```

The tests cover demo ranking, CSV parsing, duplicate handling, per-machine target generation, the chronological split and the end-to-end training example.

## Architecture

| Component | Implementation | Purpose |
| --- | --- | --- |
| Dashboard | HTML, CSS, JavaScript modules and SVG | Interactive charts, search, alerts and work orders |
| Demo generator | [core.js](dist/core.js) | Reproducible five-minute telemetry for 20 machines |
| File processing | [worker.js](dist/worker.js) and [importer.js](dist/importer.js) | Streams CSV input, validates readings, generates targets and trains in a Web Worker |
| Baseline | [demo.py](training/demo.py) and [baseline.js](dist/baseline.js) | Python, NumPy and scikit-learn generate portable coefficients |
| Browser storage | IndexedDB and localStorage | One imported snapshot, its fitted model, settings, acknowledgements and orders |

The simulator advances on a five-minute timer while the app is in active use. You can pause it, advance one sample or reset it. The dashboard reports the latest available values in an imported snapshot. It does not connect to an industrial sensor feed.

## CSV format

Use a UTF-8 CSV with one record per line and a header. All six sensor readings are required. The importer accepts extra columns but uses only the six listed sensors for prediction.

```csv
timestamp,machine_id,machine_type,line,temperature,vibration,pressure,rpm,power_consumption,coolant_temperature,failure
2026-12-01T08:00:00+05:30,M-004,CNC Mill,Line 01,71.4,0.392,5.91,1520,6.7,45.1,0
2026-12-01T08:05:00+05:30,M-004,CNC Mill,Line 01,73.1,0.415,6.02,1545,6.9,46.0,0
```

| Column | Requirement | Meaning |
| --- | --- | --- |
| `timestamp` | Required | ISO time, preferably with an offset. Local times use the device time zone. |
| `machine_id` | Required | Stable identifier for one machine |
| `temperature`, `coolant_temperature` | Required | Degrees Celsius |
| `vibration` | Required | Numeric measurement on a consistent sensor scale |
| `pressure` | Required | Bar |
| `rpm` | Required | Revolutions per minute |
| `power_consumption` | Required | Kilowatts |
| `machine_type`, `line` | Optional | Equipment category and production line |
| `failure_within_24h` | Optional | Binary outcome supplied for each reading. Takes precedence over raw events. |
| `failure` | Optional | Binary event indicator used to derive future outcomes |

Records are sorted per machine. The last valid record wins for duplicate timestamps. Invalid rows are counted for review. The importer accepts up to 1.5 million valid readings and 300 machines. Memory use depends on file size and device capacity. The stored snapshot retains up to 10,000 readings from the latest day per machine.

## Model evaluation

The default logistic regression was fitted on 90,000 generated examples. The separate **Train on sample** exercise generates 69,120 readings with simulated failures and trains a new model in the browser.

| Stage | Method |
| --- | --- |
| Target | A failure strictly after a reading and within the next 24 hours for the same machine. The last incomplete day is excluded when deriving labels. |
| Time split | Reserve the last 20% of the labelled timeline for testing. Leave a 24-hour gap between training and testing. |
| Training | Standardize using the training sample only. Fit ridge-regularized logistic regression on up to 75,000 earlier examples selected with seeded reservoir sampling. |
| Evaluation | Report precision, recall, F1 and confusion counts at a 50% decision threshold. |
| Interpretation | Show the strongest positive contributions to the linear score relative to training means. These are associations, not fault diagnoses. |

### Reproducible example

The example pictured above trains on 44,920 readings and evaluates 12,680 later readings. Its 441 true positives, 315 false positives and 180 false negatives yield **58.3% precision, 71.0% recall and 64.1% F1**. Those figures describe the synthetic training exercise only. In particular, 315 of the 756 flagged readings were false alarms. Threshold selection matters for an inspection team with limited time.

If labels are missing or a usable time split cannot be made, the import dialog explains the limitation and available model options. The default risk bands are **Healthy** below 40%, **Warning** from 40% to below 75% and **Critical** at 75% or above. These are adjustable in **Settings**. Sensor chart thresholds are independent of the classifier. Fleet health is the mean of 100% minus each machine’s risk.

### Rebuild the baseline

The included coefficients are ready to use. To reproduce them, run the following from the repository root in a Python 3.12 environment.

```bash
python -m pip install -r training/requirements.txt
python training/demo.py
npm test
```

The Python script regenerates `dist/baseline.js`. Browser training only affects your local snapshot.

## Deploy on Render

Create a static site from the GitHub repository with the following settings.

| Setting | Value |
| --- | --- |
| Branch | `main` |
| Root directory | Repository root |
| Build command | `npm run build` |
| Publish directory | `dist` |
| Node version | 22 or newer |
| Routing | Hash-based navigation |

Only the contents of `dist/` are served. The tests, screenshots and training script remain in the repository.

## Scope and limitations

- Each visitor gets a browser-local workspace. Imported CSV data and saved tasks stay on that device. Clearing site data removes them. Export work orders before replacing a snapshot or changing devices.
- The app provides in-app alerts. Shared accounts, team synchronization, external notifications and live hardware ingestion are outside this release.
- A raw event log needs consistent sampling. Missing intervals can create incorrect negatives. Several positive readings can refer to the same failure, so row-level scores do not measure the number of distinct incidents caught.
- The six-input baseline is separate from any historical feature-engineering experiments. Performance on synthetic data cannot establish accuracy for a specific plant.

Inter is bundled with its [SIL Open Font License](dist/OFL.txt).
