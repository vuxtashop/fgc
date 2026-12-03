'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CalendarIcon, Loader2 } from 'lucide-react';
import React from 'react';
import type { DateRange } from 'react-day-picker';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Trip, TripStatus } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';

const formSchema = z.object({
  title: z.string().min(3, { message: 'Título deve ter no mínimo 3 caracteres.' }),
  destination: z.string().min(2, { message: 'Destino é obrigatório.' }),
  hotelName: z.string().optional(),
  status: z.enum(['Em andamento', 'Finalizada', 'Cancelada']),
  dateRange: z.object({
    from: z.date({ required_error: 'Data de início é obrigatória.' }),
    to: z.date({ required_error: 'Data de término é obrigatória.' }),
  }),
  estimatedValue: z.coerce.number().min(0),
  halfPriceValue: z.coerce.number().min(0).optional(),
  childAgeLimit: z.coerce.number().min(0).max(25).optional(),
  hotelValue: z.coerce.number().min(0).optional(),
  insuranceValue: z.coerce.number().min(0).optional(),
  insuranceProviderName: z.string().optional(),
  description: z.string().optional(),
});

interface EditTripFormProps {
  trip: Trip;
  onSave: (updatedTrip: Partial<Omit<Trip, 'id'>>) => Promise<void>;
}

export function EditTripForm({ trip, onSave }: EditTripFormProps) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: trip.title,
      destination: trip.destination,
      hotelName: trip.hotelName || '',
      status: trip.status || 'Em andamento',
      dateRange: {
        from: new Date(trip.startDate),
        to: new Date(trip.endDate),
      },
      estimatedValue: trip.estimatedValue,
      halfPriceValue: trip.halfPriceValue ?? trip.estimatedValue / 2,
      childAgeLimit: trip.childAgeLimit ?? 10,
      hotelValue: trip.hotelValue ?? 0,
      insuranceValue: trip.insuranceValue ?? 0,
      insuranceProviderName: trip.insuranceProviderName || '',
      description: trip.description || '',
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsSubmitting(true);
    try {
      await onSave({
        title: values.title.trim(),
        destination: values.destination.trim(),
        hotelName: values.hotelName?.trim() || '',
        status: values.status as TripStatus,
        startDate: values.dateRange.from.toISOString(),
        endDate: values.dateRange.to.toISOString(),
        estimatedValue: values.estimatedValue,
        halfPriceValue: values.halfPriceValue,
        childAgeLimit: values.childAgeLimit,
        hotelValue: values.hotelValue,
        insuranceValue: values.insuranceValue ?? 0,
        insuranceProviderName: values.insuranceProviderName?.trim() || '',
        description: values.description?.trim() || '',
      });
      toast({ title: 'Sucesso!', description: 'Dados da viagem atualizados.' });
    } catch {
      toast({
        title: 'Erro!',
        description: 'Não foi possível salvar as alterações.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Título da Viagem</FormLabel>
                <FormControl>
                  <Input placeholder="Ex: Águas de Lindóia - 2026" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="destination"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Destino</FormLabel>
                <FormControl>
                  <Input placeholder="Ex: Águas de Lindóia, SP" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="hotelName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Nome do Hotel</FormLabel>
                <FormControl>
                  <Input placeholder="Ex: Hotel Mantovani" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="dateRange"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Período da Viagem</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                        className={cn(
                          'w-full justify-start text-left font-normal',
                          !field.value?.from && 'text-muted-foreground'
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {field.value?.from ? (
                          field.value.to ? (
                            <>
                              {format(field.value.from, 'dd/MM/yyyy', { locale: ptBR })} -{' '}
                              {format(field.value.to, 'dd/MM/yyyy', { locale: ptBR })}
                            </>
                          ) : (
                            format(field.value.from, 'dd/MM/yyyy', { locale: ptBR })
                          )
                        ) : (
                          <span>Selecione o período</span>
                        )}
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      initialFocus
                      mode="range"
                      selected={field.value as DateRange}
                      onSelect={field.onChange}
                      numberOfMonths={2}
                      locale={ptBR}
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Status da Viagem</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="Em andamento">Em andamento</SelectItem>
                    <SelectItem value="Finalizada">Finalizada</SelectItem>
                    <SelectItem value="Cancelada">Cancelada</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="estimatedValue"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Valor Adulto (R$)</FormLabel>
                <FormControl>
                  <Input type="number" step="0.01" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="halfPriceValue"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Valor Criança / Meia (R$)</FormLabel>
                <FormControl>
                  <Input type="number" step="0.01" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="childAgeLimit"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Idade Limite Criança (anos)</FormLabel>
                <FormControl>
                  <Input type="number" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="hotelValue"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Hotel Padrão por Pessoa (R$)</FormLabel>
                <FormControl>
                  <Input type="number" step="0.01" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="insuranceValue"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Valor Base do Seguro (R$)</FormLabel>
                <FormControl>
                  <Input type="number" step="0.01" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="insuranceProviderName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Seguradora</FormLabel>
                <FormControl>
                  <Input placeholder="Ex: Affinity, Porto Seguro" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Roteiro / Observações da Viagem</FormLabel>
                <FormControl>
                  <Textarea
                    rows={3}
                    placeholder="O que está incluso, horário de saída, pontos de embarque..."
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <Button type="submit" className="w-full sm:w-auto" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Salvar Alterações
        </Button>
      </form>
    </Form>
  );
}
