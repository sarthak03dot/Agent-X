'use client';

import { usePathname } from 'next/navigation';
import Navbar from './Navbar';
import Footer from './Footer';

export default function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isChatPage = pathname === '/chat';

  return (
    <>
      <Navbar />
      <main className={`flex-1 ${isChatPage ? 'pt-20 md:pt-20 pb-0' : 'pt-24 pb-12'}`}>
        {children}
      </main>
      {!isChatPage && <Footer />}
    </>
  );
}
