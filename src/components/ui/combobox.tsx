/* eslint-disable react-hooks/exhaustive-deps */
'use client';

import * as React from 'react';
import { ChevronDown, Check } from 'lucide-react';

import { cn, throttle } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';

interface StaticComboboxProps {
  emptyLabel?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  placeholder: string;
  data: Array<{ value: string; label: string }>;
  onSelect: (value: string) => void;
  width?: React.CSSProperties['width'];
}

export function StaticCombobox({
  emptyLabel = 'No item found',
  searchable = true,
  searchPlaceholder = 'Search item...',
  placeholder,
  data,
  onSelect,
  width,
}: StaticComboboxProps) {
  const [open, setOpen] = React.useState<boolean>(false);
  const [value, setValue] = React.useState<string>('');

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant='outline'
          role='combobox'
          aria-expanded={open}
          className={cn('w-72 justify-between', width)}>
          {value
            ? data.find((item) => item.value === value)?.label
            : placeholder}
          <ChevronDown className='ml-2 h-4 w-4 shrink-0 opacity-50' />
        </Button>
      </PopoverTrigger>
      <PopoverContent className={cn('w-72 max-w-sm p-0', width)}>
        <Command>
          <CommandInput placeholder={searchPlaceholder} className='h-9' />
          <CommandList>
            {searchable && data.length && (
              <CommandEmpty>{emptyLabel}</CommandEmpty>
            )}
            <CommandGroup>
              {data.map((item) => (
                <CommandItem
                  key={item.value}
                  value={item.value}
                  onSelect={(currentValue) => {
                    setValue(currentValue === value ? '' : currentValue);
                    onSelect(currentValue);
                    setOpen(false);
                  }}>
                  {item.label}
                  <Check
                    className={cn(
                      'ml-auto h-4 w-4',
                      value === item.value ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

interface DynamicComboboxProps {
  emptyLabel?: string;
  searchPlaceholder?: string;
  placeholder: string;
  fetchItems: (
    query: string
  ) => Promise<Array<{ value: string; label: string }>>;
  initialItems?: Array<{ value: string; label: string }>;
  onSelect: (value: string) => void;
  width?: React.CSSProperties['width'];
}

export function DynamicCombobox({
  emptyLabel = 'No item found',
  searchPlaceholder = 'Search item...',
  placeholder,
  fetchItems,
  initialItems = [],
  onSelect,
  width,
}: DynamicComboboxProps) {
  const [open, setOpen] = React.useState<boolean>(false);
  const [value, setValue] = React.useState<string>('');
  const [items, setItems] = React.useState<
    Array<{ value: string; label: string }>
  >([]);
  const [query, setQuery] = React.useState<string>('');
  const [isFetching, setIsFetching] = React.useState<boolean>(false);

  React.useEffect(() => {
    async function fetchInitialItems() {
      setIsFetching(true);
      const initialItems = await fetchItems('');
      setItems(initialItems);
      setIsFetching(false);
    }
    if (initialItems.length) {
      setItems(initialItems);
    } else {
      fetchInitialItems();
    }
  }, []);

  function fetchThenSetItems(query: string) {
    setIsFetching(true);
    fetchItems(query).then((newItems) => {
      setItems(newItems);
      setIsFetching(false);
    });
  }

  const throttledFetchItems = React.useCallback(
    throttle(fetchThenSetItems, 700),
    []
  );

  React.useEffect(() => {
    setIsFetching(true);
    throttledFetchItems(query);
  }, [query]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant='outline'
          role='combobox'
          aria-expanded={open}
          className={cn('w-72 justify-between', width)}>
          {value
            ? items.find((item) => item.value === value)?.label
            : placeholder}
          <ChevronDown className='ml-2 h-4 w-4 shrink-0 opacity-50' />
        </Button>
      </PopoverTrigger>
      <PopoverContent className={cn('w-72 max-w-sm p-0', width)}>
        <Command
          // Override default filter as we are fetching items from the server
          filter={() => 1}>
          <CommandInput
            placeholder={searchPlaceholder}
            className='h-9'
            onValueChange={(newQuery) => setQuery(newQuery)}
            value={query}
          />
          <CommandList>
            {!isFetching && items.length === 0 && (
              <CommandEmpty>{emptyLabel}</CommandEmpty>
            )}
            {isFetching && <CommandEmpty>Loading...</CommandEmpty>}
            <CommandGroup>
              <ScrollArea>
                <div className='max-h-80'>
                  {isFetching && items.length > 0 && (
                    <CommandItem disabled>Filtering locations...</CommandItem>
                  )}
                  {items.map((item) => (
                    <CommandItem
                      key={item.value}
                      value={item.value}
                      onSelect={(currentValue) => {
                        setValue(currentValue === value ? '' : currentValue);
                        onSelect(currentValue);
                        setOpen(false);
                      }}>
                      {item.label}
                      <Check
                        className={cn(
                          'ml-auto h-4 w-4',
                          value === item.value ? 'opacity-100' : 'opacity-0'
                        )}
                      />
                    </CommandItem>
                  ))}
                </div>
              </ScrollArea>
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
