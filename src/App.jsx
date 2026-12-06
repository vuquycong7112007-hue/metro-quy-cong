import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Train,
  Ticket,
  MapPin,
  ShieldCheck,
  LogOut,
  User,
  CreditCard,
  QrCode,
  AlertTriangle,
  CheckCircle2,
  Clock,
  BarChart3,
  Plus,
  Search,
  RefreshCw,
  Building2,
  ArrowRight,
  X,
  Lock,
  Mail,
  Sparkles,
  FileText,
  ScanLine,
  SlidersHorizontal,
  GraduationCap,
  Tag,
  Bell,
  Users,
  KeyRound
} from 'lucide-react';
import {
  REMOTE,
  getClient,
  loadAll,
  snapshotOf,
  pushChanges,
  seedIfEmpty,
  signIn,
  signUp,
  fetchProfile,
  updateProfile,
  changePassword,
  loadCustomers,
  setCustomerLocked
} from './db.js';

// ============================================================================
// INITIAL DATA & CONSTANTS - METRO QUÝ CÔNG
// ============================================================================

const STORAGE_KEY = 'metro_quy_cong_state_v2';
// Mỗi trang (khách / admin) có phiên đăng nhập riêng, nhưng dùng chung dữ liệu hệ thống
const SESSION_KEY = (mode) => `metro_quy_cong_session_${mode}`;

const DEMO_CUSTOMER_UUID = '00000000-0000-0000-0000-0000000000c1';

const DEMO_ACCOUNTS = [
  {
    id: 'u-mqc-cust-1',
    name: 'Vũ Quý Công',
    email: 'khachhang@metroquycong.vn',
    password: '123456',
    role: 'customer'
  },
  {
    id: 'u-mqc-admin-1',
    name: 'Quản trị viên Metro Quý Công',
    email: 'admin@metroquycong.vn',
    password: '123456',
    role: 'admin'
  }
];

const INITIAL_STATIONS = [
  { id: 'MQC-ST01', name: 'Ga Quý Công Trung Tâm', line: 'Tuyến Metro Quý Công 01', hours: '05:00 - 23:30', status: 'Hoạt động' },
  { id: 'MQC-ST02', name: 'Ga Nhà Hát Thành Phố', line: 'Tuyến Metro Quý Công 01', hours: '05:00 - 23:30', status: 'Hoạt động' },
  { id: 'MQC-ST03', name: 'Ga Ba Son', line: 'Tuyến Metro Quý Công 01', hours: '05:00 - 23:30', status: 'Hoạt động' },
  { id: 'MQC-ST04', name: 'Ga Công Viên Văn Thánh', line: 'Tuyến Metro Quý Công 01', hours: '05:00 - 23:30', status: 'Hoạt động' },
  { id: 'MQC-ST05', name: 'Ga Tân Cảng', line: 'Tuyến Metro Quý Công 01', hours: '05:00 - 23:30', status: 'Hoạt động' },
  { id: 'MQC-ST06', name: 'Ga Thảo Điền', line: 'Tuyến Metro Quý Công 01', hours: '05:00 - 23:30', status: 'Hoạt động' },
  { id: 'MQC-ST07', name: 'Ga An Phú', line: 'Tuyến Metro Quý Công 01', hours: '05:00 - 23:30', status: 'Bảo trì' },
  { id: 'MQC-ST08', name: 'Ga Rạch Chiếc', line: 'Tuyến Metro Quý Công 01', hours: '05:00 - 23:30', status: 'Hoạt động' },
  { id: 'MQC-ST09', name: 'Ga Phước Long', line: 'Tuyến Metro Quý Công 01', hours: '05:00 - 23:30', status: 'Hoạt động' },
  { id: 'MQC-ST10', name: 'Ga Bình Thái', line: 'Tuyến Metro Quý Công 01', hours: '05:00 - 23:30', status: 'Hoạt động' },
  { id: 'MQC-ST11', name: 'Ga Thủ Đức', line: 'Tuyến Metro Quý Công 01', hours: '05:00 - 23:30', status: 'Hoạt động' },
  { id: 'MQC-ST12', name: 'Ga Khu Công Nghệ Cao', line: 'Tuyến Metro Quý Công 01', hours: '05:00 - 23:30', status: 'Hoạt động' },
  { id: 'MQC-ST13', name: 'Ga Đại Học Quốc Gia', line: 'Tuyến Metro Quý Công 01', hours: '05:00 - 23:30', status: 'Hoạt động' },
  { id: 'MQC-ST14', name: 'Ga Bến Xe Suối Tiên', line: 'Tuyến Metro Quý Công 01', hours: '05:00 - 23:30', status: 'Hoạt động' }
];


// Đơn hàng mẫu trong 7 ngày gần nhất (sinh cố định) để biểu đồ doanh thu tính từ dữ liệu thật
const DAY_MS = 24 * 60 * 60 * 1000;
const formatDateTime = (ts) => {
  const d = new Date(ts);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
// Không còn đơn mẫu: biểu đồ doanh thu bắt đầu từ 0 và chỉ tăng khi có khách mua vé thật.
const INITIAL_ORDERS = [];

const TICKET_TYPES = [
  { label: 'Vé lượt', sub: '1 lần đi theo chặng' },
  { label: 'Vé ngày', sub: 'Không giới hạn 24h' },
  { label: 'Vé tháng', sub: '30 ngày liên tiếp' }
];

const INITIAL_PROMO_CODES = [
  { code: 'METRO10', type: 'percent', value: 10, description: 'Giảm 10% tổng hóa đơn', active: true },
  { code: 'QUYCONG20', type: 'percent', value: 20, description: 'Giảm 20% mừng khai trương', active: true },
  { code: 'FREE5K', type: 'fixed', value: 5000, description: 'Giảm trực tiếp 5.000đ', active: true }
];

const PAYMENT_METHODS = ['Ví điện tử', 'QR Banking', 'Thẻ nội địa'];

const UNIVERSITIES = [
  'Trường Đại học Thăng Long',
  'Đại học Bách khoa Hà Nội',
  'Đại học Quốc gia Hà Nội',
  'Trường Đại học Kinh tế Quốc dân',
  'Trường Đại học Xây dựng Hà Nội',
  'Trường Đại học Giao thông Vận tải',
  'Trường Đại học Công nghiệp Hà Nội',
  'Học viện Công nghệ Bưu chính Viễn thông',
  'Trường Đại học Thương mại',
  'Trường Đại học Mở Hà Nội'
];

// ============================================================================
// HELPER COMPONENTS
// ============================================================================

const DAY_TICKET_MS = 24 * 60 * 60 * 1000;
const MONTH_TICKET_MS = 30 * 24 * 60 * 60 * 1000;
// Vé ngày: không giới hạn lượt trong 24 giờ. Vé tháng: không giới hạn lượt trong 30 ngày liên tiếp.
const isUnlimitedTicket = (o) => Boolean(o) && (o.ticketType === 'Vé ngày' || o.ticketType === 'Vé tháng');
const getTicketExpiryTs = (o) => {
  if (!isUnlimitedTicket(o)) return null;
  if (o.expiresTimestamp) return o.expiresTimestamp;
  return (o.createdTimestamp || 0) + (o.ticketType === 'Vé ngày' ? DAY_TICKET_MS : MONTH_TICKET_MS);
};
const isTicketExpired = (o, now) => {
  const ts = getTicketExpiryTs(o);
  return ts !== null && now > ts;
};
const formatExpiry = (ts) => {
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};


/**
 * Deterministic SVG QR Code visualizer based on ticket ID string
 */
function TicketQRCode({ code, size = 140 }) {
  const grid = useMemo(() => {
    const cells = [];
    let hash = 0;
    for (let i = 0; i < code.length; i++) {
      hash = (hash * 31 + code.charCodeAt(i)) % 999983;
    }
    const dim = 11;
    for (let r = 0; r < dim; r++) {
      for (let c = 0; c < dim; c++) {
        // Finder patterns in 3 corners
        const isTopLeft = r < 3 && c < 3;
        const isTopRight = r < 3 && c >= dim - 3;
        const isBottomLeft = r >= dim - 3 && c < 3;
        if (isTopLeft || isTopRight || isBottomLeft) {
          cells.push({ r, c, active: true });
        } else {
          const val = (hash + r * 17 + c * 31 + r * c) % 3;
          cells.push({ r, c, active: val === 0 });
        }
      }
    }
    return cells;
  }, [code]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 110 110"
      className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm"
    >
      {grid.map((cell, idx) =>
        cell.active ? (
          <rect
            key={idx}
            x={cell.c * 10}
            y={cell.r * 10}
            width="9"
            height="9"
            rx="1.5"
            fill="#0f172a"
          />
        ) : null
      )}
    </svg>
  );
}

// Mã QR thanh toán demo: quét bằng điện thoại sẽ hiện dòng chữ giải thích (không có tiền thật).
const DEMO_PAY_QR = ["111111101111001000101000111110100000101111111", "100000100010011101010001100000001101001000001", "101110100001101010011011000101001101001011101", "101110101001111010000110010011010001101011101", "101110101100110101001111111001110111101011101", "100000101110001101011000101010000100001000001", "111111101010101010101010101010101010101111111", "000000001101100011101000100111001100000000000", "100010111011010111011111101100111101111111001", "111001010100010100111101101001110001111111011", "011111100100100010010011000101111101001000110", "011100001100101101000010011111001111000101010", "011000110011110001101110100111111100001100000", "100111000000111100111110001011110001101010110", "000110111011010100001100001000111101011001100", "100001001010011010100000001001000010101110010", "001001101000100110100001010100101001101101110", "111011011001101100000110011000110101101001001", "101011100101111011000001001111111110000010010", "100100000010011000010011011100101110010100000", "011011111110100101101111110101111010111110001", "001110001001111101001000100001111101100011111", "010010101100001101011010100111111100101010010", "110010001000110010011000111111101111100010010", "100011111010110000111111110100111000111111100", "011010001001011111101001001001111101000101011", "011111101100000101100100000010110111000111110", "100010001000110111011000011111001110001011010", "101011101111110001001100110000101000111000000", "110000000101010101110000101001101101011101100", "010001110000010101110011001110100100010100010", "111100001010110011011110111000100100110111010", "111011101010000111101100000101101000110010001", "011011000100000001100111011000100100101100101", "000010110010000111000111101011111111100000110", "011110001010011101010010000000101111101000000", "100110110001101001011111101101001110111110011", "000000001010011111111000111000101101100011111", "111111101011010001101010110111110101101011010", "100000100100100110011000101010010111100010010", "101110101110111000111111111100101110111111101", "101110100000000011111001011001101101001100110", "101110100001011001101010101110100110010011010", "100000100110010010100111110111001111110110000", "111111101011100111001100100000101011011000101"];

function DemoPayQr({ size = 170 }) {
  const n = DEMO_PAY_QR.length;
  const q = 3; // viền trắng quanh mã
  const d = DEMO_PAY_QR.map((row, y) =>
    [...row.matchAll(/1+/g)].map((m) => `M${m.index + q},${y + q}h${m[0].length}v1h-${m[0].length}z`).join('')
  ).join('');
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${n + 2 * q} ${n + 2 * q}`}
      shapeRendering="crispEdges"
      className="bg-white rounded-xl border border-slate-200 shadow-sm"
    >
      <path d={d} fill="#0f172a" />
    </svg>
  );
}

/**
 * Khung mã QR thanh toán (mô phỏng): khách xem mã, rồi bấm xác nhận mới được xuất vé / thêm chuyến.
 */
function PaymentQrBox({ code, amount, method }) {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col items-center text-center gap-2">
      <DemoPayQr size={170} />
      <p className="text-xs text-slate-500">Quét mã QR để thanh toán (mã demo, quét bằng điện thoại sẽ hiện nội dung giải thích)</p>
      <p className="text-xl font-extrabold text-blue-700">{amount.toLocaleString('vi-VN')}đ</p>
      <p className="text-[11px] text-slate-500">
        Hình thức: <b>{method}</b> • Nội dung: <b>{code}</b>
      </p>
      <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
        Bản mô phỏng, không trừ tiền thật. Bấm "Xác nhận đã thanh toán" để hoàn tất.
      </p>
    </div>
  );
}

const PAYMENT_QR_SECONDS = 300; // mã QR có hiệu lực 5 phút

/**
 * Bước thanh toán dùng chung (mua vé và mua thêm chuyến): hiện mã QR có đếm ngược,
 * khách xác nhận để hoàn tất, hoặc gặp kịch bản không thành công (mã hết hạn, giao dịch bị từ chối).
 * Khi không thành công: không tạo đơn, không trừ tiền, không dùng mã giảm giá.
 */
function PaymentStep({ code, amount, method, promoCode, note, onSuccess, onCancel }) {
  const [secondsLeft, setSecondsLeft] = useState(PAYMENT_QR_SECONDS);
  const [failReason, setFailReason] = useState(null); // null | 'expired' | 'declined'

  useEffect(() => {
    if (failReason) return undefined;
    const t = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [failReason]);

  useEffect(() => {
    if (!failReason && secondsLeft <= 0) setFailReason('expired');
  }, [secondsLeft, failReason]);

  const retry = () => {
    setSecondsLeft(PAYMENT_QR_SECONDS);
    setFailReason(null);
  };

  if (failReason) {
    return (
      <div className="space-y-3" data-testid="payment-failed">
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-center space-y-1.5">
          <div className="mx-auto w-11 h-11 rounded-full bg-rose-100 flex items-center justify-center">
            <X className="w-6 h-6 text-rose-600" />
          </div>
          <h4 className="text-sm font-extrabold text-rose-800">Thanh toán không thành công</h4>
          <p className="text-xs text-rose-700">
            {failReason === 'expired'
              ? 'Mã QR đã hết hạn sau 5 phút mà chưa nhận được thanh toán.'
              : 'Giao dịch bị ngân hàng từ chối (có thể do không đủ số dư hoặc bạn đã hủy trên ứng dụng).'}
          </p>
        </div>
        <ul className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1 list-disc list-inside">
          <li>Chưa có khoản tiền nào bị trừ.</li>
          <li>Vé chưa được xuất.</li>
          {promoCode && <li>Mã giảm giá {promoCode} chưa bị tính là đã dùng, bạn có thể dùng lại.</li>}
        </ul>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
          >
            Quay lại chỉnh đơn
          </button>
          <button
            type="button"
            onClick={retry}
            className="py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold shadow"
          >
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  return (
    <div className="space-y-4">
      <PaymentQrBox code={code} amount={amount} method={method} />
      <p className="text-center text-xs font-bold text-slate-600" data-testid="payment-countdown">
        Mã QR hết hạn sau <span className={secondsLeft <= 30 ? 'text-rose-600' : 'text-blue-700'}>{mm}:{ss}</span>
      </p>
      {note}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
        >
          Hủy
        </button>
        <button
          type="button"
          onClick={onSuccess}
          className="py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold shadow"
        >
          Xác nhận đã thanh toán
        </button>
      </div>
      <button
        type="button"
        onClick={() => setFailReason('declined')}
        className="w-full text-[11px] font-bold text-rose-600 hover:underline"
      >
        Mô phỏng: thanh toán không thành công
      </button>
    </div>
  );
}

// ============================================================================
// TRANG CHỦ (chỉ web khách hàng, hiện trước màn hình đăng nhập)
// ============================================================================
function LandingPage({ onLogin, onRegister }) {
  const features = [
    {
      icon: Ticket,
      title: 'Đặt vé trực tuyến',
      text: 'Chọn ga đi, ga đến và loại vé, hệ thống tự tính giá và áp mã giảm giá.'
    },
    {
      icon: QrCode,
      title: 'Vé điện tử có mã QR',
      text: 'Vé nằm sẵn trong mục "Vé của tôi", có mã QR để quét khi qua cổng ga.'
    },
    {
      icon: RefreshCw,
      title: 'Hoàn vé theo quy định',
      text: 'Hoàn vé ngay trên web, có đếm ngược thời gian còn lại được hoàn.'
    }
  ];
  const tickets = [
    { name: 'Vé lượt', refund: 'Hoàn trong 15 phút kể từ lúc mua', note: 'Đi một chuyến giữa hai ga' },
    { name: 'Vé ngày', refund: 'Hoàn trong 24 giờ kể từ lúc mua', note: 'Đi không giới hạn trong ngày' },
    {
      name: 'Vé tháng',
      refund: 'Hoàn trong 3 ngày kể từ lúc mua',
      note: '200.000đ; sinh viên chỉ 100.000đ'
    }
  ];
  const steps = [
    'Đăng ký hoặc đăng nhập tài khoản',
    'Chọn ga đi, ga đến, loại vé và nhập mã giảm giá',
    'Thanh toán và nhận vé QR trong "Vé của tôi"'
  ];
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">
      <header className="bg-slate-900 text-white">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-teal-500 flex items-center justify-center">
              <Train className="w-5 h-5 text-white" />
            </div>
            <span className="font-extrabold tracking-tight">
              Metro <span className="text-teal-400">Quý Công</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onLogin}
              className="px-4 py-2 rounded-xl text-sm font-bold text-white hover:bg-white/10 transition-all"
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={onRegister}
              className="px-4 py-2 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white transition-all"
            >
              Đăng ký
            </button>
          </div>
        </div>
      </header>

      <section className="bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 text-white">
        <div className="max-w-5xl mx-auto px-4 py-16 sm:py-24 text-center">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            Mua vé tàu điện Metro
            <br />
            <span className="text-teal-400">nhanh, gọn, ngay trên web</span>
          </h1>
          <p className="mt-5 text-slate-300 text-sm sm:text-base max-w-2xl mx-auto">
            Chọn ga, chọn loại vé, nhận vé QR và hoàn vé khi cần. Không phải xếp hàng tại quầy.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onRegister}
              className="px-6 py-3 rounded-2xl bg-teal-500 hover:bg-teal-600 text-slate-900 font-extrabold text-sm shadow-lg flex items-center gap-2 transition-all"
            >
              Đặt vé ngay <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onLogin}
              className="px-6 py-3 rounded-2xl border border-white/30 hover:bg-white/10 font-bold text-sm transition-all"
            >
              Tôi đã có tài khoản
            </button>
          </div>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 py-12">
        <h2 className="text-xl sm:text-2xl font-extrabold text-center">Tính năng chính</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                <f.icon className="w-5 h-5" />
              </div>
              <h3 className="mt-3 font-bold">{f.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white border-y border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-12">
          <h2 className="text-xl sm:text-2xl font-extrabold text-center">Các loại vé và chính sách hoàn vé</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {tickets.map((t) => (
              <div key={t.name} className="rounded-2xl border border-slate-200 p-5">
                <h3 className="font-extrabold text-blue-700">{t.name}</h3>
                <p className="mt-1 text-sm text-slate-600">{t.note}</p>
                <p className="mt-3 text-xs font-semibold text-teal-700 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> {t.refund}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-slate-500 text-center">
            Vé chỉ được hoàn khi chưa quét qua cổng ga.
          </p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 py-12">
        <h2 className="text-xl sm:text-2xl font-extrabold text-center">Cách mua vé</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {steps.map((text, i) => (
            <li key={text} className="bg-white rounded-2xl border border-slate-200 p-5 flex gap-3">
              <span className="w-8 h-8 shrink-0 rounded-full bg-slate-900 text-white font-extrabold text-sm flex items-center justify-center">
                {i + 1}
              </span>
              <span className="text-sm text-slate-700">{text}</span>
            </li>
          ))}
        </ol>
      </section>

      <footer className="bg-slate-900 text-slate-400 text-xs">
        <div className="max-w-5xl mx-auto px-4 py-6 text-center">
          Dự án học phần "Xây dựng hệ thống bán vé tàu điện Metro" • Bản mô phỏng, chưa có thanh toán thật.
        </div>
      </footer>
    </div>
  );
}

// ============================================================================
// MAIN APPLICATION
// ============================================================================

export default function App({ mode = 'customer' }) {
  const isAdminSite = mode === 'admin';
  const savedPersistedState = useMemo(() => {
    if (REMOTE) return null; // dữ liệu lấy từ Supabase, không dùng localStorage
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const lastSerializedRef = useRef('');

  // --- Auth State ---
  const [users, setUsers] = useState(() => {
    if (REMOTE) return [];
    if (savedPersistedState?.users?.length) return savedPersistedState.users;
    try {
      const legacy = localStorage.getItem('metro_users');
      return legacy ? JSON.parse(legacy) : DEMO_ACCOUNTS;
    } catch {
      return DEMO_ACCOUNTS;
    }
  });

  const [currentUser, setCurrentUser] = useState(() => {
    if (REMOTE) return null; // chế độ Supabase: phiên do Supabase Auth quản lý
    try {
      const raw = localStorage.getItem(SESSION_KEY(mode));
      const u = raw ? JSON.parse(raw) : null;
      // Chỉ giữ phiên nếu đúng loại tài khoản của trang này
      if (u && (u.role === 'admin') === isAdminSite) return u;
      return null;
    } catch {
      return null;
    }
  });

  // --- Auth Form State ---
  const [authTab, setAuthTab] = useState('login'); // 'login' | 'register'
  const [showLanding, setShowLanding] = useState(true); // trang chủ trước đăng nhập (chỉ web khách)
  const [bootWait, setBootWait] = useState(true); // chờ tối đa 2,5 giây để khôi phục phiên rồi hiện trang chủ
  useEffect(() => {
    const t = setTimeout(() => setBootWait(false), 2500);
    return () => clearTimeout(t);
  }, []);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [authError, setAuthError] = useState('');
  // Tài khoản của tôi (sửa thông tin, đổi mật khẩu)
  const [accountOpen, setAccountOpen] = useState(false);
  const [profName, setProfName] = useState('');
  const [profPhone, setProfPhone] = useState('');
  const [pwOld, setPwOld] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [pwNew2, setPwNew2] = useState('');
  const [accountMsg, setAccountMsg] = useState(null);
  // Admin: quản lý khách hàng
  const [customers, setCustomers] = useState([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [expandedCustomer, setExpandedCustomer] = useState(null);

  // --- App Data State ---
  const [stations, setStations] = useState(() =>
    savedPersistedState?.stations?.length ? savedPersistedState.stations : INITIAL_STATIONS
  );
  const [baseFarePerStation, setBaseFarePerStation] = useState(() =>
    typeof savedPersistedState?.baseFarePerStation === 'number'
      ? savedPersistedState.baseFarePerStation
      : 2000
  );
  const [orders, setOrders] = useState(() => {
    if (REMOTE) return [];
    if (savedPersistedState?.orders?.length) return savedPersistedState.orders;
    try {
      const legacy = localStorage.getItem('metro_orders');
      return legacy ? JSON.parse(legacy) : INITIAL_ORDERS;
    } catch {
      return INITIAL_ORDERS;
    }
  });
  const [promoCodes, setPromoCodes] = useState(() =>
    savedPersistedState?.promoCodes?.length ? savedPersistedState.promoCodes : INITIAL_PROMO_CODES
  );
  const [savedPromos, setSavedPromos] = useState(() =>
    Array.isArray(savedPersistedState?.savedPromos) ? savedPersistedState.savedPromos : []
  );

  // --- Navigation State ---
  const [customerTab, setCustomerTab] = useState('book'); // 'book' | 'tickets' | 'routes'
  const [adminTab, setAdminTab] = useState('dashboard'); // 'dashboard' | 'stations' | 'orders' | 'customers'
  const [showNotifications, setShowNotifications] = useState(false);

  // --- Booking Form State ---
  const [fromStation, setFromStation] = useState(() =>
    savedPersistedState?.stations?.[0]?.name || INITIAL_STATIONS[0].name
  );
  const [toStation, setToStation] = useState(() =>
    savedPersistedState?.stations?.[5]?.name || INITIAL_STATIONS[5].name
  );
  const [ticketType, setTicketType] = useState('Vé lượt');
  const [quantity, setQuantity] = useState(1);
  const [isStudentDiscount, setIsStudentDiscount] = useState(false);
  const [studentUniversity, setStudentUniversity] = useState('');
  const [studentIdCode, setStudentIdCode] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('QR Banking');
  const [agreeNoRefund, setAgreeNoRefund] = useState(false);
  const [generatedTicket, setGeneratedTicket] = useState(null);
  const [inspectedTicket, setInspectedTicket] = useState(null);
  const [addTripTicket, setAddTripTicket] = useState(null);
  const [paymentPending, setPaymentPending] = useState(null); // đơn đang chờ khách xác nhận thanh toán
  const [nowTick, setNowTick] = useState(Date.now());

  // --- Admin Station, Promo & Fare State ---
  const [newStationName, setNewStationName] = useState('');
  const [newStationHours, setNewStationHours] = useState('05:00 - 23:30');
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoType, setNewPromoType] = useState('percent');
  const [newPromoValue, setNewPromoValue] = useState('15');
  const [newPromoDesc, setNewPromoDesc] = useState('');
  const [fareInput, setFareInput] = useState(() =>
    typeof savedPersistedState?.baseFarePerStation === 'number'
      ? String(savedPersistedState.baseFarePerStation)
      : '2000'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [routeView, setRouteView] = useState('map');
  const [orderSearch, setOrderSearch] = useState('');
  const [editingStation, setEditingStation] = useState(null); // { id, name, hours }
  const [editingPromo, setEditingPromo] = useState(null); // { code, type, value, description }
  const [orderStatusFilter, setOrderStatusFilter] = useState('all'); // 'all' | 'Còn hiệu lực' | 'Đã qua cổng'

  // --- Toast Notification State ---
  const [toast, setToast] = useState(null);

  // Persist unified Metro Quý Công state in localStorage
  useEffect(() => {
    if (REMOTE) return;
    try {
      const payload = {
        users,
        stations,
        orders,
        promoCodes,
        savedPromos,
        baseFarePerStation
      };
      const text = JSON.stringify(payload);
      lastSerializedRef.current = text;
      localStorage.setItem(STORAGE_KEY, text);
    } catch {
      // ignore storage errors
    }
  }, [users, stations, orders, promoCodes, savedPromos, baseFarePerStation]);

  // Lưu phiên đăng nhập riêng cho từng trang
  useEffect(() => {
    if (REMOTE) return;
    try {
      if (currentUser) localStorage.setItem(SESSION_KEY(mode), JSON.stringify(currentUser));
      else localStorage.removeItem(SESSION_KEY(mode));
    } catch {
      // ignore storage errors
    }
  }, [currentUser, mode]);

  // Đồng bộ dữ liệu giữa trang khách và trang admin khi mở ở 2 tab
  useEffect(() => {
    if (REMOTE) return undefined;
    const onStorage = (e) => {
      if (e.key !== STORAGE_KEY || !e.newValue || e.newValue === lastSerializedRef.current) return;
      try {
        const d = JSON.parse(e.newValue);
        lastSerializedRef.current = e.newValue;
        if (Array.isArray(d.users)) setUsers(d.users);
        if (Array.isArray(d.stations)) setStations(d.stations);
        if (Array.isArray(d.orders)) setOrders(d.orders);
        if (Array.isArray(d.promoCodes)) setPromoCodes(d.promoCodes);
        if (Array.isArray(d.savedPromos)) setSavedPromos(d.savedPromos);
        if (typeof d.baseFarePerStation === 'number') setBaseFarePerStation(d.baseFarePerStation);
      } catch {
        // ignore
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  // Hai website tách riêng: trang khách chỉ có giao diện khách, trang admin chỉ có giao diện admin

  // ==========================================================================
  // BACKEND SUPABASE (chỉ chạy khi có VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY)
  // ==========================================================================
  const sbRef = useRef(null);
  const snapRef = useRef(null);
  const writeChainRef = useRef(Promise.resolve());
  const writingRef = useRef(0);
  const userRef = useRef(null);
  const [dbReady, setDbReady] = useState(!REMOTE);
  const [dbError, setDbError] = useState('');
  userRef.current = currentUser;

  const applyRemote = (d) => {
    setStations(d.stations.length ? d.stations : []);
    setPromoCodes(d.promoCodes);
    setOrders(d.orders);
    setSavedPromos(d.savedPromos);
    if (typeof d.baseFarePerStation === 'number') {
      setBaseFarePerStation(d.baseFarePerStation);
      setFareInput(String(d.baseFarePerStation));
    }
    snapRef.current = snapshotOf({
      stations: d.stations,
      promoCodes: d.promoCodes,
      orders: d.orders,
      savedPromos: d.savedPromos,
      baseFarePerStation: typeof d.baseFarePerStation === 'number' ? d.baseFarePerStation : baseFarePerStation
    });
  };

  const refreshRemote = async (user) => {
    const sb = sbRef.current;
    let d = await loadAll(sb, user);
    if (user?.role === 'admin' && d.stations.length === 0) {
      // Lần đầu: admin gieo dữ liệu mẫu (ga, mã giảm giá, đơn hàng mẫu)
      await seedIfEmpty(sb, {
        stations: INITIAL_STATIONS,
        promoCodes: INITIAL_PROMO_CODES,
        baseFarePerStation: 2000,
        orders: INITIAL_ORDERS.map((o) =>
          o.userId === 'u-mqc-cust-1' ? { ...o, userId: DEMO_CUSTOMER_UUID } : o
        )
      });
      d = await loadAll(sb, user);
    }
    applyRemote(d);
  };

  // Khởi động: khôi phục phiên (nếu có) và tải dữ liệu
  useEffect(() => {
    if (!REMOTE) return undefined;
    let alive = true;
    (async () => {
      try {
        sbRef.current = getClient(mode);
        const { data } = await sbRef.current.auth.getSession();
        let user = null;
        if (data.session) {
          const prof = await fetchProfile(sbRef.current, data.session.user.id);
          if (prof && !prof.locked && (prof.role === 'admin') === isAdminSite) user = prof;
          else await sbRef.current.auth.signOut();
        }
        if (!alive) return;
        setCurrentUser(user);
        await refreshRemote(user);
        if (alive) setDbReady(true);
      } catch (err) {
        if (alive) setDbError(err.message);
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mỗi khi dữ liệu trong giao diện đổi, đẩy phần thay đổi lên server
  useEffect(() => {
    if (!REMOTE || !dbReady || !snapRef.current) return;
    const next = { stations, promoCodes, orders, savedPromos, baseFarePerStation };
    const prev = snapRef.current;
    snapRef.current = snapshotOf(next);
    writingRef.current += 1;
    writeChainRef.current = writeChainRef.current
      .then(() => pushChanges(sbRef.current, userRef.current, prev, next))
      .catch(async (err) => {
        setDbError(`Không lưu được lên máy chủ: ${err.message}`);
        try {
          await refreshRemote(userRef.current); // trả giao diện về đúng dữ liệu trên server
        } catch {
          // ignore
        }
      })
      .finally(() => {
        writingRef.current -= 1;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stations, promoCodes, orders, savedPromos, baseFarePerStation, dbReady]);

  // Cập nhật định kỳ để máy khác thấy thay đổi (khách đặt vé, admin sửa giá, ...)
  useEffect(() => {
    if (!REMOTE || !dbReady) return undefined;
    const timer = setInterval(async () => {
      if (writingRef.current > 0 || document.hidden) return;
      try {
        const d = await loadAll(sbRef.current, userRef.current);
        if (writingRef.current > 0) return;
        const incoming = snapshotOf({
          stations: d.stations,
          promoCodes: d.promoCodes,
          orders: d.orders,
          savedPromos: d.savedPromos,
          baseFarePerStation: d.baseFarePerStation ?? snapRef.current.baseFarePerStation
        });
        const cur = snapRef.current;
        const same =
          JSON.stringify([...incoming.stations]) === JSON.stringify([...cur.stations]) &&
          JSON.stringify([...incoming.promoCodes]) === JSON.stringify([...cur.promoCodes]) &&
          JSON.stringify([...incoming.orders]) === JSON.stringify([...cur.orders]) &&
          JSON.stringify([...incoming.savedPromos]) === JSON.stringify([...cur.savedPromos]) &&
          incoming.baseFarePerStation === cur.baseFarePerStation;
        if (!same) applyRemote(d);
      } catch {
        // mạng chập chờn: bỏ qua, lần sau thử lại
      }
    }, 8000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dbReady]);

  const portal = mode;

  // Nếu ga đang chọn bị đổi tên / xóa / chuyển sang bảo trì thì tự chọn ga hoạt động khác
  useEffect(() => {
    const active = stations.filter((s) => s.status === 'Hoạt động');
    if (active.length === 0) return;
    if (!active.some((s) => s.name === fromStation)) {
      setFromStation(active[0].name);
    }
    if (!active.some((s) => s.name === toStation)) {
      const alt = active.find((s) => s.name !== fromStation) || active[0];
      setToStation(alt.name);
    }
  }, [stations, fromStation, toStation]);

  // 1-second timer for live refund countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Keep inspected ticket in sync if its usage status changes
  useEffect(() => {
    if (!inspectedTicket) return;
    const latest = orders.find((o) => o.id === inspectedTicket.id);
    if (latest) {
      setInspectedTicket(latest);
    }
  }, [orders, inspectedTicket]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  // --- Auth Handlers ---
  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (REMOTE) {
      try {
        const sb = sbRef.current || getClient(mode);
        const authUser = await signIn(sb, loginEmail.trim(), loginPassword);
        const prof = await fetchProfile(sb, authUser.id);
        if (!prof) throw new Error('Tài khoản chưa có hồ sơ trong hệ thống.');
        if (isAdminSite && prof.role !== 'admin') {
          await sb.auth.signOut();
          throw new Error('Đây là cổng dành cho quản trị viên. Tài khoản khách hàng vui lòng đăng nhập tại trang chủ.');
        }
        if (!isAdminSite && prof.role === 'admin') {
          await sb.auth.signOut();
          throw new Error('Tài khoản quản trị vui lòng đăng nhập tại trang Admin (đường dẫn /admin).');
        }
        if (prof.locked) {
          await sb.auth.signOut();
          throw new Error('Tài khoản này đã bị khóa. Vui lòng liên hệ quản trị viên.');
        }
        await refreshRemote(prof);
        setDbError('');
        setDbReady(true);
        setCurrentUser(prof);
        showToast(`Chào mừng ${prof.name} đến với Metro Quý Công!`);
      } catch (err) {
        setAuthError(err.message);
      }
      return;
    }
    const found = users.find(
      (u) => u.email.toLowerCase() === loginEmail.trim().toLowerCase() && u.password === loginPassword
    );
    if (!found) {
      setAuthError('Email hoặc mật khẩu không chính xác!');
      return;
    }
    if (found.locked) {
      setAuthError('Tài khoản này đã bị khóa. Vui lòng liên hệ quản trị viên.');
      return;
    }
    if (isAdminSite && found.role !== 'admin') {
      setAuthError('Đây là cổng dành cho quản trị viên. Tài khoản khách hàng vui lòng đăng nhập tại trang chủ.');
      return;
    }
    if (!isAdminSite && found.role === 'admin') {
      setAuthError('Tài khoản quản trị vui lòng đăng nhập tại trang Admin (đường dẫn /admin).');
      return;
    }
    setCurrentUser(found);
    showToast(`Chào mừng ${found.name} đến với Metro Quý Công!`);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!regName.trim() || !regEmail.trim() || !regPassword) {
      setAuthError('Vui lòng điền đầy đủ thông tin.');
      return;
    }
    if (regPassword.length < 6) {
      setAuthError('Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }
    if (regPassword !== regConfirm) {
      setAuthError('Mật khẩu xác nhận không khớp.');
      return;
    }
    if (REMOTE) {
      try {
        const sb = sbRef.current || getClient(mode);
        const res = await signUp(sb, regName.trim(), regEmail.trim().toLowerCase(), regPassword);
        if (!res.session) {
          setAuthError('Đã gửi email xác nhận. Hãy bấm liên kết trong email rồi đăng nhập.');
          return;
        }
        const prof = await fetchProfile(sb, res.user.id);
        await refreshRemote(prof);
        setDbError('');
        setDbReady(true);
        setCurrentUser(prof);
        showToast('Đăng ký tài khoản Metro Quý Công thành công!');
      } catch (err) {
        setAuthError(err.message);
      }
      return;
    }
    if (users.some((u) => u.email.toLowerCase() === regEmail.trim().toLowerCase())) {
      setAuthError('Email này đã được đăng ký.');
      return;
    }

    const newUser = {
      id: `u-mqc-${Date.now()}`,
      name: regName.trim(),
      email: regEmail.trim().toLowerCase(),
      password: regPassword,
      role: 'customer'
    };
    setUsers((prev) => [...prev, newUser]);
    setCurrentUser(newUser);
    showToast('Đăng ký tài khoản Metro Quý Công thành công!');
  };

  // --- Tài khoản của tôi ---
  const openAccount = () => {
    setProfName(currentUser.name || '');
    setProfPhone(currentUser.phone || '');
    setPwOld('');
    setPwNew('');
    setPwNew2('');
    setAccountMsg(null);
    setAccountOpen(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const name = profName.trim();
    const phone = profPhone.trim();
    if (!name) {
      setAccountMsg({ type: 'error', section: 'profile', text: 'Họ tên không được để trống.' });
      return;
    }
    if (phone && !/^[0-9+\s().-]{8,15}$/.test(phone)) {
      setAccountMsg({ type: 'error', section: 'profile', text: 'Số điện thoại không hợp lệ (8–15 chữ số).' });
      return;
    }
    try {
      if (REMOTE) await updateProfile(sbRef.current, currentUser.id, { name, phone });
      else setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? { ...u, name, phone } : u)));
      setCurrentUser((prev) => ({ ...prev, name, phone }));
      setAccountMsg({ type: 'ok', section: 'profile', text: 'Đã lưu thông tin tài khoản.' });
    } catch (err) {
      setAccountMsg({ type: 'error', section: 'profile', text: err.message });
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    const fail = (text) => setAccountMsg({ type: 'error', section: 'password', text });
    if (!pwOld) return fail('Vui lòng nhập mật khẩu hiện tại.');
    if (pwNew.length < 6) return fail('Mật khẩu mới phải có ít nhất 6 ký tự.');
    if (pwNew !== pwNew2) return fail('Mật khẩu xác nhận không khớp.');
    if (pwNew === pwOld) return fail('Mật khẩu mới phải khác mật khẩu hiện tại.');
    try {
      if (REMOTE) {
        await changePassword(sbRef.current, currentUser.email, pwOld, pwNew);
      } else {
        const me = users.find((u) => u.id === currentUser.id);
        if (!me || me.password !== pwOld) return fail('Mật khẩu hiện tại không đúng.');
        setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? { ...u, password: pwNew } : u)));
        setCurrentUser((prev) => ({ ...prev, password: pwNew }));
      }
      setPwOld('');
      setPwNew('');
      setPwNew2('');
      setAccountMsg({ type: 'ok', section: 'password', text: 'Đã đổi mật khẩu thành công.' });
    } catch (err) {
      fail(err.message);
    }
  };

  // --- Admin: quản lý khách hàng ---
  const refreshCustomers = async () => {
    if (!REMOTE || !sbRef.current) return;
    try {
      setCustomers(await loadCustomers(sbRef.current));
    } catch (err) {
      showToast(`Không tải được danh sách khách: ${err.message}`, 'error');
    }
  };

  const handleToggleLock = async (c) => {
    const next = !c.locked;
    try {
      if (REMOTE) {
        await setCustomerLocked(sbRef.current, c.id, next);
        await refreshCustomers();
      } else {
        setUsers((prev) => prev.map((u) => (u.id === c.id ? { ...u, locked: next } : u)));
      }
      showToast(next ? `Đã khóa tài khoản ${c.email}.` : `Đã mở khóa tài khoản ${c.email}.`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleQuickFillDemo = (role) => {
    setAuthTab('login');
    setAuthError('');
    if (role === 'customer') {
      setLoginEmail('khachhang@metroquycong.vn');
      setLoginPassword('123456');
    } else {
      setLoginEmail('admin@metroquycong.vn');
      setLoginPassword('123456');
    }
  };

  const handleLogout = () => {
    setPaymentPending(null);
    setAddTripTicket(null);
    if (REMOTE && sbRef.current) {
      writeChainRef.current.finally(async () => {
        await sbRef.current.auth.signOut();
        userRef.current = null;
        try {
          await refreshRemote(null);
        } catch {
          // ignore
        }
      });
    }
    setCurrentUser(null);
    setGeneratedTicket(null);
    setInspectedTicket(null);
    setAgreeNoRefund(false);
    showToast('Đã đăng xuất khỏi hệ thống Metro Quý Công.');
  };

  // --- Fare Calculation ---
  const calculatedFare = useMemo(() => {
    const fromIdx = stations.findIndex((s) => s.name === fromStation);
    const toIdx = stations.findIndex((s) => s.name === toStation);
    const distance = Math.max(1, Math.abs((fromIdx === -1 ? 0 : fromIdx) - (toIdx === -1 ? 1 : toIdx)));
    const safeFareStep = Math.max(1000, Number(baseFarePerStation) || 2000);

    let unitPrice = 8000 + distance * safeFareStep;
    if (ticketType === 'Vé lượt') {
      unitPrice = 8000 + distance * safeFareStep;
    } else if (ticketType === 'Vé ngày') {
      unitPrice = 30000;
    } else if (ticketType === 'Vé tháng') {
      unitPrice = isStudentDiscount ? 100000 : 200000;
    }

    const subtotal = unitPrice * Math.max(1, quantity);
    let promoDiscount = 0;
    if (appliedPromo && appliedPromo.active) {
      if (appliedPromo.type === 'percent') {
        promoDiscount = Math.round((subtotal * appliedPromo.value) / 100);
      } else {
        promoDiscount = Math.min(subtotal, appliedPromo.value);
      }
    }

    return {
      distance,
      unitPrice,
      subtotal,
      promoDiscount,
      total: Math.max(0, subtotal - promoDiscount)
    };
  }, [fromStation, toStation, ticketType, quantity, isStudentDiscount, appliedPromo, stations, baseFarePerStation]);

  // --- Promo Code Handler ---
  // Mỗi mã giảm giá chỉ dùng 1 lần cho mỗi tài khoản. Chỉ đơn đã thanh toán mới tính; đơn đã hoàn tiền thì mã được dùng lại.
  const usedPromoCodes = useMemo(() => {
    const set = new Set();
    orders.forEach((o) => {
      if (o.promoCode && !o.isRefunded && (!currentUser || o.userId === currentUser.id)) set.add(o.promoCode);
    });
    return set;
  }, [orders, currentUser]);

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromo(null);
      showToast('Vui lòng nhập mã giảm giá!', 'error');
      return;
    }
    const found = promoCodes.find((p) => p.code === code && p.active);
    if (!found) {
      setAppliedPromo(null);
      showToast('Mã giảm giá không hợp lệ hoặc đã ngừng áp dụng!', 'error');
      return;
    }
    if (usedPromoCodes.has(found.code)) {
      setAppliedPromo(null);
      showToast(`Bạn đã dùng mã ${found.code} rồi. Mỗi mã chỉ dùng được 1 lần cho mỗi tài khoản!`, 'error');
      return;
    }
    setAppliedPromo(found);
    showToast(`Đã áp dụng mã ${found.code} (${found.description})!`);
  };

  const handleSavePromo = (code) => {
    if (savedPromos.includes(code)) return;
    setSavedPromos((prev) => [...prev, code]);
    showToast(`Đã lưu mã ${code} vào ví ưu đãi của bạn!`);
  };

  const handleUseSavedPromo = (promo) => {
    if (usedPromoCodes.has(promo.code)) {
      showToast(`Bạn đã dùng mã ${promo.code} rồi. Mỗi mã chỉ dùng được 1 lần cho mỗi tài khoản!`, 'error');
      return;
    }
    setPromoInput(promo.code);
    setAppliedPromo(promo);
    showToast(`Đã áp dụng mã ${promo.code} (${promo.description})!`);
  };

  // --- Booking Handler ---
  const handleBookTicket = (e) => {
    e.preventDefault();
    if (fromStation === toStation) {
      showToast('Ga đi và Ga đến không được trùng nhau!', 'error');
      return;
    }
    const closed = [fromStation, toStation].find(
      (name) => stations.find((st) => st.name === name)?.status !== 'Hoạt động'
    );
    if (closed) {
      showToast(`${closed} đang bảo trì, vui lòng chọn ga khác!`, 'error');
      return;
    }
    if (ticketType === 'Vé tháng' && isStudentDiscount) {
      if (!studentUniversity.trim() || !studentIdCode.trim()) {
        showToast('Vui lòng nhập đầy đủ Tên trường Đại học và Mã số sinh viên (MSSV)!', 'error');
        return;
      }
    }
    if (appliedPromo && usedPromoCodes.has(appliedPromo.code)) {
      setAppliedPromo(null);
      setPromoInput('');
      showToast(`Mã ${appliedPromo.code} đã được dùng rồi, vui lòng bỏ mã hoặc chọn mã khác!`, 'error');
      return;
    }
    if (!agreeNoRefund) {
      showToast(`Vui lòng tích chọn đồng ý với chính sách hoàn tiền trong ${getRefundWindowLabel(ticketType)}!`, 'error');
      return;
    }

    const now = new Date();
    const formattedDate = `${String(now.getDate()).padStart(2, '0')}/${String(
      now.getMonth() + 1
    ).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    const newOrder = {
      id: `MQC-${Math.floor(100000 + Math.random() * 900000)}`,
      userId: currentUser.id,
      customerName: currentUser.name,
      fromStation,
      toStation,
      ticketType,
      quantity,
      remainingTrips: quantity,
      unitPrice: calculatedFare.unitPrice,
      isStudent: ticketType === 'Vé tháng' && isStudentDiscount,
      studentUniversity: ticketType === 'Vé tháng' && isStudentDiscount ? studentUniversity.trim() : null,
      studentIdCode: ticketType === 'Vé tháng' && isStudentDiscount ? studentIdCode.trim().toUpperCase() : null,
      promoCode: appliedPromo ? appliedPromo.code : null,
      promoDiscount: calculatedFare.promoDiscount,
      totalPrice: calculatedFare.total,
      paymentMethod,
      createdAt: formattedDate,
      createdTimestamp: Date.now(),
      usageStatus: 'Còn hiệu lực',
      status: `Đã thanh toán • Hoàn tiền trong ${getRefundWindowLabel(ticketType)}`
    };

    setPaymentPending(newOrder); // hiện mã QR thanh toán; vé chỉ được xuất sau khi khách bấm xác nhận
  };

  const handleConfirmPayment = () => {
    if (!paymentPending) return;
    if (paymentPending.promoCode && usedPromoCodes.has(paymentPending.promoCode)) {
      setPaymentPending(null);
      setAppliedPromo(null);
      setPromoInput('');
      showToast(`Mã ${paymentPending.promoCode} đã được dùng ở đơn khác. Thanh toán bị hủy, chưa trừ tiền!`, 'error');
      return;
    }
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const paidOrder = {
      ...paymentPending,
      // thời hạn hoàn tiền tính từ lúc xác nhận thanh toán
      createdAt: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`,
      createdTimestamp: d.getTime()
    };
    if (isUnlimitedTicket(paidOrder)) {
      paidOrder.expiresTimestamp = d.getTime() + (paidOrder.ticketType === 'Vé ngày' ? DAY_TICKET_MS : MONTH_TICKET_MS);
    }
    setOrders((prev) => [paidOrder, ...prev]);
    setGeneratedTicket(paidOrder);
    setPaymentPending(null);
    setAgreeNoRefund(false);
    setAppliedPromo(null);
    setPromoInput('');
    showToast('Thanh toán thành công! Vé QR Metro Quý Công đã sẵn sàng.');
  };

  // --- Refund Helper & Handler ---
  // Vé lượt: hoàn tiền trong 15 phút. Vé ngày: trong 1 ngày (24 giờ). Vé tháng: trong 3 ngày.
  const SINGLE_REFUND_WINDOW_MS = 15 * 60 * 1000;
  const DAY_REFUND_WINDOW_MS = 24 * 60 * 60 * 1000;
  const MONTHLY_REFUND_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
  const getRefundWindowMs = (order) => {
    if (order && order.ticketType === 'Vé lượt') return SINGLE_REFUND_WINDOW_MS;
    if (order && order.ticketType === 'Vé ngày') return DAY_REFUND_WINDOW_MS;
    return MONTHLY_REFUND_WINDOW_MS;
  };
  const getRefundWindowLabel = (type) => {
    if (type === 'Vé lượt') return '15 phút';
    if (type === 'Vé ngày') return '1 ngày';
    return '3 ngày';
  };

  const getRefundRemainingMs = (order) => {
    if (!order || order.isRefunded) return 0;
    if (order.usageStatus !== 'Còn hiệu lực') return 0;
    if ((order.scanCount || 0) > 0) return 0; // đã quét qua cổng thì không hoàn tiền
    const tripsLeft = order.remainingTrips ?? order.quantity;
    if (tripsLeft < order.quantity) return 0; // Đã quét ít nhất 1 lượt
    const createdTs = order.createdTimestamp || 0;
    return Math.max(0, createdTs + getRefundWindowMs(order) - nowTick);
  };

  const formatCountdown = (ms) => {
    const DAY = 24 * 60 * 60 * 1000;
    const HOUR = 60 * 60 * 1000;
    const days = Math.floor(ms / DAY);
    const hours = Math.floor((ms % DAY) / HOUR);
    const mins = Math.floor((ms % HOUR) / (60 * 1000));
    const secs = Math.floor((ms % (60 * 1000)) / 1000);
    if (days > 0) return `${days} ngày ${hours} giờ`;
    if (hours > 0) return `${hours} giờ ${mins} phút`;
    return `${mins} phút ${String(secs).padStart(2, '0')} giây`;
  };

  const handleRefundTicket = (ticketId) => {
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== ticketId) return order;
        if (getRefundRemainingMs(order) <= 0) {
          showToast(`Vé đã quá hạn hoàn tiền (${getRefundWindowLabel(order.ticketType)}) hoặc đã được sử dụng, không thể hoàn tiền!`, 'error');
          return order;
        }
        showToast(`Đã hoàn tiền 100% (${order.totalPrice.toLocaleString('vi-VN')}đ) cho vé ${order.id}!`);
        return {
          ...order,
          isRefunded: true,
          remainingTrips: 0,
          usageStatus: 'Đã hoàn tiền',
          status: 'Đã hoàn tiền (100%)'
        };
      })
    );
  };

  // --- Add Extra Trip to Existing Ticket ---
  const getExtraTripPrice = (order) => {
    if (order.unitPrice) return order.unitPrice;
    return Math.round(order.totalPrice / Math.max(1, order.quantity || 1));
  };

  const handleConfirmAddTrip = (ticketId) => {
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== ticketId || order.isRefunded) return order;
        const extraPrice = getExtraTripPrice(order);
        const currentTrips = order.remainingTrips ?? order.quantity ?? 1;
        const nextTrips = currentTrips + 1;
        showToast(
          `Đã thêm 1 chuyến (+${extraPrice.toLocaleString('vi-VN')}đ) vào vé ${order.id}. Tổng lượt còn lại: ${nextTrips}.`
        );
        return {
          ...order,
          quantity: (order.quantity || 1) + 1,
          addedTrips: (order.addedTrips || 0) + 1,
          remainingTrips: nextTrips,
          totalPrice: order.totalPrice + extraPrice,
          usageStatus: 'Còn hiệu lực'
        };
      })
    );
    setAddTripTicket(null);
  };

  // --- Toggle Gate Scan Usage ---
  const handleToggleGateScan = (ticketId) => {
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== ticketId) return order;
        if (order.isRefunded || order.usageStatus === 'Đã hoàn tiền') {
          showToast('Vé đã hoàn tiền, không thể quét QR qua cổng!', 'error');
          return order;
        }
        if (isUnlimitedTicket(order)) {
          const expiry = getTicketExpiryTs(order);
          if (Date.now() > expiry) {
            showToast(`Vé ${order.ticketType.toLowerCase()} đã hết hạn lúc ${formatExpiry(expiry)}!`, 'error');
            return order;
          }
          showToast(`Đã quét QR vé ${order.id} qua cổng! ${order.ticketType} không giới hạn lượt, có hiệu lực đến ${formatExpiry(expiry)}.`);
          return { ...order, scanCount: (order.scanCount || 0) + 1 };
        }
        const currentTrips = order.remainingTrips ?? order.quantity ?? 1;
        if (currentTrips <= 0 || order.usageStatus === 'Đã sử dụng') {
          showToast('Vé đã hết lượt sử dụng! Hãy bấm "+ Thêm chuyến" để đi tiếp.', 'error');
          return order;
        }
        const nextTrips = currentTrips - 1;
        const nextUsage = nextTrips === 0 ? 'Đã sử dụng' : 'Còn hiệu lực';
        showToast(
          nextTrips === 0
            ? `Đã quét QR vé ${order.id} qua cổng! Vé đã hết lượt sử dụng.`
            : `Đã quét QR vé ${order.id} qua cổng! Còn lại ${nextTrips} chuyến.`
        );
        return {
          ...order,
          remainingTrips: nextTrips,
          scanCount: (order.scanCount || 0) + 1,
          usageStatus: nextUsage
        };
      })
    );
  };

  // --- Admin Handlers ---
  const toggleStationStatus = (stationId) => {
    setStations((prev) =>
      prev.map((st) =>
        st.id === stationId
          ? { ...st, status: st.status === 'Hoạt động' ? 'Bảo trì' : 'Hoạt động' }
          : st
      )
    );
    showToast('Đã cập nhật trạng thái nhà ga Metro Quý Công.');
  };

  const isStationInUse = (name) =>
    orders.some(
      (o) =>
        !o.isRefunded &&
        (o.remainingTrips ?? o.quantity) > 0 &&
        !isTicketExpired(o, Date.now()) &&
        (o.fromStation === name || o.toStation === name)
    );

  const handleSaveStation = (e) => {
    e.preventDefault();
    const name = editingStation.name.trim();
    if (!name) {
      showToast('Tên nhà ga không được để trống!', 'error');
      return;
    }
    if (stations.some((st) => st.id !== editingStation.id && st.name.toLowerCase() === name.toLowerCase())) {
      showToast('Tên nhà ga đã tồn tại!', 'error');
      return;
    }
    setStations((prev) =>
      prev.map((st) =>
        st.id === editingStation.id ? { ...st, name, hours: editingStation.hours.trim() || st.hours } : st
      )
    );
    setEditingStation(null);
    showToast(`Đã cập nhật nhà ga ${name}.`);
  };

  const handleDeleteStation = (st) => {
    if (isStationInUse(st.name)) {
      showToast(`Không thể xóa ${st.name}: đang có vé còn hiệu lực đi qua ga này.`, 'error');
      return;
    }
    if (stations.length <= 2) {
      showToast('Tuyến phải có ít nhất 2 nhà ga!', 'error');
      return;
    }
    if (!window.confirm(`Xóa ${st.name} khỏi tuyến? Thao tác không thể hoàn tác.`)) return;
    setStations((prev) => prev.filter((x) => x.id !== st.id));
    showToast(`Đã xóa ${st.name}.`);
  };

  const handleSaveEditedPromo = (e) => {
    e.preventDefault();
    const val = parseInt(editingPromo.value, 10);
    if (Number.isNaN(val) || val <= 0 || (editingPromo.type === 'percent' && val > 100)) {
      showToast('Giá trị giảm không hợp lệ (phần trăm phải từ 1 đến 100)!', 'error');
      return;
    }
    setPromoCodes((prev) =>
      prev.map((p) =>
        p.code === editingPromo.code
          ? { ...p, type: editingPromo.type, value: val, description: editingPromo.description.trim() || p.description }
          : p
      )
    );
    if (appliedPromo?.code === editingPromo.code) setAppliedPromo(null);
    setEditingPromo(null);
    showToast(`Đã cập nhật mã ${editingPromo.code}.`);
  };

  const handleDeletePromo = (code) => {
    if (!window.confirm(`Xóa mã giảm giá ${code}?`)) return;
    setPromoCodes((prev) => prev.filter((p) => p.code !== code));
    setSavedPromos((prev) => prev.filter((c) => c !== code));
    if (appliedPromo?.code === code) {
      setAppliedPromo(null);
      setPromoInput('');
    }
    showToast(`Đã xóa mã ${code}.`);
  };

  const handleAddStation = (e) => {
    e.preventDefault();
    if (!newStationName.trim()) return;
    if (stations.some((st) => st.name.toLowerCase() === newStationName.trim().toLowerCase())) {
      showToast('Tên nhà ga đã tồn tại!', 'error');
      return;
    }
    const nextNum = Math.max(0, ...stations.map((st) => parseInt(st.id.replace(/\D/g, ''), 10) || 0)) + 1;
    const newSt = {
      id: `MQC-ST${String(nextNum).padStart(2, '0')}`,
      name: newStationName.trim(),
      line: 'Tuyến Metro Quý Công 01',
      hours: newStationHours.trim() || '05:00 - 23:30',
      status: 'Hoạt động'
    };
    setStations((prev) => [...prev, newSt]);
    setNewStationName('');
    showToast(`Đã thêm ${newSt.name} vào tuyến Metro Quý Công.`);
  };

  const handleUpdateBaseFare = (e) => {
    e.preventDefault();
    const parsed = parseInt(fareInput, 10);
    if (Number.isNaN(parsed) || parsed < 500) {
      showToast('Giá cơ bản mỗi chặng tối thiểu là 500đ.', 'error');
      return;
    }
    setBaseFarePerStation(parsed);
    showToast(`Đã cập nhật giá cơ bản mỗi chặng: ${parsed.toLocaleString('vi-VN')}đ.`);
  };

  const handleAddPromoCode = (e) => {
    e.preventDefault();
    const code = newPromoCode.trim().toUpperCase();
    const val = parseInt(newPromoValue, 10);
    if (!code || Number.isNaN(val) || val <= 0 || (newPromoType === 'percent' && val > 100)) {
      showToast('Vui lòng nhập mã và giá trị giảm hợp lệ (phần trăm từ 1 đến 100)!', 'error');
      return;
    }
    if (promoCodes.some((p) => p.code === code)) {
      showToast('Mã giảm giá này đã tồn tại!', 'error');
      return;
    }
    const newPromo = {
      code,
      type: newPromoType,
      value: val,
      description:
        newPromoDesc.trim() ||
        (newPromoType === 'percent' ? `Giảm ${val}%` : `Giảm ${val.toLocaleString('vi-VN')}đ`),
      active: true
    };
    setPromoCodes((prev) => [newPromo, ...prev]);
    setNewPromoCode('');
    setNewPromoDesc('');
    showToast(`Đã thêm mã giảm giá ${code}.`);
  };

  const togglePromoStatus = (code) => {
    setPromoCodes((prev) =>
      prev.map((p) => (p.code === code ? { ...p, active: !p.active } : p))
    );
    showToast(`Đã cập nhật trạng thái mã ${code}.`);
  };

  // --- Derived Metrics ---
  const myTickets = useMemo(() => {
    if (!currentUser) return [];
    return orders.filter((o) => o.userId === currentUser.id);
  }, [orders, currentUser]);

  const totalRevenue = useMemo(
    () => orders.filter((o) => !o.isRefunded).reduce((sum, o) => sum + o.totalPrice, 0),
    [orders]
  );

  const activeStationsCount = useMemo(
    () => stations.filter((s) => s.status === 'Hoạt động').length,
    [stations]
  );

  const paidOrders = useMemo(() => orders.filter((o) => !o.isRefunded), [orders]);
  const refundedCount = orders.length - paidOrders.length;
  const ticketsSold = useMemo(() => paidOrders.reduce((sum, o) => sum + (o.quantity || 0), 0), [paidOrders]);

  // Số lượt quét = số chuyến đã mua - số chuyến còn lại (không tính vé đã hoàn)
  const gateScansCount = useMemo(
    () =>
      paidOrders.reduce(
        (sum, o) => sum + Math.max(0, (o.quantity || 0) - (o.remainingTrips ?? o.quantity ?? 0)),
        0
      ),
    [paidOrders]
  );

  // Doanh thu 7 ngày gần nhất tính trực tiếp từ đơn hàng (không tính vé đã hoàn)
  const revenue7Days = useMemo(() => {
    const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    const start = new Date(nowTick);
    start.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, i) => {
      const dayStart = start.getTime() - (6 - i) * DAY_MS;
      const d = new Date(dayStart);
      const value = paidOrders
        .filter((o) => o.createdTimestamp >= dayStart && o.createdTimestamp < dayStart + DAY_MS)
        .reduce((sum, o) => sum + o.totalPrice, 0);
      return {
        key: dayStart,
        day: i === 6 ? 'Hôm nay' : `${WEEKDAYS[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`,
        value,
        label: value >= 1000000 ? `${(value / 1000000).toFixed(1)}M` : `${Math.round(value / 1000)}K`
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paidOrders, Math.floor(nowTick / 60000)]);
  const revenueMax = Math.max(1, ...revenue7Days.map((d) => d.value));

  const studentTicketRatio = useMemo(() => {
    if (paidOrders.length === 0) return 0;
    const studentCount = paidOrders.filter((o) => o.isStudent).length;
    return Math.round((studentCount / paidOrders.length) * 100);
  }, [paidOrders]);

  const filteredStations = useMemo(() => {
    if (!searchQuery.trim()) return stations;
    return stations.filter((s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [stations, searchQuery]);

  // Sơ đồ tuyến: xếp ga thành các hàng 4 ga, hàng lẻ chạy ngược chiều (kiểu đường rắn)
  const MAP_COLS = 4;
  const stationCounts = useMemo(() => ({
    total: stations.length,
    active: stations.filter((s) => s.status === 'Hoạt động').length,
    maintenance: stations.filter((s) => s.status !== 'Hoạt động').length,
  }), [stations]);
  const routeMapRows = useMemo(() => {
    const rows = [];
    for (let i = 0; i < stations.length; i += MAP_COLS) {
      const r = rows.length;
      const chunk = stations.slice(i, i + MAP_COLS).map((st, k) => ({ st, order: i + k + 1 }));
      const slots = Array(MAP_COLS).fill(null);
      chunk.forEach((item, k) => {
        slots[r % 2 === 0 ? k : MAP_COLS - 1 - k] = item;
      });
      rows.push(slots);
    }
    return rows;
  }, [stations]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && (o.usageStatus || 'Còn hiệu lực') !== orderStatusFilter) return false;
      if (!q) return true;
      return [o.id, o.customerName, o.fromStation, o.toStation].some((f) => (f || '').toLowerCase().includes(q));
    });
  }, [orders, orderStatusFilter, orderSearch]);

  useEffect(() => {
    if (!REMOTE || !dbReady || currentUser?.role !== 'admin' || adminTab !== 'customers') return;
    refreshCustomers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminTab, dbReady, currentUser]);

  const customerRows = useMemo(() => {
    const base = REMOTE
      ? customers
      : users
          .filter((u) => u.role === 'customer')
          .map((u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone || '', locked: Boolean(u.locked), created_at: null }));
    const q = customerSearch.trim().toLowerCase();
    return base
      .map((c) => {
        const mine = orders.filter((o) => o.userId === c.id);
        const spent = mine.filter((o) => !o.isRefunded).reduce((sum, o) => sum + (o.totalPrice || 0), 0);
        return { ...c, orderCount: mine.length, spent, orders: mine };
      })
      .filter((c) => !q || [c.name, c.email, c.phone].some((v) => (v || '').toLowerCase().includes(q)));
  }, [customers, users, orders, customerSearch]);

  const activePromoNotifications = useMemo(
    () => promoCodes.filter((p) => p.active),
    [promoCodes]
  );

  const unsavedPromoCount = useMemo(
    () => activePromoNotifications.filter((p) => !savedPromos.includes(p.code)).length,
    [activePromoNotifications, savedPromos]
  );

  const savedPromoObjects = useMemo(
    () => promoCodes.filter((p) => p.active && savedPromos.includes(p.code)),
    [promoCodes, savedPromos]
  );

  // ============================================================================
  // RENDER: AUTH GATE (MANDATORY LOGIN / REGISTER)
  // ============================================================================
  if (!currentUser && !isAdminSite && showLanding) {
    if (REMOTE && !dbReady && !dbError && bootWait) {
      return (
        <div className="min-h-screen bg-slate-900 flex items-center justify-center text-sm font-semibold text-slate-300">
          Đang tải Metro Quý Công...
        </div>
      );
    }
    return (
      <LandingPage
        onLogin={() => {
          setAuthTab('login');
          setAuthError('');
          setShowLanding(false);
        }}
        onRegister={() => {
          setAuthTab('register');
          setAuthError('');
          setShowLanding(false);
        }}
      />
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 flex items-center justify-center p-4 font-sans">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-white/10">
          {/* Header */}
          <div className="bg-slate-900 text-white p-6 text-center">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-teal-500 flex items-center justify-center mx-auto mb-3 shadow-lg">
              <Train className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              Metro <span className="text-teal-400">Quý Công</span>
              {isAdminSite && <span className="text-amber-400"> • Admin</span>}
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              {isAdminSite
                ? 'Cổng quản trị hệ thống bán vé • Chỉ dành cho quản trị viên'
                : 'Hệ thống bán vé tàu điện Metro Quý Công • Vui lòng đăng nhập'}
            </p>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-slate-200 bg-slate-50">
            <button
              type="button"
              onClick={() => {
                setAuthTab('login');
                setAuthError('');
              }}
              className={`flex-1 py-3.5 text-sm font-bold transition-all ${
                authTab === 'login'
                  ? 'text-blue-700 border-b-2 border-blue-700 bg-white'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Đăng nhập
            </button>
            {!isAdminSite && (
            <button
              type="button"
              onClick={() => {
                setAuthTab('register');
                setAuthError('');
              }}
              className={`flex-1 py-3.5 text-sm font-bold transition-all ${
                authTab === 'register'
                  ? 'text-blue-700 border-b-2 border-blue-700 bg-white'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Đăng ký
            </button>
            )}
          </div>

          <div className="p-6 sm:p-8">
            {authError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            {authTab === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                    Email tài khoản
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder={isAdminSite ? 'admin@metroquycong.vn' : 'khachhang@metroquycong.vn'}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                    Mật khẩu
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-700 to-teal-600 text-white font-bold text-sm shadow-lg hover:opacity-95 transition-all"
                >
                  Đăng nhập Metro Quý Công
                </button>

                {/* Quick Demo Fill */}
                <div className="pt-4 border-t border-slate-100">
                  <p className="text-[11px] font-bold text-slate-400 uppercase text-center mb-2.5">
                    Đăng nhập nhanh tài khoản mẫu
                  </p>
                  <div className="grid grid-cols-1 gap-2.5">
                    {isAdminSite ? (
                    <button
                      type="button"
                      onClick={() => handleQuickFillDemo('admin')}
                      className="py-2 px-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold transition-all border border-amber-200 flex items-center justify-center gap-1.5"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>Admin mẫu</span>
                    </button>
                    ) : (
                    <button
                      type="button"
                      onClick={() => handleQuickFillDemo('customer')}
                      className="py-2 px-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-all border border-blue-200 flex items-center justify-center gap-1.5"
                    >
                      <User className="w-3.5 h-3.5 shrink-0" />
                      <span>Khách hàng mẫu</span>
                    </button>
                    )}
                  </div>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Họ và tên
                  </label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Vũ Quý Công"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="quycong@metroquycong.vn"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Mật khẩu
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Xác nhận mật khẩu
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                    placeholder="Nhập lại mật khẩu"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-sm shadow-lg transition-all"
                >
                  Đăng ký Metro Quý Công
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // RENDER: MAIN APPLICATION (CUSTOMER & ADMIN PORTALS)
  // ============================================================================
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans flex flex-col">
      {/* Trạng thái kết nối máy chủ (Supabase) */}
      {REMOTE && !dbReady && !dbError && (
        <div className="fixed inset-0 z-[60] bg-white/90 flex items-center justify-center text-sm font-semibold text-slate-600">
          Đang tải dữ liệu từ máy chủ Metro Quý Công...
        </div>
      )}
      {REMOTE && dbError && (
        <div className="bg-rose-600 text-white text-sm font-semibold px-4 py-2 flex items-center justify-between gap-3">
          <span>{dbError}</span>
          <button type="button" className="underline" onClick={() => setDbError('')}>
            Đóng
          </button>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl border flex items-center gap-2.5 text-sm font-semibold transition-all ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white border-rose-500'
              : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-rose-200" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-teal-400" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Ticket QR Inspection Modal */}
      {inspectedTicket && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg">
                Metro Quý Công • Vé QR
              </span>
              <button
                type="button"
                onClick={() => setInspectedTicket(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col items-center text-center">
              <TicketQRCode code={inspectedTicket.id} size={172} />
              <p className="text-base font-extrabold text-slate-900 mt-3">{inspectedTicket.id}</p>
              <span
                className={`mt-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                  (inspectedTicket.usageStatus || 'Còn hiệu lực') === 'Còn hiệu lực'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}
              >
                {inspectedTicket.usageStatus || 'Còn hiệu lực'}
              </span>
            </div>

            <div className="bg-slate-50 rounded-2xl p-3.5 text-xs space-y-2 border border-slate-100">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Hành khách:</span>
                <span className="font-bold text-slate-900">{inspectedTicket.customerName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Hành trình:</span>
                <span className="font-bold text-slate-900 text-right">
                  {inspectedTicket.fromStation} → {inspectedTicket.toStation}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Loại vé:</span>
                <span className="font-bold text-blue-700">
                  {inspectedTicket.ticketType} (x{inspectedTicket.quantity})
                  {inspectedTicket.isStudent ? ' • Sinh viên' : ''}
                </span>
              </div>
              {inspectedTicket.isStudent && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Trường / MSSV:</span>
                  <span className="font-bold text-indigo-700 text-right">
                    {inspectedTicket.studentUniversity} ({inspectedTicket.studentIdCode})
                  </span>
                </div>
              )}
              {inspectedTicket.promoCode && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Mã giảm giá:</span>
                  <span className="font-bold text-emerald-700">
                    {inspectedTicket.promoCode} (-{inspectedTicket.promoDiscount?.toLocaleString('vi-VN')}đ)
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Thanh toán:</span>
                <span className="font-bold text-slate-900">
                  {inspectedTicket.totalPrice.toLocaleString('vi-VN')}đ ({inspectedTicket.paymentMethod})
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Ngày mua:</span>
                <span className="font-semibold text-slate-700">{inspectedTicket.createdAt}</span>
              </div>
            </div>

            <div className="bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 text-[11px] font-bold text-rose-700 text-center">
              {inspectedTicket.usageStatus === 'Đã hoàn tiền'
                ? 'Vé đã hoàn tiền • Không còn hiệu lực'
                : `Hỗ trợ hoàn tiền trong vòng ${getRefundWindowLabel(inspectedTicket.ticketType)} nếu chưa quét qua cổng`}
            </div>

            <button
              type="button"
              disabled={inspectedTicket.isRefunded}
              onClick={() => handleToggleGateScan(inspectedTicket.id)}
              className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                inspectedTicket.isRefunded
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              <ScanLine className="w-4 h-4 text-teal-400" />
              Mô phỏng quét QR qua cổng ga
            </button>
          </div>
        </div>
      )}

      {/* Payment QR Modal (đặt vé mới) */}
      {accountOpen && (
        <div className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 my-4">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <User className="w-5 h-5 text-blue-700" /> Tài khoản của tôi
              </h3>
              <button type="button" onClick={() => setAccountOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="p-5 space-y-3 border-b border-slate-100">
              <p className="text-xs font-extrabold text-slate-500 uppercase">Thông tin cá nhân</p>
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">Email (không đổi được)</label>
                <input type="email" disabled value={currentUser.email || ''} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50 text-slate-500" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">Họ và tên</label>
                <input type="text" value={profName} onChange={(e) => setProfName(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">Số điện thoại</label>
                <input type="tel" value={profPhone} onChange={(e) => setProfPhone(e.target.value)} placeholder="VD: 0912345678" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600" />
              </div>
              {accountMsg && accountMsg.section === 'profile' && (
                  <p className={`text-xs font-semibold ${accountMsg.type === 'ok' ? 'text-emerald-700' : 'text-rose-600'}`}>{accountMsg.text}</p>
                )}
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold shadow">
                Lưu thông tin
              </button>
            </form>
            <form onSubmit={handleChangePassword} className="p-5 space-y-3">
              <p className="text-xs font-extrabold text-slate-500 uppercase flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" /> Đổi mật khẩu
              </p>
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">Mật khẩu hiện tại</label>
                <input type="password" value={pwOld} onChange={(e) => setPwOld(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">Mật khẩu mới</label>
                <input type="password" value={pwNew} onChange={(e) => setPwNew(e.target.value)} placeholder="Tối thiểu 6 ký tự" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">Nhập lại mật khẩu mới</label>
                <input type="password" value={pwNew2} onChange={(e) => setPwNew2(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600" />
              </div>
              {accountMsg && accountMsg.section === 'password' && (
                  <p className={`text-xs font-semibold ${accountMsg.type === 'ok' ? 'text-emerald-700' : 'text-rose-600'}`}>{accountMsg.text}</p>
                )}
              <button type="submit" className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow">
                Đổi mật khẩu
              </button>
            </form>
          </div>
        </div>
      )}

      {paymentPending && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg">
                Thanh toán • {paymentPending.id}
              </span>
              <button
                type="button"
                onClick={() => setPaymentPending(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2">
              <h3 className="text-base font-extrabold text-slate-900">Quét mã QR để thanh toán</h3>
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Ga đi</span>
                  <span className="font-bold text-slate-900 text-right">{paymentPending.fromStation}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Ga đến</span>
                  <span className="font-bold text-slate-900 text-right">{paymentPending.toStation}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Loại vé</span>
                  <span className="font-bold text-slate-900 text-right">{paymentPending.ticketType} × {paymentPending.quantity}</span>
                </div>
                {paymentPending.promoCode && (
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Mã {paymentPending.promoCode}</span>
                    <span className="font-bold text-emerald-700 text-right">-{paymentPending.promoDiscount?.toLocaleString('vi-VN')}đ</span>
                  </div>
                )}
              </div>
            </div>
            <PaymentStep
              key={paymentPending.id}
              code={paymentPending.id}
              amount={paymentPending.totalPrice}
              method={paymentPending.paymentMethod}
              promoCode={paymentPending.promoCode}
              onSuccess={handleConfirmPayment}
              onCancel={() => {
                setPaymentPending(null);
                showToast('Đã hủy thanh toán. Chưa có khoản tiền nào bị trừ.', 'error');
              }}
            />
          </div>
        </div>
      )}

      {/* Add Extra Trip Confirmation Modal */}
      {addTripTicket && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg">
                Thêm chuyến • {addTripTicket.id}
              </span>
              <button
                type="button"
                onClick={() => setAddTripTicket(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2">
              <h3 className="text-base font-extrabold text-slate-900">
                Mua bổ sung thêm 1 chuyến đi
              </h3>
              <p className="text-xs text-slate-600">
                Hành trình: <span className="font-bold text-slate-900">{addTripTicket.fromStation} → {addTripTicket.toStation}</span>
              </p>
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3.5 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-600">Số chuyến còn lại hiện tại:</span>
                  <span className="font-bold text-slate-900">{addTripTicket.remainingTrips ?? addTripTicket.quantity} chuyến</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Số tiền cần trả thêm:</span>
                  <span className="font-extrabold text-blue-700">+{getExtraTripPrice(addTripTicket).toLocaleString('vi-VN')}đ</span>
                </div>
              </div>
            </div>
            <PaymentStep
              key={`${addTripTicket.id}-${addTripTicket.addedTrips || 0}`}
              code={`${addTripTicket.id}-T${(addTripTicket.addedTrips || 0) + 1}`}
              amount={getExtraTripPrice(addTripTicket)}
              method={addTripTicket.paymentMethod || 'QR Banking'}
              note={
                <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                  Chuyến mua thêm được hoàn tiền cùng vé nếu còn trong thời hạn hoàn tiền và vé chưa quét qua cổng.
                </p>
              }
              onSuccess={() => handleConfirmAddTrip(addTripTicket.id)}
              onCancel={() => {
                setAddTripTicket(null);
                showToast('Đã hủy mua thêm chuyến. Chưa có khoản tiền nào bị trừ.', 'error');
              }}
            />
          </div>
        </div>
      )}

      {/* Edit Station Modal (Admin) */}
      {editingStation && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSaveStation} className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg">
                Sửa nhà ga • {editingStation.id}
              </span>
              <button type="button" onClick={() => setEditingStation(null)} className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Tên nhà ga</label>
              <input
                type="text"
                required
                value={editingStation.name}
                onChange={(e) => setEditingStation((prev) => ({ ...prev, name: e.target.value }))}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Giờ hoạt động</label>
              <input
                type="text"
                value={editingStation.hours}
                onChange={(e) => setEditingStation((prev) => ({ ...prev, hours: e.target.value }))}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" onClick={() => setEditingStation(null)} className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold">
                Hủy
              </button>
              <button type="submit" className="py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold shadow">
                Lưu thay đổi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Promo Modal (Admin) */}
      {editingPromo && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSaveEditedPromo} className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-teal-700 bg-teal-50 px-2.5 py-1 rounded-lg">
                Sửa mã • {editingPromo.code}
              </span>
              <button type="button" onClick={() => setEditingPromo(null)} className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Loại giảm</label>
                <select
                  value={editingPromo.type}
                  onChange={(e) => setEditingPromo((prev) => ({ ...prev, type: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                >
                  <option value="percent">Phần trăm (%)</option>
                  <option value="fixed">Số tiền (VNĐ)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Giá trị</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editingPromo.value}
                  onChange={(e) => setEditingPromo((prev) => ({ ...prev, value: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Mô tả</label>
              <input
                type="text"
                value={editingPromo.description}
                onChange={(e) => setEditingPromo((prev) => ({ ...prev, description: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" onClick={() => setEditingPromo(null)} className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold">
                Hủy
              </button>
              <button type="submit" className="py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow">
                Lưu thay đổi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-700 to-teal-500 flex items-center justify-center text-white shadow shrink-0">
              <Train className="w-6 h-6" />
            </div>
            <div className="truncate">
              <div className="flex items-center gap-2">
                <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 truncate">
                  Metro <span className="text-teal-600">Quý Công</span>
                </span>
                <span className="hidden md:inline-block text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  {currentUser.role === 'admin' ? 'Quản trị viên' : 'Khách hàng'}
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-slate-500 truncate">
                Hệ thống bán vé tàu điện Metro Quý Công
              </p>
            </div>
          </div>

          {/* User Info + Logout */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">

            <button
              type="button"
              onClick={openAccount}
              title="Tài khoản của tôi: sửa thông tin, đổi mật khẩu"
              className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl transition-all"
            >
              <User className="w-4 h-4 text-blue-700 shrink-0" />
              <span className="text-xs font-bold text-slate-700 max-w-[120px] truncate">
                {currentUser.name}
              </span>
              <span className="hidden md:inline text-[11px] font-bold text-blue-700">• Tài khoản</span>
            </button>

            {portal === 'customer' && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowNotifications((prev) => !prev)}
                  className="relative p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all"
                  title="Thông báo ưu đãi & Mã giảm giá"
                >
                  <Bell className="w-4 h-4" />
                  {unsavedPromoCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow">
                      {unsavedPromoCount}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden">
                    <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Bell className="w-4 h-4 text-teal-400" />
                        <span className="text-xs font-extrabold uppercase tracking-wider">
                          Ưu đãi Metro Quý Công
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowNotifications(false)}
                        className="text-slate-400 hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {activePromoNotifications.length === 0 ? (
                        <div className="p-5 text-center text-xs text-slate-500">
                          Hiện chưa có thông báo ưu đãi mới.
                        </div>
                      ) : (
                        activePromoNotifications.map((promo) => {
                          const isSaved = savedPromos.includes(promo.code);
                          const isUsed = usedPromoCodes.has(promo.code);
                          return (
                            <div
                              key={promo.code}
                              className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                                    {promo.code}
                                  </span>
                                  <span className={`text-[10px] font-bold ${isUsed ? 'text-slate-400' : 'text-teal-700'}`}>
                                    {isUsed ? 'Bạn đã dùng mã này' : 'Ưu đãi mới'}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-600 mt-1 truncate">
                                  {promo.description}
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={isSaved}
                                onClick={() => handleSavePromo(promo.code)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all ${
                                  isSaved
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                                }`}
                              >
                                {isSaved ? 'Đã lưu' : 'Lưu mã'}
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold flex items-center gap-1.5 transition-all"
              title="Đăng xuất"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </div>

      </header>

      {/* ====================================================================
          CUSTOMER PORTAL
      ==================================================================== */}
      {portal === 'customer' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
          {/* Customer Sub-navigation */}
          <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
            <button
              type="button"
              onClick={() => setCustomerTab('book')}
              className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                customerTab === 'book'
                  ? 'bg-blue-700 text-white shadow'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Ticket className="w-4 h-4" />
              Đặt vé & Thanh toán
            </button>
            <button
              type="button"
              onClick={() => setCustomerTab('tickets')}
              className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                customerTab === 'tickets'
                  ? 'bg-blue-700 text-white shadow'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <QrCode className="w-4 h-4" />
              Vé của tôi (QR) ({myTickets.length})
            </button>
            <button
              type="button"
              onClick={() => setCustomerTab('routes')}
              className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                customerTab === 'routes'
                  ? 'bg-blue-700 text-white shadow'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <MapPin className="w-4 h-4" />
              Tra cứu tuyến & Nhà ga
            </button>
          </div>

          {/* TAB 1: BOOK TICKET */}
          {customerTab === 'book' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form
                onSubmit={handleBookTicket}
                className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6"
              >
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    Đặt vé & Thanh toán Metro Quý Công
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Hệ thống bán vé tàu điện Metro Quý Công • Giá cơ bản {baseFarePerStation.toLocaleString('vi-VN')}đ/chặng
                  </p>
                </div>

                {/* Stations Selection */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                      Ga đi
                    </label>
                    <select
                      value={fromStation}
                      onChange={(e) => setFromStation(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      {stations.map((s) => (
                        <option key={s.id} value={s.name} disabled={s.status !== 'Hoạt động'}>
                          {s.name} ({s.status})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                      Ga đến
                    </label>
                    <select
                      value={toStation}
                      onChange={(e) => setToStation(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      {stations.map((s) => (
                        <option key={s.id} value={s.name} disabled={s.status !== 'Hoạt động'}>
                          {s.name} ({s.status})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Ticket Type & Quantity */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                      Loại vé
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {TICKET_TYPES.map((t) => (
                        <button
                          key={t.label}
                          type="button"
                          onClick={() => {
                            setTicketType(t.label);
                            if (t.label !== 'Vé tháng') {
                              setIsStudentDiscount(false);
                            }
                          }}
                          className={`p-2.5 rounded-xl border text-center transition-all ${
                            ticketType === t.label
                              ? 'border-blue-600 bg-blue-50 text-blue-800 shadow-xs'
                              : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <p className="text-xs font-extrabold">{t.label}</p>
                          <p className="text-[10px] text-slate-500 mt-0.5">{t.sub}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                      Số chuyến
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="w-8 h-11 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 font-extrabold text-slate-700 shrink-0"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={quantity}
                        onChange={(e) => setQuantity(Math.min(20, Math.max(1, parseInt(e.target.value, 10) || 1)))}
                        className="w-full min-w-0 py-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-center focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                        title="Thêm chuyến (+ tiền)"
                        className="w-8 h-11 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-extrabold shrink-0"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* Student Discount Option (Only for Vé tháng) */}
                {ticketType === 'Vé tháng' && (
                  <div className="bg-indigo-50/80 border border-indigo-200 rounded-2xl p-4 space-y-3">
                    <label className="flex items-center justify-between cursor-pointer select-none">
                      <div className="flex items-center gap-2.5">
                        <GraduationCap className="w-5 h-5 text-indigo-700" />
                        <div>
                          <span className="text-sm font-extrabold text-indigo-950 block">
                            Ưu đãi Sinh viên (Giảm 50% Vé tháng)
                          </span>
                          <span className="text-[11px] text-indigo-700">
                            Chỉ còn 100.000đ/tháng • Yêu cầu xác minh thông tin sinh viên
                          </span>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={isStudentDiscount}
                        onChange={(e) => setIsStudentDiscount(e.target.checked)}
                        className="w-5 h-5 rounded text-indigo-700 focus:ring-indigo-600 border-indigo-300"
                      />
                    </label>

                    {isStudentDiscount && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-indigo-200/70">
                        <div>
                          <label className="block text-[11px] font-bold text-indigo-900 uppercase mb-1">
                            Tên trường Đại học *
                          </label>
                          <select
                            required
                            value={studentUniversity}
                            onChange={(e) => setStudentUniversity(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-indigo-200 bg-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-600"
                          >
                            <option value="">-- Chọn trường Đại học --</option>
                            {UNIVERSITIES.map((uni) => (
                              <option key={uni} value={uni}>
                                {uni}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-indigo-900 uppercase mb-1">
                            Mã số sinh viên (MSSV) *
                          </label>
                          <input
                            type="text"
                            required
                            value={studentIdCode}
                            onChange={(e) => setStudentIdCode(e.target.value)}
                            placeholder="VD: A41234"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-indigo-200 bg-white text-xs font-semibold uppercase focus:outline-none focus:ring-2 focus:ring-indigo-600"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Promo Code Input (Applies to ALL ticket types) */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase">
                    <Tag className="w-3.5 h-3.5 text-teal-600" />
                    Mã giảm giá (Áp dụng cho tất cả loại vé)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="Nhập mã: METRO10, QUYCONG20, FREE5K..."
                      className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold uppercase focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all shrink-0"
                    >
                      Áp dụng
                    </button>
                  </div>
                  {appliedPromo && (
                    <div className="flex items-center justify-between text-xs bg-emerald-50 text-emerald-800 px-3 py-2 rounded-xl border border-emerald-200">
                      <span className="font-bold">
                        ✓ Đã áp dụng {appliedPromo.code}: -{calculatedFare.promoDiscount.toLocaleString('vi-VN')}đ
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedPromo(null);
                          setPromoInput('');
                        }}
                        className="text-rose-600 font-bold hover:underline"
                      >
                        Bỏ chọn
                      </button>
                    </div>
                  )}

                  {/* Saved Promo Codes Quick-Apply */}
                  {savedPromoObjects.length > 0 && (
                    <div className="pt-2 border-t border-slate-200/80 space-y-2">
                      <p className="text-[11px] font-bold text-slate-500 uppercase">
                        Mã giảm giá đã lưu ({savedPromoObjects.length})
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {savedPromoObjects.map((promo) => {
                          const isUsing = appliedPromo?.code === promo.code;
                          const isUsed = usedPromoCodes.has(promo.code);
                          return (
                            <div
                              key={promo.code}
                              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs ${
                                isUsing
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                  : 'bg-white border-slate-200 text-slate-700'
                              }`}
                            >
                              <div>
                                <span className="font-extrabold text-blue-700">{promo.code}</span>
                                <span className="text-[11px] text-slate-500 ml-1.5">
                                  ({promo.description})
                                </span>
                              </div>
                              <button
                                type="button"
                                disabled={isUsed}
                                onClick={() =>
                                  isUsing
                                    ? (setAppliedPromo(null), setPromoInput(''))
                                    : handleUseSavedPromo(promo)
                                }
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                                  isUsed
                                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                    : isUsing
                                    ? 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                                    : 'bg-blue-600 text-white hover:bg-blue-700'
                                }`}
                              >
                                {isUsed ? 'Đã dùng' : isUsing ? 'Bỏ chọn' : 'Sử dụng'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Payment Method */}
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-2">
                    Phương thức thanh toán
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {PAYMENT_METHODS.map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                          paymentMethod === method
                            ? 'border-blue-700 bg-blue-50 text-blue-800'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        {method}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mandatory Limited-Time Refund Warning Banner */}
                <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                    <p className="text-xs sm:text-sm font-bold text-amber-950 leading-relaxed">
                      Chính sách vé Metro Quý Công: {ticketType} chỉ được hoàn tiền trong vòng {getRefundWindowLabel(ticketType)} kể từ lúc mua nếu chưa quét qua cổng.
                    </p>
                  </div>
                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={agreeNoRefund}
                      onChange={(e) => setAgreeNoRefund(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded text-blue-700 focus:ring-blue-600 border-amber-400"
                    />
                    <span className="text-xs font-bold text-slate-800">
                      Tôi đồng ý với chính sách: {ticketType} chỉ được hoàn tiền trong vòng {getRefundWindowLabel(ticketType)} kể từ lúc mua nếu chưa quét qua cổng.
                    </span>
                  </label>
                </div>

                {/* Price & Submit */}
                <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500 font-semibold">
                      Khoảng cách: {calculatedFare.distance} ga • Tạm tính:{' '}
                      {calculatedFare.subtotal.toLocaleString('vi-VN')}đ
                      {calculatedFare.promoDiscount > 0 && (
                        <span className="text-emerald-600 font-bold">
                          {' '}
                          • Giảm: -{calculatedFare.promoDiscount.toLocaleString('vi-VN')}đ
                        </span>
                      )}
                    </p>
                    <p className="text-2xl font-extrabold text-blue-700">
                      {calculatedFare.total.toLocaleString('vi-VN')}đ
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={!agreeNoRefund}
                    className={`px-8 py-3.5 rounded-xl font-bold text-sm shadow-lg transition-all flex items-center justify-center gap-2 ${
                      agreeNoRefund
                        ? 'bg-gradient-to-r from-blue-700 to-teal-600 text-white hover:opacity-95 cursor-pointer'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                    Thanh toán ngay
                  </button>
                </div>
              </form>

              {/* Right Column: Generated QR Ticket Preview */}
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 flex flex-col items-center justify-center text-center">
                {generatedTicket ? (
                  <div className="w-full space-y-4">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                      <CheckCircle2 className="w-4 h-4" />
                      Đã xuất vé Metro Quý Công
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      Vé điện tử QR
                    </h3>
                    <div className="flex justify-center">
                      <TicketQRCode code={generatedTicket.id} size={160} />
                    </div>
                    <div className="bg-slate-50 rounded-2xl p-4 text-left space-y-2 text-xs border border-slate-100">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Mã vé:</span>
                        <span className="font-bold text-slate-900">{generatedTicket.id}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Hành trình:</span>
                        <span className="font-bold text-slate-900 text-right">
                          {generatedTicket.fromStation} → {generatedTicket.toStation}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Loại vé:</span>
                        <span className="font-bold text-blue-700">
                          {generatedTicket.ticketType} (x{generatedTicket.quantity})
                          {generatedTicket.isStudent ? ' • Sinh viên' : ''}
                        </span>
                      </div>
                      {generatedTicket.isStudent && (
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Trường / MSSV:</span>
                          <span className="font-bold text-indigo-700 text-right">
                            {generatedTicket.studentUniversity} ({generatedTicket.studentIdCode})
                          </span>
                        </div>
                      )}
                      {generatedTicket.promoCode && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Mã giảm giá:</span>
                          <span className="font-bold text-emerald-700">
                            {generatedTicket.promoCode} (-{generatedTicket.promoDiscount?.toLocaleString('vi-VN')}đ)
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-slate-500">Tổng tiền:</span>
                        <span className="font-bold text-slate-900">
                          {generatedTicket.totalPrice.toLocaleString('vi-VN')}đ
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleGateScan(generatedTicket.id)}
                      className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2 transition-all"
                    >
                      <ScanLine className="w-4 h-4 text-teal-400" />
                      Mô phỏng quét QR qua cổng ga
                    </button>
                    <span className="inline-block px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-[11px] font-bold border border-amber-200">
                      Hoàn tiền trong {getRefundWindowLabel(generatedTicket.ticketType)}
                    </span>
                  </div>
                ) : (
                  <div className="space-y-3 py-10">
                    <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                      <QrCode className="w-8 h-8" />
                    </div>
                    <h3 className="text-base font-bold text-slate-700">
                      Chưa có vé vừa tạo
                    </h3>
                    <p className="text-xs text-slate-500 max-w-xs mx-auto">
                      Chọn ga đi, ga đến, đồng ý chính sách hoàn tiền và thanh toán để nhận mã vé QR Metro Quý Công.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: MY TICKETS */}
          {customerTab === 'tickets' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="text-xl font-extrabold text-slate-900">
                  Vé của tôi (QR) ({myTickets.length})
                </h2>
                <span className="text-xs font-bold text-amber-800 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200">
                  Chính sách hoàn tiền (nếu chưa quét qua cổng): vé lượt 15 phút, vé ngày 1 ngày, vé tháng 3 ngày
                </span>
              </div>

              {myTickets.length === 0 ? (
                <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
                  <Ticket className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-sm font-bold text-slate-600">
                    Bạn chưa có vé Metro Quý Công nào. Hãy đặt vé ngay!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {myTickets.map((ticket) => {
                    const currentUsage = ticket.usageStatus || 'Còn hiệu lực';
                    const isRefunded = currentUsage === 'Đã hoàn tiền';
                    const isScanned = currentUsage === 'Đã qua cổng' || currentUsage === 'Đã sử dụng';
                    const tripsLeft = ticket.remainingTrips ?? ticket.quantity ?? 1;
                    const extraPrice = getExtraTripPrice(ticket);
                    const refundMs = getRefundRemainingMs(ticket);
                    const canRefund = !isRefunded && !isScanned && refundMs > 0;
                    const expired = isTicketExpired(ticket, nowTick);

                    return (
                      <div
                        key={ticket.id}
                        className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg">
                                {ticket.ticketType} • {isUnlimitedTicket(ticket) ? 'Không giới hạn lượt' : `Còn ${tripsLeft} chuyến`}
                              </span>
                              <span
                                className={`text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                                  ticket.isRefunded
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : currentUsage === 'Còn hiệu lực' && !expired
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                                }`}
                              >
                                {expired && currentUsage === 'Còn hiệu lực' ? 'Đã hết hạn' : currentUsage}
                              </span>
                            </div>
                            <h3 className="text-sm font-extrabold text-slate-900 mt-2.5 flex items-center gap-1.5 flex-wrap">
                              <span>{ticket.fromStation}</span>
                              <ArrowRight className="w-3.5 h-3.5 text-teal-600" />
                              <span>{ticket.toStation}</span>
                            </h3>
                            <p className="text-xs text-slate-500 mt-1">
                              Mã vé: <span className="font-bold text-slate-700">{ticket.id}</span>
                            </p>
                            {isUnlimitedTicket(ticket) && (
                              <p className="text-xs text-slate-500 mt-0.5">
                                {expired ? 'Hết hạn lúc ' : 'Có hiệu lực đến '}
                                <span className="font-bold text-slate-700">{formatExpiry(getTicketExpiryTs(ticket))}</span>
                              </p>
                            )}
                            {ticket.isStudent && (
                              <p className="text-[11px] font-bold text-indigo-700 mt-1">
                                🎓 {ticket.studentUniversity} • {ticket.studentIdCode}
                              </p>
                            )}
                            {ticket.promoCode && (
                              <p className="text-[11px] font-bold text-emerald-700 mt-0.5">
                                🏷️ Mã {ticket.promoCode} (-{ticket.promoDiscount?.toLocaleString('vi-VN')}đ)
                              </p>
                            )}
                            <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {ticket.createdAt}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setInspectedTicket(ticket)}
                            title="Xem chi tiết QR"
                            className="shrink-0 hover:scale-105 transition-transform"
                          >
                            <TicketQRCode code={ticket.id} size={84} />
                          </button>
                        </div>

                        <div className="pt-3 border-t border-slate-100 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-extrabold text-slate-900">
                              {ticket.totalPrice.toLocaleString('vi-VN')}đ
                            </span>
                            {ticket.isRefunded ? (
                              <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-[11px] font-bold border border-rose-200">
                                Đã hoàn tiền
                              </span>
                            ) : canRefund ? (
                              <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 text-[11px] font-bold border border-amber-200">
                                Còn {formatCountdown(refundMs)} để hoàn tiền
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 text-[11px] font-bold border border-slate-200">
                                {isScanned || (ticket.scanCount || 0) > 0 ? 'Không thể hoàn tiền' : 'Hết hạn hoàn tiền'}
                              </span>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setInspectedTicket(ticket)}
                              className="py-2 px-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              Xem vé QR
                            </button>
                            <button
                              type="button"
                              disabled={ticket.isRefunded}
                              onClick={() => handleToggleGateScan(ticket.id)}
                              className={`py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                                ticket.isRefunded
                                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                  : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                              }`}
                            >
                              <ScanLine className="w-3.5 h-3.5 text-teal-600" />
                              Quét QR qua cổng
                            </button>
                          </div>

                          {!ticket.isRefunded && (
                            <div className="flex gap-2">
                              {!isUnlimitedTicket(ticket) && (
                                <button
                                  type="button"
                                  onClick={() => setAddTripTicket(ticket)}
                                  className="flex-1 py-2 px-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold transition-all"
                                >
                                  + Thêm chuyến (+{extraPrice.toLocaleString('vi-VN')}đ)
                                </button>
                              )}
                              {canRefund && (
                                <button
                                  type="button"
                                  onClick={() => handleRefundTicket(ticket.id)}
                                  className="py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shrink-0"
                                >
                                  Hoàn tiền
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: ROUTE & STATIONS */}
          {customerTab === 'routes' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    Tra cứu tuyến & Nhà ga Metro Quý Công
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Tuyến Metro Quý Công 01: Ga Quý Công Trung Tâm ↔ Ga Bến Xe Suối Tiên • Tần suất: 5 - 10 phút/chuyến • Giờ chạy: 05:00 - 23:30
                  </p>
                </div>
                <div className="relative w-full lg:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm tên nhà ga..."
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              {/* Chú thích + chuyển chế độ xem */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                <span className="font-extrabold text-slate-900">{stationCounts.total} nhà ga</span>
                <span className="flex items-center gap-1.5 text-slate-700">
                  <span className="w-3.5 h-3.5 rounded-full bg-emerald-500 ring-4 ring-emerald-100" />
                  Hoạt động ({stationCounts.active})
                </span>
                <span className="flex items-center gap-1.5 text-slate-700">
                  <span className="w-3.5 h-3.5 rounded-full bg-amber-400 ring-4 ring-amber-100" />
                  Bảo trì ({stationCounts.maintenance})
                </span>
                <span className="text-slate-400">Tự cập nhật theo dữ liệu nhà ga</span>
                <div className="ml-auto flex gap-1 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setRouteView('map')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all ${routeView === 'map' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    Sơ đồ tuyến
                  </button>
                  <button
                    type="button"
                    onClick={() => setRouteView('list')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all ${routeView === 'list' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    Danh sách
                  </button>
                </div>
              </div>

              {routeView === 'map' && (
                <div className="rounded-3xl border border-slate-200 bg-slate-50/70 overflow-x-auto">
                  <div className="min-w-[760px] px-6 py-8">
                    {routeMapRows.length === 0 && (
                      <p className="text-center text-sm text-slate-500 py-10">Chưa có nhà ga nào.</p>
                    )}
                    {routeMapRows.map((slots, r) => {
                      const hasNext = r < routeMapRows.length - 1;
                      const used = slots.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
                      const minSlot = Math.min(...used);
                      const maxSlot = Math.max(...used);
                      const touchLeft = (r > 0 && r % 2 === 0) || (r % 2 === 1 && hasNext);
                      const touchRight = r % 2 === 1 || (r % 2 === 0 && hasNext);
                      const leftPct = touchLeft ? 0 : ((minSlot + 0.5) / MAP_COLS) * 100;
                      const rightPct = touchRight ? 0 : 100 - ((maxSlot + 0.5) / MAP_COLS) * 100;
                      const exitRight = r % 2 === 0;
                      return (
                        <div key={r} className="relative pb-8">
                          {/* đường tuyến ngang */}
                          <div
                            className="absolute top-[10px] h-1 rounded-full bg-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.45)]"
                            style={{ left: `${leftPct}%`, right: `${rightPct}%` }}
                          />
                          {/* đoạn nối sang hàng kế tiếp */}
                          {hasNext && (
                            <div
                              className={`absolute top-[10px] bottom-[-10px] w-1 rounded-full bg-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.45)] ${exitRight ? 'right-0' : 'left-0'}`}
                            />
                          )}
                          <div className="relative grid grid-cols-4">
                            {slots.map((item, c) => {
                              if (!item) return <div key={c} />;
                              const { st, order } = item;
                              const ok = st.status === 'Hoạt động';
                              const matched = !searchQuery.trim() || st.name.toLowerCase().includes(searchQuery.toLowerCase());
                              return (
                                <div
                                  key={st.id}
                                  className={`flex flex-col items-center text-center px-1 transition-opacity ${matched ? '' : 'opacity-25'}`}
                                >
                                  <div className="h-6 flex items-center justify-center">
                                    <span
                                      className={`block w-3.5 h-3.5 rounded-full border-2 border-white ring-4 ${
                                        ok ? 'bg-emerald-500 ring-emerald-200/70' : 'bg-amber-400 ring-amber-200/80'
                                      }`}
                                    />
                                  </div>
                                  <p className="mt-2 text-sm font-extrabold text-slate-900 leading-tight">{st.name}</p>
                                  <p className={`mt-1 text-xs font-bold ${ok ? 'text-emerald-700' : 'text-amber-700'}`}>{st.status}</p>
                                  <p className="mt-1 text-[11px] text-slate-500">{st.hours}</p>
                                  <p className="mt-1 text-[11px] font-semibold text-blue-700">
                                    {order === 1 ? 'Ga đầu tuyến' : order === stations.length ? 'Ga cuối tuyến' : `Ga ${order}`}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {routeView === 'list' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredStations.map((st) => (
                    <div
                      key={st.id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-[11px] font-bold text-blue-700">{st.id} • {st.line}</p>
                        <h3 className="text-sm font-bold text-slate-900 mt-0.5">{st.name}</h3>
                        <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {st.hours} • 5-10 phút/chuyến
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                          st.status === 'Hoạt động'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {st.status}
                      </span>
                    </div>
                  ))}
                  {filteredStations.length === 0 && (
                    <p className="col-span-full text-center text-sm text-slate-500 py-8">Không tìm thấy nhà ga phù hợp.</p>
                  )}
                </div>
              )}
            </div>
          )}
        </main>
      )}

      {/* ====================================================================
          ADMIN PORTAL
      ==================================================================== */}
      {portal === 'admin' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
          {/* Admin Sub-navigation */}
          <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
            <button
              type="button"
              onClick={() => setAdminTab('dashboard')}
              className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                adminTab === 'dashboard'
                  ? 'bg-slate-900 text-white shadow'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              Tổng quan & Doanh thu
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('stations')}
              className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                adminTab === 'stations'
                  ? 'bg-slate-900 text-white shadow'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Building2 className="w-4 h-4" />
              Quản lý Nhà ga & Giá vé ({stations.length})
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('orders')}
              className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                adminTab === 'orders'
                  ? 'bg-slate-900 text-white shadow'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <FileText className="w-4 h-4" />
              Quản lý Đơn hàng & Vé ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('customers')}
              className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                adminTab === 'customers'
                  ? 'bg-slate-900 text-white shadow'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Users className="w-4 h-4" />
              Quản lý Khách hàng ({customerRows.length})
            </button>
          </div>

          {/* ADMIN TAB 1: DASHBOARD */}
          {adminTab === 'dashboard' && (
            <div className="space-y-6">
              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <p className="text-xs font-bold text-slate-500 uppercase">Tổng doanh thu</p>
                  <h3 className="text-2xl font-extrabold text-blue-700 mt-1.5">
                    {totalRevenue.toLocaleString('vi-VN')}đ
                  </h3>
                  <p className="text-xs text-emerald-600 font-semibold mt-2">
                    Metro Quý Công • Cập nhật realtime
                  </p>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <p className="text-xs font-bold text-slate-500 uppercase">Vé đã bán</p>
                  <h3 className="text-2xl font-extrabold text-slate-900 mt-1.5">
                    {ticketsSold} vé
                  </h3>
                  <p className="text-xs text-slate-500 font-semibold mt-2">
                    {paidOrders.length} đơn đã thanh toán • {refundedCount} đơn đã hoàn
                  </p>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <p className="text-xs font-bold text-slate-500 uppercase">Lượt qua cổng</p>
                  <h3 className="text-2xl font-extrabold text-teal-600 mt-1.5">
                    {gateScansCount} lượt
                  </h3>
                  <p className="text-xs text-slate-500 font-semibold mt-2">
                    Nhà ga hoạt động: {activeStationsCount} / {stations.length}
                  </p>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-indigo-200 shadow-sm">
                  <p className="text-xs font-bold text-slate-500 uppercase">Tỷ lệ vé sinh viên</p>
                  <h3 className="text-2xl font-extrabold text-indigo-700 mt-1.5">
                    {studentTicketRatio}%
                  </h3>
                  <p className="text-xs text-amber-700 font-semibold mt-2">
                    Hoàn tiền: lượt 15 phút, ngày 1 ngày, tháng 3 ngày (chưa quét)
                  </p>
                </div>
              </div>

              {/* 7-Day Revenue Bar Chart */}
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      Biểu đồ doanh thu 7 ngày - Metro Quý Công
                    </h3>
                    <p className="text-xs text-slate-500">Tính từ đơn hàng thực tế (không gồm vé đã hoàn) • Đơn vị: VNĐ</p>
                  </div>
                </div>
                <div className="h-56 flex items-end justify-between gap-2 sm:gap-4 pt-6">
                  {revenue7Days.map((item) => {
                    const heightPct = Math.round((item.value / revenueMax) * 100);
                    return (
                      <div key={item.key} title={`${item.value.toLocaleString('vi-VN')}đ`} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                        <span className="text-[11px] font-bold text-slate-600">{item.label}</span>
                        <div className="w-full max-w-[48px] bg-slate-100 rounded-t-xl h-full flex items-end overflow-hidden">
                          <div
                            style={{ height: `${heightPct}%` }}
                            className="w-full bg-gradient-to-t from-blue-700 to-teal-500 rounded-t-xl transition-all duration-500"
                          />
                        </div>
                        <span className="text-[10px] sm:text-xs font-bold text-slate-700 text-center whitespace-nowrap">{item.day}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ADMIN TAB 2: STATION & FARE MANAGEMENT */}
          {adminTab === 'stations' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Add Station Form */}
                <form
                  onSubmit={handleAddStation}
                  className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3 items-end"
                >
                  <div className="flex-1 w-full">
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                      Tên nhà ga mới
                    </label>
                    <input
                      type="text"
                      required
                      value={newStationName}
                      onChange={(e) => setNewStationName(e.target.value)}
                      placeholder="VD: Ga Quý Công Đông"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div className="w-full sm:w-44">
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                      Giờ hoạt động
                    </label>
                    <input
                      type="text"
                      value={newStationHours}
                      onChange={(e) => setNewStationHours(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold flex items-center justify-center gap-1.5 transition-all shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    Thêm nhà ga
                  </button>
                </form>

                {/* Base Fare Configuration Form */}
                <form
                  onSubmit={handleUpdateBaseFare}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between gap-3"
                >
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 uppercase mb-1">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-blue-700" />
                      Giá cơ bản mỗi chặng (VNĐ)
                    </label>
                    <input
                      type="number"
                      min={500}
                      step={500}
                      required
                      value={fareInput}
                      onChange={(e) => setFareInput(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all"
                  >
                    Lưu bảng giá ({baseFarePerStation.toLocaleString('vi-VN')}đ/chặng)
                  </button>
                </form>
              </div>

              {/* Promo Code Management */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <Tag className="w-4 h-4 text-teal-600" />
                    Quản lý Mã giảm giá ({promoCodes.length})
                  </h3>
                </div>
                <form onSubmit={handleAddPromoCode} className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Mã Code</label>
                    <input
                      type="text"
                      required
                      value={newPromoCode}
                      onChange={(e) => setNewPromoCode(e.target.value)}
                      placeholder="VD: SINHVIEN15"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold uppercase focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Loại giảm</label>
                    <select
                      value={newPromoType}
                      onChange={(e) => setNewPromoType(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                    >
                      <option value="percent">Phần trăm (%)</option>
                      <option value="fixed">Số tiền (VNĐ)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Giá trị</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={newPromoValue}
                      onChange={(e) => setNewPromoValue(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Mô tả</label>
                    <input
                      type="text"
                      value={newPromoDesc}
                      onChange={(e) => setNewPromoDesc(e.target.value)}
                      placeholder="Giảm 15%..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="py-2 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-all"
                  >
                    + Thêm mã
                  </button>
                </form>

                <div className="flex flex-wrap gap-2 pt-2">
                  {promoCodes.map((p) => (
                    <div
                      key={p.code}
                      className={`pl-3 pr-1 py-1 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                        p.active
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-slate-100 border-slate-200 text-slate-400'
                      }`}
                    >
                      <span className={p.active ? '' : 'line-through'}>{p.code}</span>
                      <span className="text-[10px] font-normal">({p.description})</span>
                      <button
                        type="button"
                        onClick={() => togglePromoStatus(p.code)}
                        className="px-2 py-0.5 rounded-lg bg-white/80 hover:bg-white border border-slate-200 text-[10px] text-slate-700"
                      >
                        {p.active ? 'Tắt' : 'Bật'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPromo({ code: p.code, type: p.type, value: String(p.value), description: p.description })}
                        className="px-2 py-0.5 rounded-lg bg-white/80 hover:bg-white border border-slate-200 text-[10px] text-blue-700"
                      >
                        Sửa
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePromo(p.code)}
                        className="px-2 py-0.5 rounded-lg bg-white/80 hover:bg-rose-50 border border-slate-200 text-[10px] text-rose-600"
                      >
                        Xóa
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Stations Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                        <th className="py-3.5 px-4">Mã ga</th>
                        <th className="py-3.5 px-4">Tên nhà ga</th>
                        <th className="py-3.5 px-4">Giờ hoạt động</th>
                        <th className="py-3.5 px-4">Trạng thái</th>
                        <th className="py-3.5 px-4 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {stations.map((st) => (
                        <tr key={st.id} className="hover:bg-slate-50/80">
                          <td className="py-3.5 px-4 font-bold text-slate-600">{st.id}</td>
                          <td className="py-3.5 px-4 font-bold text-slate-900">{st.name}</td>
                          <td className="py-3.5 px-4 text-slate-600">{st.hours}</td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                st.status === 'Hoạt động'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {st.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => toggleStationStatus(st.id)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                Đổi trạng thái
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingStation({ id: st.id, name: st.name, hours: st.hours })}
                                className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-all"
                              >
                                Sửa
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteStation(st)}
                                className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold transition-all"
                              >
                                Xóa
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ADMIN TAB 3: ORDER MANAGEMENT */}
          {/* ADMIN TAB 4: KHÁCH HÀNG */}
          {adminTab === 'customers' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Quản lý Khách hàng ({customerRows.length})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Xem thông tin, lịch sử mua vé và khóa / mở khóa tài khoản khách hàng.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder="Tìm tên, email, số điện thoại..."
                      className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  {REMOTE && (
                    <button type="button" onClick={refreshCustomers} title="Tải lại" className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700">
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-left text-[11px] uppercase text-slate-500">
                      <th className="px-4 py-3 font-bold">Khách hàng</th>
                      <th className="px-4 py-3 font-bold">Số điện thoại</th>
                      <th className="px-4 py-3 font-bold text-right">Số đơn</th>
                      <th className="px-4 py-3 font-bold text-right">Đã chi (chưa tính vé hoàn)</th>
                      <th className="px-4 py-3 font-bold">Trạng thái</th>
                      <th className="px-4 py-3 font-bold text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customerRows.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                          Chưa có khách hàng nào phù hợp.
                        </td>
                      </tr>
                    )}
                    {customerRows.map((c) => (
                      <React.Fragment key={c.id}>
                        <tr className="border-t border-slate-100 hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900">{c.name || '(chưa đặt tên)'}</div>
                            <div className="text-slate-500">{c.email}</div>
                          </td>
                          <td className="px-4 py-3 text-slate-700">{c.phone || '—'}</td>
                          <td className="px-4 py-3 text-right font-bold text-slate-800">{c.orderCount}</td>
                          <td className="px-4 py-3 text-right font-bold text-slate-800">{c.spent.toLocaleString('vi-VN')}đ</td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${c.locked ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
                              {c.locked ? 'Đã khóa' : 'Hoạt động'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              <button type="button" onClick={() => setExpandedCustomer(expandedCustomer === c.id ? null : c.id)} className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">
                                {expandedCustomer === c.id ? 'Ẩn đơn' : 'Xem đơn'}
                              </button>
                              <button type="button" onClick={() => handleToggleLock(c)} className={`px-2.5 py-1 rounded-lg font-bold border ${c.locked ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'}`}>
                                {c.locked ? 'Mở khóa' : 'Khóa'}
                              </button>
                            </div>
                          </td>
                        </tr>
                        {expandedCustomer === c.id && (
                          <tr className="bg-slate-50/70">
                            <td colSpan={6} className="px-4 py-3">
                              {c.orders.length === 0 ? (
                                <p className="text-slate-400">Khách này chưa mua vé nào.</p>
                              ) : (
                                <ul className="space-y-1">
                                  {c.orders.map((o) => (
                                    <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 text-slate-700">
                                      <span>
                                        <span className="font-bold">{o.id}</span> • {o.ticketType} • {o.fromStation} → {o.toStation}
                                      </span>
                                      <span>
                                        {(o.totalPrice || 0).toLocaleString('vi-VN')}đ • {o.isRefunded ? 'Đã hoàn tiền' : o.usageStatus}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {adminTab === 'orders' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Quản lý Đơn hàng & Vé Metro Quý Công ({filteredOrders.length})
                  </h3>
                  <p className="text-xs text-rose-700 font-semibold mt-0.5">
                    Hoàn tiền 100% nếu chưa quét qua cổng: vé lượt 15 phút, vé ngày 1 ngày, vé tháng 3 ngày
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-full sm:w-56">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Tìm mã vé, khách hàng, ga..."
                      className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  {['all', 'Còn hiệu lực', 'Đã sử dụng', 'Đã hoàn tiền'].map((statusKey) => (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setOrderStatusFilter(statusKey)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                        orderStatusFilter === statusKey
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {statusKey === 'all' ? 'Tất cả vé' : statusKey}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                      <th className="py-3.5 px-4">Mã vé</th>
                      <th className="py-3.5 px-4">Khách hàng</th>
                      <th className="py-3.5 px-4">Hành trình</th>
                      <th className="py-3.5 px-4">Loại vé</th>
                      <th className="py-3.5 px-4">Số tiền</th>
                      <th className="py-3.5 px-4">Tình trạng vé</th>
                      <th className="py-3.5 px-4">Chính sách hoàn tiền</th>
                      <th className="py-3.5 px-4 text-right">Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredOrders.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-xs text-slate-500">
                          Không tìm thấy đơn hàng phù hợp.
                        </td>
                      </tr>
                    )}
                    {filteredOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-slate-50/80">
                        <td className="py-3.5 px-4 font-bold text-blue-700 whitespace-nowrap">
                          {order.id}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-900">
                          {order.customerName}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {order.fromStation} → {order.toStation}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                          <div>{order.ticketType} (x{order.quantity})</div>
                          {order.isStudent && (
                            <div className="text-[11px] font-bold text-indigo-700">
                              🎓 {order.studentUniversity} ({order.studentIdCode})
                            </div>
                          )}
                          {order.promoCode && (
                            <div className="text-[11px] font-bold text-emerald-700">
                              🏷️ {order.promoCode} (-{order.promoDiscount?.toLocaleString('vi-VN')}đ)
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-900 whitespace-nowrap">
                          {order.totalPrice.toLocaleString('vi-VN')}đ
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                              order.isRefunded
                                ? 'bg-rose-50 text-rose-700'
                                : (order.usageStatus || 'Còn hiệu lực') === 'Còn hiệu lực'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {order.usageStatus || 'Còn hiệu lực'}
                            {!order.isRefunded &&
                              (isUnlimitedTicket(order)
                                ? ' • không giới hạn lượt'
                                : ` • còn ${order.remainingTrips ?? order.quantity} chuyến`)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {order.isRefunded ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-xs font-bold border border-rose-200">
                              Đã hoàn tiền 100%
                            </span>
                          ) : getRefundRemainingMs(order) > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-bold border border-amber-200">
                              <Clock className="w-3 h-3" />
                              Còn {formatCountdown(getRefundRemainingMs(order))} để hoàn
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 text-xs font-bold border border-slate-200">
                              <Lock className="w-3 h-3" />
                              Hết hạn hoàn tiền
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setInspectedTicket(order)}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all"
                          >
                            Xem QR
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      )}
    </div>
  );
}
