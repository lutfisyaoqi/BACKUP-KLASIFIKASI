# OOD Evaluation Dataset

Place labeled evaluation images in these folders before running `evaluate_ood.py`:

- `palembang_songket/` (positive domain)
- `lampung_songket/`
- `other_songket/`
- `batik/`
- `other_fabric/`
- `random/`

The evaluator treats only `palembang_songket` as accepted. All other groups are
negative examples. Do not copy training images into this directory when
measuring generalization. Run from `ml_service`:

```powershell
.venv310\Scripts\python.exe evaluate_ood.py --evaluation-dir evaluation --output-dir models/ood_evaluation --calibrate
```

Outputs are `models/ood_evaluation/ood_predictions.csv` and
`models/ood_evaluation/ood_metrics.json`. Calibration minimizes false
acceptance first, then false rejection, using the supplied labeled examples.
