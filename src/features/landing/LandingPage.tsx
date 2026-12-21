import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getPublicPlans } from '../../api/publicPlans'
import { PlanCards } from './PlanCards'
import { DEMO_MAILTO } from './contact'
import './landing.css'

function Arrow() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

/**
 * Halaman depan untuk pengunjung yang belum login (di `/`). Dimuat terpisah (React.lazy) supaya kasir
 * tidak ikut mengunduhnya. Isinya materi pemasaran berbahasa Indonesia, jadi tidak lewat t().
 * Harga, batasan paket, dan lama trial dibaca dari billing; tidak ada salinannya di sini.
 */
export default function LandingPage() {
  const root = useRef<HTMLDivElement>(null)
  const { search } = useLocation()
  const { data: catalog, isError: failed } = useQuery({
    queryKey: ['public-plans'],
    queryFn: getPublicPlans,
    staleTime: 5 * 60_000,
  })
  const trial = catalog?.trial ?? null
  // Bawa ?utm_source=... ke halaman daftar supaya asal pendaftar tercatat.
  const signupPath = `/daftar${search}`

  useEffect(() => {
    const elements = root.current?.querySelectorAll('.rv') ?? []
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('in')
          observer.unobserve(entry.target)
        }),
      { threshold: 0.12 },
    )
    elements.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [])

  return (
    <div className="landing" id="atas" ref={root}>
      <nav>
        <div className="wrap">
          <a href="#atas" className="logo">
            <span className="logo-mark"><img src="/logo.png" alt="" /></span>
            Warkas
          </a>
          <div className="nav-links">
            <a href="#solusi">Solusi</a>
            <a href="#gudang">Gudang</a>
            <a href="#kasir">Kasir</a>
            <a href="#pemantauan">Pemantauan</a>
            <a href="#keamanan">Keamanan</a>
            <a href="#laporan">Laporan</a>
            <a href="#harga">Harga</a>
          </div>
          <div className="nav-cta">
            <Link to="/login" className="btn btn-ghost btn-login">Masuk</Link>
            {trial ? <Link to={signupPath} className="btn btn-primary">Coba gratis</Link> : <a href={DEMO_MAILTO} className="btn btn-primary">Minta demo</a>}
          </div>
        </div>
      </nav>

      <header className="hero">
        <div className="wrap">
          <div className="hero-top">
            <a href="#pemantauan" className="pill"><b>Baru</b> Pemantauan semua cabang untuk owner →</a>
            <h1>Gudang dan kasir, <em>dalam satu aplikasi.</em></h1>
            <p>Stok, penjualan, dan laporan tidak lagi tercecer di tiga tempat. Pemilik bisa memantau semua cabang dari satu layar. Warkas dibuat untuk bisnis dengan beberapa gudang, cabang, atau gerai retail.</p>
            <div className="hero-cta">
              {trial ? (
                <Link to={signupPath} className="btn btn-primary">Coba gratis {trial.days} hari <Arrow /></Link>
              ) : (
                <a href={DEMO_MAILTO} className="btn btn-primary">Jadwalkan demo <Arrow /></a>
              )}
              <a href="#solusi" className="btn btn-ghost">Lihat cara kerjanya</a>
            </div>
            <div className="chips">
              <span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M20 6L9 17l-5-5"/></svg>Multi-gudang &amp; cabang</span>
              <span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M20 6L9 17l-5-5"/></svg>Web &amp; aplikasi Android</span>
              <span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M20 6L9 17l-5-5"/></svg>Scanner &amp; printer struk</span>
            </div>
          </div>

          <div className="mock" aria-label="Contoh tampilan dashboard Warkas">
            <div className="mock-bar"><i></i><i></i><i></i><small>Dashboard · data contoh</small></div>
            <div className="mock-body">
              <div className="mock-side">
                <div className="on">Dashboard</div><div>Pemantauan</div><div>Penjualan</div><div>Sesi kasir</div><div>Stok</div><div>Transfer</div><div>Stock opname</div><div>Laporan</div>
              </div>
              <div className="mock-main">
                <div className="mock-head"><h4>Ringkasan bulan ini</h4><span>Semua gudang ▾</span></div>
                <div className="kpis">
                  <div className="kpi"><small>Revenue</small><b>Rp 184,2 jt</b><em>contoh</em></div>
                  <div className="kpi"><small>HPP (FIFO)</small><b>Rp 121,6 jt</b><em>contoh</em></div>
                  <div className="kpi"><small>Margin</small><b>34,0%</b><em>contoh</em></div>
                  <div className="kpi"><small>Transaksi</small><b>2.418</b><em>contoh</em></div>
                </div>
                <div className="mock-grid">
                  <div className="panel"><h5>Tren penjualan harian</h5>
                    <div className="bars"><span style={{ height: '42%' }}></span><span style={{ height: '55%' }}></span><span style={{ height: '48%' }}></span><span style={{ height: '63%' }}></span><span style={{ height: '58%' }}></span><span style={{ height: '72%' }}></span><span className="hi" style={{ height: '90%' }}></span><span style={{ height: '66%' }}></span><span style={{ height: '60%' }}></span><span style={{ height: '74%' }}></span><span style={{ height: '81%' }}></span><span className="hi" style={{ height: '95%' }}></span></div>
                  </div>
                  <div className="panel"><h5>Stok menipis &amp; habis</h5>
                    <ul className="low">
                      <li>Gula Pasir 1kg <span className="tag">Menipis</span></li>
                      <li>Minyak Goreng 2L <span className="tag out">Habis</span></li>
                      <li>Kopi Sachet 20g <span className="tag">Menipis</span></li>
                      <li>Teh Celup 25s <span className="tag">Menipis</span></li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <section id="masalah">
        <div className="wrap">
          <span className="eyebrow">Masalah yang sering muncul</span>
          <h2 className="rv">Stok di gudang, penjualan di kasir,<br />laporan di spreadsheet.</h2>
          <div className="grid4">
            <div className="card rv"><div className="ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M12 13v8M3 8l9 5 9-5"/></svg></div><h3>Stok selisih</h3><p>Selisih baru ketahuan saat hitung fisik.</p></div>
            <div className="card rv"><div className="ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/></svg></div><h3>Harga pokok kira-kira</h3><p>Untung-rugi dihitung manual, angkanya tidak pasti.</p></div>
            <div className="card rv"><div className="ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg></div><h3>Kasir terlewat</h3><p>Transaksi tercecer, kas tidak cocok saat tutup.</p></div>
            <div className="card rv"><div className="ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/></svg></div><h3>Data cabang tercecer</h3><p>Tiap lokasi punya file sendiri, sulit digabung.</p></div>
          </div>
        </div>
      </section>

      <section id="solusi" className="solution">
        <div className="wrap">
          <span className="eyebrow">Jawabannya</span>
          <h2 className="rv">Warkas menyatukan keduanya.</h2>
          <p className="lead rv" style={{ marginTop: '14px' }}>Setiap penjualan di kasir langsung mengurangi stok gudang. Setiap barang masuk langsung tercatat harga pokoknya.</p>
          <div className="duo">
            <div className="side wh rv">
              <small style={{ opacity: '.7', fontWeight: '600' }}>WAREHOUSE</small>
              <h3>Stok dan dokumen gudang</h3>
              <p className="sub">Semua pergerakan barang tercatat sebagai dokumen.</p>
              <ul><li>Barang masuk dan keluar</li><li>Transfer antar gudang</li><li>Stock opname</li></ul>
            </div>
            <div className="sync rv">
              <div><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M4 9h13l-4-4M20 15H7l4 4"/></svg></div>
              Stok dan transaksi tersinkron
            </div>
            <div className="side ks rv">
              <small style={{ opacity: '.7', fontWeight: '600', color: 'var(--orange)' }}>KASIR</small>
              <h3>Penjualan dan shift kasir</h3>
              <p className="sub">Cepat di depan, rapi di belakang.</p>
              <ul><li>Scan barcode dan cetak struk</li><li>Pembayaran dan kembalian</li><li>Tutup kasir dengan selisih</li></ul>
            </div>
          </div>
          <div className="extras"><span>Multi-gudang dan cabang</span><span>Web dan aplikasi Android</span><span>Scanner dan printer struk</span></div>
        </div>
      </section>

      <section>
        <div className="wrap">
          <div className="feat" id="gudang">
            <div className="copy rv">
              <span className="eyebrow">Untuk tim gudang</span>
              <h2>Semua gudang terpantau, stok lebih terkendali.</h2>
              <ul className="checks">
                <li><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M20 6L9 17l-5-5"/></svg>Stok per gudang, termasuk stok menipis dan habis</li>
                <li><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M20 6L9 17l-5-5"/></svg>Barang masuk dan keluar tercatat sebagai dokumen</li>
                <li><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M20 6L9 17l-5-5"/></svg>Transfer antar gudang, disetujui sisi penerima</li>
                <li><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M20 6L9 17l-5-5"/></svg>Stock opname: bandingkan stok fisik dan sistem</li>
                <li><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M20 6L9 17l-5-5"/></svg>Mutasi dan harga pokok bisa ditelusuri</li>
              </ul>
            </div>
            <div className="rv">
              <div className="shot">
                <div className="mock-head" style={{ marginBottom: '12px' }}><h4>Transfer stok</h4><span>Gudang Pusat → Cabang Timur</span></div>
                <table>
                  <thead><tr><th>No. dokumen</th><th>Tujuan</th><th className="n">Item</th><th>Status</th></tr></thead>
                  <tbody>
                    <tr><td>TRF-0142</td><td>Cabang Timur</td><td className="n">24</td><td><span className="st wt">MENUNGGU</span></td></tr>
                    <tr><td>TRF-0141</td><td>Cabang Barat</td><td className="n">12</td><td><span className="st ok">DISETUJUI</span></td></tr>
                    <tr><td>TRF-0140</td><td>Toko Utara</td><td className="n">8</td><td><span className="st ok">DISETUJUI</span></td></tr>
                    <tr><td>TRF-0139</td><td>Cabang Timur</td><td className="n">31</td><td><span className="st dr">DRAFT</span></td></tr>
                  </tbody>
                </table>
              </div>
              <p className="shot-cap">Tampilan dengan data contoh</p>
            </div>
          </div>

          <div className="feat rev" id="kasir">
            <div className="copy rv">
              <span className="eyebrow">Untuk tim kasir</span>
              <h2>Kasir yang cepat, kas yang cocok.</h2>
              <ul className="checks">
                <li><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M20 6L9 17l-5-5"/></svg>Scan barcode, harga jual terisi otomatis</li>
                <li><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M20 6L9 17l-5-5"/></svg>Diskon, pembayaran, dan kembalian</li>
                <li><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M20 6L9 17l-5-5"/></svg>Struk ke printer thermal Bluetooth</li>
                <li><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M20 6L9 17l-5-5"/></svg>Tahan dan lanjutkan transaksi</li>
                <li><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M20 6L9 17l-5-5"/></svg>Sesi kasir: modal, kas keluar, selisih saat tutup</li>
              </ul>
            </div>
            <div className="rv">
              <div className="shot">
                <div className="pos">
                  <div>
                    <div className="scan"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M11 8v8M15 8v8"/></svg>Scan barcode di sini…</div>
                    <ul className="cart">
                      <li><span>Kopi Sachet 20g<small>3 × Rp 2.500</small></span><b>Rp 7.500</b></li>
                      <li><span>Gula Pasir 1kg<small>1 × Rp 17.000</small></span><b>Rp 17.000</b></li>
                      <li><span>Teh Celup 25s<small>2 × Rp 9.000</small></span><b>Rp 18.000</b></li>
                    </ul>
                  </div>
                  <div className="pay">
                    <div><span>Subtotal</span><span>Rp 42.500</span></div>
                    <div><span>Diskon</span><span>− Rp 2.500</span></div>
                    <div className="tot"><span>Total</span><span>Rp 40.000</span></div>
                    <div><span>Tunai</span><span>Rp 50.000</span></div>
                    <div><span>Kembalian</span><span>Rp 10.000</span></div>
                    <button type="button" tabIndex={-1}>Bayar &amp; cetak struk</button>
                  </div>
                </div>
              </div>
              <p className="shot-cap">Tampilan dengan data contoh</p>
            </div>
          </div>
        </div>
      </section>

      <section className="flow-sec">
        <div className="wrap">
          <span className="eyebrow">Alur kasir</span>
          <h2 className="rv">Satu shift, dari buka kasir sampai tutup.</h2>
          <div className="flow">
            <div className="step rv"><h3>Buka kasir</h3><p>Pilih warehouse, isi modal awal.</p></div>
            <div className="step rv"><h3>Scan barang</h3><p>Scan barcode, harga jual terisi otomatis.</p></div>
            <div className="step rv"><h3>Selesai dan bayar</h3><p>Catat metode bayar, kembalian terhitung.</p></div>
            <div className="step rv"><h3>Cetak struk</h3><p>Struk ke printer thermal Bluetooth.</p></div>
            <div className="step rv"><h3>Tutup kasir</h3><p>Hitung uang fisik, selisih langsung terlihat.</p></div>
          </div>
          <div className="during"><span>Selama shift: tahan dan lanjutkan transaksi</span><span>Catat kas keluar kapan saja</span></div>
        </div>
      </section>

      <section id="pemantauan">
        <div className="wrap">
          <div className="owner-head">
            <div className="rv">
              <span className="eyebrow">Baru · Untuk pemilik bisnis</span>
              <h2>Pantau semua cabang tanpa harus datang satu per satu.</h2>
            </div>
            <p className="lead rv">Menu Pemantauan khusus owner dan admin bisnis. Isinya untuk memantau saja, tidak ada tombol yang mengubah data. Semua jam ditampilkan dalam WIB.</p>
          </div>

          <div className="owner-grid">
            <div className="rv">
              <div className="shot">
                <div className="mock-head" style={{ marginBottom: '12px', gap: '10px', flexWrap: 'wrap' }}><h4>Perbandingan Cabang</h4><div className="exp"><span>Unduh Excel</span><span>Cetak / PDF</span></div></div>
                <table>
                  <thead><tr><th>Cabang</th><th className="n">Penjualan 30 hari</th><th className="n">vs periode lalu</th><th className="n">Stok kritis</th></tr></thead>
                  <tbody>
                    <tr><td>Cabang Timur<span className="hbar" style={{ width: '100%' }}></span></td><td className="n">Rp 62,4 jt</td><td className="n up">▲ naik 12%</td><td className="n">3</td></tr>
                    <tr><td>Gudang Pusat<span className="hbar" style={{ width: '78%' }}></span></td><td className="n">Rp 48,9 jt</td><td className="n up">▲ naik 4%</td><td className="n">1</td></tr>
                    <tr><td>Cabang Barat<span className="hbar" style={{ width: '61%' }}></span></td><td className="n">Rp 38,1 jt</td><td className="n down">▼ turun 7%</td><td className="n">5</td></tr>
                    <tr><td>Toko Utara<span className="hbar" style={{ width: '44%' }}></span></td><td className="n">Rp 27,5 jt</td><td className="n up">▲ naik 2%</td><td className="n">0</td></tr>
                  </tbody>
                </table>
              </div>
              <div className="notif">
                <span className="dot"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/></svg></span>
                <div><b>Ringkasan kemarin · 07:00 WIB</b>Penjualan naik dibanding hari sebelumnya. Cabang terbaik: Cabang Timur. 1 sesi kasir belum ditutup, 3 item stok menipis.<br /><small>Notifikasi pagi untuk owner, berisi angka kemarin</small></div>
              </div>
              <p className="shot-cap">Tampilan dengan data contoh</p>
            </div>

            <div className="mon">
              <div className="card rv"><div className="ico t"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg></div><h3>Perbandingan Cabang</h3><p>Penjualan, pertumbuhan, margin, nilai stok, dan stok kritis tiap cabang dalam satu tabel.</p></div>
              <div className="card rv"><div className="ico o"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg></div><h3>Selisih Kas</h3><p>Sesi kasir yang kurang atau lebih, plus kasir yang lupa tutup lebih dari 24 jam.</p></div>
              <div className="card rv"><div className="ico t"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></div><h3>Antrean Macet</h3><p>Dokumen yang terlalu lama menunggu persetujuan atau belum diselesaikan, lengkap dengan siapa yang harus bertindak.</p></div>
              <div className="card rv"><div className="ico t"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg></div><h3>Piutang &amp; Hutang</h3><p>Invoice yang belum lunas, dikelompokkan menurut umur saldo dan per pelanggan atau pemasok.</p></div>
              <div className="card wide rv"><div className="ico o" style={{ flex: 'none' }}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg></div><div><h3>Aktivitas Tidak Biasa</h3><p>Pembatalan atau penghapusan berulang, transaksi di malam hari, dan perubahan item yang menumpuk, ditandai untuk dicek. Tidak biasa belum tentu salah.</p></div></div>
            </div>
          </div>
        </div>
      </section>

      <section className="docs">
        <div className="wrap">
          <span className="eyebrow">Dari beli sampai tagih</span>
          <h2 className="rv">Dokumen bisnisnya ikut rapi.</h2>
          <div className="grid6">
            <div className="card rv"><div className="ico t"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/></svg></div><h3>Pembelian ke pemasok</h3><p>Catat pembelian dari pemasok beserta uang yang sudah dikeluarkan.</p></div>
            <div className="card rv"><div className="ico t"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/></svg></div><h3>Invoice dan pembayaran</h3><p>Penjualan dan pembelian dalam satu daftar invoice, pembayaran bisa dicatat bertahap.</p></div>
            <div className="card rv"><div className="ico t"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg></div><h3>Cetak dengan kop surat</h3><p>Invoice dan surat jalan siap cetak atau simpan PDF, dengan nama bisnis dan gudang Anda.</p></div>
            <div className="card rv"><div className="ico t"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg></div><h3>Retur</h3><p>Retur dari pelanggan atau ke pemasok: barang bagus kembali ke stok atau diganti, yang rusak dimusnahkan.</p></div>
            <div className="card rv"><div className="ico t"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg></div><h3>Impor dan ekspor item</h3><p>Daftar produk masuk dan keluar lewat file Excel atau CSV.</p></div>
            <div className="card rv"><div className="ico t"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/></svg></div><h3>Kotak notifikasi</h3><p>Permintaan persetujuan, stok menipis, dan ringkasan harian terkumpul di satu tempat.</p></div>
          </div>
        </div>
      </section>

      <section id="keamanan">
        <div className="wrap roles-wrap">
          <div className="rv">
            <span className="eyebrow">Kontrol dan keamanan</span>
            <h2>Satu sistem, peran yang jelas.</h2>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '16px', marginTop: '28px' }}>
              <span className="big7">7</span><p className="lead" style={{ fontSize: '17px', paddingBottom: '10px' }}>peran akses, dari pemilik sampai kasir.</p>
            </div>
            <div className="roles">
              <span>Owner</span><span>Admin Bisnis</span><span>Kepala Cabang</span><span>Staff Gudang</span><span>Kasir</span><span>Finance</span><span>Purchasing</span>
            </div>
          </div>
          <div className="stack">
            <div className="card rv"><div className="ico l"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg></div><div><h3>Data terpisah per bisnis</h3><p>Cocok untuk banyak bisnis dalam satu sistem.</p></div></div>
            <div className="card rv"><div className="ico t"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></div><div><h3>Staf sesuai gudangnya</h3><p>Akses dibatasi ke gudang yang dipegang.</p></div></div>
            <div className="card rv"><div className="ico t"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/></svg></div><div><h3>Jejak dan notifikasi</h3><p>Siapa melakukan apa, plus kabar persetujuan dan stok menipis.</p></div></div>
          </div>
        </div>
      </section>

      <section id="laporan" style={{ paddingTop: '0' }}>
        <div className="wrap">
          <span className="eyebrow">Laporan</span>
          <h2 className="rv">Angka yang bisa dipercaya.</h2>
          <div className="grid3">
            <div className="card rv"><div className="ico t"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 6h16M4 12h10M4 18h6"/></svg></div><h3>Harga pokok otomatis</h3><p>Metode FIFO: barang masuk duluan, keluar duluan. Laba dan margin dihitung tiap transaksi.</p>
              <div className="fifo"><span>Masuk 1</span><span>Masuk 2</span><span>Masuk 3</span></div></div>
            <div className="card rv"><div className="ico t"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 17l6-6 4 4 8-8M15 7h6v6"/></svg></div><h3>Dashboard dan tren</h3><p>Tren penjualan harian, revenue, HPP, dan margin, per periode atau per gudang.</p></div>
            <div className="card rv"><div className="ico t"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/><path d="M9 12l2 2 4-4"/></svg></div><h3>Siap diaudit</h3><p>Riwayat sesi kasir, jejak aktivitas, dan peringatan saat ada selisih kas. Laporan pemantauan bisa diunduh ke Excel atau PDF.</p></div>
          </div>
        </div>
      </section>

      <section id="harga" className="pricing">
        <div className="wrap">
          <div className="price-head">
            <div>
              <span className="eyebrow">Harga</span>
              <h2 className="rv">Harga jelas, sesuai ukuran bisnis Anda.</h2>
              <p className="lead" style={{ marginTop: '14px' }}>Pilih paket yang pas untuk jumlah gudang dan cabang Anda, lalu naik paket kapan saja saat bisnis bertambah.</p>
            </div>
          </div>

          <PlanCards catalog={catalog} failed={failed} signupPath={signupPath} />

          <p className="price-foot">Harga dalam Rupiah, per perusahaan per bulan{catalog && !catalog.prices_include_tax ? ', belum termasuk PPN' : ''}. Tagihan dikirim setiap bulan ke e-mail pemilik.</p>

          <div className="faq">
            {trial && (
              <details>
                <summary>Bagaimana cara mencobanya?</summary>
                <p>Daftar dengan e-mail dan nomor WhatsApp, lalu pakai Warkas gratis selama {trial.days} hari tanpa kartu kredit. Setelah masa coba berakhir, data Anda tetap tersimpan dan bisa dilihat; pilih paket untuk mulai mencatat lagi.</p>
              </details>
            )}
            <details>
              <summary>Apa yang terjadi kalau tagihan telat dibayar?</summary>
              <p>Kami kirim pengingat lebih dulu. Kalau tetap belum dibayar, akses ke aplikasi dinonaktifkan sementara sampai tagihan lunas. Data Anda tidak dihapus, dan akses kembali otomatis setelah pembayaran diterima.</p>
            </details>
            <details>
              <summary>Bisa ganti paket di tengah jalan?</summary>
              <p>Bisa. Hubungi kami untuk naik paket kapan saja; batas gudang, item, dan fitur langsung mengikuti paket baru, dan tagihan berikutnya memakai harga paket baru.</p>
            </details>
            <details>
              <summary>Bagaimana cara membayar?</summary>
              <p>Setiap bulan tagihan dikirim ke email owner dengan link pembayaran. Owner juga bisa melihat, mengunduh, dan membayar semua tagihan di Portal Tagihan.</p>
            </details>
          </div>
        </div>
      </section>

      <section className="start">
        <div className="wrap">
          <span className="eyebrow">Langkah berikutnya</span>
          <h2 className="rv">Mulai dari satu gudang. Tumbuh ke semua cabang.</h2>
          <div className="start-steps">
            <div className="card rv"><span className="num">01</span><h3>Impor produk</h3><p>Dari file Excel atau CSV yang sudah Anda punya.</p></div>
            <div className="card rv"><span className="num">02</span><h3>Atur struktur</h3><p>Gudang, cabang, dan peran tim sesuai bisnis Anda.</p></div>
            <div className="card rv"><span className="num">03</span><h3>Mulai bertransaksi</h3><p>Gudang dan kasir langsung jalan di sistem yang sama.</p></div>
          </div>
        </div>
      </section>

      <section className="cta">
        <div className="wrap">
          <div className="cta-box rv">
            {trial ? (
              <>
                <h2>Coba Warkas gratis {trial.days} hari.</h2>
                <p>Tanpa kartu kredit. Akun dan gudang pertama Anda langsung siap dipakai.</p>
              </>
            ) : (
              <>
                <h2>Ingin lihat langsung? Kami siapkan demo.</h2>
                <p>Ceritakan jumlah gudang dan cabang Anda, kami tunjukkan alurnya dengan data contoh.</p>
              </>
            )}
            <div className="hero-cta">
              {trial && <Link to={signupPath} className="btn btn-primary">Coba gratis</Link>}
              <a href={DEMO_MAILTO} className={`btn ${trial ? 'btn-ghost' : 'btn-primary'}`}>Minta demo</a>
            </div>
          </div>
        </div>
      </section>

      <footer>
        <div className="wrap">
          <a href="#atas" className="logo" style={{ fontSize: '17px' }}><span className="logo-mark"><img src="/logo.png" alt="" /></span>Warkas</a>
          <span>© {new Date().getFullYear()} PT. Inovasi Teknologi Pintar</span>
        </div>
      </footer>
    </div>
  )
}
