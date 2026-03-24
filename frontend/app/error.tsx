'use client';

import { useEffect } from 'react';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <div className="text-6xl mb-6">⚠️</div>
      <h2 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-red-400 to-pink-500 mb-4">
        Something went wrong!
      </h2>
      <p className="text-gray-400 mb-8 max-w-md">
        We encountered an unexpected error. Don't worry, our agents are on it.
      </p>
      <button
        onClick={() => reset()}
        className="premium-gradient px-8 py-3 rounded-xl font-bold hover:scale-105 transition-transform"
      >
        Try again
      </button>
    </div>
  );
}
