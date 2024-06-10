'use client';

import { ApiErrorResponse, Series, SeriesFormValues } from '@/types';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import axios, { AxiosError, HttpStatusCode } from 'axios';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { zodResolver } from '@hookform/resolvers/zod';
import { createSeriesSchema } from '@/lib/zod';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { DynamicCombobox } from '@/components/ui/combobox';
import { Button } from '@/components/ui/button';

interface CreateSeriesPageProps {
  title?: string;
  callback?: (series: Series) => void;
}

export default function CreateSeriesPage() {
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<SeriesFormValues>({
    resolver: zodResolver(createSeriesSchema),
  });
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [locationId, setLocationId] = useState<number | null>(null);

  const router = useRouter();

  useEffect(() => {
    console.log(errors);
  }, [errors]);

  return (
    <section className='flex flex-col items-stretch gap-8 my-4'>
      <div className='flex flex-col items-center'>
        <h1 className='text-xl'>Create Series</h1>
      </div>
      <form className='flex flex-col gap-2' onSubmit={handleSubmit(onSubmit)}>
        <div className='flex flex-col gap-1'>
          <Label htmlFor='series-name'>
            Name <span className='text-red-500'>*</span>
          </Label>
          <Input id='series-name' {...register('name')} />
          {errors.name && (
            <span className='text-sm text-red-500 px-2'>
              {errors.name.message}
            </span>
          )}
        </div>
        <div className='flex flex-col gap-1'>
          <Label htmlFor='series-location'>Location</Label>
          <DynamicCombobox
            fetchItems={(query) => fetchLocations(query)}
            onSelect={(value) => setLocationId(parseInt(value))}
            placeholder='Select location'
            searchPlaceholder='Search location...'
            emptyLabel='No locations found'
            width='w-72'
          />
        </div>
        <div className='flex gap-2'>
          <Button type='submit' disabled={isSaving}>
            {isSaving ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </form>
    </section>
  );

  async function onSubmit(values: SeriesFormValues) {
    try {
      values.locationId = locationId;
      setIsSaving(true);
      const { data, status } = await axios.post<Series | ApiErrorResponse>(
        '/api/series',
        values
      );
      if (status !== HttpStatusCode.Created) {
        setIsSaving(false);
        return toast.error('Failed to create series, please try again later.');
      }
      const series = data as Series;
      console.log(series);
      router.push(`/series/${series.id}`);
    } catch (error) {
      setIsSaving(false);
      if (error instanceof AxiosError) {
        console.log('axios error');
        const response = error.response;
        if (response?.status === HttpStatusCode.BadRequest) {
          const { errors } = response.data as ApiErrorResponse;
          for (const error of errors) {
            setError(error.path[0] as keyof SeriesFormValues, {
              message: error.message,
            });
          }
        }
      }
      setIsSaving(false);
      toast.error('Failed to create series, please try again later.');
    }
  }

  async function fetchLocations(query: string) {
    const { data } = await axios.get<
      {
        id: number;
        name: string;
      }[]
    >(`/api/location?query=${query}`);
    return data.map((location) => ({
      value: location.id.toString(),
      label: location.name,
    }));
  }
}
