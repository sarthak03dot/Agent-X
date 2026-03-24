'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function LandingPage() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return (
    <div className="relative isolate overflow-hidden">
      {/* Background Orbs */}
      <div className="absolute inset-x-0 -top-40 -z-10 transform-gpu overflow-hidden blur-3xl sm:-top-80">
        <div className="relative left-[calc(50%-11rem)] aspect-[1155/678] w-[36.125rem] -translate-x-1/2 rotate-[30deg] bg-gradient-to-tr from-[#3b82f6] to-[#6366f1] opacity-20 sm:left-[calc(50%-30rem)] sm:w-[72.1875rem]"></div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-16 md:pb-24 pt-10 lg:flex lg:py-40">
        <div className="mx-auto max-w-2xl shrink-0 lg:mx-0 lg:max-w-xl lg:pt-8">
          <div className="mt-16 sm:mt-24 md:mt-32 lg:mt-16">
            <a href="#" className="inline-flex space-x-6">
              <span className="rounded-full bg-blue-500/10 px-3 py-1 text-sm font-semibold leading-6 text-blue-400 ring-1 ring-inset ring-blue-500/20">
                Latest Updates
              </span>
              <span className="inline-flex items-center space-x-2 text-sm font-medium leading-6 text-gray-300">
                <span>Just shipped v2.0</span>
                <svg className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path fillRule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clipRule="evenodd" />
                </svg>
              </span>
            </a>
          </div>
          <h1 className="mt-8 md:mt-10 text-3xl sm:text-4xl md:text-6xl font-bold tracking-tight text-white leading-tight">
            Meet <span className="text-blue-500">AgentX</span>: Your Premium AI Powerhouse
          </h1>
          <p className="mt-6 text-lg leading-8 text-gray-300">
            A next-generation AI agent designed to handle everything from complex coding tasks to daily scheduling. Experience the future of interaction with voice and chat.
          </p>
          <div className="mt-8 md:mt-10 flex flex-col sm:flex-row items-center gap-4 sm:gap-x-6">
            <Link
              href="/chat"
              className="w-full sm:w-auto text-center premium-gradient rounded-full px-8 py-3.5 md:py-4 text-base md:text-lg font-semibold text-white shadow-xl hover:scale-105 transition-transform"
            >
              Get Started
            </Link>
            <Link href="#features" className="text-sm font-semibold leading-6 text-white hover:text-blue-400 transition-colors">
              Learn more <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>

        {/* Feature Grid with Glassmorphism */}
        <div className="mx-auto mt-12 sm:mt-16 lg:mt-0 flex max-w-2xl lg:ml-10 lg:mr-0 lg:max-w-none lg:flex-none xl:ml-32 w-full">
          <div className="flex-none max-w-3xl lg:max-w-none w-full">
            <div className="glass rounded-2xl md:rounded-3xl p-6 md:p-8 border border-white/10 shadow-2xl relative overflow-hidden group">
              <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 relative z-10">
                <div className="space-y-4">
                  <div className="h-10 w-10 md:h-12 md:w-12 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-400">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="md:w-6 md:h-6"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                  </div>
                  <h3 className="text-lg md:text-xl font-bold">Fast Chat</h3>
                  <p className="text-xs md:text-sm text-gray-400">Low-latency responses with qwen2.5 integration.</p>
                </div>
                <div className="space-y-4 md:pt-12">
                  <div className="h-10 w-10 md:h-12 md:w-12 rounded-xl bg-green-500/20 flex items-center justify-center text-green-400">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="md:w-6 md:h-6"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
                  </div>
                  <h3 className="text-lg md:text-xl font-bold">Voice Support</h3>
                  <p className="text-xs md:text-sm text-gray-400">Natural voice interaction for authenticated users.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
