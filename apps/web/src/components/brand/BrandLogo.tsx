'use client';
import Image from 'next/image';
import Link from 'next/link';
export function BrandLogo() {
  return <Link href="/" aria-label="SenfOnline" className="brand-logo">
    <Image className="logo-light" src="/brand/logo.svg" alt="SenfOnline" width={240} height={60} priority />
    <Image className="logo-dark" src="/brand/logo-dark.svg" alt="SenfOnline" width={240} height={60} priority />
  </Link>;
}
