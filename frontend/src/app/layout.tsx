import "./globals.css"
import type { Metadata, Viewport } from "next"
import { Toaster } from "react-hot-toast"
import { ThemeProvider } from "@/components/providers/theme-provider"
import { LanguageProvider } from "@/hooks/use-language"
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
  themeColor: "#34C759",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="vi" className="h-full">
      <body className="h-full antialiased">
        <QueryProvider>
          <ThemeProvider>
            <LanguageProvider>
            {children}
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
