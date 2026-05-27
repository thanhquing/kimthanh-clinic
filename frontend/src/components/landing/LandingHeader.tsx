'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'

export function LandingHeader() {
  const [loggedIn, setLoggedIn] = useState(false)

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null
    setLoggedIn(Boolean(token))
  }, [])

  return (
    <header className="border-b border-slate-200 sticky top-0 bg-white/90 backdrop-blur z-40">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <Image
            src="/landing/logo.png"
            alt="KimThanh logo"
            width={36}
            height={36}
            className="w-9 h-9 object-contain"
          />
          <span className="font-bold text-slate-900">KimThanh Clinic</span>
        </Link>
        <nav className="hidden md:flex items-center gap-7 text-sm text-slate-600">
          <a href="#features" className="hover:text-slate-900">Tính năng</a>
          <a href="#workflow" className="hover:text-slate-900">Quy trình</a>
          <a href="#pricing" className="hover:text-slate-900">Bảng giá</a>
          <a href="#faq" className="hover:text-slate-900">FAQ</a>
          {loggedIn ? (
            <Link href="/dashboard" className="hover:text-slate-900">Dashboard</Link>
          ) : (
            <Link href="/auth/login" className="hover:text-slate-900">Đăng nhập</Link>
          )}
        </nav>
        <a
          href="#contact"
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold"
        >
          Đặt lịch demo
        </a>
      </div>
    </header>
  )
}
