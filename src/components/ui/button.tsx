import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils.ts';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#145C45] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-[#145C45] text-white shadow-xs hover:bg-[#0E4332] active:scale-[0.99]',
        gold: 'bg-[#D6B66A] text-[#1E2B25] shadow-xs hover:bg-[#e1c681] active:scale-[0.99]',
        outline:
          'border border-[#DDD5C4] bg-white text-[#24332D] hover:bg-[#F4F0E6] hover:border-[#C9BFA9]',
        emeraldOutline:
          'border border-[#145C45] bg-white text-[#145C45] hover:bg-[#EDF5F1]',
        ghost: 'text-[#52645C] hover:bg-[#ECE6D8]/70 hover:text-[#145C45]',
        destructive:
          'border border-[#E7C2BD] bg-white text-[#8C3B32] hover:bg-[#FDF2F2]',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-8.5 px-3 py-1.5 text-xs',
        lg: 'h-12 px-6 py-3 text-sm',
        icon: 'h-9 w-9 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
