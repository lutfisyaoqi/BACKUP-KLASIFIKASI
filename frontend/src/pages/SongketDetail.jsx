import { useMemo, useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronRight, MapPin, BookOpen, CircleDashed } from 'lucide-react';
import useSongketData from '../hooks/useSongketData';
import BilingualText from '../components/BilingualText';

const SongketDetail = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { grouped } = useSongketData();

  const normalizedSlug = slug?.toString().trim().toLowerCase();
  const datasetSongket = useMemo(() => grouped.find((item) => item.slug === normalizedSlug), [grouped, normalizedSlug]);
  const songket = datasetSongket;
  const gallery = useMemo(() => (songket?.gallery || []).slice(0, 20), [songket]);

  const related = useMemo(() => {
    return grouped.filter((item) => item.slug !== songket?.slug).slice(0, 4);
  }, [grouped, songket?.slug]);

  const [heroImage, setHeroImage] = useState(() => {
    return songket?.gallery?.[0] || null;
  });

  useEffect(() => {
    setHeroImage(gallery[0] || null);
  }, [gallery]);

  if (!songket) {
    return (
      <main className="min-h-screen bg-songket-cream dark:bg-slate-900 py-10 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl rounded-[2rem] border border-songket-border dark:border-slate-600 bg-songket-ivory dark:bg-slate-800 p-10 text-center shadow-sm">
          <p className="text-sm uppercase tracking-[0.3em] text-songket-text-secondary dark:text-songket-text-secondary">Songket Tidak Ditemukan</p>
          <h1 className="mt-4 text-3xl font-bold text-songket-text-primary dark:text-songket-text-primary">Maaf, kami tidak menemukan detail untuk item tersebut.</h1>
          <p className="mt-4 text-songket-text-secondary dark:text-songket-text-secondary">Periksa kembali tautan atau kembali ke Jelajahi Songket untuk melihat koleksi lengkap.</p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => navigate('/explore')}
              className="rounded-2xl bg-songket-text-primary dark:bg-songket-gold text-songket-ivory dark:text-songket-text-primary px-6 py-3 text-sm font-semibold transition hover:opacity-90"
            >
              Kembali ke Jelajahi Songket
            </button>
            <Link
              to="/"
              className="rounded-2xl border border-songket-border dark:border-slate-600 bg-songket-ivory dark:bg-slate-800 px-6 py-3 text-sm font-semibold text-songket-text-primary dark:text-songket-text-primary transition hover:bg-songket-cream dark:hover:bg-slate-700"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-gradient-to-b from-songket-cream to-songket-ivory dark:from-slate-900 dark:to-slate-800 min-h-screen py-8 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="rounded-[2rem] border border-songket-border dark:border-slate-600 bg-songket-ivory dark:bg-slate-800 p-6 shadow-sm">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <BilingualText
                className="text-xs uppercase tracking-[0.32em] text-songket-text-secondary dark:text-songket-text-secondary font-semibold"
                translation="Palembang Songket Detail"
              >
                Detail Songket Palembang
              </BilingualText>
              <h1 className="mt-4 text-4xl sm:text-5xl font-extrabold text-songket-text-primary dark:text-songket-text-primary leading-tight">
                {songket.name || songket.label}
              </h1>
              <p className="mt-4 max-w-2xl text-sm text-songket-text-secondary dark:text-songket-text-secondary leading-7">
                {songket.summary}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/explore')}
                className="inline-flex items-center gap-2 rounded-2xl bg-songket-text-primary dark:bg-songket-gold text-songket-ivory dark:text-songket-text-primary px-5 py-3 text-sm font-semibold transition hover:opacity-90"
              >
                <ArrowLeft className="w-4 h-4" />
                Kembali ke Jelajahi Songket
              </button>
              <a
                href="#gallery"
                className="inline-flex items-center gap-2 rounded-2xl border border-songket-border dark:border-slate-600 bg-songket-ivory dark:bg-slate-700 px-5 py-3 text-sm font-semibold text-songket-text-primary dark:text-songket-text-primary transition hover:bg-songket-cream dark:hover:bg-slate-600"
              >
                Lihat Galeri
                <ChevronRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-[0.95fr_1.05fr]">
            <div className="space-y-6">
              <div className="rounded-[2rem] overflow-hidden border border-songket-border dark:border-slate-600 bg-songket-cream dark:bg-slate-700 shadow-sm">
                <img
                  src={heroImage}
                  alt={songket.imageAlt || `${songket.name || songket.label || 'Songket'} illustration`}
                  className="w-full object-cover"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-[1.5rem] border border-songket-border dark:border-slate-600 bg-songket-cream dark:bg-slate-700 p-5">
                  <p className="text-xs uppercase tracking-[0.28em] text-songket-text-secondary dark:text-songket-text-secondary font-semibold">Asal</p>
                  <p className="mt-3 text-base font-semibold text-songket-text-primary dark:text-songket-text-primary">{songket.origin}</p>
                </div>
                <div className="rounded-[1.5rem] border border-songket-border dark:border-slate-600 bg-songket-cream dark:bg-slate-700 p-5">
                  <p className="text-xs uppercase tracking-[0.28em] text-songket-text-secondary dark:text-songket-text-secondary font-semibold">Kategori</p>
                  <p className="mt-3 text-base font-semibold text-songket-text-primary dark:text-songket-text-primary">{songket.category || '-'}</p>
                </div>
              </div>

              <div className="rounded-[1.5rem] border border-songket-border dark:border-slate-600 bg-songket-cream dark:bg-slate-700 p-6">
                <div className="flex items-center gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.28em] text-songket-text-secondary dark:text-songket-text-secondary font-semibold">Penggunaan</p>
                    <p className="mt-2 text-base font-semibold text-songket-text-primary dark:text-songket-text-primary">{songket.usage_id || 'Belum ada informasi penggunaan.'}</p>
                  </div>
                </div>
                <p className="mt-4 text-sm text-songket-text-secondary dark:text-songket-text-secondary leading-7">{songket.usage || songket.usage_id || 'Belum ada informasi penggunaan.'}</p>
              </div>
            </div>

            <div className="space-y-6">
              <div className="rounded-[1.5rem] border border-songket-border dark:border-slate-600 bg-songket-ivory dark:bg-slate-800 p-6 shadow-sm">
                <p className="text-xs uppercase tracking-[0.28em] text-songket-text-secondary dark:text-songket-text-secondary font-semibold">Sejarah Singkat</p>
                <p className="mt-4 text-songket-text-secondary dark:text-songket-text-secondary leading-7">{songket.history || songket.history_id || 'Belum ada informasi sejarah.'}</p>
              </div>
              <div className="rounded-[1.5rem] border border-songket-border dark:border-slate-600 bg-songket-ivory dark:bg-slate-800 p-6 shadow-sm">
                <p className="text-xs uppercase tracking-[0.28em] text-songket-text-secondary dark:text-songket-text-secondary font-semibold">Filsafat Motif</p>
                <p className="mt-4 text-songket-text-secondary dark:text-songket-text-secondary leading-7">{songket.philosophy || 'Belum ada informasi filosofi motif.'}</p>
              </div>
              <div className="rounded-[1.5rem] border border-songket-border dark:border-slate-600 bg-songket-ivory dark:bg-slate-800 p-6 shadow-sm">
                <p className="text-xs uppercase tracking-[0.28em] text-songket-text-secondary dark:text-songket-text-secondary font-semibold">Ciri Utama</p>
                <p className="mt-4 text-songket-text-secondary dark:text-songket-text-secondary leading-7">{songket.characteristic || songket.characteristics_id || 'Belum ada informasi ciri utama.'}</p>
              </div>
            </div>
          </div>

          <div id="gallery" className="mt-10 rounded-[2rem] border border-songket-border dark:border-slate-600 bg-songket-cream dark:bg-slate-700 p-6 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.28em] text-songket-text-secondary dark:text-songket-text-secondary font-semibold">Galeri dan Rekomendasi</p>
                <h2 className="mt-2 text-2xl font-bold text-songket-text-primary dark:text-songket-text-primary">Lihat koleksi motif lain</h2>
              </div>
              <div className="rounded-full bg-songket-ivory dark:bg-slate-800 px-4 py-2 text-xs uppercase tracking-[0.28em] text-songket-text-secondary dark:text-songket-text-secondary shadow-sm">
                {songket.popularityBadge}
              </div>
            </div>

            <div className="mt-6">
              <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
                <div className="rounded-[2rem] border border-songket-border dark:border-slate-600 bg-songket-ivory dark:bg-slate-800 p-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    {gallery.length > 0 ? (
                      gallery.slice(0, 8).map((imageUrl, index) => (
                        <button
                          key={imageUrl + index}
                          type="button"
                          onClick={() => setHeroImage(imageUrl)}
                          className={`overflow-hidden rounded-[1.5rem] border transition focus:outline-none ${heroImage === imageUrl ? 'border-songket-gold dark:border-songket-gold ring-2 ring-songket-gold/20' : 'border-songket-border dark:border-slate-600'}`}
                        >
                          <img
                            src={imageUrl}
                            alt={`${songket.name} thumbnail ${index + 1}`}
                            className="h-28 w-full object-cover transition duration-200 hover:scale-105"
                          />
                        </button>
                      ))
                    ) : (
                      <div className="rounded-[1.5rem] border border-dashed border-songket-border dark:border-slate-500 bg-songket-cream dark:bg-slate-600 p-10 text-center text-songket-text-secondary dark:text-songket-text-secondary">
                        <p className="font-semibold">Galeri tidak tersedia</p>
                        <p className="mt-2 text-sm">Dataset untuk motif ini belum memiliki gambar.</p>
                      </div>
                    )}
                  </div>
                </div>
                <div className="rounded-[2rem] border border-songket-border dark:border-slate-600 bg-songket-cream dark:bg-slate-700 p-6">
                  <p className="text-sm uppercase tracking-[0.28em] text-songket-text-secondary dark:text-songket-text-secondary font-semibold">Deskripsi Galeri</p>
                  <p className="mt-4 text-sm text-songket-text-secondary dark:text-songket-text-secondary leading-7">
                    {songket.gallery_description || 'Temukan varian foto dan detail tekstur kain yang terkait dengan motif ini. Klik thumbnail untuk mengganti gambar utama di atas.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {related.map((item) => (
                <Link
                  key={item.slug || item.label}
                  to={`/songket/${item.slug}`}
                  className="group rounded-[1.75rem] border border-songket-border dark:border-slate-600 bg-songket-ivory dark:bg-slate-800 p-4 transition hover:-translate-y-1 hover:shadow-lg"
                >
                  <img
                    src={item.gallery?.[0]}
                    alt={item.name || item.label}
                    className="h-32 w-full rounded-[1.5rem] object-cover"
                  />
                  <div className="mt-4">
                    <p className="text-sm font-semibold text-songket-text-primary dark:text-songket-text-primary">{item.name || item.label}</p>
                    <p className="text-xs text-songket-text-secondary dark:text-songket-text-secondary mt-1">{item.category || '-'}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};

export default SongketDetail;
