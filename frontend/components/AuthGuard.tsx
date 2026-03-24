'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

const PROTECTED_ROUTES = ['/chat'];
const AUTH_ROUTES = ['/login', '/signup'];

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isAuthorized, setIsAuthorized] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    
    if (token) {
      if (AUTH_ROUTES.includes(pathname)) {
        router.push('/chat');
      } else {
        setIsAuthorized(true);
      }
    } else {
      if (PROTECTED_ROUTES.some(route => pathname.startsWith(route))) {
        setIsAuthorized(true); // Allowing guest access to chat container
      } else {
        setIsAuthorized(true);
      }
    }
  }, [pathname, router]);

  return <>{isAuthorized ? children : <div className="min-h-screen bg-transparent" />}</>;
}
