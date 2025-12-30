import * as React from 'react'

interface IconProps extends React.SVGProps<SVGSVGElement> {
  className?: string
}

export const ChevronRight: React.FC<IconProps> = ({ className = '', ...props }) => (
  <svg 
    className={className} 
    width="16" 
    height="16" 
    viewBox="0 0 16 16" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="1.5"
    {...props}
  >
    <path d="M6 12L10 8L6 4" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
)

ChevronRight.displayName = 'ChevronRight'





