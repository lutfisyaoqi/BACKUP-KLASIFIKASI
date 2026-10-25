const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const os = require('os');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const supabase = require('../services/supabaseClient');
const { sendToMlService, generateHeatmap } = require('../services/mlService');
const { authenticateToken } = require('../middleware/authMiddleware');
const { authorizeAdmin } = require('../middleware/adminMiddleware');

const router = express.Router();
const isDev = process.env.NODE_ENV !== 'production';

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads'),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${uuidv4()}${path.extname(file.originalname)}`),
});
const upload = multer({ storage });

const normalizeMotifKey = (value) => {
  if (!value) return '';
  return value.toString().trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
};

const buildMotifCandidates = (label) => {
  const normalized = normalizeMotifKey(label);
  const withoutPrefix = normalized.replace(/^songket\s+/, '');
  return Array.from(new Set([
    label?.toString().trim(),
    normalized,
    withoutPrefix,
    `songket ${withoutPrefix}`,
    withoutPrefix.replace(/\s+/g, '-'),
    `songket-${withoutPrefix.replace(/\s+/g, '-')}`,
  ].filter(Boolean)));
};

const motifKey = (value) => normalizeMotifKey(value).replace(/^songket\s+/, '');

const matchesMotif = (record, label) => {
  const target = motifKey(label);
  return [record?.name, record?.label, record?.slug].some((value) => motifKey(value) === target);
};

const toMotifMetadata = (record, source) => {
  if (!record) return null;
  return {
    ...record,
    description: record.description || record.gallery_description || null,
    image: record.image || record.thumbnail || record.image_url || null,
    characteristics: record.characteristics || record.characteristic || record.characteristics_id || null,
    gallery_description: record.gallery_description || null,
    source,
  };
};

async function findMotifMetadata(label) {
  let explorerRecord = null;
  try {
    const { data: explorerRecords, error: explorerError } = await supabase.from('explorer_songkets').select('*');
    if (!explorerError) {
      explorerRecord = (explorerRecords || []).find((record) => matchesMotif(record, label)) || null;
    }
  } catch (error) {
    if (isDev) console.warn('[Prediction] Explorer metadata lookup skipped:', error.message || error);
  }

  try {
    const { data: datasetRecords, error: datasetError } = await supabase.from('datasets').select('*').order('created_at', { ascending: false });
    if (!datasetError) {
      const datasetRecord = (datasetRecords || []).find((record) => matchesMotif(record, label));
      if (datasetRecord) {
        if (!explorerRecord) return toMotifMetadata(datasetRecord, 'datasets');
        const merged = { ...datasetRecord };
        ['name', 'category', 'origin', 'usage', 'history', 'philosophy', 'characteristic', 'gallery_description', 'thumbnail'].forEach((field) => {
          if (explorerRecord[field] !== null && explorerRecord[field] !== undefined && explorerRecord[field] !== '') merged[field] = explorerRecord[field];
        });
        return toMotifMetadata(merged, 'explorer_songkets');
      }
    }
  } catch (error) {
    if (isDev) console.warn('[Prediction] Dataset metadata lookup skipped:', error.message || error);
  }

  return explorerRecord ? toMotifMetadata(explorerRecord, 'explorer_songkets') : null;
}

async function fetchDatasetGallery(label) {
  try {
    const { data, error } = await supabase.from('datasets').select('image_url,name,label,created_at').order('created_at', { ascending: false });
    if (error) return [];
    const seen = new Set();
    return (data || [])
      .filter((record) => matchesMotif(record, label) && record.image_url && !seen.has(record.image_url) && seen.add(record.image_url))
      .slice(0, 20)
      .map((record) => record.image_url);
  } catch (error) {
    if (isDev) console.warn('[Prediction] Dataset gallery lookup skipped:', error.message || error);
    return [];
  }
}

async function findRegisteredDatasetMotif(label) {
  try {
    const { data, error } = await supabase.from('datasets').select('*').order('created_at', { ascending: false });
    if (error) return null;
    return (data || []).find((record) => matchesMotif(record, label)) || null;
  } catch (error) {
    if (isDev) console.warn('[Prediction] Dataset registration lookup skipped:', error.message || error);
    return null;
  }
}

// PUBLIC: User bisa klasifikasi gambar tanpa login
router.post('/', upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Gambar batik harus diunggah.' });
    }

    const imageUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
    if (isDev) console.log(`[Prediction] Processing image: ${req.file.filename}`);
    
    const mlResponse = await sendToMlService(req.file.path);
    if (isDev) console.log(`[Prediction] ML Response:`, mlResponse);
    console.log('========== BACKEND RESPONSE FROM ML (RAW) ==========', JSON.stringify(mlResponse), '==================================');

    // If ML service reports an error, propagate
    if (mlResponse && mlResponse.error) {
      console.error('[Prediction] ML Service error:', mlResponse.error);
      return res.status(500).json({ message: 'ML Service error', detail: mlResponse.error });
    }

    if (mlResponse?.is_songket === false || mlResponse?.status === 'rejected') {
      return res.json({
        image_url: imageUrl,
        is_songket: false,
        status: 'rejected',
        validation_status: 'rejected',
        prediction: null,
        label: null,
        prediction_label: null,
        confidence: 0,
        confidence_score: 0,
        confidence_score_pct: 0,
        top_predictions: [],
        motif: null,
        show_heatmap: false,
        heatmap_url: null,
        message: mlResponse.message || 'Gambar bukan Songket Palembang atau berada di luar domain dataset.',
      });
    }

    const normalizedLabel = mlResponse?.label || mlResponse?.prediction_label || mlResponse?.prediction || (mlResponse?.result && mlResponse.result.label);
    let normalizedConfidence = mlResponse?.confidence ?? mlResponse?.confidence_score ?? (mlResponse?.confidence_score_pct != null ? Number(mlResponse.confidence_score_pct) / 100 : undefined);
    if (typeof normalizedConfidence === 'string') {
      normalizedConfidence = parseFloat(normalizedConfidence);
    }

    if (!normalizedLabel || normalizedConfidence === undefined || normalizedConfidence === null || Number.isNaN(normalizedConfidence)) {
      console.error('[Prediction] Invalid ML response:', mlResponse);
      return res.status(500).json({
        message: 'ML Service mengembalikan data tidak valid.',
        received: mlResponse,
      });
    }

    const lowConfidenceWarning = parseFloat(process.env.LOW_CONFIDENCE_WARNING || '0.35');
    const lowConfidence = normalizedConfidence < lowConfidenceWarning;

    function canonicalizeLabel(raw) {
      if (!raw) return '';
      let s = raw.toString().trim();
      // remove surrounding quotes
      s = s.replace(/^"|"$/g, '');
      // collapse whitespace
      s = s.replace(/\s+/g, ' ').trim();
      const lower = s.toLowerCase();
      // ensure 'Songket' prefix
      let words = lower.split(' ');
      if (words[0] !== 'songket') {
        words = ['songket', ...words];
      }
      // Title case each word
      const titled = words.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      return titled;
    }

    const canonicalLabel = canonicalizeLabel(normalizedLabel);
    const registeredDatasetMotif = await findRegisteredDatasetMotif(canonicalLabel);
    const motifRegistered = Boolean(registeredDatasetMotif);
    const motif = await findMotifMetadata(canonicalLabel);
    const datasetGallery = await fetchDatasetGallery(canonicalLabel);
    const motifPayload = motif ? { ...motif, gallery: datasetGallery } : (datasetGallery.length ? { name: canonicalLabel, gallery: datasetGallery, source: 'datasets' } : null);
    const validationStatus = !motifRegistered ? 'unregistered' : lowConfidence ? 'low_confidence' : 'accepted';
    const validationMessage = !motifRegistered
      ? 'Motif Songket tidak terdaftar dalam dataset sistem.'
      : lowConfidence
        ? 'Motif tidak dikenali.'
        : null;
    const validationSubtext = !motifRegistered
      ? 'Sistem hanya mengenali motif yang telah terdaftar pada dataset.'
      : lowConfidence
        ? 'Gambar yang diunggah belum dapat diidentifikasi sebagai salah satu motif Songket yang terdaftar.'
        : null;

    const prediction = {
      image_url: imageUrl,
      prediction_label: canonicalLabel,
      confidence_score: normalizedConfidence,
      created_at: new Date().toISOString(),
    };

    const responsePayload = {
      ...prediction,
      is_songket: true,
      status: 'accepted',
      prediction: validationStatus === 'accepted' ? canonicalLabel : null,
      label: validationStatus === 'accepted' ? canonicalLabel : null,
      prediction_label: validationStatus === 'accepted' ? canonicalLabel : null,
      confidence: normalizedConfidence,
      low_confidence: lowConfidence,
      warning_message: lowConfidence ? 'Confidence rendah — hasil mungkin kurang pasti.' : null,
      motif_registered: motifRegistered,
      validation_status: validationStatus,
      validation_message: validationMessage,
      validation_subtext: validationSubtext,
      model_version:
        mlResponse.model_version ||
        mlResponse.modelVersion ||
        mlResponse.metadata?.model_version ||
        mlResponse.metadata?.modelVersion ||
        'v2.0',
      top_predictions:
        mlResponse.top_predictions ||
        mlResponse.topPredictions ||
        mlResponse.metadata?.top_predictions ||
        mlResponse.metadata?.topPredictions ||
        [],
      motif: motifPayload,
      confidence_score_pct: normalizedConfidence != null ? normalizedConfidence * 100 : undefined,
    };

    // Attempt to generate Grad-CAM/heatmap if prediction is sufficiently confident
    try {
      const heatmapResult = await generateHeatmap(req.file.path);
      if (heatmapResult) {
        responsePayload.show_heatmap = heatmapResult.show_heatmap || false;
        responsePayload.heatmap_url = heatmapResult.heatmap_url || heatmapResult.heatmapUrl || null;
      }
    } catch (hErr) {
      console.warn('[Prediction] Heatmap generation skipped:', hErr.message || hErr);
      responsePayload.show_heatmap = false;
    }

    if (isDev) console.log(`[Prediction] Saving to DB:`, prediction);
    const { error } = await supabase.from('batik_predictions').insert([prediction]);

    if (error) {
      if (isDev) console.error('[Prediction] DB Error:', error);
      responsePayload.db_error = error.message || 'Gagal menyimpan hasil klasifikasi.';
    }

    if (isDev) console.log(`[Prediction] Success: ${prediction.prediction_label} (${prediction.confidence_score})`);
    res.json(responsePayload);
  } catch (error) {
    console.error('[Prediction] Route error:', error.message);
    next(error);
  }
});

function resolveUploadPath(imageUrl) {
  try {
    const url = new URL(imageUrl, 'http://localhost');
    if (url.pathname.startsWith('/uploads/')) {
      return path.join(process.cwd(), url.pathname);
    }
  } catch (err) {
    return null;
  }
  return null;
}

async function downloadRemoteImage(imageUrl) {
  const fileName = path.basename(new URL(imageUrl).pathname) || `heatmap-${uuidv4()}.jpg`;
  const tempPath = path.join(os.tmpdir(), `${uuidv4()}-${fileName}`);
  const response = await axios.get(imageUrl, { responseType: 'stream', timeout: 60000 });

  await new Promise((resolve, reject) => {
    const writer = fs.createWriteStream(tempPath);
    response.data.pipe(writer);
    writer.on('finish', resolve);
    writer.on('error', reject);
  });

  return tempPath;
}

router.post('/heatmap', async (req, res, next) => {
  try {
    const { image_url: imageUrl } = req.body;

    if (!imageUrl) {
      return res.status(400).json({ message: 'Parameter image_url diperlukan.' });
    }

    let imagePath = resolveUploadPath(imageUrl);
    let tempFile = null;

    if (!imagePath || !fs.existsSync(imagePath)) {
      tempFile = await downloadRemoteImage(imageUrl);
      imagePath = tempFile;
    }

    const heatmapResponse = await generateHeatmap(imagePath);

    if (tempFile) {
      fs.unlink(tempFile, () => {});
    }

    res.json(heatmapResponse);
  } catch (error) {
    console.error('[Prediction Heatmap] Route error:', error.message);
    next(error);
  }
});

// ADMIN: Get riwayat klasifikasi semua
router.get('/history', async (req, res, next) => {
  try {
    if (isDev) console.log('[History] Fetching predictions from DB...');
    
    const { data, error } = await supabase
      .from('batik_predictions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      console.error('[History] Supabase error:', error);
      throw error;
    }

    // Filter out invalid records (missing required fields)
    const validPredictions = (data || []).filter(item => {
      return item && item.prediction_label && item.confidence_score !== null && item.confidence_score !== undefined;
    });

    console.log(`[History] Found ${data?.length || 0} records, ${validPredictions.length} valid`);
    res.json(validPredictions);
  } catch (error) {
    console.error('[History] Route error:', error.message);
    res.status(500).json({ message: 'Gagal mengambil riwayat', error: error.message });
  }
});

module.exports = router;
