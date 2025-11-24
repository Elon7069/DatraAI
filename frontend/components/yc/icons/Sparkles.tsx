import * as React from 'react'

interface IconProps extends React.SVGProps<SVGSVGElement> {
  className?: string
}

export const Sparkles: React.FC<IconProps> = ({ className = '', ...props }) => (
  <svg 
    className={className} 
    width="24" 
    height="24" 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="1.5"
    {...props}
  >
    <path d="M12 3L13.5 7.5L18 9L13.5 10.5L12 15L10.5 10.5L6 9L10.5 7.5L12 3Z" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M19 3L19.5 4.5L21 5L19.5 5.5L19 7L18.5 5.5L17 5L18.5 4.5L19 3Z" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M19 17L19.5 18.5L21 19L19.5 19.5L19 21L18.5 19.5L17 19L18.5 18.5L19 17Z" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
)

Sparkles.displayName = 'Sparkles'





