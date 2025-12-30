'use client'

export default function TrustBar() {
  const companies = [
    'Tata Digital',
    'HDFC Bank',
    'CRED',
    'Razorpay',
    'Paytm',
    'PhonePe',
    'Infosys',
    'Uber',
    'Databricks',
  ]

  // Duplicate for seamless infinite scroll
  const duplicatedCompanies = [...companies, ...companies]

  return (
    <section className="bg-black border-t border-[#1A1A1A] py-8 sm:py-12 lg:py-16 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6 sm:mb-8">
        <p className="text-center text-xs sm:text-sm uppercase tracking-wider text-gray-500">
          Trusted by data teams at
        </p>
      </div>
      
      <div className="relative">
        {/* Left fade */}
        <div className="absolute left-0 top-0 bottom-0 w-16 sm:w-24 lg:w-32 bg-gradient-to-r from-black to-transparent z-10 pointer-events-none" />
        
        {/* Right fade */}
        <div className="absolute right-0 top-0 bottom-0 w-16 sm:w-24 lg:w-32 bg-gradient-to-l from-black to-transparent z-10 pointer-events-none" />
        
        {/* Scrolling companies */}
        <div className="flex gap-6 sm:gap-8 lg:gap-12 animate-scroll">
          {duplicatedCompanies.map((company, index) => (
            <div key={index} className="flex-shrink-0">
              <span className="text-lg sm:text-xl lg:text-2xl font-semibold text-gray-400 whitespace-nowrap">
                {company}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
