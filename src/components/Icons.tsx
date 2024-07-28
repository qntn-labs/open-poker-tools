import { cn } from '@/lib/utils';
import { LoaderCircle, LucideProps } from 'lucide-react';

export const Icons = {
  spinner: (props: LucideProps) => (
    <LoaderCircle {...props} className={cn('animate-spin', props.className)} />
  ),
};
