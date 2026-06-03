import "./globals.css"
import "@/styles/print.css"
import type { Metadata, Viewport } from "next"
import { Toaster } from "react-hot-toast"
import { ThemeProvider } from "@/components/providers/theme-provider"
import { LanguageProvider } from "@/hooks/use-language"
import { AuthProvider } from "@/hooks/use-auth"
import { QueryProvider } from "@/components/providers/query-provider"

export const metadata: Metadata = {
  title: "Kimthanh Clinic - Healthcare Management System",
  description: "Modern healthcare management system for Kimthanh Clinic",
  keywords: "healthcare, clinic management, medical software, patient care, Kimthanh",
  authors: [{ name: "Kimthanh Clinic Team" }],
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2563EB",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="vi" className="h-full">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;700;800&display=swap"
        />
      </head>
      <body className="h-full font-sans antialiased">
        <QueryProvider>
          <ThemeProvider>
            <LanguageProvider>
            <AuthProvider>
            {children}
            </AuthProvider>
            </LanguageProvider>
            <Toaster 
              position="top-right"
              toastOptions={{
                duration: 4000,
                style: {
                  background: 'rgb(var(--card))',
                  color: 'rgb(var(--foreground))',
                  border: '1px solid rgb(var(--border))',
                  borderRadius: '12px',
                  boxShadow: 'var(--shadow-lg)',
                },
              }}
            />
          </ThemeProvider>
        </QueryProvider>
      </body>
    </html>
  )
}
