import { Navbar } from "@/components/sections/navbar"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export const metadata = {
  title: "Terms of Service | NexlyDevs",
  description: "Terms and conditions for using NexlyDevs services and purchasing Duely Pro.",
}

export default function TermsPage() {
  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-[800px] px-6 pt-32 pb-40 sm:px-10 sm:pt-40 sm:pb-56">
        
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors mb-12">
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Link>

        <div className="space-y-4">
          <p className="font-mono text-[11px] tracking-[0.25em] text-muted-foreground uppercase">
            Legal
          </p>
          <h1 className="text-[clamp(2.5rem,5vw,4rem)] leading-[1.05] font-normal tracking-tighter">
            Terms of Service
          </h1>
          <p className="text-muted-foreground">Last updated: December 5, 2026</p>
        </div>

        <div className="mt-16 space-y-12 text-base leading-relaxed text-muted-foreground">
          
          <section className="space-y-4">
            <h2 className="text-xl font-medium text-foreground">1. Agreement to Terms</h2>
            <p>
              By accessing this website or purchasing Duely Pro, you agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use our website or products.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-medium text-foreground">2. Description of Service</h2>
            <p>
              NexlyDevs provides custom software development services and digital products. Our primary product, <strong>Duely Pro</strong>, is a WordPress plugin offered as a one-time purchase for $39. This purchase includes lifetime access to the plugin, all future updates, and standard support.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-medium text-foreground">3. Payments and Refunds</h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>All payments are processed securely through Stripe.</li>
              <li>Duely Pro is a one-time payment of $39.00 (USD). There are no hidden or recurring subscription fees.</li>
              <li>Due to the digital nature of the software, all sales are generally final. However, if you experience a technical issue that we cannot resolve within a reasonable timeframe, you may request a refund within <strong>14 days</strong> of purchase.</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-medium text-foreground">4. License and Usage</h2>
            <p>
              When you purchase Duely Pro, we grant you a non-exclusive, non-transferable license to use the plugin on your own websites or on client websites that you directly manage. You may not resell, redistribute, or sublicense the plugin as your own product.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-medium text-foreground">5. Disclaimer of Warranty</h2>
            <p>
              Our website and products are provided on an "AS IS" and "AS AVAILABLE" basis. NexlyDevs makes no warranties, expressed or implied, regarding the operation, reliability, or availability of the software. We do not guarantee that the plugin will function uninterrupted or error-free with all WordPress configurations.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-medium text-foreground">6. Limitation of Liability</h2>
            <p>
              In no event shall NexlyDevs be liable for any indirect, incidental, special, or consequential damages arising out of the use or inability to use our products or services, even if we have been advised of the possibility of such damages.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-medium text-foreground">7. Modifications to Service</h2>
            <p>
              We reserve the right to modify, suspend, or discontinue any part of our website or products at any time. We will not be liable to you or any third party for any such modification or discontinuation.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-medium text-foreground">8. Contact</h2>
            <p>
              If you have any questions regarding these Terms, please contact us at <strong>saimalikawan786@gmail.com</strong>.
            </p>
          </section>

        </div>
      </main>
    </>
  )
}