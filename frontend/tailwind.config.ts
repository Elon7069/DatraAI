import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: ["class"],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
  	container: {
  		center: true,
  		padding: '2rem',
  		screens: {
  			'2xl': '1400px'
  		}
  	},
  	extend: {
  		fontFamily: {
  			sans: ['Geist', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'sans-serif'],
  		},
  		spacing: {
  			'128': '32rem',
  			'160': '40rem',
  			'192': '48rem',
  		},
  		colors: {
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			},
  			syntra: {
  				blue: '#0EA5E9',
  				teal: '#14B8A6',
  				purple: '#8B5CF6',
  				'blue-dark': '#0284C7',
  				'teal-dark': '#0D9488'
  			},
			yc: {
				bg: {
					primary: '#000000',
					elevated: '#0A0A0A',
					hover: '#161616',
				},
				border: {
					default: '#1A1A1A',
					subtle: '#141414',
					strong: '#252525',
				},
				text: {
					primary: '#FFFFFF',
					secondary: '#999999',
					tertiary: '#666666',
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
			},
			scale: {
				bg: {
					primary: '#000000',
					elevated: '#0A0A0A',
					hover: '#161616',
				},
				border: {
					default: '#1A1A1A',
					hover: '#252525',
				},
				text: {
					primary: '#EDEDED',
					secondary: '#A1A1A1',
					tertiary: '#6B6B6B',
				},
				accent: 'white',
				success: '#00C853',
				warning: '#FFB020',
				error: '#FF3B30',
			}
  		},
  		backgroundImage: {
  			'gradient-syntra': 'linear-gradient(135deg, #0EA5E9 0%, #14B8A6 100%)',
  			'gradient-syntra-hover': 'linear-gradient(135deg, #0284C7 0%, #0D9488 100%)',
  			'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
		keyframes: {
			'accordion-down': {
				from: {
					height: '0'
				},
				to: {
					height: 'var(--radix-accordion-content-height)'
				}
			},
			'accordion-up': {
				from: {
					height: 'var(--radix-accordion-content-height)'
				},
				to: {
					height: '0'
				}
			},
			'fade-in': {
				from: {
					opacity: '0',
					transform: 'translateY(10px)'
				},
				to: {
					opacity: '1',
					transform: 'translateY(0)'
				}
			},
			'slide-in': {
				from: {
					transform: 'translateX(-100%)'
				},
				to: {
					transform: 'translateX(0)'
				}
			},
			'gradient-x': {
				'0%, 100%': {
					'background-size': '200% 200%',
					'background-position': 'left center'
				},
				'50%': {
					'background-size': '200% 200%',
					'background-position': 'right center'
				}
			},
			'gradient-y': {
				'0%, 100%': {
					'background-size': '200% 200%',
					'background-position': 'center top'
				},
				'50%': {
					'background-size': '200% 200%',
					'background-position': 'center bottom'
				}
			},
			'float': {
				'0%, 100%': { transform: 'translateY(0px)' },
				'50%': { transform: 'translateY(-20px)' }
			},
			'glow': {
				'0%': { 'box-shadow': '0 0 20px rgba(14, 165, 233, 0.5)' },
				'100%': { 'box-shadow': '0 0 30px rgba(20, 184, 166, 0.8)' }
			},
			'pulse-slow': {
				'0%, 100%': { opacity: '1' },
				'50%': { opacity: '0.8' }
			},
			'bounce-dot': {
				'0%, 100%': { 
					transform: 'translateY(0)',
					animationTimingFunction: 'cubic-bezier(0.8, 0, 1, 1)'
				},
				'50%': { 
					transform: 'translateY(-25%)',
					animationTimingFunction: 'cubic-bezier(0, 0, 0.2, 1)'
				}
			},
			'scroll': {
				'0%': { transform: 'translateX(0)' },
				'100%': { transform: 'translateX(-50%)' }
			}
		},
		animation: {
			'accordion-down': 'accordion-down 0.2s ease-out',
			'accordion-up': 'accordion-up 0.2s ease-out',
			'fade-in': 'fade-in 0.5s ease-out',
			'slide-in': 'slide-in 0.3s ease-out',
			'gradient-x': 'gradient-x 15s ease infinite',
			'gradient-y': 'gradient-y 15s ease infinite',
			'float': 'float 6s ease-in-out infinite',
			'glow': 'glow 2s ease-in-out infinite alternate',
			'pulse-slow': 'pulse-slow 3s ease-in-out infinite',
			'bounce-dot': 'bounce-dot 0.6s ease-in-out infinite',
			'scroll': 'scroll 40s linear infinite'
		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
}
export default config
