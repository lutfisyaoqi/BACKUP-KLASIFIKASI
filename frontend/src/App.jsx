import React from 'react';
import { Route, Routes, Navigate } from 'react-router-dom';
import { Suspense, lazy } from 'react';
import Home from './pages/Home';
import ResultPage from './pages/ResultPage';
import SongketExplorer from './pages/SongketExplorer';
import SongketDetail from './pages/SongketDetail';
import AdminLogin from './components/AdminLogin';
import ProtectedRoute from './components/ProtectedRoute';
import ThemeToggle from './components/ThemeToggle';
import { useTheme } from './context/ThemeContext';

// Lazy load admin page for code splitting
const LazyAdmin = lazy(() => import('./pages/Admin'));

// Error Boundary Component
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-songket-ivory dark:bg-slate-900 p-4">
          <div className="text-center max-w-md">
            <h1 className="text-3xl font-bold text-songket-text-primary dark:text-songket-text-primary mb-2">Oops! Terjadi Kesalahan</h1>
            <p className="text-songket-text-secondary dark:text-songket-text-secondary mb-4">Aplikasi mengalami masalah yang tidak terduga.</p>
            <button
              onClick={() => window.location.reload()}
              className="bg-songket-text-primary dark:bg-songket-gold text-songket-ivory dark:text-songket-text-primary px-6 py-3 rounded-lg hover:opacity-90 transition-opacity min-h-[44px] font-semibold"
            >
              Reload Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

function App() {
  const theme = useTheme();
  
  if (!theme) return null;

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-songket-cream dark:bg-slate-900 text-songket-text-primary dark:text-songket-text-primary w-full overflow-x-hidden transition-colors">
        {/* Navigation Bar */}
        <nav className="fixed top-0 right-0 z-40 p-4 sm:p-6">
          <div className="flex items-center gap-4">
            <ThemeToggle />
          </div>
        </nav>
        
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center bg-songket-cream dark:bg-slate-900">
              <div className="text-center rounded-[1.5rem] bg-songket-ivory dark:bg-slate-800 p-8 shadow-soft">
                <div className="w-12 h-12 border-4 border-songket-border dark:border-slate-600 border-t-songket-gold rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-songket-text-secondary dark:text-songket-text-secondary">Memuat aplikasi...</p>
              </div>
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/explore" element={<SongketExplorer />} />
            <Route path="/songket/:slug" element={<SongketDetail />} />
            <Route path="/result" element={<ResultPage />} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin/*" element={<ProtectedRoute><LazyAdmin /></ProtectedRoute>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </div>
    </ErrorBoundary>
  );
}

export default App;
