import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "工作台 | 个人极客生产力中枢",
  description: "苹果风格毛玻璃桌面工作台与生产力仪表盘",
};

/**
 * Runs before first paint so the stored / system theme is applied without a
 * flash of the wrong colours.
 */
const themeInitScript = `(function(){try{
  var t=localStorage.getItem('workbench-theme')||'system';
  var light=t==='light'||(t==='system'&&window.matchMedia('(prefers-color-scheme: light)').matches);
  var d=document.documentElement;
  d.classList.toggle('light',light);
  d.classList.toggle('dark',!light);
  d.style.colorScheme=light?'light':'dark';
}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} min-h-full bg-base text-fg-strong antialiased`}>
        {children}
      </body>
    </html>
  );
}
