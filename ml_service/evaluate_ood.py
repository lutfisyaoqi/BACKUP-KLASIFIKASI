"""Evaluate and calibrate Songket Palembang open-set rejection.

Expected evaluation layout:
    evaluation/<palembang_songket|lampung_songket|other_songket|batik|other_fabric|random>/*

The positive class is palembang_songket. All other folders are negatives.
Run from ml_service so the local model imports resolve:
    .venv310\\Scripts\\python.exe evaluate_ood.py --evaluation-dir evaluation --calibrate
"""
import argparse
import csv
import json
from pathlib import Path

import numpy as np
from sklearn.metrics import confusion_matrix, f1_score, precision_score, recall_score

from inference import AdvancedBatikInference


IMAGE_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.bmp', '.webp'}
POSITIVE_GROUP = 'palembang_songket'


def iter_images(evaluation_dir):
    for group_dir in sorted(Path(evaluation_dir).iterdir()):
        if not group_dir.is_dir():
            continue
        for image_path in sorted(group_dir.rglob('*')):
            if image_path.is_file() and image_path.suffix.lower() in IMAGE_EXTENSIONS:
                yield group_dir.name, image_path


def evaluate(evaluation_dir, output_dir, calibrate=False):
    engine = AdvancedBatikInference()
    if engine.build_ood_profile() is None:
        raise RuntimeError('OOD profile tidak tersedia; evaluasi dihentikan (fail-closed).')

    records = []
    for group, image_path in iter_images(evaluation_dir):
        result = engine.predict_image(str(image_path))
        ood = result.get('metadata', {}).get('ood', {})
        records.append({
            'filename': str(image_path),
            'true_domain': group,
            'expected_accept': group == POSITIVE_GROUP,
            'predicted_class': result.get('label'),
            'confidence': result.get('confidence', 0.0),
            'similarity': ood.get('similarity', 0.0),
            'class_similarity': ood.get('class_similarity', 0.0),
            'margin': ood.get('margin', 0.0),
            'entropy': ood.get('entropy', 1.0),
            'domain_score': ood.get('domain_score', 0.0),
            'accepted': result.get('is_songket') is True and result.get('status') in ('accepted', 'valid'),
            'quality_valid': result.get('metadata', {}).get('quality', {}).get('valid', True),
        })

    if not records:
        raise FileNotFoundError(f'Tidak ada gambar evaluasi di {evaluation_dir}.')

    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    with open(output_dir / 'ood_predictions.csv', 'w', newline='', encoding='utf-8') as file:
        writer = csv.DictWriter(file, fieldnames=records[0].keys())
        writer.writeheader()
        writer.writerows(records)

    true_values = np.asarray([int(item['expected_accept']) for item in records])
    predicted_values = np.asarray([int(item['accepted']) for item in records])
    tn, fp, fn, tp = confusion_matrix(true_values, predicted_values, labels=[0, 1]).ravel()
    metrics = {
        'samples': len(records),
        'domain_accuracy': float((tp + tn) / len(records)),
        'precision': float(precision_score(true_values, predicted_values, zero_division=0)),
        'recall': float(recall_score(true_values, predicted_values, zero_division=0)),
        'f1': float(f1_score(true_values, predicted_values, zero_division=0)),
        'false_acceptance_rate': float(fp / max(1, fp + tn)),
        'false_rejection_rate': float(fn / max(1, fn + tp)),
        'confusion_matrix': {'true_negative': int(tn), 'false_positive': int(fp), 'false_negative': int(fn), 'true_positive': int(tp)},
    }

    if calibrate:
        negatives = [item for item in records if not item['expected_accept']]
        positives = [item for item in records if item['expected_accept']]
        candidates = sorted({float(item['domain_score']) for item in records})
        candidates = [0.0] + candidates + [1.0]
        best = None
        for threshold in candidates:
            accepted = [float(item['domain_score']) >= threshold for item in records]
            false_accepts = sum(value and not item['expected_accept'] for value, item in zip(accepted, records))
            false_rejects = sum(not value and item['expected_accept'] for value, item in zip(accepted, records))
            candidate = (false_accepts, false_rejects, -threshold)
            if best is None or candidate < best[0]:
                best = (candidate, threshold)
        calibrated_threshold = best[1]
        profile_path = engine.ood_profile_path
        with open(profile_path, 'r', encoding='utf-8') as file:
            profile = json.load(file)
        profile['domain_score_threshold'] = calibrated_threshold
        profile['calibration'] = {
            'evaluation_dir': str(evaluation_dir),
            'positive_group': POSITIVE_GROUP,
            'negative_groups': sorted({item['true_domain'] for item in negatives}),
            'positive_count': len(positives),
            'negative_count': len(negatives),
            'objective': 'minimize false acceptance, then false rejection',
        }
        with open(profile_path, 'w', encoding='utf-8') as file:
            json.dump(profile, file, ensure_ascii=False, indent=2)
        metrics['calibrated_domain_score_threshold'] = calibrated_threshold

    with open(output_dir / 'ood_metrics.json', 'w', encoding='utf-8') as file:
        json.dump(metrics, file, ensure_ascii=False, indent=2)
    print(json.dumps(metrics, ensure_ascii=False, indent=2))
    return metrics


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--evaluation-dir', default='evaluation')
    parser.add_argument('--output-dir', default='models/ood_evaluation')
    parser.add_argument('--calibrate', action='store_true')
    arguments = parser.parse_args()
    evaluate(arguments.evaluation_dir, arguments.output_dir, arguments.calibrate)
