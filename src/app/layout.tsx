import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'EU Entry-level Tech Jobs with Visa Support',
  description:
    'Live aggregator of entry-level tech roles in Luxembourg, Finland, and Estonia with visa/relocation support.',
  metadataBase: new URL('https://agentic-b0eba606.vercel.app'),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
