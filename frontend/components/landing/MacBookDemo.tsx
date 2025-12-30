"use client"

import { MacbookScroll } from "@/components/landing/macbook-scroll"

export default function MacBookDemo() {
  return (
    <section className="w-full overflow-hidden bg-black py-8 sm:py-12 lg:py-16">
      <MacbookScroll
        title={
          <div className="text-center px-4">
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-3 sm:mb-4">
              See Datra in Action
            </h2>
            <p className="text-sm sm:text-base md:text-lg lg:text-xl text-gray-400 max-w-2xl mx-auto px-2">
              Watch how Datra generates privacy-safe synthetic data in seconds
            </p>
          </div>
        }
        src="https://youtu.be/tvY3Kbaz1nk"
        showGradient={true}
        badge={
          <div className="bg-[#00D4FF]/10 backdrop-blur-sm border border-[#00D4FF]/30 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full">
            <span className="text-[#00D4FF] text-xs sm:text-sm font-medium flex items-center gap-2">
              <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-[#00D4FF] rounded-full animate-pulse"></span>
              Interactive Demo
            </span>
          </div>
        }
      />
    </section>
  )
}




