import { count } from 'drizzle-orm';
import type { NeonHttpDatabase } from 'drizzle-orm/neon-http';
import type { PgliteDatabase } from 'drizzle-orm/pglite';
import * as schema from './schema';
import {
  addresses,
  adminActivityLogs,
  brands,
  categories,
  coupons,
  customerProfiles,
  inventory,
  orderItems,
  orders,
  productImages,
  products,
  productVariants,
  promotionalCampaigns,
  reviews,
  siteSettings,
  users,
} from './schema';

export type AnyPgDb = NeonHttpDatabase<typeof schema> | PgliteDatabase<typeof schema>;

export interface SeedOptions {
  hashPassword: (password: string) => Promise<string>;
  adminEmail?: string;
  adminPassword?: string;
  customerPassword?: string;
}

export async function seedDatabase(db: AnyPgDb, opts: SeedOptions): Promise<{ seeded: boolean }> {
  const existing = await db.select({ value: count() }).from(categories);
  if (Number(existing[0]?.value ?? 0) > 0) {
    return { seeded: false };
  }

  const adminPassHash = await opts.hashPassword(opts.adminPassword || 'BroTechAdmin!2026');
  const customerPassHash = await opts.hashPassword(opts.customerPassword || 'BroTechUser!2026');

  // 1. Users
  const [adminUser, demoCustomer] = await db
    .insert(users)
    .values([
      {
        email: (opts.adminEmail || 'admin@brotech.in').toLowerCase(),
        passwordHash: adminPassHash,
        name: 'BRO TECH Operations Desk',
        phone: '8847806091',
        role: 'admin',
        isActive: true,
      },
      {
        email: 'customer@brotech.in',
        passwordHash: customerPassHash,
        name: 'Aarav Mohanty',
        phone: '9437012345',
        role: 'customer',
        isActive: true,
      },
    ])
    .returning();

  await db.insert(customerProfiles).values([
    {
      userId: adminUser.id,
      loyaltyTier: 'Executive Admin',
      preferredMode: 'wholesale',
      companyName: 'BRO TECH Jaleswar Flagship',
      newsletterOptIn: true,
    },
    {
      userId: demoCustomer.id,
      loyaltyTier: 'Neon Elite Member',
      preferredMode: 'retail',
      companyName: 'Mohanty Aerial Studio',
      newsletterOptIn: true,
    },
  ]);

  await db.insert(addresses).values([
    {
      userId: demoCustomer.id,
      label: 'Studio HQ',
      fullName: 'Aarav Mohanty',
      phone: '9437012345',
      line1: 'Plot 42, Sahid Nagar Main Road',
      line2: 'Near Esplanade One',
      city: 'Bhubaneswar',
      state: 'Odisha',
      postalCode: '751007',
      country: 'India',
      isDefault: true,
    },
    {
      userId: demoCustomer.id,
      label: 'Balasore Branch',
      fullName: 'Aarav Mohanty',
      phone: '9437012345',
      line1: 'OT Road, Cinema Bazar',
      line2: 'Opp. Town Hall',
      city: 'Balasore',
      state: 'Odisha',
      postalCode: '756001',
      country: 'India',
      isDefault: false,
    },
  ]);

  // 2. Categories (using user-supplied images in public/images/products/)
  const insertedCategories = await db
    .insert(categories)
    .values([
      {
        name: 'Drones',
        slug: 'drones',
        description: '4K & 8K autonomous aerial cinema drones with obstacle avoidance.',
        imageUrl: '/images/products/drone-pro.jpg',
        accentColor: '#9333ea',
        sortOrder: 1,
        isFeatured: true,
      },
      {
        name: 'Cameras',
        slug: 'cameras',
        description: '8K cinema mirrorless bodies & dual-screen rugged action optics.',
        imageUrl: '/images/products/camera-mirrorless.jpg',
        accentColor: '#2563eb',
        sortOrder: 2,
        isFeatured: true,
      },
      {
        name: 'RC Cars',
        slug: 'rc-cars',
        description: 'High-speed brushless 4WD off-road buggies, crawlers & stunt trucks.',
        imageUrl: '/images/products/rc-crawler-red.jpg',
        accentColor: '#ef4444',
        sortOrder: 3,
        isFeatured: true,
      },
      {
        name: 'Gadgets',
        slug: 'gadgets',
        description: 'Titanium AMOLED smartwatches & next-gen connected wearables.',
        imageUrl: '/images/products/smartwatch-gadget.jpg',
        accentColor: '#a855f7',
        sortOrder: 4,
        isFeatured: true,
      },
      {
        name: 'Gimbals',
        slug: 'gimbals',
        description: '3-axis motorized cinema stabilizers for smartphones & mirrorless rigs.',
        imageUrl: '/images/products/gimbal-3axis.jpg',
        accentColor: '#06b6d4',
        sortOrder: 5,
        isFeatured: true,
      },
      {
        name: 'M3 Max & Kits',
        slug: 'm3-max',
        description: 'Hard-shell field transport cases, smart charging hubs & pro kits.',
        imageUrl: '/images/products/accessories-case.svg',
        accentColor: '#7c3aed',
        sortOrder: 6,
        isFeatured: true,
      },
      {
        name: 'Games',
        slug: 'games',
        description: 'Handheld OLED cyber consoles & precision pro wireless controllers.',
        imageUrl: '/images/products/gaming-console.jpg',
        accentColor: '#22d3ee',
        sortOrder: 7,
        isFeatured: true,
      },
      {
        name: 'Massagers',
        slug: 'massagers',
        description: 'Deep-tissue 30-speed brushless percussion guns & recovery tech.',
        imageUrl: '/images/products/massage-gun.jpg',
        accentColor: '#3b82f6',
        sortOrder: 8,
        isFeatured: true,
      },
    ])
    .returning();

  const catBySlug = Object.fromEntries(insertedCategories.map((c) => [c.slug, c]));

  // 3. Brands
  const insertedBrands = await db
    .insert(brands)
    .values([
      {
        name: 'DJI',
        slug: 'dji',
        tagline: 'Flagship Aerial & Gimbal Precision',
        country: 'Global',
        isFeatured: true,
      },
      {
        name: 'ApexAero',
        slug: 'apex-aero',
        tagline: 'Autonomous Carbon Flight Systems',
        country: 'Singapore',
        isFeatured: true,
      },
      {
        name: 'Traxxas Pro',
        slug: 'traxxas-pro',
        tagline: 'High-Torque Brushless RC Engineering',
        country: 'USA',
        isFeatured: true,
      },
      {
        name: 'Sony Alpha',
        slug: 'sony-alpha',
        tagline: 'Full-Frame 8K Cinema Optics',
        country: 'Japan',
        isFeatured: true,
      },
      {
        name: 'Zhiyun',
        slug: 'zhiyun',
        tagline: '3-Axis Motorized Cinema Stabilization',
        country: 'Global',
        isFeatured: true,
      },
      {
        name: 'BroTech Lab',
        slug: 'brotech-lab',
        tagline: 'Jaleswar Curated Flagship Tech Series',
        country: 'India',
        isFeatured: true,
      },
    ])
    .returning();

  const brandBySlug = Object.fromEntries(insertedBrands.map((b) => [b.slug, b]));

  // 4. Products (12 flagship products spanning all 8 categories)
  const catalogSeed = [
    {
      sku: 'BT-DRN-X1',
      name: 'ApexAir X1 Carbon CineDrone 8K',
      slug: 'apexair-x1-carbon-cinedrone-8k',
      subtitle: 'Tri-Camera 1-Inch CMOS · 46 Min Flight · 20km O4 Telemetry',
      description:
        'Engineered for cinematic aerial mastery. The ApexAir X1 combines aerospace T800 carbon-fiber arms with a 3-axis stabilized 8K ProRes gimbal, omnidirectional LiDAR obstacle sensing, and whisper-quiet neon telemetry rotors.',
      highlights: [
        '8K 60fps HDR Hasselblad-grade optical array',
        '360° LiDAR + dual-vision night obstacle avoidance',
        '46-minute intelligent high-density LiPo endurance',
        'Foldable magnesium-carbon airframe (895g)',
      ],
      specs: [
        { group: 'Camera & Optics', label: 'Sensor', value: '1-Inch 48MP CMOS' },
        { group: 'Camera & Optics', label: 'Max Video', value: '8K @ 60fps / 4K @ 120fps' },
        { group: 'Flight Performance', label: 'Max Flight Time', value: '46 Minutes' },
        { group: 'Flight Performance', label: 'Transmission Range', value: '20 km Low-Latency HD' },
        { group: 'Build', label: 'Airframe', value: 'Matte Carbon Fiber + Titanium Gimbal' },
      ],
      categorySlug: 'drones',
      brandSlug: 'dji',
      priceInr: 49999,
      compareAtPriceInr: 69999,
      wholesaleMinQty: 3,
      wholesalePriceInr: 44500,
      stock: 18,
      isFeatured: true,
      isBestseller: true,
      isNewArrival: true,
      isLimitedOffer: true,
      images: [
        { url: '/images/products/drone-pro.jpg', altText: 'ApexAir X1 Carbon CineDrone Studio Front', isPrimary: true },
        { url: '/images/hero/hero-drones.jpg', altText: 'ApexAir X1 Alpine Flight Action', isPrimary: false },
        { url: '/images/products/drone-fpv.jpg', altText: 'ApexAir X1 Gimbal Optic Close-Up', isPrimary: false },
      ],
      variants: [
        { sku: 'BT-DRN-X1-STD', name: 'Obsidian Standard Kit', priceDeltaInr: 0, colorHex: '#1e293b', isDefault: true, stock: 12 },
        { sku: 'BT-DRN-X1-FMC', name: 'Neon Fly-More 3-Battery Combo', priceDeltaInr: 12000, colorHex: '#9333ea', isDefault: false, stock: 6 },
      ],
    },
    {
      sku: 'BT-DRN-S2',
      name: 'AeroPulse Mini 4K Pro FPV',
      slug: 'aeropulse-mini-4k-pro-fpv',
      subtitle: 'Sub-249g Ultra-Portable · 4K/60 Vertical & Landscape · GPS Return',
      description:
        'Ultra-compact travel powerhouse weighing under 249g. Built for creators across India seeking effortless 4K HDR vertical reels, automated ActiveTrack locking, and Wind-Resistance Level 5 stability.',
      highlights: [
        'True vertical 4K/60fps rotating gimbal',
        'Sub-249g nano category portable design',
        '38-minute endurance per intelligent battery',
        'Includes neon smart-screen controller',
      ],
      specs: [
        { group: 'Optics', label: 'Resolution', value: '4K @ 60fps HDR' },
        { group: 'Flight', label: 'Takeoff Weight', value: '248 g' },
        { group: 'Battery', label: 'Endurance', value: '38 Minutes' },
      ],
      categorySlug: 'drones',
      brandSlug: 'apex-aero',
      priceInr: 19999,
      compareAtPriceInr: 24999,
      wholesaleMinQty: 5,
      wholesalePriceInr: 17499,
      stock: 26,
      isFeatured: true,
      isBestseller: true,
      isNewArrival: false,
      isLimitedOffer: false,
      images: [
        { url: '/images/products/drone-fpv.jpg', altText: 'AeroPulse Mini 4K Pro FPV', isPrimary: true },
        { url: '/images/products/drone-pro.jpg', altText: 'AeroPulse Mini Studio View', isPrimary: false },
        { url: '/images/hero/hero-drones.jpg', altText: 'AeroPulse Aerial Telemetry', isPrimary: false },
      ],
      variants: [
        { sku: 'BT-DRN-S2-CY', name: 'Cyan Pulse Single Pack', priceDeltaInr: 0, colorHex: '#06b6d4', isDefault: true, stock: 18 },
        { sku: 'BT-DRN-S2-DUO', name: 'Dual Battery Creator Pack', priceDeltaInr: 4500, colorHex: '#2563eb', isDefault: false, stock: 8 },
      ],
    },
    {
      sku: 'BT-CAM-SL1',
      name: 'SolarGuard 4K Dual-Lens Security Cam',
      slug: 'solarguard-4k-dual-lens-security-cam',
      subtitle: 'Monocrystalline Solar Array · 360° PTZ + Wide Static Lens · 4G/Wi-Fi',
      description:
        'Autonomous perimeter surveillance powered by continuous solar harvesting. Features dual synchronized 4K sensors, full-color night vision spotlights, AI human-vehicle classification, and IP67 monsoon weatherproofing.',
      highlights: [
        'Dual 4K lens: 130° wide overview + 8x PTZ zoom',
        'High-efficiency detachable solar panel + 14,400mAh bank',
        'Color night vision with active siren deterrent',
        'Supports dual-band Wi-Fi & 4G SIM for remote sites',
      ],
      specs: [
        { group: 'Optics', label: 'Dual Sensors', value: '2 x 4K UHD CMOS' },
        { group: 'Power', label: 'Solar + Battery', value: '8W Solar + 14,400mAh Li-Ion' },
        { group: 'Protection', label: 'Ingress Rating', value: 'IP67 Weatherproof' },
      ],
      categorySlug: 'cameras',
      brandSlug: 'brotech-lab',
      priceInr: 8999,
      compareAtPriceInr: 12999,
      wholesaleMinQty: 5,
      wholesalePriceInr: 7499,
      stock: 34,
      isFeatured: true,
      isBestseller: true,
      isNewArrival: true,
      isLimitedOffer: false,
      images: [
        { url: '/images/products/action-camera.jpg', altText: 'Dual-Screen 4K Action & Solar Cam', isPrimary: true },
        { url: '/images/products/camera-mirrorless.jpg', altText: 'Optical Sensor Detail', isPrimary: false },
      ],
      variants: [
        { sku: 'BT-CAM-SL1-W', name: 'Wi-Fi Dual-Band Edition', priceDeltaInr: 0, colorHex: '#2563eb', isDefault: true, stock: 20 },
        { sku: 'BT-CAM-SL1-4G', name: '4G LTE SIM + Solar Edition', priceDeltaInr: 2000, colorHex: '#06b6d4', isDefault: false, stock: 14 },
      ],
    },
    {
      sku: 'BT-CAM-A8K',
      name: 'AlphaCinema Z8 Mirrorless Hybrid',
      slug: 'alphacinema-z8-mirrorless-hybrid',
      subtitle: '8K RAW Video · Dual BIONZ Neural Engine · 5-Axis IBIS',
      description:
        'Flagship hybrid body tailored for commercial filmmakers and high-end content studios. Delivers 15+ stops of dynamic range, real-time AI subject eye-tracking, and dual CFexpress Type-B recording.',
      highlights: [
        '45.7MP stacked full-frame BSI CMOS sensor',
        'Internal 12-bit 8K N-RAW & 4K 120p slow motion',
        'Magnesium alloy dark stealth chassis',
      ],
      specs: [
        { group: 'Sensor', label: 'Format', value: '35mm Full-Frame 45.7MP' },
        { group: 'Stabilization', label: 'IBIS', value: '8-Stop 5-Axis Optical' },
        { group: 'Connectivity', label: 'I/O', value: 'Full HDMI, Dual USB-C, Wi-Fi 6E' },
      ],
      categorySlug: 'cameras',
      brandSlug: 'sony-alpha',
      priceInr: 114999,
      compareAtPriceInr: 139999,
      wholesaleMinQty: 2,
      wholesalePriceInr: 105000,
      stock: 4,
      isFeatured: true,
      isBestseller: false,
      isNewArrival: true,
      isLimitedOffer: true,
      images: [
        { url: '/images/products/camera-mirrorless.jpg', altText: 'AlphaCinema Z8 Body Front', isPrimary: true },
        { url: '/images/products/action-camera.jpg', altText: 'AlphaCinema Z8 Companion Action Optic', isPrimary: false },
      ],
      variants: [
        { sku: 'BT-CAM-A8K-BD', name: 'Body Only Stealth Black', priceDeltaInr: 0, colorHex: '#0f172a', isDefault: true, stock: 4 },
      ],
    },
    {
      sku: 'BT-RC-900',
      name: 'Hyperion 4WD Brushless RC Buggy 6S',
      slug: 'hyperion-4wd-brushless-rc-buggy-6s',
      subtitle: '85 km/h Peak Speed · CNC Alloy Chassis · Oil-Filled Shocks',
      description:
        'Extreme off-road telemetry machine built with 2200KV brushless propulsion, metal-gear planetary differentials, front neon LED racing bar, and waterproof 150A ESC.',
      highlights: [
        '85+ km/h calibrated GPS speed on 4S/6S LiPo',
        'CNC 6061-T6 aluminum shock towers & steel CVD shafts',
        '2.4GHz 4-channel telemetry pistol transmitter included',
      ],
      specs: [
        { group: 'Drivetrain', label: 'Motor', value: '2200KV Sensorless Brushless' },
        { group: 'Performance', label: 'Top Speed', value: '85 km/h' },
        { group: 'Chassis', label: 'Scale', value: '1:10 Carbon-Alloy Hybrid' },
      ],
      categorySlug: 'rc-cars',
      brandSlug: 'traxxas-pro',
      priceInr: 12999,
      compareAtPriceInr: 16999,
      wholesaleMinQty: 4,
      wholesalePriceInr: 10999,
      stock: 15,
      isFeatured: true,
      isBestseller: true,
      isNewArrival: true,
      isLimitedOffer: false,
      images: [
        { url: '/images/products/rc-crawler-red.jpg', altText: 'Hyperion 4WD Brushless RC Buggy', isPrimary: true },
        { url: '/images/hero/hero-rc-cars.jpg', altText: 'Hyperion Neon Track Action', isPrimary: false },
        { url: '/images/products/rc-monster-truck.jpg', altText: 'Hyperion All-Terrain Variant', isPrimary: false },
      ],
      variants: [
        { sku: 'BT-RC-900-RD', name: 'Crimson Neon Track Edition', priceDeltaInr: 0, colorHex: '#ef4444', isDefault: true, stock: 9 },
        { sku: 'BT-RC-900-PR', name: 'Ultraviolet Carbon Edition', priceDeltaInr: 1500, colorHex: '#9333ea', isDefault: false, stock: 6 },
      ],
    },
    {
      sku: 'BT-RC-DRF',
      name: 'Vortex Drift Spec AWD Hypercar 1:14',
      slug: 'vortex-drift-spec-awd-hypercar',
      subtitle: 'Proportional Gyro Assist · Interchangeable Drift Slicks · Underbody Glow',
      description:
        'Precision street-drift RC machine featuring built-in electronic steering gyro stabilization, proportional throttle curves, and swappable rubber/polycarbonate drift wheels.',
      highlights: [
        'Integrated micro-gyro for effortless apex drifts',
        'Controlled cyan & purple underbody chassis LEDs',
        'Dual 2S batteries for 45 minutes run time',
      ],
      specs: [
        { group: 'Control', label: 'Assist', value: 'Adjustable 3-Axis Drift Gyro' },
        { group: 'Speed', label: 'Max Speed', value: '52 km/h' },
        { group: 'Scale', label: 'Chassis', value: '1:14 AWD Alloy' },
      ],
      categorySlug: 'rc-cars',
      brandSlug: 'traxxas-pro',
      priceInr: 4999,
      compareAtPriceInr: 6999,
      wholesaleMinQty: 6,
      wholesalePriceInr: 4199,
      stock: 28,
      isFeatured: false,
      isBestseller: true,
      isNewArrival: true,
      isLimitedOffer: false,
      images: [
        { url: '/images/products/rc-monster-truck.jpg', altText: 'Vortex 4WD Monster Truck & Drift Spec', isPrimary: true },
        { url: '/images/products/rc-remote-toy.jpg', altText: '2.4GHz Transmitter & Stunt Truck', isPrimary: false },
      ],
      variants: [
        { sku: 'BT-RC-DRF-BL', name: 'Electric Blue Cyber', priceDeltaInr: 0, colorHex: '#2563eb', isDefault: true, stock: 28 },
      ],
    },
    {
      sku: 'BT-GMB-3P',
      name: 'Zhiyun Axis-3 Pro Carbon Gimbal',
      slug: 'zhiyun-axis-3-pro-carbon-gimbal',
      subtitle: '3.2kg Payload · AI Magnetic Tracker · Built-in Bi-Color Fill Light',
      description:
        'Cinema-grade 3-axis motorized gimbal engineered from carbon composite to keep mirrorless cameras and flagship phones razor-smooth through high-speed tracking shots.',
      highlights: [
        'Quick-switch native vertical & landscape lock',
        'OLED status screen + tactile focus wheel',
        '14-hour PD fast-charge runtime',
      ],
      specs: [
        { group: 'Payload', label: 'Max Load', value: '3.2 kg Mirrorless / Phone' },
        { group: 'Battery', label: 'Runtime', value: '14 Hours (PD 24W)' },
        { group: 'Weight', label: 'Unit Mass', value: '980 g Carbon' },
      ],
      categorySlug: 'gimbals',
      brandSlug: 'zhiyun',
      priceInr: 12999,
      compareAtPriceInr: 18999,
      wholesaleMinQty: 4,
      wholesalePriceInr: 10999,
      stock: 19,
      isFeatured: true,
      isBestseller: true,
      isNewArrival: false,
      isLimitedOffer: true,
      images: [
        { url: '/images/products/gimbal-3axis.jpg', altText: 'Zhiyun Axis-3 Pro Carbon Gimbal', isPrimary: true },
      ],
      variants: [
        { sku: 'BT-GMB-3P-STD', name: 'Standard Stabilizer Kit', priceDeltaInr: 0, colorHex: '#06b6d4', isDefault: true, stock: 12 },
        { sku: 'BT-GMB-3P-PRO', name: 'Creator Pro AI + Carbon Case', priceDeltaInr: 3500, colorHex: '#9333ea', isDefault: false, stock: 7 },
      ],
    },
    {
      sku: 'BT-GAD-TW1',
      name: 'BroTech Titan Watch Ultra + Spatial Pods',
      slug: 'brotech-titan-watch-ultra-spatial-pods',
      subtitle: 'Sapphire 1.5" AMOLED · 14-Day Battery · ANC 48dB Spatial Audio Bundle',
      description:
        'Curated smart wearables flagship bundle combining a Grade-5 titanium AMOLED smartwatch with dual-driver 48dB hybrid ANC spatial earbuds.',
      highlights: [
        '2,200-nit sapphire AMOLED always-on display',
        'Bluetooth 5.4 lossless calling & GPS route telemetry',
        'IP68 + 5ATM dive-rated titanium housing',
      ],
      specs: [
        { group: 'Display', label: 'Panel', value: '1.5-inch LTPO AMOLED 60Hz' },
        { group: 'Audio', label: 'ANC', value: '48dB Hybrid Spatial ANC' },
        { group: 'Battery', label: 'Endurance', value: '14 Days Watch / 36h Pods' },
      ],
      categorySlug: 'gadgets',
      brandSlug: 'brotech-lab',
      priceInr: 6999,
      compareAtPriceInr: 10999,
      wholesaleMinQty: 5,
      wholesalePriceInr: 5799,
      stock: 42,
      isFeatured: true,
      isBestseller: true,
      isNewArrival: true,
      isLimitedOffer: false,
      images: [
        { url: '/images/products/smartwatch-gadget.jpg', altText: 'Titan Watch Ultra AMOLED Smart Wearable', isPrimary: true },
      ],
      variants: [
        { sku: 'BT-GAD-TW1-TI', name: 'Raw Titanium + Cyan', priceDeltaInr: 0, colorHex: '#06b6d4', isDefault: true, stock: 26 },
        { sku: 'BT-GAD-TW1-OB', name: 'Midnight Obsidian + Purple', priceDeltaInr: 500, colorHex: '#9333ea', isDefault: false, stock: 16 },
      ],
    },
    {
      sku: 'BT-M3M-01',
      name: 'M3 Max CyberHub Studio Dock & Power Rig',
      slug: 'm3-max-cyberhub-studio-dock-power-rig',
      subtitle: '140W GaN Neural Dock · Dual 8K DisplayPort · 40Gbps NVMe Enclosure',
      description:
        'Built specifically for high-throughput creative desks and M3 Max workflows. Integrates a 40Gbps PCIe NVMe slot, 2.5GbE LAN, 140W GaN delivery, and active vapor-chamber cooling.',
      highlights: [
        '40Gbps Thunderbolt/USB4 host link with 140W PD',
        'Tool-free M.2 NVMe up to 8TB ultra-fast scratch disk',
        'OLED live wattage & thermal telemetry monitor',
      ],
      specs: [
        { group: 'Throughput', label: 'Host Interface', value: '40Gbps USB4 / TB4' },
        { group: 'Power', label: 'GaN Output', value: '140W PD 3.1' },
        { group: 'Storage', label: 'Internal Bay', value: 'M.2 2280 NVMe Gen4' },
      ],
      categorySlug: 'm3-max',
      brandSlug: 'brotech-lab',
      priceInr: 29999,
      compareAtPriceInr: 36999,
      wholesaleMinQty: 3,
      wholesalePriceInr: 25999,
      stock: 11,
      isFeatured: true,
      isBestseller: false,
      isNewArrival: true,
      isLimitedOffer: true,
      images: [
        { url: '/images/products/accessories-case.svg', altText: 'M3 Max Hard-Shell Field Case & Charging Hub', isPrimary: true },
      ],
      variants: [
        { sku: 'BT-M3M-01-BASE', name: '140W Studio Hub Only', priceDeltaInr: 0, colorHex: '#7c3aed', isDefault: true, stock: 8 },
        { sku: 'BT-M3M-01-2TB', name: 'With 2TB Gen4 NVMe Pre-Installed', priceDeltaInr: 11000, colorHex: '#22d3ee', isDefault: false, stock: 3 },
      ],
    },
    {
      sku: 'BT-GAM-CP1',
      name: 'Phantom Hall-Effect Wireless Pro Controller',
      slug: 'phantom-hall-effect-wireless-pro-controller',
      subtitle: 'Zero-Drift Magnetic Joysticks · 1000Hz Polling · Micro-Switch Triggers',
      description:
        'Precision multi-platform controller featuring zero-deadzone Hall-Effect analog modules, mechanical tactile face switches, 4 remappable alloy paddles, and subtle cyan touch-bar.',
      highlights: [
        'Zero-drift Hall-Effect magnetic joysticks & triggers',
        '1000Hz ultra-low-latency 2.4GHz dongle included',
        'Compatible with PC, Console, Android & iOS',
      ],
      specs: [
        { group: 'Input', label: 'Sticks', value: 'Dual Hall-Effect Zero Drift' },
        { group: 'Polling', label: 'Wireless Rate', value: '1000Hz 2.4GHz / BT 5.3' },
        { group: 'Battery', label: 'Capacity', value: '1200mAh (28h Playtime)' },
      ],
      categorySlug: 'games',
      brandSlug: 'brotech-lab',
      priceInr: 3999,
      compareAtPriceInr: 5999,
      wholesaleMinQty: 6,
      wholesalePriceInr: 3299,
      stock: 31,
      isFeatured: false,
      isBestseller: true,
      isNewArrival: true,
      isLimitedOffer: false,
      images: [
        { url: '/images/products/gaming-console.jpg', altText: 'Phantom Handheld Console & Pro Controller', isPrimary: true },
      ],
      variants: [
        { sku: 'BT-GAM-CP1-BLK', name: 'Obsidian Matte Black', priceDeltaInr: 0, colorHex: '#1e293b', isDefault: true, stock: 31 },
      ],
    },
    {
      sku: 'BT-MSG-P1',
      name: 'PulseCore Pro Brushless Deep-Tissue Massager',
      slug: 'pulsecore-pro-brushless-deep-tissue-massager',
      subtitle: '60 lbs Stall Force · 12mm Amplitude · Whisper-Quiet 38dB Motor',
      description:
        'Flagship myofascial percussion therapy device engineered for athletes and daily recovery. Features smart pressure-sensing LED torque ring, 6 anodized attachments, and USB-C PD charging.',
      highlights: [
        '60 lbs high-torque 3200 RPM brushless motor',
        '6 interchangeable ergonomic titanium & silicone heads',
        'Smart pressure feedback LED ring + carry hardcase',
      ],
      specs: [
        { group: 'Motor', label: 'Amplitude', value: '12mm Deep Percussion' },
        { group: 'Acoustic', label: 'Noise Floor', value: '38 dB QuietGlide' },
        { group: 'Power', label: 'Battery', value: '6-Hour Li-Ion USB-C' },
      ],
      categorySlug: 'massagers',
      brandSlug: 'brotech-lab',
      priceInr: 2499,
      compareAtPriceInr: 4499,
      wholesaleMinQty: 8,
      wholesalePriceInr: 1899,
      stock: 48,
      isFeatured: true,
      isBestseller: true,
      isNewArrival: false,
      isLimitedOffer: true,
      images: [
        { url: '/images/products/massage-gun.jpg', altText: 'PulseCore Pro 30-Speed Brushless Massager', isPrimary: true },
      ],
      variants: [
        { sku: 'BT-MSG-P1-GRP', name: 'Anodized Graphite + 6 Heads', priceDeltaInr: 0, colorHex: '#3b82f6', isDefault: true, stock: 48 },
      ],
    },
    {
      sku: 'BT-RC-STN2',
      name: 'StuntMaster 2.4GHz RC Buggy + Pistol Grip',
      slug: 'stuntmaster-2-4ghz-rc-buggy-pistol-grip',
      subtitle: 'Proportional 2.4GHz Steering Wheel · High-Torque Off-Road Tires',
      description:
        'Rugged all-terrain RC stunt crawler paired with an ergonomic 2.4GHz foam-wheel pistol transmitter for zero-interference multi-car racing.',
      highlights: [
        'Proportional 2.4GHz pistol-grip wheel transmitter included',
        'Reinforced roll cage & high-grip orange beadlock tires',
        'Dual-battery fast USB charging system',
      ],
      specs: [
        { group: 'Control', label: 'Transmitter', value: '2.4GHz Proportional Pistol Grip' },
        { group: 'Suspension', label: 'Shocks', value: 'Independent Coilover' },
        { group: 'Battery', label: 'Runtime', value: '35 Minutes' },
      ],
      categorySlug: 'rc-cars',
      brandSlug: 'traxxas-pro',
      priceInr: 3499,
      compareAtPriceInr: 4999,
      wholesaleMinQty: 5,
      wholesalePriceInr: 2899,
      stock: 3, // Deliberately low stock so Admin Inventory Alert badge lights up!
      isFeatured: false,
      isBestseller: false,
      isNewArrival: true,
      isLimitedOffer: false,
      images: [
        { url: '/images/products/rc-remote-toy.jpg', altText: 'StuntMaster 2.4GHz RC Buggy & Transmitter', isPrimary: true },
        { url: '/images/products/rc-crawler-red.jpg', altText: 'RC Off-Road Chassis View', isPrimary: false },
      ],
      variants: [
        { sku: 'BT-RC-STN2-OR', name: 'Solar Orange Stunt', priceDeltaInr: 0, colorHex: '#f97316', isDefault: true, stock: 3 },
      ],
    },
  ];

  const createdProductIds: Record<string, { id: number; priceInr: number; sku: string; name: string; imageUrl: string }> = {};

  for (const item of catalogSeed) {
    const [prod] = await db
      .insert(products)
      .values({
        sku: item.sku,
        name: item.name,
        slug: item.slug,
        subtitle: item.subtitle,
        description: item.description,
        highlights: item.highlights,
        specs: item.specs,
        categoryId: catBySlug[item.categorySlug].id,
        brandId: brandBySlug[item.brandSlug].id,
        priceInr: item.priceInr,
        compareAtPriceInr: item.compareAtPriceInr,
        wholesaleMinQty: item.wholesaleMinQty,
        wholesalePriceInr: item.wholesalePriceInr,
        isFeatured: item.isFeatured,
        isBestseller: item.isBestseller,
        isNewArrival: item.isNewArrival,
        isLimitedOffer: item.isLimitedOffer,
        offerEndsAt: item.isLimitedOffer ? new Date(Date.now() + 1000 * 60 * 60 * 72) : null,
        ratingAvg: 4.8,
        reviewCount: 2,
        status: 'active',
      })
      .returning();

    createdProductIds[item.slug] = {
      id: prod.id,
      priceInr: prod.priceInr,
      sku: prod.sku,
      name: prod.name,
      imageUrl: item.images[0].url,
    };

    await db.insert(productImages).values(
      item.images.map((img, idx) => ({
        productId: prod.id,
        url: img.url,
        altText: img.altText,
        sortOrder: idx,
        isPrimary: img.isPrimary,
      })),
    );

    const insertedVariants = await db
      .insert(productVariants)
      .values(
        item.variants.map((v) => ({
          productId: prod.id,
          sku: v.sku,
          name: v.name,
          attributes: { edition: v.name },
          priceDeltaInr: v.priceDeltaInr,
          colorHex: v.colorHex,
          isDefault: v.isDefault,
        })),
      )
      .returning();

    for (let idx = 0; idx < insertedVariants.length; idx++) {
      const variant = insertedVariants[idx];
      const vSeed = item.variants[idx];
      await db.insert(inventory).values({
        productId: prod.id,
        variantId: variant.id,
        quantityAvailable: vSeed.stock,
        quantityReserved: 0,
        lowStockThreshold: 5,
        warehouseLocation: 'Jaleswar Flagship Hub, Odisha',
      });
    }

    await db.insert(reviews).values([
      {
        productId: prod.id,
        userId: demoCustomer.id,
        authorName: 'Aarav M. (Sample Review)',
        rating: 5,
        title: 'Flagship build quality and rapid Odisha delivery',
        comment:
          'Demonstrative catalog review: Packaging was rock-solid, calibration worked out of the box, and the dark titanium finish feels genuinely flagship.',
        isVerifiedPurchase: true,
      },
      {
        productId: prod.id,
        authorName: 'Subham Panda (Sample Review)',
        rating: 5,
        title: 'Unbeatable retail & wholesale value',
        comment:
          'Demonstrative catalog review: Compared across Bhubaneswar & Kolkata dealers — BRO TECH Jaleswar offered genuine sealed hardware and responsive technical support.',
        isVerifiedPurchase: true,
      },
    ]);
  }

  // 5. Coupons
  await db.insert(coupons).values([
    {
      code: 'NEON15',
      description: '15% instant launch discount on orders ₹4,999+ (max ₹4,500 off)',
      discountType: 'percent',
      discountValue: 15,
      minOrderInr: 4999,
      maxDiscountInr: 4500,
      usageLimit: 500,
      usedCount: 14,
      isActive: true,
    },
    {
      code: 'BROTECH500',
      description: 'Flat ₹500 off on orders ₹2,999 and above',
      discountType: 'fixed',
      discountValue: 500,
      minOrderInr: 2999,
      maxDiscountInr: 500,
      usageLimit: 1000,
      usedCount: 29,
      isActive: true,
    },
    {
      code: 'WHOLESALE10',
      description: '10% B2B & Retail bulk discount on ₹15,000+ orders',
      discountType: 'percent',
      discountValue: 10,
      minOrderInr: 15000,
      maxDiscountInr: 15000,
      usageLimit: 250,
      usedCount: 4,
      isActive: true,
    },
  ]);

  // 6. Promotional Campaigns
  await db.insert(promotionalCampaigns).values([
    {
      title: 'Mega Tech Sale — Up To 50% Off Flagship Gear',
      slug: 'mega-tech-sale',
      subtitle: 'Limited-edition drops across Aerial Drones, 8K Optics, M3 Max Hubs & Brushless RC.',
      badgeText: 'UP TO 50% OFF',
      ctaLabel: 'Explore Mega Deals',
      ctaHref: '/catalog?offer=limited',
      imageUrl: '/images/hero/hero-rc-cars.jpg',
      bannerType: 'mid_banner',
      discountPercent: 50,
      endsAt: new Date(Date.now() + 1000 * 60 * 60 * 96),
      isActive: true,
      sortOrder: 1,
    },
    {
      title: 'Free Express Pan-India Shipping Above ₹1,999 · Code: NEON15',
      slug: 'free-pan-india-shipping',
      subtitle: 'Genuine sealed tech shipped from Jaleswar, Odisha to every Indian pin code.',
      badgeText: 'FREE SHIPPING > ₹1,999',
      ctaLabel: 'Shop Catalog',
      ctaHref: '/catalog',
      bannerType: 'announcement',
      discountPercent: 15,
      isActive: true,
      sortOrder: 0,
    },
    {
      title: 'Retail & Wholesale Partner Pricing Available',
      slug: 'wholesale-partner-pricing',
      subtitle: 'Automatic tiered pricing on multi-unit orders for studios, schools & retailers.',
      badgeText: 'B2B & RETAIL',
      ctaLabel: 'Browse Wholesale Tier',
      ctaHref: '/catalog?sort=bestseller',
      bannerType: 'flash_deal',
      discountPercent: 20,
      isActive: true,
      sortOrder: 2,
    },
  ]);

  // 7. Sample Historical Orders (for Analytics & Demo Customer Account History)
  const apex = createdProductIds['apexair-x1-carbon-cinedrone-8k'];
  const gimbal = createdProductIds['zhiyun-axis-3-pro-carbon-gimbal'];
  const massager = createdProductIds['pulsecore-pro-brushless-deep-tissue-massager'];

  const [sampleOrder1, sampleOrder2] = await db
    .insert(orders)
    .values([
      {
        orderNumber: 'BT-2026-1042',
        userId: demoCustomer.id,
        email: demoCustomer.email,
        customerName: demoCustomer.name,
        customerPhone: '9437012345',
        shippingAddress: {
          fullName: 'Aarav Mohanty',
          phone: '9437012345',
          line1: 'Plot 42, Sahid Nagar Main Road',
          line2: 'Near Esplanade One',
          city: 'Bhubaneswar',
          state: 'Odisha',
          postalCode: '751007',
          country: 'India',
        },
        status: 'delivered',
        paymentMode: 'deferred_offline',
        paymentStatus: 'pending_integration',
        paymentIntentRef: 'DEF-BT-2026-1042',
        subtotalInr: apex.priceInr,
        discountInr: 4500,
        shippingInr: 0,
        taxInr: Math.round(apex.priceInr * 0.18),
        totalInr: apex.priceInr - 4500,
        couponCode: 'NEON15',
        trackingNumber: 'BTX-OD-884120',
        carrier: 'BRO TECH Express Odisha',
        notes: 'Sample seeded order for demonstration and analytics',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 6),
      },
      {
        orderNumber: 'BT-2026-1089',
        userId: demoCustomer.id,
        email: demoCustomer.email,
        customerName: demoCustomer.name,
        customerPhone: '9437012345',
        shippingAddress: {
          fullName: 'Aarav Mohanty',
          phone: '9437012345',
          line1: 'OT Road, Cinema Bazar',
          city: 'Balasore',
          state: 'Odisha',
          postalCode: '756001',
          country: 'India',
        },
        status: 'shipped',
        paymentMode: 'deferred_offline',
        paymentStatus: 'pending_integration',
        paymentIntentRef: 'DEF-BT-2026-1089',
        subtotalInr: gimbal.priceInr + massager.priceInr,
        discountInr: 500,
        shippingInr: 0,
        taxInr: Math.round((gimbal.priceInr + massager.priceInr) * 0.18),
        totalInr: gimbal.priceInr + massager.priceInr - 500,
        couponCode: 'BROTECH500',
        trackingNumber: 'BTX-IN-993011',
        carrier: 'BRO TECH Express Pan-India',
        notes: 'Sample active shipment for order tracker demo',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2),
      },
    ])
    .returning();

  await db.insert(orderItems).values([
    {
      orderId: sampleOrder1.id,
      productId: apex.id,
      productName: apex.name,
      variantName: 'Obsidian Standard Kit',
      sku: apex.sku,
      unitPriceInr: apex.priceInr,
      quantity: 1,
      totalPriceInr: apex.priceInr,
      imageUrl: apex.imageUrl,
    },
    {
      orderId: sampleOrder2.id,
      productId: gimbal.id,
      productName: gimbal.name,
      variantName: 'Standard Stabilizer Kit',
      sku: gimbal.sku,
      unitPriceInr: gimbal.priceInr,
      quantity: 1,
      totalPriceInr: gimbal.priceInr,
      imageUrl: gimbal.imageUrl,
    },
    {
      orderId: sampleOrder2.id,
      productId: massager.id,
      productName: massager.name,
      variantName: 'Anodized Graphite + 6 Heads',
      sku: massager.sku,
      unitPriceInr: massager.priceInr,
      quantity: 1,
      totalPriceInr: massager.priceInr,
      imageUrl: massager.imageUrl,
    },
  ]);

  // 8. Site Settings & Admin Audit Log
  await db.insert(siteSettings).values([
    {
      key: 'announcement_bar',
      value: {
        enabled: true,
        text: 'Free Pan-India Shipping Above ₹1,999 • Use Code NEON15 for 15% Off • Retail & Wholesale Dispatch from Jaleswar, Odisha',
        ctaLabel: 'Shop Offers',
        ctaHref: '/catalog?offer=limited',
      },
      updatedBy: adminUser.id,
    },
    {
      key: 'hero_config',
      value: {
        headlineTop: 'THE FUTURE',
        headlineAccent: 'IS HERE',
        subheadline: 'Smarter. Faster. Stronger.',
        ctaPrimaryLabel: 'Shop Now',
        ctaPrimaryHref: '/catalog',
        videoTitle: 'BRO TECH Flagship Hardware Reel',
        videoSubtitle: 'ApexAir X1 Aerial Telemetry & Dark Neon Showcase',
      },
      updatedBy: adminUser.id,
    },
    {
      key: 'store_config',
      value: {
        freeShippingThresholdInr: 1999,
        standardShippingInr: 149,
        wholesaleEnabled: true,
        paymentGatewayStatus: 'deferred_offline',
        supportPhonePrimary: '8847806091',
        supportPhoneSecondary: '6372333303',
        storeAddress: 'Station Bazar, Jaleswar, Near Bharat Petroleum, Balasore, Odisha - 756032',
      },
      updatedBy: adminUser.id,
    },
  ]);

  await db.insert(adminActivityLogs).values([
    {
      adminUserId: adminUser.id,
      action: 'CATALOG_BOOTSTRAP',
      entityType: 'system',
      entityId: 'seed-v1',
      summary: 'Initialized BRO TECH Dark Neon Elite PostgreSQL catalog with 8 categories, 6 brands, and 12 products.',
      metadata: { categoryCount: 8, productCount: 12 },
      ipAddress: '127.0.0.1',
    },
  ]);

  return { seeded: true };
}
