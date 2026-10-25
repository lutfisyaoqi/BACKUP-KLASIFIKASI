import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from inference import AdvancedBatikInference
from pathlib import Path
import json

if __name__ == '__main__':
    engine = AdvancedBatikInference()
    img = Path(__file__).resolve().parent.parent.parent / 'img songket' / 'Songket Lepus' / 'songket_lepus_01.jpg'
    res = engine.predict_image(str(img))
    out = {
        'raw_ml_response': res,
    }
    print(json.dumps(res, indent=2, ensure_ascii=False))
