import { cn } from '@/lib/utils';
import { FormControl, FormItem, FormLabel, FormMessage } from './form';

type OPTFormItemProps = {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
  sup?: string;
};

export default function OPTReadOnlyField({
  required = false,
  label,
  children,
  className,
  sup,
}: OPTFormItemProps) {
  return (
    <div className={className}>
      <div className='flex text-sm font-medium leading-none mb-2'>
        {label} <sup className='text-slate-500'>{sup}</sup>
      </div>
      {children}
    </div>
  );
}
