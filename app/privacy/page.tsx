import { Navbar } from "@/components/sections/navbar"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export const metadata = {
  title: "Privacy Policy | NexlyDevs",
  description: "Learn how NexlyDevs and Duely collect, use, and protect your data.",
}

export default function PrivacyPage() {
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
            Privacy Policy
          </h1>
          <p className="text-muted-foreground">Last updated: December 5, 2026</p>
        </div>

        <div className="mt-16 space-y-12 text-base leading-relaxed text-muted-foreground">
          
          <section className="space-y-4">
            <h2 className="text-xl font-medium text-foreground">1. Introduction</h2>
            <p>
              Welcome to NexlyDevs. We operate the NexlyDevs studio website and develop the Duely Pro WordPress plugin. We respect your privacy and are committed to protecting your personal data. This Privacy Policy explains how we collect, use, and safeguard your information when you visit our website or use our products.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-medium text-foreground">2. Information We Collect</h2>
            <p>We only collect the information necessary to provide our services:</p>
            <ul className="list-disc pl-5 space-y-2">
              <li><strong>Account Data:</strong> When you sign up, we collect your name, email address, and authentication data. This is securely managed by our authentication provider, Supabase.</li>
              <li><strong>Payment Data:</strong> When you purchase Duely Pro, your payment is processed securely by Stripe. We do not store or have access to your raw credit card numbers.</li>
              <li><strong>Contact Data:</strong> When you use our contact form, we collect your name, email, and message details via Formspree.</li>
              <li><strong>Usage Data:</strong> We may collect standard server logs (IP address, browser type) to ensure our website is secure and functioning properly.</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-medium text-foreground">3. How We Use Your Information</h2>
            <p>We use the collected information for the following purposes:</p>
            <ul className="list-disc pl-5 space-y-2">
              <li>To create and manage your account.</li>
              <li>To process your $39 one-time payment for Duely Pro.</li>
              <li>To send you transaction receipts and essential account notifications.</li>
              <li>To respond to your inquiries submitted through our contact form.</li>
              <li>To maintain the security and integrity of our services.</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-medium text-foreground">4. Third-Party Services</h2>
            <p>We rely on trusted third-party services to operate our business. These providers have their own privacy policies governing how they handle your data:</p>
            <ul className="list-disc pl-5 space-y-2">
              <li><strong>Supabase:</strong> For secure database storage and user authentication.</li>
              <li><strong>Stripe:</strong> For secure payment processing and fraud prevention.</li>
              <li><strong>Formspree:</strong> For handling contact form submissions.</li>
              <li><strong>Vercel:</strong> For website hosting and content delivery.</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-medium text-foreground">5. Data Security</h2>
            <p>
              We implement industry-standard security measures to protect your data. All traffic is encrypted using TLS (HTTPS). Passwords are securely hashed, and database access is strictly controlled. However, no method of transmission over the Internet or electronic storage is 100% secure, and we cannot guarantee absolute security.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-medium text-foreground">6. Your Data Rights</h2>
            <p>
              Depending on your location, you may have rights under GDPR or CCPA to access, correct, or delete your personal data. You can manage your profile data directly in your account settings, or request account deletion through our platform. If you have questions about your data, please contact us.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-medium text-foreground">7. Contact Us</h2>
            <p>
              If you have any questions about this Privacy Policy, please contact us at <strong>saimalikawan786@gmail.com</strong>.
            </p>
          </section>

        </div>
      </main>
    </>
  )
}