'use client';

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-white/10 glass py-8 md:py-12">
      <div className="container mx-auto px-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 md:gap-12 text-center lg:text-left">
          <div className="col-span-2">
            <h2 className="text-xl md:text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-indigo-500 mb-4">
              AgentX
            </h2>
            <p className="text-gray-400 max-w-sm mx-auto lg:mx-0 text-sm md:base">
              Empowering developers and creators with next-generation AI agents. Built with passion for the future of human-AI collaboration.
            </p>
          </div>
          <div>
            <h3 className="text-white font-bold mb-4">Product</h3>
            <ul className="space-y-2 text-gray-400 text-sm">
              <li><a href="#" className="hover:text-blue-400">Features</a></li>
              <li><a href="#" className="hover:text-blue-400">Pricings</a></li>
              <li><a href="#" className="hover:text-blue-400">API</a></li>
            </ul>
          </div>
          <div>
            <h3 className="text-white font-bold mb-4">Support</h3>
            <ul className="space-y-2 text-gray-400 text-sm">
              <li><a href="#" className="hover:text-blue-400">Documentation</a></li>
              <li><a href="#" className="hover:text-blue-400">Help Center</a></li>
              <li><a href="#" className="hover:text-blue-400">Privacy Policy</a></li>
            </ul>
          </div>
        </div>
        <div className="mt-8 md:mt-12 pt-6 md:pt-8 border-t border-white/5 text-center text-gray-500 text-xs">
          © {new Date().getFullYear()} AgentX AI. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
