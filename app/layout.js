import { headers } from 'next/headers';
import { Archivo, JetBrains_Mono } from 'next/font/google';
import { THEME_SCRIPT } from '@/lib/theme-script';
import './globals.css';

// Archivo is variable on the width axis, so the headline figures can be set
// wide like a scoreboard while the running text stays at normal width — one
// family doing two jobs rather than two families competing.
const sans = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-archivo',
  display: 'swap',
});

// Reserved for service names and dates: those genuinely are machine strings,
// and the fixed width is what lets eight of them line up down a column.
const mono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata = {
  title: 'Service usage · SafeAI Operations',
  description: 'Thirty days of usage across eight services, on one page.',
};

export const viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#eef1f6' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0d14' },
  ],
};

export default async function RootLayout({ children }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
