"use client";

import React, { useState } from 'react';
import Link from 'next/link';

const CONTACT_CATEGORIES = [
  'Pertanyaan Umum',
  'Kemitraan Merchant',
  'Kendala Akun & Aplikasi',
  'Laporan Konten / Toko',
  'Saran & Masukan',
];

const FAQS = [
  {
    q: 'Apa itu Toentoen dan bagaimana cara kerjanya?',
    a: 'Toentoen adalah platform hyperlocal discovery dua arah yang membantu pengguna menemukan barang dan jasa nyata di sekitar mereka, sekaligus membantu merchant lokal menjangkau pelanggan terdekat tanpa perang diskon.',
  },
  {
    q: 'Apakah pendaftaran akun Pengguna atau Merchant dikenakan biaya?',
    a: 'Tidak. Pendaftaran akun di platform Toentoen gratis (mulai Rp 0) baik untuk pengguna maupun pelaku usaha lokal.',
  },
  {
    q: 'Berapa lama tim Toentoen merespons pesan email?',
    a: 'Tim kami beroperasi setiap hari pukul 08.00 – 22.00 WIB dan berupaya membalas setiap pertanyaan dalam waktu maksimal 1x24 jam.',
  },
  {
    q: 'Bagaimana jika saya menemukan merchant atau konten yang melanggar ketentuan?',
    a: 'Anda dapat melaporkannya langsung melalui fitur laporkan di aplikasi Toentoen atau mengirimkan detail laporan melalui formulir di halaman ini beserta tangkapan layar/kronologi.',
  },
];

export function PublicCustomerServiceView() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState(CONTACT_CATEGORIES[0]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          category,
          subject,
          message,
          website,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal mengirim pesan.');
      }

      setSubmittedRef(json.data?.referenceId || 'CS-SENT');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat mengirim pesan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex w-full flex-col bg-slate-50">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#083D39] py-16 sm:py-20">
        <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-block rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-widest text-[#5fd9c4] ring-1 ring-white/15 mb-4">
              Pusat Bantuan &amp; Kontak Resmi
            </span>
            <h1 className="text-3xl font-extrabold leading-tight text-white sm:text-4xl lg:text-5xl">
              Contact Us
            </h1>
            <p className="mt-4 text-sm sm:text-base leading-relaxed text-teal-100/90">
              Punya pertanyaan seputar layanan Toentoen, pendaftaran merchant lokal, atau butuh bantuan terkait akun? Kirimkan pesan Anda dan tim kami akan segera menghubungi Anda melalui email.
            </p>
          </div>
        </div>
      </section>

      {/* Contact Form & Info Section */}
      <section className="py-12 sm:py-16">
        <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            {/* Left Info Cards */}
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
                <h2 className="text-lg font-bold text-slate-900">Informasi Kontak</h2>

                <div className="space-y-4 text-sm">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e6f9f6] text-[#007A74]">
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Email Resmi
                      </p>
                      <a
                        href="mailto:support@toentoen.com"
                        className="font-semibold text-[#007A74] hover:underline"
                      >
                        support@toentoen.com
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e6f9f6] text-[#007A74]">
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Jam Operasional
                      </p>
                      <p className="font-medium text-slate-700">Senin – Minggu</p>
                      <p className="text-xs text-slate-500">08.00 – 22.00 WIB</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e6f9f6] text-[#007A74]">
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Area Layanan
                      </p>
                      <p className="font-medium text-slate-700">DKI Jakarta &amp; Sekitarnya</p>
                      <p className="text-xs text-slate-500">Indonesia</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-teal-100 border-l-4 border-l-[#007A74] bg-teal-50/70 p-5 space-y-2">
                <h3 className="text-sm font-bold text-slate-900">Dokumen Kebijakan &amp; Legal</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Pelajari hak, kewajiban, serta pengelolaan data pribadi Anda di platform Toentoen:
                </p>
                <div className="flex flex-wrap gap-3 pt-1 text-xs font-semibold">
                  <Link href="/privacy-policy" className="text-[#007A74] hover:underline">
                    Kebijakan Privasi &rarr;
                  </Link>
                  <Link href="/terms-of-service" className="text-[#007A74] hover:underline">
                    Syarat &amp; Ketentuan &rarr;
                  </Link>
                </div>
              </div>
            </div>

            {/* Right Contact Form */}
            <div className="lg:col-span-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
                <h2 className="text-xl font-bold text-slate-900">Kirim Pesan ke Tim Kami</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Isi formulir di bawah ini untuk menghubungi tim Toentoen.
                </p>

                {submittedRef ? (
                  <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center space-y-3">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                      <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <h3 className="text-base font-bold text-emerald-900">
                      Pesan Berhasil Terkirim
                    </h3>
                    <p className="text-sm text-emerald-800">
                      Terima kasih telah menghubungi Toentoen. Nomor referensi Anda:{' '}
                      <span className="font-mono font-bold">{submittedRef}</span>. Tim kami akan
                      membalas melalui email Anda.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSubmittedRef(null)}
                      className="mt-2 inline-flex items-center justify-center rounded-full bg-[#00c2a8] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#00a892] transition-colors cursor-pointer"
                    >
                      Kirim Pesan Lainnya
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                    {/* Honeypot */}
                    <input
                      type="text"
                      name="website"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      tabIndex={-1}
                      autoComplete="off"
                      className="hidden"
                      aria-hidden="true"
                    />

                    {error && (
                      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                        {error}
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Nama Lengkap <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Nama Anda"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#00c2a8] focus:outline-none focus:ring-1 focus:ring-[#00c2a8]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Alamat Email <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="nama@email.com"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#00c2a8] focus:outline-none focus:ring-1 focus:ring-[#00c2a8]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Kategori Pertanyaan
                        </label>
                        <select
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00c2a8] focus:outline-none focus:ring-1 focus:ring-[#00c2a8]"
                        >
                          {CONTACT_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Subjek <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          minLength={3}
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          placeholder="Ringkasan topik pesan Anda"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#00c2a8] focus:outline-none focus:ring-1 focus:ring-[#00c2a8]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Pesan / Detail <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        rows={5}
                        required
                        minLength={10}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Jelaskan pertanyaan atau kendala Anda secara singkat dan jelas..."
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#00c2a8] focus:outline-none focus:ring-1 focus:ring-[#00c2a8]"
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
                      <p className="text-xs text-slate-400">
                        Dengan mengirim pesan, Anda menyetujui{' '}
                        <Link href="/privacy-policy" className="text-[#007A74] hover:underline">
                          Kebijakan Privasi
                        </Link>{' '}
                        kami.
                      </p>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex items-center justify-center rounded-full bg-[#00c2a8] px-8 py-3 text-sm font-bold text-white shadow-md shadow-[#00c2a8]/20 transition hover:bg-[#00a892] disabled:opacity-50 cursor-pointer"
                      >
                        {submitting ? 'Mengirim...' : 'Kirim Pesan'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="border-t border-slate-200 bg-white py-12 sm:py-16">
        <div className="container mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-slate-900">Pertanyaan yang Sering Diajukan</h2>
            <p className="mt-2 text-sm text-slate-500">
              Temukan jawaban cepat sebelum menghubungi tim kami.
            </p>
          </div>

          <div className="space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    <svg
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-100 px-5 py-3.5 text-sm leading-relaxed text-slate-600 bg-slate-50/40">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
