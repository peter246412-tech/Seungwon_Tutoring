import {cva,type VariantProps} from 'class-variance-authority';
import {twMerge} from 'tailwind-merge';
import type {ComponentProps} from 'react';
const buttonVariants=cva('inline-flex min-h-10 items-center justify-center rounded-md px-4 text-sm font-medium disabled:opacity-50',{variants:{variant:{default:'bg-blue-700 text-white hover:bg-blue-800',outline:'border border-gray-300 bg-white hover:bg-gray-50'}},defaultVariants:{variant:'default'}});
export function Button({variant,className,...props}:ComponentProps<'button'>&VariantProps<typeof buttonVariants>){
  return <button className={twMerge(buttonVariants({variant}),className)} {...props}/>;
}
