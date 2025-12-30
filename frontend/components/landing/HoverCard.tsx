'use client'

import { cn } from '@/lib/utils'
import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'

interface HoverCardProps {
  items: {
    icon: React.ComponentType<{ className?: string }>
    title: string
    description: string
  }[]
  className?: string
}

export const HoverCard = ({ items, className }: HoverCardProps) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  return (
    <div
      className={cn(
        'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8',
        className
      )}
    >
      {items.map((item, idx) => {
        const Icon = item.icon
        return (
          <div
            key={idx}
            className="relative group block p-2 h-full w-full"
            onMouseEnter={() => setHoveredIndex(idx)}
            onMouseLeave={() => setHoveredIndex(null)}
          >
            <AnimatePresence>
              {hoveredIndex === idx && (
                <motion.span
                  className="absolute inset-0 h-full w-full bg-[#2A2A2A] block rounded-xl"
                  layoutId="hoverBackground"
                  initial={{ opacity: 0 }}
                  animate={{
                    opacity: 1,
                    transition: { duration: 0.15 },
                  }}
                  exit={{
                    opacity: 0,
                    transition: { duration: 0.15, delay: 0.2 },
                  }}
                />
              )}
            </AnimatePresence>
            <Card>
              <div className="w-8 h-8 sm:w-10 sm:h-10 bg-[#2A2A2A] rounded-lg flex items-center justify-center mb-3 sm:mb-4 group-hover:bg-[#3A3A3A] transition-colors duration-300">
                <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-white" strokeWidth={1.5} />
              </div>
              <CardTitle>{item.title}</CardTitle>
              <CardDescription>{item.description}</CardDescription>
            </Card>
          </div>
        )
      })}
    </div>
  )
}

const Card = ({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) => {
  return (
    <div
      className={cn(
        'rounded-xl h-full w-full p-4 sm:p-6 overflow-hidden bg-[#1A1A1A] border border-[#2A2A2A] group-hover:border-[#3A3A3A] relative z-20 transition-colors duration-300',
        className
      )}
    >
      <div className="relative z-50">{children}</div>
    </div>
  )
}

const CardTitle = ({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) => {
  return (
    <h3
      className={cn(
        'text-base sm:text-lg font-semibold text-white mb-2 tracking-wide',
        className
      )}
    >
      {children}
    </h3>
  )
}

const CardDescription = ({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) => {
  return (
    <p
      className={cn(
        'text-gray-400 leading-relaxed text-xs sm:text-sm tracking-wide',
        className
      )}
    >
      {children}
    </p>
  )
}

