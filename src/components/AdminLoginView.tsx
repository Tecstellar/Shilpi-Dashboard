import React, { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import lottie from 'lottie-web';
import { Lock, Mail, Eye, EyeOff, ArrowUpRight, ShieldCheck, LogIn, Loader2 } from 'lucide-react';

interface AdminLoginViewProps {
  onSuccess: (user: { email: string; role: string }) => void;
}

export default function AdminLoginView({ onSuccess }: AdminLoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const lottieRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const sheenRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!lottieRef.current) return;
    const anim = lottie.loadAnimation({
      container: lottieRef.current,
      renderer: 'svg',
      loop: true,
      autoplay: true,
      path: '/login-animation.json',
    });
    return () => {
      anim.destroy();
    };
  }, []);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const ctx = gsap.context(() => {
      gsap.from('.login-hero-logo', {
        y: -14,
        opacity: 0,
        duration: 0.6,
        ease: 'power3.out',
      });
      gsap.from('.login-hero-lottie', {
        scale: 0.92,
        y: 18,
        opacity: 0,
        duration: 0.75,
        delay: 0.12,
        ease: 'power3.out',
      });
      gsap.from('.login-card', {
        y: 20,
        scale: 0.985,
        opacity: 0,
        duration: 0.6,
        delay: 0.1,
        ease: 'power3.out',
      });
      gsap.from('.login-stagger', {
        y: 12,
        opacity: 0,
        duration: 0.45,
        stagger: 0.06,
        delay: 0.22,
        ease: 'power2.out',
      });
    }, containerRef);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (!error || !cardRef.current) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    gsap.fromTo(
      cardRef.current,
      { x: -6 },
      { x: 0, duration: 0.4, ease: 'elastic.out(1, 0.3)' }
    );
  }, [error]);

  const triggerButtonClickAnimation = () => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    if (btnRef.current) {
      gsap.fromTo(
        btnRef.current,
        { scale: 0.95 },
        { scale: 1, duration: 0.38, ease: 'back.out(2.4)' }
      );
    }
    if (sheenRef.current) {
      gsap.fromTo(
        sheenRef.current,
        { xPercent: -120, opacity: 0.55 },
        { xPercent: 180, opacity: 0, duration: 0.55, ease: 'power2.out' }
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    triggerButtonClickAnimation();
    setError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || 'Invalid credentials.');
        setSubmitting(false);
        return;
      }

      onSuccess(data.user);
    } catch {
      setError('Unable to reach authentication service.');
      setSubmitting(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className="min-h-[100dvh] grid grid-cols-1 lg:grid-cols-2 bg-[#faf8f9] text-[#121214] font-sans"
    >
      {/* LEFT HALF (50%): RICH PINK BRAND SHOWCASE + CENTERED LOTTIE + CURVED EDGE */}
      <div className="hidden lg:flex relative flex-col items-center justify-between p-10 xl:p-14 pr-16 xl:pr-24 bg-gradient-to-br from-[#c41452] via-[#a30e42] to-[#74062c] text-white overflow-hidden">
        {/* Flowing Organic Curve Transition to Right Panel */}
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute top-0 right-[-1px] h-full w-16 xl:w-24 text-[#faf8f9] z-20"
        >
          <path
            d="M 100 0 L 42 0 C 8 28 84 68 38 100 L 100 100 Z"
            fill="currentColor"
          />
        </svg>

        {/* Soft Architectural Radial Lighting */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(255,255,255,0.14)_0%,_transparent_45%),radial-gradient(circle_at_bottom_right,_rgba(18,18,20,0.28)_0%,_transparent_55%)]"
        />

        {/* Top Brand Lockup (Blended natively on pink) */}
        <div className="login-hero-logo relative z-10 w-full flex justify-center pt-2">
          <img
            src="/shilpi-logo-on-pink.png"
            alt="SHILPI — Your Beauty Business, Simplified."
            className="w-[230px] xl:w-[255px] h-auto object-contain"
          />
        </div>

        {/* Centered Hero Lottie Illustration */}
        <div className="login-hero-lottie relative z-10 flex-1 flex items-center justify-center w-full py-6">
          <div className="w-[320px] h-[320px] xl:w-[390px] xl:h-[390px] rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-xs p-6 flex items-center justify-center shadow-[0_24px_60px_-20px_rgba(18,18,20,0.45)]">
            <div ref={lottieRef} className="w-full h-full" />
          </div>
        </div>

        {/* Subtle Bottom Descriptor */}
        <div className="relative z-10 w-full flex items-center justify-between text-xs text-pink-100/80 border-t border-white/15 pt-4 pr-6">
          <span className="font-medium">Shilpi Studio Platform</span>
          <span className="font-medium">Secure Console Portal</span>
        </div>
      </div>

      {/* RIGHT HALF (50%): CLEAN ELEVATED LOGIN FORM */}
      <div className="flex flex-col items-center justify-center p-6 sm:p-10 lg:p-14 bg-[#faf8f9]">
        <div className="w-full max-w-[410px]">
          {/* Mobile Brand Logo (shown only when left half is hidden) */}
          <div className="login-hero-logo flex lg:hidden justify-center mb-7">
            <img
              src="/shilpi_brand_logo_tight.png"
              alt="SHILPI — Your Beauty Business, Simplified."
              className="w-[220px] h-auto object-contain"
            />
          </div>

          {/* Elevated Sign-In Card */}
          <div
            ref={cardRef}
            className="login-card bg-white rounded-2xl p-7 sm:p-8 border border-black/[0.18] shadow-[0_20px_50px_-16px_rgba(18,18,20,0.1)]"
          >
            <div className="login-stagger flex items-center gap-3 mb-6 pb-4 border-b border-black/[0.12]">
              <div className="w-9 h-9 rounded-xl bg-[#ffeef4] border border-[#e8276b]/30 text-[#e8276b] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-[#121214] tracking-tight leading-tight">
                  Welcome back
                </h1>
                <p className="text-xs text-[#71717a] mt-0.5">
                  Sign in to your account
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Email */}
              <div className="login-stagger">
                <label className="block text-xs font-semibold text-[#121214] mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#71717a] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full h-11 pl-10 pr-3.5 text-sm bg-[#faf8f9] border border-black/[0.18] rounded-xl text-[#121214] placeholder-[#71717a]/75 focus:outline-none focus:border-[#e8276b] focus:bg-white transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="login-stagger">
                <label className="block text-xs font-semibold text-[#121214] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#71717a] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full h-11 pl-10 pr-10 text-sm bg-[#faf8f9] border border-black/[0.18] rounded-xl text-[#121214] placeholder-[#71717a]/75 focus:outline-none focus:border-[#e8276b] focus:bg-white transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#71717a] hover:text-[#121214] p-1 transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Inline Error */}
              {error && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#ffeef4] border border-[#e8276b]/35 text-xs font-semibold text-[#a50f45]">
                  {error}
                </div>
              )}

              {/* Submit Button */}
              <button
                ref={btnRef}
                type="submit"
                disabled={submitting}
                onClick={triggerButtonClickAnimation}
                className="login-stagger relative overflow-hidden group w-full h-12 mt-2 rounded-xl bg-gradient-to-r from-[#d61a5b] via-[#e8276b] to-[#b80f4b] hover:from-[#c41452] hover:to-[#9c0b3e] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-between px-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_12px_26px_-8px_rgba(232,39,107,0.55)] hover:-translate-y-[1px] transition-all"
              >
                <span
                  ref={sheenRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/40 to-transparent skew-x-[-20deg] opacity-0"
                />
                <span className="relative z-10 w-7 h-7 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center">
                  <LogIn className="w-3.5 h-3.5" />
                </span>
                <span className="relative z-10">{submitting ? 'Signing in...' : 'Sign In'}</span>
                <span className="relative z-10 w-7 h-7 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform">
                  {submitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  )}
                </span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
