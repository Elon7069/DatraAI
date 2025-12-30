"use client";

import React from 'react';

interface PricingTier {
  name: string;
  price: string;
  credits: string;
  creditsNumeric: number;
  description: string;
  features: Array<{
    text: string;
    included: boolean;
  }>;
  isPopular?: boolean;
  isEnterprise?: boolean;
  buttonText: string;
}

const pricingTiers: PricingTier[] = [
  {
    name: 'Small Projects',
    price: '$49',
    credits: '100,000',
    creditsNumeric: 100000,
    description: 'Perfect for individual developers and small teams',
    buttonText: 'Get Started',
    features: [
      { text: 'CSV/Excel upload', included: true },
      { text: 'Basic models (CTGAN, Copula)', included: true },
      { text: 'Email support', included: true },
      { text: 'GDPR compliant', included: true },
      { text: 'No API access', included: false },
    ],
  },
  {
    name: 'Startups',
    price: '$199',
    credits: '500,000',
    creditsNumeric: 500000,
    description: 'Ideal for growing startups and businesses',
    buttonText: 'Get Started',
    isPopular: true,
    features: [
      { text: 'CSV/Excel upload', included: true },
      { text: 'Basic models (CTGAN, Copula)', included: true },
      { text: 'Email support', included: true },
      { text: 'GDPR compliant', included: true },
      { text: 'REST API access', included: true },
      { text: 'Advanced models (PAR, TVAE)', included: true },
      { text: 'Priority support (24h)', included: true },
      { text: 'Custom privacy levels', included: true },
      { text: 'Batch generation', included: true },
      { text: 'HIPAA compliant', included: true },
    ],
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    credits: 'Unlimited',
    creditsNumeric: -1,
    description: 'For large organizations with custom needs',
    buttonText: 'Contact Sales',
    isEnterprise: true,
    features: [
      { text: 'Everything in Startups, plus:', included: true },
      { text: 'Unlimited usage', included: true },
      { text: 'Dedicated account manager', included: true },
      { text: 'Custom models & training', included: true },
      { text: 'On-premise deployment', included: true },
      { text: 'SSO / SAML integration', included: true },
      { text: 'SLA guarantee (99.9%)', included: true },
      { text: 'White-label API', included: true },
      { text: 'Multi-user workspace', included: true },
      { text: 'SOC 2 Type II certified', included: true },
    ],
  },
];

const Pricing: React.FC = () => {
  const formatCredits = (credits: number): string => {
    if (credits === -1) return 'Unlimited';
    return credits.toLocaleString();
  };

  const formatImages = (credits: number): string => {
    if (credits === -1) return 'Unlimited';
    return (credits / 10).toLocaleString();
  };

  return (
    <section className="py-12 sm:py-16 md:py-24 lg:py-32 xl:py-40 bg-black" id="pricing">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-8 sm:mb-12 lg:mb-20">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-light text-white mb-3 sm:mb-4 lg:mb-5">
            Simple, Credit-Based Pricing
          </h2>
          <p className="text-sm sm:text-base text-gray-400 mb-4 sm:mb-6 lg:mb-8 px-4">
            Pay only for what you use. 1 credit = 1 row or 10 credits = 1 image
          </p>
        </div>

        {/* Pricing Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
          {pricingTiers.map((tier, index) => (
            <div
              key={index}
              className={`relative bg-[#1A1A1A] border rounded-xl sm:rounded-2xl p-4 sm:p-6 lg:p-8 flex flex-col ${
                tier.isPopular ? 'border-2 border-white' : 'border-[#2A2A2A]'
              }`}
            >
              {/* Popular Badge */}
              {tier.isPopular && (
                <div className="absolute -top-3 sm:-top-4 left-1/2 transform -translate-x-1/2">
                  <span className="bg-white text-black px-3 sm:px-4 py-0.5 sm:py-1 rounded-full text-xs sm:text-sm font-semibold">
                    Most Recommended
                  </span>
                </div>
              )}

              {/* Tier Name */}
              <h3 className="text-sm sm:text-base font-semibold text-gray-400 mb-3 sm:mb-4 uppercase tracking-wider">
                {tier.name}
              </h3>

              {/* Price */}
              <div className="mb-2 sm:mb-3">
                <span className="text-3xl sm:text-4xl font-light text-white">
                  {tier.price}
                </span>
                {!tier.isEnterprise && (
                  <span className="text-gray-400 ml-2 text-sm sm:text-base">/month</span>
                )}
              </div>

              {/* Credits */}
              <div className="mb-4 sm:mb-5">
                <div className="text-sm sm:text-base text-gray-300">
                  {tier.credits} credits/month
                </div>
              </div>


              {/* Description */}
              <p className="text-gray-400 mb-4 sm:mb-5 lg:mb-7 text-xs sm:text-sm leading-relaxed">
                {tier.description}
              </p>

              {/* Features */}
              <div className="flex-grow mb-5 sm:mb-7">
                <ul className="space-y-2 sm:space-y-2.5">
                  {tier.features.map((feature, featureIndex) => (
                    <li
                      key={featureIndex}
                      className="flex items-start text-xs"
                    >
                      {feature.included ? (
                        <svg
                          className="w-3 h-3 sm:w-4 sm:h-4 text-white mr-2 sm:mr-2.5 flex-shrink-0 mt-0.5"
                          fill="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
                        </svg>
                      ) : (
                        <svg
                          className="w-3 h-3 sm:w-4 sm:h-4 text-gray-600 mr-2 sm:mr-2.5 flex-shrink-0 mt-0.5"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                      )}
                      <span
                        className={
                          feature.included ? 'text-white' : 'text-gray-600'
                        }
                      >
                        {feature.text}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* CTA Button */}
              <button
                className={`w-full py-2 sm:py-2.5 px-4 sm:px-5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                  tier.isPopular
                    ? 'bg-white text-black hover:bg-gray-200'
                    : 'bg-transparent border border-gray-700 text-white hover:bg-gray-800'
                }`}
              >
                {tier.buttonText}
              </button>
            </div>
          ))}
        </div>

        {/* Additional Info */}
        <div className="mt-8 sm:mt-12 lg:mt-16 text-center px-4">
          <p className="text-gray-400 text-xs sm:text-sm">
            All plans include GDPR compliance and secure data handling.{' '}
            <a href="#" className="text-white hover:text-gray-300 font-medium underline">
              View detailed comparison →
            </a>
          </p>
        </div>
      </div>
    </section>
  );
};

export default Pricing;
