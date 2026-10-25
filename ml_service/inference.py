import os
import json
import numpy as np
import tensorflow as tf
from tensorflow.keras.models import load_model
from tensorflow.keras.preprocessing import image
from tensorflow.keras.applications.efficientnet import preprocess_input
from model import IMAGE_SIZE
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.cluster import KMeans
import logging
import cv2
from pathlib import Path
from typing import List, Dict, Tuple, Optional
import warnings
warnings.filterwarnings('ignore')

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class AdvancedBatikInference:
    def __init__(self, model_path=None, labels_path=None):
        base_dir = Path(__file__).resolve().parent
        self.model_path = Path(model_path or os.getenv('ML_MODEL_PATH', base_dir / 'model.h5'))
        self.labels_path = Path(labels_path or os.getenv('ML_LABELS_PATH', base_dir / 'labels.json'))
        self.image_size = IMAGE_SIZE  # Match training size

        # Similarity feature toggle
        self.enable_similarity = os.getenv('ML_ENABLE_SIMILARITY', 'false').strip().lower() in ('1','true','yes')
        self.feature_extractor = None
        self.ood_profile = None
        self.ood_profile_path = Path(os.getenv('ML_OOD_PROFILE_PATH', base_dir / 'models' / 'ood_profile.json'))
        self.ood_similarity_threshold = None
        self.ood_confidence_threshold = None
        self.ood_margin_threshold = None
        self.ood_entropy_threshold = None
        self.ood_domain_score_threshold = None
        self.enable_ood_debug = os.getenv('ML_OOD_DEBUG', 'true').strip().lower() in ('1', 'true', 'yes')
        self.min_image_width = int(os.getenv('ML_MIN_IMAGE_WIDTH', '96'))
        self.min_image_height = int(os.getenv('ML_MIN_IMAGE_HEIGHT', '96'))
        self.min_laplacian_variance = float(os.getenv('ML_MIN_LAPLACIAN_VARIANCE', '12'))
        self.min_brightness = float(os.getenv('ML_MIN_BRIGHTNESS', '12'))
        self.max_brightness = float(os.getenv('ML_MAX_BRIGHTNESS', '245'))

        # Load model and labels
        self.model = None
        self.labels = []
        self.load_model()

        self.setup_feature_extractor()

        # Confidence thresholds
        self.high_confidence_threshold = 0.8
        self.medium_confidence_threshold = 0.5
        self.low_confidence_threshold = 0.3

    def load_model(self):
        """Load the trained model and labels"""
        try:
            if self.model_path.exists():
                self.model = load_model(self.model_path, compile=False)
                logger.info(f"✅ Model loaded from {self.model_path}")
            else:
                logger.warning(f"⚠️  Model not found at {self.model_path}")
                return

            if self.labels_path.exists():
                with open(self.labels_path, 'r', encoding='utf-8') as f:
                    self.labels = json.load(f)
                logger.info(f"✅ Labels loaded: {len(self.labels)} classes")
            else:
                logger.warning(f"⚠️  Labels not found at {self.labels_path}")

            # If model has a defined input shape different from default IMAGE_SIZE,
            # adjust image_size accordingly so preprocessing uses the correct target.
            try:
                if hasattr(self.model, 'input_shape') and self.model.input_shape:
                    ishape = self.model.input_shape
                    if isinstance(ishape, tuple) and len(ishape) >= 3:
                        self.image_size = (int(ishape[1]), int(ishape[2]))
                        logger.info(f"✅ Inferred model input size: {self.image_size}")
            except Exception:
                pass

        except Exception as e:
            logger.error(f"❌ Error loading model: {e}")
            raise

    def enhance_image(self, img_array: np.ndarray) -> np.ndarray:
        """Improve contrast and sharpness for blurry or low-quality inputs."""
        try:
            image_rgb = img_array.astype(np.uint8)
            lab = cv2.cvtColor(image_rgb, cv2.COLOR_RGB2LAB)
            l, a, b = cv2.split(lab)
            clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8, 8))
            l = clahe.apply(l)
            enhanced = cv2.merge((l, a, b))
            enhanced = cv2.cvtColor(enhanced, cv2.COLOR_LAB2RGB)

            blurred = cv2.GaussianBlur(enhanced, (0, 0), sigmaX=1.0)
            sharpened = cv2.addWeighted(enhanced, 1.5, blurred, -0.5, 0)
            return np.clip(sharpened, 0, 255).astype(np.uint8)
        except Exception as e:
            logger.warning(f"⚠️  Enhancement skipped due to error: {e}")
            return img_array

    def preprocess_image(self, image_path: str) -> Optional[np.ndarray]:
        """Advanced image preprocessing"""
        try:
            # Load image and resize to model input
            img = image.load_img(image_path, target_size=self.image_size)
            img_array = image.img_to_array(img)

            # Convert to RGB if needed
            if img_array.shape[-1] == 4:  # RGBA
                img_array = cv2.cvtColor(img_array.astype(np.uint8), cv2.COLOR_RGBA2RGB)

            # Enhance image quality for blurred or low-contrast inputs
            img_array = self.enhance_image(img_array)

            # Add batch dimension
            img_batch = np.expand_dims(img_array, axis=0)

            # Apply EfficientNet preprocessing
            img_batch = preprocess_input(img_batch)

            return img_batch

        except Exception as e:
            logger.error(f"❌ Error preprocessing image {image_path}: {e}")
            return None

    def validate_image_quality(self, image_path: str) -> Dict:
        """Reject unreadable, empty, extremely dark/bright, or severely blurred images."""
        try:
            image_data = cv2.imread(str(image_path), cv2.IMREAD_COLOR)
            if image_data is None or image_data.size == 0:
                return {'valid': False, 'reason': 'file_invalid', 'message': 'Kualitas gambar tidak memenuhi syarat.'}
            height, width = image_data.shape[:2]
            if width < self.min_image_width or height < self.min_image_height:
                return {'valid': False, 'reason': 'resolution_too_low', 'message': 'Kualitas gambar tidak memenuhi syarat.'}
            gray = cv2.cvtColor(image_data, cv2.COLOR_BGR2GRAY)
            brightness = float(np.mean(gray))
            contrast = float(np.std(gray))
            blur_score = float(cv2.Laplacian(gray, cv2.CV_64F).var())
            if brightness <= self.min_brightness or brightness >= self.max_brightness:
                return {'valid': False, 'reason': 'brightness_out_of_range', 'message': 'Kualitas gambar tidak memenuhi syarat.'}
            if contrast < 3.0 or blur_score < self.min_laplacian_variance:
                return {'valid': False, 'reason': 'image_too_blurry_or_empty', 'message': 'Kualitas gambar tidak memenuhi syarat.'}
            return {
                'valid': True,
                'width': width,
                'height': height,
                'brightness': brightness,
                'contrast': contrast,
                'blur_score': blur_score,
            }
        except Exception as error:
            logger.warning('Image quality validation failed: %s', error)
            return {'valid': False, 'reason': 'quality_check_error', 'message': 'Kualitas gambar tidak memenuhi syarat.'}

    def setup_feature_extractor(self):
        """Prepare feature extractor for similarity matching."""
        if self.model is None:
            return

        try:
            self.feature_extractor = tf.keras.Model(
                inputs=self.model.inputs,
                outputs=self.model.layers[-2].output
            )
            logger.info("✅ Feature extractor ready for open-set detection")
        except Exception as e:
            logger.warning(f"⚠️  Could not setup feature extractor: {e}")

    def _training_images(self) -> List[Path]:
        data_dir = Path(os.getenv('ML_DATA_DIR', Path(__file__).resolve().parent / 'data'))
        train_dir = data_dir / 'train'
        extensions = {'.jpg', '.jpeg', '.png', '.bmp', '.webp'}
        return sorted(path for path in train_dir.rglob('*') if path.is_file() and path.suffix.lower() in extensions)

    def build_ood_profile(self) -> Optional[Dict]:
        """Build multi-prototype statistics and thresholds from a deterministic validation split."""
        if self.feature_extractor is None or not self.labels:
            return None

        image_paths = self._training_images()
        if not image_paths:
            logger.warning('⚠️  No training images found; open-set detection is unavailable')
            return None

        try:
            model_stamp = self.model_path.stat().st_mtime_ns
            dataset_stamp = max(path.stat().st_mtime_ns for path in image_paths)
            if self.ood_profile_path.exists():
                with open(self.ood_profile_path, 'r', encoding='utf-8') as f:
                    cached = json.load(f)
                if (
                    cached.get('model_stamp') == model_stamp
                    and cached.get('dataset_stamp') == dataset_stamp
                    and cached.get('prototypes')
                    and all(cached.get(key) is not None for key in ('similarity_threshold', 'confidence_threshold', 'margin_threshold', 'entropy_threshold', 'domain_score_threshold'))
                ):
                    self._load_ood_thresholds(cached)
                    return cached

            valid_paths = [path for path in image_paths if path.parent.name in self.labels]
            features = []
            labels = []
            for start in range(0, len(valid_paths), 32):
                batch_paths = valid_paths[start:start + 32]
                batch = [self.preprocess_image(str(path))[0] for path in batch_paths]
                batch_features = self.feature_extractor.predict(np.asarray(batch), verbose=0)
                features.extend(batch_features)
                labels.extend(path.parent.name for path in batch_paths)

            feature_array = np.asarray(features, dtype=np.float32)
            feature_array /= np.maximum(np.linalg.norm(feature_array, axis=1, keepdims=True), 1e-8)
            prototypes = {}
            for label in self.labels:
                class_features = feature_array[np.asarray(labels) == label]
                if len(class_features):
                    cluster_count = min(5, max(2, len(class_features) // 25)) if len(class_features) >= 8 else 1
                    cluster_count = min(cluster_count, len(class_features))
                    if cluster_count > 1:
                        clusters = KMeans(n_clusters=cluster_count, random_state=42, n_init=10).fit(class_features)
                        class_prototypes = clusters.cluster_centers_
                    else:
                        class_prototypes = class_features.mean(axis=0, keepdims=True)
                    class_prototypes /= np.maximum(np.linalg.norm(class_prototypes, axis=1, keepdims=True), 1e-8)
                    prototypes[label] = class_prototypes.tolist()

            prototype_array = np.asarray([prototype for label in self.labels for prototype in prototypes.get(label, [])])
            known_similarities = np.max(feature_array @ prototype_array.T, axis=1)
            validation_mask = np.asarray([index % 5 == 0 for index in range(len(feature_array))])
            validation_similarities = known_similarities[validation_mask] if validation_mask.any() else known_similarities
            similarity_threshold = float(np.percentile(validation_similarities, 1))
            validation_predictions = self.model.predict(np.asarray([self.preprocess_image(str(path))[0] for path in valid_paths[::5]]), verbose=0)
            validation_confidences = np.max(validation_predictions, axis=1)
            sorted_validation = np.sort(validation_predictions, axis=1)[:, ::-1]
            validation_margins = sorted_validation[:, 0] - sorted_validation[:, 1]
            validation_entropies = -np.sum(validation_predictions * np.log(validation_predictions + 1e-10), axis=1) / np.log(len(self.labels))
            confidence_threshold = float(np.percentile(validation_confidences, 1))
            margin_threshold = float(np.percentile(validation_margins, 1))
            entropy_threshold = float(np.percentile(validation_entropies, 99))
            validation_similarity_scores = np.clip((validation_similarities - similarity_threshold) / max(1e-6, 1.0 - similarity_threshold), 0.0, 1.0)
            validation_confidence_scores = np.clip((validation_confidences - confidence_threshold) / max(1e-6, 1.0 - confidence_threshold), 0.0, 1.0)
            validation_margin_scores = np.clip((validation_margins - margin_threshold) / max(1e-6, 1.0 - margin_threshold), 0.0, 1.0)
            validation_entropy_scores = np.clip((entropy_threshold - validation_entropies) / max(1e-6, entropy_threshold), 0.0, 1.0)
            validation_domain_scores = 0.4 * validation_similarity_scores + 0.25 * validation_confidence_scores + 0.2 * validation_margin_scores + 0.15 * validation_entropy_scores
            profile = {
                'model_stamp': model_stamp,
                'dataset_stamp': dataset_stamp,
                'labels': self.labels,
                'prototypes': prototypes,
                'similarity_threshold': similarity_threshold,
                'confidence_threshold': confidence_threshold,
                'margin_threshold': margin_threshold,
                'entropy_threshold': entropy_threshold,
                'domain_score_threshold': float(np.percentile(validation_domain_scores, 1)),
            }
            self.ood_profile_path.parent.mkdir(parents=True, exist_ok=True)
            with open(self.ood_profile_path, 'w', encoding='utf-8') as f:
                json.dump(profile, f, ensure_ascii=False)
            self._load_ood_thresholds(profile)
            logger.info('✅ Open-set profile built (similarity threshold %.3f)', similarity_threshold)
            return profile
        except Exception as e:
            logger.warning('⚠️  Could not build open-set profile: %s', e)
            return None

    def _load_ood_thresholds(self, profile: Dict):
        self.ood_similarity_threshold = profile.get('similarity_threshold')
        self.ood_confidence_threshold = profile.get('confidence_threshold')
        self.ood_margin_threshold = profile.get('margin_threshold')
        self.ood_entropy_threshold = profile.get('entropy_threshold')
        self.ood_domain_score_threshold = profile.get('domain_score_threshold')

    def assess_domain(self, image_path: str, predictions: Optional[np.ndarray] = None, query_features: Optional[np.ndarray] = None) -> Dict:
        """Validate domain with nearest class prototype, then optional classifier consistency."""
        if self.ood_profile is None:
            self.ood_profile = self.build_ood_profile()
        if not self.ood_profile or self.feature_extractor is None or not self.ood_profile.get('prototypes'):
            return {'is_songket': False, 'similarity': 0.0, 'available': False}

        query_features = query_features if query_features is not None else self.extract_features(image_path)
        if query_features is None:
            return {'is_songket': False, 'similarity': 0.0, 'available': False}
        query_features = query_features / max(np.linalg.norm(query_features), 1e-8)
        prototype_labels = [label for label in self.labels for _ in self.ood_profile['prototypes'].get(label, [])]
        prototype_array = np.asarray([prototype for label in self.labels for prototype in self.ood_profile['prototypes'].get(label, [])])
        similarities = prototype_array @ query_features
        best_index = int(np.argmax(similarities)) if len(similarities) else -1
        similarity = float(similarities[best_index]) if best_index >= 0 else 0.0
        nearest_label = prototype_labels[best_index] if best_index >= 0 else None
        result = {
            'is_songket': False,
            'similarity': similarity,
            'similarity_threshold': self.ood_similarity_threshold,
            'nearest_prototype_label': nearest_label,
            'available': True,
        }
        if predictions is None:
            result['is_songket'] = similarity >= float(self.ood_similarity_threshold)
            return result

        sorted_probs = np.sort(predictions[0])[::-1]
        margin = float(sorted_probs[0] - sorted_probs[1]) if len(sorted_probs) > 1 else 1.0
        entropy = float(-np.sum(predictions[0] * np.log(predictions[0] + 1e-10)) / np.log(len(predictions[0]))) if len(predictions[0]) > 1 else 0.0
        predicted_label = self.labels[int(np.argmax(predictions[0]))] if self.labels else None
        class_similarity = float(np.max([prototype_array[index] @ query_features for index, label in enumerate(prototype_labels) if label == predicted_label], initial=-1.0))
        max_confidence = float(sorted_probs[0])
        similarity_score = np.clip((similarity - float(self.ood_similarity_threshold)) / max(1e-6, 1.0 - float(self.ood_similarity_threshold)), 0.0, 1.0)
        confidence_score = np.clip((max_confidence - float(self.ood_confidence_threshold)) / max(1e-6, 1.0 - float(self.ood_confidence_threshold)), 0.0, 1.0)
        margin_score = np.clip((margin - float(self.ood_margin_threshold)) / max(1e-6, 1.0 - float(self.ood_margin_threshold)), 0.0, 1.0)
        entropy_score = np.clip((float(self.ood_entropy_threshold) - entropy) / max(1e-6, float(self.ood_entropy_threshold)), 0.0, 1.0)
        domain_score = float(0.4 * similarity_score + 0.25 * confidence_score + 0.2 * margin_score + 0.15 * entropy_score)
        result.update({
            'is_songket': bool(
                similarity >= float(self.ood_similarity_threshold)
                and class_similarity >= float(self.ood_similarity_threshold)
                and max_confidence >= float(self.ood_confidence_threshold)
                and margin >= float(self.ood_margin_threshold)
                and entropy <= float(self.ood_entropy_threshold)
                and domain_score >= float(self.ood_domain_score_threshold)
                and (nearest_label == predicted_label or class_similarity >= float(self.ood_similarity_threshold) + 0.08)
            ),
            'class_similarity': class_similarity,
            'confidence': max_confidence,
            'confidence_threshold': self.ood_confidence_threshold,
            'margin': margin,
            'margin_threshold': self.ood_margin_threshold,
            'entropy': entropy,
            'entropy_threshold': self.ood_entropy_threshold,
            'domain_score': domain_score,
            'predicted_label': predicted_label,
        })
        return result

    def log_ood_debug(self, ood_status: str, ood_reason: str, predicted_label: Optional[str], confidence: Optional[float], domain_info: Dict):
        if not self.enable_ood_debug:
            return
        summary = {
            'predicted_label': predicted_label,
            'confidence': confidence,
            'similarity': domain_info.get('similarity'),
            'class_similarity': domain_info.get('class_similarity'),
            'domain_score': domain_info.get('domain_score'),
            'ood_status': ood_status,
            'ood_reason': ood_reason,
        }
        logger.info('========== OOD DEBUG ==========%s==================================', json.dumps(summary, ensure_ascii=False))

    def extract_features(self, image_path: str) -> Optional[np.ndarray]:
        """Extract feature vector for similarity matching."""
        if self.feature_extractor is None:
            return None

        img_batch = self.preprocess_image(image_path)
        if img_batch is None:
            return None

        try:
            features = self.feature_extractor.predict(img_batch, verbose=0)
            return features.flatten()
        except Exception as e:
            logger.error(f"❌ Error extracting features: {e}")
            return None

    def find_similar_patterns(self, query_features: np.ndarray, top_k: int = 5) -> List[Dict]:
        """Find similar batik patterns using feature similarity."""
        if query_features is None:
            return []

        try:
            similarities = cosine_similarity([query_features], self.reference_features)[0]
            top_indices = np.argsort(similarities)[::-1][:top_k]

            similar_patterns = []
            for idx in top_indices:
                if idx < len(self.labels):
                    similar_patterns.append({
                        'pattern': self.labels[idx],
                        'similarity': float(similarities[idx]),
                        'rank': len(similar_patterns) + 1
                    })
            return similar_patterns
        except Exception as e:
            logger.error(f"❌ Error finding similar patterns: {e}")
            return []

    def calculate_realistic_confidence(self, predictions: np.ndarray) -> Dict:
        """Calculate realistic confidence with uncertainty analysis"""
        if len(predictions) == 0:
            return {'confidence': 0.0, 'uncertainty': 1.0, 'quality': 'unknown'}

        # Get top predictions
        sorted_indices = np.argsort(predictions[0])[::-1]
        top_probs = predictions[0][sorted_indices[:3]]

        # Primary confidence
        primary_confidence = float(top_probs[0])

        # Uncertainty calculation (entropy-like)
        if len(top_probs) > 1:
            # Normalize probabilities
            normalized_probs = top_probs / np.sum(top_probs)
            # Calculate entropy
            entropy = -np.sum(normalized_probs * np.log(normalized_probs + 1e-10))
            # Normalize entropy to 0-1 scale
            max_entropy = np.log(len(top_probs))
            uncertainty = entropy / max_entropy if max_entropy > 0 else 0
        else:
            uncertainty = 0.0

        # Confidence quality assessment
        if primary_confidence >= self.high_confidence_threshold and uncertainty < 0.3:
            quality = 'high'
        elif primary_confidence >= self.medium_confidence_threshold and uncertainty < 0.5:
            quality = 'medium'
        elif primary_confidence >= self.low_confidence_threshold:
            quality = 'low'
        else:
            quality = 'very_low'

        # Apply confidence calibration (reduce overconfidence)
        calibrated_confidence = self.calibrate_confidence(primary_confidence, uncertainty)

        return {
            'confidence': calibrated_confidence,
            'uncertainty': float(uncertainty),
            'quality': quality,
            'raw_confidence': primary_confidence
        }

    def calibrate_confidence(self, confidence: float, uncertainty: float) -> float:
        """Calibrate confidence to be more realistic"""
        # Reduce overconfidence for uncertain predictions
        if uncertainty > 0.5:
            # Apply stronger calibration for high uncertainty
            calibration_factor = 1 - (uncertainty - 0.5) * 0.5
            calibrated = confidence * calibration_factor
        elif uncertainty > 0.3:
            # Moderate calibration
            calibrated = confidence * 0.9
        else:
            # Slight calibration for confident predictions
            calibrated = confidence * 0.95

        return max(0.0, min(1.0, calibrated))

    def generate_prediction_message(self, confidence_info: Dict, top_predictions: List[Dict]) -> str:
        """Generate human-readable prediction message"""
        quality = confidence_info['quality']
        confidence = confidence_info['confidence']

        if quality == 'high':
            message = f"Saya yakin {confidence:.1%} ini adalah {top_predictions[0]['label']}"
        elif quality == 'medium':
            message = f"Saya rasa {confidence:.1%} ini adalah {top_predictions[0]['label']}"
        elif quality == 'low':
            message = f"Tidak yakin {confidence:.1%}, tapi kemungkinan ini adalah {top_predictions[0]['label']}"
            if len(top_predictions) > 1:
                alternatives = [f"{p['label']} ({p['confidence']:.1%})" for p in top_predictions[1:3]]
                message += f" Mungkin juga: {', '.join(alternatives)}"
        else:
            message = f"Pola tidak dikenali dengan baik {confidence:.1%}, tapi mirip dengan {top_predictions[0]['label']}"
            if len(top_predictions) > 1:
                alternatives = [f"{p['label']} ({p['confidence']:.1%})" for p in top_predictions[:3]]
                message += f" Pola serupa: {', '.join(alternatives)}"

        return message

    def predict_image(self, image_path: str) -> Dict:
        """Advanced image prediction with Google Lens-style features"""
        if self.model is None:
            return {
                'error': 'Model not loaded'
            }

        quality_info = self.validate_image_quality(image_path)
        if not quality_info['valid']:
            return {
                'is_songket': False,
                'status': 'rejected',
                'validation_status': 'rejected',
                'label': None,
                'prediction': None,
                'prediction_label': None,
                'confidence': 0.0,
                'confidence_score': 0.0,
                'message': quality_info['message'],
                'top_predictions': [],
                'similar_patterns': [],
                'motif': None,
                'show_heatmap': False,
                'heatmap_url': None,
                'metadata': {'quality': quality_info},
            }

        # Preprocess image
        img_batch = self.preprocess_image(image_path)
        if img_batch is None:
            return {
                'error': 'Could not process image'
            }

        try:
            if self.ood_profile is None:
                self.ood_profile = self.build_ood_profile()
            query_features = self.feature_extractor.predict(img_batch, verbose=0).flatten() if self.feature_extractor is not None else None
            preliminary_domain = self.assess_domain(image_path, query_features=query_features)
            if not preliminary_domain['is_songket']:
                debug_domain = preliminary_domain
                debug_predictions = None
                debug_label = None
                debug_confidence = None
                if self.enable_ood_debug:
                    debug_predictions = self.model.predict(img_batch, verbose=0)
                    debug_domain = self.assess_domain(image_path, debug_predictions, query_features)
                    debug_label = self.labels[int(np.argmax(debug_predictions[0]))] if self.labels else None
                    debug_confidence = float(np.max(debug_predictions[0]))
                failed_checks = ['similarity'] if preliminary_domain.get('similarity', 0) < float(self.ood_similarity_threshold) else []
                self.log_ood_debug('rejected', ', '.join(failed_checks) or 'pre_classifier_domain_check', debug_label, debug_confidence, debug_domain)
                result = {
                    'is_songket': False,
                    'status': 'rejected',
                    'validation_status': 'rejected',
                    'label': None,
                    'prediction': None,
                    'prediction_label': None,
                    'confidence': 0.0,
                    'confidence_score': 0.0,
                    'message': 'Gambar tidak sesuai dengan domain Songket Palembang yang dipelajari model.',
                    'top_predictions': [],
                    'similar_patterns': [],
                    'motif': None,
                    'show_heatmap': False,
                    'heatmap_url': None,
                    'metadata': {
                        'model_version': 'EfficientNetB3_Advanced',
                        'image_size': self.image_size,
                        'num_classes': len(self.labels),
                        'quality': quality_info,
                        'ood': preliminary_domain,
                    },
                }
                self.log_prediction(result, image_path)
                logger.info('========== ML RESPONSE ==========%s==================================', json.dumps(result, ensure_ascii=False))
                return result

            # Get model predictions
            predictions = self.model.predict(img_batch, verbose=0)

            # Get top 5 predictions
            top_k = min(5, len(self.labels))
            top_indices = np.argsort(predictions[0])[::-1][:top_k]

            top_predictions = []
            for i, idx in enumerate(top_indices):
                top_predictions.append({
                    'label': self.labels[idx] if idx < len(self.labels) else f'Class_{idx}',
                    'confidence': float(predictions[0][idx]),
                    'rank': i + 1
                })

            # Calculate realistic confidence
            confidence_info = self.calculate_realistic_confidence(predictions)

            domain_info = self.assess_domain(image_path, predictions, query_features)
            if not domain_info['is_songket']:
                result = {
                    'is_songket': False,
                    'status': 'rejected',
                    'validation_status': 'rejected',
                    'label': None,
                    'prediction': None,
                    'prediction_label': None,
                    'confidence': 0.0,
                    'confidence_score': 0.0,
                    'message': 'Gambar bukan Songket Palembang atau berada di luar domain dataset.',
                    'top_predictions': [],
                    'similar_patterns': [],
                    'motif': None,
                    'show_heatmap': False,
                    'metadata': {
                        'model_version': 'EfficientNetB3_Advanced',
                        'image_size': self.image_size,
                        'num_classes': len(self.labels),
                        'quality': quality_info,
                        'ood': domain_info,
                    },
                }
                self.log_prediction(result, image_path)
                logger.info('========== ML RESPONSE ==========%s==================================', json.dumps(result, ensure_ascii=False))
                return result

            # Generate prediction message
            message = self.generate_prediction_message(confidence_info, top_predictions)

            similar_patterns = []
            if self.enable_similarity:
                query_features = self.extract_features(image_path)
                similar_patterns = self.find_similar_patterns(query_features, top_k=3)

            # Build comprehensive result
            result = {
                'is_songket': True,
                'status': 'accepted',
                'validation_status': 'accepted',
                'label': top_predictions[0]['label'],
                'confidence': confidence_info['confidence'],
                'quality': confidence_info['quality'],
                'uncertainty': confidence_info['uncertainty'],
                'message': message,
                'top_predictions': top_predictions,
                'similar_patterns': similar_patterns,
                'metadata': {
                    'model_version': 'EfficientNetB3_Advanced',
                    'image_size': self.image_size,
                    'num_classes': len(self.labels),
                    'confidence_thresholds': {
                        'high': self.high_confidence_threshold,
                        'medium': self.medium_confidence_threshold,
                        'low': self.low_confidence_threshold
                    },
                    'similarity_enabled': self.enable_similarity
                    , 'ood': domain_info
                }
            }

            # Log prediction for analytics
            self.log_prediction(result, image_path)
            logger.info('========== ML RESPONSE ==========%s==================================', json.dumps(result, ensure_ascii=False))

            return result

        except Exception as e:
            logger.error(f"❌ Prediction error: {e}")
            return {
                'error': str(e)
            }

    def log_prediction(self, result: Dict, image_path: str):
        """Log prediction for analytics"""
        try:
            log_entry = {
                'timestamp': str(np.datetime64('now')),
                'image_path': str(image_path),
                'prediction': result.get('label', 'Unknown'),
                'confidence': result.get('confidence', 0.0),
                'quality': result.get('quality', 'unknown'),
                'uncertainty': result.get('uncertainty', 0.0),
                'top_predictions': result.get('top_predictions', [])
            }

            # Save to predictions log in a consistent location
            log_file = Path('models/prediction_log.jsonl')
            log_file.parent.mkdir(exist_ok=True)

            with open(log_file, 'a', encoding='utf-8') as f:
                json.dump(log_entry, f, ensure_ascii=False)
                f.write('\n')

        except Exception as e:
            logger.warning(f"⚠️  Could not log prediction: {e}")

    def get_prediction_analytics(self, limit: int = 1000) -> Dict:
        """Get prediction analytics from logs"""
        try:
            log_file = Path('models/prediction_log.jsonl')
            if not log_file.exists():
                log_file = Path('prediction_log.jsonl')

            if not log_file.exists():
                return {
                    'total_predictions': 0,
                    'average_confidence': 0.0,
                    'confidence_std': 0.0,
                    'quality_distribution': {},
                    'label_distribution': {},
                    'confidence_histogram': []
                }

            predictions = []
            with open(log_file, 'r', encoding='utf-8') as f:
                for line in f:
                    if line.strip():
                        predictions.append(json.loads(line))

            # Limit to recent predictions
            predictions = predictions[-limit:]

            # Calculate analytics
            total_predictions = len(predictions)
            confidence_scores = [p['confidence'] for p in predictions]
            quality_counts = {}
            label_counts = {}

            for p in predictions:
                quality = p.get('quality', 'unknown')
                label = p.get('label', 'Unknown')

                quality_counts[quality] = quality_counts.get(quality, 0) + 1
                label_counts[label] = label_counts.get(label, 0) + 1

            analytics = {
                'total_predictions': total_predictions,
                'average_confidence': float(np.mean(confidence_scores)) if confidence_scores else 0.0,
                'confidence_std': float(np.std(confidence_scores)) if confidence_scores else 0.0,
                'quality_distribution': quality_counts,
                'label_distribution': label_counts,
                'confidence_histogram': np.histogram(confidence_scores, bins=10, range=(0, 1))[0].tolist() if confidence_scores else []
            }

            return analytics

        except Exception as e:
            logger.error(f"❌ Error getting analytics: {e}")
            return {'error': str(e)}

# Global inference instance
inference_engine = None

def get_inference_engine():
    """Get or create inference engine singleton"""
    global inference_engine
    if inference_engine is None:
        inference_engine = AdvancedBatikInference()
    return inference_engine

def predict_batik_image(image_path: str) -> Dict:
    """Convenience function for batik prediction"""
    engine = get_inference_engine()
    return engine.predict_image(image_path)

if __name__ == '__main__':
    # Test inference
    engine = AdvancedBatikInference()

    # Test with sample image if available
    test_image = 'data/train/Batik Papua/1778738529522-6e3a86f5-a783-419d-b6c3-7cf899b55657.jpg'
    if os.path.exists(test_image):
        result = engine.predict_image(test_image)
        print("🧪 Test Prediction Result:")
        print(json.dumps(result, indent=2, ensure_ascii=False))
    else:
        print("⚠️  No test image found")

    # Show analytics
    analytics = engine.get_prediction_analytics()
    print("\n📊 Prediction Analytics:")
    print(json.dumps(analytics, indent=2, ensure_ascii=False))
