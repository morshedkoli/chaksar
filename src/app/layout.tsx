import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'দৌলতপাড়া',
  description:
    'দৌলতপাড়ার বংশতালিকা একটি জীবন্ত গাছ হিসেবে — প্রতিটি সদস্য একেকটি শাখা, জীবিত হলে পাতায় ভরা, প্রয়াত হলে পত্রহীন।',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0b0f0c',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="bn" className="h-full antialiased bg-stone-950 text-stone-100">
      {/*
       * suppressHydrationWarning is scoped to this element only — it does not
       * suppress mismatches in children. It's needed here because browser
       * extensions (password managers, shortcut tools, etc.) inject attributes
       * like `bis_register` or `cz-shortcut-listen` onto <body> before React
       * hydrates, which is a client-only change React can't have predicted
       * from the server render. See:
       * https://react.dev/reference/react-dom/client/hydrateRoot#suppressing-unavoidable-hydration-mismatch-errors
       */}
      <body className="h-full overflow-hidden" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
