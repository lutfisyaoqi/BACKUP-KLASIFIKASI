import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from explainability import generate_heatmap_overlay
from inference import AdvancedBatikInference
import json

img = Path(__file__).resolve().parent.parent.parent / 'img songket' / 'Songket Lepus' / 'songket_lepus_01.jpg'
engine = AdvancedBatikInference()
try:
    out_path, conf = generate_heatmap_overlay(engine.model, str(img), target_size=engine.image_size)
    res = {'heatmap_path': out_path, 'confidence': conf}
except Exception as e:
    res = {'error': str(e)}
print(json.dumps(res, ensure_ascii=False, indent=2))
