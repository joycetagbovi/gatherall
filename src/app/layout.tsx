import type { Metadata } from 'next';
import { Analytics } from '@vercel/analytics/next';
import '@fontsource-variable/geist';
import '@fontsource-variable/manrope';
import './globals.css';
 import { SpeedInsights } from "@vercel/speed-insights/next"

export const metadata: Metadata = {
  applicationName: 'Gathero',
  title: {
    default: 'Gathero – Event RSVPs and seating',
    template: '%s | Gathero',
  },
  description:
    'Manage event invitations, track responses and arrange dinner seating in your own workspace.',
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang='en'>
      <body>
        <a
          href='#main'
          className='sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-surface focus:p-3'
        >
          Skip to content
        </a>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
