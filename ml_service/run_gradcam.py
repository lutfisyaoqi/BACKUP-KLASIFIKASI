import os
from pathlib import Path
import numpy as np
from tensorflow.keras.models import load_model
from tensorflow.keras.preprocessing import image
import matplotlib.pyplot as plt
import cv2
import tensorflow as tf

from model import MODEL_PATH, IMAGE_SIZE, LABELS_FILE

BASE_DIR = Path(__file__).resolve().parent
HEATMAP_DIR = BASE_DIR / 'heatmaps'
HEATMAP_DIR.mkdir(parents=True, exist_ok=True)

MODEL_FILE = MODEL_PATH if MODEL_PATH.exists() else BASE_DIR / 'model.h5'
if not Path(MODEL_FILE).exists():
    raise FileNotFoundError(f"Model file not found at {MODEL_FILE}")


# find last conv layer
def find_last_conv_layer(model):
    # search reversed, recursively into nested models
    def _search(layers):
        for layer in reversed(layers):
            cls_name = layer.__class__.__name__.lower()
            if 'conv' in cls_name:
                return layer.name
            # if it's a nested model, search inside
            if hasattr(layer, 'layers') and layer.layers:
                res = _search(layer.layers)
                if res:
                    return res
        return None

    res = _search(model.layers)
    if res:
        # _search returns a layer name; find and return the actual layer object
        for layer in model.layers:
            if layer.name == res:
                return layer
        # search nested models
        def _find_by_name(layers, name):
            for layer in layers:
                if layer.name == name:
                    return layer
                if hasattr(layer, 'layers') and layer.layers:
                    found = _find_by_name(layer.layers, name)
                    if found:
                        return found
            return None

        found_layer = _find_by_name(model.layers, res)
        if found_layer:
            return found_layer
    # fallback: any layer with 4D output (not ideal)
    for layer in reversed(model.layers):
        if hasattr(layer, 'output') and len(layer.output.shape) == 4:
            return layer
    raise ValueError('No convolutional layer found in model')

model = load_model(str(MODEL_FILE))
last_conv_layer = find_last_conv_layer(model)
print('Selected last_conv_layer_name:', last_conv_layer.name)
print('Model layers (name, class, output_shape):')
for layer in model.layers:
    print('-', layer.name, layer.__class__.__name__, getattr(layer, 'output_shape', None))

# determine model expected input size (height, width)
try:
    model_input_shape = model.input_shape
    if isinstance(model_input_shape, tuple) and len(model_input_shape) >= 3:
        TARGET_SIZE = (int(model_input_shape[1]), int(model_input_shape[2]))
    else:
        TARGET_SIZE = IMAGE_SIZE
except Exception:
    TARGET_SIZE = IMAGE_SIZE

# pick example image: first file in img songket/Songket Lepus
IMG_DIR = Path(__file__).resolve().parent.parent / 'img songket' / 'Songket Lepus'
img_files = sorted([p for p in IMG_DIR.iterdir() if p.suffix.lower() in ('.jpg', '.jpeg', '.png')])
if not img_files:
    raise FileNotFoundError(f'No images found in {IMG_DIR}')
selected_img = img_files[0]

print('Using image:', selected_img)

# preprocess
img = image.load_img(selected_img, target_size=TARGET_SIZE)
img_arr = image.img_to_array(img)
input_arr = np.expand_dims(img_arr, axis=0)
from tensorflow.keras.applications.efficientnet import preprocess_input
input_arr = preprocess_input(input_arr)

preds = model.predict(input_arr)
pred_class = np.argmax(preds[0])
print('Predicted class index:', pred_class)

# Grad-CAM
# If the last conv layer is inside a nested base model (e.g. EfficientNet),
# build a grad model that maps the base model input to the internal conv output
# and the full-model predictions by reusing the top layers.
def build_grad_model_for_layer(full_model, target_layer):
    # find if target_layer is inside a nested submodel
    parent = None
    for layer in full_model.layers:
        if hasattr(layer, 'layers') and layer.layers:
            for sub in layer.layers:
                if sub is target_layer:
                    parent = layer
                    break
        if parent:
            break

    if parent is not None:
        base = parent
        # internal tensor in base corresponding to target_layer
        internal = base.get_layer(target_layer.name).output
        # rebuild the classifier head by applying subsequent layers to base.output
        x = base.output
        seen = False
        for layer in full_model.layers:
            if layer is base:
                seen = True
                continue
            if not seen:
                continue
            x = layer(x)
        return tf.keras.models.Model(inputs=base.input, outputs=[internal, x])
    else:
        # target_layer belongs to top-level model
        return tf.keras.models.Model(full_model.inputs, [target_layer.output, full_model.output])

grad_model = build_grad_model_for_layer(model, last_conv_layer)
input_tensor = tf.convert_to_tensor(input_arr, dtype=tf.float32)
with tf.GradientTape() as tape:
    conv_outputs, predictions = grad_model(input_tensor)
    tape.watch(conv_outputs)
    loss = predictions[:, pred_class]

grads = tape.gradient(loss, conv_outputs)
print('conv_outputs shape:', getattr(conv_outputs, 'shape', None))
print('grads is None:', grads is None)
pooled_grads = tf.reduce_mean(grads, axis=(0, 1, 2))
conv_outputs = conv_outputs.numpy()[0]
pooled_grads = pooled_grads.numpy()
for i in range(pooled_grads.shape[-1]):
    conv_outputs[:, :, i] *= pooled_grads[i]

heatmap = np.mean(conv_outputs, axis=-1)
heatmap = np.maximum(heatmap, 0)
heatmap /= np.max(heatmap) if np.max(heatmap) != 0 else 1

# overlay
img_original = cv2.imread(str(selected_img))
img_original = cv2.resize(img_original, (TARGET_SIZE[1], TARGET_SIZE[0]))
heatmap_resized = cv2.resize(heatmap, (img_original.shape[1], img_original.shape[0]))
heatmap_resized = np.uint8(255 * heatmap_resized)
heatmap_color = cv2.applyColorMap(heatmap_resized, cv2.COLORMAP_JET)
superimposed_img = heatmap_color * 0.4 + img_original

out_path = HEATMAP_DIR / f"gradcam_{selected_img.stem}.jpg"
cv2.imwrite(str(out_path), superimposed_img)
print('Saved heatmap to', out_path)
