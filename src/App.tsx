import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router';
import { apiRequest, type HomeDataDto } from '@/lib/api';
import { StoreProvider } from '@/context/StoreContext';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { CartDrawer } from '@/components/CartDrawer';
import { AuthModal } from '@/components/AuthModal';
import { ToastStack } from '@/components/ToastStack';
import { HomePage } from '@/pages/HomePage';

const CatalogPage = lazy(() =>
  import('@/pages/CatalogPage').then((m) => ({ default: m.CatalogPage })),
);
const ProductDetailPage = lazy(() =>
  import('@/pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })),
);
const ComparePage = lazy(() =>
  import('@/pages/ComparePage').then((m) => ({ default: m.ComparePage })),
);
const CheckoutPage = lazy(() =>
  import('@/pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })),
);
const OrderConfirmationPage = lazy(() =>
  import('@/pages/OrderConfirmationPage').then((m) => ({ default: m.OrderConfirmationPage })),
);
const TrackOrderPage = lazy(() =>
  import('@/pages/TrackOrderPage').then((m) => ({ default: m.TrackOrderPage })),
);
const AccountPage = lazy(() =>
  import('@/pages/AccountPage').then((m) => ({ default: m.AccountPage })),
);
const AdminDashboardPage = lazy(() =>
  import('@/pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

function PageFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-[#04050a]">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-purple-500 border-t-cyan-400" />
    </div>
  );
}

function AppShell() {
  const [home, setHome] = useState<HomeDataDto | null>(null);
  const [homeError, setHomeError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<HomeDataDto>('/catalog/home')
      .then((res) => {
        setHome(res);
        setHomeError(null);
      })
      .catch((err) => {
        setHomeError(err instanceof Error ? err.message : 'Unable to reach storefront API');
      });
  }, []);

  const announcementText =
    typeof home?.settings?.announcement_bar?.text === 'string'
      ? home.settings.announcement_bar.text
      : undefined;

  return (
    <div className="flex min-h-screen flex-col bg-[#04050a] text-slate-100">
      <ScrollToTop />
      <Navbar categories={home?.categories || []} announcementText={announcementText} />
      <div className="flex-1">
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<HomePage home={home} homeError={homeError} />} />
            <Route path="/catalog" element={<CatalogPage />} />
            <Route path="/product/:slug" element={<ProductDetailPage />} />
            <Route path="/compare" element={<ComparePage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/order-confirmation/:orderNumber" element={<OrderConfirmationPage />} />
            <Route path="/track-order" element={<TrackOrderPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="*" element={<HomePage home={home} homeError={homeError} />} />
          </Routes>
        </Suspense>
      </div>
      <Footer />
      <CartDrawer />
      <AuthModal />
      <ToastStack />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <AppShell />
      </StoreProvider>
    </BrowserRouter>
  );
}

export default App;
