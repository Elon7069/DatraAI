import * as React from 'react'

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  children: React.ReactNode
  variant?: 'default' | 'accent' | 'success'
}

export const Badge: React.FC<BadgeProps> = ({ 
  children, 
  variant = 'default',
  className = '',
  ...props 
}) => {
  const variants = {
    default: 'bg-[#161616] text-[#A1A1A1] border-[#1A1A1A]',
    accent: 'bg-[rgba(0,212,255,0.15)] text-[white] border-[white]/30',
    success: 'bg-[#00C853]/10 text-[#00C853] border-[#00C853]/30',
  }
  
  return (
    <span 
      className={`
        inline-flex items-center px-3 py-1 rounded-md text-xs font-medium
        border uppercase tracking-wider
        ${variants[variant]}
        ${className}
      `}
      {...props}
    >
      {children}
    </span>
  )
}

Badge.displayName = 'Badge'





