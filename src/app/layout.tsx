import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Inspector } from 'react-dev-inspector';
import { LanguageProvider } from '@/hooks/use-language';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: {
    default: 'OPC | 独立开发者',
    template: '%s | OPC',
  },
  description: 'OPC - 独立开发者，专注小程序开发与个人自媒体，将创意转化为产品',
  keywords: [
    'OPC',
    '独立开发者',
    '小程序开发',
    '自媒体',
    '前端开发',
    '全栈开发',
    'WeChat Mini Program',
    'Independent Developer',
  ],
  authors: [{ name: 'OPC' }],
  creator: 'OPC',
  openGraph: {
    title: 'OPC | 独立开发者',
    description: '专注小程序开发与个人自媒体，将创意转化为产品',
    type: 'website',
    locale: 'zh_CN',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isDev = process.env.COZE_PROJECT_ENV === 'DEV';

  return (
    <html lang="zh" className={inter.variable}>
      <body className="font-sans antialiased">
        <LanguageProvider>
          {isDev && <Inspector />}
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
