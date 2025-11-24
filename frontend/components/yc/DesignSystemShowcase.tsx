'use client'

import * as React from 'react'
import { Button } from './Button'
import { Card } from './Card'
import { Input, TextArea } from './Input'
import { Badge } from './Badge'
import { ChevronRight } from './icons/ChevronRight'
import { Upload } from './icons/Upload'
import { Sparkles } from './icons/Sparkles'
import { Check } from './icons/Check'

export const colors = {
  bg: {
    primary: '#0A0A0A',
    elevated: '#111111',
    hover: '#161616',
  },
  border: {
    default: '#1A1A1A',
    subtle: '#141414',
    strong: '#252525',
  },
  text: {
    primary: '#EDEDED',
    secondary: '#A1A1A1',
    tertiary: '#6B6B6B',
  },
  accent: {
    primary: 'white',
    hover: 'white',
    muted: 'rgba(0, 212, 255, 0.15)',
  },
  status: {
    success: '#00C853',
    warning: '#FFB020',
    error: '#FF3B30',
  }
}

export default function DesignSystemShowcase() {
  return (
    <div className="min-h-screen bg-[#0A0A0A] text-[#EDEDED] p-8">
      {/* Header */}
      <div className="max-w-6xl mx-auto mb-16">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-[white] rounded-lg flex items-center justify-center">
            <span className="text-black font-bold text-lg">D</span>
          </div>
          <h1 className="text-2xl font-bold">Datra</h1>
        </div>
        <p className="text-[#A1A1A1] text-lg">YC-Grade Design System</p>
      </div>

      <div className="max-w-6xl mx-auto space-y-24">
        
        {/* Colors */}
        <section>
          <h2 className="text-3xl font-bold mb-8">Colors</h2>
          <div className="grid grid-cols-4 gap-6">
            <div>
              <p className="text-sm text-[#6B6B6B] mb-3 uppercase tracking-wider">Background</p>
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-[#0A0A0A] border border-[#252525] rounded-lg"></div>
                  <div>
                    <p className="text-sm font-medium">Primary</p>
                    <p className="text-xs text-[#6B6B6B]">#0A0A0A</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-[#111111] border border-[#252525] rounded-lg"></div>
                  <div>
                    <p className="text-sm font-medium">Elevated</p>
                    <p className="text-xs text-[#6B6B6B]">#111111</p>
                  </div>
                </div>
              </div>
            </div>
            
            <div>
              <p className="text-sm text-[#6B6B6B] mb-3 uppercase tracking-wider">Text</p>
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-[#EDEDED] rounded-lg"></div>
                  <div>
                    <p className="text-sm font-medium">Primary</p>
                    <p className="text-xs text-[#6B6B6B]">#EDEDED</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-[#A1A1A1] rounded-lg"></div>
                  <div>
                    <p className="text-sm font-medium">Secondary</p>
                    <p className="text-xs text-[#6B6B6B]">#A1A1A1</p>
                  </div>
                </div>
              </div>
            </div>
            
            <div>
              <p className="text-sm text-[#6B6B6B] mb-3 uppercase tracking-wider">Accent</p>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-[white] rounded-lg"></div>
                <div>
                  <p className="text-sm font-medium">Primary</p>
                  <p className="text-xs text-[#6B6B6B]">white</p>
                </div>
              </div>
            </div>
            
            <div>
              <p className="text-sm text-[#6B6B6B] mb-3 uppercase tracking-wider">Border</p>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-[#0A0A0A] border-2 border-[#1A1A1A] rounded-lg"></div>
                <div>
                  <p className="text-sm font-medium">Default</p>
                  <p className="text-xs text-[#6B6B6B]">#1A1A1A</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Typography */}
        <section>
          <h2 className="text-3xl font-bold mb-8">Typography</h2>
          <div className="space-y-6">
            <div>
              <p className="text-sm text-[#6B6B6B] mb-2">Hero / 72px / Bold</p>
              <h1 className="text-7xl font-bold tracking-tight leading-tight">
                Generate synthetic data
              </h1>
            </div>
            <div>
              <p className="text-sm text-[#6B6B6B] mb-2">H1 / 48px / Bold</p>
              <h1 className="text-5xl font-bold tracking-tight">Enterprise-grade platform</h1>
            </div>
            <div>
              <p className="text-sm text-[#6B6B6B] mb-2">H2 / 36px / Semibold</p>
              <h2 className="text-4xl font-semibold">Build with confidence</h2>
            </div>
            <div>
              <p className="text-sm text-[#6B6B6B] mb-2">Body Large / 18px / Regular</p>
              <p className="text-lg text-[#A1A1A1] leading-relaxed">
                Advanced synthetic data generation with privacy guarantees. GDPR and HIPAA compliant.
              </p>
            </div>
            <div>
              <p className="text-sm text-[#6B6B6B] mb-2">Body / 16px / Regular</p>
              <p className="text-base text-[#A1A1A1] leading-relaxed">
                Generate statistically accurate synthetic datasets for testing, analytics, and compliance.
              </p>
            </div>
          </div>
        </section>

        {/* Buttons */}
        <section>
          <h2 className="text-3xl font-bold mb-8">Buttons</h2>
          <div className="flex flex-wrap gap-4 items-center">
            <Button variant="primary">
              Get Started
              <ChevronRight className="ml-2" />
            </Button>
            <Button variant="secondary">View Documentation</Button>
            <Button variant="ghost">Learn more</Button>
            <Button variant="primary" size="sm">Small Button</Button>
            <Button variant="primary" size="lg">Large Button</Button>
          </div>
        </section>

        {/* Badges */}
        <section>
          <h2 className="text-3xl font-bold mb-8">Badges</h2>
          <div className="flex flex-wrap gap-3">
            <Badge>Default</Badge>
            <Badge variant="accent">SOC 2 Type II</Badge>
            <Badge variant="success">GDPR Compliant</Badge>
            <Badge variant="accent">New</Badge>
          </div>
        </section>

        {/* Inputs */}
        <section>
          <h2 className="text-3xl font-bold mb-8">Inputs</h2>
          <div className="max-w-md space-y-4">
            <Input placeholder="Enter your email" type="email" />
            <Input placeholder="Search datasets..." />
            <TextArea placeholder="Describe your data requirements..." />
          </div>
        </section>

        {/* Cards */}
        <section>
          <h2 className="text-3xl font-bold mb-8">Cards</h2>
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-[#161616] rounded-lg flex items-center justify-center flex-shrink-0">
                  <Upload className="text-[white]" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold mb-2">Upload Dataset</h3>
                  <p className="text-[#A1A1A1] leading-relaxed">
                    Upload CSV, Excel, or connect to your database. We support all major formats.
                  </p>
                </div>
              </div>
            </Card>
            
            <Card hover>
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-[#161616] rounded-lg flex items-center justify-center flex-shrink-0">
                  <Sparkles className="text-[white]" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold mb-2">AI Generation</h3>
                  <p className="text-[#A1A1A1] leading-relaxed">
                    Advanced models learn patterns and generate statistically accurate synthetic data.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* Icons */}
        <section>
          <h2 className="text-3xl font-bold mb-8">Icons</h2>
          <div className="flex gap-8 items-center">
            <div className="text-center">
              <div className="w-16 h-16 bg-[#111111] border border-[#1A1A1A] rounded-lg flex items-center justify-center mb-2">
                <Upload className="text-[#A1A1A1]" />
              </div>
              <p className="text-sm text-[#6B6B6B]">Upload</p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-[#111111] border border-[#1A1A1A] rounded-lg flex items-center justify-center mb-2">
                <Sparkles className="text-[#A1A1A1]" />
              </div>
              <p className="text-sm text-[#6B6B6B]">Sparkles</p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-[#111111] border border-[#1A1A1A] rounded-lg flex items-center justify-center mb-2">
                <Check className="text-[#00C853]" />
              </div>
              <p className="text-sm text-[#6B6B6B]">Check</p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-[#111111] border border-[#1A1A1A] rounded-lg flex items-center justify-center mb-2">
                <ChevronRight className="text-[#A1A1A1]" />
              </div>
              <p className="text-sm text-[#6B6B6B]">Chevron</p>
            </div>
          </div>
        </section>

        {/* Spacing Scale */}
        <section>
          <h2 className="text-3xl font-bold mb-8">Spacing Scale (8px grid)</h2>
          <div className="space-y-4">
            {[8, 16, 24, 32, 48, 64, 96, 128, 160].map(size => (
              <div key={size} className="flex items-center gap-4">
                <div className="w-20 text-sm text-[#6B6B6B]">{size}px</div>
                <div 
                  className="h-8 bg-[white]" 
                  style={{ width: `${size}px` }}
                />
              </div>
            ))}
          </div>
        </section>

        {/* Footer */}
        <section className="pt-16 pb-8 border-t border-[#1A1A1A]">
          <div className="flex justify-between items-center">
            <p className="text-[#6B6B6B] text-sm">
              Design system built with precision and restraint
            </p>
            <div className="flex gap-4">
              <Badge variant="accent">YC-Grade</Badge>
              <Badge variant="success">Production Ready</Badge>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}





