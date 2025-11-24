"use client"

import { MacbookScroll } from "@/components/landing/macbook-scroll"

export default function MacBookDemo() {
  return (
    <section className="w-full overflow-hidden bg-black">
      <MacbookScroll
        title={
          <div className="text-center px-4">
            <h2 className="text-4xl md:text-5xl font-bold text-white mb-4">
              See Datra in Action
            </h2>
            <p className="text-lg md:text-xl text-gray-400 max-w-2xl mx-auto">
              Watch how Datra generates privacy-safe synthetic data in seconds
            </p>
          </div>
        }
        src="https://youtu.be/tvY3Kbaz1nk"
        showGradient={true}
        badge={
          <div className="bg-[#00D4FF]/10 backdrop-blur-sm border border-[#00D4FF]/30 px-4 py-2 rounded-full">
            <span className="text-[#00D4FF] text-sm font-medium flex items-center gap-2">
              <span className="w-2 h-2 bg-[#00D4FF] rounded-full animate-pulse"></span>
              Interactive Demo
            </span>
          </div>
        }
      />
    </section>
  )
}




