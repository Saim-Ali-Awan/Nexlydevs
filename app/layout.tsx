import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { Providers } from "@/components/providers"
import { ThemeBootstrap } from "@/components/theme-bootstrap"
import { Loader } from "@/components/loader"
import { CustomScrollbar } from "@/components/custom-scrollbar"
import { Toaster } from "@/components/ui/toast" 
import { LayoutWrapper } from "@/components/layout-wrapper" 
import "./globals.css"

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"], display: "swap" })
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], display: "swap" })

export const metadata: Metadata = {
  title: { default: "NexlyDevs Development studio, shipped with care", template: "%s · NexlyDevs" },
  description: "NexlyDevs is a micro development studio building websites, software, and Android apps for specific industries.",
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ThemeBootstrap />
        <noscript>
          <style dangerouslySetInnerHTML={{ __html: 'html, html body { overflow: auto !important; }' }} />
        </noscript>
      </head>
      <body suppressHydrationWarning={true} className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground min-h-screen flex flex-col`}>
        <Providers>
          <Toaster /> 
          <Loader />
          <CustomScrollbar />
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:border focus:border-border">
            Skip to content
          </a>
          
          {/*Replaced Navbar, children div, and Footer with LayoutWrapper */}
          <LayoutWrapper>{children}</LayoutWrapper>
          
        </Providers>
      </body>
    </html>
  )
}