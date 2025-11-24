import * as React from 'react'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
  children: React.ReactNode
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ children, variant = 'primary', size = 'md', className = '', ...props }, ref) => {
    const baseStyles = 'font-semibold transition-all duration-200 inline-flex items-center justify-center'
    
    const variants = {
      primary: 'bg-white text-black hover:bg-gray-200 active:scale-[0.98]',
      secondary: 'bg-transparent text-[#EDEDED] border border-[#252525] hover:bg-[#161616]',
      ghost: 'bg-transparent text-[#A1A1A1] hover:text-[#EDEDED] hover:bg-[#161616]',
    }
    
    const sizes = {
      sm: 'px-4 py-2 text-sm rounded-md',
      md: 'px-8 py-3.5 text-[15px] rounded-lg',
      lg: 'px-10 py-4 text-base rounded-lg',
    }
    
    return (
      <button 
        ref={ref}
        className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
        {...props}
      >
        {children}
      </button>
    )
  }
)

Button.displayName = 'Button'


