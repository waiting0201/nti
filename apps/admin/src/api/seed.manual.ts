import type { Row } from './types'

/**
 * mockup 與 db/seed 裡沒有對應內容的單元，用示意資料開場。
 * 供應商下載檔、報價／聯絡（前台表單尚未接 API）、
 * 管理員、信件紀錄、網站設定。
 *
 * 301 轉址不在這裡：那份是真的對照表，由 build-seed.mjs 自
 * db/content/210_legacy_redirects.csv 產生。
 */

const bi = (zh: Record<string, string>, en: Record<string, string>) => ({ zh, en })

export const MANUAL_SEED: Record<string, Row[]> = {
  // 認證頁清單項目（08 附屬清單）：與 db/content/310＋340 執行後的結果同一份
  'certification-item': [
    {
      id: '1', categoryId: 'Certification:section-management', sortOrder: 10, isPublished: true,
      i18n: bi({ title: 'ISO 9001品質管理系統', description: '展現南台彩藝對一致品質、持續改善與客戶滿意度的承諾。' }, { title: 'ISO 9001 — Quality Management System', description: 'Demonstrates NTI’s commitment to consistent quality, continuous improvement, and customer satisfaction.' }),
    },
    {
      id: '2', categoryId: 'Certification:section-management', sortOrder: 20, isPublished: true,
      i18n: bi({ title: 'ISO 14001環境管理系統', description: '展現南台彩藝在生產與產品生命週期各階段，透過負責任管理降低環境衝擊的承諾。' }, { title: 'ISO 14001 — Environmental Management', description: 'Demonstrates NTI’s commitment to reducing environmental impact through responsible management across every stage of production and the product lifecycle.' }),
    },
    {
      id: '3', categoryId: 'Certification:section-management', sortOrder: 30, isPublished: true,
      i18n: bi({ title: 'ISO 45001職業安全衛生管理系統', description: '證明南台彩藝致力於透過有效的職業健康與安全管理，維持安全健康的工作環境。' }, { title: 'ISO 45001 — Occupational Health & Safety Management', description: 'Certifies NTI’s commitment to maintaining a safe, healthy workplace through effective occupational health and safety management.' }),
    },
    {
      id: '4', categoryId: 'Certification:section-quality', sortOrder: 10, isPublished: true,
      i18n: bi({ title: 'G7 Master Colorspace', description: '由Idealliance開發、以ISO 12647-2為基礎的全球公認色彩校正方法，確保每一次印刷都能呈現一致且精準的色彩重現。' }, { title: 'G7 Master Colorspace', description: 'Developed by Idealliance, a globally recognized colour calibration methodology based on ISO 12647-2, ensuring consistent, accurate colour reproduction across every print run.' }),
    },
    {
      id: '5', categoryId: 'Certification:section-quality', sortOrder: 20, isPublished: true,
      i18n: bi({ title: 'GMI 認證', description: 'GMI（Graphic Measures International）為國際大型零售通路查核包裝供應商。南台彩藝已通過Target、Walgreens、Lowe’s、The Home Depot、Academy Sports + Outdoors與CVS Pharmacy的GMI認證。' }, { title: 'GMI Professional Printing Certification', description: 'GMI (Graphic Measures International) verifies packaging suppliers for leading global retailers. NTI has passed GMI certification for Target, Walgreens, Lowe’s, The Home Depot, Academy Sports + Outdoors, and CVS Pharmacy.' }),
    },
    {
      id: '6', categoryId: 'Certification:section-material', sortOrder: 10, isPublished: true,
      i18n: bi({ title: 'FSC™ CoC 產銷監管鏈驗證', description: '確保通過認證的紙材來自負責任管理的森林，並在整個供應鏈中受到驗證。' }, { title: 'FSC™-CoC Chain of Custody', description: 'Guarantees that certified paper materials are sourced from responsibly managed forests and verified throughout the supply chain.' }),
    },
    {
      id: '7', categoryId: 'Certification:section-material', sortOrder: 20, isPublished: true,
      i18n: bi({ title: '無礦物油（Mineral Oil Free）油墨', description: '南台彩藝使用MOF認證的環保印刷材料與油墨，協助客戶在符合公認永續與品質標準的同時降低環境衝擊。' }, { title: 'MOF Certified', description: 'NTI uses MOF-certified eco-friendly printing materials and inks, helping clients reduce environmental impact while meeting recognized sustainability and quality standards.' }),
    },
    {
      id: '8', categoryId: 'Certification:section-building', sortOrder: 10, isPublished: true,
      i18n: bi({ title: '綠建築鑽石級', description: '台南總部取得台灣綠建築最高等級EEWH鑽石級標章，涵蓋生態、節能、減廢與健康四大面向，有效期2024/04/30–2029/04/29。' }, { title: 'EEWH Diamond Green Building', description: 'Our Tainan headquarters holds Taiwan’s highest green building rating, EEWH Diamond, for ecology, energy saving, waste reduction and health. Valid 30 April 2024 – 29 April 2029.' }),
    },
    {
      id: '9', categoryId: 'Certification:section-building', sortOrder: 20, isPublished: true,
      i18n: bi({ title: 'LEED 黃金級', description: '同一棟廠房也取得美國綠建築協會LEED（能源與環境設計先導）黃金級認證。' }, { title: 'LEED Gold', description: 'The same building is also certified LEED Gold under the U.S. Green Building Council’s Leadership in Energy and Environmental Design rating system.' }),
    },
    {
      id: '10', categoryId: 'Certification:section-membership', sortOrder: 10, isPublished: true,
      i18n: bi({ title: 'Sedex 會員', description: '屬於會員資格而非認證：南台彩藝透過全球供應鏈透明平台Sedex，與客戶分享道德與負責任採購的相關資料。' }, { title: 'Sedex Member', description: 'A membership rather than a certification: NTI shares its ethical and responsible sourcing data with customers through Sedex, the global supply-chain transparency platform.' }),
    },
    {
      id: '11', categoryId: 'Certification:section-membership', sortOrder: 20, isPublished: true,
      i18n: bi({ title: '南台彩藝綠色印刷標章', description: '南台彩藝自行建立的標章（非第三方國際認證），客戶符合使用條件時可印於包裝上，作為環保印刷製程的證明。' }, { title: 'NTI Green Printing Certificate', description: 'Our own mark, not a third-party certification, which clients who meet its conditions of use can print on their packaging as proof of an eco-conscious printing process.' }),
    },
    {
      id: '12', categoryId: 'Certification:section-award', sortOrder: 1, isPublished: true,
      i18n: bi({ title: '國家永續發展獎', description: '由行政院國家永續發展委員會頒發，肯定南台彩藝多年來在ESG與低碳製程上的投入。' }, { title: 'National Sustainable Development Award', description: 'Presented by Taiwan’s National Council for Sustainable Development, recognizing NTI’s years of work on ESG and low-carbon production.' }),
    },
    {
      id: '13', categoryId: 'Certification:section-award', sortOrder: 2, isPublished: true,
      i18n: bi({ title: '2026遠見ESG企業永續獎', description: '第22屆遠見ESG企業永續獎，中小企業組「低碳營運」傑出方案獎。' }, { title: 'Global Views ESG Award 2026', description: 'Outstanding Project award in the Low-Carbon Operations, SME category, at the 22nd Global Views ESG Corporate Sustainability Awards.' }),
    },
    {
      id: '14', categoryId: 'Certification:section-award', sortOrder: 10, isPublished: true,
      i18n: bi({ title: '傑出企業獎', description: '第13屆國家品牌玉山獎傑出企業獎。' }, { title: 'Outstanding Business Award', description: 'The 13th National Brand Yushan Award for Outstanding Business Award.' }),
    },
    {
      id: '15', categoryId: 'Certification:section-award', sortOrder: 20, isPublished: true,
      i18n: bi({ title: '智慧建築獎', description: '第7屆APEC ESCI（Energy Smart Communities Initiative）最佳實務獎「智慧建築」類別金獎。' }, { title: 'Smart Building Award', description: 'Gold Award in the ‘Smart Buildings’ category at the 7th APEC ESCI (Energy Smart Communities Initiative) Best Practices Awards Program.' }),
    },
  ],

  // 碳效率頁績效表（08 附屬清單）：與 db/content/350_performance_metrics.sql 同一份
  'performance-metric': [
    { id: '1', sortOrder: 10, isPublished: true,
      i18n: bi({ indicator: '溫室氣體總排放', period: '2024 年', result: '2,141 公噸 CO₂e（直接 314、能源間接 1,827）' },
               { indicator: 'Total GHG emissions', period: '2024', result: '2,141 tCO₂e (Scope 1: 314; Scope 2: 1,827)' }) },
    { id: '2', sortOrder: 20, isPublished: true,
      i18n: bi({ indicator: '再生能源目標', period: '2026 / 2030', result: 'RE24 / RE60' },
               { indicator: 'Renewable energy target', period: '2026 / 2030', result: 'RE24 / RE60' }) },
    { id: '3', sortOrder: 30, isPublished: true,
      i18n: bi({ indicator: '屋頂太陽光電', period: '現況', result: '591.26 kWp' },
               { indicator: 'Rooftop solar PV', period: 'Current', result: '591.26 kWp' }) },
    { id: '4', sortOrder: 40, isPublished: true,
      i18n: bi({ indicator: '平價綠電', period: '2026 年起', result: '得標 205,000 度 / 年' },
               { indicator: 'Affordable green power', period: 'From 2026', result: '205,000 kWh / year awarded' }) },
  ],

  // ESG 頁永續目標表（08 附屬清單）：與 db/content/360_sustainability_goals.sql 同一份
  'sustainability-goal': [
    { id: '1', sortOrder: 10, isPublished: true,
      i18n: bi({ goal: '再生能源 RE60', timeline: '2030' }, { goal: 'Renewable energy RE60', timeline: '2030' }) },
    { id: '2', sortOrder: 20, isPublished: true,
      i18n: bi({ goal: 'ISO 50001 能源管理', timeline: '預計 2026' }, { goal: 'ISO 50001 Energy Management', timeline: 'Expected 2026' }) },
    { id: '3', sortOrder: 30, isPublished: true,
      i18n: bi({ goal: 'ISO 14067 產品碳足跡', timeline: '預計 2026' }, { goal: 'ISO 14067 Product Carbon Footprint', timeline: 'Expected 2026' }) },
    { id: '4', sortOrder: 40, isPublished: true,
      i18n: bi({ goal: '綠色工廠標章', timeline: '2026 年申請' }, { goal: 'Green Factory Label', timeline: 'Applying in 2026' }) },
    { id: '5', sortOrder: 50, isPublished: true,
      i18n: bi({ goal: '清真認證', timeline: '申請中' }, { goal: 'Halal certification', timeline: 'In progress' }) },
  ],

  'supplier-download': [
    {
      id: '1', sortOrder: 10, isPublished: true, supplierAccountId: null,
      file: '/files/supplier-handbook-2026.pdf', fileMeta: 'PDF｜2.4 MB', downloadCount: 148,
      i18n: bi({ displayName: '供應商作業手冊 2026（中文）' }, { displayName: 'Supplier Handbook 2026 (EN)' }),
    },
    {
      id: '2', sortOrder: 20, isPublished: true, supplierAccountId: null,
      file: '/files/board-spec-2026.xlsx', fileMeta: 'XLSX｜318 KB', downloadCount: 92,
      i18n: bi({ displayName: '紙板規格對照表' }, { displayName: 'Board Specification Sheet' }),
    },
    {
      id: '3', sortOrder: 30, isPublished: true, supplierAccountId: null,
      file: '/files/esg-data-template.xlsx', fileMeta: 'XLSX｜204 KB', downloadCount: 37,
      i18n: bi({ displayName: 'ESG 數據申報範本' }, { displayName: 'ESG Data Reporting Template' }),
    },
    {
      id: '4', sortOrder: 40, isPublished: false, supplierAccountId: 1,
      file: '/files/coa-format.docx', fileMeta: 'DOCX｜96 KB', downloadCount: 0,
      i18n: bi({ displayName: '批次 COA 格式說明' }, { displayName: 'Batch COA Format Guide' }),
    },
  ],

  /*
   * 標籤主檔。權威來源是 EF 的 Migration 種子（Api/Data/Seed/SeedData.cs 的 Tags），
   * 這裡是同一份的 mock 副本——接上 API 之後就走真資料。
   * usageCount 在真 API 是後端算的，mock 這裡是寫死的示意值。
   */
  tag: [
    { id: '1', slug: 'green-printing', sortOrder: 10, isActive: true, usageCount: 4,
      i18n: bi({ name: '綠色印刷' }, { name: 'Green Printing' }) },
    { id: '2', slug: 'low-carbon', sortOrder: 20, isActive: true, usageCount: 4,
      i18n: bi({ name: '低碳製程' }, { name: 'Low Carbon' }) },
    { id: '3', slug: 'carbon-footprint', sortOrder: 30, isActive: true, usageCount: 1,
      i18n: bi({ name: '碳足跡' }, { name: 'Carbon Footprint' }) },
    { id: '4', slug: 'esg', sortOrder: 40, isActive: true, usageCount: 3,
      i18n: bi({ name: 'ESG' }, { name: 'ESG' }) },
    { id: '5', slug: 'csr', sortOrder: 50, isActive: true, usageCount: 3,
      i18n: bi({ name: '企業社會責任' }, { name: 'Corporate Social Responsibility' }) },
    { id: '6', slug: 'green-building', sortOrder: 60, isActive: true, usageCount: 2,
      i18n: bi({ name: '綠建築' }, { name: 'Green Building' }) },
    { id: '7', slug: 'green-supply-chain', sortOrder: 70, isActive: true, usageCount: 1,
      i18n: bi({ name: '綠色供應鏈' }, { name: 'Green Supply Chain' }) },
    { id: '8', slug: 'sustainable-packaging', sortOrder: 80, isActive: true, usageCount: 3,
      i18n: bi({ name: '永續包裝' }, { name: 'Sustainable Packaging' }) },
    { id: '9', slug: 'packaging-design', sortOrder: 90, isActive: true, usageCount: 2,
      i18n: bi({ name: '包裝設計' }, { name: 'Packaging Design' }) },
    { id: '10', slug: 'digital-printing', sortOrder: 100, isActive: true, usageCount: 4,
      i18n: bi({ name: '數位印刷' }, { name: 'Digital Printing' }) },
    { id: '11', slug: 'variable-data-printing', sortOrder: 110, isActive: true, usageCount: 2,
      i18n: bi({ name: '可變資料印刷' }, { name: 'Variable Data Printing' }) },
    { id: '12', slug: 'paper-craft', sortOrder: 120, isActive: true, usageCount: 3,
      i18n: bi({ name: '紙藝與紙模型' }, { name: 'Paper Craft' }) },
    { id: '13', slug: 'conservation', sortOrder: 130, isActive: true, usageCount: 2,
      i18n: bi({ name: '生態保育' }, { name: 'Conservation' }) },
    { id: '14', slug: 'disaster-education', sortOrder: 140, isActive: true, usageCount: 1,
      i18n: bi({ name: '防災教育' }, { name: 'Disaster-Prevention Education' }) },
    { id: '15', slug: 'awards', sortOrder: 150, isActive: true, usageCount: 3,
      i18n: bi({ name: '獲獎與認證' }, { name: 'Awards & Recognition' }) },
    { id: '16', slug: 'media-coverage', sortOrder: 160, isActive: true, usageCount: 1,
      i18n: bi({ name: '媒體報導' }, { name: 'Media Coverage' }) },
    { id: '17', slug: 'partnership', sortOrder: 170, isActive: true, usageCount: 3,
      i18n: bi({ name: '產業合作' }, { name: 'Partnership' }) },
  ],

  quote: [
    {
      id: '1', quoteNo: 'Q-2026-0143', company: '合翊食品股份有限公司', contactName: '林佩璇',
      email: 'peihsuan.lin@heyi-foods.com.tw', phone: '06-2531234', productType: '彩盒包裝',
      industry: '食品飲料', quantity: '20,000', size: '180 × 90 × 240 mm', material: 'FSC 白卡 350g',
      expectedDate: '2026-10-15', sustainableAdvice: true,
      message: '外銷日本的餅乾禮盒，需要食品接觸合規文件與碳足跡數字。',
      attachments: [{ id: '1', name: 'dieline-v3.pdf', sizeBytes: 2_411_520 }, { id: '2', name: 'artwork.ai', sizeBytes: 8_912_896 }],
      status: 'New', assignee: '', internalNote: '', replied: false, submittedAt: '2026-09-01T09:12:00Z',
    },
    {
      id: '2', quoteNo: 'Q-2026-0142', company: 'Northwind Cosmetics', contactName: 'Erin Vasquez',
      email: 'erin@northwind-cosmetics.com', phone: '+1 503 555 0142', productType: 'UV 印刷',
      industry: '美妝保養', quantity: '8,000', size: '120 × 120 × 60 mm', material: '銀卡紙',
      expectedDate: '2026-11-01', sustainableAdvice: true,
      message: 'Looking for a recyclable alternative to our current laminated carton.',
      attachments: [{ id: '3', name: 'brand-guide.pdf', sizeBytes: 5_242_880 }],
      status: 'InProgress', assignee: '王思婷', internalNote: '已請廠務評估無膜方案。', replied: true, submittedAt: '2026-08-29T02:44:00Z',
    },
    {
      id: '3', quoteNo: 'Q-2026-0141', company: '曜盛電子', contactName: '陳柏勳',
      email: 'bhchen@yaosheng.com.tw', phone: '03-5678901', productType: '包裝紙板',
      industry: '電子科技', quantity: '50,000', size: '客製', material: '再生卡紙',
      expectedDate: '2026-09-30', sustainableAdvice: false,
      message: '吊卡背板，需通過 RoHS。', attachments: [],
      status: 'Quoted', assignee: '王思婷', internalNote: '報價單已寄出，等客戶回覆。', replied: true, submittedAt: '2026-08-26T07:05:00Z',
    },
    {
      id: '4', quoteNo: 'Q-2026-0140', company: '禾光生技', contactName: '黃于庭',
      email: 'yuting.huang@hokuang-bio.com', phone: '04-23456789', productType: '彩盒包裝',
      industry: '醫藥保健', quantity: '15,000', size: '70 × 70 × 130 mm', material: 'FSC 白卡 300g',
      expectedDate: '2026-12-01', sustainableAdvice: true,
      message: '保健食品外盒，需要 GMP 相關檢驗紀錄。',
      attachments: [{ id: '4', name: 'spec.pdf', sizeBytes: 731_136 }],
      status: 'Closed', assignee: '李昀', internalNote: '已成案，轉訂單 SO-2026-0088。', replied: true, submittedAt: '2026-08-18T11:30:00Z',
    },
    {
      id: '5', quoteNo: 'Q-2026-0139', company: '—', contactName: 'seo-backlink',
      email: 'noreply@spam-domain.xyz', phone: '', productType: '其他印刷',
      industry: '', quantity: '', size: '', material: '', expectedDate: '', sustainableAdvice: false,
      message: 'Buy cheap backlinks now!!!', attachments: [],
      status: 'Spam', assignee: '', internalNote: '', replied: false, submittedAt: '2026-08-15T22:10:00Z',
    },
    {
      id: '6', quoteNo: 'Q-2026-0138', company: '春禾文創', contactName: '鄭雅文',
      email: 'yawen@chunho-culture.tw', phone: '02-27001234', productType: '其他印刷',
      industry: '禮品文創', quantity: '3,000', size: 'A5', material: '再生紙',
      expectedDate: '2026-10-05', sustainableAdvice: true,
      message: '文創桌曆，希望用低碳油墨。',
      attachments: [{ id: '5', name: 'calendar-layout.pdf', sizeBytes: 1_887_436 }],
      status: 'New', assignee: '', internalNote: '', replied: false, submittedAt: '2026-09-01T14:20:00Z',
    },
  ],

  contact: [
    { id: '1', name: '吳孟哲', email: 'mengche.wu@example.com.tw', company: '晶宇包材', phone: '07-3456789', message: '想詢問供應商合作流程與稽核要求。', status: 'New', assignee: '', internalNote: '', submittedAt: '2026-09-02T01:15:00Z' },
    { id: '2', name: 'Sofia Marchetti', email: 'sofia.m@verdepack.it', company: 'VerdePack SRL', phone: '+39 02 5555 0198', message: 'Interested in your FSC certified cartons for the EU market.', status: 'Replied', assignee: '王思婷', internalNote: '已回覆並附上認證清單。', submittedAt: '2026-08-30T08:02:00Z' },
    { id: '3', name: '張筱涵', email: 'hsiaohan.chang@example.com', company: '', phone: '', message: '請問有沒有開放參觀工廠？', status: 'Replied', assignee: '李昀', internalNote: '已安排 9/20 導覽。', submittedAt: '2026-08-28T05:41:00Z' },
    { id: '4', name: '林大為', email: 'dawei.lin@example.com', company: '大為設計', phone: '02-87654321', message: '想合作結構設計，可否提供刀模檔規範？', status: 'Closed', assignee: '李昀', internalNote: '已寄出規範文件。', submittedAt: '2026-08-20T03:30:00Z' },
    { id: '5', name: 'promo bot', email: 'bot@spam.example', company: '', phone: '', message: 'CHEAP SEO SERVICE', status: 'Spam', assignee: '', internalNote: '', submittedAt: '2026-08-19T18:00:00Z' },
    { id: '6', name: '許哲瑋', email: 'chewei.hsu@example.com.tw', company: '瑋昇實業', phone: '05-2233445', message: '詢問 UV 印刷的最小起訂量。', status: 'New', assignee: '', internalNote: '', submittedAt: '2026-09-01T23:48:00Z' },
  ],

  // 26 供應商帳號（示意）：第一家擁有 14 的「批次 COA 格式說明」專屬檔
  supplierAccount: [
    { id: '1', username: 'beta-ink', companyName: 'Beta 油墨', contactName: '陳小姐', email: 'sales@beta-ink.example.com', note: '主要供應油墨，年度評鑑 A 級。', isActive: true, lastLoginAt: '2026-12-10T03:20:00Z' },
    { id: '2', username: 'acme-paper', companyName: 'Acme 紙業', contactName: '', email: '', note: '', isActive: true, lastLoginAt: null },
    { id: '3', username: 'old-vendor', companyName: '舊合作廠商（已停用）', contactName: '', email: '', note: '2026 年起不再合作，保留紀錄。', isActive: false, lastLoginAt: '2026-03-02T01:00:00Z' },
  ],

  adminUser: [
    { id: '1', username: 'tim', email: 'tim@nti-printing.com', displayName: 'Tim（系統管理）', role: 'SuperAdmin', isActive: true, lastLoginAt: '2026-09-02T00:41:00Z' },
    { id: '2', username: 'sinting.wang', email: 'sinting.wang@nti-printing.com', displayName: '王思婷', role: 'Editor', isActive: true, lastLoginAt: '2026-09-01T06:20:00Z' },
    // 帳號不限定 email 格式（2026-09-06）：這筆刻意不是信箱，也沒填通知信箱
    { id: '3', username: 'yun.li', displayName: '李昀', role: 'Viewer', isActive: true, lastLoginAt: '2026-08-30T09:05:00Z' },
  ],
}

/** 網站設定：依 SiteSetting 的固定 key 清單分四組（docs §21） */
export type SettingField = {
  key: string
  label: string
  type: 'text' | 'textarea' | 'email-list' | 'image' | 'url' | 'embed' | 'bool'
  i18n?: boolean
  hint?: string
  altKey?: string
}

export const SETTING_GROUPS: Array<{ title: string; fields: SettingField[] }> = [
  {
    title: '公司資訊',
    fields: [
      { key: 'company.name', label: '公司名稱', type: 'text', i18n: true },
      { key: 'company.address', label: '地址', type: 'textarea', i18n: true },
      { key: 'company.hours', label: '營業時間', type: 'text', i18n: true },
      { key: 'company.phone', label: '電話', type: 'text' },
      { key: 'company.fax', label: '傳真', type: 'text' },
      { key: 'company.email', label: 'Email', type: 'text' },
      // 存的是地圖網址（`ValueType='url'`），但貼整段 <iframe> 也可以——後端存檔時只留 src。
      // 前台自己組 iframe，資料庫裡就不會有一段能塞任何 HTML 進頁面的值。
      { key: 'company.map_embed', label: 'Google 地圖', type: 'embed', hint: '在 Google 地圖點「分享 → 嵌入地圖」，整段貼進來或只貼網址都可以' },
    ],
  },
  {
    title: '社群',
    fields: [
      { key: 'social.facebook', label: 'Facebook 網址', type: 'url', hint: '留空則前台不顯示該圖示' },
      { key: 'social.instagram', label: 'Instagram 網址', type: 'url', hint: '留空則前台不顯示該圖示' },
      { key: 'social.youtube', label: 'YouTube 網址', type: 'url', hint: '留空則前台不顯示該圖示' },
      { key: 'social.linkedin', label: 'LinkedIn 網址', type: 'url', hint: '留空則前台不顯示該圖示' },
    ],
  },
  {
    title: '首頁',
    fields: [
      { key: 'home.gallery_image', label: '首頁形象圖帶', type: 'image', altKey: 'home.gallery_alt', hint: '建議 **2400×1000px**（12:5）｜JPG／WebP｜≤500KB' },
      { key: 'home.gallery_alt', label: '形象圖帶替代文字', type: 'text', i18n: true },
    ],
  },
  {
    title: '信件',
    fields: [
      { key: 'mail.quote_notify_to', label: '報價通知收件者', type: 'email-list', hint: '多組請用逗號分隔' },
      { key: 'mail.contact_notify_to', label: '聯絡通知收件者', type: 'email-list', hint: '多組請用逗號分隔' },
      { key: 'mail.bcc', label: '密件副本', type: 'email-list', hint: '多組請用逗號分隔' },
    ],
  },
  {
    // 2026-12-18：供應商專區改為登入制，開關在這裡。值存 'true'／'false'（空＝關）；
    // 前台只在開啟時顯示 /supplier-area 與頁尾那一欄，關閉時供應商也無法登入
    title: '供應商專區',
    fields: [
      {
        key: 'supplier.enabled',
        label: '開放供應商專區',
        type: 'bool',
        hint: '開啟後，前台才會出現「供應商專區」（頁尾那一欄與 /supplier-area），供應商也才能登入。關閉時前台看不到、也無法登入；後台的 12 供應商公告、13 規格與要求、14 下載專區、26 供應商帳號不受影響，隨時可以先備好內容再開放。',
      },
    ],
  },
]

/**
 * 設定的**值**改由 scripts/build-seed.mjs 自 mockup 與前台中文字典產生
 * （`src/api/settings.generated.ts`），這裡只轉出去。
 *
 * 原本是手寫的，於是寫進了幾個沒有依據的值：公司中文名、一組 000-0001 的傳真、
 * 一個沒人用過的 sales@ 收件者、省略號的地圖嵌入碼。它們在 demo 上看起來像真的，
 * 客戶會照著驗收；而資料庫那 15 個 key 其實還是 NULL——兩邊都不對，方向還相反。
 */
export { SETTING_VALUES } from './settings.generated'

export const EMAIL_LOG = [
  { id: '6', at: '2026-09-01T14:20:41Z', to: 'service@nti-printing.com', subject: '新的報價需求 Q-2026-0138', status: '成功', error: '' },
  { id: '5', at: '2026-09-01T14:20:39Z', to: 'yawen@chunho-culture.tw', subject: '我們已收到您的報價需求', status: '成功', error: '' },
  { id: '4', at: '2026-09-01T09:12:22Z', to: 'service@nti-printing.com', subject: '新的報價需求 Q-2026-0143', status: '成功', error: '' },
  { id: '3', at: '2026-08-30T08:02:11Z', to: 'service@nti-printing.com', subject: '新的聯絡訊息', status: '成功', error: '' },
  { id: '2', at: '2026-08-29T02:44:58Z', to: 'erin@northwind-cosmetics.com', subject: '我們已收到您的報價需求', status: '失敗', error: '550 5.1.1 recipient mailbox unavailable（對方信箱暫時無法收信）' },
  { id: '1', at: '2026-08-26T07:05:33Z', to: 'bhchen@yaosheng.com.tw', subject: '我們已收到您的報價需求', status: '成功', error: '' },
]
