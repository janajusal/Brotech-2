import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Box,
  Edit3,
  Megaphone,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Tag,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { formatInr } from '@shared/constants/store';
import {
  apiRequest,
  type BrandDto,
  type CampaignDto,
  type CategoryDto,
  type OrderDto,
} from '@/lib/api';
import { useStore } from '@/context/StoreContext';

type AdminTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'coupons'
  | 'campaigns'
  | 'customers'
  | 'settings';

interface OverviewResponse {
  metrics: {
    totalRevenueInr: number;
    totalOrders: number;
    activeOrders: number;
    averageOrderValueInr: number;
    totalCustomers: number;
    totalProducts: number;
    lowStockCount: number;
    newsletterCount: number;
  };
  salesTrends: Array<{ date: string; revenueInr: number; orders: number }>;
  statusBreakdown: Record<string, number>;
  bestsellers: Array<{
    productId: number;
    name: string;
    sku: string;
    unitsSold: number;
    revenueInr: number;
  }>;
  categoryPerformance: Array<{ category: string; revenueInr: number; units: number }>;
  lowStockAlerts: Array<{
    inventoryId: number;
    productId: number;
    productName: string;
    sku: string;
    quantityAvailable: number;
    lowStockThreshold: number;
    warehouseLocation: string;
  }>;
  recentOrders: OrderDto[];
  recentActivities: Array<{
    id: number;
    action: string;
    entityType: string;
    entityId: string;
    summary: string;
    createdAt: string;
  }>;
}

interface AdminProductRow {
  id: number;
  sku: string;
  name: string;
  slug: string;
  subtitle: string;
  description: string;
  highlights: string[];
  specs: Array<{ group: string; label: string; value: string }>;
  categoryId: number;
  brandId: number;
  priceInr: number;
  compareAtPriceInr: number | null;
  wholesaleMinQty: number;
  wholesalePriceInr: number | null;
  isFeatured: boolean;
  isBestseller: boolean;
  isNewArrival: boolean;
  isLimitedOffer: boolean;
  status: 'active' | 'draft' | 'archived';
  stockAvailable: number;
  category: CategoryDto | null;
  brand: BrandDto | null;
  images: Array<{ id: number; url: string; altText: string; isPrimary: boolean }>;
}

interface AdminCoupon {
  id: number;
  code: string;
  description: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr: number | null;
  usageLimit: number | null;
  usedCount: number;
  isActive: boolean;
}

interface AdminCustomer {
  id: number;
  email: string;
  name: string;
  phone: string | null;
  role: string;
  isActive: boolean;
  loyaltyTier: string;
  preferredMode: string;
  orderCount: number;
  totalSpentInr: number;
  createdAt: string;
}

export function AdminDashboardPage() {
  const { user, setAuthModalMode, pushToast } = useStore();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [brands, setBrands] = useState<BrandDto[]>([]);
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignDto[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [logs, setLogs] = useState<OverviewResponse['recentActivities']>([]);
  const [settings, setSettings] = useState<Record<string, Record<string, unknown>>>({});

  // Product Editor Form
  const [editingId, setEditingId] = useState<number | null>(null);
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [pSku, setPSku] = useState('');
  const [pName, setPName] = useState('');
  const [pSubtitle, setPSubtitle] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pCategoryId, setPCategoryId] = useState(0);
  const [pBrandId, setPBrandId] = useState(0);
  const [pPrice, setPPrice] = useState(9999);
  const [pCompareAt, setPCompareAt] = useState<string>('12999');
  const [pStock, setPStock] = useState(15);
  const [pImgUrl, setPImgUrl] = useState('/images/products/cat-drone.svg');
  const [pFeatured, setPFeatured] = useState(true);
  const [pBestseller, setPBestseller] = useState(false);
  const [pNew, setPNew] = useState(true);
  const [pLimited, setPLimited] = useState(false);

  // Coupon Form
  const [cCode, setCCode] = useState('');
  const [cDesc, setCDesc] = useState('');
  const [cType, setCType] = useState<'percent' | 'fixed'>('percent');
  const [cVal, setCVal] = useState(10);
  const [cMin, setCMin] = useState(1999);

  // Campaign Form
  const [campTitle, setCampTitle] = useState('');
  const [campSub, setCampSub] = useState('');
  const [campBadge, setCampBadge] = useState('FLASH DROP');
  const [campType, setCampType] = useState<'announcement' | 'mid_banner' | 'flash_deal'>('mid_banner');

  // New Category / Brand quick add
  const [newCatName, setNewCatName] = useState('');
  const [newBrandName, setNewBrandName] = useState('');

  // Site Config
  const [announcementText, setAnnouncementText] = useState('');
  const [heroTop, setHeroTop] = useState('THE FUTURE');
  const [heroAccent, setHeroAccent] = useState('IS HERE');
  const [heroSub, setHeroSub] = useState('Smarter. Faster. Stronger.');
  const [freeThreshold, setFreeThreshold] = useState(1999);

  const loadAll = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    setLoading(true);
    try {
      const [ov, pr, or, cp, cm, cu, lg, st] = await Promise.all([
        apiRequest<OverviewResponse>('/admin/overview'),
        apiRequest<{
          products: AdminProductRow[];
          categories: CategoryDto[];
          brands: BrandDto[];
        }>('/admin/products'),
        apiRequest<{ orders: OrderDto[] }>('/admin/orders'),
        apiRequest<{ coupons: AdminCoupon[] }>('/admin/coupons'),
        apiRequest<{ campaigns: CampaignDto[] }>('/admin/campaigns'),
        apiRequest<{ customers: AdminCustomer[] }>('/admin/customers'),
        apiRequest<{ logs: OverviewResponse['recentActivities'] }>('/admin/logs'),
        apiRequest<{ settings: Record<string, Record<string, unknown>> }>('/admin/settings'),
      ]);
      setOverview(ov);
      setProducts(pr.products);
      setCategories(pr.categories);
      setBrands(pr.brands);
      if (pr.categories[0] && pCategoryId === 0) setPCategoryId(pr.categories[0].id);
      if (pr.brands[0] && pBrandId === 0) setPBrandId(pr.brands[0].id);
      setOrders(or.orders);
      setCoupons(cp.coupons);
      setCampaigns(cm.campaigns);
      setCustomers(cu.customers);
      setLogs(lg.logs);
      setSettings(st.settings);

      const ann = st.settings.announcement_bar || {};
      const hero = st.settings.hero_config || {};
      const store = st.settings.store_config || {};
      setAnnouncementText(String(ann.text || ''));
      setHeroTop(String(hero.headlineTop || 'THE FUTURE'));
      setHeroAccent(String(hero.headlineAccent || 'IS HERE'));
      setHeroSub(String(hero.subheadline || 'Smarter. Faster. Stronger.'));
      setFreeThreshold(Number(store.freeShippingThresholdInr || 1999));
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Admin load failed',
        description: err instanceof Error ? err.message : 'Check authorization',
      });
    } finally {
      setLoading(false);
    }
  }, [user, pCategoryId, pBrandId, pushToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!user || user.role !== 'admin') {
    return (
      <main className="mx-auto flex min-h-[65vh] max-w-lg flex-col items-center justify-center px-4 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-600/20 text-purple-300 ring-1 ring-purple-500/40">
          <ShieldCheck className="h-8 w-8" />
        </div>
        <h1 className="font-display text-2xl font-bold text-white">
          Administrator Authorization Required
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          All BRO TECH management routes enforce server-side administrator RBAC verification.
          Sign in with an administrator account to continue.
        </p>
        <button
          type="button"
          onClick={() => setAuthModalMode('login')}
          className="neon-cta-primary mt-5 rounded-xl px-6 py-3 text-xs font-bold text-white"
        >
          Sign In as Administrator
        </button>
      </main>
    );
  }

  function openCreateProduct() {
    setEditingId(null);
    setPSku(`BT-NEW-${Math.floor(100 + Math.random() * 899)}`);
    setPName('');
    setPSubtitle('');
    setPDesc('');
    setPCategoryId(categories[0]?.id || 1);
    setPBrandId(brands[0]?.id || 1);
    setPPrice(14999);
    setPCompareAt('19999');
    setPStock(20);
    setPImgUrl('/images/products/drone-pro.jpg');
    setPFeatured(true);
    setPBestseller(false);
    setPNew(true);
    setPLimited(false);
    setProdModalOpen(true);
  }

  function openEditProduct(p: AdminProductRow) {
    setEditingId(p.id);
    setPSku(p.sku);
    setPName(p.name);
    setPSubtitle(p.subtitle);
    setPDesc(p.description);
    setPCategoryId(p.categoryId);
    setPBrandId(p.brandId);
    setPPrice(p.priceInr);
    setPCompareAt(p.compareAtPriceInr ? String(p.compareAtPriceInr) : '');
    setPStock(p.stockAvailable);
    setPImgUrl(p.images[0]?.url || '/images/products/smartwatch-gadget.jpg');
    setPFeatured(p.isFeatured);
    setPBestseller(p.isBestseller);
    setPNew(p.isNewArrival);
    setPLimited(p.isLimitedOffer);
    setProdModalOpen(true);
  }

  function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 400_000) {
      pushToast({
        type: 'error',
        title: 'File too large',
        description: 'Please upload an image under 400 KB.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPImgUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      sku: pSku,
      name: pName,
      subtitle: pSubtitle,
      description: pDesc,
      highlights: ['Official BRO TECH Flagship Hardware', 'Pan-India Insured Dispatch'],
      specs: [{ group: 'Hardware', label: 'Warranty', value: '1 Year Manufacturer' }],
      categoryId: Number(pCategoryId),
      brandId: Number(pBrandId),
      priceInr: Number(pPrice),
      compareAtPriceInr: pCompareAt ? Number(pCompareAt) : null,
      stockQuantity: Number(pStock),
      isFeatured: pFeatured,
      isBestseller: pBestseller,
      isNewArrival: pNew,
      isLimitedOffer: pLimited,
      status: 'active' as const,
      images: [{ url: pImgUrl, altText: pName || 'Product', isPrimary: true }],
      variants: [],
    };
    try {
      if (editingId) {
        await apiRequest(`/admin/products/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        pushToast({ type: 'success', title: 'Product Updated' });
      } else {
        await apiRequest('/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        pushToast({ type: 'success', title: 'Product Created' });
      }
      setProdModalOpen(false);
      await loadAll();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Check input fields',
      });
    }
  }

  async function deleteProduct(id: number, name: string) {
    await apiRequest(`/admin/products/${id}`, { method: 'DELETE' });
    pushToast({ type: 'info', title: `Deleted ${name}` });
    await loadAll();
  }

  async function updateOrderStatus(orderId: number, status: string, trackingNumber?: string | null) {
    await apiRequest(`/admin/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, trackingNumber: trackingNumber || undefined }),
    });
    pushToast({ type: 'success', title: `Order updated to ${status}` });
    await loadAll();
  }

  async function createCoupon(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest('/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: cCode,
          description: cDesc,
          discountType: cType,
          discountValue: Number(cVal),
          minOrderInr: Number(cMin),
          isActive: true,
        }),
      });
      setCCode('');
      setCDesc('');
      pushToast({ type: 'success', title: 'Coupon Created' });
      await loadAll();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Coupon failed',
        description: err instanceof Error ? err.message : 'Invalid coupon',
      });
    }
  }

  async function createCampaign(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest('/admin/campaigns', {
        method: 'POST',
        body: JSON.stringify({
          title: campTitle,
          subtitle: campSub,
          badgeText: campBadge,
          bannerType: campType,
          ctaLabel: 'Shop Now',
          ctaHref: '/catalog?offer=limited',
          imageUrl: '/images/hero/hero-rc-cars.jpg',
          isActive: true,
        }),
      });
      setCampTitle('');
      setCampSub('');
      pushToast({ type: 'success', title: 'Campaign Published' });
      await loadAll();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Campaign error',
        description: err instanceof Error ? err.message : 'Error',
      });
    }
  }

  async function saveWebsiteConfig(e: React.FormEvent) {
    e.preventDefault();
    await Promise.all([
      apiRequest('/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          key: 'announcement_bar',
          value: { ...(settings.announcement_bar || {}), enabled: true, text: announcementText },
        }),
      }),
      apiRequest('/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          key: 'hero_config',
          value: {
            ...(settings.hero_config || {}),
            headlineTop: heroTop,
            headlineAccent: heroAccent,
            subheadline: heroSub,
          },
        }),
      }),
      apiRequest('/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          key: 'store_config',
          value: {
            ...(settings.store_config || {}),
            freeShippingThresholdInr: Number(freeThreshold),
          },
        }),
      }),
    ]);
    pushToast({ type: 'success', title: 'Website Configuration Saved' });
    await loadAll();
  }

  const maxTrendRev = Math.max(
    1,
    ...(overview?.salesTrends.map((d) => d.revenueInr) || [1]),
  );

  return (
    <main className="min-h-screen bg-[#04050a] px-4 pb-20 pt-8 sm:px-6">
      <div className="mx-auto max-w-7xl">
        {/* Top Command Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl glass-panel-neon p-6">
          <div>
            <span className="font-mono-tech text-xs uppercase tracking-[0.2em] text-cyan-300">
              BRO TECH Command Center · RBAC Protected
            </span>
            <h1 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              Administrator & Business Intelligence Console
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'overview', label: 'Overview & BI', icon: BarChart3 },
              { id: 'products', label: 'Products & Stock', icon: Box },
              { id: 'orders', label: 'Orders', icon: ShoppingCart },
              { id: 'coupons', label: 'Coupons', icon: Tag },
              { id: 'campaigns', label: 'Banners', icon: Megaphone },
              { id: 'customers', label: 'Customers', icon: Users },
              { id: 'settings', label: 'Logs & Config', icon: Settings },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as AdminTab)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  tab === item.id
                    ? 'bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-[0_0_16px_rgba(147,51,234,0.5)]'
                    : 'border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white'
                }`}
              >
                <item.icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {loading && !overview ? (
          <div className="h-96 animate-pulse rounded-3xl bg-slate-900/50" />
        ) : (
          <>
            {/* TAB 1: OVERVIEW & BI */}
            {tab === 'overview' && overview && (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      label: 'Total Order Revenue',
                      value: formatInr(overview.metrics.totalRevenueInr),
                      sub: `${overview.metrics.totalOrders} total orders (includes demo seed)`,
                      accent: 'text-cyan-300',
                    },
                    {
                      label: 'Average Order Value',
                      value: formatInr(overview.metrics.averageOrderValueInr),
                      sub: `${overview.metrics.activeOrders} active shipments`,
                      accent: 'text-purple-300',
                    },
                    {
                      label: 'Registered Customers',
                      value: String(overview.metrics.totalCustomers),
                      sub: `${overview.metrics.newsletterCount} newsletter subscribers`,
                      accent: 'text-blue-300',
                    },
                    {
                      label: 'Low-Stock Alerts',
                      value: String(overview.metrics.lowStockCount),
                      sub: `${overview.metrics.totalProducts} active catalog SKUs`,
                      accent: overview.metrics.lowStockCount > 0 ? 'text-red-400' : 'text-emerald-300',
                    },
                  ].map((kpi) => (
                    <div key={kpi.label} className="rounded-2xl glass-panel p-5">
                      <div className="text-xs text-slate-400">{kpi.label}</div>
                      <div className={`mt-2 font-orbit text-2xl font-black ${kpi.accent}`}>
                        {kpi.value}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500">{kpi.sub}</div>
                    </div>
                  ))}
                </div>

                {/* Sales Trend Chart + Category Performance */}
                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="rounded-3xl glass-panel p-6 lg:col-span-7">
                    <h2 className="mb-4 font-display text-base font-bold text-white">
                      10-Day Revenue & Order Trend (PostgreSQL Live)
                    </h2>
                    <div className="flex h-48 items-end gap-2 border-b border-slate-800 pb-2">
                      {overview.salesTrends.map((pt) => {
                        const pct = Math.max(8, Math.round((pt.revenueInr / maxTrendRev) * 100));
                        return (
                          <div
                            key={pt.date}
                            className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                          >
                            <span className="font-mono-tech text-[10px] text-cyan-300 opacity-0 transition group-hover:opacity-100">
                              {formatInr(pt.revenueInr)}
                            </span>
                            <div className="flex w-full flex-1 items-end">
                              <div
                                className="w-full rounded-t-lg bg-gradient-to-t from-purple-600 via-blue-500 to-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.25)] transition-all"
                                style={{ height: `${pct}%` }}
                                title={`${pt.date}: ${formatInr(pt.revenueInr)} (${pt.orders} orders)`}
                              />
                            </div>
                            <span className="shrink-0 font-mono-tech text-[9px] text-slate-500">
                              {pt.date.slice(5)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-3xl glass-panel p-6 lg:col-span-5">
                    <h2 className="mb-4 font-display text-base font-bold text-white">
                      Category & Bestseller Intelligence
                    </h2>
                    <div className="space-y-3 text-xs">
                      {overview.categoryPerformance.map((cp) => (
                        <div key={cp.category} className="space-y-1">
                          <div className="flex justify-between">
                            <span className="font-semibold text-white">{cp.category}</span>
                            <span className="font-mono-tech text-cyan-300">
                              {formatInr(cp.revenueInr)} ({cp.units} units)
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-purple-500 to-cyan-400"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round(
                                    (cp.revenueInr /
                                      Math.max(1, overview.metrics.totalRevenueInr)) *
                                      100,
                                  ),
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Inventory Alerts & Recent Admin Activities */}
                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="rounded-3xl glass-panel p-6">
                    <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-white">
                      <AlertTriangle className="h-4 w-4 text-amber-400" /> Inventory Alerts
                    </h2>
                    <div className="space-y-2.5 text-xs">
                      {overview.lowStockAlerts.map((al) => (
                        <div
                          key={al.inventoryId}
                          className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-950/20 px-4 py-2.5"
                        >
                          <div>
                            <div className="font-semibold text-white">{al.productName}</div>
                            <div className="text-[11px] text-slate-400">
                              SKU: {al.sku} · {al.warehouseLocation}
                            </div>
                          </div>
                          <span className="rounded-full bg-red-600/30 px-3 py-1 font-mono-tech font-bold text-red-300">
                            {al.quantityAvailable} left
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-3xl glass-panel p-6">
                    <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-white">
                      <Activity className="h-4 w-4 text-cyan-400" /> Recent Activity Stream
                    </h2>
                    <div className="space-y-2 text-xs">
                      {overview.recentActivities.slice(0, 6).map((act) => (
                        <div
                          key={act.id}
                          className="flex items-start justify-between gap-2 rounded-xl bg-slate-950/60 px-3.5 py-2.5"
                        >
                          <div>
                            <span className="font-mono-tech text-[10px] text-purple-300">
                              {act.action}
                            </span>
                            <p className="text-slate-200">{act.summary}</p>
                          </div>
                          <span className="shrink-0 text-[10px] text-slate-500">
                            {new Date(act.createdAt).toLocaleDateString('en-IN')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: PRODUCTS & INVENTORY */}
            {tab === 'products' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap gap-2">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!newCatName.trim()) return;
                        await apiRequest('/admin/categories', {
                          method: 'POST',
                          body: JSON.stringify({
                            name: newCatName,
                            description: `${newCatName} flagship lineup`,
                            imageUrl: '/images/products/smartwatch-gadget.jpg',
                          }),
                        });
                        setNewCatName('');
                        pushToast({ type: 'success', title: 'Category Added' });
                        await loadAll();
                      }}
                      className="flex gap-1.5"
                    >
                      <input
                        type="text"
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        placeholder="New Category..."
                        className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                      />
                      <button
                        type="submit"
                        className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-cyan-300"
                      >
                        + Cat
                      </button>
                    </form>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!newBrandName.trim()) return;
                        await apiRequest('/admin/brands', {
                          method: 'POST',
                          body: JSON.stringify({
                            name: newBrandName,
                            tagline: 'Partner Hardware Brand',
                          }),
                        });
                        setNewBrandName('');
                        pushToast({ type: 'success', title: 'Brand Added' });
                        await loadAll();
                      }}
                      className="flex gap-1.5"
                    >
                      <input
                        type="text"
                        value={newBrandName}
                        onChange={(e) => setNewBrandName(e.target.value)}
                        placeholder="New Brand..."
                        className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                      />
                      <button
                        type="submit"
                        className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-purple-300"
                      >
                        + Brand
                      </button>
                    </form>
                  </div>

                  <button
                    type="button"
                    onClick={openCreateProduct}
                    className="neon-cta-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white"
                  >
                    <Plus className="h-4 w-4" /> Create Product
                  </button>
                </div>

                <div className="overflow-x-auto rounded-3xl glass-panel p-4">
                  <table className="w-full min-w-[760px] text-left text-xs">
                    <thead className="border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="py-3 pr-3">Product</th>
                        <th className="px-3 py-3">Category / Brand</th>
                        <th className="px-3 py-3">Price</th>
                        <th className="px-3 py-3">Stock</th>
                        <th className="px-3 py-3">Status</th>
                        <th className="py-3 pl-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {products.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-3">
                              <img
                                src={p.images[0]?.url || '/images/products/smartwatch-gadget.jpg'}
                                alt={p.name}
                                className="h-10 w-10 rounded-lg bg-white object-contain p-1"
                              />
                              <div>
                                <div className="font-semibold text-white">{p.name}</div>
                                <div className="font-mono-tech text-[11px] text-slate-400">
                                  {p.sku}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-slate-300">
                            {p.category?.name} · {p.brand?.name}
                          </td>
                          <td className="px-3 py-3 font-mono-tech font-bold text-cyan-300">
                            {formatInr(p.priceInr)}
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`font-mono-tech font-semibold ${
                                p.stockAvailable <= 5 ? 'text-amber-300' : 'text-emerald-300'
                              }`}
                            >
                              {p.stockAvailable}
                            </span>
                          </td>
                          <td className="px-3 py-3 uppercase text-slate-300">{p.status}</td>
                          <td className="py-3 pl-3 text-right">
                            <button
                              type="button"
                              onClick={() => openEditProduct(p)}
                              className="mr-2 rounded-lg border border-slate-700 p-1.5 text-cyan-300 hover:border-cyan-400"
                              aria-label={`Edit ${p.name}`}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteProduct(p.id, p.name)}
                              className="rounded-lg border border-slate-700 p-1.5 text-red-400 hover:border-red-500"
                              aria-label={`Delete ${p.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 3: ORDERS */}
            {tab === 'orders' && (
              <div className="space-y-4">
                {orders.map((ord) => (
                  <div key={ord.id} className="rounded-2xl glass-panel p-5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-3">
                      <div>
                        <span className="font-mono-tech text-sm font-bold text-cyan-300">
                          {ord.orderNumber}
                        </span>
                        <span className="ml-3 font-semibold text-white">{ord.customerName}</span>
                        <span className="ml-2 text-slate-400">
                          ({ord.customerPhone} · {ord.email})
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="rounded bg-purple-950/60 px-2.5 py-1 font-mono-tech text-[11px] text-purple-200">
                          {ord.paymentMode} / {ord.paymentStatus}
                        </span>
                        <span className="font-mono-tech text-base font-bold text-white">
                          {formatInr(ord.totalInr)}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
                      <div className="text-slate-300">
                        <Package className="mr-1.5 inline h-3.5 w-3.5 text-cyan-400" />
                        {ord.items.map((i) => `${i.productName} ×${i.quantity}`).join(', ')}
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="text-slate-400">Status:</label>
                        <select
                          value={ord.status}
                          onChange={(e) =>
                            updateOrderStatus(ord.id, e.target.value, ord.trackingNumber)
                          }
                          aria-label={`Update status for ${ord.orderNumber}`}
                          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          {[
                            'pending_confirmation',
                            'confirmed',
                            'processing',
                            'shipped',
                            'out_for_delivery',
                            'delivered',
                            'cancelled',
                          ].map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* TAB 4: COUPONS */}
            {tab === 'coupons' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-7">
                  {coupons.map((cp) => (
                    <div
                      key={cp.id}
                      className="flex items-center justify-between rounded-2xl glass-panel p-4 text-xs"
                    >
                      <div>
                        <div className="font-mono-tech text-sm font-bold text-cyan-300">
                          {cp.code}
                        </div>
                        <div className="text-slate-300">{cp.description}</div>
                        <div className="mt-1 text-[11px] text-slate-500">
                          Used {cp.usedCount} times · Min {formatInr(cp.minOrderInr)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/admin/coupons/${cp.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ isActive: !cp.isActive }),
                            });
                            await loadAll();
                          }}
                          className={`rounded-lg px-3 py-1 font-semibold ${
                            cp.isActive
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {cp.isActive ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/admin/coupons/${cp.id}`, { method: 'DELETE' });
                            await loadAll();
                          }}
                          className="p-1.5 text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <form onSubmit={createCoupon} className="space-y-3 rounded-3xl glass-panel p-5 lg:col-span-5">
                  <h2 className="font-display text-base font-bold text-white">Create Coupon</h2>
                  <input
                    type="text"
                    required
                    value={cCode}
                    onChange={(e) => setCCode(e.target.value.toUpperCase())}
                    placeholder="CODE (e.g., DIWALI20)"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono-tech text-xs uppercase text-white"
                  />
                  <input
                    type="text"
                    required
                    value={cDesc}
                    onChange={(e) => setCDesc(e.target.value)}
                    placeholder="Description"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={cType}
                      onChange={(e) => setCType(e.target.value as 'percent' | 'fixed')}
                      className="rounded-xl border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white"
                    >
                      <option value="percent">% Off</option>
                      <option value="fixed">₹ Flat</option>
                    </select>
                    <input
                      type="number"
                      required
                      value={cVal}
                      onChange={(e) => setCVal(Number(e.target.value))}
                      placeholder="Value"
                      className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="number"
                      required
                      value={cMin}
                      onChange={(e) => setCMin(Number(e.target.value))}
                      placeholder="Min INR"
                      className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="neon-cta-primary w-full rounded-xl py-2.5 text-xs font-bold text-white"
                  >
                    Create Coupon
                  </button>
                </form>
              </div>
            )}

            {/* TAB 5: CAMPAIGNS & BANNERS */}
            {tab === 'campaigns' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-7">
                  {campaigns.map((camp) => (
                    <div
                      key={camp.id}
                      className="flex items-center justify-between rounded-2xl glass-panel p-4 text-xs"
                    >
                      <div>
                        <span className="rounded bg-purple-600/25 px-2 py-0.5 font-mono-tech text-[10px] text-purple-200">
                          {camp.bannerType} · {camp.badgeText}
                        </span>
                        <div className="mt-1 font-display text-sm font-bold text-white">
                          {camp.title}
                        </div>
                        <div className="text-slate-400">{camp.subtitle}</div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/admin/campaigns/${camp.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isActive: !camp.isActive }),
                          });
                          await loadAll();
                        }}
                        className={`rounded-lg px-3 py-1 font-semibold ${
                          camp.isActive
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {camp.isActive ? 'Live' : 'Hidden'}
                      </button>
                    </div>
                  ))}
                </div>

                <form onSubmit={createCampaign} className="space-y-3 rounded-3xl glass-panel p-5 lg:col-span-5">
                  <h2 className="font-display text-base font-bold text-white">
                    Create Banner / Campaign
                  </h2>
                  <input
                    type="text"
                    required
                    value={campTitle}
                    onChange={(e) => setCampTitle(e.target.value)}
                    placeholder="Campaign Title"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    required
                    value={campSub}
                    onChange={(e) => setCampSub(e.target.value)}
                    placeholder="Subtitle"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={campBadge}
                      onChange={(e) => setCampBadge(e.target.value)}
                      placeholder="Badge (UP TO 40% OFF)"
                      className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                    <select
                      value={campType}
                      onChange={(e) =>
                        setCampType(e.target.value as 'announcement' | 'mid_banner' | 'flash_deal')
                      }
                      className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    >
                      <option value="mid_banner">Mid-Page Banner</option>
                      <option value="flash_deal">Flash Deal</option>
                      <option value="announcement">Announcement</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="neon-cta-primary w-full rounded-xl py-2.5 text-xs font-bold text-white"
                  >
                    Publish Campaign
                  </button>
                </form>
              </div>
            )}

            {/* TAB 6: CUSTOMERS */}
            {tab === 'customers' && (
              <div className="overflow-x-auto rounded-3xl glass-panel p-4">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="border-b border-slate-800 text-slate-400">
                    <tr>
                      <th className="py-3">Customer</th>
                      <th className="py-3">Role / Mode</th>
                      <th className="py-3">Orders</th>
                      <th className="py-3">Total Spend</th>
                      <th className="py-3 text-right">Account</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {customers.map((c) => (
                      <tr key={c.id}>
                        <td className="py-3">
                          <div className="font-semibold text-white">{c.name}</div>
                          <div className="text-slate-400">{c.email}</div>
                        </td>
                        <td className="py-3 uppercase text-slate-300">
                          {c.role} · {c.preferredMode}
                        </td>
                        <td className="py-3 font-mono-tech">{c.orderCount}</td>
                        <td className="py-3 font-mono-tech font-bold text-cyan-300">
                          {formatInr(c.totalSpentInr)}
                        </td>
                        <td className="py-3 text-right">
                          {c.id !== user.id && (
                            <button
                              type="button"
                              onClick={async () => {
                                await apiRequest(`/admin/customers/${c.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ isActive: !c.isActive }),
                                });
                                await loadAll();
                              }}
                              className={`rounded-lg px-3 py-1 font-semibold ${
                                c.isActive
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-red-500/20 text-red-300'
                              }`}
                            >
                              {c.isActive ? 'Active' : 'Suspended'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB 7: LOGS & WEBSITE CONFIGURATION */}
            {tab === 'settings' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <form onSubmit={saveWebsiteConfig} className="space-y-4 rounded-3xl glass-panel p-6 lg:col-span-5">
                  <h2 className="font-display text-lg font-bold text-white">
                    Live Storefront Configuration
                  </h2>
                  <div>
                    <label className="mb-1 block text-xs text-slate-300">
                      Announcement Bar Text
                    </label>
                    <input
                      type="text"
                      value={announcementText}
                      onChange={(e) => setAnnouncementText(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs text-slate-300">Hero Headline Top</label>
                      <input
                        type="text"
                        value={heroTop}
                        onChange={(e) => setHeroTop(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-slate-300">
                        Hero Headline Accent
                      </label>
                      <input
                        type="text"
                        value={heroAccent}
                        onChange={(e) => setHeroAccent(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-300">Hero Tagline</label>
                    <input
                      type="text"
                      value={heroSub}
                      onChange={(e) => setHeroSub(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-300">
                      Free Shipping Threshold (INR)
                    </label>
                    <input
                      type="number"
                      value={freeThreshold}
                      onChange={(e) => setFreeThreshold(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono-tech text-xs text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="neon-cta-primary w-full rounded-xl py-2.5 text-xs font-bold text-white"
                  >
                    Save Website Configuration
                  </button>
                </form>

                <div className="rounded-3xl glass-panel p-6 lg:col-span-7">
                  <h2 className="mb-4 font-display text-lg font-bold text-white">
                    Administrator Audit Logs
                  </h2>
                  <div className="max-h-96 space-y-2 overflow-y-auto text-xs">
                    {logs.map((lg) => (
                      <div
                        key={lg.id}
                        className="flex items-start justify-between gap-3 rounded-xl bg-slate-950/60 px-3.5 py-2.5"
                      >
                        <div>
                          <span className="font-mono-tech text-[10px] font-bold text-cyan-300">
                            {lg.action}
                          </span>
                          <p className="text-slate-200">{lg.summary}</p>
                        </div>
                        <span className="shrink-0 text-[10px] text-slate-500">
                          {new Date(lg.createdAt).toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Product Create/Edit Modal */}
      {prodModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={saveProduct}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl glass-panel-neon p-6"
          >
            <h2 className="mb-4 font-display text-xl font-bold text-white">
              {editingId ? 'Edit Product' : 'Create Flagship Product'}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <input
                type="text"
                required
                value={pSku}
                onChange={(e) => setPSku(e.target.value)}
                placeholder="SKU"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
              <input
                type="text"
                required
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="Product Name"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
              <input
                type="text"
                required
                value={pSubtitle}
                onChange={(e) => setPSubtitle(e.target.value)}
                placeholder="Short Spec Tagline"
                className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
              <select
                value={pCategoryId}
                onChange={(e) => setPCategoryId(Number(e.target.value))}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <select
                value={pBrandId}
                onChange={(e) => setPBrandId(Number(e.target.value))}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                required
                value={pPrice}
                onChange={(e) => setPPrice(Number(e.target.value))}
                placeholder="Selling Price INR"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
              <input
                type="number"
                value={pCompareAt}
                onChange={(e) => setPCompareAt(e.target.value)}
                placeholder="MRP Compare-At INR"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
              <input
                type="number"
                required
                value={pStock}
                onChange={(e) => setPStock(Number(e.target.value))}
                placeholder="Available Stock"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  required
                  value={pImgUrl}
                  onChange={(e) => setPImgUrl(e.target.value)}
                  placeholder="Image URL"
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                />
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-cyan-200">
                  <Upload className="h-3.5 w-3.5" />
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
              </div>
              <textarea
                required
                rows={3}
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
                placeholder="Detailed description..."
                className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
              <div className="sm:col-span-2 flex flex-wrap gap-4 py-1 text-slate-200">
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={pFeatured} onChange={(e) => setPFeatured(e.target.checked)} />
                  Featured
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={pBestseller} onChange={(e) => setPBestseller(e.target.checked)} />
                  Bestseller
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={pNew} onChange={(e) => setPNew(e.target.checked)} />
                  New Arrival
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={pLimited} onChange={(e) => setPLimited(e.target.checked)} />
                  Limited Offer
                </label>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setProdModalOpen(false)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button type="submit" className="neon-cta-primary rounded-xl px-5 py-2 text-xs font-bold text-white">
                Save Product
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
