import Navbar from '@/components/landing/Navbar'
import Hero from '@/components/landing/Hero'
import TrustBar from '@/components/landing/TrustBar'
import MacBookDemo from '@/components/landing/MacBookDemo'
import HowItWorks from '@/components/landing/HowItWorks'
import Features from '@/components/landing/Features'
import Pricing from '@/components/landing/Pricing'
import Footer from '@/components/landing/Footer'

export default function LandingPage() {
  return (
    <div className="bg-[#000000] min-h-screen">
      <Navbar />
      <Hero />
      <MacBookDemo />
      <TrustBar />
      <HowItWorks />
      <Features />
      <Pricing />
      <Footer />
    </div>
  )
}
