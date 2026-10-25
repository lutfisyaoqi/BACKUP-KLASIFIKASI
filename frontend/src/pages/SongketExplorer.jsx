import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Filter, ArrowLeft, BookOpen, MapPin, CircleDashed, ChevronDown } from 'lucide-react';
import useSongketData from '../hooks/useSongketData';

const normalizeText = (value) => {
  if (!value) return '';
  return value.toString().trim().toLowerCase().replace(/\s+/g, ' ');
};

const levenshteinDistance = (a, b) => {
  const matrix = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i += 1) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j += 1) matrix[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return matrix[a.length][b.length];
};

const fuzzyMatch = (source, query) => {
  if (!source || !query) return false;
  const normalizedSource = normalizeText(source);
  const normalizedQuery = normalizeText(query);
  if (normalizedSource.includes(normalizedQuery)) return true;
  const sourceWords = normalizedSource.split(' ').filter(Boolean);
  return sourceWords.some((word) => levenshteinDistance(word, normalizedQuery) <= 1);
};

const SongketExplorer = () => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [isCategoriesOpen, setIsCategoriesOpen] = useState(false);
  const navigate = useNavigate();
  const { grouped, loading } = useSongketData();
  const songketGroups = grouped;

  const categories = useMemo(() => {
    return ['All', ...Array.from(new Set(songketGroups.map((item) => item.category || 'Uncategorized')))];
  }, [songketGroups]);

  const filteredSongkets = useMemo(() => {
    const normalizedQuery = normalizeText(query);
    const hasImage = (item) => {
      return Array.isArray(item.gallery) && item.gallery.length > 0;
    };

    return songketGroups.filter((item) => {
      const matchesCategory = activeCategory === 'All' || item.category === activeCategory;
      if (!matchesCategory) return false;

      // remove items that do not have any usable image
      if (!hasImage(item)) return false;

      if (!normalizedQuery) return true;
      const mass = [item.label, item.summary, item.category, item.origin, (item.keywords || []).join(' ')].join(' ');
      return fuzzyMatch(mass, normalizedQuery);
    });
  }, [query, activeCategory, songketGroups]);

  const recommendedSongkets = useMemo(() => songketGroups.slice(0, 4), [songketGroups]);

  return (
    <main className="bg-songket-cream dark:bg-slate-900 min-h-screen w-full overflow-x-hidden py-6 sm:py-8 lg:py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="grid gap-8 lg:grid-cols-[1.3fr_0.9fr] items-start">
          <section className="space-y-6">
            <div className="rounded-2xl border-2 border-songket-border dark:border-slate-600 bg-songket-ivory dark:bg-slate-800 p-6 shadow-soft">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-xs uppercase tracking-widest font-heading font-bold text-songket-gold dark:text-songket-gold mb-2">Jelajahi Songket Palembang</p>
                  <h1 className="font-heading text-4xl sm:text-5xl font-black text-songket-text-primary dark:text-songket-text-primary leading-tight">
                    Jelajahi Songket
                  </h1>
                  <p className="mt-4 max-w-2xl text-sm sm:text-base text-songket-text-secondary dark:text-songket-text-secondary leading-7">
                    Cari dan pelajari karakteristik motif Songket Palembang tanpa harus mengunggah gambar. Cocok untuk eksplorasi budaya, inspirasi desain, dan referensi tradisi.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => navigate('/')}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-songket-gold to-songket-hover dark:from-songket-gold dark:to-songket-hover text-songket-text-primary dark:text-songket-text-primary px-6 py-3 text-sm font-bold transition-all hover:shadow-elegant dark:hover:shadow-elegant active:scale-95"
                  >
                    <ArrowLeft className="w-4 h-4" strokeWidth={2.5} />
                    Kembali ke Klasifikasi
                  </button>
                </div>
              </div>

              <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-start">
                <div className="rounded-2xl border-2 border-songket-border dark:border-slate-600 bg-songket-cream dark:bg-slate-700 p-4 flex items-center gap-3 max-w-2xl shadow-soft">
                  <Search className="w-5 h-5 text-songket-gold dark:text-songket-gold" strokeWidth={2.5} />
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Cari: limar, rakam, pola, kerajaan..."
                    className="w-full min-w-0 bg-transparent text-songket-text-primary dark:text-songket-text-primary placeholder:text-songket-text-secondary dark:placeholder:text-songket-text-secondary focus:outline-none font-body"
                  />
                </div>
                <div className="rounded-2xl border-2 border-songket-border dark:border-slate-600 bg-songket-ivory dark:bg-slate-800 p-4 w-full lg:w-auto shadow-soft">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Filter className="w-5 h-5 text-songket-gold dark:text-songket-gold" strokeWidth={2.5} />
                      <div>
                        <p className="font-heading text-sm font-semibold text-songket-text-primary dark:text-songket-text-primary">Kategori</p>
                        <p className="text-xs text-songket-text-secondary dark:text-songket-text-secondary">Pilih motif yang ingin ditampilkan</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsCategoriesOpen((open) => !open)}
                      className="rounded-xl border-2 border-songket-gold dark:border-songket-gold bg-songket-cream dark:bg-slate-700 px-4 py-2 text-sm font-bold text-songket-text-primary dark:text-songket-text-primary transition hover:bg-songket-ivory dark:hover:bg-slate-600"
                    >
                      {activeCategory} {isCategoriesOpen ? <ChevronDown className="w-4 h-4 inline" strokeWidth={2.5} /> : <ChevronDown className="w-4 h-4 inline transform rotate-180" strokeWidth={2.5} />}
                    </button>
                  </div>
                  {isCategoriesOpen && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {categories.map((category) => (
                        <button
                          key={category}
                          type="button"
                          onClick={() => {
                            setActiveCategory(category);
                            setIsCategoriesOpen(false);
                          }}
                          className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                            activeCategory === category
                              ? 'bg-gradient-to-r from-songket-gold to-songket-hover dark:from-songket-gold dark:to-songket-hover text-songket-text-primary dark:text-songket-text-primary shadow-soft'
                              : 'bg-songket-cream dark:bg-slate-700 text-songket-text-primary dark:text-songket-text-primary hover:bg-songket-ivory dark:hover:bg-slate-600 border border-songket-border dark:border-slate-600'
                          }`}
                        >
                          {category}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-songket-text-primary dark:text-songket-text-primary">Hasil Pencarian</h2>
                  <p className="text-sm text-songket-text-secondary dark:text-songket-text-secondary">
                    Menampilkan {filteredSongkets.length} dari {songketGroups.length} motif.
                  </p>
                </div>
                {query && (
                  <p className="text-sm text-slate-500">Pencarian untuk “{query}”</p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filteredSongkets.map((songket) => (
                  <Link
                    key={songket.slug}
                    to={`/songket/${songket.slug}`}
                    className="group rounded-[1.75rem] border border-songket-border dark:border-slate-600 bg-songket-ivory dark:bg-slate-800 p-5 shadow-soft dark:shadow-soft transition hover:-translate-y-1 hover:shadow-panel dark:hover:shadow-panel"
                  >
                    <div className="relative overflow-hidden rounded-[1.5rem] bg-songket-cream dark:bg-slate-700">
                      <img
                        src={songket.gallery?.[0]}
                        alt={songket.name || songket.label}
                        className="h-44 w-full object-cover transition duration-500 group-hover:scale-105"
                        style={{ filter: 'brightness(1.15) contrast(1.05) saturate(1.05)' }}
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/70 to-transparent p-4">
                        <p className="text-xs uppercase tracking-[0.28em] text-slate-200">{songket.category}</p>
                      </div>
                    </div>
                    <div className="mt-4 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="text-xl font-semibold text-songket-text-primary dark:text-songket-text-primary">{songket.name || songket.label}</h3>
                        <span className="rounded-full bg-songket-gold/20 dark:bg-songket-gold/20 px-3 py-1 text-xs font-semibold text-songket-gold dark:text-songket-gold">{songket.popularityBadge || 'Terkenal'}</span>
                      </div>
                      <p className="text-sm text-songket-text-secondary dark:text-songket-text-secondary leading-6">{songket.summary || 'Deskripsi singkat belum tersedia.'}</p>
                      <div className="flex flex-wrap gap-2">
                        {(songket.keywords || []).slice(0, 3).map((keyword) => (
                          <span key={keyword} className="rounded-full bg-songket-cream dark:bg-slate-700 px-3 py-1 text-xs text-songket-text-secondary dark:text-songket-text-secondary">{keyword}</span>
                        ))}
                      </div>
                    </div>
                  </Link>
                ))}

                {filteredSongkets.length === 0 && (
                  <div className="rounded-[1.75rem] border border-songket-border dark:border-slate-600 bg-songket-ivory dark:bg-slate-800 p-12 text-center text-songket-text-secondary dark:text-songket-text-secondary shadow-soft dark:shadow-soft">
                    <CircleDashed className="mx-auto mb-4 h-10 w-10 text-songket-border dark:text-slate-600" />
                    <p className="text-lg font-semibold">{loading ? 'Memuat dataset...' : grouped.length === 0 ? 'Belum ada dataset Songket yang tersedia.' : 'Tidak ada hasil'}</p>
                    <p className="mt-2 text-sm text-songket-text-secondary dark:text-songket-text-secondary">{loading ? 'Mohon tunggu sebentar.' : grouped.length === 0 ? 'Silakan upload dataset melalui halaman Admin.' : 'Coba kata kunci lain atau reset filter kategori.'}</p>
                  </div>
                )}
              </div>
            </div>
          </section>

          <aside className="space-y-6">
            <div className="rounded-[1.75rem] border border-songket-border dark:border-slate-600 bg-songket-ivory dark:bg-slate-800 p-6 shadow-soft dark:shadow-soft">
              <div className="flex items-center gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-songket-gold dark:text-songket-gold font-semibold">Cepat & Lokal</p>
                  <p className="mt-2 text-base font-semibold text-songket-text-primary dark:text-songket-text-primary">Pencarian instan langsung di browser</p>
                </div>
              </div>
              <p className="mt-4 text-sm text-songket-text-secondary dark:text-songket-text-secondary leading-7">
                Semua daftar dan deskripsi disimpan di sisi klien. Ketik kata kunci, pilih kategori, dan jelajahi tanpa memuat ulang halaman.
              </p>
            </div>

            <div className="rounded-[1.75rem] border border-songket-border dark:border-slate-600 bg-gradient-to-br from-songket-maroon to-songket-maroon dark:from-slate-800 dark:to-slate-700 p-6 text-songket-ivory dark:text-songket-text-primary shadow-lg dark:shadow-lg">
              <div className="flex items-center gap-3">
                <BookOpen className="w-5 h-5 text-songket-gold dark:text-songket-gold" />
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] font-semibold">Belajar lebih dalam</p>
                  <p className="mt-2 text-base font-semibold">Detail motif & penggunaan</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-7 text-songket-ivory/90 dark:text-songket-text-secondary">
                Setiap Songket hadir dengan ringkasan, sejarah, filosofi, dan rekomendasi budaya yang membantu menjadikan eksplorasi Anda lebih bermakna.
              </p>
            </div>

            <div className="rounded-[1.75rem] border border-songket-border dark:border-slate-600 bg-songket-ivory dark:bg-slate-800 p-6 shadow-soft dark:shadow-soft">
              <p className="text-xs uppercase tracking-[0.3em] text-songket-gold dark:text-songket-gold font-semibold">Kunci eksplorasi</p>
              <ul className="mt-4 space-y-3 text-sm text-songket-text-secondary dark:text-songket-text-secondary">
                <li>• Gunakan nama motif atau kata kunci sederhana.</li>
                <li>• Filter berdasarkan kategori motif.</li>
                <li>• Klik kartu untuk membuka detail lengkap.</li>
              </ul>
            </div>
          </aside>
        </div>

        <div className="mt-10">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <p className="text-xs uppercase tracking-[0.32em] text-songket-gold dark:text-songket-gold font-semibold">Sorotan Gambar</p>
              <h3 className="mt-2 text-2xl font-bold text-songket-text-primary dark:text-songket-text-primary">Koleksi Songket Pilihan</h3>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {songketGroups.slice(0, 6).map((songket) => (
              <Link
                key={songket.slug}
                to={`/songket/${songket.slug}`}
                className="group overflow-hidden rounded-[1.75rem] border border-songket-border dark:border-slate-600 bg-songket-ivory dark:bg-slate-800 shadow-soft dark:shadow-soft transition hover:-translate-y-1 hover:shadow-panel dark:hover:shadow-panel"
              >
                <div className="relative h-56 overflow-hidden bg-slate-100">
                  <img
                    src={songket.gallery?.[0]}
                    alt={songket.name}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-4">
                  <p className="font-semibold text-slate-900">{songket.name}</p>
                  <p className="mt-2 text-sm text-slate-600">Dari dataset Admin.</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
        <div className="mt-10">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <p className="text-xs uppercase tracking-[0.32em] text-slate-500 font-semibold">Rekomendasi</p>
              <h3 className="mt-2 text-2xl font-bold text-slate-900">Lihat motif lain</h3>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {recommendedSongkets.map((songket) => (
              <Link
                key={songket.slug}
                to={`/songket/${songket.slug}`}
                className="rounded-[1.75rem] border border-slate-200 bg-slate-50 p-4 transition hover:-translate-y-1 hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl bg-white p-3 shadow-sm">
                    <MapPin className="w-5 h-5 text-slate-700" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">{songket.name}</p>
                    <p className="text-xs text-slate-500">{songket.category}</p>
                  </div>
                </div>
                <p className="mt-4 text-sm text-slate-600">{songket.summary}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
};

export default SongketExplorer;
