import React, { useState } from 'react';
import { ExternalLink, Download, Copy, CheckCircle2 } from 'lucide-react';
import SongketCultureDetail from './SongketCultureDetail';
import ServiceErrorCard from './ServiceErrorCard';
import {
  resolveConfidenceScore,
  formatConfidencePercent,
  getConfidenceLabel,
  getConfidenceBadgeClasses,
  getConfidenceProgressClasses,
  getConfidenceStatusIcon,
} from '../utils/confidence';

const safeBase64Encode = (value) => {
  const bytes = new TextEncoder().encode(value);
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary);
};

const getShareableResultUrl = (result, payload) => {
  const encoded = encodeURIComponent(safeBase64Encode(JSON.stringify(payload)));
  return `${window.location.origin}/result?payload=${encoded}`;
};

const ActionButton = ({ icon: Icon, label, onClick, variant = 'primary', disabled = false }) => {
  const variants = {
    primary: 'bg-gradient-to-r from-songket-gold to-songket-hover text-songket-text-primary dark:from-songket-gold dark:to-songket-hover dark:text-songket-text-primary hover:from-songket-hover hover:to-songket-gold shadow-md hover:shadow-lg dark:shadow-md dark:hover:shadow-lg',
    secondary: 'bg-songket-cream dark:bg-slate-700 text-songket-text-primary dark:text-songket-text-primary hover:bg-songket-hover dark:hover:bg-slate-600 border border-songket-border dark:border-slate-600',
    outline: 'border-2 border-songket-gold text-songket-gold hover:bg-songket-gold/10 dark:border-songket-gold dark:text-songket-gold dark:hover:bg-songket-gold/5',
  };

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl sm:rounded-2xl font-semibold text-sm sm:text-base transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed hover:translate-y-[-2px] ${variants[variant]} min-h-[44px] touch-manipulation`}
    >
      <Icon className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2} />
      <span>{label}</span>
    </button>
  );
};

const Toast = ({ message, show, type = 'success' }) => {
  if (!show) return null;
  const bgColor = type === 'success' ? 'bg-songket-success dark:bg-songket-success' : type === 'error' ? 'bg-songket-error dark:bg-songket-error' : 'bg-songket-gold dark:bg-songket-gold';
  const textColor = 'text-white dark:text-white';
  return (
    <div className={`fixed bottom-4 sm:bottom-6 right-4 sm:right-6 ${bgColor} ${textColor} px-4 sm:px-6 py-3 sm:py-4 rounded-xl sm:rounded-2xl shadow-lg flex items-center gap-2 animate-slideUp z-40`}>
      <CheckCircle2 className="w-5 h-5" />
      <span className="text-sm sm:text-base font-semibold">{message}</span>
    </div>
  );
};

export default function PredictionResult({ result }) {
  const [modalSrc, setModalSrc] = useState(null);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  if (!result) {
    return null;
  }

  if (result.is_songket === false || result.status === 'rejected' || result.validation_status === 'rejected') {
    return (
      <div className="w-full card-shell surface p-6 sm:p-8 shadow-lg animate-slideUp">
        <div className="flex items-start gap-3">
          <span className="text-2xl" aria-hidden="true">⚠️</span>
          <div>
            <h3 className="text-2xl font-semibold text-songket-text-primary dark:text-songket-text-primary">Gambar Tidak Sesuai</h3>
            <p className="mt-3 text-sm leading-7 text-songket-text-secondary dark:text-songket-text-secondary">
              Gambar yang Anda unggah tidak terdeteksi sebagai Songket Palembang yang sesuai dengan dataset.
            </p>
            <p className="mt-1 text-sm leading-7 text-songket-text-secondary dark:text-songket-text-secondary">Silakan unggah gambar Songket Palembang.</p>
          </div>
        </div>
      </div>
    );
  }

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
  };

  const score = resolveConfidenceScore(result);
  const confidence = formatConfidencePercent(score);
  const confidencePercent = score != null ? (score * 100).toFixed(2) : '0';
  const isHighConfidence = score != null && score >= 0.8;
  const isMediumConfidence = score != null && score >= 0.6;
  const modelVersion = result.model_version || result.modelVersion || 'v2.0';
  const inferenceTime = result.inference_time ?? result.prediction_time ?? result.latency ?? null;
  const imageUrl = result.image_url || result.image || result.image_path || null;
  const gradcamUrl = result.heatmap_url || result.heatmapUrl || result.gradcam_image || result.gradcamImage || null;
  const displayImageUrl = gradcamUrl || imageUrl;

  const serviceError = result && (result._raw && result._raw.error) || (result.message && /failed|gagal|error|timeout/i.test(String(result.message)));

  const confidenceBadgeColor = getConfidenceBadgeClasses(score);
  const validationStatus = result.validation_status || (result.motif_registered === true ? 'valid' : 'unregistered');
  const isValidated = result.is_songket === true && (validationStatus === 'accepted' || validationStatus === 'valid');
  const validationMessage = result.validation_message || (validationStatus === 'low_confidence' ? 'Motif tidak dikenali.' : 'Motif Songket tidak terdaftar dalam dataset sistem.');
  const validationSubtext = result.validation_subtext || (validationStatus === 'low_confidence' ? 'Gambar yang diunggah belum dapat diidentifikasi sebagai salah satu motif Songket yang terdaftar.' : 'Sistem hanya mengenali motif yang telah terdaftar pada dataset.');

  // Action handlers
  const handleOpenImage = () => {
    if (displayImageUrl) {
      setModalSrc(displayImageUrl);
    }
  };

  const handleDownloadImage = async () => {
    const imageUrl = result.image_url || result.image || result.image_path;
    if (!imageUrl) {
      showToast('Gambar tidak tersedia untuk diunduh', 'error');
      return;
    }

    try {
      const response = await fetch(imageUrl, { mode: 'cors' });
      if (!response.ok) {
        throw new Error('Gagal mengunduh gambar');
      }

      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      const fileExt = imageUrl.split('.').pop().split('?')[0] || 'jpg';
      link.download = `songket-${result.prediction_label}-${Date.now()}.${fileExt}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);
      showToast('Gambar berhasil diunduh', 'success');
    } catch (error) {
      console.error('Download error:', error);
      showToast('Gagal mengunduh gambar', 'error');
    }
  };

  const handleCopyLink = async () => {
    try {
      // Validasi image_url tersedia
      const imageUrl = result.image_url || result.image || result.image_path;
      
      if (!imageUrl) {
        showToast('Gambar tidak tersedia untuk dibagikan', 'error');
        return;
      }

      // Struktur payload yang akan di-share
      const payload = {
        prediction_label: result.prediction_label || 'Tidak Terdeteksi',
        confidence_score: score,
        model_version: modelVersion,
        image_url: imageUrl,
        top_predictions: result.top_predictions || [],
        motif: result.motif || null,
        created_at: result.created_at || new Date().toISOString(),
      };
      
      // Generate share URL
      const shareUrl = getShareableResultUrl(result, payload);

      // ONLY copy the URL, nothing else
      await navigator.clipboard.writeText(shareUrl);
      showToast('Link hasil berhasil disalin ke clipboard! 📋', 'success');
    } catch (err) {
      console.error('Copy error:', err);
      showToast('Gagal menyalin link', 'error');
    }
  };

  return (
    <div className="w-full space-y-4 sm:space-y-5 animate-slideUp">
      {serviceError && (
        <ServiceErrorCard
          title="Kesalahan Layanan"
          message={result.message || (result._raw && JSON.stringify(result._raw)) || 'Terjadi kesalahan saat memproses permintaan.'}
        />
      )}
      <div className="card-shell surface p-5 sm:p-6 shadow-lg">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.32em] text-songket-gold dark:text-songket-gold font-semibold">Hasil Klasifikasi</p>
            <h3 className="mt-3 text-3xl sm:text-4xl font-semibold text-songket-text-primary dark:text-songket-text-primary leading-tight break-words">{isValidated ? result.prediction_label : validationMessage}</h3>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${confidenceBadgeColor}`}>{getConfidenceLabel(score)}</span>
        </div>
        <p className="mt-3 text-sm text-songket-text-secondary dark:text-songket-text-secondary">Motif Songket Palembang</p>
        <div className="mt-4 flex flex-wrap gap-3 text-xs sm:text-sm text-songket-text-secondary dark:text-songket-text-secondary">
          <span className="rounded-full bg-songket-cream dark:bg-slate-700 px-3 py-2">Model: {modelVersion}</span>
          {inferenceTime != null && <span className="rounded-full bg-songket-cream dark:bg-slate-700 px-3 py-2">Latensi: {inferenceTime} ms</span>}
          <span className="rounded-full bg-songket-cream dark:bg-slate-700 px-3 py-2">Kepercayaan: {confidence}</span>
        </div>
      </div>

      <div className="card-shell dark:bg-slate-800 dark:border-slate-600 p-5 sm:p-6 shadow-lg">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs text-songket-gold dark:text-songket-gold font-semibold uppercase tracking-[0.24em]">Tingkat Kepercayaan</p>
            <p className="mt-3 text-3xl sm:text-4xl font-semibold text-songket-text-primary dark:text-songket-text-primary">{confidence}</p>
            <p className="mt-2 text-sm text-songket-text-secondary dark:text-songket-text-secondary">Status: {getConfidenceLabel(score)}</p>
          </div>
          <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-songket-cream dark:bg-slate-700 text-3xl text-songket-text-primary dark:text-songket-text-primary shadow-soft dark:shadow-soft">
            {getConfidenceStatusIcon(score)}
          </div>
        </div>
        <div className="mt-6 progress-track">
          <div className="progress-fill" style={{ width: score != null ? `${confidencePercent}%` : '6%' }} />
        </div>
      </div>

      {/* Songket Culture Detail Section */}
      {isValidated && <SongketCultureDetail songketName={result.prediction_label} detailOverride={result.motif} />}

      {/* Top predictions */}
      {isValidated && result.top_predictions && result.top_predictions.length > 0 && (
        <div className="card-shell surface p-5 sm:p-6 shadow-lg">
          <p className="text-xs uppercase tracking-[0.32em] text-songket-gold dark:text-songket-gold font-semibold">Top Prediksi</p>
          <div className="mt-3 space-y-3">
            {result.top_predictions.slice(0, 3).map((p, idx) => {
              const s = resolveConfidenceScore(p);
              const pct = s != null ? Math.round(s * 100) : 'N/A';
              const color = s == null ? 'bg-songket-cream dark:bg-slate-600' : (s >= 0.8 ? 'from-green-400 to-emerald-500' : s >= 0.6 ? 'from-yellow-400 to-amber-400' : 'from-rose-400 to-rose-600');
              return (
                <div key={idx} className="flex items-center justify-between gap-3">
                  <div className="flex-1">
                    <p className="font-medium text-songket-text-primary dark:text-songket-text-primary truncate">{p.label || p.prediction || p.class || 'Tidak diketahui'}</p>
                    <div className="mt-2 h-2 w-full rounded-full bg-songket-cream dark:bg-slate-700 overflow-hidden">
                      <div className={`h-full rounded-full ${s != null ? 'bg-gradient-to-r ' + color : 'bg-songket-cream dark:bg-slate-600'}`} style={{ width: s != null ? `${pct}%` : '6%' }} />
                    </div>
                  </div>
                  <div className="w-20 text-right text-sm text-songket-text-primary dark:text-songket-text-primary font-semibold">{s != null ? `${pct}%` : 'Tidak tersedia'}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Redesigned Actions Section */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
        <div className="card-shell dark:bg-slate-800 dark:border-slate-600 p-5 sm:p-6 shadow-lg hover:shadow-xl transition-shadow h-full flex flex-col">
          <div className="flex items-center gap-3 mb-4">
            <span className="text-xl sm:text-2xl">📸</span>
            <div>
              <p className="text-sm sm:text-base font-semibold text-songket-text-primary dark:text-songket-text-primary">Gambar</p>
              <p className="text-xs text-songket-text-secondary dark:text-songket-text-secondary">Buka foto dalam ukuran penuh</p>
            </div>
          </div>

            <div className="rounded-3xl overflow-hidden border border-songket-border dark:border-slate-600 bg-songket-cream dark:bg-slate-700 aspect-square mb-4 relative">
            {displayImageUrl ? (
              <img
                src={displayImageUrl}
                alt={result.prediction_label}
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.target.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"%3E%3Crect fill="%232d2416" width="400" height="400"/%3E%3Ctext x="50%25" y="50%25" font-size="16" fill="%234a3f2d" text-anchor="middle" dominant-baseline="middle"%3EGambar tidak dapat dimuat%3C/text%3E%3C/svg%3E';
                }}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-songket-cream dark:bg-slate-700">
                <p className="text-songket-border dark:text-slate-500 text-center">Gambar tidak tersedia</p>
              </div>
            )}
            {/* Grad-CAM badge */}
            {gradcamUrl == null && (
              <div className="absolute top-3 right-3 bg-songket-error/20 dark:bg-red-600/20 text-songket-error dark:text-red-300 text-xs font-semibold px-2 py-1 rounded-md">
                Grad-CAM tidak tersedia
              </div>
            )}
          </div>

          <div className="mt-auto">
            <ActionButton
              icon={ExternalLink}
              label="Buka"
              onClick={handleOpenImage}
              variant="primary"
            />
            <p className="text-xs text-songket-text-secondary dark:text-songket-text-secondary mt-3">Ketuk untuk melihat gambar dalam ukuran penuh</p>
          </div>
        </div>

        <div className="card-shell dark:bg-slate-800 dark:border-slate-600 p-5 sm:p-6 shadow-lg hover:shadow-xl transition-shadow h-full flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <span className="text-xl sm:text-2xl">📤</span>
              <div>
                <p className="text-sm sm:text-base font-semibold text-songket-text-primary dark:text-songket-text-primary">Unduh & Bagikan</p>
                <p className="text-xs text-songket-text-secondary dark:text-songket-text-secondary">Simpan atau bagikan hasil</p>
              </div>
            </div>
            <div className="space-y-3">
              <ActionButton
                icon={Download}
                label="Unduh Gambar"
                onClick={handleDownloadImage}
                variant="primary"
              />
              <ActionButton
                icon={Copy}
                label="Salin Link"
                onClick={handleCopyLink}
                variant="secondary"
              />
            </div>
          </div>
          <p className="text-xs text-songket-text-secondary dark:text-songket-text-secondary mt-6">URL siap untuk dibagikan ke teman</p>
        </div>
      </div>

      {/* Modal preview */}
      {modalSrc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={() => setModalSrc(null)}>
          <button
            className="absolute top-4 right-4 z-10 bg-songket-ivory dark:bg-slate-800 rounded-full p-2 hover:bg-songket-cream dark:hover:bg-slate-700 transition-colors"
            onClick={() => setModalSrc(null)}
          >
            <span className="text-2xl">✕</span>
          </button>
          <div className="max-w-[90%] max-h-[90vh] flex items-center justify-center">
            <img src={modalSrc} alt="preview" className="max-w-full max-h-full rounded-2xl shadow-2xl object-contain" />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="card-shell dark:bg-slate-800 dark:border-slate-600 p-5 shadow-lg">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-xl">📅</span>
            <p className="text-sm font-semibold text-songket-text-primary dark:text-songket-text-primary">Tanggal Analisis</p>
          </div>
          <p className="text-songket-text-primary dark:text-songket-text-primary font-semibold text-base break-words">
            {new Date(result.created_at).toLocaleDateString('id-ID', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })}
          </p>
          <p className="mt-1 text-sm text-songket-text-secondary dark:text-songket-text-secondary">{new Date(result.created_at).toLocaleTimeString('id-ID')}</p>
        </div>

        <div className="card-shell dark:bg-slate-800 dark:border-slate-600 p-5 shadow-lg">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-xl">🎯</span>
            <p className="text-sm font-semibold text-songket-text-primary dark:text-songket-text-primary">Akurasi Model</p>
          </div>
          <p className="text-songket-text-primary dark:text-songket-text-primary font-semibold text-base">{score != null ? `${(score * 100).toFixed(1)}%` : 'N/A'}</p>
          <p className="mt-1 text-sm text-songket-text-secondary dark:text-songket-text-secondary">Prediksi ML Model</p>
        </div>
      </div>

      {!isValidated && (
        <div className="rounded-3xl border border-songket-warning dark:border-orange-600/50 bg-songket-warning/20 dark:bg-orange-600/20 p-4 sm:p-5">
          <div className="flex gap-3 items-start">
            <span className="text-2xl">⚠️</span>
            <div>
              <p className="text-sm font-semibold text-songket-text-primary dark:text-songket-text-primary">{validationMessage}</p>
              <p className="mt-1 text-sm text-songket-text-secondary dark:text-songket-text-secondary">{validationSubtext}</p>
            </div>
          </div>
        </div>
      )}

      {isValidated && <div className="card-shell dark:bg-slate-800 dark:border-slate-600 p-5 sm:p-6 shadow-lg">
        <div className="flex gap-3 items-start mb-3">
          <span className="text-2xl">💡</span>
          <div>
            <p className="text-sm font-semibold text-songket-text-primary dark:text-songket-text-primary">Tips Foto Songket</p>
            <p className="mt-1 text-sm text-songket-text-secondary dark:text-songket-text-secondary">Fokus pada pola Songket, hindari bayangan, dan ambil dari jarak dekat untuk hasil terbaik.</p>
          </div>
        </div>
        <ul className="space-y-3 text-sm text-songket-text-secondary dark:text-songket-text-secondary">
          <li className="leading-relaxed">• Pastikan motif Songket terlihat jelas dan tidak terpotong.</li>
          <li className="leading-relaxed">• Gunakan pencahayaan natural dan minimalkan pantulan.</li>
          <li className="leading-relaxed">• Hindari latar belakang yang ramai agar AI lebih fokus.</li>
        </ul>
      </div>}

      <Toast show={toast.show} message={toast.message} type={toast.type} />

      <style>{`
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes pulseSlow {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; }
        }

        .animate-slideUp {
          animation: slideUp 0.5s ease-out;
        }

        .animate-pulse-slow {
          animation: pulseSlow 2s ease-in-out infinite;
        }

        /* Better typography scaling */
        @media (max-width: 640px) {
          h3 {
            word-break: break-word;
          }
        }

        /* Responsive text sizes */
        @media (max-width: 640px) {
          .text-xs {
            font-size: 0.75rem;
          }
          .text-sm {
            font-size: 0.875rem;
          }
        }

        /* Touch optimization */
        @supports (padding: max(0px)) {
          button {
            padding-top: max(0.625rem, calc(0.625rem + env(safe-area-inset-top)));
            padding-bottom: max(0.625rem, calc(0.625rem + env(safe-area-inset-bottom)));
          }
        }
      `}</style>
    </div>
  );
}

