import os
import time
from pathlib import Path

import cv2
import numpy as np
import tensorflow as tf
from tensorflow.keras.applications.efficientnet import preprocess_input
from tensorflow.keras.preprocessing import image
from model import IMAGE_SIZE

BASE_DIR = Path(__file__).resolve().parent
HEATMAP_DIR = BASE_DIR / 'heatmaps'
HEATMAP_DIR.mkdir(parents=True, exist_ok=True)


def find_last_conv_layer(model):
    # Recursively search nested layers/models for a conv layer
    def _search(layers):
        for layer in reversed(layers):
            cls_name = layer.__class__.__name__.lower()
            if 'conv' in cls_name or 'conv' in getattr(layer, 'name', '').lower():
                return layer
            if hasattr(layer, 'layers') and layer.layers:
                found = _search(layer.layers)
                if found:
                    return found
        return None

    found = _search(model.layers)
    if found:
        return found

    # fallback: any layer with 4D output
    for layer in reversed(model.layers):
        shape = getattr(layer, 'output_shape', None)
        if isinstance(shape, tuple) and len(shape) == 4:
            return layer

    raise ValueError('Tidak menemukan layer konvolusi terakhir pada model.')


def preprocess_image_for_model(image_path, target_size=IMAGE_SIZE):
    img = image.load_img(image_path, target_size=target_size)
    img_array = image.img_to_array(img)
    if img_array.shape[-1] == 4:
        img_array = cv2.cvtColor(img_array.astype('uint8'), cv2.COLOR_RGBA2RGB)

    img_array = np.expand_dims(img_array, axis=0)
    return preprocess_input(img_array)


def build_gradcam_heatmap(img_tensor, model, last_conv_layer):
    # Build grad model that exposes the last_conv_layer output and the final predictions.
    def build_grad_model_for_layer(full_model, target_layer):
        # if target_layer is nested inside a submodel (e.g., EfficientNet), wire base input -> internal output -> head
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
            internal = base.get_layer(target_layer.name).output
            # rebuild head by applying layers after base to base.output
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
            return tf.keras.models.Model(full_model.inputs, [target_layer.output, full_model.output])

    grad_model = build_grad_model_for_layer(model, last_conv_layer)

    with tf.GradientTape() as tape:
        conv_outputs, predictions = grad_model(img_tensor)
        pred_index = tf.argmax(predictions[0])
        class_channel = predictions[:, pred_index]

    grads = tape.gradient(class_channel, conv_outputs)
    pooled_grads = tf.reduce_mean(grads, axis=(0, 1, 2))
    conv_outputs = conv_outputs[0]

    heatmap = conv_outputs * pooled_grads
    heatmap = tf.reduce_sum(heatmap, axis=-1)
    heatmap = tf.maximum(heatmap, 0)
    heatmap = heatmap / (tf.math.reduce_max(heatmap) + 1e-10)
    return heatmap.numpy()


def overlay_heatmap_on_image(original_path, heatmap, output_path, alpha=0.4):
    original = cv2.imread(original_path)
    if original is None:
        raise FileNotFoundError(f'Gambar asli tidak ditemukan: {original_path}')

    heatmap = cv2.resize(np.uint8(255 * heatmap), (original.shape[1], original.shape[0]))
    heatmap = cv2.applyColorMap(heatmap, cv2.COLORMAP_JET)
    overlay = cv2.addWeighted(heatmap, alpha, original, 1 - alpha, 0)

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    cv2.imwrite(output_path, overlay)
    return output_path


def generate_heatmap_overlay(model, image_path, target_size=IMAGE_SIZE, alpha=0.4):
    img_tensor = preprocess_image_for_model(image_path, target_size=target_size)
    predictions = model.predict(img_tensor, verbose=0)
    class_index = int(np.argmax(predictions[0]))

    last_conv_layer = find_last_conv_layer(model)
    heatmap = build_gradcam_heatmap(img_tensor, model, last_conv_layer)

    filename = f'heatmap-{int(time.time())}.png'
    output_path = HEATMAP_DIR / filename
    overlay_heatmap_on_image(image_path, heatmap, str(output_path), alpha=alpha)

    return str(output_path), float(predictions[0][class_index])
