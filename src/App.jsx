import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Train, MapPin, Search, Ticket, QrCode, CreditCard, History, User,
  Tag, HelpCircle, Info, LogIn, UserPlus, LogOut, Menu, X, ArrowRight,
  ArrowRightLeft, Clock, ShieldCheck, CheckCircle2, XCircle, AlertTriangle,
  Send, MessageSquare, Sparkles, ChevronDown, ChevronUp, Copy, Check,
  Smartphone, Landmark, Wallet, Compass, Building2, PhoneCall, Mail,
  RefreshCw, Zap, Award, Filter, Eye, Lock, AlertCircle, RotateCcw, Navigation,
  GraduationCap, Upload, Image as ImageIcon, Trash2, IdCard,
  LayoutDashboard, Users, Plus, Save, Banknote, Receipt
} from 'lucide-react';

const STORAGE_KEY = 'METRO_QUY_CONG_CUSTOMER_MVP_V3';

const VIETNAM_SCHOOLS = [
  'Đại học Thăng Long',
  'Đại học Quốc gia Hà Nội (ĐHQGHN)',
  'Đại học Bách khoa Hà Nội',
  'Học viện Công nghệ Bưu chính Viễn thông',
  'Đại học Kiến trúc Hà Nội',
  'Đại học Giao thông Vận tải',
  'Đại học Thương mại',
  'Đại học Sư phạm Hà Nội',
  'Đại học Công nghiệp Hà Nội',
  'Đại học Thủy lợi',
  'Học viện Ngân hàng',
  'Đại học Kinh tế Quốc dân',
  'Trường THPT Chu Văn An',
  'Trường THPT Chuyên Hà Nội - Amsterdam'
];

const buildDemoStudentCardSvg = (
  fullName = 'TRẦN THỊ MINH CHÂU',
  studentCode = 'SV20268899',
  schoolName = 'Đại học Thăng Long'
) => {
  const safeName = (fullName || 'SINH VIÊN').toUpperCase().slice(0, 26);
  const safeCode = (studentCode || 'SV20268899').toUpperCase().slice(0, 18);
  const safeSchool = (schoolName || 'Đại học Thăng Long').toUpperCase().slice(0, 32);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="250" viewBox="0 0 420 250">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0B4F9F"/>
        <stop offset="100%" stop-color="#059669"/>
      </linearGradient>
    </defs>
    <rect width="420" height="250" rx="18" fill="url(#bg)"/>
    <rect x="16" y="16" width="388" height="218" rx="12" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="1.5"/>
    <text x="28" y="45" fill="#A7F3D0" font-family="Arial, sans-serif" font-size="11" font-weight="bold">THẺ SINH VIÊN ĐIỆN TỬ (DEMO)</text>
    <text x="28" y="67" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="14" font-weight="bold">${safeSchool}</text>
    <rect x="28" y="88" width="76" height="96" rx="8" fill="#E2E8F0"/>
    <circle cx="66" cy="122" r="18" fill="#94A3B8"/>
    <path d="M40 172 C40 150, 92 150, 92 172" fill="#94A3B8"/>
    <text x="120" y="110" fill="#DBEAFE" font-family="Arial, sans-serif" font-size="11">HỌ VÀ TÊN SINH VIÊN</text>
    <text x="120" y="131" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="15" font-weight="bold">${safeName}</text>
    <text x="120" y="158" fill="#DBEAFE" font-family="Arial, sans-serif" font-size="11">MÃ SỐ SINH VIÊN (MSSV)</text>
    <text x="120" y="179" fill="#6EE7B7" font-family="monospace" font-size="16" font-weight="bold">${safeCode}</text>
    <text x="28" y="216" fill="#E0F2FE" font-family="Arial, sans-serif" font-size="10">Xác thực ưu đãi vé tháng HSSV • METRO QUÝ CÔNG</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

// ============================================================================
// HÀM TIỆN ÍCH (file gốc bị thiếu, đã bổ sung)
// ============================================================================
const HANOI_SCHOOLS = VIETNAM_SCHOOLS;
const PHONE_REGEX = /^0\d{9}$/;

// ----- Chính sách hoàn tiền: hoàn 100% nếu vé CHƯA QUÉT và còn trong thời hạn -----
const REFUND_WINDOWS = {
  SINGLE: { ms: 15 * 60 * 1000, label: '15 phút' },
  DAY: { ms: 24 * 3600 * 1000, label: '24 giờ' },
  MONTH: { ms: 3 * 24 * 3600 * 1000, label: '3 ngày' },
  STUDENT: { ms: 3 * 24 * 3600 * 1000, label: '3 ngày' }
};

function getRefundInfo(tk, db, now = Date.now()) {
  const tt = db.ticket_types.find((x) => x.id === tk.ticketTypeId);
  const win = REFUND_WINDOWS[tt?.category] || REFUND_WINDOWS.SINGLE;
  const order = db.orders.find((o) => o.id === tk.orderId);
  const pay = db.payments.find((x) => x.orderId === tk.orderId && x.status === 'SUCCESS');
  const paidAt = new Date(pay?.paidAt || tk.validFrom || tk.createdAt).getTime();
  const deadline = paidAt + win.ms;
  const amount = order ? Math.round((order.finalAmount || 0) / (order.quantity || 1)) : 0;
  const base = { windowLabel: win.label, deadline, amount };
  if (tk.status !== 'ACTIVE') return { ...base, eligible: false, reason: 'Vé không ở trạng thái hoạt động.' };
  if (tk.scannedAt) return { ...base, eligible: false, reason: 'Vé đã quét qua cổng nên không thể hoàn tiền.' };
  if (now > deadline) {
    return { ...base, eligible: false, reason: `Đã quá hạn hoàn tiền (${tt?.name}: ${win.label} kể từ lúc thanh toán).` };
  }
  return { ...base, eligible: true, reason: '' };
}

const formatRemaining = (ms) => {
  const m = Math.max(0, Math.floor(ms / 60000));
  if (m >= 1440) return `${Math.floor(m / 1440)} ngày ${Math.floor((m % 1440) / 60)} giờ`;
  if (m >= 60) return `${Math.floor(m / 60)} giờ ${m % 60} phút`;
  return `${m} phút`;
};

const DEMO_STUDENT_CARD_SVG = buildDemoStudentCardSvg();

const formatCurrency = (n) => `${Number(n || 0).toLocaleString('vi-VN')}đ`;

const formatDateTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleString('vi-VN');
};

// Tìm lộ trình giữa 2 ga: đi thẳng 1 tuyến, hoặc đổi tàu tại 1 ga trung chuyển.
function findMetroRoute(originId, destinationId, db) {
  const oId = Number(originId);
  const dId = Number(destinationId);
  if (!oId || !dId || oId === dId) return null;
  const stationOf = (id) => db.stations.find((s) => s.id === id);
  const lineOf = (id) => db.metro_lines.find((l) => l.id === id);
  const origin = stationOf(oId);
  const destination = stationOf(dId);
  if (!origin || !destination) return null;

  const stopsOfLine = (lineId) =>
    db.line_stations.filter((ls) => ls.lineId === lineId).sort((a, b) => a.order - b.order);

  // Cắt đoạn từ ga a đến ga b trên 1 tuyến (đi xuôi hoặc ngược)
  const slice = (lineId, aId, bId) => {
    const stops = stopsOfLine(lineId);
    const i = stops.findIndex((s) => s.stationId === aId);
    const j = stops.findIndex((s) => s.stationId === bId);
    if (i < 0 || j < 0 || i === j) return null;
    const seg = i < j ? stops.slice(i, j + 1) : stops.slice(j, i + 1).reverse();
    let km = 0;
    let minutes = 0;
    for (let k = 1; k < seg.length; k++) {
      km += Math.abs(seg[k].distanceKm - seg[k - 1].distanceKm);
      // thời gian giữa 2 ga liền kề = timeFromPrev của ga có order lớn hơn
      minutes += i < j ? seg[k].timeFromPrev : seg[k - 1].timeFromPrev;
    }
    return {
      line: lineOf(lineId),
      stations: seg.map((s) => stationOf(s.stationId)),
      km,
      minutes
    };
  };

  const lineIdsOf = (stId) => [...new Set(db.line_stations.filter((ls) => ls.stationId === stId).map((ls) => ls.lineId))];
  const oLines = lineIdsOf(oId);
  const dLines = lineIdsOf(dId);

  let best = null; // { legs, transferStation }
  const consider = (legs, transferStation) => {
    const stops = legs.reduce((s, l) => s + (l.stations.length - 1), 0);
    if (!best || stops < best.stops) best = { legs, transferStation, stops };
  };

  // 1. Đi thẳng
  oLines.filter((l) => dLines.includes(l)).forEach((l) => {
    const leg = slice(l, oId, dId);
    if (leg) consider([leg], null);
  });

  // 2. Đổi tàu 1 lần
  if (!best) {
    oLines.forEach((la) => {
      dLines.forEach((lb) => {
        if (la === lb) return;
        const hubs = stopsOfLine(la)
          .map((s) => s.stationId)
          .filter((id) => stopsOfLine(lb).some((s) => s.stationId === id));
        hubs.forEach((hubId) => {
          const leg1 = slice(la, oId, hubId);
          const leg2 = slice(lb, hubId, dId);
          if (leg1 && leg2) consider([leg1, leg2], stationOf(hubId));
        });
      });
    });
  }

  if (!best) return null;
  const { legs, transferStation, stops } = best;
  const allStations = [];
  legs.forEach((l, i) => l.stations.forEach((s, k) => { if (!(i > 0 && k === 0)) allStations.push(s); }));
  const baseFare = legs[0].line?.baseFare ?? 8000;
  const perStation = legs[0].line?.farePerStation ?? 2000;

  return {
    origin,
    destination,
    legs,
    lines: legs.map((l) => l.line),
    isTransfer: legs.length > 1,
    transferStation,
    stopsCount: stops,
    intermediateStations: allStations.slice(1, -1),
    distanceKm: Math.round(legs.reduce((s, l) => s + l.km, 0) * 10) / 10,
    estimatedMinutes: legs.reduce((s, l) => s + l.minutes, 0) + (legs.length > 1 ? 5 : 0),
    singleFare: baseFare + perStation * stops
  };
}

const INITIAL_DB = {
  users: [
    {
      id: 1,
      fullName: 'Nguyễn Văn An',
      email: 'khachhang@metroquycong.vn',
      phone: '0901234567',
      passwordHash: '12345678',
      schoolName: '',
      studentCode: '',
      studentCardImage: '',
      active: true,
      createdAt: '2026-01-15T08:00:00'
    },
    {
      id: 2,
      fullName: 'Trần Thị Minh Châu',
      email: 'sinhvien@metroquycong.vn',
      phone: '0912345678',
      passwordHash: '12345678',
      schoolName: 'Đại học Thăng Long',
      studentCode: 'SV20268899',
      studentCardImage: buildDemoStudentCardSvg(
        'Trần Thị Minh Châu',
        'SV20268899',
        'Đại học Thăng Long'
      ),
      active: true,
      createdAt: '2026-02-10T09:30:00'
    }
  ],
  metro_lines: [
    {
      id: 1,
      code: 'T2A',
      name: 'Tuyến 2A: Cát Linh – Hà Đông – Yên Nghĩa',
      shortName: 'Tuyến 2A (Cát Linh - Yên Nghĩa)',
      colorHex: '#0B4F9F',
      description: 'Tuyến đường sắt đô thị trục Tây Nam kết nối trung tâm Đống Đa qua Thanh Xuân tới cửa ngõ Hà Đông.',
      operatingHours: '05:30 - 22:30',
      frequencyMinutes: 6,
      status: 'ACTIVE',
      baseFare: 8000,
      farePerStation: 2000
    },
    {
      id: 2,
      code: 'T3',
      name: 'Tuyến 3: Nhổn – Cầu Giấy – Cát Linh – Ga Hà Nội',
      shortName: 'Tuyến 3 (Nhổn - Ga Hà Nội)',
      colorHex: '#059669',
      description: 'Tuyến huyết mạch phía Tây kết nối cụm đại học Bắc Từ Liêm, Cầu Giấy xuyên tâm qua ga trung chuyển Cát Linh đến Ga Hà Nội.',
      operatingHours: '05:30 - 23:00',
      frequencyMinutes: 6,
      status: 'ACTIVE',
      baseFare: 8000,
      farePerStation: 2000
    },
    {
      id: 3,
      code: 'T1',
      name: 'Tuyến 1: Hồ Hoàn Kiếm – Ga Hà Nội – Giáp Bát',
      shortName: 'Tuyến 1 (Hồ Hoàn Kiếm - Giáp Bát)',
      colorHex: '#0284C7',
      description: 'Tuyến trục Bắc Nam kết nối phố cổ Hồ Hoàn Kiếm, Ga Hà Nội với cửa ngõ phía Nam Giáp Bát.',
      operatingHours: '05:30 - 23:00',
      frequencyMinutes: 7,
      status: 'ACTIVE',
      baseFare: 8000,
      farePerStation: 2000
    }
  ],
  stations: [
    { id: 1, code: 'MQC-CL', name: 'Ga Cát Linh', district: 'Đống Đa', address: '167 Hào Nam, Ô Chợ Dừa, Đống Đa, Hà Nội', facilities: ['Thang máy', 'Bãi gửi xe thông minh', 'Trung chuyển xe buýt BRT', 'Wi-Fi miễn phí'], isInterchange: true, status: 'ACTIVE', openedYear: 2021 },
    { id: 2, code: 'MQC-LT', name: 'Ga La Thành', district: 'Đống Đa', address: 'Đường Hoàng Cầu, Đống Đa, Hà Nội', facilities: ['Thang máy', 'Thang cuốn', 'Điểm đón xe buýt', 'Máy bán vé tự động'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 3, code: 'MQC-TH', name: 'Ga Thái Hà', district: 'Đống Đa', address: 'Đường Yên Lãng, Đống Đa, Hà Nội', facilities: ['Thang máy', 'Thang cuốn', 'Khu gửi xe đạp công cộng', 'Wi-Fi miễn phí'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 4, code: 'MQC-LG', name: 'Ga Láng', district: 'Đống Đa', address: 'Đường Láng, Đống Đa, Hà Nội', facilities: ['Thang máy', 'Kết nối xe buýt nội đô', 'Quầy hỗ trợ khách hàng'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 5, code: 'MQC-TD', name: 'Ga Thượng Đình', district: 'Thanh Xuân', address: '275 Nguyễn Trãi, Thanh Xuân, Hà Nội', facilities: ['Thang máy', 'Trung tâm thương mại liền kề', 'Bãi đỗ xe máy'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 6, code: 'MQC-VD3', name: 'Ga Vành Đai 3', district: 'Thanh Xuân', address: 'Ngã tư Khuất Duy Tiến - Nguyễn Trãi, Hà Nội', facilities: ['Thang máy', 'Kết nối tuyến buýt vành đai', 'Wi-Fi miễn phí'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 7, code: 'MQC-PK', name: 'Ga Phùng Khoang', district: 'Nam Từ Liêm', address: 'Đường Trần Phú, Trung Văn, Hà Nội', facilities: ['Thang máy', 'Thang cuốn', 'Khu vực ưu tiên sinh viên'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 8, code: 'MQC-VQ', name: 'Ga Văn Quán', district: 'Hà Đông', address: 'Đường Trần Phú, Văn Quán, Hà Đông, Hà Nội', facilities: ['Thang máy', 'Bãi gửi xe', 'Cửa hàng tiện lợi', 'Wi-Fi miễn phí'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 9, code: 'MQC-HD', name: 'Ga Hà Đông', district: 'Hà Đông', address: 'Quang Trung, Hà Đông, Hà Nội', facilities: ['Thang máy', 'Nhà chờ rộng', 'Trung chuyển xe buýt Hà Đông'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 10, code: 'MQC-YN', name: 'Ga Yên Nghĩa', district: 'Hà Đông', address: 'Bến xe Yên Nghĩa, Quốc lộ 6, Hà Đông, Hà Nội', facilities: ['Nhà ga đầu mối lớn', 'Kết nối Bến xe Yên Nghĩa', 'Bãi gửi xe 500 chỗ'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 11, code: 'MQC-NH', name: 'Ga Nhổn', district: 'Bắc Từ Liêm', address: 'Quốc lộ 32, Minh Khai, Bắc Từ Liêm, Hà Nội', facilities: ['Depot trung tâm', 'Bãi đỗ xe lớn', 'Trung chuyển xe buýt phía Tây'], isInterchange: false, status: 'ACTIVE', openedYear: 2024 },
    { id: 12, code: 'MQC-MK', name: 'Ga Minh Khai', district: 'Bắc Từ Liêm', address: 'Đường Cầu Diễn, Bắc Từ Liêm, Hà Nội', facilities: ['Thang máy', 'Thang cuốn', 'Điểm dừng xe buýt'], isInterchange: false, status: 'ACTIVE', openedYear: 2024 },
    { id: 13, code: 'MQC-PD', name: 'Ga Phú Diễn', district: 'Bắc Từ Liêm', address: 'Đường Cầu Diễn, Phú Diễn, Hà Nội', facilities: ['Thang máy', 'Kết nối ga đường sắt Phú Diễn', 'Wi-Fi miễn phí'], isInterchange: false, status: 'ACTIVE', openedYear: 2024 },
    { id: 14, code: 'MQC-CD', name: 'Ga Cầu Diễn', district: 'Nam Từ Liêm', address: 'Đường Hồ Tùng Mậu, Nam Từ Liêm, Hà Nội', facilities: ['Thang máy', 'Bãi gửi xe thông minh', 'Quầy vé tự động'], isInterchange: false, status: 'ACTIVE', openedYear: 2024 },
    { id: 15, code: 'MQC-LDT', name: 'Ga Lê Đức Thọ', district: 'Nam Từ Liêm', address: 'Ngã tư Hồ Tùng Mậu - Lê Đức Thọ, Hà Nội', facilities: ['Thang máy', 'Khu vực kết nối SVĐ Mỹ Đình'], isInterchange: false, status: 'ACTIVE', openedYear: 2024 },
    { id: 16, code: 'MQC-DHQG', name: 'Ga Đại Học Quốc Gia', district: 'Cầu Giấy', address: '144 Xuân Thủy, Cầu Giấy, Hà Nội', facilities: ['Thang máy', 'Cổng ưu tiên thẻ HSSV', 'Wi-Fi tốc độ cao'], isInterchange: false, status: 'ACTIVE', openedYear: 2024 },
    { id: 17, code: 'MQC-CH', name: 'Ga Chùa Hà', district: 'Cầu Giấy', address: 'Đường Cầu Giấy, Cầu Giấy, Hà Nội', facilities: ['Thang máy', 'Công viên Nghĩa Đô liền kề', 'Xe đạp công cộng'], isInterchange: false, status: 'ACTIVE', openedYear: 2024 },
    { id: 18, code: 'MQC-CG', name: 'Ga Cầu Giấy', district: 'Ba Đình', address: 'Nút giao Kim Mã - Cầu Giấy, Ba Đình, Hà Nội', facilities: ['Nhà ga trung chuyển lớn', 'Kết nối tuyến buýt nội đô'], isInterchange: false, status: 'ACTIVE', openedYear: 2024 },
    { id: 19, code: 'MQC-GHN', name: 'Ga Hà Nội', district: 'Hoàn Kiếm', address: '120 Lê Duẩn, Cửa Nam, Hoàn Kiếm, Hà Nội', facilities: ['Ga ngầm hiện đại', 'Trung chuyển Đường sắt Quốc gia & Tuyến 1 - Tuyến 3'], isInterchange: true, status: 'ACTIVE', openedYear: 2025 },
    { id: 20, code: 'MQC-HHK', name: 'Ga Hồ Hoàn Kiếm', district: 'Hoàn Kiếm', address: 'Đinh Tiên Hoàng, Hoàn Kiếm, Hà Nội', facilities: ['Ga ngầm trung tâm văn hóa - du lịch', 'Thang máy kính'], isInterchange: false, status: 'ACTIVE', openedYear: 2025 },
    { id: 21, code: 'MQC-BM', name: 'Ga Bạch Mai', district: 'Hai Bà Trưng', address: 'Giải Phóng, Đống Đa, Hà Nội', facilities: ['Thang máy', 'Lối đi ưu tiên khu vực Bệnh viện Bạch Mai'], isInterchange: false, status: 'ACTIVE', openedYear: 2025 },
    { id: 22, code: 'MQC-GB', name: 'Ga Giáp Bát', district: 'Hoàng Mai', address: '897 Giải Phóng, Hoàng Mai, Hà Nội', facilities: ['Kết nối Bến xe Giáp Bát', 'Bãi gửi xe thông minh'], isInterchange: false, status: 'ACTIVE', openedYear: 2025 }
  ],
  line_stations: [
    // Tuyến 2A (id: 1)
    { lineId: 1, stationId: 1, order: 1, distanceKm: 0.0, timeFromPrev: 0 },
    { lineId: 1, stationId: 2, order: 2, distanceKm: 1.2, timeFromPrev: 2 },
    { lineId: 1, stationId: 3, order: 3, distanceKm: 2.5, timeFromPrev: 3 },
    { lineId: 1, stationId: 4, order: 4, distanceKm: 3.8, timeFromPrev: 2 },
    { lineId: 1, stationId: 5, order: 5, distanceKm: 5.1, timeFromPrev: 3 },
    { lineId: 1, stationId: 6, order: 6, distanceKm: 6.4, timeFromPrev: 2 },
    { lineId: 1, stationId: 7, order: 7, distanceKm: 7.8, timeFromPrev: 3 },
    { lineId: 1, stationId: 8, order: 8, distanceKm: 9.2, timeFromPrev: 3 },
    { lineId: 1, stationId: 9, order: 9, distanceKm: 10.7, timeFromPrev: 3 },
    { lineId: 1, stationId: 10, order: 10, distanceKm: 13.0, timeFromPrev: 4 },
    // Tuyến 3 (id: 2)
    { lineId: 2, stationId: 11, order: 1, distanceKm: 0.0, timeFromPrev: 0 },
    { lineId: 2, stationId: 12, order: 2, distanceKm: 1.4, timeFromPrev: 3 },
    { lineId: 2, stationId: 13, order: 3, distanceKm: 2.8, timeFromPrev: 2 },
    { lineId: 2, stationId: 14, order: 4, distanceKm: 4.1, timeFromPrev: 3 },
    { lineId: 2, stationId: 15, order: 5, distanceKm: 5.3, timeFromPrev: 2 },
    { lineId: 2, stationId: 16, order: 6, distanceKm: 6.5, timeFromPrev: 2 },
    { lineId: 2, stationId: 17, order: 7, distanceKm: 7.8, timeFromPrev: 3 },
    { lineId: 2, stationId: 18, order: 8, distanceKm: 9.1, timeFromPrev: 2 },
    { lineId: 2, stationId: 1, order: 9, distanceKm: 11.2, timeFromPrev: 3 },
    { lineId: 2, stationId: 19, order: 10, distanceKm: 12.5, timeFromPrev: 3 },
    // Tuyến 1 (id: 3)
    { lineId: 3, stationId: 20, order: 1, distanceKm: 0.0, timeFromPrev: 0 },
    { lineId: 3, stationId: 19, order: 2, distanceKm: 1.6, timeFromPrev: 3 },
    { lineId: 3, stationId: 21, order: 3, distanceKm: 4.2, timeFromPrev: 4 },
    { lineId: 3, stationId: 22, order: 4, distanceKm: 6.8, timeFromPrev: 4 }
  ],
  ticket_types: [
    {
      id: 1,
      code: 'SINGLE',
      name: 'Vé Lượt Tiêu Chuẩn',
      category: 'SINGLE',
      description: 'Sử dụng 01 lượt di chuyển giữa ga đi và ga đến đã chọn. Giá = 8.000đ + 2.000đ × số ga di chuyển (tự động tính theo khoảng cách số ga).',
      basePrice: 8000,
      validityHours: 24,
      discountPercent: 0,
      requiresStudentId: false,
      badgeText: 'Linh hoạt',
      active: true
    },
    {
      id: 2,
      code: 'DAY',
      name: 'Vé Ngày Không Giới Hạn',
      category: 'DAY',
      description: 'Đi lại không giới hạn số lượt trên toàn mạng lưới Metro Quý Công trong 24 giờ kể từ lúc kích hoạt.',
      basePrice: 30000,
      validityHours: 24,
      discountPercent: 0,
      requiresStudentId: false,
      badgeText: 'Phổ biến nhất',
      active: true
    },
    {
      id: 3,
      code: 'MONTH',
      name: 'Vé Tháng Phổ Thông',
      category: 'MONTH',
      description: 'Đi lại không giới hạn trên tất cả các tuyến Metro Quý Công trong 30 ngày. Tiết kiệm tới 45% chi phí đi lại.',
      basePrice: 200000,
      validityHours: 720,
      discountPercent: 0,
      requiresStudentId: false,
      badgeText: 'Tiết kiệm 45%',
      active: true
    },
    {
      id: 4,
      code: 'STUDENT',
      name: 'Vé Tháng Ưu Tiên HSSV',
      category: 'STUDENT',
      description: 'Ưu đãi giảm 50% dành riêng cho Học sinh - Sinh viên có thẻ HSSV hợp lệ trong 30 ngày trên toàn hệ thống.',
      basePrice: 100000,
      validityHours: 720,
      discountPercent: 50,
      requiresStudentId: true,
      badgeText: 'Ưu đãi 50%',
      active: true
    }
  ],
  promotions: [
    {
      id: 1,
      code: 'CHAOBANMOI',
      title: 'Chào Bạn Mới Metro Quý Công',
      description: 'Giảm ngay 10.000đ cho đơn đặt vé từ 25.000đ trở lên. Áp dụng cho tất cả hành khách.',
      discountType: 'FIXED',
      discountValue: 10000,
      maxDiscountAmount: 10000,
      minOrderAmount: 25000,
      active: true,
      validTo: '31/12/2027'
    },
    {
      id: 2,
      code: 'METROXANH20',
      title: 'Sống Xanh Cùng Metro - Giảm 20%',
      description: 'Giảm 20% tổng giá trị đơn hàng (tối đa 40.000đ) cho hóa đơn từ 30.000đ.',
      discountType: 'PERCENT',
      discountValue: 20,
      maxDiscountAmount: 40000,
      minOrderAmount: 30000,
      active: true,
      validTo: '31/12/2027'
    },
    {
      id: 3,
      code: 'HSSV50',
      title: 'Tiếp Sức Đến Trường HSSV',
      description: 'Giảm thêm 15.000đ cho đơn vé tháng ưu tiên HSSV từ 90.000đ trở lên.',
      discountType: 'FIXED',
      discountValue: 15000,
      maxDiscountAmount: 15000,
      minOrderAmount: 90000,
      active: true,
      validTo: '31/12/2027'
    },
    {
      id: 4,
      code: 'CUOITUAN15',
      title: 'Vi Vu Cuối Tuần Giảm 15%',
      description: 'Giảm 15% (tối đa 25.000đ) cho mọi đơn đặt vé từ 15.000đ.',
      discountType: 'PERCENT',
      discountValue: 15,
      maxDiscountAmount: 25000,
      minOrderAmount: 15000,
      active: true,
      validTo: '31/12/2027'
    }
  ],
  orders: [
    {
      id: 1,
      orderCode: 'MQC-ORD-20260001',
      userId: 1,
      ticketTypeId: 2,
      originStationId: 1,
      destinationStationId: 9,
      quantity: 1,
      unitPrice: 30000,
      discountAmount: 10000,
      finalAmount: 20000,
      promoCode: 'CHAOBANMOI',
      status: 'PAID',
      passengerNote: 'Vé ngày trải nghiệm tuyến Cát Linh - Hà Đông',
      studentSchool: '',
      studentCode: '',
      studentCardImage: '',
      createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString()
    }
  ],
  tickets: [
    {
      id: 1,
      ticketCode: 'MQC-TK-88291001',
      qrToken: 'METROQC|MQC-TK-88291001|USER1|ACTIVE|9F8E7D6C5B4A',
      orderId: 1,
      userId: 1,
      ticketTypeId: 2,
      originStationId: 1,
      destinationStationId: 9,
      passengerName: 'Nguyễn Văn An',
      studentSchool: '',
      studentCode: '',
      studentCardImage: '',
      validFrom: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
      validUntil: new Date(Date.now() + 22 * 3600 * 1000).toISOString(),
      status: 'ACTIVE',
      createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString()
    }
  ],
  payments: [
    {
      id: 1,
      transactionCode: 'PAY-MQC-990011',
      orderId: 1,
      paymentMethod: 'QR_BANKING',
      providerName: 'VietQR - Ngân hàng MB Bank',
      amount: 20000,
      status: 'SUCCESS',
      failureReason: null,
      paidAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
      createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString()
    }
  ],
  support_requests: [],
  chat_messages: [
    {
      id: 1,
      sender: 'BOT',
      content: 'Xin chào! Tôi là Trợ lý AI của METRO QUÝ CÔNG. Tôi có thể giúp bạn tra cứu lộ trình giữa 2 ga bất kỳ, tư vấn giá vé, mã khuyến mãi hoặc hướng dẫn mua vé QR. Bạn cần hỗ trợ gì hôm nay?',
      timestamp: new Date().toISOString()
    }
  ]
};

// ============================================================================
// 5. COMPONENT XÁC THỰC HỒ SƠ HỌC SINH - SINH VIÊN (CHỌN TRƯỜNG + MSSV + ẢNH THẺ)
// ============================================================================
function StudentVerificationFields({
  schoolSelect,
  setSchoolSelect,
  customSchool,
  setCustomSchool,
  studentCode,
  setStudentCode,
  cardImage,
  setCardImage,
  onToast
}) {
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast?.('error', 'Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WEBP...).');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      onToast?.('error', 'Dung lượng ảnh thẻ tối đa 3MB để đảm bảo lưu trữ mượt mà.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCardImage(String(reader.result || ''));
      onToast?.('success', 'Đã tải lên ảnh thẻ Học sinh - Sinh viên!');
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs uppercase tracking-wide">
          <GraduationCap className="w-4 h-4 text-[#059669]" />
          Thông tin xác thực Học sinh – Sinh viên
        </div>
        <span className="text-[11px] font-bold bg-emerald-600 text-white px-2.5 py-0.5 rounded-full">
          Giảm 50% vé tháng
        </span>
      </div>

      <div>
        <label className="block text-xs font-bold text-emerald-950 mb-1">
          1. Trường Đại học / Học viện / THPT đang theo học *
        </label>
        <select
          value={schoolSelect}
          onChange={(e) => setSchoolSelect(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-white text-sm font-medium text-slate-800 focus:outline-none focus:border-[#059669]"
        >
          <option value="">-- Chọn trường của bạn --</option>
          {HANOI_SCHOOLS.map((school) => (
            <option key={school} value={school}>
              {school}
            </option>
          ))}
          <option value="__OTHER__">Trường khác (Tự nhập tên trường)</option>
        </select>

        {schoolSelect === '__OTHER__' && (
          <input
            type="text"
            value={customSchool}
            onChange={(e) => setCustomSchool(e.target.value)}
            placeholder="Nhập đầy đủ tên trường của bạn..."
            className="mt-2 w-full px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-white text-sm font-medium focus:outline-none focus:border-[#059669]"
          />
        )}
      </div>

      <div>
        <label className="block text-xs font-bold text-emerald-950 mb-1">
          2. Mã số sinh viên / Mã thẻ học sinh *
        </label>
        <input
          type="text"
          value={studentCode}
          onChange={(e) => setStudentCode(e.target.value.toUpperCase())}
          placeholder="VD: SV20268899 hoặc 20245678"
          className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-white text-sm font-mono font-bold uppercase focus:outline-none focus:border-[#059669]"
        />
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <label className="block text-xs font-bold text-emerald-950">
            3. Ảnh chụp mặt trước thẻ Sinh viên / Học sinh *
          </label>
          <button
            type="button"
            onClick={() => {
              setCardImage(DEMO_STUDENT_CARD_SVG);
              onToast?.('info', 'Đã nạp ảnh thẻ sinh viên mẫu để trải nghiệm.');
            }}
            className="text-[11px] font-bold text-[#0B4F9F] hover:underline flex items-center gap-1"
          >
            <IdCard className="w-3.5 h-3.5" />
            Dùng ảnh thẻ demo mẫu
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {cardImage ? (
          <div className="bg-white rounded-xl p-3 border border-emerald-300 space-y-2.5">
            <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100 flex justify-center">
              <img
                src={cardImage}
                alt="Ảnh thẻ sinh viên"
                className="max-h-44 w-auto object-contain"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#059669] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Đã đính kèm ảnh thẻ hợp lệ
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#0B4F9F] text-xs font-bold transition"
                >
                  Đổi ảnh khác
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCardImage('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold flex items-center gap-1 transition"
                >
                  <Trash2 className="w-3 h-3" /> Xóa
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-5 px-4 rounded-xl border-2 border-dashed border-emerald-300 bg-white hover:bg-emerald-50/50 transition flex flex-col items-center justify-center text-center gap-1.5"
          >
            <div className="w-10 h-10 rounded-full bg-emerald-100 text-[#059669] flex items-center justify-center">
              <Upload className="w-5 h-5" />
            </div>
            <div className="text-xs font-bold text-slate-800">
              Nhấn để tải lên ảnh thẻ HSSV từ máy tính
            </div>
            <div className="text-[11px] text-slate-500">
              Hỗ trợ JPG, PNG, WEBP (tối đa 3MB) • Rõ họ tên, tên trường & mã số
            </div>
          </button>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 6. SƠ ĐỒ TUYẾN ĐƯỜNG TRỰC QUAN (ROUTE DIAGRAM)
// ============================================================================
function RouteDiagram({ route }) {
  if (!route) return null;

  return (
    <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h4 className="font-bold text-slate-800 flex items-center gap-2">
          <Navigation className="w-4 h-4 text-[#0B4F9F]" />
          Sơ đồ lộ trình di chuyển ({route.stopsCount} chặng ga)
        </h4>
        <div className="flex flex-wrap gap-2">
          {route.lines.map((l) => (
            <span
              key={l.id}
              style={{ backgroundColor: l.colorHex }}
              className="text-xs font-bold text-white px-3 py-1 rounded-full shadow-sm"
            >
              {l.code}: {l.shortName}
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {route.legs.map((leg, legIdx) => (
          <div key={legIdx} className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Chặng {legIdx + 1}: <span style={{ color: leg.line.colorHex }}>{leg.line.name}</span>
              </span>
              <span className="text-xs font-medium text-slate-500">
                {leg.stations.length - 1} ga • Tần suất {leg.line.frequencyMinutes} phút/chuyến
              </span>
            </div>

            <div className="relative pl-6 space-y-3">
              <div
                className="absolute left-2.5 top-2 bottom-2 w-1 rounded-full"
                style={{ backgroundColor: leg.line.colorHex }}
              />
              {leg.stations.map((st, idx) => {
                const isStart = idx === 0;
                const isEnd = idx === leg.stations.length - 1;
                const isHub = route.transferStation && st.id === route.transferStation.id;
                return (
                  <div key={`${legIdx}-${st.id}`} className="relative flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span
                        className={`-ml-5 w-4 h-4 rounded-full border-2 flex items-center justify-center bg-white z-10 ${
                          isStart || isEnd || isHub ? 'scale-125' : ''
                        }`}
                        style={{
                          borderColor: isHub ? '#F59E0B' : leg.line.colorHex,
                          backgroundColor: isStart || isEnd ? leg.line.colorHex : '#FFFFFF'
                        }}
                      />
                      <div>
                        <span
                          className={`text-sm ${
                            isStart || isEnd || isHub ? 'font-bold text-slate-900' : 'font-medium text-slate-600'
                          }`}
                        >
                          {st.name}
                        </span>
                        <span className="text-xs text-slate-400 ml-2">({st.district})</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {legIdx === 0 && isStart && (
                        <span className="text-[11px] font-bold bg-blue-100 text-[#0B4F9F] px-2 py-0.5 rounded-md">
                          Ga xuất phát
                        </span>
                      )}
                      {isHub && (
                        <span className="text-[11px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md">
                          Ga trung chuyển đổi tàu
                        </span>
                      )}
                      {legIdx === route.legs.length - 1 && isEnd && (
                        <span className="text-[11px] font-bold bg-emerald-100 text-[#059669] px-2 py-0.5 rounded-md">
                          Ga đích đến
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 6. CHATBOT AI GÓC DƯỚI BÊN PHẢI (LƯU LỊCH SỬ + TRA CỨU TUYẾN THỰC TẾ)
// ============================================================================
function MetroChatbotWidget({ db, onAddMessage }) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [db.chat_messages, isOpen, isTyping]);

  const generateSmartReply = (userText) => {
    const q = userText.toLowerCase();

    // 1. Nhận diện hỏi lộ trình giữa 2 ga có trong DB
    const matchedStations = db.stations.filter((s) => {
      const shortName = s.name.replace(/^Ga\s+/i, '').toLowerCase();
      return q.includes(shortName);
    });

    if (matchedStations.length >= 2) {
      matchedStations.sort(
        (a, b) =>
          q.indexOf(a.name.replace(/^Ga\s+/i, '').toLowerCase()) -
          q.indexOf(b.name.replace(/^Ga\s+/i, '').toLowerCase())
      );
      const origin = matchedStations[0];
      const dest = matchedStations[1];
      const route = findMetroRoute(origin.id, dest.id, db);
      if (route) {
        return (
          `Lộ trình từ **${origin.name}** đến **${dest.name}**:\n` +
          `• Tuyến: ${route.lines.map((l) => l.name).join(' ➔ ')}\n` +
          (route.isTransfer ? `• Đổi tàu tại: **${route.transferStation.name}**\n` : '• Đi thẳng không cần đổi tàu\n') +
          `• Số chặng: ${route.stopsCount} ga (${route.distanceKm} km)\n` +
          `• Thời gian dự kiến: ~${route.estimatedMinutes} phút\n` +
          `• Giá vé lượt tiêu chuẩn: **${formatCurrency(route.singleFare)}**\n` +
          `Bạn có thể vào mục "Tra cứu tuyến" hoặc "Mua vé" để đặt vé QR ngay!`
        );
      }
    }

    // 2. Hỏi về giá vé
    if (q.includes('giá vé') || q.includes('bao nhiêu tiền') || q.includes('bảng giá') || q.includes('vé tháng') || q.includes('sinh viên') || q.includes('hssv')) {
      return (
        `Bảng giá vé hiện hành tại **METRO QUÝ CÔNG**:\n` +
        `1. **Vé Lượt Tiêu Chuẩn:** 8.000đ + 2.000đ × số ga di chuyển (ví dụ 1 ga = 10.000đ).\n` +
        `2. **Vé Ngày Không Giới Hạn:** 30.000đ (đi không giới hạn trong 24 giờ).\n` +
        `3. **Vé Tháng Phổ Thông:** 200.000đ (không giới hạn 30 ngày).\n` +
        `4. **Vé Tháng Ưu Tiên HSSV:** 100.000đ (giảm 50% cho học sinh, sinh viên khi chọn trường, điền MSSV và tải lên ảnh thẻ HSSV).`
      );
    }

    // 3. Hỏi về khuyến mãi / mã giảm giá
    if (q.includes('khuyến mãi') || q.includes('mã giảm') || q.includes('voucher') || q.includes('ưu đãi')) {
      return (
        `Các mã khuyến mãi đang áp dụng khi đặt vé:\n` +
        `• **CHAOBANMOI**: Giảm 10.000đ cho đơn từ 25.000đ.\n` +
        `• **METROXANH20**: Giảm 20% (tối đa 40.000đ) cho đơn từ 30.000đ.\n` +
        `• **HSSV50**: Giảm 15.000đ cho vé tháng HSSV từ 90.000đ.\n` +
        `• **CUOITUAN15**: Giảm 15% (tối đa 25.000đ) cho đơn từ 15.000đ.`
      );
    }

    // 4. Hỏi hướng dẫn đăng ký / mua vé / thanh toán QR
    if (q.includes('mua vé') || q.includes('đặt vé') || q.includes('thanh toán') || q.includes('đăng ký') || q.includes('qr')) {
      return (
        `Hướng dẫn đặt vé điện tử QR trong 3 bước:\n` +
        `• **Bước 1:** Đăng nhập tài khoản (hoặc dùng nút điền nhanh tài khoản Demo tại trang Đăng nhập).\n` +
        `• **Bước 2:** Vào trang **Mua vé**, chọn loại vé, ga đi – ga đến và nhập mã giảm giá.\n` +
        `• **Bước 3:** Tại trang **Thanh toán**, chọn VietQR hoặc Ví điện tử và bấm **"Xác nhận thanh toán"** để kích hoạt mã QR qua cổng soát vé.`
      );
    }

    // 5. Hỏi giờ hoạt động / các tuyến
    if (q.includes('giờ') || q.includes('mấy giờ') || q.includes('tuyến') || q.includes('hoạt động')) {
      return (
        `METRO QUÝ CÔNG vận hành từ **05:30 đến 23:00** hàng ngày (tần suất 6–7 phút/chuyến) gồm 3 tuyến:\n` +
        `• **Tuyến 2A:** Cát Linh – Hà Đông – Yên Nghĩa (10 ga)\n` +
        `• **Tuyến 3:** Nhổn – Cầu Giấy – Cát Linh – Ga Hà Nội (10 ga)\n` +
        `• **Tuyến 1:** Hồ Hoàn Kiếm – Ga Hà Nội – Giáp Bát (4 ga)`
      );
    }

    return (
      `Tôi đã ghi nhận câu hỏi của bạn! Bạn có thể hỏi cụ thể hơn như:\n` +
      `• *"Từ ga Nhổn đi ga Hà Đông hết bao nhiêu tiền?"*\n` +
      `• *"Bảng giá vé tháng và vé HSSV như thế nào?"*\n` +
      `• *"Có mã khuyến mãi nào đang áp dụng?"*\n` +
      `• *"Hướng dẫn cách mua vé QR"*`
    );
  };

  const handleSend = (textToSend) => {
    const clean = (textToSend ?? input).trim();
    if (!clean) return;

    onAddMessage('USER', clean);
    setInput('');
    setIsTyping(true);

    setTimeout(() => {
      const reply = generateSmartReply(clean);
      onAddMessage('BOT', reply);
      setIsTyping(false);
    }, 550);
  };

  const quickPrompts = [
    'Từ Nhổn đi Hà Đông giá bao nhiêu?',
    'Bảng giá vé & ưu đãi HSSV',
    'Mã khuyến mãi hiện có',
    'Cách mua vé điện tử QR'
  ];

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {isOpen ? (
        <div className="w-[360px] sm:w-[400px] h-[520px] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
          <div className="bg-gradient-to-r from-[#0B4F9F] to-[#059669] p-4 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="font-bold text-sm">Trợ lý AI Metro Quý Công</h3>
                <p className="text-xs text-blue-100 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" />
                  Trực tuyến • Hỗ trợ hành khách 24/7
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-lg hover:bg-white/20 transition"
              title="Thu gọn"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
            {db.chat_messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender === 'USER' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-line leading-relaxed shadow-sm ${
                    msg.sender === 'USER'
                      ? 'bg-[#0B4F9F] text-white rounded-br-sm'
                      : 'bg-white text-slate-700 border border-slate-200 rounded-bl-sm'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-2xl px-4 py-2.5 text-xs text-slate-500 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-[#0B4F9F] rounded-full animate-bounce" />
                  <span className="w-1.5 h-1.5 bg-[#059669] rounded-full animate-bounce delay-100" />
                  <span className="w-1.5 h-1.5 bg-[#0B4F9F] rounded-full animate-bounce delay-200" />
                  Đang tra cứu dữ liệu...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="px-3 py-2 bg-white border-t border-slate-100 flex gap-1.5 overflow-x-auto">
            {quickPrompts.map((p, idx) => (
              <button
                key={idx}
                onClick={() => handleSend(p)}
                className="shrink-0 text-xs bg-blue-50 hover:bg-blue-100 text-[#0B4F9F] font-medium px-2.5 py-1 rounded-full transition"
              >
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi lộ trình, giá vé, khuyến mãi..."
              className="flex-1 text-sm px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#0B4F9F]"
            />
            <button
              type="submit"
              disabled={!input.trim() || isTyping}
              className="p-2.5 rounded-xl bg-[#059669] hover:bg-emerald-700 disabled:opacity-40 text-white transition"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          onClick={() => setIsOpen(true)}
          className="group flex items-center gap-3 bg-gradient-to-r from-[#0B4F9F] to-[#059669] text-white px-4 py-3.5 rounded-full shadow-xl hover:shadow-2xl hover:scale-105 transition-all"
        >
          <div className="relative">
            <MessageSquare className="w-6 h-6" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-300 rounded-full animate-ping" />
          </div>
          <span className="hidden sm:inline font-semibold text-sm pr-1">Hỏi AI Metro</span>
        </button>
      )}
    </div>
  );
}

// ============================================================================
// 7. ỨNG DỤNG CHÍNH: METRO QUÝ CÔNG (GIAO DIỆN KHÁCH HÀNG)
// ============================================================================
// ============================================================================
// THÀNH PHẦN BỔ SUNG (file gốc bị thiếu): hộp xác nhận + mã QR minh họa
// ============================================================================
function ConfirmModal({ modal, onClose }) {
  if (!modal) return null;
  const danger = modal.variant === 'danger';
  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl space-y-3" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-extrabold text-slate-900">{modal.title}</h3>
        <p className="text-sm text-slate-600 leading-relaxed">{modal.message}</p>
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold">
            Hủy
          </button>
          <button
            onClick={() => {
              onClose();
              if (modal.onConfirm) modal.onConfirm();
            }}
            className={`px-4 py-2 rounded-xl text-white text-sm font-bold ${danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#0B4F9F] hover:bg-[#093f7f]'}`}
          >
            {modal.confirmText || 'Xác nhận'}
          </button>
        </div>
      </div>
    </div>
  );
}

// Mã QR minh họa (demo): lưới 25x25 sinh từ chuỗi giá trị, có 3 ô định vị.
// Không phải mã QR chuẩn ISO – chỉ dùng cho bản trình diễn.
function UniqueQrSvg({ value = '', size = 160, className = '' }) {
  const N = 25;
  const cells = useMemo(() => {
    let h = 2166136261;
    const str = String(value);
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    const rand = () => {
      h ^= h << 13; h >>>= 0;
      h ^= h >>> 17;
      h ^= h << 5; h >>>= 0;
      return h;
    };
    const inFinder = (x, y) => (x < 8 && y < 8) || (x >= N - 8 && y < 8) || (x < 8 && y >= N - 8);
    const out = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!inFinder(x, y) && rand() % 2 === 0) out.push([x, y]);
    return out;
  }, [value]);
  const finder = (ox, oy) => (
    <g key={`${ox}-${oy}`}>
      <rect x={ox} y={oy} width="7" height="7" fill="#0f172a" />
      <rect x={ox + 1} y={oy + 1} width="5" height="5" fill="#fff" />
      <rect x={ox + 2} y={oy + 2} width="3" height="3" fill="#0f172a" />
    </g>
  );
  return (
    <svg width={size} height={size} viewBox={`0 0 ${N} ${N}`} shapeRendering="crispEdges" className={`bg-white rounded-lg p-1 ${className}`}>
      <rect width={N} height={N} fill="#fff" />
      {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#0f172a" />)}
      {finder(0, 0)}
      {finder(N - 7, 0)}
      {finder(0, N - 7)}
    </svg>
  );
}

// ============================================================================
// TRANG QUẢN TRỊ (ADMIN) – dùng chung dữ liệu với trang khách hàng
// Truy cập: /admin  (hoặc thêm ?admin vào địa chỉ khi chạy thử)
// ============================================================================
const ADMIN_ACCOUNT = { email: 'admin@metroquycong.vn', password: '12345678', name: 'Quản trị viên Metro Quý Công' };
const ADMIN_SESSION_KEY = 'METRO_QC_ADMIN_SESSION';

const fmtMoney = (n) => `${Number(n || 0).toLocaleString('vi-VN')}đ`;
const fmtTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleString('vi-VN');
};
const nextId = (arr) => (arr.length ? Math.max(...arr.map((x) => Number(x.id) || 0)) + 1 : 1);

// Ô nhập số cho admin: chỉ lưu khi rời ô và giá trị hợp lệ (>= min), ngược lại trả về giá trị cũ
function NumInput({ value, min = 0, max = Infinity, onCommit, onInvalid, className = '' }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const n = Number(text);
    if (text.trim() === '' || !Number.isFinite(n) || n < min || n > max) {
      setText(String(value));
      if (onInvalid) onInvalid(`Giá trị phải là số từ ${min.toLocaleString('vi-VN')}${max === Infinity ? ' trở lên' : ` đến ${max}`}.`);
      return;
    }
    if (n !== value) onCommit(n);
  };
  return (
    <input
      type="number"
      className={className}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
}

function AdminBadge({ tone = 'slate', children }) {
  const map = {
    green: 'bg-emerald-100 text-emerald-800',
    red: 'bg-rose-100 text-rose-800',
    amber: 'bg-amber-100 text-amber-800',
    blue: 'bg-blue-100 text-blue-800',
    slate: 'bg-slate-100 text-slate-700'
  };
  return <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${map[tone]}`}>{children}</span>;
}

function AdminPortal({ db, setDb }) {
  const [session, setSession] = useState(() => localStorage.getItem(ADMIN_SESSION_KEY) === '1');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tab, setTab] = useState('dashboard');
  const [toast, setToast] = useState(null);
  const [orderFilter, setOrderFilter] = useState('ALL');
  const [orderQuery, setOrderQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [customerQuery, setCustomerQuery] = useState('');
  const [stationQuery, setStationQuery] = useState('');
  const [stationForm, setStationForm] = useState(null);
  const [promoForm, setPromoForm] = useState(null);

  const notify = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const userOf = (id) => db.users.find((u) => u.id === id);
  const stationOf = (id) => db.stations.find((s) => s.id === id);
  const typeOf = (id) => db.ticket_types.find((t) => t.id === id);

  const stats = useMemo(() => {
    const paid = db.orders.filter((o) => o.status === 'PAID');
    return {
      revenue: paid.reduce((s, o) => s + (o.finalAmount || 0) - (o.refundedAmount || 0), 0),
      refunded: db.orders.reduce((s, o) => s + (o.refundedAmount || 0), 0),
      orders: db.orders.length,
      paid: paid.length,
      pending: db.orders.filter((o) => o.status === 'PENDING').length,
      cancelled: db.orders.filter((o) => o.status === 'CANCELLED').length,
      activeTickets: db.tickets.filter((t) => t.status === 'ACTIVE').length,
      customers: db.users.length,
      support: db.support_requests.length
    };
  }, [db]);

  const revenueByType = useMemo(() => {
    const m = {};
    db.orders
      .filter((o) => o.status === 'PAID')
      .forEach((o) => {
        const name = typeOf(o.ticketTypeId)?.name || 'Khác';
        m[name] = (m[name] || 0) + (o.finalAmount || 0) - (o.refundedAmount || 0);
      });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db]);

  const login = (e) => {
    e.preventDefault();
    if (email.trim().toLowerCase() === ADMIN_ACCOUNT.email && password === ADMIN_ACCOUNT.password) {
      localStorage.setItem(ADMIN_SESSION_KEY, '1');
      setSession(true);
      setPassword('');
    } else {
      notify('error', 'Sai email hoặc mật khẩu quản trị.');
    }
  };
  const logout = () => {
    localStorage.removeItem(ADMIN_SESSION_KEY);
    setSession(false);
  };

  const Toast = () =>
    toast ? (
      <div
        className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-lg border text-sm font-semibold bg-white ${
          toast.type === 'error' ? 'border-rose-300 text-rose-800' : 'border-emerald-300 text-emerald-800'
        }`}
      >
        {toast.message}
      </div>
    ) : null;

  // ---------- Đăng nhập ----------
  if (!session) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 font-sans">
        <Toast />
        <form onSubmit={login} className="w-full max-w-sm bg-white rounded-3xl p-8 shadow-2xl space-y-4">
          <div className="text-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-3">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-extrabold text-slate-900">METRO QUÝ CÔNG • Admin</h1>
            <p className="text-xs text-slate-500 mt-1">Đăng nhập khu vực quản trị hệ thống bán vé</p>
          </div>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@metroquycong.vn"
            className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm"
            required
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mật khẩu"
            className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm"
            required
          />
          <button className="w-full py-2.5 rounded-xl bg-[#0B4F9F] hover:bg-[#093f7f] text-white font-bold text-sm">
            Đăng nhập quản trị
          </button>
          <button
            type="button"
            onClick={() => {
              setEmail(ADMIN_ACCOUNT.email);
              setPassword(ADMIN_ACCOUNT.password);
            }}
            className="w-full py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold"
          >
            Điền tài khoản Admin mẫu
          </button>
          <a href="/" className="block text-center text-xs text-[#0B4F9F] font-semibold">
            ← Về trang khách hàng
          </a>
        </form>
      </div>
    );
  }

  // ---------- Hành động ----------
  const cancelOrder = (o, refund) => {
    if (!window.confirm(refund ? `Hoàn tiền & hủy đơn ${o.orderCode}?` : `Hủy đơn ${o.orderCode}?`)) return;
    setDb((prev) => ({
      ...prev,
      orders: prev.orders.map((x) =>
        x.id === o.id
          ? refund
            ? { ...x, status: 'REFUNDED', refundedAmount: x.finalAmount }
            : { ...x, status: 'CANCELLED' }
          : x
      ),
      tickets: prev.tickets.map((t) => (t.orderId === o.id ? { ...t, status: refund ? 'REFUNDED' : 'CANCELLED' } : t)),
      payments: refund
        ? prev.payments.map((p) => (p.orderId === o.id && p.status === 'SUCCESS' ? { ...p, status: 'REFUNDED' } : p))
        : prev.payments
    }));
    setSelectedOrder(null);
    notify('ok', refund ? 'Đã hoàn tiền và hủy đơn.' : 'Đã hủy đơn.');
  };
  const setTicketStatus = (t, status) => {
    setDb((prev) => ({ ...prev, tickets: prev.tickets.map((x) => (x.id === t.id ? { ...x, status } : x)) }));
    notify('ok', `Đã đổi trạng thái vé ${t.ticketCode}.`);
  };
  const toggleCustomer = (u) => {
    setDb((prev) => ({
      ...prev,
      users: prev.users.map((x) => (x.id === u.id ? { ...x, active: x.active === false } : x))
    }));
    notify('ok', u.active === false ? 'Đã mở khóa tài khoản.' : 'Đã khóa tài khoản.');
  };
  const resetPassword = (u) => {
    if (!window.confirm(`Đặt lại mật khẩu của ${u.fullName} về 12345678?`)) return;
    setDb((prev) => ({ ...prev, users: prev.users.map((x) => (x.id === u.id ? { ...x, passwordHash: '12345678' } : x)) }));
    notify('ok', 'Đã đặt lại mật khẩu về 12345678.');
  };
  const saveStation = (e) => {
    e.preventDefault();
    const f = stationForm;
    if (!f.name.trim() || !f.code.trim()) return notify('error', 'Nhập mã ga và tên ga.');
    if (db.stations.some((x) => x.id !== f.id && x.code.toLowerCase() === f.code.trim().toLowerCase()))
      return notify('error', 'Mã ga đã tồn tại.');
    setDb((prev) => {
      if (f.id) return { ...prev, stations: prev.stations.map((s) => (s.id === f.id ? { ...s, ...f } : s)) };
      return {
        ...prev,
        stations: [
          ...prev.stations,
          { ...f, name: f.name.trim(), code: f.code.trim().toUpperCase(), id: nextId(prev.stations), facilities: [], isInterchange: false, openedYear: new Date().getFullYear() }
        ]
      };
    });
    setStationForm(null);
    notify('ok', 'Đã lưu nhà ga.');
  };
  const toggleStation = (s) => {
    setDb((prev) => ({
      ...prev,
      stations: prev.stations.map((x) => (x.id === s.id ? { ...x, status: x.status === 'ACTIVE' ? 'MAINTENANCE' : 'ACTIVE' } : x))
    }));
  };
  const updateLine = (id, patch) =>
    setDb((prev) => ({ ...prev, metro_lines: prev.metro_lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  const updateType = (id, patch) =>
    setDb((prev) => ({ ...prev, ticket_types: prev.ticket_types.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
  const savePromo = (e) => {
    e.preventDefault();
    const f = { ...promoForm, code: promoForm.code.trim().toUpperCase() };
    if (!f.code || !f.title.trim()) return notify('error', 'Nhập mã và tiêu đề khuyến mãi.');
    if (!f.id && db.promotions.some((p) => p.code === f.code)) return notify('error', 'Mã khuyến mãi đã tồn tại.');
    f.discountValue = Number(f.discountValue);
    f.maxDiscountAmount = Number(f.maxDiscountAmount) || 0;
    f.minOrderAmount = Number(f.minOrderAmount) || 0;
    if (!Number.isFinite(f.discountValue) || f.discountValue <= 0) return notify('error', 'Giá trị giảm phải lớn hơn 0.');
    if (f.discountType === 'PERCENT' && f.discountValue > 100) return notify('error', 'Giảm theo % không được quá 100.');
    if (f.maxDiscountAmount < 0 || f.minOrderAmount < 0) return notify('error', 'Giảm tối đa và đơn tối thiểu không được âm.');
    if (!/^[A-Z0-9]{3,20}$/.test(f.code)) return notify('error', 'Mã chỉ gồm chữ/số, dài 3–20 ký tự.');
    setDb((prev) =>
      f.id
        ? { ...prev, promotions: prev.promotions.map((p) => (p.id === f.id ? { ...p, ...f } : p)) }
        : { ...prev, promotions: [...prev.promotions, { ...f, id: nextId(prev.promotions) }] }
    );
    setPromoForm(null);
    notify('ok', 'Đã lưu khuyến mãi.');
  };
  const deletePromo = (p) => {
    if (!window.confirm(`Xóa mã ${p.code}?`)) return;
    setDb((prev) => ({ ...prev, promotions: prev.promotions.filter((x) => x.id !== p.id) }));
  };
  const deleteSupport = (id) =>
    setDb((prev) => ({ ...prev, support_requests: prev.support_requests.filter((x) => x.id !== id) }));

  const statusTone = (s) =>
    ({ PAID: 'green', ACTIVE: 'green', SUCCESS: 'green', PENDING: 'amber', PENDING_PAYMENT: 'amber', CANCELLED: 'red', REFUNDED: 'red', FAILED: 'red', MAINTENANCE: 'amber' }[s] || 'slate');

  const orders = db.orders
    .filter((o) => orderFilter === 'ALL' || o.status === orderFilter)
    .filter((o) => {
      const q = orderQuery.trim().toLowerCase();
      if (!q) return true;
      return o.orderCode.toLowerCase().includes(q) || (userOf(o.userId)?.fullName || '').toLowerCase().includes(q);
    })
    .slice()
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  const tabs = [
    { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
    { id: 'orders', label: 'Đơn hàng', icon: Receipt },
    { id: 'tickets', label: 'Vé', icon: Ticket },
    { id: 'stations', label: 'Nhà ga', icon: Building2 },
    { id: 'fares', label: 'Giá vé & tuyến', icon: Banknote },
    { id: 'promos', label: 'Khuyến mãi', icon: Tag },
    { id: 'customers', label: 'Khách hàng', icon: Users },
    { id: 'support', label: 'Hỗ trợ', icon: MessageSquare }
  ];

  const inputCls = 'border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm w-full';
  const card = 'bg-white rounded-2xl border border-slate-200 shadow-sm';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">
      <Toast />
      <header className="bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="font-extrabold text-sm tracking-wide">
            METRO QUÝ CÔNG <span className="text-amber-400">• Admin</span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <a href="/" className="text-slate-300 hover:text-white">Trang khách hàng</a>
            <button onClick={logout} className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 font-semibold flex items-center gap-1.5">
              <LogOut className="w-3.5 h-3.5" /> Đăng xuất
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6 space-y-5">
        <nav className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-sm font-bold flex items-center gap-2 ${
                  tab === t.id ? 'bg-[#0B4F9F] text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4" /> {t.label}
              </button>
            );
          })}
        </nav>

        {/* TỔNG QUAN */}
        {tab === 'dashboard' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                ['Doanh thu (đơn đã thanh toán)', fmtMoney(stats.revenue), 'text-emerald-700'],
                ['Tổng đơn hàng', stats.orders, 'text-slate-900'],
                ['Chờ thanh toán', stats.pending, 'text-amber-600'],
                ['Đơn đã hủy', stats.cancelled, 'text-rose-600'],
                ['Vé đang hiệu lực', stats.activeTickets, 'text-[#0B4F9F]'],
                ['Khách hàng', stats.customers, 'text-slate-900'],
                ['Đơn đã thanh toán', stats.paid, 'text-emerald-700'],
                ['Yêu cầu hỗ trợ', stats.support, 'text-slate-900'],
                ['Tổng tiền đã hoàn', fmtMoney(stats.refunded), 'text-rose-600']
              ].map(([l, v, c]) => (
                <div key={l} className={`${card} p-4`}>
                  <div className="text-[11px] font-semibold text-slate-500">{l}</div>
                  <div className={`text-2xl font-extrabold mt-1 ${c}`}>{v}</div>
                </div>
              ))}
            </div>
            <div className="grid lg:grid-cols-2 gap-5">
              <div className={`${card} p-5`}>
                <h3 className="font-bold text-sm mb-3">Doanh thu theo loại vé</h3>
                {revenueByType.length === 0 && <p className="text-xs text-slate-500">Chưa có doanh thu.</p>}
                {revenueByType.map(([name, v]) => (
                  <div key={name} className="mb-2.5">
                    <div className="flex justify-between text-xs mb-1">
                      <span>{name}</span>
                      <span className="font-bold">{fmtMoney(v)}</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full">
                      <div className="h-2 bg-[#0B4F9F] rounded-full" style={{ width: `${Math.max(4, (v / (revenueByType[0][1] || 1)) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className={`${card} p-5`}>
                <h3 className="font-bold text-sm mb-3">Đơn hàng gần đây</h3>
                <div className="space-y-2">
                  {orders.slice(0, 6).map((o) => (
                    <div key={o.id} className="flex items-center justify-between text-xs border-b border-slate-100 pb-2">
                      <div>
                        <div className="font-bold">{o.orderCode}</div>
                        <div className="text-slate-500">{userOf(o.userId)?.fullName || '—'} • {fmtTime(o.createdAt)}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold">{fmtMoney(o.finalAmount)}</div>
                        <AdminBadge tone={statusTone(o.status)}>{o.status}</AdminBadge>
                      </div>
                    </div>
                  ))}
                  {orders.length === 0 && <p className="text-xs text-slate-500">Chưa có đơn hàng.</p>}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'dashboard' && (
          <div className="flex justify-end">
            <button
              onClick={() => {
                if (window.confirm('Khôi phục TOÀN BỘ dữ liệu về trạng thái mẫu ban đầu? Đơn hàng, vé, khách đăng ký mới sẽ mất.')) {
                  setDb(INITIAL_DB);
                  notify('ok', 'Đã khôi phục dữ liệu mẫu.');
                }
              }}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-emerald-300 flex items-center gap-2"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Khôi phục dữ liệu mẫu
            </button>
          </div>
        )}

        {/* ĐƠN HÀNG */}
        {tab === 'orders' && (
          <div className={`${card} p-5 space-y-4`}>
            <div className="flex flex-wrap gap-2 items-center">
              <input value={orderQuery} onChange={(e) => setOrderQuery(e.target.value)} placeholder="Tìm mã đơn / tên khách" className={`${inputCls} max-w-xs`} />
              {['ALL', 'PAID', 'PENDING', 'CANCELLED', 'REFUNDED'].map((s) => (
                <button key={s} onClick={() => setOrderFilter(s)} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${orderFilter === s ? 'bg-[#0B4F9F] text-white' : 'bg-slate-100'}`}>
                  {s === 'ALL' ? 'Tất cả' : s}
                </button>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-500 border-b">
                    <th className="py-2">Mã đơn</th><th>Khách hàng</th><th>Loại vé</th><th>SL</th><th>Thành tiền</th><th>Trạng thái</th><th>Thời gian</th><th />
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id} className="border-b border-slate-100">
                      <td className="py-2 font-bold">{o.orderCode}</td>
                      <td>{userOf(o.userId)?.fullName || '—'}</td>
                      <td>{typeOf(o.ticketTypeId)?.name || '—'}</td>
                      <td>{o.quantity}</td>
                      <td className="font-bold">{fmtMoney(o.finalAmount)}</td>
                      <td><AdminBadge tone={statusTone(o.status)}>{o.status}</AdminBadge></td>
                      <td>{fmtTime(o.createdAt)}</td>
                      <td><button onClick={() => setSelectedOrder(o)} className="text-[#0B4F9F] font-bold">Chi tiết</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {orders.length === 0 && <p className="text-xs text-slate-500 py-4">Không có đơn phù hợp.</p>}
            </div>
          </div>
        )}

        {/* VÉ */}
        {tab === 'tickets' && (
          <div className={`${card} p-5 overflow-x-auto`}>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 border-b"><th className="py-2">Mã vé</th><th>Hành khách</th><th>Hành trình</th><th>Hiệu lực đến</th><th>Trạng thái</th><th /></tr>
              </thead>
              <tbody>
                {db.tickets.map((t) => (
                  <tr key={t.id} className="border-b border-slate-100">
                    <td className="py-2 font-bold">{t.ticketCode}</td>
                    <td>{t.passengerName}</td>
                    <td>{stationOf(t.originStationId)?.name} → {stationOf(t.destinationStationId)?.name}</td>
                    <td>{fmtTime(t.validUntil)}</td>
                    <td><AdminBadge tone={statusTone(t.status)}>{t.status}</AdminBadge>{t.scannedAt && <span className="ml-1"><AdminBadge tone="blue">Đã quét</AdminBadge></span>}</td>
                    <td className="space-x-2">
                      {t.status === 'ACTIVE' && <button onClick={() => setTicketStatus(t, 'CANCELLED')} className="text-rose-600 font-bold">Vô hiệu</button>}
                      {t.status === 'CANCELLED' && <button onClick={() => setTicketStatus(t, 'ACTIVE')} className="text-emerald-700 font-bold">Kích hoạt lại</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {db.tickets.length === 0 && <p className="text-xs text-slate-500 py-4">Chưa có vé.</p>}
          </div>
        )}

        {/* NHÀ GA */}
        {tab === 'stations' && (
          <div className={`${card} p-5 space-y-4`}>
            <div className="flex flex-wrap gap-2 justify-between">
              <input value={stationQuery} onChange={(e) => setStationQuery(e.target.value)} placeholder="Tìm nhà ga" className={`${inputCls} max-w-xs`} />
              <button onClick={() => setStationForm({ code: '', name: '', district: '', address: '', status: 'ACTIVE' })} className="px-3 py-1.5 rounded-lg bg-[#059669] text-white text-xs font-bold flex items-center gap-1.5">
                <Plus className="w-4 h-4" /> Thêm nhà ga
              </button>
            </div>
            <div className="overflow-x-auto"><table className="w-full text-xs">
              <thead><tr className="text-left text-slate-500 border-b"><th className="py-2">Mã</th><th>Tên ga</th><th>Quận</th><th>Trạng thái</th><th /></tr></thead>
              <tbody>
                {db.stations
                  .filter((s) => s.name.toLowerCase().includes(stationQuery.trim().toLowerCase()))
                  .map((s) => (
                    <tr key={s.id} className="border-b border-slate-100">
                      <td className="py-2 font-bold">{s.code}</td><td>{s.name}</td><td>{s.district}</td>
                      <td><AdminBadge tone={statusTone(s.status)}>{s.status === 'ACTIVE' ? 'Hoạt động' : 'Bảo trì'}</AdminBadge></td>
                      <td className="space-x-3">
                        <button onClick={() => setStationForm({ ...s })} className="text-[#0B4F9F] font-bold">Sửa</button>
                        <button onClick={() => toggleStation(s)} className="text-amber-700 font-bold">{s.status === 'ACTIVE' ? 'Đóng ga' : 'Mở lại'}</button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table></div>
          </div>
        )}

        {/* GIÁ VÉ & TUYẾN */}
        {tab === 'fares' && (
          <div className="grid lg:grid-cols-2 gap-5">
            <div className={`${card} p-5 space-y-3`}>
              <h3 className="font-bold text-sm">Các tuyến (giá cơ bản & theo ga)</h3>
              {db.metro_lines.map((l) => (
                <div key={l.id} className="border border-slate-200 rounded-xl p-3 space-y-2">
                  <div className="font-bold text-sm">{l.shortName}</div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <label>Giá cơ bản<NumInput min={1000} className={inputCls} value={l.baseFare} onCommit={(n) => updateLine(l.id, { baseFare: n })} onInvalid={(m) => notify('error', m)} /></label>
                    <label>Giá/ga<NumInput min={0} className={inputCls} value={l.farePerStation} onCommit={(n) => updateLine(l.id, { farePerStation: n })} onInvalid={(m) => notify('error', m)} /></label>
                    <label>Trạng thái
                      <select className={inputCls} value={l.status} onChange={(e) => updateLine(l.id, { status: e.target.value })}>
                        <option value="ACTIVE">Hoạt động</option><option value="MAINTENANCE">Bảo trì</option>
                      </select>
                    </label>
                  </div>
                </div>
              ))}
            </div>
            <div className={`${card} p-5 space-y-3`}>
              <h3 className="font-bold text-sm">Loại vé</h3>
              {db.ticket_types.map((t) => (
                <div key={t.id} className="border border-slate-200 rounded-xl p-3 space-y-2">
                  <div className="font-bold text-sm">{t.name}</div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label>Giá (đ)<NumInput min={1000} className={inputCls} value={t.basePrice} onCommit={(n) => updateType(t.id, { basePrice: n })} onInvalid={(m) => notify('error', m)} /></label>
                    <label className="flex items-end gap-2 pb-1.5">
                      <input type="checkbox" checked={t.active !== false} onChange={(e) => updateType(t.id, { active: e.target.checked })} /> Đang bán
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* KHUYẾN MÃI */}
        {tab === 'promos' && (
          <div className={`${card} p-5 space-y-4`}>
            <div className="flex justify-end">
              <button
                onClick={() => setPromoForm({ code: '', title: '', description: '', discountType: 'FIXED', discountValue: 10000, maxDiscountAmount: 10000, minOrderAmount: 0, active: true, validTo: '31/12/2027' })}
                className="px-3 py-1.5 rounded-lg bg-[#059669] text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Thêm mã
              </button>
            </div>
            <div className="overflow-x-auto"><table className="w-full text-xs">
              <thead><tr className="text-left text-slate-500 border-b"><th className="py-2">Mã</th><th>Tiêu đề</th><th>Giảm</th><th>Đơn tối thiểu</th><th>Trạng thái</th><th /></tr></thead>
              <tbody>
                {db.promotions.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100">
                    <td className="py-2 font-bold">{p.code}</td><td>{p.title}</td>
                    <td>{p.discountType === 'PERCENT' ? `${p.discountValue}% (tối đa ${fmtMoney(p.maxDiscountAmount)})` : fmtMoney(p.discountValue)}</td>
                    <td>{fmtMoney(p.minOrderAmount)}</td>
                    <td><AdminBadge tone={p.active ? 'green' : 'slate'}>{p.active ? 'Đang chạy' : 'Tạm dừng'}</AdminBadge></td>
                    <td className="space-x-3">
                      <button onClick={() => setPromoForm({ ...p })} className="text-[#0B4F9F] font-bold">Sửa</button>
                      <button onClick={() => setDb((prev) => ({ ...prev, promotions: prev.promotions.map((x) => (x.id === p.id ? { ...x, active: !x.active } : x)) }))} className="text-amber-700 font-bold">{p.active ? 'Tạm dừng' : 'Bật'}</button>
                      <button onClick={() => deletePromo(p)} className="text-rose-600 font-bold">Xóa</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>
        )}

        {/* KHÁCH HÀNG */}
        {tab === 'customers' && (
          <div className={`${card} p-5 space-y-4`}>
            <input value={customerQuery} onChange={(e) => setCustomerQuery(e.target.value)} placeholder="Tìm tên / email / SĐT" className={`${inputCls} max-w-xs`} />
            <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead><tr className="text-left text-slate-500 border-b"><th className="py-2">Họ tên</th><th>Email</th><th>SĐT</th><th>Trường</th><th>Đơn</th><th>Trạng thái</th><th /></tr></thead>
              <tbody>
                {db.users
                  .filter((u) => `${u.fullName} ${u.email} ${u.phone}`.toLowerCase().includes(customerQuery.trim().toLowerCase()))
                  .map((u) => (
                    <tr key={u.id} className="border-b border-slate-100">
                      <td className="py-2 font-bold">{u.fullName}</td><td>{u.email}</td><td>{u.phone}</td><td>{u.schoolName || '—'}</td>
                      <td>{db.orders.filter((o) => o.userId === u.id).length}</td>
                      <td><AdminBadge tone={u.active === false ? 'red' : 'green'}>{u.active === false ? 'Đã khóa' : 'Hoạt động'}</AdminBadge></td>
                      <td className="space-x-3">
                        <button onClick={() => toggleCustomer(u)} className="text-amber-700 font-bold">{u.active === false ? 'Mở khóa' : 'Khóa'}</button>
                        <button onClick={() => resetPassword(u)} className="text-[#0B4F9F] font-bold">Đặt lại MK</button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            </div>
          </div>
        )}

        {/* HỖ TRỢ */}
        {tab === 'support' && (
          <div className={`${card} p-5 space-y-3`}>
            {db.support_requests.length === 0 && <p className="text-xs text-slate-500">Chưa có yêu cầu hỗ trợ.</p>}
            {db.support_requests.map((r) => (
              <div key={r.id} className="border border-slate-200 rounded-xl p-3 text-xs flex justify-between gap-3">
                <div>
                  <div className="font-bold">{r.topic} — {r.fullName} ({r.contact})</div>
                  <p className="text-slate-600 mt-1">{r.message}</p>
                  <div className="text-slate-400 mt-1">{fmtTime(r.createdAt)}</div>
                </div>
                <button onClick={() => deleteSupport(r.id)} className="text-rose-600 font-bold shrink-0">Đã xử lý</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Chi tiết đơn */}
      {selectedOrder && (() => {
        const o = db.orders.find((x) => x.id === selectedOrder.id) || selectedOrder;
        const pay = db.payments.find((p) => p.orderId === o.id);
        return (
          <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4" onClick={() => setSelectedOrder(null)}>
            <div className="bg-white rounded-2xl p-6 w-full max-w-md space-y-2 text-sm" onClick={(e) => e.stopPropagation()}>
              <h3 className="font-extrabold">{o.orderCode}</h3>
              <div>Khách: <b>{userOf(o.userId)?.fullName}</b></div>
              <div>Vé: <b>{typeOf(o.ticketTypeId)?.name}</b> × {o.quantity}</div>
              <div>Hành trình: {stationOf(o.originStationId)?.name} → {stationOf(o.destinationStationId)?.name}</div>
              <div>Đơn giá: {fmtMoney(o.unitPrice)} • Giảm: {fmtMoney(o.discountAmount)} ({o.promoCode || 'không mã'})</div>
              <div>Thành tiền: <b>{fmtMoney(o.finalAmount)}</b></div>
              <div>Thanh toán: {pay ? `${pay.providerName} — ${pay.status}` : 'Chưa có'}</div>
              <div>Trạng thái: <AdminBadge tone={statusTone(o.status)}>{o.status}</AdminBadge></div>
              <div className="flex gap-2 pt-3">
                {o.status !== 'CANCELLED' && o.status !== 'REFUNDED' && (
                  <button onClick={() => cancelOrder(o, o.status === 'PAID')} className="px-3 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold">
                    {o.status === 'PAID' ? 'Hoàn tiền & hủy' : 'Hủy đơn'}
                  </button>
                )}
                <button onClick={() => setSelectedOrder(null)} className="px-3 py-2 rounded-lg bg-slate-100 text-xs font-bold">Đóng</button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Form nhà ga */}
      {stationForm && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={saveStation} className="bg-white rounded-2xl p-6 w-full max-w-md space-y-3 text-sm">
            <h3 className="font-extrabold">{stationForm.id ? 'Sửa nhà ga' : 'Thêm nhà ga'}</h3>
            {[['code', 'Mã ga'], ['name', 'Tên ga'], ['district', 'Quận/Huyện'], ['address', 'Địa chỉ']].map(([k, l]) => (
              <label key={k} className="block text-xs">{l}<input className={inputCls} value={stationForm[k] || ''} onChange={(e) => setStationForm({ ...stationForm, [k]: e.target.value })} /></label>
            ))}
            <div className="flex gap-2 justify-end pt-2">
              <button type="button" onClick={() => setStationForm(null)} className="px-3 py-2 rounded-lg bg-slate-100 text-xs font-bold">Hủy</button>
              <button className="px-3 py-2 rounded-lg bg-[#0B4F9F] text-white text-xs font-bold flex items-center gap-1.5"><Save className="w-4 h-4" /> Lưu</button>
            </div>
          </form>
        </div>
      )}

      {/* Form khuyến mãi */}
      {promoForm && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={savePromo} className="bg-white rounded-2xl p-6 w-full max-w-md space-y-3 text-sm">
            <h3 className="font-extrabold">{promoForm.id ? 'Sửa khuyến mãi' : 'Thêm khuyến mãi'}</h3>
            {[['code', 'Mã', 'text'], ['title', 'Tiêu đề', 'text'], ['description', 'Mô tả', 'text'], ['discountValue', 'Giá trị giảm (đ hoặc %)', 'number'], ['maxDiscountAmount', 'Giảm tối đa (đ)', 'number'], ['minOrderAmount', 'Đơn tối thiểu (đ)', 'number'], ['validTo', 'Hạn dùng (dd/mm/yyyy)', 'text']].map(([k, l, t]) => (
              <label key={k} className="block text-xs">{l}<input type={t} className={inputCls} value={promoForm[k] ?? ''} onChange={(e) => setPromoForm({ ...promoForm, [k]: e.target.value })} /></label>
            ))}
            <label className="block text-xs">Loại giảm
              <select className={inputCls} value={promoForm.discountType} onChange={(e) => setPromoForm({ ...promoForm, discountType: e.target.value })}>
                <option value="FIXED">Số tiền cố định</option><option value="PERCENT">Phần trăm</option>
              </select>
            </label>
            <div className="flex gap-2 justify-end pt-2">
              <button type="button" onClick={() => setPromoForm(null)} className="px-3 py-2 rounded-lg bg-slate-100 text-xs font-bold">Hủy</button>
              <button className="px-3 py-2 rounded-lg bg-[#0B4F9F] text-white text-xs font-bold">Lưu</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function App({ mode } = {}) {
  const isAdminSite =
    mode === 'admin' ||
    (typeof window !== 'undefined' &&
      (/^\/admin(\/|$)/.test(window.location.pathname) || window.location.search.includes('admin')));
  const [db, setDb] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      // Bỏ qua lỗi storage
    }
    return INITIAL_DB;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (e) {
      // Bỏ qua lỗi storage
    }
  }, [db]);

  const pageFromHash = () => {
    if (typeof window === 'undefined') return 'home';
    const h = window.location.hash.replace(/^#\/?/, '').split('?')[0];
    return h || 'home';
  };
  const [routeState, setRouteState] = useState(() => ({ page: pageFromHash(), params: {} }));

  // Nút Back/Forward của trình duyệt: đọc lại trang từ địa chỉ (#/trang)
  useEffect(() => {
    const onPop = () => setRouteState({ page: pageFromHash(), params: {} });
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pushRoute = (page, replace = false) => {
    const target = `#/${page === 'home' ? '' : page}`;
    if (window.location.hash === target || (page === 'home' && !window.location.hash)) return;
    try {
      if (replace) window.history.replaceState(null, '', target || '#/');
      else window.history.pushState(null, '', target || '#/');
    } catch (e) {
      // Bỏ qua lỗi history
    }
  };
  const [currentUserId, setCurrentUserId] = useState(() => {
    const savedId = localStorage.getItem('METRO_QC_CUSTOMER_USER_ID');
    return savedId ? Number(savedId) : null;
  });
  const [pageLoading, setPageLoading] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [confirmModal, setConfirmModal] = useState(null);

  const currentUser = useMemo(
    () => db.users.find((u) => u.id === currentUserId) || null,
    [db.users, currentUserId]
  );

  useEffect(() => {
    const protectedPages = ['booking', 'payment', 'tickets', 'history', 'profile'];
    if (protectedPages.includes(routeState.page) && !currentUser) {
      setRouteState({ page: 'login', params: { redirectTo: routeState.page, redirectParams: {} } });
      pushRoute('login', true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeState.page, currentUser]);

  // Tài khoản bị admin khóa: tự đăng xuất ngay cả khi đang đăng nhập sẵn
  useEffect(() => {
    if (currentUser && currentUser.active === false) {
      setCurrentUserId(null);
      localStorage.removeItem('METRO_QC_CUSTOMER_USER_ID');
      setRouteState({ page: 'login', params: {} });
      pushRoute('login', true);
      showToast('error', 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ hotline 1900 6886.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  const showToast = (type, message) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const navigate = (page, params = {}) => {
    const protectedPages = ['booking', 'payment', 'tickets', 'history', 'profile'];
    if (protectedPages.includes(page) && !currentUser) {
      showToast('warning', 'Vui lòng đăng nhập tài khoản hành khách để tiếp tục.');
      setRouteState({ page: 'login', params: { redirectTo: page, redirectParams: params } });
      pushRoute('login');
      setMobileMenuOpen(false);
      setUserDropdownOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setPageLoading(true);
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
    setTimeout(() => {
      setRouteState({ page, params });
      pushRoute(page);
      setPageLoading(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 200);
  };

  const handleLoginSuccess = (user, redirectInfo) => {
    setCurrentUserId(user.id);
    localStorage.setItem('METRO_QC_CUSTOMER_USER_ID', String(user.id));
    showToast('success', `Chào mừng ${user.fullName} đăng nhập thành công!`);
    if (redirectInfo?.redirectTo) {
      navigate(redirectInfo.redirectTo, redirectInfo.redirectParams || {});
    } else {
      navigate('home');
    }
  };

  const handleLogout = () => {
    setConfirmModal({
      title: 'Xác nhận đăng xuất',
      message: 'Bạn có chắc chắn muốn đăng xuất khỏi tài khoản hành khách METRO QUÝ CÔNG?',
      confirmText: 'Đăng xuất',
      variant: 'danger',
      onConfirm: () => {
        setCurrentUserId(null);
        localStorage.removeItem('METRO_QC_CUSTOMER_USER_ID');
        showToast('info', 'Bạn đã đăng xuất an toàn khỏi hệ thống.');
        navigate('home');
      }
    });
  };

  const addChatMessage = (sender, content) => {
    setDb((prev) => ({
      ...prev,
      chat_messages: [
        ...prev.chat_messages,
        { id: Date.now() + Math.random(), sender, content, timestamp: new Date().toISOString() }
      ]
    }));
  };

  // ==========================================================================
  // CÁC TRANG GIAO DIỆN KHÁCH HÀNG (14 TRANG + TRANG 404)
  // ==========================================================================

  // --- TRANG 1: TRANG CHỦ ---
  function HomePage() {
    const [quickOrigin, setQuickOrigin] = useState(11);
    const [quickDest, setQuickDest] = useState(9);

    return (
      <div className="space-y-12 pb-12">
        <section className="relative overflow-hidden bg-gradient-to-br from-[#0B4F9F] via-[#0B5EB8] to-[#059669] text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 relative z-10">
            <div className="grid lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-md px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide">
                  <Zap className="w-4 h-4 text-emerald-300" />
                  HỆ THỐNG ĐƯỜNG SẮT ĐÔ THỊ THÔNG MINH THỦ ĐÔ
                </div>
                <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight">
                  Kết Nối Nhịp Sống Xanh Cùng{' '}
                  <span className="text-emerald-300">METRO QUÝ CÔNG</span>
                </h1>
                <p className="text-blue-100 text-base sm:text-lg max-w-2xl leading-relaxed">
                  Di chuyển nhanh chóng, đúng giờ, không ùn tắc với 3 tuyến đường sắt đô thị hiện đại, 22 nhà ga thông minh và hệ thống vé điện tử QR tiện lợi.
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    onClick={() => navigate('booking')}
                    className="px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm shadow-lg flex items-center gap-2 transition"
                  >
                    <Ticket className="w-5 h-5" />
                    Mua vé điện tử QR ngay
                  </button>
                  <button
                    onClick={() => navigate('routes')}
                    className="px-6 py-3.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur text-white font-semibold text-sm border border-white/25 flex items-center gap-2 transition"
                  >
                    <Compass className="w-5 h-5" />
                    Tra cứu tuyến & giá vé
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="bg-white text-slate-800 rounded-2xl p-6 shadow-2xl border border-white/20">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-bold text-lg text-[#0B4F9F] flex items-center gap-2">
                      <Search className="w-5 h-5 text-[#059669]" />
                      Tra cứu hành trình nhanh
                    </h2>
                    <span className="text-xs font-semibold bg-emerald-50 text-[#059669] px-2.5 py-1 rounded-full">
                      3 Tuyến hoạt động
                    </span>
                  </div>

                  <div className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                        Ga xuất phát
                      </label>
                      <select
                        value={quickOrigin}
                        onChange={(e) => setQuickOrigin(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium focus:outline-none focus:border-[#0B4F9F]"
                      >
                        {db.stations.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.district})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex justify-center -my-1">
                      <button
                        type="button"
                        onClick={() => {
                          const tmp = quickOrigin;
                          setQuickOrigin(quickDest);
                          setQuickDest(tmp);
                        }}
                        className="p-2 rounded-full bg-slate-100 hover:bg-blue-100 text-[#0B4F9F] transition"
                        title="Đổi chiều ga đi / ga đến"
                      >
                        <ArrowRightLeft className="w-4 h-4" />
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                        Ga đích đến
                      </label>
                      <select
                        value={quickDest}
                        onChange={(e) => setQuickDest(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium focus:outline-none focus:border-[#0B4F9F]"
                      >
                        {db.stations.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.district})
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      onClick={() =>
                        navigate('routes', { originId: quickOrigin, destinationId: quickDest })
                      }
                      className="w-full py-3 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition mt-2"
                    >
                      Tìm lộ trình & Tính giá vé
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#059669]">
                Mạng lưới vận hành thời gian thực
              </span>
              <h2 className="text-2xl font-extrabold text-slate-900 mt-1">
                Các Tuyến Metro Quý Công
              </h2>
            </div>
            <button
              onClick={() => navigate('stations')}
              className="text-sm font-semibold text-[#0B4F9F] hover:underline flex items-center gap-1"
            >
              Xem toàn bộ 22 nhà ga <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {db.metro_lines.map((line) => {
              const count = db.line_stations.filter((ls) => ls.lineId === line.id).length;
              return (
                <div
                  key={line.id}
                  className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span
                        style={{ backgroundColor: line.colorHex }}
                        className="text-white font-extrabold text-xs px-3 py-1 rounded-full"
                      >
                        {line.code}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        Đang vận hành
                      </span>
                    </div>
                    <h3 className="font-bold text-lg text-slate-900 mb-2">{line.name}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed mb-4">
                      {line.description}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span>Giờ hoạt động:</span>
                      <strong className="text-slate-900">{line.operatingHours}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Tần suất giãn cách:</span>
                      <strong className="text-slate-900">{line.frequencyMinutes} phút/chuyến</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Số nhà ga:</span>
                      <strong className="text-slate-900">{count} nhà ga</strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-r from-blue-50 to-emerald-50 rounded-3xl p-8 border border-blue-100">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Ưu Đãi Vé Điện Tử Nổi Bật
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Áp dụng trực tiếp mã giảm giá khi đặt vé trên hệ thống Metro Quý Công
                </p>
              </div>
              <button
                onClick={() => navigate('promotions')}
                className="px-4 py-2.5 rounded-xl bg-white text-[#0B4F9F] font-semibold text-sm border border-blue-200 hover:bg-blue-50 transition"
              >
                Xem tất cả khuyến mãi
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {db.promotions.map((promo) => (
                <div
                  key={promo.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <span className="inline-block font-mono text-xs font-bold bg-emerald-100 text-[#059669] px-2.5 py-1 rounded-lg mb-2">
                      {promo.code}
                    </span>
                    <h3 className="font-bold text-slate-900 text-sm mb-1.5">{promo.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{promo.description}</p>
                  </div>
                  <button
                    onClick={() => navigate('booking', { promoCode: promo.code })}
                    className="mt-4 w-full py-2 rounded-xl bg-blue-50 hover:bg-[#0B4F9F] text-[#0B4F9F] hover:text-white font-semibold text-xs transition"
                  >
                    Dùng mã đặt vé
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    );
  }

  // --- TRANG 2: GIỚI THIỆU METRO ---
  function AboutPage() {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        <div className="bg-gradient-to-r from-[#0B4F9F] to-[#059669] rounded-3xl p-8 sm:p-12 text-white">
          <span className="text-xs font-bold uppercase tracking-widest bg-white/20 px-3 py-1 rounded-full">
            Về chúng tôi
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold mt-4">
            METRO QUÝ CÔNG – Kiến Tạo Giao Thông Đô Thị Văn Minh
          </h1>
          <p className="mt-4 text-blue-100 max-w-3xl leading-relaxed">
            Lấy cảm hứng từ hệ thống đường sắt đô thị Hà Nội hiện đại, METRO QUÝ CÔNG hướng tới trải nghiệm di chuyển xanh, an toàn tuyệt đối, không khí thải và số hóa 100% quy trình đặt vé bằng mã QR động.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { icon: Train, label: 'Tuyến vận hành', value: '03 Tuyến', sub: '32,3 km đường ray tiêu chuẩn' },
            { icon: Building2, label: 'Nhà ga thông minh', value: '22 Nhà ga', sub: '02 ga trung chuyển liên tuyến' },
            { icon: Clock, label: 'Tỷ lệ đúng giờ', value: '99,6%', sub: 'Giãn cách 6 phút giờ cao điểm' },
            { icon: ShieldCheck, label: 'Tiêu chuẩn an toàn', value: 'SIL-4', sub: 'Điều khiển tàu tự động CBTC' }
          ].map((stat, idx) => (
            <div key={idx} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#0B4F9F] flex items-center justify-center mb-4">
                <stat.icon className="w-6 h-6" />
              </div>
              <div className="text-2xl font-extrabold text-slate-900">{stat.value}</div>
              <div className="font-semibold text-sm text-slate-700 mt-1">{stat.label}</div>
              <div className="text-xs text-slate-500 mt-1">{stat.sub}</div>
            </div>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-8 items-center bg-white rounded-3xl p-8 border border-slate-200">
          <div className="space-y-4">
            <h2 className="text-2xl font-bold text-slate-900">
              Công nghệ vé điện tử QR & Kết nối đa phương thức
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Hành khách không cần xếp hàng mua thẻ cứng tại quầy. Chỉ với vài thao tác trên website METRO QUÝ CÔNG, bạn có thể tra cứu tuyến đường, nhận gợi ý trung chuyển tối ưu giữa Tuyến 2A, Tuyến 3 và Tuyến 1, thanh toán trực tuyến và quét mã QR trực tiếp tại cổng soát vé tự động.
            </p>
            <ul className="space-y-2.5 text-sm text-slate-700">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0" />
                100% nhà ga trang bị thang máy, lối đi ưu tiên cho người khuyết tật & xe nôi.
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0" />
                Kết nối đồng bộ với mạng lưới xe buýt nhanh BRT và xe đạp công cộng.
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0" />
                Chính sách giảm 50% vé tháng dành cho Học sinh – Sinh viên.
              </li>
            </ul>
          </div>
          <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-900">Các nút giao trung chuyển chiến lược</h3>
            <div className="p-4 bg-white rounded-xl border border-blue-200">
              <div className="font-bold text-[#0B4F9F] text-sm">1. Ga Trung Chuyển Cát Linh</div>
              <p className="text-xs text-slate-600 mt-1">
                Kết nối trực tiếp <strong>Tuyến 2A (Cát Linh – Yên Nghĩa)</strong> và{' '}
                <strong>Tuyến 3 (Nhổn – Ga Hà Nội)</strong> cùng tuyến xe buýt nhanh BRT 01.
              </p>
            </div>
            <div className="p-4 bg-white rounded-xl border border-emerald-200">
              <div className="font-bold text-[#059669] text-sm">2. Ga Trung Chuyển Hà Nội</div>
              <p className="text-xs text-slate-600 mt-1">
                Kết nối ngầm <strong>Tuyến 3</strong>, <strong>Tuyến 1 (Hồ Hoàn Kiếm – Giáp Bát)</strong> và Ga Đường sắt Quốc gia Hà Nội.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- TRANG 3: TRA CỨU TUYẾN ĐƯỜNG ---
  function RouteSearchPage() {
    const [originId, setOriginId] = useState(routeState.params?.originId || 11);
    const [destinationId, setDestinationId] = useState(routeState.params?.destinationId || 9);

    const route = useMemo(
      () => findMetroRoute(originId, destinationId, db),
      [originId, destinationId, db]
    );

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Tra Cứu Tuyến Đường & Giá Vé
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Chọn ga xuất phát và ga đích đến để xem chi tiết lộ trình, ga trung chuyển, thời gian và giá vé.
          </p>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
          <div className="grid md:grid-cols-11 gap-4 items-end">
            <div className="md:col-span-5">
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                Ga đi (Xuất phát)
              </label>
              <select
                value={originId}
                onChange={(e) => setOriginId(Number(e.target.value))}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:border-[#0B4F9F]"
              >
                {db.stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} - {s.name} ({s.district})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-1 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  const t = originId;
                  setOriginId(destinationId);
                  setDestinationId(t);
                }}
                className="p-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#0B4F9F] transition"
                title="Đảo chiều ga"
              >
                <ArrowRightLeft className="w-5 h-5" />
              </button>
            </div>

            <div className="md:col-span-5">
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                Ga đến (Đích đến)
              </label>
              <select
                value={destinationId}
                onChange={(e) => setDestinationId(Number(e.target.value))}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:border-[#0B4F9F]"
              >
                {db.stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} - {s.name} ({s.district})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 font-medium">Gợi ý nhanh:</span>
            {[
              { label: 'Cát Linh ➔ Yên Nghĩa (Tuyến 2A)', o: 1, d: 10 },
              { label: 'Nhổn ➔ Ga Hà Nội (Tuyến 3)', o: 11, d: 19 },
              { label: 'Nhổn ➔ Hà Đông (Trung chuyển Cát Linh)', o: 11, d: 9 },
              { label: 'Hồ Hoàn Kiếm ➔ Giáp Bát (Tuyến 1)', o: 20, d: 22 }
            ].map((item, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setOriginId(item.o);
                  setDestinationId(item.d);
                }}
                className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-[#0B4F9F] font-medium transition"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {originId === destinationId ? (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-amber-800 flex items-center gap-3">
            <AlertTriangle className="w-6 h-6 shrink-0" />
            <span className="text-sm font-medium">
              Ga xuất phát và ga đích đến đang trùng nhau. Vui lòng chọn hai nhà ga khác nhau.
            </span>
          </div>
        ) : route ? (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl p-5 border border-slate-200">
                <div className="text-xs text-slate-500 font-semibold uppercase">Hình thức di chuyển</div>
                <div className="text-lg font-extrabold text-slate-900 mt-1">
                  {route.isTransfer ? 'Trung chuyển 1 lần' : 'Đi thẳng 1 tuyến'}
                </div>
                <div className="text-xs text-[#059669] font-medium mt-1">
                  {route.isTransfer ? `Đổi tàu tại ${route.transferStation.name}` : 'Không cần đổi tàu'}
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200">
                <div className="text-xs text-slate-500 font-semibold uppercase">Số ga & Quãng đường</div>
                <div className="text-lg font-extrabold text-slate-900 mt-1">
                  {route.stopsCount} ga ({route.distanceKm} km)
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {route.intermediateStations.length} ga trung gian
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200">
                <div className="text-xs text-slate-500 font-semibold uppercase">Thời gian dự kiến</div>
                <div className="text-lg font-extrabold text-[#0B4F9F] mt-1">
                  ~ {route.estimatedMinutes} phút
                </div>
                <div className="text-xs text-slate-500 mt-1">Chưa bao gồm thời gian chờ tàu</div>
              </div>

              <div className="bg-gradient-to-br from-[#0B4F9F] to-[#059669] text-white rounded-2xl p-5 shadow-md">
                <div className="text-xs text-blue-100 font-semibold uppercase">Giá vé lượt</div>
                <div className="text-2xl font-extrabold mt-1">{formatCurrency(route.singleFare)}</div>
                <button
                  onClick={() =>
                    navigate('booking', {
                      originId: route.origin.id,
                      destinationId: route.destination.id,
                      ticketTypeId: 1
                    })
                  }
                  className="mt-2.5 w-full py-2 rounded-xl bg-white text-[#0B4F9F] font-bold text-xs hover:bg-blue-50 transition"
                >
                  Đặt vé tuyến này ngay
                </button>
              </div>
            </div>

            {route.intermediateStations.length > 0 && (
              <div className="bg-white rounded-2xl p-5 border border-slate-200">
                <div className="text-xs font-bold uppercase text-slate-500 mb-2.5">
                  Các ga trung gian đi qua ({route.intermediateStations.length} ga):
                </div>
                <div className="flex flex-wrap gap-2">
                  {route.intermediateStations.map((st) => (
                    <span
                      key={st.id}
                      className={`text-xs px-3 py-1.5 rounded-lg font-medium border ${
                        route.transferStation?.id === st.id
                          ? 'bg-amber-50 border-amber-300 text-amber-800 font-bold'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      {st.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <RouteDiagram route={route} />
          </div>
        ) : null}
      </div>
    );
  }

  // --- TRANG 4: DANH SÁCH NHÀ GA ---
  function StationsPage() {
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedLineId, setSelectedLineId] = useState('ALL');

    const filteredStations = useMemo(() => {
      return db.stations.filter((st) => {
        const matchesSearch =
          st.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          st.district.toLowerCase().includes(searchTerm.toLowerCase()) ||
          st.code.toLowerCase().includes(searchTerm.toLowerCase());

        if (!matchesSearch) return false;
        if (selectedLineId === 'ALL') return true;
        return db.line_stations.some(
          (ls) => ls.stationId === st.id && ls.lineId === Number(selectedLineId)
        );
      });
    }, [searchTerm, selectedLineId, db]);

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Hệ Thống 22 Nhà Ga Metro Quý Công
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tra cứu địa chỉ, tuyến kết nối và các tiện ích công cộng tại từng nhà ga.
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo tên ga, quận/huyện hoặc mã ga (VD: Cát Linh, Cầu Giấy)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0B4F9F]"
            />
          </div>
          <select
            value={selectedLineId}
            onChange={(e) => setSelectedLineId(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:border-[#0B4F9F]"
          >
            <option value="ALL">Tất cả các tuyến (22 ga)</option>
            {db.metro_lines.map((l) => (
              <option key={l.id} value={l.id}>
                {l.code} - {l.shortName}
              </option>
            ))}
          </select>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredStations.map((st) => {
            const stationLines = db.line_stations
              .filter((ls) => ls.stationId === st.id)
              .map((ls) => db.metro_lines.find((l) => l.id === ls.lineId));

            return (
              <div
                key={st.id}
                className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md">
                      {st.code}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {st.isInterchange && (
                        <span className="text-[11px] font-bold bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full">
                          Ga trung chuyển
                        </span>
                      )}
                      {stationLines.map(
                        (line) =>
                          line && (
                            <span
                              key={line.id}
                              style={{ backgroundColor: line.colorHex }}
                              className="text-[11px] font-bold text-white px-2.5 py-0.5 rounded-full"
                            >
                              {line.code}
                            </span>
                          )
                      )}
                    </div>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900">{st.name}</h3>
                  <p className="text-xs text-slate-500 flex items-start gap-1.5 mt-1">
                    <MapPin className="w-4 h-4 text-[#0B4F9F] shrink-0 mt-0.5" />
                    <span>
                      {st.address} • <strong>Quận {st.district}</strong>
                    </span>
                  </p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {st.facilities.map((fac, i) => (
                      <span
                        key={i}
                        className="text-[11px] bg-blue-50 text-[#0B4F9F] px-2.5 py-1 rounded-md font-medium"
                      >
                        {fac}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 flex gap-2">
                  <button
                    onClick={() => navigate('routes', { originId: st.id, destinationId: st.id === 1 ? 10 : 1 })}
                    className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition"
                  >
                    Tra cứu từ ga này
                  </button>
                  <button
                    onClick={() => navigate('booking', { originId: st.id })}
                    className="flex-1 py-2 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-semibold text-xs transition"
                  >
                    Đặt vé từ ga này
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // --- TRANG 5: BẢNG GIÁ VÉ ---
  function FaresPage() {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-wider text-[#059669]">
            Chính sách giá vé minh bạch
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 mt-1">
            Bảng Giá Vé Metro Quý Công
          </h1>
          <p className="text-sm text-slate-600 mt-2">
            Đa dạng lựa chọn từ vé lượt linh hoạt đến vé ngày, vé tháng và ưu đãi 50% dành cho Học sinh – Sinh viên.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {db.ticket_types.map((tt) => (
            <div
              key={tt.id}
              className={`bg-white rounded-3xl p-6 border shadow-sm flex flex-col justify-between relative ${
                tt.code === 'DAY' ? 'border-[#0B4F9F] ring-2 ring-[#0B4F9F]/20' : 'border-slate-200'
              }`}
            >
              <div>
                {tt.badgeText && (
                  <span
                    className={`inline-block text-xs font-bold px-3 py-1 rounded-full mb-4 ${
                      tt.code === 'STUDENT'
                        ? 'bg-emerald-100 text-[#059669]'
                        : 'bg-blue-100 text-[#0B4F9F]'
                    }`}
                  >
                    {tt.badgeText}
                  </span>
                )}
                <h3 className="text-xl font-bold text-slate-900">{tt.name}</h3>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-[#0B4F9F]">
                    {tt.code === 'SINGLE' ? 'Từ 10.000đ' : formatCurrency(tt.basePrice)}
                  </span>
                  <span className="text-xs text-slate-500">
                    /{tt.code === 'SINGLE' ? 'từ/lượt' : tt.validityHours === 24 ? '24 giờ' : '30 ngày'}
                  </span>
                </div>
                <p className="text-sm text-slate-600 mt-4 leading-relaxed">{tt.description}</p>
              </div>

              <button
                onClick={() => navigate('booking', { ticketTypeId: tt.id })}
                className="mt-6 w-full py-3 rounded-xl bg-gradient-to-r from-[#0B4F9F] to-[#059669] hover:opacity-95 text-white font-bold text-sm shadow-sm transition"
              >
                Chọn mua loại vé này
              </button>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-3">
          <h3 className="font-bold text-slate-900">Quy định tính giá vé lượt & Miễn giảm</h3>
          <ul className="text-sm text-slate-600 space-y-2 list-disc pl-5">
            <li>
              <strong>Vé lượt tiêu chuẩn:</strong> Giá = 8.000đ + 2.000đ × số ga di chuyển (ví dụ Ga 01 → Ga 02 = 10.000đ).
            </li>
            <li>
              <strong>Trẻ em dưới 6 tuổi, người cao tuổi trên 60 tuổi và người khuyết tật:</strong> Được miễn phí vé khi xuất trình giấy tờ hợp lệ tại quầy hỗ trợ nhà ga.
            </li>
            <li>
              <strong>Vé tháng ưu tiên HSSV:</strong> Áp dụng cho học sinh phổ thông, sinh viên đại học/cao đẳng chính quy khi nhập mã thẻ HSSV hợp lệ.
            </li>
          </ul>
        </div>
      </div>
    );
  }

  // --- TRANG 6: ĐĂNG KÝ ---
  function RegisterPage() {
    const [form, setForm] = useState({
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: ''
    });
    const [isStudent, setIsStudent] = useState(false);
    const [schoolSelect, setSchoolSelect] = useState('');
    const [customSchool, setCustomSchool] = useState('');
    const [studentCode, setStudentCode] = useState('');
    const [cardImage, setCardImage] = useState('');

    const handleSubmit = (e) => {
      e.preventDefault();
      if (!form.fullName.trim()) {
        showToast('error', 'Vui lòng nhập họ và tên.');
        return;
      }
      if (!PHONE_REGEX.test(form.phone.trim())) {
        showToast('error', 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0.');
        return;
      }
      if (form.password.length < 8) {
        showToast('error', 'Mật khẩu phải có ít nhất 8 ký tự.');
        return;
      }
      if (form.password !== form.confirmPassword) {
        showToast('error', 'Mật khẩu xác nhận không khớp.');
        return;
      }

      const resolvedSchool =
        schoolSelect === '__OTHER__' ? customSchool.trim() : schoolSelect.trim();

      if (isStudent) {
        if (!resolvedSchool) {
          showToast('error', 'Vui lòng chọn hoặc nhập tên trường của bạn.');
          return;
        }
        if (!studentCode.trim()) {
          showToast('error', 'Vui lòng nhập Mã số sinh viên / Mã thẻ học sinh.');
          return;
        }
        if (!cardImage) {
          showToast('error', 'Vui lòng tải lên ảnh thẻ sinh viên / học sinh để xác thực.');
          return;
        }
      }

      const emailExists = db.users.some(
        (u) => u.email.toLowerCase() === form.email.trim().toLowerCase()
      );
      if (emailExists) {
        showToast('error', 'Email này đã được đăng ký tài khoản Metro Quý Công.');
        return;
      }

      const phoneExists = db.users.some((u) => u.phone.trim() === form.phone.trim());
      if (phoneExists) {
        showToast('error', 'Số điện thoại này đã được sử dụng cho tài khoản khác.');
        return;
      }

      const newUser = {
        id: db.users.length + 1,
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        passwordHash: form.password,
        isStudent,
        schoolName: isStudent ? resolvedSchool : '',
        studentCode: isStudent ? studentCode.trim().toUpperCase() : '',
        studentCardImage: isStudent ? cardImage : '',
        active: true,
        createdAt: new Date().toISOString()
      };

      setDb((prev) => ({
        ...prev,
        users: [...prev.users, newUser]
      }));

      handleLoginSuccess(newUser, routeState.params);
    };

    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-lg">
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-[#059669] flex items-center justify-center mx-auto mb-3">
              <UserPlus className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">Đăng Ký Tài Khoản</h1>
            <p className="text-sm text-slate-500 mt-1">
              Tạo tài khoản hành khách METRO QUÝ CÔNG để đặt và quản lý vé điện tử QR
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Họ và tên *
              </label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Nguyễn Văn A"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0B4F9F]"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="ten@email.com"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0B4F9F]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Số điện thoại *
                </label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="09xxxxxxxx"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0B4F9F]"
                />
              </div>
            </div>

            <div className="pt-1">
              <label className="flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 hover:border-emerald-300 bg-slate-50 cursor-pointer transition">
                <input
                  type="checkbox"
                  checked={isStudent}
                  onChange={(e) => setIsStudent(e.target.checked)}
                  className="w-4 h-4 accent-[#059669] rounded"
                />
                <div className="flex-1">
                  <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-[#059669]" />
                    Tôi là Học sinh – Sinh viên
                  </div>
                  <div className="text-xs text-slate-500">
                    Xác thực thẻ HSSV ngay để hưởng ưu đãi giảm 50% Vé Tháng Ưu Tiên
                  </div>
                </div>
              </label>
            </div>

            {isStudent && (
              <StudentVerificationFields
                schoolSelect={schoolSelect}
                setSchoolSelect={setSchoolSelect}
                customSchool={customSchool}
                setCustomSchool={setCustomSchool}
                studentCode={studentCode}
                setStudentCode={setStudentCode}
                cardImage={cardImage}
                setCardImage={setCardImage}
                onToast={showToast}
              />
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Mật khẩu *
                </label>
                <input
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Tối thiểu 8 ký tự"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0B4F9F]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Xác nhận mật khẩu *
                </label>
                <input
                  type="password"
                  required
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  placeholder="Nhập lại mật khẩu"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0B4F9F]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition mt-2"
            >
              Hoàn tất đăng ký
            </button>
          </form>

          <p className="text-center text-sm text-slate-600 mt-6">
            Đã có tài khoản?{' '}
            <button
              onClick={() => navigate('login', routeState.params)}
              className="text-[#0B4F9F] font-bold hover:underline"
            >
              Đăng nhập ngay
            </button>
          </p>
        </div>
      </div>
    );
  }

  // --- TRANG 7: ĐĂNG NHẬP ---
  function LoginPage() {
    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');

    const handleSubmit = (e) => {
      e.preventDefault();
      const user = db.users.find(
        (u) =>
          (u.email.toLowerCase() === identifier.trim().toLowerCase() ||
            u.phone === identifier.trim()) &&
          u.passwordHash === password
      );

      if (!user) {
        showToast('error', 'Email/Số điện thoại hoặc mật khẩu không chính xác.');
        return;
      }
      if (user.active === false) {
        showToast('error', 'Tài khoản đã bị khóa. Vui lòng liên hệ hotline 1900 6886.');
        return;
      }

      handleLoginSuccess(user, routeState.params);
    };

    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-lg">
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-2xl bg-blue-100 text-[#0B4F9F] flex items-center justify-center mx-auto mb-3">
              <LogIn className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">Đăng Nhập</h1>
            <p className="text-sm text-slate-500 mt-1">
              Truy cập hệ thống đặt vé điện tử METRO QUÝ CÔNG
            </p>
          </div>

          <div className="mb-6 p-3.5 rounded-2xl bg-blue-50/80 border border-blue-100 space-y-2">
            <div className="text-xs font-bold text-[#0B4F9F] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Trải nghiệm nhanh với tài khoản mẫu (1-click):
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setIdentifier('khachhang@metroquycong.vn');
                  setPassword('12345678');
                }}
                className="px-3 py-2 rounded-xl bg-white hover:bg-blue-100 text-xs font-semibold text-slate-700 border border-blue-200 transition text-left"
              >
                <div className="font-bold text-[#0B4F9F]">Khách hàng</div>
                <div className="text-[11px] text-slate-500 truncate">Nguyễn Văn An</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIdentifier('sinhvien@metroquycong.vn');
                  setPassword('12345678');
                }}
                className="px-3 py-2 rounded-xl bg-white hover:bg-emerald-50 text-xs font-semibold text-slate-700 border border-emerald-200 transition text-left"
              >
                <div className="font-bold text-[#059669]">Sinh viên HSSV</div>
                <div className="text-[11px] text-slate-500 truncate">Trần Minh Châu</div>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Email hoặc Số điện thoại
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="khachhang@metroquycong.vn"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0B4F9F]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Mật khẩu
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0B4F9F]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-bold text-sm shadow-md transition"
            >
              Đăng nhập hệ thống
            </button>
          </form>

          <p className="text-center text-sm text-slate-600 mt-6">
            Chưa có tài khoản hành khách?{' '}
            <button
              onClick={() => navigate('register', routeState.params)}
              className="text-[#059669] font-bold hover:underline"
            >
              Đăng ký mới
            </button>
          </p>
        </div>
      </div>
    );
  }

  // --- TRANG 8: MUA VÉ ---
  function BookingPage() {
    const [ticketTypeId, setTicketTypeId] = useState(routeState.params?.ticketTypeId || 1);
    const [originId, setOriginId] = useState(routeState.params?.originId || 1);
    const [destinationId, setDestinationId] = useState(routeState.params?.destinationId || 9);
    const [quantity, setQuantity] = useState(1);

    const initialSchoolIsPreset = HANOI_SCHOOLS.includes(currentUser?.schoolName || '');
    const [schoolSelect, setSchoolSelect] = useState(
      currentUser?.schoolName
        ? initialSchoolIsPreset
          ? currentUser.schoolName
          : '__OTHER__'
        : ''
    );
    const [customSchool, setCustomSchool] = useState(
      currentUser?.schoolName && !initialSchoolIsPreset ? currentUser.schoolName : ''
    );
    const [studentCodeInput, setStudentCodeInput] = useState(currentUser?.studentCode || '');
    const [studentCardImage, setStudentCardImage] = useState(currentUser?.studentCardImage || '');

    const [promoInput, setPromoInput] = useState(routeState.params?.promoCode || '');
    const [appliedPromo, setAppliedPromo] = useState(null);
    const [note, setNote] = useState('');

    const selectedTicketType = useMemo(
      () => db.ticket_types.find((t) => t.id === Number(ticketTypeId)) || db.ticket_types[0],
      [ticketTypeId, db.ticket_types]
    );

    const routeInfo = useMemo(
      () => findMetroRoute(originId, destinationId, db),
      [originId, destinationId, db]
    );

    useEffect(() => {
      if (routeState.params?.promoCode) {
        const found = db.promotions.find(
          (p) => p.code.toUpperCase() === routeState.params.promoCode.toUpperCase()
        );
        if (found) setAppliedPromo(found);
      }
    }, [routeState.params, db.promotions]);

    const unitPrice = useMemo(() => {
      if (selectedTicketType.code === 'SINGLE') {
        return routeInfo ? routeInfo.singleFare : 10000;
      }
      return selectedTicketType.basePrice;
    }, [selectedTicketType, routeInfo]);

    const subtotal = unitPrice * quantity;

    const discountAmount = useMemo(() => {
      if (!appliedPromo) return 0;
      if (subtotal < appliedPromo.minOrderAmount) return 0;
      if (appliedPromo.discountType === 'FIXED') {
        return Math.min(appliedPromo.discountValue, subtotal);
      }
      const pct = Math.round((subtotal * appliedPromo.discountValue) / 100);
      return Math.min(pct, appliedPromo.maxDiscountAmount, subtotal);
    }, [appliedPromo, subtotal]);

    const finalAmount = Math.max(0, subtotal - discountAmount);

    const handleApplyPromo = () => {
      const cleanCode = promoInput.trim().toUpperCase();
      if (!cleanCode) {
        setAppliedPromo(null);
        return;
      }
      const found = db.promotions.find((p) => p.code === cleanCode);
      if (!found) {
        showToast('error', `Mã khuyến mãi "${cleanCode}" không tồn tại.`);
        setAppliedPromo(null);
        return;
      }
      if (subtotal < found.minOrderAmount) {
        showToast(
          'warning',
          `Mã ${found.code} yêu cầu giá trị đơn hàng tối thiểu ${formatCurrency(found.minOrderAmount)}.`
        );
        return;
      }
      setAppliedPromo(found);
      showToast('success', `Đã áp dụng mã giảm giá ${found.code}!`);
    };

    const handleCreateOrder = () => {
      if (originId === destinationId) {
        showToast('error', 'Ga xuất phát và ga đích đến không được trùng nhau.');
        return;
      }

      const resolvedSchool =
        schoolSelect === '__OTHER__' ? customSchool.trim() : schoolSelect.trim();

      if (selectedTicketType.requiresStudentId) {
        if (!resolvedSchool) {
          showToast('error', 'Vui lòng chọn hoặc nhập Tên trường học của bạn.');
          return;
        }
        if (!studentCodeInput.trim()) {
          showToast('error', 'Vui lòng nhập Mã số sinh viên / Mã thẻ học sinh.');
          return;
        }
        if (!studentCardImage) {
          showToast('error', 'Vui lòng tải lên ảnh thẻ Học sinh - Sinh viên để xác thực.');
          return;
        }
      }

      setConfirmModal({
        title: 'Xác nhận đặt vé điện tử',
        message: `Bạn xác nhận tạo đơn đặt ${quantity} x "${selectedTicketType.name}" với tổng thanh toán ${formatCurrency(
          finalAmount
        )}?`,
        confirmText: 'Tạo đơn & Thanh toán',
        onConfirm: () => {
          const newOrderId = db.orders.length + 1;
          const orderCode = `MQC-ORD-2026${String(newOrderId).padStart(4, '0')}`;
          const nowIso = new Date().toISOString();
          const isHssvOrder = selectedTicketType.requiresStudentId;

          const newOrder = {
            id: newOrderId,
            orderCode,
            userId: currentUser.id,
            ticketTypeId: selectedTicketType.id,
            originStationId: Number(originId),
            destinationStationId: Number(destinationId),
            quantity,
            unitPrice,
            discountAmount,
            finalAmount,
            promoCode: appliedPromo && discountAmount > 0 ? appliedPromo.code : null,
            status: 'PENDING',
            passengerNote: note.trim(),
            studentSchool: isHssvOrder ? resolvedSchool : '',
            studentCode: isHssvOrder ? studentCodeInput.trim().toUpperCase() : '',
            studentCardImage: isHssvOrder ? studentCardImage : '',
            createdAt: nowIso
          };

          const createdTickets = Array.from({ length: quantity }, (_, idx) => {
            const tId = db.tickets.length + idx + 1;
            const ticketCode = `MQC-TK-${Math.floor(10000000 + Math.random() * 89999999)}`;
            const qrToken = `METROQC|${ticketCode}|USER${currentUser.id}|PENDING|${Math.random()
              .toString(36)
              .substring(2, 10)
              .toUpperCase()}`;
            return {
              id: tId,
              ticketCode,
              qrToken,
              orderId: newOrderId,
              userId: currentUser.id,
              ticketTypeId: selectedTicketType.id,
              originStationId: Number(originId),
              destinationStationId: Number(destinationId),
              passengerName: currentUser.fullName,
              studentSchool: isHssvOrder ? resolvedSchool : '',
              studentCode: isHssvOrder ? studentCodeInput.trim().toUpperCase() : '',
              studentCardImage: isHssvOrder ? studentCardImage : '',
              validFrom: null,
              validUntil: null,
              status: 'PENDING_PAYMENT',
              createdAt: nowIso
            };
          });

          setDb((prev) => ({
            ...prev,
            users: isHssvOrder
              ? prev.users.map((u) =>
                  u.id === currentUser.id
                    ? {
                        ...u,
                        isStudent: true,
                        schoolName: resolvedSchool,
                        studentCode: studentCodeInput.trim().toUpperCase(),
                        studentCardImage: studentCardImage
                      }
                    : u
                )
              : prev.users,
            orders: [newOrder, ...prev.orders],
            tickets: [...createdTickets, ...prev.tickets]
          }));

          showToast('success', `Đã tạo đơn hàng ${orderCode}. Vui lòng hoàn tất thanh toán!`);
          navigate('payment', { orderCode });
        }
      });
    };

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Đặt Vé Điện Tử Metro Quý Công
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Chọn loại vé, hành trình và mã ưu đãi. Vé QR sẽ được kích hoạt ngay sau khi xác nhận thanh toán.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
              <h2 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#0B4F9F] text-white text-xs flex items-center justify-center">
                  1
                </span>
                Chọn loại vé
              </h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {db.ticket_types.map((tt) => {
                  const active = tt.id === Number(ticketTypeId);
                  return (
                    <button
                      type="button"
                      key={tt.id}
                      onClick={() => setTicketTypeId(tt.id)}
                      className={`p-4 rounded-xl border text-left transition ${
                        active
                          ? 'border-[#0B4F9F] bg-blue-50/70 ring-2 ring-[#0B4F9F]/20'
                          : 'border-slate-200 hover:border-blue-300'
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-sm text-slate-900">{tt.name}</span>
                        {tt.badgeText && (
                          <span className="text-[10px] font-bold bg-emerald-100 text-[#059669] px-2 py-0.5 rounded-full">
                            {tt.badgeText}
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-extrabold text-[#0B4F9F] mt-1">
                        {tt.code === 'SINGLE' ? 'Từ 10.000đ / lượt' : formatCurrency(tt.basePrice)}
                      </div>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{tt.description}</p>
                    </button>
                  );
                })}
              </div>

              {selectedTicketType.requiresStudentId && (
                <div className="mt-4">
                  <StudentVerificationFields
                    schoolSelect={schoolSelect}
                    setSchoolSelect={setSchoolSelect}
                    customSchool={customSchool}
                    setCustomSchool={setCustomSchool}
                    studentCode={studentCodeInput}
                    setStudentCode={setStudentCodeInput}
                    cardImage={studentCardImage}
                    setCardImage={setStudentCardImage}
                    onToast={showToast}
                  />
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#0B4F9F] text-white text-xs flex items-center justify-center">
                  2
                </span>
                Chọn ga xuất phát, ga đến & số lượng
              </h2>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Ga xuất phát
                  </label>
                  <select
                    value={originId}
                    onChange={(e) => setOriginId(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
                  >
                    {db.stations.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.district})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Ga đích đến
                  </label>
                  <select
                    value={destinationId}
                    onChange={(e) => setDestinationId(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
                  >
                    {db.stations.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.district})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Số lượng vé (1 - 10)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={quantity}
                    onChange={(e) =>
                      setQuantity(Math.min(20, Math.max(1, Math.floor(Number(e.target.value)) || 1)))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Ghi chú hành khách (Tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="VD: Đi công tác, đi học..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-md space-y-5 sticky top-24">
              <h3 className="font-extrabold text-lg text-slate-900 border-b border-slate-100 pb-3">
                Tóm tắt đơn đặt vé
              </h3>

              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Hành khách:</span>
                  <strong className="text-slate-900">{currentUser?.fullName}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Loại vé:</span>
                  <strong className="text-slate-900">{selectedTicketType.name}</strong>
                </div>
                {selectedTicketType.requiresStudentId && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-emerald-800">Trường học:</span>
                      <strong className="text-emerald-950 text-right max-w-[180px] truncate">
                        {(schoolSelect === '__OTHER__' ? customSchool : schoolSelect) || 'Chưa chọn'}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-emerald-800">Mã sinh viên:</span>
                      <strong className="font-mono text-emerald-950">
                        {studentCodeInput || 'Chưa nhập'}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-emerald-800">Ảnh thẻ HSSV:</span>
                      <strong className={studentCardImage ? 'text-[#059669]' : 'text-rose-600'}>
                        {studentCardImage ? '✓ Đã tải lên' : '✕ Chưa tải lên'}
                      </strong>
                    </div>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">Hành trình:</span>
                  <strong className="text-slate-900 text-right">
                    {db.stations.find((s) => s.id === Number(originId))?.name} ➔{' '}
                    {db.stations.find((s) => s.id === Number(destinationId))?.name}
                  </strong>
                </div>
                {routeInfo && (
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Quãng đường & Thời gian:</span>
                    <span>
                      {routeInfo.stopsCount} ga ({routeInfo.distanceKm} km) • ~{routeInfo.estimatedMinutes} phút
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">Đơn giá x Số lượng:</span>
                  <span className="font-semibold">
                    {formatCurrency(unitPrice)} x {quantity}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                  Mã khuyến mãi
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    placeholder="Nhập mã (VD: CHAOBANMOI)"
                    className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono uppercase"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
                  >
                    Áp dụng
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {db.promotions.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setPromoInput(p.code)}
                      className="text-[11px] font-mono bg-emerald-50 hover:bg-emerald-100 text-[#059669] px-2 py-0.5 rounded border border-emerald-200"
                    >
                      {p.code}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Tạm tính:</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#059669] font-medium">
                  <span>Giảm giá khuyến mãi:</span>
                  <span>- {formatCurrency(discountAmount)}</span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-slate-200">
                  <span className="font-bold text-slate-900">Tổng thanh toán:</span>
                  <span className="text-2xl font-extrabold text-[#0B4F9F]">
                    {formatCurrency(finalAmount)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCreateOrder}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#0B4F9F] to-[#059669] hover:opacity-95 text-white font-bold text-sm shadow-lg transition"
              >
                Xác nhận đặt vé & Chuyển thanh toán
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- TRANG 9: THANH TOÁN MÔ PHỎNG ---
  function PaymentPage() {
    const orderCode = routeState.params?.orderCode;
    const order =
      db.orders.find((o) => o.orderCode === orderCode && o.userId === currentUser?.id) ||
      db.orders.find((o) => o.userId === currentUser?.id && o.status === 'PENDING') ||
      db.orders.find((o) => o.userId === currentUser?.id);

    const [method, setMethod] = useState('QR_BANKING');
    const [provider, setProvider] = useState('VietQR - Ngân hàng MB Bank');
    const [processing, setProcessing] = useState(false);

    if (!order) {
      return (
        <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
          <Ticket className="w-14 h-14 text-slate-300 mx-auto" />
          <h2 className="text-xl font-bold text-slate-800">Không tìm thấy đơn hàng cần thanh toán</h2>
          <button
            onClick={() => navigate('booking')}
            className="px-6 py-3 rounded-xl bg-[#0B4F9F] text-white font-semibold text-sm"
          >
            Đặt vé mới ngay
          </button>
        </div>
      );
    }

    const ticketType = db.ticket_types.find((t) => t.id === order.ticketTypeId);
    const origin = db.stations.find((s) => s.id === order.originStationId);
    const dest = db.stations.find((s) => s.id === order.destinationStationId);
    const latestPayment = db.payments.find((p) => p.orderId === order.id);

    const simulatePaymentAction = (outcome) => {
      setProcessing(true);
      setTimeout(() => {
        const nowIso = new Date().toISOString();
        const txCode = `PAY-MQC-${Math.floor(100000 + Math.random() * 899999)}`;

        if (outcome === 'SUCCESS') {
          const validHours = ticketType?.validityHours || 24;
          const validUntilIso = new Date(Date.now() + validHours * 3600 * 1000).toISOString();

          setDb((prev) => ({
            ...prev,
            orders: prev.orders.map((o) =>
              o.id === order.id ? { ...o, status: 'PAID' } : o
            ),
            tickets: prev.tickets.map((t) =>
              t.orderId === order.id
                ? {
                    ...t,
                    status: 'ACTIVE',
                    validFrom: nowIso,
                    validUntil: validUntilIso,
                    qrToken: t.qrToken.replace('|PENDING|', '|ACTIVE|')
                  }
                : t
            ),
            payments: [
              {
                id: prev.payments.length + 1,
                transactionCode: txCode,
                orderId: order.id,
                paymentMethod: method,
                providerName: provider,
                amount: order.finalAmount,
                status: 'SUCCESS',
                failureReason: null,
                paidAt: nowIso,
                createdAt: nowIso
              },
              ...prev.payments
            ]
          }));
          setProcessing(false);
          showToast('success', 'Thanh toán thành công! Vé điện tử QR của bạn đã được kích hoạt.');
        } else if (outcome === 'FAIL') {
          setDb((prev) => ({
            ...prev,
            payments: [
              {
                id: prev.payments.length + 1,
                transactionCode: txCode,
                orderId: order.id,
                paymentMethod: method,
                providerName: provider,
                amount: order.finalAmount,
                status: 'FAILED',
                failureReason: 'Mô phỏng lỗi: Ngân hàng từ chối hoặc hết thời gian chờ OTP.',
                paidAt: null,
                createdAt: nowIso
              },
              ...prev.payments
            ]
          }));
          setProcessing(false);
          showToast('error', 'Thanh toán mô phỏng thất bại. Bạn có thể thử thanh toán lại.');
        }
      }, 1300);
    };

    const handleCancelOrder = () => {
      setConfirmModal({
        title: 'Hủy giao dịch đặt vé',
        message: `Bạn có chắc chắn muốn hủy đơn hàng ${order.orderCode}? Các vé liên quan sẽ bị vô hiệu hóa.`,
        confirmText: 'Xác nhận hủy đơn',
        variant: 'danger',
        onConfirm: () => {
          setDb((prev) => ({
            ...prev,
            orders: prev.orders.map((o) =>
              o.id === order.id ? { ...o, status: 'CANCELLED' } : o
            ),
            tickets: prev.tickets.map((t) =>
              t.orderId === order.id ? { ...t, status: 'CANCELLED' } : t
            )
          }));
          showToast('info', `Đã hủy đơn hàng ${order.orderCode}.`);
        }
      });
    };

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-amber-900">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm">
            <strong>Cổng thanh toán mô phỏng Demo MVP:</strong> Không kết nối tài khoản ngân hàng thật. Hệ thống <strong>không tự động đánh dấu thành công</strong> cho tới khi bạn bấm nút xác nhận thanh toán bên dưới.
          </div>
        </div>

        <div className="grid md:grid-cols-12 gap-6">
          <div className="md:col-span-6 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="font-mono text-sm font-bold text-[#0B4F9F]">{order.orderCode}</span>
              <span
                className={`text-xs font-bold px-3 py-1 rounded-full ${
                  order.status === 'PAID'
                    ? 'bg-emerald-100 text-[#059669]'
                    : order.status === 'CANCELLED'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {order.status === 'PAID'
                  ? 'ĐÃ THANH TOÁN'
                  : order.status === 'CANCELLED'
                  ? 'ĐÃ HỦY'
                  : 'CHỜ THANH TOÁN'}
              </span>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Loại vé:</span>
                <strong>{ticketType?.name}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Hành trình:</span>
                <strong>
                  {origin?.name} ➔ {dest?.name}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Số lượng:</span>
                <strong>{order.quantity} vé</strong>
              </div>
              {order.promoCode && (
                <div className="flex justify-between text-[#059669]">
                  <span>Mã giảm giá ({order.promoCode}):</span>
                  <strong>- {formatCurrency(order.discountAmount)}</strong>
                </div>
              )}
              <div className="flex justify-between items-center pt-3 border-t border-slate-100">
                <span className="font-bold text-slate-900">Số tiền cần thanh toán:</span>
                <span className="text-2xl font-extrabold text-[#0B4F9F]">
                  {formatCurrency(order.finalAmount)}
                </span>
              </div>
            </div>

            {latestPayment && latestPayment.status === 'FAILED' && order.status === 'PENDING' && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <XCircle className="w-4 h-4" /> Giao dịch gần nhất thất bại ({latestPayment.transactionCode})
                </div>
                <p>{latestPayment.failureReason}</p>
              </div>
            )}
          </div>

          <div className="md:col-span-6 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
            {order.status === 'PAID' ? (
              <div className="text-center py-6 space-y-4">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#059669] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <h3 className="text-xl font-extrabold text-slate-900">Thanh Toán Thành Công!</h3>
                <p className="text-sm text-slate-600">
                  Đơn hàng <strong>{order.orderCode}</strong> đã được xác nhận. Mã QR vé điện tử đã sẵn sàng sử dụng.
                </p>
                <div className="flex flex-col gap-2.5 pt-2">
                  <button
                    onClick={() => navigate('tickets')}
                    className="w-full py-3 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition"
                  >
                    Xem Vé Điện Tử QR Ngay
                  </button>
                  <button
                    onClick={() => navigate('history')}
                    className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition"
                  >
                    Xem lịch sử giao dịch
                  </button>
                </div>
              </div>
            ) : order.status === 'CANCELLED' ? (
              <div className="text-center py-8 space-y-4">
                <XCircle className="w-14 h-14 text-rose-500 mx-auto" />
                <h3 className="text-lg font-bold text-slate-900">Đơn hàng đã bị hủy</h3>
                <button
                  onClick={() => navigate('booking')}
                  className="px-6 py-2.5 rounded-xl bg-[#0B4F9F] text-white font-semibold text-sm"
                >
                  Đặt đơn vé mới
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMethod('QR_BANKING');
                      setProvider('VietQR - Ngân hàng MB Bank');
                    }}
                    className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition ${
                      method === 'QR_BANKING'
                        ? 'border-[#0B4F9F] bg-blue-50 text-[#0B4F9F]'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <Landmark className="w-4 h-4" />
                    QR Banking
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMethod('E_WALLET');
                      setProvider('Ví điện tử MoMo / ZaloPay Demo');
                    }}
                    className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition ${
                      method === 'E_WALLET'
                        ? 'border-[#059669] bg-emerald-50 text-[#059669]'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <Wallet className="w-4 h-4" />
                    Ví điện tử
                  </button>
                </div>

                <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 flex flex-col items-center text-center">
                  <UniqueQrSvg
                    value={`PAY|${order.orderCode}|${order.finalAmount}|${method}`}
                    size={150}
                  />
                  <div className="text-xs font-bold text-slate-800 mt-3">{provider}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Nội dung CK: <span className="font-mono font-bold">{order.orderCode}</span>
                  </div>
                </div>

                {processing ? (
                  <div className="py-6 text-center space-y-2 bg-blue-50 rounded-xl border border-blue-100">
                    <RefreshCw className="w-7 h-7 text-[#0B4F9F] animate-spin mx-auto" />
                    <div className="text-sm font-bold text-[#0B4F9F]">
                      Đang xử lý giao dịch thanh toán...
                    </div>
                    <div className="text-xs text-slate-500">Vui lòng không đóng trình duyệt</div>
                  </div>
                ) : (
                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => simulatePaymentAction('SUCCESS')}
                      className="w-full py-3 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition"
                    >
                      Xác nhận thanh toán thành công
                    </button>
                    <button
                      type="button"
                      onClick={() => simulatePaymentAction('FAIL')}
                      className="w-full py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-semibold text-xs transition"
                    >
                      Mô phỏng thanh toán thất bại
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelOrder}
                      className="w-full py-2 rounded-xl text-rose-600 hover:bg-rose-50 font-semibold text-xs transition"
                    >
                      Hủy giao dịch
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- TRANG 10: VÉ ĐIỆN TỬ QR ---
  function TicketsPage() {
    const [zoomTicket, setZoomTicket] = useState(null);
    const [gateChecked, setGateChecked] = useState(false);
    const [now, setNow] = useState(Date.now());
    useEffect(() => {
      const id = setInterval(() => setNow(Date.now()), 15000);
      return () => clearInterval(id);
    }, []);

    const handleRefund = (tk) => {
      const info = getRefundInfo(tk, db, Date.now());
      if (!info.eligible) {
        showToast('error', info.reason);
        return;
      }
      setConfirmModal({
        title: 'Xác nhận hoàn tiền vé',
        message: `Hoàn tiền 100% cho vé ${tk.ticketCode} (${formatCurrency(info.amount)}). Sau khi hoàn, vé sẽ bị vô hiệu hóa và không thể dùng lại. Bạn chắc chắn?`,
        confirmText: 'Hoàn tiền',
        variant: 'danger',
        onConfirm: () => {
          setDb((prev) => {
            const refundedAt = new Date().toISOString();
            const tickets = prev.tickets.map((t) => (t.id === tk.id ? { ...t, status: 'REFUNDED', refundedAt } : t));
            const siblings = tickets.filter((t) => t.orderId === tk.orderId);
            const allRefunded = siblings.every((t) => t.status === 'REFUNDED');
            return {
              ...prev,
              tickets,
              orders: prev.orders.map((o) =>
                o.id === tk.orderId
                  ? { ...o, refundedAmount: (o.refundedAmount || 0) + info.amount, status: allRefunded ? 'REFUNDED' : o.status }
                  : o
              ),
              payments: allRefunded
                ? prev.payments.map((x) => (x.orderId === tk.orderId && x.status === 'SUCCESS' ? { ...x, status: 'REFUNDED' } : x))
                : prev.payments
            };
          });
          showToast('success', `Đã hoàn ${formatCurrency(info.amount)} cho vé ${tk.ticketCode}.`);
        }
      });
    };

    const userTickets = useMemo(
      () => db.tickets.filter((t) => t.userId === currentUser?.id),
      [db.tickets, currentUser]
    );

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Ví Vé Điện Tử QR Của Tôi
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Mỗi vé sở hữu một mã QR định danh duy nhất dùng để quét trực tiếp tại cổng soát vé tự động.
            </p>
          </div>
          <button
            onClick={() => navigate('booking')}
            className="px-5 py-2.5 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-bold text-sm shadow-sm transition"
          >
            + Mua thêm vé mới
          </button>
        </div>

        {userTickets.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center space-y-4">
            <QrCode className="w-16 h-16 text-slate-300 mx-auto" />
            <h3 className="text-lg font-bold text-slate-800">Bạn chưa có vé điện tử nào</h3>
            <button
              onClick={() => navigate('booking')}
              className="px-6 py-3 rounded-xl bg-[#059669] text-white font-bold text-sm"
            >
              Đặt vé điện tử ngay
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {userTickets.map((tk) => {
              const tt = db.ticket_types.find((x) => x.id === tk.ticketTypeId);
              const origin = db.stations.find((s) => s.id === tk.originStationId);
              const dest = db.stations.find((s) => s.id === tk.destinationStationId);
              const order = db.orders.find((o) => o.id === tk.orderId);

              return (
                <div
                  key={tk.id}
                  className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between"
                >
                  <div
                    className={`p-4 text-white flex items-center justify-between ${
                      tk.status === 'ACTIVE'
                        ? 'bg-gradient-to-r from-[#0B4F9F] to-[#059669]'
                        : tk.status === 'PENDING_PAYMENT'
                        ? 'bg-amber-600'
                        : 'bg-slate-500'
                    }`}
                  >
                    <div>
                      <div className="text-[11px] uppercase tracking-wider opacity-80">
                        METRO QUÝ CÔNG E-TICKET
                      </div>
                      <div className="font-bold text-sm">{tt?.name}</div>
                    </div>
                    <span className="text-[11px] font-bold bg-white/20 px-2.5 py-1 rounded-full">
                      {tk.status === 'ACTIVE'
                        ? 'SẴN SÀNG SỬ DỤNG'
                        : tk.status === 'PENDING_PAYMENT'
                        ? 'CHỜ THANH TOÁN'
                        : tk.status === 'REFUNDED'
                        ? 'ĐÃ HOÀN TIỀN'
                        : 'ĐÃ HỦY'}
                    </span>
                  </div>

                  <div className="p-5 flex flex-col items-center text-center space-y-4">
                    <div className="relative">
                      <UniqueQrSvg
                        value={tk.qrToken}
                        size={156}
                        className={tk.status !== 'ACTIVE' ? 'opacity-30 grayscale' : ''}
                      />
                      {tk.status !== 'ACTIVE' && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="bg-slate-900/80 text-white text-xs font-bold px-3 py-1 rounded-lg">
                            Chưa kích hoạt
                          </span>
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="font-mono text-xs font-bold text-[#0B4F9F]">{tk.ticketCode}</div>
                      <div className="font-bold text-slate-900 text-base mt-1">
                        {origin?.name} ➔ {dest?.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        Hành khách: <strong>{tk.passengerName}</strong>
                      </div>
                      {tk.studentCode && (
                        <div className="mt-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-left space-y-1">
                          <div className="text-[11px] font-bold text-[#059669] flex items-center justify-between">
                            <span className="flex items-center gap-1">
                              <GraduationCap className="w-3.5 h-3.5" />
                              MSSV: {tk.studentCode}
                            </span>
                            {tk.studentCardImage && (
                              <button
                                type="button"
                                onClick={() => {
                                  setGateChecked(false);
                                  setZoomTicket({ tk, tt, origin, dest });
                                }}
                                className="underline text-[#0B4F9F] hover:text-blue-800"
                              >
                                Xem thẻ SV
                              </button>
                            )}
                          </div>
                          {tk.studentSchool && (
                            <div className="text-[11px] text-slate-600 truncate">
                              Trường: <strong>{tk.studentSchool}</strong>
                            </div>
                          )}
                        </div>
                      )}
                      <div className="text-[11px] text-slate-500 mt-1">
                        Hiệu lực đến: {formatDateTime(tk.validUntil)}
                      </div>
                      {tk.scannedAt && (
                        <div className="text-[11px] font-bold text-emerald-700 mt-1">
                          Đã quét qua cổng lúc {formatDateTime(tk.scannedAt)}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-4 bg-slate-50 border-t border-slate-100">
                    {tk.status === 'ACTIVE' ? (
                      <button
                        onClick={() => {
                          setGateChecked(false);
                          setZoomTicket({ tk, tt, origin, dest });
                        }}
                        className="w-full py-2.5 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-bold text-xs flex items-center justify-center gap-2 transition"
                      >
                        <QrCode className="w-4 h-4" />
                        Phóng to mã QR quét cổng
                      </button>
                    ) : tk.status === 'PENDING_PAYMENT' && order ? (
                      <button
                        onClick={() => navigate('payment', { orderCode: order.orderCode })}
                        className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs transition"
                      >
                        Thanh toán ngay để kích hoạt
                      </button>
                    ) : tk.status === 'REFUNDED' ? (
                      <div className="text-center text-xs text-slate-500 py-1">
                        Đã hoàn {formatCurrency(getRefundInfo(tk, db, now).amount)} lúc {formatDateTime(tk.refundedAt)}
                      </div>
                    ) : (
                      <div className="text-center text-xs text-slate-400 py-1">Vé đã bị hủy</div>
                    )}
                    {tk.status === 'ACTIVE' && (() => {
                      const r = getRefundInfo(tk, db, now);
                      return (
                        <div className="mt-2 space-y-1">
                          <button
                            onClick={() => handleRefund(tk)}
                            disabled={!r.eligible}
                            className={`w-full py-2 rounded-xl text-xs font-bold transition ${
                              r.eligible
                                ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            Hoàn tiền vé ({formatCurrency(r.amount)})
                          </button>
                          <div className="text-[11px] text-center text-slate-500">
                            {r.eligible
                              ? `Còn ${formatRemaining(r.deadline - now)} để hoàn tiền (hạn ${r.windowLabel})`
                              : r.reason}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {zoomTicket && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4">
            <div className="bg-white rounded-3xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold uppercase text-[#059669]">
                  Thẻ lên tàu điện tử
                </span>
                <button
                  onClick={() => setZoomTicket(null)}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex justify-center">
                <UniqueQrSvg value={zoomTicket.tk.qrToken} size={220} />
              </div>

              <div>
                <div className="font-mono text-sm font-extrabold text-[#0B4F9F]">
                  {zoomTicket.tk.ticketCode}
                </div>
                <div className="font-bold text-slate-900 mt-1">
                  {zoomTicket.origin?.name} ➔ {zoomTicket.dest?.name}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">{zoomTicket.tt?.name}</div>
              </div>

              {zoomTicket.tk.studentCardImage && (
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-left space-y-2">
                  <div className="text-[11px] font-bold text-emerald-900 flex items-center justify-between">
                    <span>Thẻ HSSV đối chiếu tại cổng:</span>
                    <span className="font-mono">{zoomTicket.tk.studentCode}</span>
                  </div>
                  <div className="text-[11px] text-slate-600 truncate">
                    {zoomTicket.tk.studentSchool}
                  </div>
                  <img
                    src={zoomTicket.tk.studentCardImage}
                    alt="Thẻ sinh viên đối chiếu"
                    className="w-full max-h-32 object-contain rounded-lg border border-emerald-200 bg-white"
                  />
                </div>
              )}

              {gateChecked ? (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-[#059669]" />
                  Cổng soát vé đã mở! Mời hành khách qua cổng.
                </div>
              ) : (
                <button
                  onClick={() => {
                    const tkId = zoomTicket.tk.id;
                    setGateChecked(true);
                    setDb((prev) => ({
                      ...prev,
                      tickets: prev.tickets.map((t) =>
                        t.id === tkId && !t.scannedAt ? { ...t, scannedAt: new Date().toISOString() } : t
                      )
                    }));
                    setZoomTicket(null);
                    showToast('success', 'Quét mã QR tại cổng thành công! Vé này không còn được hoàn tiền.');
                  }}
                  className="w-full py-3 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold text-xs transition"
                >
                  Mô phỏng quét QR qua cổng soát vé
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- TRANG 11: LỊCH SỬ GIAO DỊCH ---
  function HistoryPage() {
    const [statusFilter, setStatusFilter] = useState('ALL');

    const userOrders = useMemo(() => {
      return db.orders
        .filter((o) => o.userId === currentUser?.id)
        .filter((o) => statusFilter === 'ALL' || o.status === statusFilter);
    }, [db.orders, currentUser, statusFilter]);

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Lịch Sử Giao Dịch & Đơn Vé
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Theo dõi toàn bộ trạng thái đơn đặt vé và giao dịch thanh toán của bạn.
            </p>
          </div>

          <div className="flex gap-2 bg-white p-1.5 rounded-xl border border-slate-200">
            {[
              { id: 'ALL', label: 'Tất cả' },
              { id: 'PAID', label: 'Thành công' },
              { id: 'PENDING', label: 'Chờ thanh toán' },
              { id: 'CANCELLED', label: 'Đã hủy' },
              { id: 'REFUNDED', label: 'Đã hoàn tiền' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  statusFilter === tab.id
                    ? 'bg-[#0B4F9F] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {userOrders.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center border border-slate-200 text-sm text-slate-500">
              Không có giao dịch nào phù hợp với bộ lọc hiện tại.
            </div>
          ) : (
            userOrders.map((ord) => {
              const tt = db.ticket_types.find((x) => x.id === ord.ticketTypeId);
              const origin = db.stations.find((s) => s.id === ord.originStationId);
              const dest = db.stations.find((s) => s.id === ord.destinationStationId);
              const pay = db.payments.find((p) => p.orderId === ord.id && p.status === 'SUCCESS');

              return (
                <div
                  key={ord.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#0B4F9F]">
                        {ord.orderCode}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          ord.status === 'PAID'
                            ? 'bg-emerald-100 text-[#059669]'
                            : ord.status === 'CANCELLED' || ord.status === 'REFUNDED'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {ord.status === 'PAID'
                          ? 'Đã thanh toán'
                          : ord.status === 'CANCELLED'
                          ? 'Đã hủy'
                          : ord.status === 'REFUNDED'
                          ? 'Đã hoàn tiền'
                          : 'Chờ thanh toán'}
                      </span>
                      <span className="text-xs text-slate-400">{formatDateTime(ord.createdAt)}</span>
                    </div>
                    <div className="font-bold text-slate-900">
                      {tt?.name} (x{ord.quantity}) • {origin?.name} ➔ {dest?.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {pay
                        ? `Mã GD: ${pay.transactionCode} • ${pay.providerName}`
                        : 'Chưa hoàn tất giao dịch thanh toán'}
                    </div>
                    {ord.refundedAmount > 0 && (
                      <div className="text-xs font-bold text-rose-600">Đã hoàn: {formatCurrency(ord.refundedAmount)}</div>
                    )}
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-4 pt-3 md:pt-0 border-t md:border-none border-slate-100">
                    <div className="text-right">
                      <div className="text-xs text-slate-500">Tổng tiền</div>
                      <div className="text-lg font-extrabold text-slate-900">
                        {formatCurrency(ord.finalAmount)}
                      </div>
                    </div>

                    {ord.status === 'PAID' || ord.status === 'REFUNDED' ? (
                      <button
                        onClick={() => navigate('tickets')}
                        className="px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#059669] font-bold text-xs transition"
                      >
                        Xem vé QR
                      </button>
                    ) : ord.status === 'PENDING' ? (
                      <button
                        onClick={() => navigate('payment', { orderCode: ord.orderCode })}
                        className="px-4 py-2.5 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-bold text-xs transition"
                      >
                        Thanh toán ngay
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // --- TRANG 12: THÔNG TIN TÀI KHOẢN ---
  function ProfilePage() {
    const [fullName, setFullName] = useState(currentUser?.fullName || '');
    const [phone, setPhone] = useState(currentUser?.phone || '');
    const [isStudent, setIsStudent] = useState(Boolean(currentUser?.isStudent || currentUser?.studentCode));

    const initialSchoolIsPreset = HANOI_SCHOOLS.includes(currentUser?.schoolName || '');
    const [schoolSelect, setSchoolSelect] = useState(
      currentUser?.schoolName
        ? initialSchoolIsPreset
          ? currentUser.schoolName
          : '__OTHER__'
        : ''
    );
    const [customSchool, setCustomSchool] = useState(
      currentUser?.schoolName && !initialSchoolIsPreset ? currentUser.schoolName : ''
    );
    const [studentCode, setStudentCode] = useState(currentUser?.studentCode || '');
    const [studentCardImage, setStudentCardImage] = useState(currentUser?.studentCardImage || '');

    const [oldPassword, setOldPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');

    const handleSaveProfile = (e) => {
      e.preventDefault();
      if (!fullName.trim()) {
        showToast('error', 'Họ và tên không được để trống.');
        return;
      }
      if (!PHONE_REGEX.test(phone.trim())) {
        showToast('error', 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0.');
        return;
      }
      const phoneDup = db.users.some(
        (u) => u.id !== currentUser.id && u.phone === phone.trim()
      );
      if (phoneDup) {
        showToast('error', 'Số điện thoại này đã thuộc về tài khoản khác.');
        return;
      }

      const resolvedSchool =
        schoolSelect === '__OTHER__' ? customSchool.trim() : schoolSelect.trim();

      if (isStudent) {
        if (!resolvedSchool) {
          showToast('error', 'Vui lòng chọn hoặc nhập Tên trường học.');
          return;
        }
        if (!studentCode.trim()) {
          showToast('error', 'Vui lòng nhập Mã số sinh viên / Mã thẻ học sinh.');
          return;
        }
        if (!studentCardImage) {
          showToast('error', 'Vui lòng cung cấp ảnh thẻ sinh viên / học sinh.');
          return;
        }
      }

      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? {
                ...u,
                fullName: fullName.trim(),
                phone: phone.trim(),
                isStudent,
                schoolName: isStudent ? resolvedSchool : '',
                studentCode: isStudent ? studentCode.trim().toUpperCase() : '',
                studentCardImage: isStudent ? studentCardImage : ''
              }
            : u
        )
      }));
      showToast('success', 'Đã cập nhật thông tin tài khoản & hồ sơ HSSV!');
    };

    const handleChangePassword = (e) => {
      e.preventDefault();
      if (oldPassword !== currentUser.passwordHash) {
        showToast('error', 'Mật khẩu hiện tại không chính xác.');
        return;
      }
      if (newPassword.length < 8) {
        showToast('error', 'Mật khẩu mới phải có tối thiểu 8 ký tự.');
        return;
      }
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id ? { ...u, passwordHash: newPassword } : u
        )
      }));
      setOldPassword('');
      setNewPassword('');
      showToast('success', 'Đổi mật khẩu thành công!');
    };

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Thông Tin Tài Khoản Hành Khách
          </h1>
          {currentUser?.isStudent && currentUser?.studentCode && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-100 text-[#059669] px-3.5 py-1.5 rounded-full">
              <GraduationCap className="w-4 h-4" />
              Đã xác thực HSSV • {currentUser.schoolName}
            </span>
          )}
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4"
          >
            <h2 className="font-bold text-lg text-slate-900">Hồ sơ cá nhân & Xác thực HSSV</h2>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Email đăng nhập
              </label>
              <input
                type="email"
                disabled
                value={currentUser?.email || ''}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 text-sm"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Họ và tên
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Số điện thoại
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
                />
              </div>
            </div>

            <div className="pt-1">
              <label className="flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 hover:border-emerald-300 bg-slate-50 cursor-pointer transition">
                <input
                  type="checkbox"
                  checked={isStudent}
                  onChange={(e) => setIsStudent(e.target.checked)}
                  className="w-4 h-4 accent-[#059669] rounded"
                />
                <div className="flex-1">
                  <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-[#059669]" />
                    Đăng ký / Cập nhật hồ sơ Học sinh – Sinh viên
                  </div>
                  <div className="text-xs text-slate-500">
                    Cung cấp tên trường, MSSV và ảnh thẻ để hưởng ưu đãi giảm 50% vé tháng
                  </div>
                </div>
              </label>
            </div>

            {isStudent && (
              <StudentVerificationFields
                schoolSelect={schoolSelect}
                setSchoolSelect={setSchoolSelect}
                customSchool={customSchool}
                setCustomSchool={setCustomSchool}
                studentCode={studentCode}
                setStudentCode={setStudentCode}
                cardImage={studentCardImage}
                setCardImage={setStudentCardImage}
                onToast={showToast}
              />
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-bold text-sm transition"
            >
              Lưu thay đổi hồ sơ
            </button>
          </form>

          <form
            onSubmit={handleChangePassword}
            className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4 h-fit"
          >
            <h2 className="font-bold text-lg text-slate-900 flex items-center gap-2">
              <Lock className="w-5 h-5 text-[#059669]" />
              Đổi mật khẩu bảo mật
            </h2>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Mật khẩu hiện tại
              </label>
              <input
                type="password"
                required
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Mật khẩu mới (Tối thiểu 8 ký tự)
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold text-sm transition"
            >
              Cập nhật mật khẩu mới
            </button>
          </form>
        </div>
      </div>
    );
  }

  // --- TRANG 13: KHUYẾN MÃI ---
  function PromotionsPage() {
    const [copiedCode, setCopiedCode] = useState(null);

    const handleCopy = (code) => {
      navigator.clipboard?.writeText(code);
      setCopiedCode(code);
      showToast('success', `Đã sao chép mã khuyến mãi: ${code}`);
      setTimeout(() => setCopiedCode(null), 2000);
    };

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Chương Trình Khuyến Mãi & Mã Ưu Đãi
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Sao chép mã giảm giá hoặc nhấn "Sử dụng ngay" để tự động áp dụng vào đơn đặt vé của bạn.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {db.promotions.map((promo) => (
            <div
              key={promo.id}
              className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-mono text-sm font-extrabold bg-emerald-100 text-[#059669] px-3.5 py-1 rounded-xl">
                    {promo.code}
                  </span>
                  <span className="text-xs text-slate-500">HSD: {promo.validTo}</span>
                </div>
                <h3 className="text-xl font-bold text-slate-900">{promo.title}</h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">{promo.description}</p>
                <div className="mt-3 text-xs text-slate-500">
                  Đơn tối thiểu: <strong>{formatCurrency(promo.minOrderAmount)}</strong> • Giảm tối đa:{' '}
                  <strong>{formatCurrency(promo.maxDiscountAmount)}</strong>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => handleCopy(promo.code)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center gap-1.5 transition"
                >
                  {copiedCode === promo.code ? (
                    <>
                      <Check className="w-4 h-4 text-[#059669]" /> Đã chép
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" /> Sao chép mã
                    </>
                  )}
                </button>
                <button
                  onClick={() => navigate('booking', { promoCode: promo.code })}
                  className="flex-1 py-2.5 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-bold text-xs transition"
                >
                  Sử dụng mã đặt vé ngay
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // --- TRANG 14: HỖ TRỢ KHÁCH HÀNG ---
  function SupportPage() {
    const [openFaq, setOpenFaq] = useState(0);
    const [ticketForm, setTicketForm] = useState({
      fullName: currentUser?.fullName || '',
      contact: currentUser?.email || '',
      topic: 'Hỗ trợ vé điện tử QR',
      message: ''
    });

    const faqs = [
      {
        q: 'Làm thế nào để sử dụng vé điện tử QR khi qua cổng soát vé?',
        a: 'Sau khi thanh toán thành công, bạn mở mục "Vé điện tử", chọn vé đang hoạt động và đưa mã QR vào đầu đọc quang học tại cổng vào/ra của nhà ga.'
      },
      {
        q: 'Tôi có cần mua 2 vé khi chuyển tuyến từ Tuyến 3 sang Tuyến 2A tại Ga Cát Linh không?',
        a: 'Không cần. Với vé ngày, vé tháng hoặc vé lượt đã tính lộ trình liên tuyến tại hệ thống Metro Quý Công, bạn chỉ cần dùng 01 mã vé duy nhất cho toàn bộ hành trình.'
      },
      {
        q: 'Điều kiện để được mua Vé Tháng Ưu Tiên HSSV giảm 50% là gì?',
        a: 'Hành khách là học sinh, sinh viên đang theo học tại các trường trên địa bàn Hà Nội, cập nhật Mã thẻ HSSV hợp lệ trong hồ sơ hoặc khi đặt vé.'
      },
      {
        q: 'Tôi để quên hành lý trên tàu hoặc tại nhà ga thì liên hệ ở đâu?',
        a: 'Bạn có thể báo ngay cho nhân viên trực tại phòng điều hành nhà ga gần nhất, gọi tổng đài 1900 6886 hoặc gửi biểu mẫu hỗ trợ bên cạnh.'
      }
    ];

    const handleSendSupport = (e) => {
      e.preventDefault();
      setConfirmModal({
        title: 'Gửi yêu cầu hỗ trợ khách hàng',
        message: 'Xác nhận gửi thông tin phản ánh/hỗ trợ tới Trung tâm Chăm sóc Hành khách Metro Quý Công?',
        confirmText: 'Gửi yêu cầu',
        onConfirm: () => {
          setDb((prev) => ({
            ...prev,
            support_requests: [
              { id: Date.now(), ...ticketForm, createdAt: new Date().toISOString() },
              ...prev.support_requests
            ]
          }));
          setTicketForm({ ...ticketForm, message: '' });
          showToast('success', 'Đã tiếp nhận yêu cầu hỗ trợ! Tổng đài viên sẽ phản hồi trong 15 phút.');
        }
      });
    };

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Trung Tâm Hỗ Trợ Hành Khách
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tổng đài trực tuyến 24/7: <strong className="text-[#0B4F9F]">1900 6886</strong> • Email:{' '}
            <strong>hotro@metroquycong.vn</strong>
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-bold text-lg text-slate-900 mb-3">Câu hỏi thường gặp (FAQ)</h2>
            {faqs.map((item, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
              >
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="w-full p-4 text-left font-bold text-sm text-slate-900 flex items-center justify-between gap-3"
                >
                  <span>{item.q}</span>
                  {openFaq === idx ? (
                    <ChevronUp className="w-4 h-4 text-[#0B4F9F] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>
                {openFaq === idx && (
                  <div className="px-4 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="lg:col-span-5">
            <form
              onSubmit={handleSendSupport}
              className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4"
            >
              <h2 className="font-bold text-lg text-slate-900">Gửi yêu cầu hỗ trợ / Tìm đồ thất lạc</h2>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Họ và tên *
                </label>
                <input
                  type="text"
                  required
                  value={ticketForm.fullName}
                  onChange={(e) => setTicketForm({ ...ticketForm, fullName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Email hoặc SĐT liên hệ *
                </label>
                <input
                  type="text"
                  required
                  value={ticketForm.contact}
                  onChange={(e) => setTicketForm({ ...ticketForm, contact: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Chủ đề hỗ trợ
                </label>
                <select
                  value={ticketForm.topic}
                  onChange={(e) => setTicketForm({ ...ticketForm, topic: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
                >
                  <option>Hỗ trợ vé điện tử QR</option>
                  <option>Sự cố thanh toán trực tuyến</option>
                  <option>Tìm hành lý thất lạc tại nhà ga</option>
                  <option>Góp ý chất lượng dịch vụ</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Nội dung chi tiết *
                </label>
                <textarea
                  rows={4}
                  required
                  value={ticketForm.message}
                  onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })}
                  placeholder="Mô tả chi tiết vấn đề hoặc mã đơn hàng của bạn..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-bold text-sm transition"
              >
                Gửi yêu cầu hỗ trợ
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // --- TRANG 404 NOT FOUND ---
  function NotFoundPage() {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
        <div className="text-7xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-[#0B4F9F] to-[#059669]">
          404
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Chuyến Tàu Không Tìm Thấy Đường Dẫn Này
        </h1>
        <p className="text-sm text-slate-600">
          Trang bạn đang truy cập không tồn tại hoặc đã được chuyển sang nhà ga khác trên hệ thống METRO QUÝ CÔNG.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button
            onClick={() => navigate('home')}
            className="px-6 py-3 rounded-xl bg-[#0B4F9F] text-white font-bold text-sm"
          >
            Về Trang chủ
          </button>
          <button
            onClick={() => navigate('routes')}
            className="px-6 py-3 rounded-xl bg-emerald-50 text-[#059669] font-bold text-sm"
          >
            Tra cứu tuyến đường
          </button>
        </div>
      </div>
    );
  }

  // Render trang hiện tại
  const renderCurrentPage = () => {
    switch (routeState.page) {
      case 'home':
        return <HomePage />;
      case 'about':
        return <AboutPage />;
      case 'routes':
        return <RouteSearchPage />;
      case 'stations':
        return <StationsPage />;
      case 'fares':
        return <FaresPage />;
      case 'register':
        return <RegisterPage />;
      case 'login':
        return <LoginPage />;
      case 'booking':
        return <BookingPage />;
      case 'payment':
        return <PaymentPage />;
      case 'tickets':
        return <TicketsPage />;
      case 'history':
        return <HistoryPage />;
      case 'profile':
        return <ProfilePage />;
      case 'promotions':
        return <PromotionsPage />;
      case 'support':
        return <SupportPage />;
      default:
        return <NotFoundPage />;
    }
  };

  if (isAdminSite) return <AdminPortal db={db} setDb={setDb} />;

  const navLinks = [
    { id: 'home', label: 'Trang chủ' },
    { id: 'routes', label: 'Tra cứu tuyến' },
    { id: 'stations', label: 'Nhà ga' },
    { id: 'fares', label: 'Bảng giá vé' },
    { id: 'booking', label: 'Mua vé' },
    { id: 'promotions', label: 'Khuyến mãi' },
    { id: 'about', label: 'Giới thiệu' },
    { id: 'support', label: 'Hỗ trợ' }
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            onClick={() => navigate('home')}
            className="flex items-center gap-2.5 text-left shrink-0"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0B4F9F] to-[#059669] text-white flex items-center justify-center shadow-sm">
              <Train className="w-6 h-6" />
            </div>
            <div>
              <div className="font-extrabold text-base tracking-tight text-[#0B4F9F] leading-none">
                METRO QUÝ CÔNG
              </div>
              <div className="text-[10px] font-bold text-[#059669] tracking-widest mt-0.5">
                HANOI URBAN RAILWAY
              </div>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-1">
            {navLinks.map((item) => (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                className={`px-3 py-2 rounded-xl text-sm font-semibold transition ${
                  routeState.page === item.id
                    ? 'bg-blue-50 text-[#0B4F9F]'
                    : 'text-slate-600 hover:text-[#0B4F9F] hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            {currentUser ? (
              <div className="relative">
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#0B4F9F] font-bold text-xs transition"
                >
                  <User className="w-4 h-4" />
                  <span className="max-w-[130px] truncate">{currentUser.fullName}</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>

                {userDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50">
                    <button
                      onClick={() => navigate('tickets')}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-[#0B4F9F] flex items-center gap-2.5"
                    >
                      <QrCode className="w-4 h-4 text-[#059669]" />
                      Vé điện tử QR
                    </button>
                    <button
                      onClick={() => navigate('history')}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-[#0B4F9F] flex items-center gap-2.5"
                    >
                      <History className="w-4 h-4 text-[#0B4F9F]" />
                      Lịch sử giao dịch
                    </button>
                    <button
                      onClick={() => navigate('profile')}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-[#0B4F9F] flex items-center gap-2.5"
                    >
                      <User className="w-4 h-4 text-slate-500" />
                      Thông tin tài khoản
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      onClick={handleLogout}
                      className="w-full px-4 py-2.5 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5"
                    >
                      <LogOut className="w-4 h-4" />
                      Đăng xuất
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <button
                  onClick={() => navigate('login')}
                  className="px-4 py-2 rounded-xl text-sm font-bold text-[#0B4F9F] hover:bg-blue-50 transition"
                >
                  Đăng nhập
                </button>
                <button
                  onClick={() => navigate('register')}
                  className="px-4 py-2 rounded-xl text-sm font-bold bg-[#059669] hover:bg-emerald-700 text-white shadow-sm transition"
                >
                  Đăng ký
                </button>
              </>
            )}
          </div>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-xl bg-slate-100 text-slate-700"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-t border-slate-200 px-4 py-4 space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              {navLinks.map((item) => (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className={`px-3 py-2.5 rounded-xl text-left text-sm font-semibold ${
                    routeState.page === item.id
                      ? 'bg-blue-50 text-[#0B4F9F]'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-100">
              {currentUser ? (
                <div className="space-y-1.5">
                  <button
                    onClick={() => navigate('tickets')}
                    className="w-full px-3 py-2.5 rounded-xl bg-emerald-50 text-[#059669] font-bold text-sm text-left"
                  >
                    Vé điện tử QR ({currentUser.fullName})
                  </button>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      onClick={() => navigate('history')}
                      className="py-2 rounded-xl bg-slate-100 text-xs font-bold"
                    >
                      Lịch sử
                    </button>
                    <button
                      onClick={() => navigate('profile')}
                      className="py-2 rounded-xl bg-slate-100 text-xs font-bold"
                    >
                      Tài khoản
                    </button>
                    <button
                      onClick={handleLogout}
                      className="py-2 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold"
                    >
                      Đăng xuất
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => navigate('login')}
                    className="py-2.5 rounded-xl border border-[#0B4F9F] text-[#0B4F9F] font-bold text-sm"
                  >
                    Đăng nhập
                  </button>
                  <button
                    onClick={() => navigate('register')}
                    className="py-2.5 rounded-xl bg-[#059669] text-white font-bold text-sm"
                  >
                    Đăng ký
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {pageLoading ? (
          <div className="py-28 flex flex-col items-center justify-center gap-3 text-[#0B4F9F]">
            <RefreshCw className="w-8 h-8 animate-spin" />
            <span className="text-sm font-semibold">Đang tải dữ liệu Metro Quý Công...</span>
          </div>
        ) : (
          renderCurrentPage()
        )}
      </main>

      <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid md:grid-cols-4 gap-8 text-sm">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-white font-extrabold text-lg">
                <Train className="w-6 h-6 text-emerald-400" />
                METRO QUÝ CÔNG
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Hệ thống Đường sắt Đô thị Thủ đô Hà Nội – Giải pháp giao thông công cộng văn minh, đúng giờ, thân thiện môi trường.
              </p>
            </div>

            <div>
              <h4 className="text-white font-bold mb-3">Dịch vụ hành khách</h4>
              <ul className="space-y-2 text-xs text-slate-400">
                <li>
                  <button onClick={() => navigate('routes')} className="hover:text-white">
                    Tra cứu tuyến đường
                  </button>
                </li>
                <li>
                  <button onClick={() => navigate('stations')} className="hover:text-white">
                    Danh sách 22 nhà ga
                  </button>
                </li>
                <li>
                  <button onClick={() => navigate('fares')} className="hover:text-white">
                    Bảng giá vé & Ưu đãi HSSV
                  </button>
                </li>
                <li>
                  <button onClick={() => navigate('booking')} className="hover:text-white">
                    Đặt vé điện tử QR
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-white font-bold mb-3">Tài khoản & Hỗ trợ</h4>
              <ul className="space-y-2 text-xs text-slate-400">
                <li>
                  <button onClick={() => navigate('tickets')} className="hover:text-white">
                    Ví vé điện tử của tôi
                  </button>
                </li>
                <li>
                  <button onClick={() => navigate('history')} className="hover:text-white">
                    Lịch sử giao dịch
                  </button>
                </li>
                <li>
                  <button onClick={() => navigate('support')} className="hover:text-white">
                    Trung tâm hỗ trợ & FAQ
                  </button>
                </li>
              </ul>
            </div>

          </div>

          <div className="mt-8 pt-6 border-t border-slate-800 text-xs text-slate-500 flex flex-wrap justify-between gap-2">
            <span>© 2026 METRO QUÝ CÔNG. Phiên bản trải nghiệm Demo MVP.</span>
            <span>Hotline hỗ trợ 24/7: 1900 6886</span>
          </div>
        </div>
      </footer>

      <div className="fixed top-20 right-4 z-50 space-y-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto p-3.5 rounded-xl shadow-lg border text-xs font-semibold flex items-start gap-2.5 bg-white ${
              t.type === 'success'
                ? 'border-emerald-300 text-emerald-900'
                : t.type === 'error'
                ? 'border-rose-300 text-rose-900'
                : t.type === 'warning'
                ? 'border-amber-300 text-amber-900'
                : 'border-blue-300 text-blue-900'
            }`}
          >
            {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />}
            {t.type === 'error' && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
            {t.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />}
            {t.type === 'info' && <Info className="w-4 h-4 text-[#0B4F9F] shrink-0" />}
            <span className="flex-1 leading-relaxed">{t.message}</span>
          </div>
        ))}
      </div>

      <ConfirmModal modal={confirmModal} onClose={() => setConfirmModal(null)} />

      <MetroChatbotWidget db={db} onAddMessage={addChatMessage} />
    </div>
  );
}import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Train, MapPin, Search, Ticket, QrCode, CreditCard, History, User,
  Tag, HelpCircle, Info, LogIn, UserPlus, LogOut, Menu, X, ArrowRight,
  ArrowRightLeft, Clock, ShieldCheck, CheckCircle2, XCircle, AlertTriangle,
  Send, MessageSquare, Sparkles, ChevronDown, ChevronUp, Copy, Check,
  Smartphone, Landmark, Wallet, Compass, Building2, PhoneCall, Mail,
  RefreshCw, Zap, Award, Filter, Eye, Lock, AlertCircle, RotateCcw, Navigation,
  GraduationCap, Upload, Image as ImageIcon, Trash2, IdCard,
  LayoutDashboard, Users, Plus, Save, Banknote, Receipt
} from 'lucide-react';

const STORAGE_KEY = 'METRO_QUY_CONG_CUSTOMER_MVP_V3';

const VIETNAM_SCHOOLS = [
  'Đại học Thăng Long',
  'Đại học Quốc gia Hà Nội (ĐHQGHN)',
  'Đại học Bách khoa Hà Nội',
  'Học viện Công nghệ Bưu chính Viễn thông',
  'Đại học Kiến trúc Hà Nội',
  'Đại học Giao thông Vận tải',
  'Đại học Thương mại',
  'Đại học Sư phạm Hà Nội',
  'Đại học Công nghiệp Hà Nội',
  'Đại học Thủy lợi',
  'Học viện Ngân hàng',
  'Đại học Kinh tế Quốc dân',
  'Trường THPT Chu Văn An',
  'Trường THPT Chuyên Hà Nội - Amsterdam'
];

const buildDemoStudentCardSvg = (
  fullName = 'TRẦN THỊ MINH CHÂU',
  studentCode = 'SV20268899',
  schoolName = 'Đại học Thăng Long'
) => {
  const safeName = (fullName || 'SINH VIÊN').toUpperCase().slice(0, 26);
  const safeCode = (studentCode || 'SV20268899').toUpperCase().slice(0, 18);
  const safeSchool = (schoolName || 'Đại học Thăng Long').toUpperCase().slice(0, 32);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="250" viewBox="0 0 420 250">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0B4F9F"/>
        <stop offset="100%" stop-color="#059669"/>
      </linearGradient>
    </defs>
    <rect width="420" height="250" rx="18" fill="url(#bg)"/>
    <rect x="16" y="16" width="388" height="218" rx="12" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="1.5"/>
    <text x="28" y="45" fill="#A7F3D0" font-family="Arial, sans-serif" font-size="11" font-weight="bold">THẺ SINH VIÊN ĐIỆN TỬ (DEMO)</text>
    <text x="28" y="67" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="14" font-weight="bold">${safeSchool}</text>
    <rect x="28" y="88" width="76" height="96" rx="8" fill="#E2E8F0"/>
    <circle cx="66" cy="122" r="18" fill="#94A3B8"/>
    <path d="M40 172 C40 150, 92 150, 92 172" fill="#94A3B8"/>
    <text x="120" y="110" fill="#DBEAFE" font-family="Arial, sans-serif" font-size="11">HỌ VÀ TÊN SINH VIÊN</text>
    <text x="120" y="131" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="15" font-weight="bold">${safeName}</text>
    <text x="120" y="158" fill="#DBEAFE" font-family="Arial, sans-serif" font-size="11">MÃ SỐ SINH VIÊN (MSSV)</text>
    <text x="120" y="179" fill="#6EE7B7" font-family="monospace" font-size="16" font-weight="bold">${safeCode}</text>
    <text x="28" y="216" fill="#E0F2FE" font-family="Arial, sans-serif" font-size="10">Xác thực ưu đãi vé tháng HSSV • METRO QUÝ CÔNG</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

// ============================================================================
// HÀM TIỆN ÍCH (file gốc bị thiếu, đã bổ sung)
// ============================================================================
const HANOI_SCHOOLS = VIETNAM_SCHOOLS;
const PHONE_REGEX = /^0\d{9}$/;

// ----- Chính sách hoàn tiền: hoàn 100% nếu vé CHƯA QUÉT và còn trong thời hạn -----
const REFUND_WINDOWS = {
  SINGLE: { ms: 15 * 60 * 1000, label: '15 phút' },
  DAY: { ms: 24 * 3600 * 1000, label: '24 giờ' },
  MONTH: { ms: 3 * 24 * 3600 * 1000, label: '3 ngày' },
  STUDENT: { ms: 3 * 24 * 3600 * 1000, label: '3 ngày' }
};

function getRefundInfo(tk, db, now = Date.now()) {
  const tt = db.ticket_types.find((x) => x.id === tk.ticketTypeId);
  const win = REFUND_WINDOWS[tt?.category] || REFUND_WINDOWS.SINGLE;
  const order = db.orders.find((o) => o.id === tk.orderId);
  const pay = db.payments.find((x) => x.orderId === tk.orderId && x.status === 'SUCCESS');
  const paidAt = new Date(pay?.paidAt || tk.validFrom || tk.createdAt).getTime();
  const deadline = paidAt + win.ms;
  const amount = order ? Math.round((order.finalAmount || 0) / (order.quantity || 1)) : 0;
  const base = { windowLabel: win.label, deadline, amount };
  if (tk.status !== 'ACTIVE') return { ...base, eligible: false, reason: 'Vé không ở trạng thái hoạt động.' };
  if (tk.scannedAt) return { ...base, eligible: false, reason: 'Vé đã quét qua cổng nên không thể hoàn tiền.' };
  if (now > deadline) {
    return { ...base, eligible: false, reason: `Đã quá hạn hoàn tiền (${tt?.name}: ${win.label} kể từ lúc thanh toán).` };
  }
  return { ...base, eligible: true, reason: '' };
}

const formatRemaining = (ms) => {
  const m = Math.max(0, Math.floor(ms / 60000));
  if (m >= 1440) return `${Math.floor(m / 1440)} ngày ${Math.floor((m % 1440) / 60)} giờ`;
  if (m >= 60) return `${Math.floor(m / 60)} giờ ${m % 60} phút`;
  return `${m} phút`;
};

const DEMO_STUDENT_CARD_SVG = buildDemoStudentCardSvg();

const formatCurrency = (n) => `${Number(n || 0).toLocaleString('vi-VN')}đ`;

const formatDateTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleString('vi-VN');
};

// Tìm lộ trình giữa 2 ga: đi thẳng 1 tuyến, hoặc đổi tàu tại 1 ga trung chuyển.
function findMetroRoute(originId, destinationId, db) {
  const oId = Number(originId);
  const dId = Number(destinationId);
  if (!oId || !dId || oId === dId) return null;
  const stationOf = (id) => db.stations.find((s) => s.id === id);
  const lineOf = (id) => db.metro_lines.find((l) => l.id === id);
  const origin = stationOf(oId);
  const destination = stationOf(dId);
  if (!origin || !destination) return null;

  const stopsOfLine = (lineId) =>
    db.line_stations.filter((ls) => ls.lineId === lineId).sort((a, b) => a.order - b.order);

  // Cắt đoạn từ ga a đến ga b trên 1 tuyến (đi xuôi hoặc ngược)
  const slice = (lineId, aId, bId) => {
    const stops = stopsOfLine(lineId);
    const i = stops.findIndex((s) => s.stationId === aId);
    const j = stops.findIndex((s) => s.stationId === bId);
    if (i < 0 || j < 0 || i === j) return null;
    const seg = i < j ? stops.slice(i, j + 1) : stops.slice(j, i + 1).reverse();
    let km = 0;
    let minutes = 0;
    for (let k = 1; k < seg.length; k++) {
      km += Math.abs(seg[k].distanceKm - seg[k - 1].distanceKm);
      // thời gian giữa 2 ga liền kề = timeFromPrev của ga có order lớn hơn
      minutes += i < j ? seg[k].timeFromPrev : seg[k - 1].timeFromPrev;
    }
    return {
      line: lineOf(lineId),
      stations: seg.map((s) => stationOf(s.stationId)),
      km,
      minutes
    };
  };

  const lineIdsOf = (stId) => [...new Set(db.line_stations.filter((ls) => ls.stationId === stId).map((ls) => ls.lineId))];
  const oLines = lineIdsOf(oId);
  const dLines = lineIdsOf(dId);

  let best = null; // { legs, transferStation }
  const consider = (legs, transferStation) => {
    const stops = legs.reduce((s, l) => s + (l.stations.length - 1), 0);
    if (!best || stops < best.stops) best = { legs, transferStation, stops };
  };

  // 1. Đi thẳng
  oLines.filter((l) => dLines.includes(l)).forEach((l) => {
    const leg = slice(l, oId, dId);
    if (leg) consider([leg], null);
  });

  // 2. Đổi tàu 1 lần
  if (!best) {
    oLines.forEach((la) => {
      dLines.forEach((lb) => {
        if (la === lb) return;
        const hubs = stopsOfLine(la)
          .map((s) => s.stationId)
          .filter((id) => stopsOfLine(lb).some((s) => s.stationId === id));
        hubs.forEach((hubId) => {
          const leg1 = slice(la, oId, hubId);
          const leg2 = slice(lb, hubId, dId);
          if (leg1 && leg2) consider([leg1, leg2], stationOf(hubId));
        });
      });
    });
  }

  if (!best) return null;
  const { legs, transferStation, stops } = best;
  const allStations = [];
  legs.forEach((l, i) => l.stations.forEach((s, k) => { if (!(i > 0 && k === 0)) allStations.push(s); }));
  const baseFare = legs[0].line?.baseFare ?? 8000;
  const perStation = legs[0].line?.farePerStation ?? 2000;

  return {
    origin,
    destination,
    legs,
    lines: legs.map((l) => l.line),
    isTransfer: legs.length > 1,
    transferStation,
    stopsCount: stops,
    intermediateStations: allStations.slice(1, -1),
    distanceKm: Math.round(legs.reduce((s, l) => s + l.km, 0) * 10) / 10,
    estimatedMinutes: legs.reduce((s, l) => s + l.minutes, 0) + (legs.length > 1 ? 5 : 0),
    singleFare: baseFare + perStation * stops
  };
}

const INITIAL_DB = {
  users: [
    {
      id: 1,
      fullName: 'Nguyễn Văn An',
      email: 'khachhang@metroquycong.vn',
      phone: '0901234567',
      passwordHash: '12345678',
      schoolName: '',
      studentCode: '',
      studentCardImage: '',
      active: true,
      createdAt: '2026-01-15T08:00:00'
    },
    {
      id: 2,
      fullName: 'Trần Thị Minh Châu',
      email: 'sinhvien@metroquycong.vn',
      phone: '0912345678',
      passwordHash: '12345678',
      schoolName: 'Đại học Thăng Long',
      studentCode: 'SV20268899',
      studentCardImage: buildDemoStudentCardSvg(
        'Trần Thị Minh Châu',
        'SV20268899',
        'Đại học Thăng Long'
      ),
      active: true,
      createdAt: '2026-02-10T09:30:00'
    }
  ],
  metro_lines: [
    {
      id: 1,
      code: 'T2A',
      name: 'Tuyến 2A: Cát Linh – Hà Đông – Yên Nghĩa',
      shortName: 'Tuyến 2A (Cát Linh - Yên Nghĩa)',
      colorHex: '#0B4F9F',
      description: 'Tuyến đường sắt đô thị trục Tây Nam kết nối trung tâm Đống Đa qua Thanh Xuân tới cửa ngõ Hà Đông.',
      operatingHours: '05:30 - 22:30',
      frequencyMinutes: 6,
      status: 'ACTIVE',
      baseFare: 8000,
      farePerStation: 2000
    },
    {
      id: 2,
      code: 'T3',
      name: 'Tuyến 3: Nhổn – Cầu Giấy – Cát Linh – Ga Hà Nội',
      shortName: 'Tuyến 3 (Nhổn - Ga Hà Nội)',
      colorHex: '#059669',
      description: 'Tuyến huyết mạch phía Tây kết nối cụm đại học Bắc Từ Liêm, Cầu Giấy xuyên tâm qua ga trung chuyển Cát Linh đến Ga Hà Nội.',
      operatingHours: '05:30 - 23:00',
      frequencyMinutes: 6,
      status: 'ACTIVE',
      baseFare: 8000,
      farePerStation: 2000
    },
    {
      id: 3,
      code: 'T1',
      name: 'Tuyến 1: Hồ Hoàn Kiếm – Ga Hà Nội – Giáp Bát',
      shortName: 'Tuyến 1 (Hồ Hoàn Kiếm - Giáp Bát)',
      colorHex: '#0284C7',
      description: 'Tuyến trục Bắc Nam kết nối phố cổ Hồ Hoàn Kiếm, Ga Hà Nội với cửa ngõ phía Nam Giáp Bát.',
      operatingHours: '05:30 - 23:00',
      frequencyMinutes: 7,
      status: 'ACTIVE',
      baseFare: 8000,
      farePerStation: 2000
    }
  ],
  stations: [
    { id: 1, code: 'MQC-CL', name: 'Ga Cát Linh', district: 'Đống Đa', address: '167 Hào Nam, Ô Chợ Dừa, Đống Đa, Hà Nội', facilities: ['Thang máy', 'Bãi gửi xe thông minh', 'Trung chuyển xe buýt BRT', 'Wi-Fi miễn phí'], isInterchange: true, status: 'ACTIVE', openedYear: 2021 },
    { id: 2, code: 'MQC-LT', name: 'Ga La Thành', district: 'Đống Đa', address: 'Đường Hoàng Cầu, Đống Đa, Hà Nội', facilities: ['Thang máy', 'Thang cuốn', 'Điểm đón xe buýt', 'Máy bán vé tự động'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 3, code: 'MQC-TH', name: 'Ga Thái Hà', district: 'Đống Đa', address: 'Đường Yên Lãng, Đống Đa, Hà Nội', facilities: ['Thang máy', 'Thang cuốn', 'Khu gửi xe đạp công cộng', 'Wi-Fi miễn phí'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 4, code: 'MQC-LG', name: 'Ga Láng', district: 'Đống Đa', address: 'Đường Láng, Đống Đa, Hà Nội', facilities: ['Thang máy', 'Kết nối xe buýt nội đô', 'Quầy hỗ trợ khách hàng'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 5, code: 'MQC-TD', name: 'Ga Thượng Đình', district: 'Thanh Xuân', address: '275 Nguyễn Trãi, Thanh Xuân, Hà Nội', facilities: ['Thang máy', 'Trung tâm thương mại liền kề', 'Bãi đỗ xe máy'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 6, code: 'MQC-VD3', name: 'Ga Vành Đai 3', district: 'Thanh Xuân', address: 'Ngã tư Khuất Duy Tiến - Nguyễn Trãi, Hà Nội', facilities: ['Thang máy', 'Kết nối tuyến buýt vành đai', 'Wi-Fi miễn phí'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 7, code: 'MQC-PK', name: 'Ga Phùng Khoang', district: 'Nam Từ Liêm', address: 'Đường Trần Phú, Trung Văn, Hà Nội', facilities: ['Thang máy', 'Thang cuốn', 'Khu vực ưu tiên sinh viên'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 8, code: 'MQC-VQ', name: 'Ga Văn Quán', district: 'Hà Đông', address: 'Đường Trần Phú, Văn Quán, Hà Đông, Hà Nội', facilities: ['Thang máy', 'Bãi gửi xe', 'Cửa hàng tiện lợi', 'Wi-Fi miễn phí'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 9, code: 'MQC-HD', name: 'Ga Hà Đông', district: 'Hà Đông', address: 'Quang Trung, Hà Đông, Hà Nội', facilities: ['Thang máy', 'Nhà chờ rộng', 'Trung chuyển xe buýt Hà Đông'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 10, code: 'MQC-YN', name: 'Ga Yên Nghĩa', district: 'Hà Đông', address: 'Bến xe Yên Nghĩa, Quốc lộ 6, Hà Đông, Hà Nội', facilities: ['Nhà ga đầu mối lớn', 'Kết nối Bến xe Yên Nghĩa', 'Bãi gửi xe 500 chỗ'], isInterchange: false, status: 'ACTIVE', openedYear: 2021 },
    { id: 11, code: 'MQC-NH', name: 'Ga Nhổn', district: 'Bắc Từ Liêm', address: 'Quốc lộ 32, Minh Khai, Bắc Từ Liêm, Hà Nội', facilities: ['Depot trung tâm', 'Bãi đỗ xe lớn', 'Trung chuyển xe buýt phía Tây'], isInterchange: false, status: 'ACTIVE', openedYear: 2024 },
    { id: 12, code: 'MQC-MK', name: 'Ga Minh Khai', district: 'Bắc Từ Liêm', address: 'Đường Cầu Diễn, Bắc Từ Liêm, Hà Nội', facilities: ['Thang máy', 'Thang cuốn', 'Điểm dừng xe buýt'], isInterchange: false, status: 'ACTIVE', openedYear: 2024 },
    { id: 13, code: 'MQC-PD', name: 'Ga Phú Diễn', district: 'Bắc Từ Liêm', address: 'Đường Cầu Diễn, Phú Diễn, Hà Nội', facilities: ['Thang máy', 'Kết nối ga đường sắt Phú Diễn', 'Wi-Fi miễn phí'], isInterchange: false, status: 'ACTIVE', openedYear: 2024 },
    { id: 14, code: 'MQC-CD', name: 'Ga Cầu Diễn', district: 'Nam Từ Liêm', address: 'Đường Hồ Tùng Mậu, Nam Từ Liêm, Hà Nội', facilities: ['Thang máy', 'Bãi gửi xe thông minh', 'Quầy vé tự động'], isInterchange: false, status: 'ACTIVE', openedYear: 2024 },
    { id: 15, code: 'MQC-LDT', name: 'Ga Lê Đức Thọ', district: 'Nam Từ Liêm', address: 'Ngã tư Hồ Tùng Mậu - Lê Đức Thọ, Hà Nội', facilities: ['Thang máy', 'Khu vực kết nối SVĐ Mỹ Đình'], isInterchange: false, status: 'ACTIVE', openedYear: 2024 },
    { id: 16, code: 'MQC-DHQG', name: 'Ga Đại Học Quốc Gia', district: 'Cầu Giấy', address: '144 Xuân Thủy, Cầu Giấy, Hà Nội', facilities: ['Thang máy', 'Cổng ưu tiên thẻ HSSV', 'Wi-Fi tốc độ cao'], isInterchange: false, status: 'ACTIVE', openedYear: 2024 },
    { id: 17, code: 'MQC-CH', name: 'Ga Chùa Hà', district: 'Cầu Giấy', address: 'Đường Cầu Giấy, Cầu Giấy, Hà Nội', facilities: ['Thang máy', 'Công viên Nghĩa Đô liền kề', 'Xe đạp công cộng'], isInterchange: false, status: 'ACTIVE', openedYear: 2024 },
    { id: 18, code: 'MQC-CG', name: 'Ga Cầu Giấy', district: 'Ba Đình', address: 'Nút giao Kim Mã - Cầu Giấy, Ba Đình, Hà Nội', facilities: ['Nhà ga trung chuyển lớn', 'Kết nối tuyến buýt nội đô'], isInterchange: false, status: 'ACTIVE', openedYear: 2024 },
    { id: 19, code: 'MQC-GHN', name: 'Ga Hà Nội', district: 'Hoàn Kiếm', address: '120 Lê Duẩn, Cửa Nam, Hoàn Kiếm, Hà Nội', facilities: ['Ga ngầm hiện đại', 'Trung chuyển Đường sắt Quốc gia & Tuyến 1 - Tuyến 3'], isInterchange: true, status: 'ACTIVE', openedYear: 2025 },
    { id: 20, code: 'MQC-HHK', name: 'Ga Hồ Hoàn Kiếm', district: 'Hoàn Kiếm', address: 'Đinh Tiên Hoàng, Hoàn Kiếm, Hà Nội', facilities: ['Ga ngầm trung tâm văn hóa - du lịch', 'Thang máy kính'], isInterchange: false, status: 'ACTIVE', openedYear: 2025 },
    { id: 21, code: 'MQC-BM', name: 'Ga Bạch Mai', district: 'Hai Bà Trưng', address: 'Giải Phóng, Đống Đa, Hà Nội', facilities: ['Thang máy', 'Lối đi ưu tiên khu vực Bệnh viện Bạch Mai'], isInterchange: false, status: 'ACTIVE', openedYear: 2025 },
    { id: 22, code: 'MQC-GB', name: 'Ga Giáp Bát', district: 'Hoàng Mai', address: '897 Giải Phóng, Hoàng Mai, Hà Nội', facilities: ['Kết nối Bến xe Giáp Bát', 'Bãi gửi xe thông minh'], isInterchange: false, status: 'ACTIVE', openedYear: 2025 }
  ],
  line_stations: [
    // Tuyến 2A (id: 1)
    { lineId: 1, stationId: 1, order: 1, distanceKm: 0.0, timeFromPrev: 0 },
    { lineId: 1, stationId: 2, order: 2, distanceKm: 1.2, timeFromPrev: 2 },
    { lineId: 1, stationId: 3, order: 3, distanceKm: 2.5, timeFromPrev: 3 },
    { lineId: 1, stationId: 4, order: 4, distanceKm: 3.8, timeFromPrev: 2 },
    { lineId: 1, stationId: 5, order: 5, distanceKm: 5.1, timeFromPrev: 3 },
    { lineId: 1, stationId: 6, order: 6, distanceKm: 6.4, timeFromPrev: 2 },
    { lineId: 1, stationId: 7, order: 7, distanceKm: 7.8, timeFromPrev: 3 },
    { lineId: 1, stationId: 8, order: 8, distanceKm: 9.2, timeFromPrev: 3 },
    { lineId: 1, stationId: 9, order: 9, distanceKm: 10.7, timeFromPrev: 3 },
    { lineId: 1, stationId: 10, order: 10, distanceKm: 13.0, timeFromPrev: 4 },
    // Tuyến 3 (id: 2)
    { lineId: 2, stationId: 11, order: 1, distanceKm: 0.0, timeFromPrev: 0 },
    { lineId: 2, stationId: 12, order: 2, distanceKm: 1.4, timeFromPrev: 3 },
    { lineId: 2, stationId: 13, order: 3, distanceKm: 2.8, timeFromPrev: 2 },
    { lineId: 2, stationId: 14, order: 4, distanceKm: 4.1, timeFromPrev: 3 },
    { lineId: 2, stationId: 15, order: 5, distanceKm: 5.3, timeFromPrev: 2 },
    { lineId: 2, stationId: 16, order: 6, distanceKm: 6.5, timeFromPrev: 2 },
    { lineId: 2, stationId: 17, order: 7, distanceKm: 7.8, timeFromPrev: 3 },
    { lineId: 2, stationId: 18, order: 8, distanceKm: 9.1, timeFromPrev: 2 },
    { lineId: 2, stationId: 1, order: 9, distanceKm: 11.2, timeFromPrev: 3 },
    { lineId: 2, stationId: 19, order: 10, distanceKm: 12.5, timeFromPrev: 3 },
    // Tuyến 1 (id: 3)
    { lineId: 3, stationId: 20, order: 1, distanceKm: 0.0, timeFromPrev: 0 },
    { lineId: 3, stationId: 19, order: 2, distanceKm: 1.6, timeFromPrev: 3 },
    { lineId: 3, stationId: 21, order: 3, distanceKm: 4.2, timeFromPrev: 4 },
    { lineId: 3, stationId: 22, order: 4, distanceKm: 6.8, timeFromPrev: 4 }
  ],
  ticket_types: [
    {
      id: 1,
      code: 'SINGLE',
      name: 'Vé Lượt Tiêu Chuẩn',
      category: 'SINGLE',
      description: 'Sử dụng 01 lượt di chuyển giữa ga đi và ga đến đã chọn. Giá = 8.000đ + 2.000đ × số ga di chuyển (tự động tính theo khoảng cách số ga).',
      basePrice: 8000,
      validityHours: 24,
      discountPercent: 0,
      requiresStudentId: false,
      badgeText: 'Linh hoạt',
      active: true
    },
    {
      id: 2,
      code: 'DAY',
      name: 'Vé Ngày Không Giới Hạn',
      category: 'DAY',
      description: 'Đi lại không giới hạn số lượt trên toàn mạng lưới Metro Quý Công trong 24 giờ kể từ lúc kích hoạt.',
      basePrice: 30000,
      validityHours: 24,
      discountPercent: 0,
      requiresStudentId: false,
      badgeText: 'Phổ biến nhất',
      active: true
    },
    {
      id: 3,
      code: 'MONTH',
      name: 'Vé Tháng Phổ Thông',
      category: 'MONTH',
      description: 'Đi lại không giới hạn trên tất cả các tuyến Metro Quý Công trong 30 ngày. Tiết kiệm tới 45% chi phí đi lại.',
      basePrice: 200000,
      validityHours: 720,
      discountPercent: 0,
      requiresStudentId: false,
      badgeText: 'Tiết kiệm 45%',
      active: true
    },
    {
      id: 4,
      code: 'STUDENT',
      name: 'Vé Tháng Ưu Tiên HSSV',
      category: 'STUDENT',
      description: 'Ưu đãi giảm 50% dành riêng cho Học sinh - Sinh viên có thẻ HSSV hợp lệ trong 30 ngày trên toàn hệ thống.',
      basePrice: 100000,
      validityHours: 720,
      discountPercent: 50,
      requiresStudentId: true,
      badgeText: 'Ưu đãi 50%',
      active: true
    }
  ],
  promotions: [
    {
      id: 1,
      code: 'CHAOBANMOI',
      title: 'Chào Bạn Mới Metro Quý Công',
      description: 'Giảm ngay 10.000đ cho đơn đặt vé từ 25.000đ trở lên. Áp dụng cho tất cả hành khách.',
      discountType: 'FIXED',
      discountValue: 10000,
      maxDiscountAmount: 10000,
      minOrderAmount: 25000,
      active: true,
      validTo: '31/12/2027'
    },
    {
      id: 2,
      code: 'METROXANH20',
      title: 'Sống Xanh Cùng Metro - Giảm 20%',
      description: 'Giảm 20% tổng giá trị đơn hàng (tối đa 40.000đ) cho hóa đơn từ 30.000đ.',
      discountType: 'PERCENT',
      discountValue: 20,
      maxDiscountAmount: 40000,
      minOrderAmount: 30000,
      active: true,
      validTo: '31/12/2027'
    },
    {
      id: 3,
      code: 'HSSV50',
      title: 'Tiếp Sức Đến Trường HSSV',
      description: 'Giảm thêm 15.000đ cho đơn vé tháng ưu tiên HSSV từ 90.000đ trở lên.',
      discountType: 'FIXED',
      discountValue: 15000,
      maxDiscountAmount: 15000,
      minOrderAmount: 90000,
      active: true,
      validTo: '31/12/2027'
    },
    {
      id: 4,
      code: 'CUOITUAN15',
      title: 'Vi Vu Cuối Tuần Giảm 15%',
      description: 'Giảm 15% (tối đa 25.000đ) cho mọi đơn đặt vé từ 15.000đ.',
      discountType: 'PERCENT',
      discountValue: 15,
      maxDiscountAmount: 25000,
      minOrderAmount: 15000,
      active: true,
      validTo: '31/12/2027'
    }
  ],
  orders: [
    {
      id: 1,
      orderCode: 'MQC-ORD-20260001',
      userId: 1,
      ticketTypeId: 2,
      originStationId: 1,
      destinationStationId: 9,
      quantity: 1,
      unitPrice: 30000,
      discountAmount: 10000,
      finalAmount: 20000,
      promoCode: 'CHAOBANMOI',
      status: 'PAID',
      passengerNote: 'Vé ngày trải nghiệm tuyến Cát Linh - Hà Đông',
      studentSchool: '',
      studentCode: '',
      studentCardImage: '',
      createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString()
    }
  ],
  tickets: [
    {
      id: 1,
      ticketCode: 'MQC-TK-88291001',
      qrToken: 'METROQC|MQC-TK-88291001|USER1|ACTIVE|9F8E7D6C5B4A',
      orderId: 1,
      userId: 1,
      ticketTypeId: 2,
      originStationId: 1,
      destinationStationId: 9,
      passengerName: 'Nguyễn Văn An',
      studentSchool: '',
      studentCode: '',
      studentCardImage: '',
      validFrom: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
      validUntil: new Date(Date.now() + 22 * 3600 * 1000).toISOString(),
      status: 'ACTIVE',
      createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString()
    }
  ],
  payments: [
    {
      id: 1,
      transactionCode: 'PAY-MQC-990011',
      orderId: 1,
      paymentMethod: 'QR_BANKING',
      providerName: 'VietQR - Ngân hàng MB Bank',
      amount: 20000,
      status: 'SUCCESS',
      failureReason: null,
      paidAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
      createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString()
    }
  ],
  support_requests: [],
  chat_messages: [
    {
      id: 1,
      sender: 'BOT',
      content: 'Xin chào! Tôi là Trợ lý AI của METRO QUÝ CÔNG. Tôi có thể giúp bạn tra cứu lộ trình giữa 2 ga bất kỳ, tư vấn giá vé, mã khuyến mãi hoặc hướng dẫn mua vé QR. Bạn cần hỗ trợ gì hôm nay?',
      timestamp: new Date().toISOString()
    }
  ]
};

// ============================================================================
// 5. COMPONENT XÁC THỰC HỒ SƠ HỌC SINH - SINH VIÊN (CHỌN TRƯỜNG + MSSV + ẢNH THẺ)
// ============================================================================
function StudentVerificationFields({
  schoolSelect,
  setSchoolSelect,
  customSchool,
  setCustomSchool,
  studentCode,
  setStudentCode,
  cardImage,
  setCardImage,
  onToast
}) {
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast?.('error', 'Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WEBP...).');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      onToast?.('error', 'Dung lượng ảnh thẻ tối đa 3MB để đảm bảo lưu trữ mượt mà.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCardImage(String(reader.result || ''));
      onToast?.('success', 'Đã tải lên ảnh thẻ Học sinh - Sinh viên!');
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs uppercase tracking-wide">
          <GraduationCap className="w-4 h-4 text-[#059669]" />
          Thông tin xác thực Học sinh – Sinh viên
        </div>
        <span className="text-[11px] font-bold bg-emerald-600 text-white px-2.5 py-0.5 rounded-full">
          Giảm 50% vé tháng
        </span>
      </div>

      <div>
        <label className="block text-xs font-bold text-emerald-950 mb-1">
          1. Trường Đại học / Học viện / THPT đang theo học *
        </label>
        <select
          value={schoolSelect}
          onChange={(e) => setSchoolSelect(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-white text-sm font-medium text-slate-800 focus:outline-none focus:border-[#059669]"
        >
          <option value="">-- Chọn trường của bạn --</option>
          {HANOI_SCHOOLS.map((school) => (
            <option key={school} value={school}>
              {school}
            </option>
          ))}
          <option value="__OTHER__">Trường khác (Tự nhập tên trường)</option>
        </select>

        {schoolSelect === '__OTHER__' && (
          <input
            type="text"
            value={customSchool}
            onChange={(e) => setCustomSchool(e.target.value)}
            placeholder="Nhập đầy đủ tên trường của bạn..."
            className="mt-2 w-full px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-white text-sm font-medium focus:outline-none focus:border-[#059669]"
          />
        )}
      </div>

      <div>
        <label className="block text-xs font-bold text-emerald-950 mb-1">
          2. Mã số sinh viên / Mã thẻ học sinh *
        </label>
        <input
          type="text"
          value={studentCode}
          onChange={(e) => setStudentCode(e.target.value.toUpperCase())}
          placeholder="VD: SV20268899 hoặc 20245678"
          className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-white text-sm font-mono font-bold uppercase focus:outline-none focus:border-[#059669]"
        />
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <label className="block text-xs font-bold text-emerald-950">
            3. Ảnh chụp mặt trước thẻ Sinh viên / Học sinh *
          </label>
          <button
            type="button"
            onClick={() => {
              setCardImage(DEMO_STUDENT_CARD_SVG);
              onToast?.('info', 'Đã nạp ảnh thẻ sinh viên mẫu để trải nghiệm.');
            }}
            className="text-[11px] font-bold text-[#0B4F9F] hover:underline flex items-center gap-1"
          >
            <IdCard className="w-3.5 h-3.5" />
            Dùng ảnh thẻ demo mẫu
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {cardImage ? (
          <div className="bg-white rounded-xl p-3 border border-emerald-300 space-y-2.5">
            <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100 flex justify-center">
              <img
                src={cardImage}
                alt="Ảnh thẻ sinh viên"
                className="max-h-44 w-auto object-contain"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#059669] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Đã đính kèm ảnh thẻ hợp lệ
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#0B4F9F] text-xs font-bold transition"
                >
                  Đổi ảnh khác
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCardImage('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold flex items-center gap-1 transition"
                >
                  <Trash2 className="w-3 h-3" /> Xóa
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-5 px-4 rounded-xl border-2 border-dashed border-emerald-300 bg-white hover:bg-emerald-50/50 transition flex flex-col items-center justify-center text-center gap-1.5"
          >
            <div className="w-10 h-10 rounded-full bg-emerald-100 text-[#059669] flex items-center justify-center">
              <Upload className="w-5 h-5" />
            </div>
            <div className="text-xs font-bold text-slate-800">
              Nhấn để tải lên ảnh thẻ HSSV từ máy tính
            </div>
            <div className="text-[11px] text-slate-500">
              Hỗ trợ JPG, PNG, WEBP (tối đa 3MB) • Rõ họ tên, tên trường & mã số
            </div>
          </button>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 6. SƠ ĐỒ TUYẾN ĐƯỜNG TRỰC QUAN (ROUTE DIAGRAM)
// ============================================================================
function RouteDiagram({ route }) {
  if (!route) return null;

  return (
    <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h4 className="font-bold text-slate-800 flex items-center gap-2">
          <Navigation className="w-4 h-4 text-[#0B4F9F]" />
          Sơ đồ lộ trình di chuyển ({route.stopsCount} chặng ga)
        </h4>
        <div className="flex flex-wrap gap-2">
          {route.lines.map((l) => (
            <span
              key={l.id}
              style={{ backgroundColor: l.colorHex }}
              className="text-xs font-bold text-white px-3 py-1 rounded-full shadow-sm"
            >
              {l.code}: {l.shortName}
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {route.legs.map((leg, legIdx) => (
          <div key={legIdx} className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Chặng {legIdx + 1}: <span style={{ color: leg.line.colorHex }}>{leg.line.name}</span>
              </span>
              <span className="text-xs font-medium text-slate-500">
                {leg.stations.length - 1} ga • Tần suất {leg.line.frequencyMinutes} phút/chuyến
              </span>
            </div>

            <div className="relative pl-6 space-y-3">
              <div
                className="absolute left-2.5 top-2 bottom-2 w-1 rounded-full"
                style={{ backgroundColor: leg.line.colorHex }}
              />
              {leg.stations.map((st, idx) => {
                const isStart = idx === 0;
                const isEnd = idx === leg.stations.length - 1;
                const isHub = route.transferStation && st.id === route.transferStation.id;
                return (
                  <div key={`${legIdx}-${st.id}`} className="relative flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span
                        className={`-ml-5 w-4 h-4 rounded-full border-2 flex items-center justify-center bg-white z-10 ${
                          isStart || isEnd || isHub ? 'scale-125' : ''
                        }`}
                        style={{
                          borderColor: isHub ? '#F59E0B' : leg.line.colorHex,
                          backgroundColor: isStart || isEnd ? leg.line.colorHex : '#FFFFFF'
                        }}
                      />
                      <div>
                        <span
                          className={`text-sm ${
                            isStart || isEnd || isHub ? 'font-bold text-slate-900' : 'font-medium text-slate-600'
                          }`}
                        >
                          {st.name}
                        </span>
                        <span className="text-xs text-slate-400 ml-2">({st.district})</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {legIdx === 0 && isStart && (
                        <span className="text-[11px] font-bold bg-blue-100 text-[#0B4F9F] px-2 py-0.5 rounded-md">
                          Ga xuất phát
                        </span>
                      )}
                      {isHub && (
                        <span className="text-[11px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md">
                          Ga trung chuyển đổi tàu
                        </span>
                      )}
                      {legIdx === route.legs.length - 1 && isEnd && (
                        <span className="text-[11px] font-bold bg-emerald-100 text-[#059669] px-2 py-0.5 rounded-md">
                          Ga đích đến
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 6. CHATBOT AI GÓC DƯỚI BÊN PHẢI (LƯU LỊCH SỬ + TRA CỨU TUYẾN THỰC TẾ)
// ============================================================================
function MetroChatbotWidget({ db, onAddMessage }) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [db.chat_messages, isOpen, isTyping]);

  const generateSmartReply = (userText) => {
    const q = userText.toLowerCase();

    // 1. Nhận diện hỏi lộ trình giữa 2 ga có trong DB
    const matchedStations = db.stations.filter((s) => {
      const shortName = s.name.replace(/^Ga\s+/i, '').toLowerCase();
      return q.includes(shortName);
    });

    if (matchedStations.length >= 2) {
      matchedStations.sort(
        (a, b) =>
          q.indexOf(a.name.replace(/^Ga\s+/i, '').toLowerCase()) -
          q.indexOf(b.name.replace(/^Ga\s+/i, '').toLowerCase())
      );
      const origin = matchedStations[0];
      const dest = matchedStations[1];
      const route = findMetroRoute(origin.id, dest.id, db);
      if (route) {
        return (
          `Lộ trình từ **${origin.name}** đến **${dest.name}**:\n` +
          `• Tuyến: ${route.lines.map((l) => l.name).join(' ➔ ')}\n` +
          (route.isTransfer ? `• Đổi tàu tại: **${route.transferStation.name}**\n` : '• Đi thẳng không cần đổi tàu\n') +
          `• Số chặng: ${route.stopsCount} ga (${route.distanceKm} km)\n` +
          `• Thời gian dự kiến: ~${route.estimatedMinutes} phút\n` +
          `• Giá vé lượt tiêu chuẩn: **${formatCurrency(route.singleFare)}**\n` +
          `Bạn có thể vào mục "Tra cứu tuyến" hoặc "Mua vé" để đặt vé QR ngay!`
        );
      }
    }

    // 2. Hỏi về giá vé
    if (q.includes('giá vé') || q.includes('bao nhiêu tiền') || q.includes('bảng giá') || q.includes('vé tháng') || q.includes('sinh viên') || q.includes('hssv')) {
      return (
        `Bảng giá vé hiện hành tại **METRO QUÝ CÔNG**:\n` +
        `1. **Vé Lượt Tiêu Chuẩn:** 8.000đ + 2.000đ × số ga di chuyển (ví dụ 1 ga = 10.000đ).\n` +
        `2. **Vé Ngày Không Giới Hạn:** 30.000đ (đi không giới hạn trong 24 giờ).\n` +
        `3. **Vé Tháng Phổ Thông:** 200.000đ (không giới hạn 30 ngày).\n` +
        `4. **Vé Tháng Ưu Tiên HSSV:** 100.000đ (giảm 50% cho học sinh, sinh viên khi chọn trường, điền MSSV và tải lên ảnh thẻ HSSV).`
      );
    }

    // 3. Hỏi về khuyến mãi / mã giảm giá
    if (q.includes('khuyến mãi') || q.includes('mã giảm') || q.includes('voucher') || q.includes('ưu đãi')) {
      return (
        `Các mã khuyến mãi đang áp dụng khi đặt vé:\n` +
        `• **CHAOBANMOI**: Giảm 10.000đ cho đơn từ 25.000đ.\n` +
        `• **METROXANH20**: Giảm 20% (tối đa 40.000đ) cho đơn từ 30.000đ.\n` +
        `• **HSSV50**: Giảm 15.000đ cho vé tháng HSSV từ 90.000đ.\n` +
        `• **CUOITUAN15**: Giảm 15% (tối đa 25.000đ) cho đơn từ 15.000đ.`
      );
    }

    // 4. Hỏi hướng dẫn đăng ký / mua vé / thanh toán QR
    if (q.includes('mua vé') || q.includes('đặt vé') || q.includes('thanh toán') || q.includes('đăng ký') || q.includes('qr')) {
      return (
        `Hướng dẫn đặt vé điện tử QR trong 3 bước:\n` +
        `• **Bước 1:** Đăng nhập tài khoản (hoặc dùng nút điền nhanh tài khoản Demo tại trang Đăng nhập).\n` +
        `• **Bước 2:** Vào trang **Mua vé**, chọn loại vé, ga đi – ga đến và nhập mã giảm giá.\n` +
        `• **Bước 3:** Tại trang **Thanh toán**, chọn VietQR hoặc Ví điện tử và bấm **"Xác nhận thanh toán"** để kích hoạt mã QR qua cổng soát vé.`
      );
    }

    // 5. Hỏi giờ hoạt động / các tuyến
    if (q.includes('giờ') || q.includes('mấy giờ') || q.includes('tuyến') || q.includes('hoạt động')) {
      return (
        `METRO QUÝ CÔNG vận hành từ **05:30 đến 23:00** hàng ngày (tần suất 6–7 phút/chuyến) gồm 3 tuyến:\n` +
        `• **Tuyến 2A:** Cát Linh – Hà Đông – Yên Nghĩa (10 ga)\n` +
        `• **Tuyến 3:** Nhổn – Cầu Giấy – Cát Linh – Ga Hà Nội (10 ga)\n` +
        `• **Tuyến 1:** Hồ Hoàn Kiếm – Ga Hà Nội – Giáp Bát (4 ga)`
      );
    }

    return (
      `Tôi đã ghi nhận câu hỏi của bạn! Bạn có thể hỏi cụ thể hơn như:\n` +
      `• *"Từ ga Nhổn đi ga Hà Đông hết bao nhiêu tiền?"*\n` +
      `• *"Bảng giá vé tháng và vé HSSV như thế nào?"*\n` +
      `• *"Có mã khuyến mãi nào đang áp dụng?"*\n` +
      `• *"Hướng dẫn cách mua vé QR"*`
    );
  };

  const handleSend = (textToSend) => {
    const clean = (textToSend ?? input).trim();
    if (!clean) return;

    onAddMessage('USER', clean);
    setInput('');
    setIsTyping(true);

    setTimeout(() => {
      const reply = generateSmartReply(clean);
      onAddMessage('BOT', reply);
      setIsTyping(false);
    }, 550);
  };

  const quickPrompts = [
    'Từ Nhổn đi Hà Đông giá bao nhiêu?',
    'Bảng giá vé & ưu đãi HSSV',
    'Mã khuyến mãi hiện có',
    'Cách mua vé điện tử QR'
  ];

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {isOpen ? (
        <div className="w-[360px] sm:w-[400px] h-[520px] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
          <div className="bg-gradient-to-r from-[#0B4F9F] to-[#059669] p-4 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="font-bold text-sm">Trợ lý AI Metro Quý Công</h3>
                <p className="text-xs text-blue-100 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" />
                  Trực tuyến • Hỗ trợ hành khách 24/7
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-lg hover:bg-white/20 transition"
              title="Thu gọn"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
            {db.chat_messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender === 'USER' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-line leading-relaxed shadow-sm ${
                    msg.sender === 'USER'
                      ? 'bg-[#0B4F9F] text-white rounded-br-sm'
                      : 'bg-white text-slate-700 border border-slate-200 rounded-bl-sm'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-2xl px-4 py-2.5 text-xs text-slate-500 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-[#0B4F9F] rounded-full animate-bounce" />
                  <span className="w-1.5 h-1.5 bg-[#059669] rounded-full animate-bounce delay-100" />
                  <span className="w-1.5 h-1.5 bg-[#0B4F9F] rounded-full animate-bounce delay-200" />
                  Đang tra cứu dữ liệu...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="px-3 py-2 bg-white border-t border-slate-100 flex gap-1.5 overflow-x-auto">
            {quickPrompts.map((p, idx) => (
              <button
                key={idx}
                onClick={() => handleSend(p)}
                className="shrink-0 text-xs bg-blue-50 hover:bg-blue-100 text-[#0B4F9F] font-medium px-2.5 py-1 rounded-full transition"
              >
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi lộ trình, giá vé, khuyến mãi..."
              className="flex-1 text-sm px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#0B4F9F]"
            />
            <button
              type="submit"
              disabled={!input.trim() || isTyping}
              className="p-2.5 rounded-xl bg-[#059669] hover:bg-emerald-700 disabled:opacity-40 text-white transition"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          onClick={() => setIsOpen(true)}
          className="group flex items-center gap-3 bg-gradient-to-r from-[#0B4F9F] to-[#059669] text-white px-4 py-3.5 rounded-full shadow-xl hover:shadow-2xl hover:scale-105 transition-all"
        >
          <div className="relative">
            <MessageSquare className="w-6 h-6" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-300 rounded-full animate-ping" />
          </div>
          <span className="hidden sm:inline font-semibold text-sm pr-1">Hỏi AI Metro</span>
        </button>
      )}
    </div>
  );
}

// ============================================================================
// 7. ỨNG DỤNG CHÍNH: METRO QUÝ CÔNG (GIAO DIỆN KHÁCH HÀNG)
// ============================================================================
// ============================================================================
// THÀNH PHẦN BỔ SUNG (file gốc bị thiếu): hộp xác nhận + mã QR minh họa
// ============================================================================
function ConfirmModal({ modal, onClose }) {
  if (!modal) return null;
  const danger = modal.variant === 'danger';
  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl space-y-3" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-extrabold text-slate-900">{modal.title}</h3>
        <p className="text-sm text-slate-600 leading-relaxed">{modal.message}</p>
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold">
            Hủy
          </button>
          <button
            onClick={() => {
              onClose();
              if (modal.onConfirm) modal.onConfirm();
            }}
            className={`px-4 py-2 rounded-xl text-white text-sm font-bold ${danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#0B4F9F] hover:bg-[#093f7f]'}`}
          >
            {modal.confirmText || 'Xác nhận'}
          </button>
        </div>
      </div>
    </div>
  );
}

// Mã QR minh họa (demo): lưới 25x25 sinh từ chuỗi giá trị, có 3 ô định vị.
// Không phải mã QR chuẩn ISO – chỉ dùng cho bản trình diễn.
function UniqueQrSvg({ value = '', size = 160, className = '' }) {
  const N = 25;
  const cells = useMemo(() => {
    let h = 2166136261;
    const str = String(value);
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    const rand = () => {
      h ^= h << 13; h >>>= 0;
      h ^= h >>> 17;
      h ^= h << 5; h >>>= 0;
      return h;
    };
    const inFinder = (x, y) => (x < 8 && y < 8) || (x >= N - 8 && y < 8) || (x < 8 && y >= N - 8);
    const out = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!inFinder(x, y) && rand() % 2 === 0) out.push([x, y]);
    return out;
  }, [value]);
  const finder = (ox, oy) => (
    <g key={`${ox}-${oy}`}>
      <rect x={ox} y={oy} width="7" height="7" fill="#0f172a" />
      <rect x={ox + 1} y={oy + 1} width="5" height="5" fill="#fff" />
      <rect x={ox + 2} y={oy + 2} width="3" height="3" fill="#0f172a" />
    </g>
  );
  return (
    <svg width={size} height={size} viewBox={`0 0 ${N} ${N}`} shapeRendering="crispEdges" className={`bg-white rounded-lg p-1 ${className}`}>
      <rect width={N} height={N} fill="#fff" />
      {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#0f172a" />)}
      {finder(0, 0)}
      {finder(N - 7, 0)}
      {finder(0, N - 7)}
    </svg>
  );
}

// ============================================================================
// TRANG QUẢN TRỊ (ADMIN) – dùng chung dữ liệu với trang khách hàng
// Truy cập: /admin  (hoặc thêm ?admin vào địa chỉ khi chạy thử)
// ============================================================================
const ADMIN_ACCOUNT = { email: 'admin@metroquycong.vn', password: '12345678', name: 'Quản trị viên Metro Quý Công' };
const ADMIN_SESSION_KEY = 'METRO_QC_ADMIN_SESSION';

const fmtMoney = (n) => `${Number(n || 0).toLocaleString('vi-VN')}đ`;
const fmtTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleString('vi-VN');
};
const nextId = (arr) => (arr.length ? Math.max(...arr.map((x) => Number(x.id) || 0)) + 1 : 1);

// Ô nhập số cho admin: chỉ lưu khi rời ô và giá trị hợp lệ (>= min), ngược lại trả về giá trị cũ
function NumInput({ value, min = 0, max = Infinity, onCommit, onInvalid, className = '' }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const n = Number(text);
    if (text.trim() === '' || !Number.isFinite(n) || n < min || n > max) {
      setText(String(value));
      if (onInvalid) onInvalid(`Giá trị phải là số từ ${min.toLocaleString('vi-VN')}${max === Infinity ? ' trở lên' : ` đến ${max}`}.`);
      return;
    }
    if (n !== value) onCommit(n);
  };
  return (
    <input
      type="number"
      className={className}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
}

function AdminBadge({ tone = 'slate', children }) {
  const map = {
    green: 'bg-emerald-100 text-emerald-800',
    red: 'bg-rose-100 text-rose-800',
    amber: 'bg-amber-100 text-amber-800',
    blue: 'bg-blue-100 text-blue-800',
    slate: 'bg-slate-100 text-slate-700'
  };
  return <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${map[tone]}`}>{children}</span>;
}

function AdminPortal({ db, setDb }) {
  const [session, setSession] = useState(() => localStorage.getItem(ADMIN_SESSION_KEY) === '1');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tab, setTab] = useState('dashboard');
  const [toast, setToast] = useState(null);
  const [orderFilter, setOrderFilter] = useState('ALL');
  const [orderQuery, setOrderQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [customerQuery, setCustomerQuery] = useState('');
  const [stationQuery, setStationQuery] = useState('');
  const [stationForm, setStationForm] = useState(null);
  const [promoForm, setPromoForm] = useState(null);

  const notify = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const userOf = (id) => db.users.find((u) => u.id === id);
  const stationOf = (id) => db.stations.find((s) => s.id === id);
  const typeOf = (id) => db.ticket_types.find((t) => t.id === id);

  const stats = useMemo(() => {
    const paid = db.orders.filter((o) => o.status === 'PAID');
    return {
      revenue: paid.reduce((s, o) => s + (o.finalAmount || 0) - (o.refundedAmount || 0), 0),
      refunded: db.orders.reduce((s, o) => s + (o.refundedAmount || 0), 0),
      orders: db.orders.length,
      paid: paid.length,
      pending: db.orders.filter((o) => o.status === 'PENDING').length,
      cancelled: db.orders.filter((o) => o.status === 'CANCELLED').length,
      activeTickets: db.tickets.filter((t) => t.status === 'ACTIVE').length,
      customers: db.users.length,
      support: db.support_requests.length
    };
  }, [db]);

  const revenueByType = useMemo(() => {
    const m = {};
    db.orders
      .filter((o) => o.status === 'PAID')
      .forEach((o) => {
        const name = typeOf(o.ticketTypeId)?.name || 'Khác';
        m[name] = (m[name] || 0) + (o.finalAmount || 0) - (o.refundedAmount || 0);
      });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db]);

  const login = (e) => {
    e.preventDefault();
    if (email.trim().toLowerCase() === ADMIN_ACCOUNT.email && password === ADMIN_ACCOUNT.password) {
      localStorage.setItem(ADMIN_SESSION_KEY, '1');
      setSession(true);
      setPassword('');
    } else {
      notify('error', 'Sai email hoặc mật khẩu quản trị.');
    }
  };
  const logout = () => {
    localStorage.removeItem(ADMIN_SESSION_KEY);
    setSession(false);
  };

  const Toast = () =>
    toast ? (
      <div
        className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-lg border text-sm font-semibold bg-white ${
          toast.type === 'error' ? 'border-rose-300 text-rose-800' : 'border-emerald-300 text-emerald-800'
        }`}
      >
        {toast.message}
      </div>
    ) : null;

  // ---------- Đăng nhập ----------
  if (!session) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 font-sans">
        <Toast />
        <form onSubmit={login} className="w-full max-w-sm bg-white rounded-3xl p-8 shadow-2xl space-y-4">
          <div className="text-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-3">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-extrabold text-slate-900">METRO QUÝ CÔNG • Admin</h1>
            <p className="text-xs text-slate-500 mt-1">Đăng nhập khu vực quản trị hệ thống bán vé</p>
          </div>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@metroquycong.vn"
            className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm"
            required
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mật khẩu"
            className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm"
            required
          />
          <button className="w-full py-2.5 rounded-xl bg-[#0B4F9F] hover:bg-[#093f7f] text-white font-bold text-sm">
            Đăng nhập quản trị
          </button>
          <button
            type="button"
            onClick={() => {
              setEmail(ADMIN_ACCOUNT.email);
              setPassword(ADMIN_ACCOUNT.password);
            }}
            className="w-full py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold"
          >
            Điền tài khoản Admin mẫu
          </button>
          <a href="/" className="block text-center text-xs text-[#0B4F9F] font-semibold">
            ← Về trang khách hàng
          </a>
        </form>
      </div>
    );
  }

  // ---------- Hành động ----------
  const cancelOrder = (o, refund) => {
    if (!window.confirm(refund ? `Hoàn tiền & hủy đơn ${o.orderCode}?` : `Hủy đơn ${o.orderCode}?`)) return;
    setDb((prev) => ({
      ...prev,
      orders: prev.orders.map((x) =>
        x.id === o.id
          ? refund
            ? { ...x, status: 'REFUNDED', refundedAmount: x.finalAmount }
            : { ...x, status: 'CANCELLED' }
          : x
      ),
      tickets: prev.tickets.map((t) => (t.orderId === o.id ? { ...t, status: refund ? 'REFUNDED' : 'CANCELLED' } : t)),
      payments: refund
        ? prev.payments.map((p) => (p.orderId === o.id && p.status === 'SUCCESS' ? { ...p, status: 'REFUNDED' } : p))
        : prev.payments
    }));
    setSelectedOrder(null);
    notify('ok', refund ? 'Đã hoàn tiền và hủy đơn.' : 'Đã hủy đơn.');
  };
  const setTicketStatus = (t, status) => {
    setDb((prev) => ({ ...prev, tickets: prev.tickets.map((x) => (x.id === t.id ? { ...x, status } : x)) }));
    notify('ok', `Đã đổi trạng thái vé ${t.ticketCode}.`);
  };
  const toggleCustomer = (u) => {
    setDb((prev) => ({
      ...prev,
      users: prev.users.map((x) => (x.id === u.id ? { ...x, active: x.active === false } : x))
    }));
    notify('ok', u.active === false ? 'Đã mở khóa tài khoản.' : 'Đã khóa tài khoản.');
  };
  const resetPassword = (u) => {
    if (!window.confirm(`Đặt lại mật khẩu của ${u.fullName} về 12345678?`)) return;
    setDb((prev) => ({ ...prev, users: prev.users.map((x) => (x.id === u.id ? { ...x, passwordHash: '12345678' } : x)) }));
    notify('ok', 'Đã đặt lại mật khẩu về 12345678.');
  };
  const saveStation = (e) => {
    e.preventDefault();
    const f = stationForm;
    if (!f.name.trim() || !f.code.trim()) return notify('error', 'Nhập mã ga và tên ga.');
    if (db.stations.some((x) => x.id !== f.id && x.code.toLowerCase() === f.code.trim().toLowerCase()))
      return notify('error', 'Mã ga đã tồn tại.');
    setDb((prev) => {
      if (f.id) return { ...prev, stations: prev.stations.map((s) => (s.id === f.id ? { ...s, ...f } : s)) };
      return {
        ...prev,
        stations: [
          ...prev.stations,
          { ...f, name: f.name.trim(), code: f.code.trim().toUpperCase(), id: nextId(prev.stations), facilities: [], isInterchange: false, openedYear: new Date().getFullYear() }
        ]
      };
    });
    setStationForm(null);
    notify('ok', 'Đã lưu nhà ga.');
  };
  const toggleStation = (s) => {
    setDb((prev) => ({
      ...prev,
      stations: prev.stations.map((x) => (x.id === s.id ? { ...x, status: x.status === 'ACTIVE' ? 'MAINTENANCE' : 'ACTIVE' } : x))
    }));
  };
  const updateLine = (id, patch) =>
    setDb((prev) => ({ ...prev, metro_lines: prev.metro_lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  const updateType = (id, patch) =>
    setDb((prev) => ({ ...prev, ticket_types: prev.ticket_types.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
  const savePromo = (e) => {
    e.preventDefault();
    const f = { ...promoForm, code: promoForm.code.trim().toUpperCase() };
    if (!f.code || !f.title.trim()) return notify('error', 'Nhập mã và tiêu đề khuyến mãi.');
    if (!f.id && db.promotions.some((p) => p.code === f.code)) return notify('error', 'Mã khuyến mãi đã tồn tại.');
    f.discountValue = Number(f.discountValue);
    f.maxDiscountAmount = Number(f.maxDiscountAmount) || 0;
    f.minOrderAmount = Number(f.minOrderAmount) || 0;
    if (!Number.isFinite(f.discountValue) || f.discountValue <= 0) return notify('error', 'Giá trị giảm phải lớn hơn 0.');
    if (f.discountType === 'PERCENT' && f.discountValue > 100) return notify('error', 'Giảm theo % không được quá 100.');
    if (f.maxDiscountAmount < 0 || f.minOrderAmount < 0) return notify('error', 'Giảm tối đa và đơn tối thiểu không được âm.');
    if (!/^[A-Z0-9]{3,20}$/.test(f.code)) return notify('error', 'Mã chỉ gồm chữ/số, dài 3–20 ký tự.');
    setDb((prev) =>
      f.id
        ? { ...prev, promotions: prev.promotions.map((p) => (p.id === f.id ? { ...p, ...f } : p)) }
        : { ...prev, promotions: [...prev.promotions, { ...f, id: nextId(prev.promotions) }] }
    );
    setPromoForm(null);
    notify('ok', 'Đã lưu khuyến mãi.');
  };
  const deletePromo = (p) => {
    if (!window.confirm(`Xóa mã ${p.code}?`)) return;
    setDb((prev) => ({ ...prev, promotions: prev.promotions.filter((x) => x.id !== p.id) }));
  };
  const deleteSupport = (id) =>
    setDb((prev) => ({ ...prev, support_requests: prev.support_requests.filter((x) => x.id !== id) }));

  const statusTone = (s) =>
    ({ PAID: 'green', ACTIVE: 'green', SUCCESS: 'green', PENDING: 'amber', PENDING_PAYMENT: 'amber', CANCELLED: 'red', REFUNDED: 'red', FAILED: 'red', MAINTENANCE: 'amber' }[s] || 'slate');

  const orders = db.orders
    .filter((o) => orderFilter === 'ALL' || o.status === orderFilter)
    .filter((o) => {
      const q = orderQuery.trim().toLowerCase();
      if (!q) return true;
      return o.orderCode.toLowerCase().includes(q) || (userOf(o.userId)?.fullName || '').toLowerCase().includes(q);
    })
    .slice()
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  const tabs = [
    { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
    { id: 'orders', label: 'Đơn hàng', icon: Receipt },
    { id: 'tickets', label: 'Vé', icon: Ticket },
    { id: 'stations', label: 'Nhà ga', icon: Building2 },
    { id: 'fares', label: 'Giá vé & tuyến', icon: Banknote },
    { id: 'promos', label: 'Khuyến mãi', icon: Tag },
    { id: 'customers', label: 'Khách hàng', icon: Users },
    { id: 'support', label: 'Hỗ trợ', icon: MessageSquare }
  ];

  const inputCls = 'border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm w-full';
  const card = 'bg-white rounded-2xl border border-slate-200 shadow-sm';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">
      <Toast />
      <header className="bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="font-extrabold text-sm tracking-wide">
            METRO QUÝ CÔNG <span className="text-amber-400">• Admin</span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <a href="/" className="text-slate-300 hover:text-white">Trang khách hàng</a>
            <button onClick={logout} className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 font-semibold flex items-center gap-1.5">
              <LogOut className="w-3.5 h-3.5" /> Đăng xuất
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6 space-y-5">
        <nav className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-sm font-bold flex items-center gap-2 ${
                  tab === t.id ? 'bg-[#0B4F9F] text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4" /> {t.label}
              </button>
            );
          })}
        </nav>

        {/* TỔNG QUAN */}
        {tab === 'dashboard' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                ['Doanh thu (đơn đã thanh toán)', fmtMoney(stats.revenue), 'text-emerald-700'],
                ['Tổng đơn hàng', stats.orders, 'text-slate-900'],
                ['Chờ thanh toán', stats.pending, 'text-amber-600'],
                ['Đơn đã hủy', stats.cancelled, 'text-rose-600'],
                ['Vé đang hiệu lực', stats.activeTickets, 'text-[#0B4F9F]'],
                ['Khách hàng', stats.customers, 'text-slate-900'],
                ['Đơn đã thanh toán', stats.paid, 'text-emerald-700'],
                ['Yêu cầu hỗ trợ', stats.support, 'text-slate-900'],
                ['Tổng tiền đã hoàn', fmtMoney(stats.refunded), 'text-rose-600']
              ].map(([l, v, c]) => (
                <div key={l} className={`${card} p-4`}>
                  <div className="text-[11px] font-semibold text-slate-500">{l}</div>
                  <div className={`text-2xl font-extrabold mt-1 ${c}`}>{v}</div>
                </div>
              ))}
            </div>
            <div className="grid lg:grid-cols-2 gap-5">
              <div className={`${card} p-5`}>
                <h3 className="font-bold text-sm mb-3">Doanh thu theo loại vé</h3>
                {revenueByType.length === 0 && <p className="text-xs text-slate-500">Chưa có doanh thu.</p>}
                {revenueByType.map(([name, v]) => (
                  <div key={name} className="mb-2.5">
                    <div className="flex justify-between text-xs mb-1">
                      <span>{name}</span>
                      <span className="font-bold">{fmtMoney(v)}</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full">
                      <div className="h-2 bg-[#0B4F9F] rounded-full" style={{ width: `${Math.max(4, (v / (revenueByType[0][1] || 1)) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className={`${card} p-5`}>
                <h3 className="font-bold text-sm mb-3">Đơn hàng gần đây</h3>
                <div className="space-y-2">
                  {orders.slice(0, 6).map((o) => (
                    <div key={o.id} className="flex items-center justify-between text-xs border-b border-slate-100 pb-2">
                      <div>
                        <div className="font-bold">{o.orderCode}</div>
                        <div className="text-slate-500">{userOf(o.userId)?.fullName || '—'} • {fmtTime(o.createdAt)}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold">{fmtMoney(o.finalAmount)}</div>
                        <AdminBadge tone={statusTone(o.status)}>{o.status}</AdminBadge>
                      </div>
                    </div>
                  ))}
                  {orders.length === 0 && <p className="text-xs text-slate-500">Chưa có đơn hàng.</p>}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'dashboard' && (
          <div className="flex justify-end">
            <button
              onClick={() => {
                if (window.confirm('Khôi phục TOÀN BỘ dữ liệu về trạng thái mẫu ban đầu? Đơn hàng, vé, khách đăng ký mới sẽ mất.')) {
                  setDb(INITIAL_DB);
                  notify('ok', 'Đã khôi phục dữ liệu mẫu.');
                }
              }}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-emerald-300 flex items-center gap-2"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Khôi phục dữ liệu mẫu
            </button>
          </div>
        )}

        {/* ĐƠN HÀNG */}
        {tab === 'orders' && (
          <div className={`${card} p-5 space-y-4`}>
            <div className="flex flex-wrap gap-2 items-center">
              <input value={orderQuery} onChange={(e) => setOrderQuery(e.target.value)} placeholder="Tìm mã đơn / tên khách" className={`${inputCls} max-w-xs`} />
              {['ALL', 'PAID', 'PENDING', 'CANCELLED', 'REFUNDED'].map((s) => (
                <button key={s} onClick={() => setOrderFilter(s)} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${orderFilter === s ? 'bg-[#0B4F9F] text-white' : 'bg-slate-100'}`}>
                  {s === 'ALL' ? 'Tất cả' : s}
                </button>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-500 border-b">
                    <th className="py-2">Mã đơn</th><th>Khách hàng</th><th>Loại vé</th><th>SL</th><th>Thành tiền</th><th>Trạng thái</th><th>Thời gian</th><th />
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id} className="border-b border-slate-100">
                      <td className="py-2 font-bold">{o.orderCode}</td>
                      <td>{userOf(o.userId)?.fullName || '—'}</td>
                      <td>{typeOf(o.ticketTypeId)?.name || '—'}</td>
                      <td>{o.quantity}</td>
                      <td className="font-bold">{fmtMoney(o.finalAmount)}</td>
                      <td><AdminBadge tone={statusTone(o.status)}>{o.status}</AdminBadge></td>
                      <td>{fmtTime(o.createdAt)}</td>
                      <td><button onClick={() => setSelectedOrder(o)} className="text-[#0B4F9F] font-bold">Chi tiết</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {orders.length === 0 && <p className="text-xs text-slate-500 py-4">Không có đơn phù hợp.</p>}
            </div>
          </div>
        )}

        {/* VÉ */}
        {tab === 'tickets' && (
          <div className={`${card} p-5 overflow-x-auto`}>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 border-b"><th className="py-2">Mã vé</th><th>Hành khách</th><th>Hành trình</th><th>Hiệu lực đến</th><th>Trạng thái</th><th /></tr>
              </thead>
              <tbody>
                {db.tickets.map((t) => (
                  <tr key={t.id} className="border-b border-slate-100">
                    <td className="py-2 font-bold">{t.ticketCode}</td>
                    <td>{t.passengerName}</td>
                    <td>{stationOf(t.originStationId)?.name} → {stationOf(t.destinationStationId)?.name}</td>
                    <td>{fmtTime(t.validUntil)}</td>
                    <td><AdminBadge tone={statusTone(t.status)}>{t.status}</AdminBadge>{t.scannedAt && <span className="ml-1"><AdminBadge tone="blue">Đã quét</AdminBadge></span>}</td>
                    <td className="space-x-2">
                      {t.status === 'ACTIVE' && <button onClick={() => setTicketStatus(t, 'CANCELLED')} className="text-rose-600 font-bold">Vô hiệu</button>}
                      {t.status === 'CANCELLED' && <button onClick={() => setTicketStatus(t, 'ACTIVE')} className="text-emerald-700 font-bold">Kích hoạt lại</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {db.tickets.length === 0 && <p className="text-xs text-slate-500 py-4">Chưa có vé.</p>}
          </div>
        )}

        {/* NHÀ GA */}
        {tab === 'stations' && (
          <div className={`${card} p-5 space-y-4`}>
            <div className="flex flex-wrap gap-2 justify-between">
              <input value={stationQuery} onChange={(e) => setStationQuery(e.target.value)} placeholder="Tìm nhà ga" className={`${inputCls} max-w-xs`} />
              <button onClick={() => setStationForm({ code: '', name: '', district: '', address: '', status: 'ACTIVE' })} className="px-3 py-1.5 rounded-lg bg-[#059669] text-white text-xs font-bold flex items-center gap-1.5">
                <Plus className="w-4 h-4" /> Thêm nhà ga
              </button>
            </div>
            <div className="overflow-x-auto"><table className="w-full text-xs">
              <thead><tr className="text-left text-slate-500 border-b"><th className="py-2">Mã</th><th>Tên ga</th><th>Quận</th><th>Trạng thái</th><th /></tr></thead>
              <tbody>
                {db.stations
                  .filter((s) => s.name.toLowerCase().includes(stationQuery.trim().toLowerCase()))
                  .map((s) => (
                    <tr key={s.id} className="border-b border-slate-100">
                      <td className="py-2 font-bold">{s.code}</td><td>{s.name}</td><td>{s.district}</td>
                      <td><AdminBadge tone={statusTone(s.status)}>{s.status === 'ACTIVE' ? 'Hoạt động' : 'Bảo trì'}</AdminBadge></td>
                      <td className="space-x-3">
                        <button onClick={() => setStationForm({ ...s })} className="text-[#0B4F9F] font-bold">Sửa</button>
                        <button onClick={() => toggleStation(s)} className="text-amber-700 font-bold">{s.status === 'ACTIVE' ? 'Đóng ga' : 'Mở lại'}</button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table></div>
          </div>
        )}

        {/* GIÁ VÉ & TUYẾN */}
        {tab === 'fares' && (
          <div className="grid lg:grid-cols-2 gap-5">
            <div className={`${card} p-5 space-y-3`}>
              <h3 className="font-bold text-sm">Các tuyến (giá cơ bản & theo ga)</h3>
              {db.metro_lines.map((l) => (
                <div key={l.id} className="border border-slate-200 rounded-xl p-3 space-y-2">
                  <div className="font-bold text-sm">{l.shortName}</div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <label>Giá cơ bản<NumInput min={1000} className={inputCls} value={l.baseFare} onCommit={(n) => updateLine(l.id, { baseFare: n })} onInvalid={(m) => notify('error', m)} /></label>
                    <label>Giá/ga<NumInput min={0} className={inputCls} value={l.farePerStation} onCommit={(n) => updateLine(l.id, { farePerStation: n })} onInvalid={(m) => notify('error', m)} /></label>
                    <label>Trạng thái
                      <select className={inputCls} value={l.status} onChange={(e) => updateLine(l.id, { status: e.target.value })}>
                        <option value="ACTIVE">Hoạt động</option><option value="MAINTENANCE">Bảo trì</option>
                      </select>
                    </label>
                  </div>
                </div>
              ))}
            </div>
            <div className={`${card} p-5 space-y-3`}>
              <h3 className="font-bold text-sm">Loại vé</h3>
              {db.ticket_types.map((t) => (
                <div key={t.id} className="border border-slate-200 rounded-xl p-3 space-y-2">
                  <div className="font-bold text-sm">{t.name}</div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label>Giá (đ)<NumInput min={1000} className={inputCls} value={t.basePrice} onCommit={(n) => updateType(t.id, { basePrice: n })} onInvalid={(m) => notify('error', m)} /></label>
                    <label className="flex items-end gap-2 pb-1.5">
                      <input type="checkbox" checked={t.active !== false} onChange={(e) => updateType(t.id, { active: e.target.checked })} /> Đang bán
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* KHUYẾN MÃI */}
        {tab === 'promos' && (
          <div className={`${card} p-5 space-y-4`}>
            <div className="flex justify-end">
              <button
                onClick={() => setPromoForm({ code: '', title: '', description: '', discountType: 'FIXED', discountValue: 10000, maxDiscountAmount: 10000, minOrderAmount: 0, active: true, validTo: '31/12/2027' })}
                className="px-3 py-1.5 rounded-lg bg-[#059669] text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Thêm mã
              </button>
            </div>
            <div className="overflow-x-auto"><table className="w-full text-xs">
              <thead><tr className="text-left text-slate-500 border-b"><th className="py-2">Mã</th><th>Tiêu đề</th><th>Giảm</th><th>Đơn tối thiểu</th><th>Trạng thái</th><th /></tr></thead>
              <tbody>
                {db.promotions.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100">
                    <td className="py-2 font-bold">{p.code}</td><td>{p.title}</td>
                    <td>{p.discountType === 'PERCENT' ? `${p.discountValue}% (tối đa ${fmtMoney(p.maxDiscountAmount)})` : fmtMoney(p.discountValue)}</td>
                    <td>{fmtMoney(p.minOrderAmount)}</td>
                    <td><AdminBadge tone={p.active ? 'green' : 'slate'}>{p.active ? 'Đang chạy' : 'Tạm dừng'}</AdminBadge></td>
                    <td className="space-x-3">
                      <button onClick={() => setPromoForm({ ...p })} className="text-[#0B4F9F] font-bold">Sửa</button>
                      <button onClick={() => setDb((prev) => ({ ...prev, promotions: prev.promotions.map((x) => (x.id === p.id ? { ...x, active: !x.active } : x)) }))} className="text-amber-700 font-bold">{p.active ? 'Tạm dừng' : 'Bật'}</button>
                      <button onClick={() => deletePromo(p)} className="text-rose-600 font-bold">Xóa</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>
        )}

        {/* KHÁCH HÀNG */}
        {tab === 'customers' && (
          <div className={`${card} p-5 space-y-4`}>
            <input value={customerQuery} onChange={(e) => setCustomerQuery(e.target.value)} placeholder="Tìm tên / email / SĐT" className={`${inputCls} max-w-xs`} />
            <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead><tr className="text-left text-slate-500 border-b"><th className="py-2">Họ tên</th><th>Email</th><th>SĐT</th><th>Trường</th><th>Đơn</th><th>Trạng thái</th><th /></tr></thead>
              <tbody>
                {db.users
                  .filter((u) => `${u.fullName} ${u.email} ${u.phone}`.toLowerCase().includes(customerQuery.trim().toLowerCase()))
                  .map((u) => (
                    <tr key={u.id} className="border-b border-slate-100">
                      <td className="py-2 font-bold">{u.fullName}</td><td>{u.email}</td><td>{u.phone}</td><td>{u.schoolName || '—'}</td>
                      <td>{db.orders.filter((o) => o.userId === u.id).length}</td>
                      <td><AdminBadge tone={u.active === false ? 'red' : 'green'}>{u.active === false ? 'Đã khóa' : 'Hoạt động'}</AdminBadge></td>
                      <td className="space-x-3">
                        <button onClick={() => toggleCustomer(u)} className="text-amber-700 font-bold">{u.active === false ? 'Mở khóa' : 'Khóa'}</button>
                        <button onClick={() => resetPassword(u)} className="text-[#0B4F9F] font-bold">Đặt lại MK</button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            </div>
          </div>
        )}

        {/* HỖ TRỢ */}
        {tab === 'support' && (
          <div className={`${card} p-5 space-y-3`}>
            {db.support_requests.length === 0 && <p className="text-xs text-slate-500">Chưa có yêu cầu hỗ trợ.</p>}
            {db.support_requests.map((r) => (
              <div key={r.id} className="border border-slate-200 rounded-xl p-3 text-xs flex justify-between gap-3">
                <div>
                  <div className="font-bold">{r.topic} — {r.fullName} ({r.contact})</div>
                  <p className="text-slate-600 mt-1">{r.message}</p>
                  <div className="text-slate-400 mt-1">{fmtTime(r.createdAt)}</div>
                </div>
                <button onClick={() => deleteSupport(r.id)} className="text-rose-600 font-bold shrink-0">Đã xử lý</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Chi tiết đơn */}
      {selectedOrder && (() => {
        const o = db.orders.find((x) => x.id === selectedOrder.id) || selectedOrder;
        const pay = db.payments.find((p) => p.orderId === o.id);
        return (
          <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4" onClick={() => setSelectedOrder(null)}>
            <div className="bg-white rounded-2xl p-6 w-full max-w-md space-y-2 text-sm" onClick={(e) => e.stopPropagation()}>
              <h3 className="font-extrabold">{o.orderCode}</h3>
              <div>Khách: <b>{userOf(o.userId)?.fullName}</b></div>
              <div>Vé: <b>{typeOf(o.ticketTypeId)?.name}</b> × {o.quantity}</div>
              <div>Hành trình: {stationOf(o.originStationId)?.name} → {stationOf(o.destinationStationId)?.name}</div>
              <div>Đơn giá: {fmtMoney(o.unitPrice)} • Giảm: {fmtMoney(o.discountAmount)} ({o.promoCode || 'không mã'})</div>
              <div>Thành tiền: <b>{fmtMoney(o.finalAmount)}</b></div>
              <div>Thanh toán: {pay ? `${pay.providerName} — ${pay.status}` : 'Chưa có'}</div>
              <div>Trạng thái: <AdminBadge tone={statusTone(o.status)}>{o.status}</AdminBadge></div>
              <div className="flex gap-2 pt-3">
                {o.status !== 'CANCELLED' && o.status !== 'REFUNDED' && (
                  <button onClick={() => cancelOrder(o, o.status === 'PAID')} className="px-3 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold">
                    {o.status === 'PAID' ? 'Hoàn tiền & hủy' : 'Hủy đơn'}
                  </button>
                )}
                <button onClick={() => setSelectedOrder(null)} className="px-3 py-2 rounded-lg bg-slate-100 text-xs font-bold">Đóng</button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Form nhà ga */}
      {stationForm && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={saveStation} className="bg-white rounded-2xl p-6 w-full max-w-md space-y-3 text-sm">
            <h3 className="font-extrabold">{stationForm.id ? 'Sửa nhà ga' : 'Thêm nhà ga'}</h3>
            {[['code', 'Mã ga'], ['name', 'Tên ga'], ['district', 'Quận/Huyện'], ['address', 'Địa chỉ']].map(([k, l]) => (
              <label key={k} className="block text-xs">{l}<input className={inputCls} value={stationForm[k] || ''} onChange={(e) => setStationForm({ ...stationForm, [k]: e.target.value })} /></label>
            ))}
            <div className="flex gap-2 justify-end pt-2">
              <button type="button" onClick={() => setStationForm(null)} className="px-3 py-2 rounded-lg bg-slate-100 text-xs font-bold">Hủy</button>
              <button className="px-3 py-2 rounded-lg bg-[#0B4F9F] text-white text-xs font-bold flex items-center gap-1.5"><Save className="w-4 h-4" /> Lưu</button>
            </div>
          </form>
        </div>
      )}

      {/* Form khuyến mãi */}
      {promoForm && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={savePromo} className="bg-white rounded-2xl p-6 w-full max-w-md space-y-3 text-sm">
            <h3 className="font-extrabold">{promoForm.id ? 'Sửa khuyến mãi' : 'Thêm khuyến mãi'}</h3>
            {[['code', 'Mã', 'text'], ['title', 'Tiêu đề', 'text'], ['description', 'Mô tả', 'text'], ['discountValue', 'Giá trị giảm (đ hoặc %)', 'number'], ['maxDiscountAmount', 'Giảm tối đa (đ)', 'number'], ['minOrderAmount', 'Đơn tối thiểu (đ)', 'number'], ['validTo', 'Hạn dùng (dd/mm/yyyy)', 'text']].map(([k, l, t]) => (
              <label key={k} className="block text-xs">{l}<input type={t} className={inputCls} value={promoForm[k] ?? ''} onChange={(e) => setPromoForm({ ...promoForm, [k]: e.target.value })} /></label>
            ))}
            <label className="block text-xs">Loại giảm
              <select className={inputCls} value={promoForm.discountType} onChange={(e) => setPromoForm({ ...promoForm, discountType: e.target.value })}>
                <option value="FIXED">Số tiền cố định</option><option value="PERCENT">Phần trăm</option>
              </select>
            </label>
            <div className="flex gap-2 justify-end pt-2">
              <button type="button" onClick={() => setPromoForm(null)} className="px-3 py-2 rounded-lg bg-slate-100 text-xs font-bold">Hủy</button>
              <button className="px-3 py-2 rounded-lg bg-[#0B4F9F] text-white text-xs font-bold">Lưu</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function App({ mode } = {}) {
  const isAdminSite =
    mode === 'admin' ||
    (typeof window !== 'undefined' &&
      (/^\/admin(\/|$)/.test(window.location.pathname) || window.location.search.includes('admin')));
  const [db, setDb] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      // Bỏ qua lỗi storage
    }
    return INITIAL_DB;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (e) {
      // Bỏ qua lỗi storage
    }
  }, [db]);

  const pageFromHash = () => {
    if (typeof window === 'undefined') return 'home';
    const h = window.location.hash.replace(/^#\/?/, '').split('?')[0];
    return h || 'home';
  };
  const [routeState, setRouteState] = useState(() => ({ page: pageFromHash(), params: {} }));

  // Nút Back/Forward của trình duyệt: đọc lại trang từ địa chỉ (#/trang)
  useEffect(() => {
    const onPop = () => setRouteState({ page: pageFromHash(), params: {} });
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pushRoute = (page, replace = false) => {
    const target = `#/${page === 'home' ? '' : page}`;
    if (window.location.hash === target || (page === 'home' && !window.location.hash)) return;
    try {
      if (replace) window.history.replaceState(null, '', target || '#/');
      else window.history.pushState(null, '', target || '#/');
    } catch (e) {
      // Bỏ qua lỗi history
    }
  };
  const [currentUserId, setCurrentUserId] = useState(() => {
    const savedId = localStorage.getItem('METRO_QC_CUSTOMER_USER_ID');
    return savedId ? Number(savedId) : null;
  });
  const [pageLoading, setPageLoading] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [confirmModal, setConfirmModal] = useState(null);

  const currentUser = useMemo(
    () => db.users.find((u) => u.id === currentUserId) || null,
    [db.users, currentUserId]
  );

  useEffect(() => {
    const protectedPages = ['booking', 'payment', 'tickets', 'history', 'profile'];
    if (protectedPages.includes(routeState.page) && !currentUser) {
      setRouteState({ page: 'login', params: { redirectTo: routeState.page, redirectParams: {} } });
      pushRoute('login', true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeState.page, currentUser]);

  // Tài khoản bị admin khóa: tự đăng xuất ngay cả khi đang đăng nhập sẵn
  useEffect(() => {
    if (currentUser && currentUser.active === false) {
      setCurrentUserId(null);
      localStorage.removeItem('METRO_QC_CUSTOMER_USER_ID');
      setRouteState({ page: 'login', params: {} });
      pushRoute('login', true);
      showToast('error', 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ hotline 1900 6886.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  const showToast = (type, message) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const navigate = (page, params = {}) => {
    const protectedPages = ['booking', 'payment', 'tickets', 'history', 'profile'];
    if (protectedPages.includes(page) && !currentUser) {
      showToast('warning', 'Vui lòng đăng nhập tài khoản hành khách để tiếp tục.');
      setRouteState({ page: 'login', params: { redirectTo: page, redirectParams: params } });
      pushRoute('login');
      setMobileMenuOpen(false);
      setUserDropdownOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setPageLoading(true);
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
    setTimeout(() => {
      setRouteState({ page, params });
      pushRoute(page);
      setPageLoading(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 200);
  };

  const handleLoginSuccess = (user, redirectInfo) => {
    setCurrentUserId(user.id);
    localStorage.setItem('METRO_QC_CUSTOMER_USER_ID', String(user.id));
    showToast('success', `Chào mừng ${user.fullName} đăng nhập thành công!`);
    if (redirectInfo?.redirectTo) {
      navigate(redirectInfo.redirectTo, redirectInfo.redirectParams || {});
    } else {
      navigate('home');
    }
  };

  const handleLogout = () => {
    setConfirmModal({
      title: 'Xác nhận đăng xuất',
      message: 'Bạn có chắc chắn muốn đăng xuất khỏi tài khoản hành khách METRO QUÝ CÔNG?',
      confirmText: 'Đăng xuất',
      variant: 'danger',
      onConfirm: () => {
        setCurrentUserId(null);
        localStorage.removeItem('METRO_QC_CUSTOMER_USER_ID');
        showToast('info', 'Bạn đã đăng xuất an toàn khỏi hệ thống.');
        navigate('home');
      }
    });
  };

  const addChatMessage = (sender, content) => {
    setDb((prev) => ({
      ...prev,
      chat_messages: [
        ...prev.chat_messages,
        { id: Date.now() + Math.random(), sender, content, timestamp: new Date().toISOString() }
      ]
    }));
  };

  // ==========================================================================
  // CÁC TRANG GIAO DIỆN KHÁCH HÀNG (14 TRANG + TRANG 404)
  // ==========================================================================

  // --- TRANG 1: TRANG CHỦ ---
  function HomePage() {
    const [quickOrigin, setQuickOrigin] = useState(11);
    const [quickDest, setQuickDest] = useState(9);

    return (
      <div className="space-y-12 pb-12">
        <section className="relative overflow-hidden bg-gradient-to-br from-[#0B4F9F] via-[#0B5EB8] to-[#059669] text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 relative z-10">
            <div className="grid lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-md px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide">
                  <Zap className="w-4 h-4 text-emerald-300" />
                  HỆ THỐNG ĐƯỜNG SẮT ĐÔ THỊ THÔNG MINH THỦ ĐÔ
                </div>
                <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight">
                  Kết Nối Nhịp Sống Xanh Cùng{' '}
                  <span className="text-emerald-300">METRO QUÝ CÔNG</span>
                </h1>
                <p className="text-blue-100 text-base sm:text-lg max-w-2xl leading-relaxed">
                  Di chuyển nhanh chóng, đúng giờ, không ùn tắc với 3 tuyến đường sắt đô thị hiện đại, 22 nhà ga thông minh và hệ thống vé điện tử QR tiện lợi.
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    onClick={() => navigate('booking')}
                    className="px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm shadow-lg flex items-center gap-2 transition"
                  >
                    <Ticket className="w-5 h-5" />
                    Mua vé điện tử QR ngay
                  </button>
                  <button
                    onClick={() => navigate('routes')}
                    className="px-6 py-3.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur text-white font-semibold text-sm border border-white/25 flex items-center gap-2 transition"
                  >
                    <Compass className="w-5 h-5" />
                    Tra cứu tuyến & giá vé
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="bg-white text-slate-800 rounded-2xl p-6 shadow-2xl border border-white/20">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-bold text-lg text-[#0B4F9F] flex items-center gap-2">
                      <Search className="w-5 h-5 text-[#059669]" />
                      Tra cứu hành trình nhanh
                    </h2>
                    <span className="text-xs font-semibold bg-emerald-50 text-[#059669] px-2.5 py-1 rounded-full">
                      3 Tuyến hoạt động
                    </span>
                  </div>

                  <div className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                        Ga xuất phát
                      </label>
                      <select
                        value={quickOrigin}
                        onChange={(e) => setQuickOrigin(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium focus:outline-none focus:border-[#0B4F9F]"
                      >
                        {db.stations.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.district})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex justify-center -my-1">
                      <button
                        type="button"
                        onClick={() => {
                          const tmp = quickOrigin;
                          setQuickOrigin(quickDest);
                          setQuickDest(tmp);
                        }}
                        className="p-2 rounded-full bg-slate-100 hover:bg-blue-100 text-[#0B4F9F] transition"
                        title="Đổi chiều ga đi / ga đến"
                      >
                        <ArrowRightLeft className="w-4 h-4" />
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                        Ga đích đến
                      </label>
                      <select
                        value={quickDest}
                        onChange={(e) => setQuickDest(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium focus:outline-none focus:border-[#0B4F9F]"
                      >
                        {db.stations.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.district})
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      onClick={() =>
                        navigate('routes', { originId: quickOrigin, destinationId: quickDest })
                      }
                      className="w-full py-3 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition mt-2"
                    >
                      Tìm lộ trình & Tính giá vé
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#059669]">
                Mạng lưới vận hành thời gian thực
              </span>
              <h2 className="text-2xl font-extrabold text-slate-900 mt-1">
                Các Tuyến Metro Quý Công
              </h2>
            </div>
            <button
              onClick={() => navigate('stations')}
              className="text-sm font-semibold text-[#0B4F9F] hover:underline flex items-center gap-1"
            >
              Xem toàn bộ 22 nhà ga <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {db.metro_lines.map((line) => {
              const count = db.line_stations.filter((ls) => ls.lineId === line.id).length;
              return (
                <div
                  key={line.id}
                  className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span
                        style={{ backgroundColor: line.colorHex }}
                        className="text-white font-extrabold text-xs px-3 py-1 rounded-full"
                      >
                        {line.code}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        Đang vận hành
                      </span>
                    </div>
                    <h3 className="font-bold text-lg text-slate-900 mb-2">{line.name}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed mb-4">
                      {line.description}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span>Giờ hoạt động:</span>
                      <strong className="text-slate-900">{line.operatingHours}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Tần suất giãn cách:</span>
                      <strong className="text-slate-900">{line.frequencyMinutes} phút/chuyến</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Số nhà ga:</span>
                      <strong className="text-slate-900">{count} nhà ga</strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-r from-blue-50 to-emerald-50 rounded-3xl p-8 border border-blue-100">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Ưu Đãi Vé Điện Tử Nổi Bật
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Áp dụng trực tiếp mã giảm giá khi đặt vé trên hệ thống Metro Quý Công
                </p>
              </div>
              <button
                onClick={() => navigate('promotions')}
                className="px-4 py-2.5 rounded-xl bg-white text-[#0B4F9F] font-semibold text-sm border border-blue-200 hover:bg-blue-50 transition"
              >
                Xem tất cả khuyến mãi
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {db.promotions.map((promo) => (
                <div
                  key={promo.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <span className="inline-block font-mono text-xs font-bold bg-emerald-100 text-[#059669] px-2.5 py-1 rounded-lg mb-2">
                      {promo.code}
                    </span>
                    <h3 className="font-bold text-slate-900 text-sm mb-1.5">{promo.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{promo.description}</p>
                  </div>
                  <button
                    onClick={() => navigate('booking', { promoCode: promo.code })}
                    className="mt-4 w-full py-2 rounded-xl bg-blue-50 hover:bg-[#0B4F9F] text-[#0B4F9F] hover:text-white font-semibold text-xs transition"
                  >
                    Dùng mã đặt vé
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    );
  }

  // --- TRANG 2: GIỚI THIỆU METRO ---
  function AboutPage() {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        <div className="bg-gradient-to-r from-[#0B4F9F] to-[#059669] rounded-3xl p-8 sm:p-12 text-white">
          <span className="text-xs font-bold uppercase tracking-widest bg-white/20 px-3 py-1 rounded-full">
            Về chúng tôi
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold mt-4">
            METRO QUÝ CÔNG – Kiến Tạo Giao Thông Đô Thị Văn Minh
          </h1>
          <p className="mt-4 text-blue-100 max-w-3xl leading-relaxed">
            Lấy cảm hứng từ hệ thống đường sắt đô thị Hà Nội hiện đại, METRO QUÝ CÔNG hướng tới trải nghiệm di chuyển xanh, an toàn tuyệt đối, không khí thải và số hóa 100% quy trình đặt vé bằng mã QR động.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { icon: Train, label: 'Tuyến vận hành', value: '03 Tuyến', sub: '32,3 km đường ray tiêu chuẩn' },
            { icon: Building2, label: 'Nhà ga thông minh', value: '22 Nhà ga', sub: '02 ga trung chuyển liên tuyến' },
            { icon: Clock, label: 'Tỷ lệ đúng giờ', value: '99,6%', sub: 'Giãn cách 6 phút giờ cao điểm' },
            { icon: ShieldCheck, label: 'Tiêu chuẩn an toàn', value: 'SIL-4', sub: 'Điều khiển tàu tự động CBTC' }
          ].map((stat, idx) => (
            <div key={idx} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#0B4F9F] flex items-center justify-center mb-4">
                <stat.icon className="w-6 h-6" />
              </div>
              <div className="text-2xl font-extrabold text-slate-900">{stat.value}</div>
              <div className="font-semibold text-sm text-slate-700 mt-1">{stat.label}</div>
              <div className="text-xs text-slate-500 mt-1">{stat.sub}</div>
            </div>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-8 items-center bg-white rounded-3xl p-8 border border-slate-200">
          <div className="space-y-4">
            <h2 className="text-2xl font-bold text-slate-900">
              Công nghệ vé điện tử QR & Kết nối đa phương thức
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Hành khách không cần xếp hàng mua thẻ cứng tại quầy. Chỉ với vài thao tác trên website METRO QUÝ CÔNG, bạn có thể tra cứu tuyến đường, nhận gợi ý trung chuyển tối ưu giữa Tuyến 2A, Tuyến 3 và Tuyến 1, thanh toán trực tuyến và quét mã QR trực tiếp tại cổng soát vé tự động.
            </p>
            <ul className="space-y-2.5 text-sm text-slate-700">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0" />
                100% nhà ga trang bị thang máy, lối đi ưu tiên cho người khuyết tật & xe nôi.
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0" />
                Kết nối đồng bộ với mạng lưới xe buýt nhanh BRT và xe đạp công cộng.
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0" />
                Chính sách giảm 50% vé tháng dành cho Học sinh – Sinh viên.
              </li>
            </ul>
          </div>
          <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-900">Các nút giao trung chuyển chiến lược</h3>
            <div className="p-4 bg-white rounded-xl border border-blue-200">
              <div className="font-bold text-[#0B4F9F] text-sm">1. Ga Trung Chuyển Cát Linh</div>
              <p className="text-xs text-slate-600 mt-1">
                Kết nối trực tiếp <strong>Tuyến 2A (Cát Linh – Yên Nghĩa)</strong> và{' '}
                <strong>Tuyến 3 (Nhổn – Ga Hà Nội)</strong> cùng tuyến xe buýt nhanh BRT 01.
              </p>
            </div>
            <div className="p-4 bg-white rounded-xl border border-emerald-200">
              <div className="font-bold text-[#059669] text-sm">2. Ga Trung Chuyển Hà Nội</div>
              <p className="text-xs text-slate-600 mt-1">
                Kết nối ngầm <strong>Tuyến 3</strong>, <strong>Tuyến 1 (Hồ Hoàn Kiếm – Giáp Bát)</strong> và Ga Đường sắt Quốc gia Hà Nội.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- TRANG 3: TRA CỨU TUYẾN ĐƯỜNG ---
  function RouteSearchPage() {
    const [originId, setOriginId] = useState(routeState.params?.originId || 11);
    const [destinationId, setDestinationId] = useState(routeState.params?.destinationId || 9);

    const route = useMemo(
      () => findMetroRoute(originId, destinationId, db),
      [originId, destinationId, db]
    );

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Tra Cứu Tuyến Đường & Giá Vé
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Chọn ga xuất phát và ga đích đến để xem chi tiết lộ trình, ga trung chuyển, thời gian và giá vé.
          </p>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
          <div className="grid md:grid-cols-11 gap-4 items-end">
            <div className="md:col-span-5">
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                Ga đi (Xuất phát)
              </label>
              <select
                value={originId}
                onChange={(e) => setOriginId(Number(e.target.value))}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:border-[#0B4F9F]"
              >
                {db.stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} - {s.name} ({s.district})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-1 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  const t = originId;
                  setOriginId(destinationId);
                  setDestinationId(t);
                }}
                className="p-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#0B4F9F] transition"
                title="Đảo chiều ga"
              >
                <ArrowRightLeft className="w-5 h-5" />
              </button>
            </div>

            <div className="md:col-span-5">
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                Ga đến (Đích đến)
              </label>
              <select
                value={destinationId}
                onChange={(e) => setDestinationId(Number(e.target.value))}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:border-[#0B4F9F]"
              >
                {db.stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} - {s.name} ({s.district})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 font-medium">Gợi ý nhanh:</span>
            {[
              { label: 'Cát Linh ➔ Yên Nghĩa (Tuyến 2A)', o: 1, d: 10 },
              { label: 'Nhổn ➔ Ga Hà Nội (Tuyến 3)', o: 11, d: 19 },
              { label: 'Nhổn ➔ Hà Đông (Trung chuyển Cát Linh)', o: 11, d: 9 },
              { label: 'Hồ Hoàn Kiếm ➔ Giáp Bát (Tuyến 1)', o: 20, d: 22 }
            ].map((item, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setOriginId(item.o);
                  setDestinationId(item.d);
                }}
                className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-[#0B4F9F] font-medium transition"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {originId === destinationId ? (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-amber-800 flex items-center gap-3">
            <AlertTriangle className="w-6 h-6 shrink-0" />
            <span className="text-sm font-medium">
              Ga xuất phát và ga đích đến đang trùng nhau. Vui lòng chọn hai nhà ga khác nhau.
            </span>
          </div>
        ) : route ? (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl p-5 border border-slate-200">
                <div className="text-xs text-slate-500 font-semibold uppercase">Hình thức di chuyển</div>
                <div className="text-lg font-extrabold text-slate-900 mt-1">
                  {route.isTransfer ? 'Trung chuyển 1 lần' : 'Đi thẳng 1 tuyến'}
                </div>
                <div className="text-xs text-[#059669] font-medium mt-1">
                  {route.isTransfer ? `Đổi tàu tại ${route.transferStation.name}` : 'Không cần đổi tàu'}
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200">
                <div className="text-xs text-slate-500 font-semibold uppercase">Số ga & Quãng đường</div>
                <div className="text-lg font-extrabold text-slate-900 mt-1">
                  {route.stopsCount} ga ({route.distanceKm} km)
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {route.intermediateStations.length} ga trung gian
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200">
                <div className="text-xs text-slate-500 font-semibold uppercase">Thời gian dự kiến</div>
                <div className="text-lg font-extrabold text-[#0B4F9F] mt-1">
                  ~ {route.estimatedMinutes} phút
                </div>
                <div className="text-xs text-slate-500 mt-1">Chưa bao gồm thời gian chờ tàu</div>
              </div>

              <div className="bg-gradient-to-br from-[#0B4F9F] to-[#059669] text-white rounded-2xl p-5 shadow-md">
                <div className="text-xs text-blue-100 font-semibold uppercase">Giá vé lượt</div>
                <div className="text-2xl font-extrabold mt-1">{formatCurrency(route.singleFare)}</div>
                <button
                  onClick={() =>
                    navigate('booking', {
                      originId: route.origin.id,
                      destinationId: route.destination.id,
                      ticketTypeId: 1
                    })
                  }
                  className="mt-2.5 w-full py-2 rounded-xl bg-white text-[#0B4F9F] font-bold text-xs hover:bg-blue-50 transition"
                >
                  Đặt vé tuyến này ngay
                </button>
              </div>
            </div>

            {route.intermediateStations.length > 0 && (
              <div className="bg-white rounded-2xl p-5 border border-slate-200">
                <div className="text-xs font-bold uppercase text-slate-500 mb-2.5">
                  Các ga trung gian đi qua ({route.intermediateStations.length} ga):
                </div>
                <div className="flex flex-wrap gap-2">
                  {route.intermediateStations.map((st) => (
                    <span
                      key={st.id}
                      className={`text-xs px-3 py-1.5 rounded-lg font-medium border ${
                        route.transferStation?.id === st.id
                          ? 'bg-amber-50 border-amber-300 text-amber-800 font-bold'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      {st.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <RouteDiagram route={route} />
          </div>
        ) : null}
      </div>
    );
  }

  // --- TRANG 4: DANH SÁCH NHÀ GA ---
  function StationsPage() {
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedLineId, setSelectedLineId] = useState('ALL');

    const filteredStations = useMemo(() => {
      return db.stations.filter((st) => {
        const matchesSearch =
          st.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          st.district.toLowerCase().includes(searchTerm.toLowerCase()) ||
          st.code.toLowerCase().includes(searchTerm.toLowerCase());

        if (!matchesSearch) return false;
        if (selectedLineId === 'ALL') return true;
        return db.line_stations.some(
          (ls) => ls.stationId === st.id && ls.lineId === Number(selectedLineId)
        );
      });
    }, [searchTerm, selectedLineId, db]);

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Hệ Thống 22 Nhà Ga Metro Quý Công
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tra cứu địa chỉ, tuyến kết nối và các tiện ích công cộng tại từng nhà ga.
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo tên ga, quận/huyện hoặc mã ga (VD: Cát Linh, Cầu Giấy)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0B4F9F]"
            />
          </div>
          <select
            value={selectedLineId}
            onChange={(e) => setSelectedLineId(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:border-[#0B4F9F]"
          >
            <option value="ALL">Tất cả các tuyến (22 ga)</option>
            {db.metro_lines.map((l) => (
              <option key={l.id} value={l.id}>
                {l.code} - {l.shortName}
              </option>
            ))}
          </select>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredStations.map((st) => {
            const stationLines = db.line_stations
              .filter((ls) => ls.stationId === st.id)
              .map((ls) => db.metro_lines.find((l) => l.id === ls.lineId));

            return (
              <div
                key={st.id}
                className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md">
                      {st.code}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {st.isInterchange && (
                        <span className="text-[11px] font-bold bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full">
                          Ga trung chuyển
                        </span>
                      )}
                      {stationLines.map(
                        (line) =>
                          line && (
                            <span
                              key={line.id}
                              style={{ backgroundColor: line.colorHex }}
                              className="text-[11px] font-bold text-white px-2.5 py-0.5 rounded-full"
                            >
                              {line.code}
                            </span>
                          )
                      )}
                    </div>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900">{st.name}</h3>
                  <p className="text-xs text-slate-500 flex items-start gap-1.5 mt-1">
                    <MapPin className="w-4 h-4 text-[#0B4F9F] shrink-0 mt-0.5" />
                    <span>
                      {st.address} • <strong>Quận {st.district}</strong>
                    </span>
                  </p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {st.facilities.map((fac, i) => (
                      <span
                        key={i}
                        className="text-[11px] bg-blue-50 text-[#0B4F9F] px-2.5 py-1 rounded-md font-medium"
                      >
                        {fac}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 flex gap-2">
                  <button
                    onClick={() => navigate('routes', { originId: st.id, destinationId: st.id === 1 ? 10 : 1 })}
                    className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition"
                  >
                    Tra cứu từ ga này
                  </button>
                  <button
                    onClick={() => navigate('booking', { originId: st.id })}
                    className="flex-1 py-2 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-semibold text-xs transition"
                  >
                    Đặt vé từ ga này
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // --- TRANG 5: BẢNG GIÁ VÉ ---
  function FaresPage() {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-wider text-[#059669]">
            Chính sách giá vé minh bạch
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 mt-1">
            Bảng Giá Vé Metro Quý Công
          </h1>
          <p className="text-sm text-slate-600 mt-2">
            Đa dạng lựa chọn từ vé lượt linh hoạt đến vé ngày, vé tháng và ưu đãi 50% dành cho Học sinh – Sinh viên.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {db.ticket_types.map((tt) => (
            <div
              key={tt.id}
              className={`bg-white rounded-3xl p-6 border shadow-sm flex flex-col justify-between relative ${
                tt.code === 'DAY' ? 'border-[#0B4F9F] ring-2 ring-[#0B4F9F]/20' : 'border-slate-200'
              }`}
            >
              <div>
                {tt.badgeText && (
                  <span
                    className={`inline-block text-xs font-bold px-3 py-1 rounded-full mb-4 ${
                      tt.code === 'STUDENT'
                        ? 'bg-emerald-100 text-[#059669]'
                        : 'bg-blue-100 text-[#0B4F9F]'
                    }`}
                  >
                    {tt.badgeText}
                  </span>
                )}
                <h3 className="text-xl font-bold text-slate-900">{tt.name}</h3>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-[#0B4F9F]">
                    {tt.code === 'SINGLE' ? 'Từ 10.000đ' : formatCurrency(tt.basePrice)}
                  </span>
                  <span className="text-xs text-slate-500">
                    /{tt.code === 'SINGLE' ? 'từ/lượt' : tt.validityHours === 24 ? '24 giờ' : '30 ngày'}
                  </span>
                </div>
                <p className="text-sm text-slate-600 mt-4 leading-relaxed">{tt.description}</p>
              </div>

              <button
                onClick={() => navigate('booking', { ticketTypeId: tt.id })}
                className="mt-6 w-full py-3 rounded-xl bg-gradient-to-r from-[#0B4F9F] to-[#059669] hover:opacity-95 text-white font-bold text-sm shadow-sm transition"
              >
                Chọn mua loại vé này
              </button>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-3">
          <h3 className="font-bold text-slate-900">Quy định tính giá vé lượt & Miễn giảm</h3>
          <ul className="text-sm text-slate-600 space-y-2 list-disc pl-5">
            <li>
              <strong>Vé lượt tiêu chuẩn:</strong> Giá = 8.000đ + 2.000đ × số ga di chuyển (ví dụ Ga 01 → Ga 02 = 10.000đ).
            </li>
            <li>
              <strong>Trẻ em dưới 6 tuổi, người cao tuổi trên 60 tuổi và người khuyết tật:</strong> Được miễn phí vé khi xuất trình giấy tờ hợp lệ tại quầy hỗ trợ nhà ga.
            </li>
            <li>
              <strong>Vé tháng ưu tiên HSSV:</strong> Áp dụng cho học sinh phổ thông, sinh viên đại học/cao đẳng chính quy khi nhập mã thẻ HSSV hợp lệ.
            </li>
          </ul>
        </div>
      </div>
    );
  }

  // --- TRANG 6: ĐĂNG KÝ ---
  function RegisterPage() {
    const [form, setForm] = useState({
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: ''
    });
    const [isStudent, setIsStudent] = useState(false);
    const [schoolSelect, setSchoolSelect] = useState('');
    const [customSchool, setCustomSchool] = useState('');
    const [studentCode, setStudentCode] = useState('');
    const [cardImage, setCardImage] = useState('');

    const handleSubmit = (e) => {
      e.preventDefault();
      if (!form.fullName.trim()) {
        showToast('error', 'Vui lòng nhập họ và tên.');
        return;
      }
      if (!PHONE_REGEX.test(form.phone.trim())) {
        showToast('error', 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0.');
        return;
      }
      if (form.password.length < 8) {
        showToast('error', 'Mật khẩu phải có ít nhất 8 ký tự.');
        return;
      }
      if (form.password !== form.confirmPassword) {
        showToast('error', 'Mật khẩu xác nhận không khớp.');
        return;
      }

      const resolvedSchool =
        schoolSelect === '__OTHER__' ? customSchool.trim() : schoolSelect.trim();

      if (isStudent) {
        if (!resolvedSchool) {
          showToast('error', 'Vui lòng chọn hoặc nhập tên trường của bạn.');
          return;
        }
        if (!studentCode.trim()) {
          showToast('error', 'Vui lòng nhập Mã số sinh viên / Mã thẻ học sinh.');
          return;
        }
        if (!cardImage) {
          showToast('error', 'Vui lòng tải lên ảnh thẻ sinh viên / học sinh để xác thực.');
          return;
        }
      }

      const emailExists = db.users.some(
        (u) => u.email.toLowerCase() === form.email.trim().toLowerCase()
      );
      if (emailExists) {
        showToast('error', 'Email này đã được đăng ký tài khoản Metro Quý Công.');
        return;
      }

      const phoneExists = db.users.some((u) => u.phone.trim() === form.phone.trim());
      if (phoneExists) {
        showToast('error', 'Số điện thoại này đã được sử dụng cho tài khoản khác.');
        return;
      }

      const newUser = {
        id: db.users.length + 1,
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        passwordHash: form.password,
        isStudent,
        schoolName: isStudent ? resolvedSchool : '',
        studentCode: isStudent ? studentCode.trim().toUpperCase() : '',
        studentCardImage: isStudent ? cardImage : '',
        active: true,
        createdAt: new Date().toISOString()
      };

      setDb((prev) => ({
        ...prev,
        users: [...prev.users, newUser]
      }));

      handleLoginSuccess(newUser, routeState.params);
    };

    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-lg">
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-[#059669] flex items-center justify-center mx-auto mb-3">
              <UserPlus className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">Đăng Ký Tài Khoản</h1>
            <p className="text-sm text-slate-500 mt-1">
              Tạo tài khoản hành khách METRO QUÝ CÔNG để đặt và quản lý vé điện tử QR
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Họ và tên *
              </label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Nguyễn Văn A"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0B4F9F]"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="ten@email.com"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0B4F9F]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Số điện thoại *
                </label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="09xxxxxxxx"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0B4F9F]"
                />
              </div>
            </div>

            <div className="pt-1">
              <label className="flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 hover:border-emerald-300 bg-slate-50 cursor-pointer transition">
                <input
                  type="checkbox"
                  checked={isStudent}
                  onChange={(e) => setIsStudent(e.target.checked)}
                  className="w-4 h-4 accent-[#059669] rounded"
                />
                <div className="flex-1">
                  <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-[#059669]" />
                    Tôi là Học sinh – Sinh viên
                  </div>
                  <div className="text-xs text-slate-500">
                    Xác thực thẻ HSSV ngay để hưởng ưu đãi giảm 50% Vé Tháng Ưu Tiên
                  </div>
                </div>
              </label>
            </div>

            {isStudent && (
              <StudentVerificationFields
                schoolSelect={schoolSelect}
                setSchoolSelect={setSchoolSelect}
                customSchool={customSchool}
                setCustomSchool={setCustomSchool}
                studentCode={studentCode}
                setStudentCode={setStudentCode}
                cardImage={cardImage}
                setCardImage={setCardImage}
                onToast={showToast}
              />
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Mật khẩu *
                </label>
                <input
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Tối thiểu 8 ký tự"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0B4F9F]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Xác nhận mật khẩu *
                </label>
                <input
                  type="password"
                  required
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  placeholder="Nhập lại mật khẩu"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0B4F9F]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition mt-2"
            >
              Hoàn tất đăng ký
            </button>
          </form>

          <p className="text-center text-sm text-slate-600 mt-6">
            Đã có tài khoản?{' '}
            <button
              onClick={() => navigate('login', routeState.params)}
              className="text-[#0B4F9F] font-bold hover:underline"
            >
              Đăng nhập ngay
            </button>
          </p>
        </div>
      </div>
    );
  }

  // --- TRANG 7: ĐĂNG NHẬP ---
  function LoginPage() {
    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');

    const handleSubmit = (e) => {
      e.preventDefault();
      const user = db.users.find(
        (u) =>
          (u.email.toLowerCase() === identifier.trim().toLowerCase() ||
            u.phone === identifier.trim()) &&
          u.passwordHash === password
      );

      if (!user) {
        showToast('error', 'Email/Số điện thoại hoặc mật khẩu không chính xác.');
        return;
      }
      if (user.active === false) {
        showToast('error', 'Tài khoản đã bị khóa. Vui lòng liên hệ hotline 1900 6886.');
        return;
      }

      handleLoginSuccess(user, routeState.params);
    };

    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-lg">
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-2xl bg-blue-100 text-[#0B4F9F] flex items-center justify-center mx-auto mb-3">
              <LogIn className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">Đăng Nhập</h1>
            <p className="text-sm text-slate-500 mt-1">
              Truy cập hệ thống đặt vé điện tử METRO QUÝ CÔNG
            </p>
          </div>

          <div className="mb-6 p-3.5 rounded-2xl bg-blue-50/80 border border-blue-100 space-y-2">
            <div className="text-xs font-bold text-[#0B4F9F] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Trải nghiệm nhanh với tài khoản mẫu (1-click):
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setIdentifier('khachhang@metroquycong.vn');
                  setPassword('12345678');
                }}
                className="px-3 py-2 rounded-xl bg-white hover:bg-blue-100 text-xs font-semibold text-slate-700 border border-blue-200 transition text-left"
              >
                <div className="font-bold text-[#0B4F9F]">Khách hàng</div>
                <div className="text-[11px] text-slate-500 truncate">Nguyễn Văn An</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIdentifier('sinhvien@metroquycong.vn');
                  setPassword('12345678');
                }}
                className="px-3 py-2 rounded-xl bg-white hover:bg-emerald-50 text-xs font-semibold text-slate-700 border border-emerald-200 transition text-left"
              >
                <div className="font-bold text-[#059669]">Sinh viên HSSV</div>
                <div className="text-[11px] text-slate-500 truncate">Trần Minh Châu</div>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Email hoặc Số điện thoại
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="khachhang@metroquycong.vn"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0B4F9F]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Mật khẩu
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0B4F9F]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-bold text-sm shadow-md transition"
            >
              Đăng nhập hệ thống
            </button>
          </form>

          <p className="text-center text-sm text-slate-600 mt-6">
            Chưa có tài khoản hành khách?{' '}
            <button
              onClick={() => navigate('register', routeState.params)}
              className="text-[#059669] font-bold hover:underline"
            >
              Đăng ký mới
            </button>
          </p>
        </div>
      </div>
    );
  }

  // --- TRANG 8: MUA VÉ ---
  function BookingPage() {
    const [ticketTypeId, setTicketTypeId] = useState(routeState.params?.ticketTypeId || 1);
    const [originId, setOriginId] = useState(routeState.params?.originId || 1);
    const [destinationId, setDestinationId] = useState(routeState.params?.destinationId || 9);
    const [quantity, setQuantity] = useState(1);

    const initialSchoolIsPreset = HANOI_SCHOOLS.includes(currentUser?.schoolName || '');
    const [schoolSelect, setSchoolSelect] = useState(
      currentUser?.schoolName
        ? initialSchoolIsPreset
          ? currentUser.schoolName
          : '__OTHER__'
        : ''
    );
    const [customSchool, setCustomSchool] = useState(
      currentUser?.schoolName && !initialSchoolIsPreset ? currentUser.schoolName : ''
    );
    const [studentCodeInput, setStudentCodeInput] = useState(currentUser?.studentCode || '');
    const [studentCardImage, setStudentCardImage] = useState(currentUser?.studentCardImage || '');

    const [promoInput, setPromoInput] = useState(routeState.params?.promoCode || '');
    const [appliedPromo, setAppliedPromo] = useState(null);
    const [note, setNote] = useState('');

    const selectedTicketType = useMemo(
      () => db.ticket_types.find((t) => t.id === Number(ticketTypeId)) || db.ticket_types[0],
      [ticketTypeId, db.ticket_types]
    );

    const routeInfo = useMemo(
      () => findMetroRoute(originId, destinationId, db),
      [originId, destinationId, db]
    );

    useEffect(() => {
      if (routeState.params?.promoCode) {
        const found = db.promotions.find(
          (p) => p.code.toUpperCase() === routeState.params.promoCode.toUpperCase()
        );
        if (found) setAppliedPromo(found);
      }
    }, [routeState.params, db.promotions]);

    const unitPrice = useMemo(() => {
      if (selectedTicketType.code === 'SINGLE') {
        return routeInfo ? routeInfo.singleFare : 10000;
      }
      return selectedTicketType.basePrice;
    }, [selectedTicketType, routeInfo]);

    const subtotal = unitPrice * quantity;

    const discountAmount = useMemo(() => {
      if (!appliedPromo) return 0;
      if (subtotal < appliedPromo.minOrderAmount) return 0;
      if (appliedPromo.discountType === 'FIXED') {
        return Math.min(appliedPromo.discountValue, subtotal);
      }
      const pct = Math.round((subtotal * appliedPromo.discountValue) / 100);
      return Math.min(pct, appliedPromo.maxDiscountAmount, subtotal);
    }, [appliedPromo, subtotal]);

    const finalAmount = Math.max(0, subtotal - discountAmount);

    const handleApplyPromo = () => {
      const cleanCode = promoInput.trim().toUpperCase();
      if (!cleanCode) {
        setAppliedPromo(null);
        return;
      }
      const found = db.promotions.find((p) => p.code === cleanCode);
      if (!found) {
        showToast('error', `Mã khuyến mãi "${cleanCode}" không tồn tại.`);
        setAppliedPromo(null);
        return;
      }
      if (subtotal < found.minOrderAmount) {
        showToast(
          'warning',
          `Mã ${found.code} yêu cầu giá trị đơn hàng tối thiểu ${formatCurrency(found.minOrderAmount)}.`
        );
        return;
      }
      setAppliedPromo(found);
      showToast('success', `Đã áp dụng mã giảm giá ${found.code}!`);
    };

    const handleCreateOrder = () => {
      if (originId === destinationId) {
        showToast('error', 'Ga xuất phát và ga đích đến không được trùng nhau.');
        return;
      }

      const resolvedSchool =
        schoolSelect === '__OTHER__' ? customSchool.trim() : schoolSelect.trim();

      if (selectedTicketType.requiresStudentId) {
        if (!resolvedSchool) {
          showToast('error', 'Vui lòng chọn hoặc nhập Tên trường học của bạn.');
          return;
        }
        if (!studentCodeInput.trim()) {
          showToast('error', 'Vui lòng nhập Mã số sinh viên / Mã thẻ học sinh.');
          return;
        }
        if (!studentCardImage) {
          showToast('error', 'Vui lòng tải lên ảnh thẻ Học sinh - Sinh viên để xác thực.');
          return;
        }
      }

      setConfirmModal({
        title: 'Xác nhận đặt vé điện tử',
        message: `Bạn xác nhận tạo đơn đặt ${quantity} x "${selectedTicketType.name}" với tổng thanh toán ${formatCurrency(
          finalAmount
        )}?`,
        confirmText: 'Tạo đơn & Thanh toán',
        onConfirm: () => {
          const newOrderId = db.orders.length + 1;
          const orderCode = `MQC-ORD-2026${String(newOrderId).padStart(4, '0')}`;
          const nowIso = new Date().toISOString();
          const isHssvOrder = selectedTicketType.requiresStudentId;

          const newOrder = {
            id: newOrderId,
            orderCode,
            userId: currentUser.id,
            ticketTypeId: selectedTicketType.id,
            originStationId: Number(originId),
            destinationStationId: Number(destinationId),
            quantity,
            unitPrice,
            discountAmount,
            finalAmount,
            promoCode: appliedPromo && discountAmount > 0 ? appliedPromo.code : null,
            status: 'PENDING',
            passengerNote: note.trim(),
            studentSchool: isHssvOrder ? resolvedSchool : '',
            studentCode: isHssvOrder ? studentCodeInput.trim().toUpperCase() : '',
            studentCardImage: isHssvOrder ? studentCardImage : '',
            createdAt: nowIso
          };

          const createdTickets = Array.from({ length: quantity }, (_, idx) => {
            const tId = db.tickets.length + idx + 1;
            const ticketCode = `MQC-TK-${Math.floor(10000000 + Math.random() * 89999999)}`;
            const qrToken = `METROQC|${ticketCode}|USER${currentUser.id}|PENDING|${Math.random()
              .toString(36)
              .substring(2, 10)
              .toUpperCase()}`;
            return {
              id: tId,
              ticketCode,
              qrToken,
              orderId: newOrderId,
              userId: currentUser.id,
              ticketTypeId: selectedTicketType.id,
              originStationId: Number(originId),
              destinationStationId: Number(destinationId),
              passengerName: currentUser.fullName,
              studentSchool: isHssvOrder ? resolvedSchool : '',
              studentCode: isHssvOrder ? studentCodeInput.trim().toUpperCase() : '',
              studentCardImage: isHssvOrder ? studentCardImage : '',
              validFrom: null,
              validUntil: null,
              status: 'PENDING_PAYMENT',
              createdAt: nowIso
            };
          });

          setDb((prev) => ({
            ...prev,
            users: isHssvOrder
              ? prev.users.map((u) =>
                  u.id === currentUser.id
                    ? {
                        ...u,
                        isStudent: true,
                        schoolName: resolvedSchool,
                        studentCode: studentCodeInput.trim().toUpperCase(),
                        studentCardImage: studentCardImage
                      }
                    : u
                )
              : prev.users,
            orders: [newOrder, ...prev.orders],
            tickets: [...createdTickets, ...prev.tickets]
          }));

          showToast('success', `Đã tạo đơn hàng ${orderCode}. Vui lòng hoàn tất thanh toán!`);
          navigate('payment', { orderCode });
        }
      });
    };

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Đặt Vé Điện Tử Metro Quý Công
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Chọn loại vé, hành trình và mã ưu đãi. Vé QR sẽ được kích hoạt ngay sau khi xác nhận thanh toán.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
              <h2 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#0B4F9F] text-white text-xs flex items-center justify-center">
                  1
                </span>
                Chọn loại vé
              </h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {db.ticket_types.map((tt) => {
                  const active = tt.id === Number(ticketTypeId);
                  return (
                    <button
                      type="button"
                      key={tt.id}
                      onClick={() => setTicketTypeId(tt.id)}
                      className={`p-4 rounded-xl border text-left transition ${
                        active
                          ? 'border-[#0B4F9F] bg-blue-50/70 ring-2 ring-[#0B4F9F]/20'
                          : 'border-slate-200 hover:border-blue-300'
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-sm text-slate-900">{tt.name}</span>
                        {tt.badgeText && (
                          <span className="text-[10px] font-bold bg-emerald-100 text-[#059669] px-2 py-0.5 rounded-full">
                            {tt.badgeText}
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-extrabold text-[#0B4F9F] mt-1">
                        {tt.code === 'SINGLE' ? 'Từ 10.000đ / lượt' : formatCurrency(tt.basePrice)}
                      </div>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{tt.description}</p>
                    </button>
                  );
                })}
              </div>

              {selectedTicketType.requiresStudentId && (
                <div className="mt-4">
                  <StudentVerificationFields
                    schoolSelect={schoolSelect}
                    setSchoolSelect={setSchoolSelect}
                    customSchool={customSchool}
                    setCustomSchool={setCustomSchool}
                    studentCode={studentCodeInput}
                    setStudentCode={setStudentCodeInput}
                    cardImage={studentCardImage}
                    setCardImage={setStudentCardImage}
                    onToast={showToast}
                  />
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#0B4F9F] text-white text-xs flex items-center justify-center">
                  2
                </span>
                Chọn ga xuất phát, ga đến & số lượng
              </h2>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Ga xuất phát
                  </label>
                  <select
                    value={originId}
                    onChange={(e) => setOriginId(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
                  >
                    {db.stations.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.district})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Ga đích đến
                  </label>
                  <select
                    value={destinationId}
                    onChange={(e) => setDestinationId(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
                  >
                    {db.stations.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.district})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Số lượng vé (1 - 10)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={quantity}
                    onChange={(e) =>
                      setQuantity(Math.min(20, Math.max(1, Math.floor(Number(e.target.value)) || 1)))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Ghi chú hành khách (Tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="VD: Đi công tác, đi học..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-md space-y-5 sticky top-24">
              <h3 className="font-extrabold text-lg text-slate-900 border-b border-slate-100 pb-3">
                Tóm tắt đơn đặt vé
              </h3>

              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Hành khách:</span>
                  <strong className="text-slate-900">{currentUser?.fullName}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Loại vé:</span>
                  <strong className="text-slate-900">{selectedTicketType.name}</strong>
                </div>
                {selectedTicketType.requiresStudentId && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-emerald-800">Trường học:</span>
                      <strong className="text-emerald-950 text-right max-w-[180px] truncate">
                        {(schoolSelect === '__OTHER__' ? customSchool : schoolSelect) || 'Chưa chọn'}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-emerald-800">Mã sinh viên:</span>
                      <strong className="font-mono text-emerald-950">
                        {studentCodeInput || 'Chưa nhập'}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-emerald-800">Ảnh thẻ HSSV:</span>
                      <strong className={studentCardImage ? 'text-[#059669]' : 'text-rose-600'}>
                        {studentCardImage ? '✓ Đã tải lên' : '✕ Chưa tải lên'}
                      </strong>
                    </div>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">Hành trình:</span>
                  <strong className="text-slate-900 text-right">
                    {db.stations.find((s) => s.id === Number(originId))?.name} ➔{' '}
                    {db.stations.find((s) => s.id === Number(destinationId))?.name}
                  </strong>
                </div>
                {routeInfo && (
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Quãng đường & Thời gian:</span>
                    <span>
                      {routeInfo.stopsCount} ga ({routeInfo.distanceKm} km) • ~{routeInfo.estimatedMinutes} phút
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">Đơn giá x Số lượng:</span>
                  <span className="font-semibold">
                    {formatCurrency(unitPrice)} x {quantity}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                  Mã khuyến mãi
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    placeholder="Nhập mã (VD: CHAOBANMOI)"
                    className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono uppercase"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
                  >
                    Áp dụng
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {db.promotions.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setPromoInput(p.code)}
                      className="text-[11px] font-mono bg-emerald-50 hover:bg-emerald-100 text-[#059669] px-2 py-0.5 rounded border border-emerald-200"
                    >
                      {p.code}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Tạm tính:</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#059669] font-medium">
                  <span>Giảm giá khuyến mãi:</span>
                  <span>- {formatCurrency(discountAmount)}</span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-slate-200">
                  <span className="font-bold text-slate-900">Tổng thanh toán:</span>
                  <span className="text-2xl font-extrabold text-[#0B4F9F]">
                    {formatCurrency(finalAmount)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCreateOrder}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#0B4F9F] to-[#059669] hover:opacity-95 text-white font-bold text-sm shadow-lg transition"
              >
                Xác nhận đặt vé & Chuyển thanh toán
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- TRANG 9: THANH TOÁN MÔ PHỎNG ---
  function PaymentPage() {
    const orderCode = routeState.params?.orderCode;
    const order =
      db.orders.find((o) => o.orderCode === orderCode && o.userId === currentUser?.id) ||
      db.orders.find((o) => o.userId === currentUser?.id && o.status === 'PENDING') ||
      db.orders.find((o) => o.userId === currentUser?.id);

    const [method, setMethod] = useState('QR_BANKING');
    const [provider, setProvider] = useState('VietQR - Ngân hàng MB Bank');
    const [processing, setProcessing] = useState(false);

    if (!order) {
      return (
        <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
          <Ticket className="w-14 h-14 text-slate-300 mx-auto" />
          <h2 className="text-xl font-bold text-slate-800">Không tìm thấy đơn hàng cần thanh toán</h2>
          <button
            onClick={() => navigate('booking')}
            className="px-6 py-3 rounded-xl bg-[#0B4F9F] text-white font-semibold text-sm"
          >
            Đặt vé mới ngay
          </button>
        </div>
      );
    }

    const ticketType = db.ticket_types.find((t) => t.id === order.ticketTypeId);
    const origin = db.stations.find((s) => s.id === order.originStationId);
    const dest = db.stations.find((s) => s.id === order.destinationStationId);
    const latestPayment = db.payments.find((p) => p.orderId === order.id);

    const simulatePaymentAction = (outcome) => {
      setProcessing(true);
      setTimeout(() => {
        const nowIso = new Date().toISOString();
        const txCode = `PAY-MQC-${Math.floor(100000 + Math.random() * 899999)}`;

        if (outcome === 'SUCCESS') {
          const validHours = ticketType?.validityHours || 24;
          const validUntilIso = new Date(Date.now() + validHours * 3600 * 1000).toISOString();

          setDb((prev) => ({
            ...prev,
            orders: prev.orders.map((o) =>
              o.id === order.id ? { ...o, status: 'PAID' } : o
            ),
            tickets: prev.tickets.map((t) =>
              t.orderId === order.id
                ? {
                    ...t,
                    status: 'ACTIVE',
                    validFrom: nowIso,
                    validUntil: validUntilIso,
                    qrToken: t.qrToken.replace('|PENDING|', '|ACTIVE|')
                  }
                : t
            ),
            payments: [
              {
                id: prev.payments.length + 1,
                transactionCode: txCode,
                orderId: order.id,
                paymentMethod: method,
                providerName: provider,
                amount: order.finalAmount,
                status: 'SUCCESS',
                failureReason: null,
                paidAt: nowIso,
                createdAt: nowIso
              },
              ...prev.payments
            ]
          }));
          setProcessing(false);
          showToast('success', 'Thanh toán thành công! Vé điện tử QR của bạn đã được kích hoạt.');
        } else if (outcome === 'FAIL') {
          setDb((prev) => ({
            ...prev,
            payments: [
              {
                id: prev.payments.length + 1,
                transactionCode: txCode,
                orderId: order.id,
                paymentMethod: method,
                providerName: provider,
                amount: order.finalAmount,
                status: 'FAILED',
                failureReason: 'Mô phỏng lỗi: Ngân hàng từ chối hoặc hết thời gian chờ OTP.',
                paidAt: null,
                createdAt: nowIso
              },
              ...prev.payments
            ]
          }));
          setProcessing(false);
          showToast('error', 'Thanh toán mô phỏng thất bại. Bạn có thể thử thanh toán lại.');
        }
      }, 1300);
    };

    const handleCancelOrder = () => {
      setConfirmModal({
        title: 'Hủy giao dịch đặt vé',
        message: `Bạn có chắc chắn muốn hủy đơn hàng ${order.orderCode}? Các vé liên quan sẽ bị vô hiệu hóa.`,
        confirmText: 'Xác nhận hủy đơn',
        variant: 'danger',
        onConfirm: () => {
          setDb((prev) => ({
            ...prev,
            orders: prev.orders.map((o) =>
              o.id === order.id ? { ...o, status: 'CANCELLED' } : o
            ),
            tickets: prev.tickets.map((t) =>
              t.orderId === order.id ? { ...t, status: 'CANCELLED' } : t
            )
          }));
          showToast('info', `Đã hủy đơn hàng ${order.orderCode}.`);
        }
      });
    };

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-amber-900">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm">
            <strong>Cổng thanh toán mô phỏng Demo MVP:</strong> Không kết nối tài khoản ngân hàng thật. Hệ thống <strong>không tự động đánh dấu thành công</strong> cho tới khi bạn bấm nút xác nhận thanh toán bên dưới.
          </div>
        </div>

        <div className="grid md:grid-cols-12 gap-6">
          <div className="md:col-span-6 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="font-mono text-sm font-bold text-[#0B4F9F]">{order.orderCode}</span>
              <span
                className={`text-xs font-bold px-3 py-1 rounded-full ${
                  order.status === 'PAID'
                    ? 'bg-emerald-100 text-[#059669]'
                    : order.status === 'CANCELLED'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {order.status === 'PAID'
                  ? 'ĐÃ THANH TOÁN'
                  : order.status === 'CANCELLED'
                  ? 'ĐÃ HỦY'
                  : 'CHỜ THANH TOÁN'}
              </span>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Loại vé:</span>
                <strong>{ticketType?.name}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Hành trình:</span>
                <strong>
                  {origin?.name} ➔ {dest?.name}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Số lượng:</span>
                <strong>{order.quantity} vé</strong>
              </div>
              {order.promoCode && (
                <div className="flex justify-between text-[#059669]">
                  <span>Mã giảm giá ({order.promoCode}):</span>
                  <strong>- {formatCurrency(order.discountAmount)}</strong>
                </div>
              )}
              <div className="flex justify-between items-center pt-3 border-t border-slate-100">
                <span className="font-bold text-slate-900">Số tiền cần thanh toán:</span>
                <span className="text-2xl font-extrabold text-[#0B4F9F]">
                  {formatCurrency(order.finalAmount)}
                </span>
              </div>
            </div>

            {latestPayment && latestPayment.status === 'FAILED' && order.status === 'PENDING' && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <XCircle className="w-4 h-4" /> Giao dịch gần nhất thất bại ({latestPayment.transactionCode})
                </div>
                <p>{latestPayment.failureReason}</p>
              </div>
            )}
          </div>

          <div className="md:col-span-6 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
            {order.status === 'PAID' ? (
              <div className="text-center py-6 space-y-4">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#059669] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <h3 className="text-xl font-extrabold text-slate-900">Thanh Toán Thành Công!</h3>
                <p className="text-sm text-slate-600">
                  Đơn hàng <strong>{order.orderCode}</strong> đã được xác nhận. Mã QR vé điện tử đã sẵn sàng sử dụng.
                </p>
                <div className="flex flex-col gap-2.5 pt-2">
                  <button
                    onClick={() => navigate('tickets')}
                    className="w-full py-3 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition"
                  >
                    Xem Vé Điện Tử QR Ngay
                  </button>
                  <button
                    onClick={() => navigate('history')}
                    className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition"
                  >
                    Xem lịch sử giao dịch
                  </button>
                </div>
              </div>
            ) : order.status === 'CANCELLED' ? (
              <div className="text-center py-8 space-y-4">
                <XCircle className="w-14 h-14 text-rose-500 mx-auto" />
                <h3 className="text-lg font-bold text-slate-900">Đơn hàng đã bị hủy</h3>
                <button
                  onClick={() => navigate('booking')}
                  className="px-6 py-2.5 rounded-xl bg-[#0B4F9F] text-white font-semibold text-sm"
                >
                  Đặt đơn vé mới
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMethod('QR_BANKING');
                      setProvider('VietQR - Ngân hàng MB Bank');
                    }}
                    className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition ${
                      method === 'QR_BANKING'
                        ? 'border-[#0B4F9F] bg-blue-50 text-[#0B4F9F]'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <Landmark className="w-4 h-4" />
                    QR Banking
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMethod('E_WALLET');
                      setProvider('Ví điện tử MoMo / ZaloPay Demo');
                    }}
                    className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition ${
                      method === 'E_WALLET'
                        ? 'border-[#059669] bg-emerald-50 text-[#059669]'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <Wallet className="w-4 h-4" />
                    Ví điện tử
                  </button>
                </div>

                <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 flex flex-col items-center text-center">
                  <UniqueQrSvg
                    value={`PAY|${order.orderCode}|${order.finalAmount}|${method}`}
                    size={150}
                  />
                  <div className="text-xs font-bold text-slate-800 mt-3">{provider}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Nội dung CK: <span className="font-mono font-bold">{order.orderCode}</span>
                  </div>
                </div>

                {processing ? (
                  <div className="py-6 text-center space-y-2 bg-blue-50 rounded-xl border border-blue-100">
                    <RefreshCw className="w-7 h-7 text-[#0B4F9F] animate-spin mx-auto" />
                    <div className="text-sm font-bold text-[#0B4F9F]">
                      Đang xử lý giao dịch thanh toán...
                    </div>
                    <div className="text-xs text-slate-500">Vui lòng không đóng trình duyệt</div>
                  </div>
                ) : (
                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => simulatePaymentAction('SUCCESS')}
                      className="w-full py-3 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition"
                    >
                      Xác nhận thanh toán thành công
                    </button>
                    <button
                      type="button"
                      onClick={() => simulatePaymentAction('FAIL')}
                      className="w-full py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-semibold text-xs transition"
                    >
                      Mô phỏng thanh toán thất bại
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelOrder}
                      className="w-full py-2 rounded-xl text-rose-600 hover:bg-rose-50 font-semibold text-xs transition"
                    >
                      Hủy giao dịch
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- TRANG 10: VÉ ĐIỆN TỬ QR ---
  function TicketsPage() {
    const [zoomTicket, setZoomTicket] = useState(null);
    const [gateChecked, setGateChecked] = useState(false);
    const [now, setNow] = useState(Date.now());
    useEffect(() => {
      const id = setInterval(() => setNow(Date.now()), 15000);
      return () => clearInterval(id);
    }, []);

    const handleRefund = (tk) => {
      const info = getRefundInfo(tk, db, Date.now());
      if (!info.eligible) {
        showToast('error', info.reason);
        return;
      }
      setConfirmModal({
        title: 'Xác nhận hoàn tiền vé',
        message: `Hoàn tiền 100% cho vé ${tk.ticketCode} (${formatCurrency(info.amount)}). Sau khi hoàn, vé sẽ bị vô hiệu hóa và không thể dùng lại. Bạn chắc chắn?`,
        confirmText: 'Hoàn tiền',
        variant: 'danger',
        onConfirm: () => {
          setDb((prev) => {
            const refundedAt = new Date().toISOString();
            const tickets = prev.tickets.map((t) => (t.id === tk.id ? { ...t, status: 'REFUNDED', refundedAt } : t));
            const siblings = tickets.filter((t) => t.orderId === tk.orderId);
            const allRefunded = siblings.every((t) => t.status === 'REFUNDED');
            return {
              ...prev,
              tickets,
              orders: prev.orders.map((o) =>
                o.id === tk.orderId
                  ? { ...o, refundedAmount: (o.refundedAmount || 0) + info.amount, status: allRefunded ? 'REFUNDED' : o.status }
                  : o
              ),
              payments: allRefunded
                ? prev.payments.map((x) => (x.orderId === tk.orderId && x.status === 'SUCCESS' ? { ...x, status: 'REFUNDED' } : x))
                : prev.payments
            };
          });
          showToast('success', `Đã hoàn ${formatCurrency(info.amount)} cho vé ${tk.ticketCode}.`);
        }
      });
    };

    const userTickets = useMemo(
      () => db.tickets.filter((t) => t.userId === currentUser?.id),
      [db.tickets, currentUser]
    );

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Ví Vé Điện Tử QR Của Tôi
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Mỗi vé sở hữu một mã QR định danh duy nhất dùng để quét trực tiếp tại cổng soát vé tự động.
            </p>
          </div>
          <button
            onClick={() => navigate('booking')}
            className="px-5 py-2.5 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-bold text-sm shadow-sm transition"
          >
            + Mua thêm vé mới
          </button>
        </div>

        {userTickets.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center space-y-4">
            <QrCode className="w-16 h-16 text-slate-300 mx-auto" />
            <h3 className="text-lg font-bold text-slate-800">Bạn chưa có vé điện tử nào</h3>
            <button
              onClick={() => navigate('booking')}
              className="px-6 py-3 rounded-xl bg-[#059669] text-white font-bold text-sm"
            >
              Đặt vé điện tử ngay
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {userTickets.map((tk) => {
              const tt = db.ticket_types.find((x) => x.id === tk.ticketTypeId);
              const origin = db.stations.find((s) => s.id === tk.originStationId);
              const dest = db.stations.find((s) => s.id === tk.destinationStationId);
              const order = db.orders.find((o) => o.id === tk.orderId);

              return (
                <div
                  key={tk.id}
                  className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between"
                >
                  <div
                    className={`p-4 text-white flex items-center justify-between ${
                      tk.status === 'ACTIVE'
                        ? 'bg-gradient-to-r from-[#0B4F9F] to-[#059669]'
                        : tk.status === 'PENDING_PAYMENT'
                        ? 'bg-amber-600'
                        : 'bg-slate-500'
                    }`}
                  >
                    <div>
                      <div className="text-[11px] uppercase tracking-wider opacity-80">
                        METRO QUÝ CÔNG E-TICKET
                      </div>
                      <div className="font-bold text-sm">{tt?.name}</div>
                    </div>
                    <span className="text-[11px] font-bold bg-white/20 px-2.5 py-1 rounded-full">
                      {tk.status === 'ACTIVE'
                        ? 'SẴN SÀNG SỬ DỤNG'
                        : tk.status === 'PENDING_PAYMENT'
                        ? 'CHỜ THANH TOÁN'
                        : tk.status === 'REFUNDED'
                        ? 'ĐÃ HOÀN TIỀN'
                        : 'ĐÃ HỦY'}
                    </span>
                  </div>

                  <div className="p-5 flex flex-col items-center text-center space-y-4">
                    <div className="relative">
                      <UniqueQrSvg
                        value={tk.qrToken}
                        size={156}
                        className={tk.status !== 'ACTIVE' ? 'opacity-30 grayscale' : ''}
                      />
                      {tk.status !== 'ACTIVE' && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="bg-slate-900/80 text-white text-xs font-bold px-3 py-1 rounded-lg">
                            Chưa kích hoạt
                          </span>
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="font-mono text-xs font-bold text-[#0B4F9F]">{tk.ticketCode}</div>
                      <div className="font-bold text-slate-900 text-base mt-1">
                        {origin?.name} ➔ {dest?.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        Hành khách: <strong>{tk.passengerName}</strong>
                      </div>
                      {tk.studentCode && (
                        <div className="mt-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-left space-y-1">
                          <div className="text-[11px] font-bold text-[#059669] flex items-center justify-between">
                            <span className="flex items-center gap-1">
                              <GraduationCap className="w-3.5 h-3.5" />
                              MSSV: {tk.studentCode}
                            </span>
                            {tk.studentCardImage && (
                              <button
                                type="button"
                                onClick={() => {
                                  setGateChecked(false);
                                  setZoomTicket({ tk, tt, origin, dest });
                                }}
                                className="underline text-[#0B4F9F] hover:text-blue-800"
                              >
                                Xem thẻ SV
                              </button>
                            )}
                          </div>
                          {tk.studentSchool && (
                            <div className="text-[11px] text-slate-600 truncate">
                              Trường: <strong>{tk.studentSchool}</strong>
                            </div>
                          )}
                        </div>
                      )}
                      <div className="text-[11px] text-slate-500 mt-1">
                        Hiệu lực đến: {formatDateTime(tk.validUntil)}
                      </div>
                      {tk.scannedAt && (
                        <div className="text-[11px] font-bold text-emerald-700 mt-1">
                          Đã quét qua cổng lúc {formatDateTime(tk.scannedAt)}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-4 bg-slate-50 border-t border-slate-100">
                    {tk.status === 'ACTIVE' ? (
                      <button
                        onClick={() => {
                          setGateChecked(false);
                          setZoomTicket({ tk, tt, origin, dest });
                        }}
                        className="w-full py-2.5 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-bold text-xs flex items-center justify-center gap-2 transition"
                      >
                        <QrCode className="w-4 h-4" />
                        Phóng to mã QR quét cổng
                      </button>
                    ) : tk.status === 'PENDING_PAYMENT' && order ? (
                      <button
                        onClick={() => navigate('payment', { orderCode: order.orderCode })}
                        className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs transition"
                      >
                        Thanh toán ngay để kích hoạt
                      </button>
                    ) : tk.status === 'REFUNDED' ? (
                      <div className="text-center text-xs text-slate-500 py-1">
                        Đã hoàn {formatCurrency(getRefundInfo(tk, db, now).amount)} lúc {formatDateTime(tk.refundedAt)}
                      </div>
                    ) : (
                      <div className="text-center text-xs text-slate-400 py-1">Vé đã bị hủy</div>
                    )}
                    {tk.status === 'ACTIVE' && (() => {
                      const r = getRefundInfo(tk, db, now);
                      return (
                        <div className="mt-2 space-y-1">
                          <button
                            onClick={() => handleRefund(tk)}
                            disabled={!r.eligible}
                            className={`w-full py-2 rounded-xl text-xs font-bold transition ${
                              r.eligible
                                ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            Hoàn tiền vé ({formatCurrency(r.amount)})
                          </button>
                          <div className="text-[11px] text-center text-slate-500">
                            {r.eligible
                              ? `Còn ${formatRemaining(r.deadline - now)} để hoàn tiền (hạn ${r.windowLabel})`
                              : r.reason}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {zoomTicket && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4">
            <div className="bg-white rounded-3xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold uppercase text-[#059669]">
                  Thẻ lên tàu điện tử
                </span>
                <button
                  onClick={() => setZoomTicket(null)}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex justify-center">
                <UniqueQrSvg value={zoomTicket.tk.qrToken} size={220} />
              </div>

              <div>
                <div className="font-mono text-sm font-extrabold text-[#0B4F9F]">
                  {zoomTicket.tk.ticketCode}
                </div>
                <div className="font-bold text-slate-900 mt-1">
                  {zoomTicket.origin?.name} ➔ {zoomTicket.dest?.name}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">{zoomTicket.tt?.name}</div>
              </div>

              {zoomTicket.tk.studentCardImage && (
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-left space-y-2">
                  <div className="text-[11px] font-bold text-emerald-900 flex items-center justify-between">
                    <span>Thẻ HSSV đối chiếu tại cổng:</span>
                    <span className="font-mono">{zoomTicket.tk.studentCode}</span>
                  </div>
                  <div className="text-[11px] text-slate-600 truncate">
                    {zoomTicket.tk.studentSchool}
                  </div>
                  <img
                    src={zoomTicket.tk.studentCardImage}
                    alt="Thẻ sinh viên đối chiếu"
                    className="w-full max-h-32 object-contain rounded-lg border border-emerald-200 bg-white"
                  />
                </div>
              )}

              {gateChecked ? (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-[#059669]" />
                  Cổng soát vé đã mở! Mời hành khách qua cổng.
                </div>
              ) : (
                <button
                  onClick={() => {
                    const tkId = zoomTicket.tk.id;
                    setGateChecked(true);
                    setDb((prev) => ({
                      ...prev,
                      tickets: prev.tickets.map((t) =>
                        t.id === tkId && !t.scannedAt ? { ...t, scannedAt: new Date().toISOString() } : t
                      )
                    }));
                    setZoomTicket(null);
                    showToast('success', 'Quét mã QR tại cổng thành công! Vé này không còn được hoàn tiền.');
                  }}
                  className="w-full py-3 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold text-xs transition"
                >
                  Mô phỏng quét QR qua cổng soát vé
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- TRANG 11: LỊCH SỬ GIAO DỊCH ---
  function HistoryPage() {
    const [statusFilter, setStatusFilter] = useState('ALL');

    const userOrders = useMemo(() => {
      return db.orders
        .filter((o) => o.userId === currentUser?.id)
        .filter((o) => statusFilter === 'ALL' || o.status === statusFilter);
    }, [db.orders, currentUser, statusFilter]);

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Lịch Sử Giao Dịch & Đơn Vé
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Theo dõi toàn bộ trạng thái đơn đặt vé và giao dịch thanh toán của bạn.
            </p>
          </div>

          <div className="flex gap-2 bg-white p-1.5 rounded-xl border border-slate-200">
            {[
              { id: 'ALL', label: 'Tất cả' },
              { id: 'PAID', label: 'Thành công' },
              { id: 'PENDING', label: 'Chờ thanh toán' },
              { id: 'CANCELLED', label: 'Đã hủy' },
              { id: 'REFUNDED', label: 'Đã hoàn tiền' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  statusFilter === tab.id
                    ? 'bg-[#0B4F9F] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {userOrders.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center border border-slate-200 text-sm text-slate-500">
              Không có giao dịch nào phù hợp với bộ lọc hiện tại.
            </div>
          ) : (
            userOrders.map((ord) => {
              const tt = db.ticket_types.find((x) => x.id === ord.ticketTypeId);
              const origin = db.stations.find((s) => s.id === ord.originStationId);
              const dest = db.stations.find((s) => s.id === ord.destinationStationId);
              const pay = db.payments.find((p) => p.orderId === ord.id && p.status === 'SUCCESS');

              return (
                <div
                  key={ord.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#0B4F9F]">
                        {ord.orderCode}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          ord.status === 'PAID'
                            ? 'bg-emerald-100 text-[#059669]'
                            : ord.status === 'CANCELLED' || ord.status === 'REFUNDED'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {ord.status === 'PAID'
                          ? 'Đã thanh toán'
                          : ord.status === 'CANCELLED'
                          ? 'Đã hủy'
                          : ord.status === 'REFUNDED'
                          ? 'Đã hoàn tiền'
                          : 'Chờ thanh toán'}
                      </span>
                      <span className="text-xs text-slate-400">{formatDateTime(ord.createdAt)}</span>
                    </div>
                    <div className="font-bold text-slate-900">
                      {tt?.name} (x{ord.quantity}) • {origin?.name} ➔ {dest?.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {pay
                        ? `Mã GD: ${pay.transactionCode} • ${pay.providerName}`
                        : 'Chưa hoàn tất giao dịch thanh toán'}
                    </div>
                    {ord.refundedAmount > 0 && (
                      <div className="text-xs font-bold text-rose-600">Đã hoàn: {formatCurrency(ord.refundedAmount)}</div>
                    )}
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-4 pt-3 md:pt-0 border-t md:border-none border-slate-100">
                    <div className="text-right">
                      <div className="text-xs text-slate-500">Tổng tiền</div>
                      <div className="text-lg font-extrabold text-slate-900">
                        {formatCurrency(ord.finalAmount)}
                      </div>
                    </div>

                    {ord.status === 'PAID' || ord.status === 'REFUNDED' ? (
                      <button
                        onClick={() => navigate('tickets')}
                        className="px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#059669] font-bold text-xs transition"
                      >
                        Xem vé QR
                      </button>
                    ) : ord.status === 'PENDING' ? (
                      <button
                        onClick={() => navigate('payment', { orderCode: ord.orderCode })}
                        className="px-4 py-2.5 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-bold text-xs transition"
                      >
                        Thanh toán ngay
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // --- TRANG 12: THÔNG TIN TÀI KHOẢN ---
  function ProfilePage() {
    const [fullName, setFullName] = useState(currentUser?.fullName || '');
    const [phone, setPhone] = useState(currentUser?.phone || '');
    const [isStudent, setIsStudent] = useState(Boolean(currentUser?.isStudent || currentUser?.studentCode));

    const initialSchoolIsPreset = HANOI_SCHOOLS.includes(currentUser?.schoolName || '');
    const [schoolSelect, setSchoolSelect] = useState(
      currentUser?.schoolName
        ? initialSchoolIsPreset
          ? currentUser.schoolName
          : '__OTHER__'
        : ''
    );
    const [customSchool, setCustomSchool] = useState(
      currentUser?.schoolName && !initialSchoolIsPreset ? currentUser.schoolName : ''
    );
    const [studentCode, setStudentCode] = useState(currentUser?.studentCode || '');
    const [studentCardImage, setStudentCardImage] = useState(currentUser?.studentCardImage || '');

    const [oldPassword, setOldPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');

    const handleSaveProfile = (e) => {
      e.preventDefault();
      if (!fullName.trim()) {
        showToast('error', 'Họ và tên không được để trống.');
        return;
      }
      if (!PHONE_REGEX.test(phone.trim())) {
        showToast('error', 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0.');
        return;
      }
      const phoneDup = db.users.some(
        (u) => u.id !== currentUser.id && u.phone === phone.trim()
      );
      if (phoneDup) {
        showToast('error', 'Số điện thoại này đã thuộc về tài khoản khác.');
        return;
      }

      const resolvedSchool =
        schoolSelect === '__OTHER__' ? customSchool.trim() : schoolSelect.trim();

      if (isStudent) {
        if (!resolvedSchool) {
          showToast('error', 'Vui lòng chọn hoặc nhập Tên trường học.');
          return;
        }
        if (!studentCode.trim()) {
          showToast('error', 'Vui lòng nhập Mã số sinh viên / Mã thẻ học sinh.');
          return;
        }
        if (!studentCardImage) {
          showToast('error', 'Vui lòng cung cấp ảnh thẻ sinh viên / học sinh.');
          return;
        }
      }

      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? {
                ...u,
                fullName: fullName.trim(),
                phone: phone.trim(),
                isStudent,
                schoolName: isStudent ? resolvedSchool : '',
                studentCode: isStudent ? studentCode.trim().toUpperCase() : '',
                studentCardImage: isStudent ? studentCardImage : ''
              }
            : u
        )
      }));
      showToast('success', 'Đã cập nhật thông tin tài khoản & hồ sơ HSSV!');
    };

    const handleChangePassword = (e) => {
      e.preventDefault();
      if (oldPassword !== currentUser.passwordHash) {
        showToast('error', 'Mật khẩu hiện tại không chính xác.');
        return;
      }
      if (newPassword.length < 8) {
        showToast('error', 'Mật khẩu mới phải có tối thiểu 8 ký tự.');
        return;
      }
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id ? { ...u, passwordHash: newPassword } : u
        )
      }));
      setOldPassword('');
      setNewPassword('');
      showToast('success', 'Đổi mật khẩu thành công!');
    };

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Thông Tin Tài Khoản Hành Khách
          </h1>
          {currentUser?.isStudent && currentUser?.studentCode && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-100 text-[#059669] px-3.5 py-1.5 rounded-full">
              <GraduationCap className="w-4 h-4" />
              Đã xác thực HSSV • {currentUser.schoolName}
            </span>
          )}
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4"
          >
            <h2 className="font-bold text-lg text-slate-900">Hồ sơ cá nhân & Xác thực HSSV</h2>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Email đăng nhập
              </label>
              <input
                type="email"
                disabled
                value={currentUser?.email || ''}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 text-sm"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Họ và tên
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Số điện thoại
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
                />
              </div>
            </div>

            <div className="pt-1">
              <label className="flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 hover:border-emerald-300 bg-slate-50 cursor-pointer transition">
                <input
                  type="checkbox"
                  checked={isStudent}
                  onChange={(e) => setIsStudent(e.target.checked)}
                  className="w-4 h-4 accent-[#059669] rounded"
                />
                <div className="flex-1">
                  <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-[#059669]" />
                    Đăng ký / Cập nhật hồ sơ Học sinh – Sinh viên
                  </div>
                  <div className="text-xs text-slate-500">
                    Cung cấp tên trường, MSSV và ảnh thẻ để hưởng ưu đãi giảm 50% vé tháng
                  </div>
                </div>
              </label>
            </div>

            {isStudent && (
              <StudentVerificationFields
                schoolSelect={schoolSelect}
                setSchoolSelect={setSchoolSelect}
                customSchool={customSchool}
                setCustomSchool={setCustomSchool}
                studentCode={studentCode}
                setStudentCode={setStudentCode}
                cardImage={studentCardImage}
                setCardImage={setStudentCardImage}
                onToast={showToast}
              />
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-bold text-sm transition"
            >
              Lưu thay đổi hồ sơ
            </button>
          </form>

          <form
            onSubmit={handleChangePassword}
            className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4 h-fit"
          >
            <h2 className="font-bold text-lg text-slate-900 flex items-center gap-2">
              <Lock className="w-5 h-5 text-[#059669]" />
              Đổi mật khẩu bảo mật
            </h2>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Mật khẩu hiện tại
              </label>
              <input
                type="password"
                required
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Mật khẩu mới (Tối thiểu 8 ký tự)
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold text-sm transition"
            >
              Cập nhật mật khẩu mới
            </button>
          </form>
        </div>
      </div>
    );
  }

  // --- TRANG 13: KHUYẾN MÃI ---
  function PromotionsPage() {
    const [copiedCode, setCopiedCode] = useState(null);

    const handleCopy = (code) => {
      navigator.clipboard?.writeText(code);
      setCopiedCode(code);
      showToast('success', `Đã sao chép mã khuyến mãi: ${code}`);
      setTimeout(() => setCopiedCode(null), 2000);
    };

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Chương Trình Khuyến Mãi & Mã Ưu Đãi
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Sao chép mã giảm giá hoặc nhấn "Sử dụng ngay" để tự động áp dụng vào đơn đặt vé của bạn.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {db.promotions.map((promo) => (
            <div
              key={promo.id}
              className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-mono text-sm font-extrabold bg-emerald-100 text-[#059669] px-3.5 py-1 rounded-xl">
                    {promo.code}
                  </span>
                  <span className="text-xs text-slate-500">HSD: {promo.validTo}</span>
                </div>
                <h3 className="text-xl font-bold text-slate-900">{promo.title}</h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">{promo.description}</p>
                <div className="mt-3 text-xs text-slate-500">
                  Đơn tối thiểu: <strong>{formatCurrency(promo.minOrderAmount)}</strong> • Giảm tối đa:{' '}
                  <strong>{formatCurrency(promo.maxDiscountAmount)}</strong>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => handleCopy(promo.code)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center gap-1.5 transition"
                >
                  {copiedCode === promo.code ? (
                    <>
                      <Check className="w-4 h-4 text-[#059669]" /> Đã chép
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" /> Sao chép mã
                    </>
                  )}
                </button>
                <button
                  onClick={() => navigate('booking', { promoCode: promo.code })}
                  className="flex-1 py-2.5 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-bold text-xs transition"
                >
                  Sử dụng mã đặt vé ngay
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // --- TRANG 14: HỖ TRỢ KHÁCH HÀNG ---
  function SupportPage() {
    const [openFaq, setOpenFaq] = useState(0);
    const [ticketForm, setTicketForm] = useState({
      fullName: currentUser?.fullName || '',
      contact: currentUser?.email || '',
      topic: 'Hỗ trợ vé điện tử QR',
      message: ''
    });

    const faqs = [
      {
        q: 'Làm thế nào để sử dụng vé điện tử QR khi qua cổng soát vé?',
        a: 'Sau khi thanh toán thành công, bạn mở mục "Vé điện tử", chọn vé đang hoạt động và đưa mã QR vào đầu đọc quang học tại cổng vào/ra của nhà ga.'
      },
      {
        q: 'Tôi có cần mua 2 vé khi chuyển tuyến từ Tuyến 3 sang Tuyến 2A tại Ga Cát Linh không?',
        a: 'Không cần. Với vé ngày, vé tháng hoặc vé lượt đã tính lộ trình liên tuyến tại hệ thống Metro Quý Công, bạn chỉ cần dùng 01 mã vé duy nhất cho toàn bộ hành trình.'
      },
      {
        q: 'Điều kiện để được mua Vé Tháng Ưu Tiên HSSV giảm 50% là gì?',
        a: 'Hành khách là học sinh, sinh viên đang theo học tại các trường trên địa bàn Hà Nội, cập nhật Mã thẻ HSSV hợp lệ trong hồ sơ hoặc khi đặt vé.'
      },
      {
        q: 'Tôi để quên hành lý trên tàu hoặc tại nhà ga thì liên hệ ở đâu?',
        a: 'Bạn có thể báo ngay cho nhân viên trực tại phòng điều hành nhà ga gần nhất, gọi tổng đài 1900 6886 hoặc gửi biểu mẫu hỗ trợ bên cạnh.'
      }
    ];

    const handleSendSupport = (e) => {
      e.preventDefault();
      setConfirmModal({
        title: 'Gửi yêu cầu hỗ trợ khách hàng',
        message: 'Xác nhận gửi thông tin phản ánh/hỗ trợ tới Trung tâm Chăm sóc Hành khách Metro Quý Công?',
        confirmText: 'Gửi yêu cầu',
        onConfirm: () => {
          setDb((prev) => ({
            ...prev,
            support_requests: [
              { id: Date.now(), ...ticketForm, createdAt: new Date().toISOString() },
              ...prev.support_requests
            ]
          }));
          setTicketForm({ ...ticketForm, message: '' });
          showToast('success', 'Đã tiếp nhận yêu cầu hỗ trợ! Tổng đài viên sẽ phản hồi trong 15 phút.');
        }
      });
    };

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Trung Tâm Hỗ Trợ Hành Khách
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tổng đài trực tuyến 24/7: <strong className="text-[#0B4F9F]">1900 6886</strong> • Email:{' '}
            <strong>hotro@metroquycong.vn</strong>
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-bold text-lg text-slate-900 mb-3">Câu hỏi thường gặp (FAQ)</h2>
            {faqs.map((item, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
              >
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="w-full p-4 text-left font-bold text-sm text-slate-900 flex items-center justify-between gap-3"
                >
                  <span>{item.q}</span>
                  {openFaq === idx ? (
                    <ChevronUp className="w-4 h-4 text-[#0B4F9F] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>
                {openFaq === idx && (
                  <div className="px-4 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="lg:col-span-5">
            <form
              onSubmit={handleSendSupport}
              className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4"
            >
              <h2 className="font-bold text-lg text-slate-900">Gửi yêu cầu hỗ trợ / Tìm đồ thất lạc</h2>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Họ và tên *
                </label>
                <input
                  type="text"
                  required
                  value={ticketForm.fullName}
                  onChange={(e) => setTicketForm({ ...ticketForm, fullName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Email hoặc SĐT liên hệ *
                </label>
                <input
                  type="text"
                  required
                  value={ticketForm.contact}
                  onChange={(e) => setTicketForm({ ...ticketForm, contact: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Chủ đề hỗ trợ
                </label>
                <select
                  value={ticketForm.topic}
                  onChange={(e) => setTicketForm({ ...ticketForm, topic: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
                >
                  <option>Hỗ trợ vé điện tử QR</option>
                  <option>Sự cố thanh toán trực tuyến</option>
                  <option>Tìm hành lý thất lạc tại nhà ga</option>
                  <option>Góp ý chất lượng dịch vụ</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Nội dung chi tiết *
                </label>
                <textarea
                  rows={4}
                  required
                  value={ticketForm.message}
                  onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })}
                  placeholder="Mô tả chi tiết vấn đề hoặc mã đơn hàng của bạn..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#0B4F9F] hover:bg-blue-800 text-white font-bold text-sm transition"
              >
                Gửi yêu cầu hỗ trợ
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // --- TRANG 404 NOT FOUND ---
  function NotFoundPage() {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
        <div className="text-7xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-[#0B4F9F] to-[#059669]">
          404
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Chuyến Tàu Không Tìm Thấy Đường Dẫn Này
        </h1>
        <p className="text-sm text-slate-600">
          Trang bạn đang truy cập không tồn tại hoặc đã được chuyển sang nhà ga khác trên hệ thống METRO QUÝ CÔNG.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button
            onClick={() => navigate('home')}
            className="px-6 py-3 rounded-xl bg-[#0B4F9F] text-white font-bold text-sm"
          >
            Về Trang chủ
          </button>
          <button
            onClick={() => navigate('routes')}
            className="px-6 py-3 rounded-xl bg-emerald-50 text-[#059669] font-bold text-sm"
          >
            Tra cứu tuyến đường
          </button>
        </div>
      </div>
    );
  }

  // Render trang hiện tại
  const renderCurrentPage = () => {
    switch (routeState.page) {
      case 'home':
        return <HomePage />;
      case 'about':
        return <AboutPage />;
      case 'routes':
        return <RouteSearchPage />;
      case 'stations':
        return <StationsPage />;
      case 'fares':
        return <FaresPage />;
      case 'register':
        return <RegisterPage />;
      case 'login':
        return <LoginPage />;
      case 'booking':
        return <BookingPage />;
      case 'payment':
        return <PaymentPage />;
      case 'tickets':
        return <TicketsPage />;
      case 'history':
        return <HistoryPage />;
      case 'profile':
        return <ProfilePage />;
      case 'promotions':
        return <PromotionsPage />;
      case 'support':
        return <SupportPage />;
      default:
        return <NotFoundPage />;
    }
  };

  if (isAdminSite) return <AdminPortal db={db} setDb={setDb} />;

  const navLinks = [
    { id: 'home', label: 'Trang chủ' },
    { id: 'routes', label: 'Tra cứu tuyến' },
    { id: 'stations', label: 'Nhà ga' },
    { id: 'fares', label: 'Bảng giá vé' },
    { id: 'booking', label: 'Mua vé' },
    { id: 'promotions', label: 'Khuyến mãi' },
    { id: 'about', label: 'Giới thiệu' },
    { id: 'support', label: 'Hỗ trợ' }
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            onClick={() => navigate('home')}
            className="flex items-center gap-2.5 text-left shrink-0"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0B4F9F] to-[#059669] text-white flex items-center justify-center shadow-sm">
              <Train className="w-6 h-6" />
            </div>
            <div>
              <div className="font-extrabold text-base tracking-tight text-[#0B4F9F] leading-none">
                METRO QUÝ CÔNG
              </div>
              <div className="text-[10px] font-bold text-[#059669] tracking-widest mt-0.5">
                HANOI URBAN RAILWAY
              </div>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-1">
            {navLinks.map((item) => (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                className={`px-3 py-2 rounded-xl text-sm font-semibold transition ${
                  routeState.page === item.id
                    ? 'bg-blue-50 text-[#0B4F9F]'
                    : 'text-slate-600 hover:text-[#0B4F9F] hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            {currentUser ? (
              <div className="relative">
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#0B4F9F] font-bold text-xs transition"
                >
                  <User className="w-4 h-4" />
                  <span className="max-w-[130px] truncate">{currentUser.fullName}</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>

                {userDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50">
                    <button
                      onClick={() => navigate('tickets')}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-[#0B4F9F] flex items-center gap-2.5"
                    >
                      <QrCode className="w-4 h-4 text-[#059669]" />
                      Vé điện tử QR
                    </button>
                    <button
                      onClick={() => navigate('history')}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-[#0B4F9F] flex items-center gap-2.5"
                    >
                      <History className="w-4 h-4 text-[#0B4F9F]" />
                      Lịch sử giao dịch
                    </button>
                    <button
                      onClick={() => navigate('profile')}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-[#0B4F9F] flex items-center gap-2.5"
                    >
                      <User className="w-4 h-4 text-slate-500" />
                      Thông tin tài khoản
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      onClick={handleLogout}
                      className="w-full px-4 py-2.5 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5"
                    >
                      <LogOut className="w-4 h-4" />
                      Đăng xuất
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <button
                  onClick={() => navigate('login')}
                  className="px-4 py-2 rounded-xl text-sm font-bold text-[#0B4F9F] hover:bg-blue-50 transition"
                >
                  Đăng nhập
                </button>
                <button
                  onClick={() => navigate('register')}
                  className="px-4 py-2 rounded-xl text-sm font-bold bg-[#059669] hover:bg-emerald-700 text-white shadow-sm transition"
                >
                  Đăng ký
                </button>
              </>
            )}
          </div>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-xl bg-slate-100 text-slate-700"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-t border-slate-200 px-4 py-4 space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              {navLinks.map((item) => (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className={`px-3 py-2.5 rounded-xl text-left text-sm font-semibold ${
                    routeState.page === item.id
                      ? 'bg-blue-50 text-[#0B4F9F]'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-100">
              {currentUser ? (
                <div className="space-y-1.5">
                  <button
                    onClick={() => navigate('tickets')}
                    className="w-full px-3 py-2.5 rounded-xl bg-emerald-50 text-[#059669] font-bold text-sm text-left"
                  >
                    Vé điện tử QR ({currentUser.fullName})
                  </button>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      onClick={() => navigate('history')}
                      className="py-2 rounded-xl bg-slate-100 text-xs font-bold"
                    >
                      Lịch sử
                    </button>
                    <button
                      onClick={() => navigate('profile')}
                      className="py-2 rounded-xl bg-slate-100 text-xs font-bold"
                    >
                      Tài khoản
                    </button>
                    <button
                      onClick={handleLogout}
                      className="py-2 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold"
                    >
                      Đăng xuất
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => navigate('login')}
                    className="py-2.5 rounded-xl border border-[#0B4F9F] text-[#0B4F9F] font-bold text-sm"
                  >
                    Đăng nhập
                  </button>
                  <button
                    onClick={() => navigate('register')}
                    className="py-2.5 rounded-xl bg-[#059669] text-white font-bold text-sm"
                  >
                    Đăng ký
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {pageLoading ? (
          <div className="py-28 flex flex-col items-center justify-center gap-3 text-[#0B4F9F]">
            <RefreshCw className="w-8 h-8 animate-spin" />
            <span className="text-sm font-semibold">Đang tải dữ liệu Metro Quý Công...</span>
          </div>
        ) : (
          renderCurrentPage()
        )}
      </main>

      <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid md:grid-cols-4 gap-8 text-sm">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-white font-extrabold text-lg">
                <Train className="w-6 h-6 text-emerald-400" />
                METRO QUÝ CÔNG
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Hệ thống Đường sắt Đô thị Thủ đô Hà Nội – Giải pháp giao thông công cộng văn minh, đúng giờ, thân thiện môi trường.
              </p>
            </div>

            <div>
              <h4 className="text-white font-bold mb-3">Dịch vụ hành khách</h4>
              <ul className="space-y-2 text-xs text-slate-400">
                <li>
                  <button onClick={() => navigate('routes')} className="hover:text-white">
                    Tra cứu tuyến đường
                  </button>
                </li>
                <li>
                  <button onClick={() => navigate('stations')} className="hover:text-white">
                    Danh sách 22 nhà ga
                  </button>
                </li>
                <li>
                  <button onClick={() => navigate('fares')} className="hover:text-white">
                    Bảng giá vé & Ưu đãi HSSV
                  </button>
                </li>
                <li>
                  <button onClick={() => navigate('booking')} className="hover:text-white">
                    Đặt vé điện tử QR
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-white font-bold mb-3">Tài khoản & Hỗ trợ</h4>
              <ul className="space-y-2 text-xs text-slate-400">
                <li>
                  <button onClick={() => navigate('tickets')} className="hover:text-white">
                    Ví vé điện tử của tôi
                  </button>
                </li>
                <li>
                  <button onClick={() => navigate('history')} className="hover:text-white">
                    Lịch sử giao dịch
                  </button>
                </li>
                <li>
                  <button onClick={() => navigate('support')} className="hover:text-white">
                    Trung tâm hỗ trợ & FAQ
                  </button>
                </li>
              </ul>
            </div>

          </div>

          <div className="mt-8 pt-6 border-t border-slate-800 text-xs text-slate-500 flex flex-wrap justify-between gap-2">
            <span>© 2026 METRO QUÝ CÔNG. Phiên bản trải nghiệm Demo MVP.</span>
            <span>Hotline hỗ trợ 24/7: 1900 6886</span>
          </div>
        </div>
      </footer>

      <div className="fixed top-20 right-4 z-50 space-y-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto p-3.5 rounded-xl shadow-lg border text-xs font-semibold flex items-start gap-2.5 bg-white ${
              t.type === 'success'
                ? 'border-emerald-300 text-emerald-900'
                : t.type === 'error'
                ? 'border-rose-300 text-rose-900'
                : t.type === 'warning'
                ? 'border-amber-300 text-amber-900'
                : 'border-blue-300 text-blue-900'
            }`}
          >
            {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />}
            {t.type === 'error' && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
            {t.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />}
            {t.type === 'info' && <Info className="w-4 h-4 text-[#0B4F9F] shrink-0" />}
            <span className="flex-1 leading-relaxed">{t.message}</span>
          </div>
        ))}
      </div>

      <ConfirmModal modal={confirmModal} onClose={() => setConfirmModal(null)} />

      <MetroChatbotWidget db={db} onAddMessage={addChatMessage} />
    </div>
  );
}
