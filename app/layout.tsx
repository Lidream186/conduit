import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AuthProvider } from '@/components/AuthProvider';
import { Footer } from '@/components/Footer';
import { Navbar } from '@/components/Navbar';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Conduit — Write what you learn',
    template: '%s · Conduit',
  },
  description:
    'A full-stack publishing community for builders: write articles, follow authors, and join the conversation.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <a className="skip-link" href="#main-content">
            Skip to content
          </a>
          <Navbar />
          <main id="main-content" className="site-main">
            {children}
          </main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}

