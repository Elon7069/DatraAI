import * as React from 'react'

interface IconProps extends React.SVGProps<SVGSVGElement> {
  className?: string
}

export const Check: React.FC<IconProps> = ({ className = '', ...props }) => (
  <svg 
    className={className} 
    width="16" 
    height="16" 
    viewBox="0 0 16 16" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2"
    {...props}
  >
    <path d="M13 4L6 11L3 8" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
)

Check.displayName = 'Check'





