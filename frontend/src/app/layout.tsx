import type { Metadata } from "next";
import { AuthProvider } from "@/lib/auth";
import { LanguageProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dokan — Shop POS + AI",
  description: "POS, stock, dues, and AI helper for stationery and general stores",
};

const THEME_BOOT = `(function(){try{var ok=["light","dark","ocean","sunset","forest","midnight","slate","rose","amber","graphite"];var t=localStorage.getItem("dokan_theme");if(ok.indexOf(t)>=0)document.documentElement.setAttribute("data-theme",t);var l=localStorage.getItem("dokan_lang");if(l==="en"||l==="bn")document.documentElement.lang=l==="bn"?"bn":"en";}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body>
        <ThemeProvider>
          <LanguageProvider>
            <AuthProvider>{children}</AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
