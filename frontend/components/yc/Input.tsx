import * as React from 'react'

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  placeholder?: string
}

interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  placeholder?: string
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ placeholder, className = '', ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={`
          w-full bg-[#0A0A0A] border border-[#1A1A1A] rounded-lg
          px-4 py-3.5 text-[#EDEDED] text-[15px]
          focus:outline-none focus:border-[white] focus:ring-1 focus:ring-[white]
          placeholder:text-[#6B6B6B]
          transition-colors duration-200
          ${className}
        `}
        placeholder={placeholder}
        {...props}
      />
    )
  }
)

Input.displayName = 'Input'

export const TextArea = React.forwardRef<HTMLTextAreaElement, TextAreaProps>(
  ({ placeholder, className = '', ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={`
          w-full bg-[#0A0A0A] border border-[#1A1A1A] rounded-lg
          px-4 py-3.5 text-[#EDEDED] text-[15px]
          focus:outline-none focus:border-[white] focus:ring-1 focus:ring-[white]
          placeholder:text-[#6B6B6B]
          transition-colors duration-200
          min-h-[120px]
          ${className}
        `}
        placeholder={placeholder}
        {...props}
      />
    )
  }
)

TextArea.displayName = 'TextArea'





