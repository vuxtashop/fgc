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
  FormDescription,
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
import { useToast } from '@/hooks/use-toast';

const formSchema = z.object({
  title: z.string().min(3, { message: 'Título deve ter no mínimo 3 caracteres.' }),
  destination: z.string().min(2, { message: 'Destino é obrigatório.' }),
  hotelName: z.string().optional(),
  dateRange: z.object({
    from: z.date({ required_error: 'Data de início é obrigatória.' }),
    to: z.date({ required_error: 'Data de término é obrigatória.' }),
  }),
  busCapacity: z.coerce.number().min(1, { message: 'Informe as vagas do ônibus.' }).default(46),
  busCost: z.coerce.number().min(0).optional(),
  estimatedValue: z.coerce.number().min(0, { message: 'Valor deve ser positivo.' }),
  halfPriceValue: z.coerce.number().min(0).optional(),
  childAgeLimit: z.coerce.number().min(0).max(25).default(10),
  hotelValue: z.coerce.number().min(0).optional(),
  insuranceValue: z.coerce.number().min(0).default(52),
  insuranceProviderName: z.string().optional(),
  description: z.string().optional(),
});

export type NewTripFormValues = z.infer<typeof formSchema>;

interface TripFormProps {
  initialValues?: Partial<{
    title: string;
    destination: string;
    estimatedValue: number;
  }>;
  onSave: (values: NewTripFormValues) => Promise<void>;
}

export function TripForm({ initialValues, onSave }: TripFormProps) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const estVal = initialValues?.estimatedValue || 0;

  const form = useForm<NewTripFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: initialValues?.title || '',
      destination: initialValues?.destination || '',
      hotelName: '',
      busCapacity: 46,
      busCost: 0,
      estimatedValue: estVal,
      halfPriceValue: estVal > 0 ? estVal / 2 : 0,
      childAgeLimit: 10,
      hotelValue: 0,
      insuranceValue: 52,
      insuranceProviderName: 'Affinity',
      description: '',
    },
  });

  async function onSubmit(values: NewTripFormValues) {
    setIsSubmitting(true);
    try {
      await onSave(values);
      toast({
        title: 'Viagem criada!',
        description: 'Abrindo a Planilha Viva da nova viagem...',
      });
    } catch {
      toast({
        title: 'Erro ao salvar viagem',
        description: 'Não foi possível criar a viagem no banco de dados.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem className="md:col-span-2">
                <FormLabel>Nome da Viagem *</FormLabel>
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
                <FormLabel>Destino *</FormLabel>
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
                <FormLabel>Hotel / Pousada</FormLabel>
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
                <FormLabel>Período da Viagem *</FormLabel>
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
                          <span>Selecione ida e volta</span>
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

          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="busCapacity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Vagas Ônibus</FormLabel>
                  <FormControl>
                    <Input type="number" min={1} {...field} />
                  </FormControl>
                  <FormDescription className="text-[11px]">
                    Ex: 46 ou 92 (2 ônibus)
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="busCost"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Custo Ônibus (R$)</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" placeholder="5000" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="estimatedValue"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Valor Adulto (R$)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="1700"
                    {...field}
                    onChange={(e) => {
                      field.onChange(e);
                      const v = parseFloat(e.target.value);
                      if (!isNaN(v) && !form.getValues('halfPriceValue')) {
                        form.setValue('halfPriceValue', Math.round((v / 2) * 100) / 100);
                      }
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="halfPriceValue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Valor Criança (R$)</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" placeholder="850" {...field} />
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
                  <FormLabel>Idade Limite Criança</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="10" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="hotelValue"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Hotel por Pessoa (R$)</FormLabel>
                <FormControl>
                  <Input type="number" step="0.01" placeholder="1350" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="insuranceValue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Seguro Base (R$)</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" placeholder="52" {...field} />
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
                    <Input placeholder="Affinity / Porto" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem className="md:col-span-2">
                <FormLabel>Observações / Roteiro (Opcional)</FormLabel>
                <FormControl>
                  <Textarea
                    rows={3}
                    placeholder="O que está incluso, horário de embarque, observações..."
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <Button type="submit" className="w-full sm:w-auto font-bold" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Criar Viagem e Abrir Planilha
        </Button>
      </form>
    </Form>
  );
}
