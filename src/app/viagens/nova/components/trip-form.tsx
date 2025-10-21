
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarIcon, Loader2 } from "lucide-react";
import React from "react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useToast } from "@/hooks/use-toast";
import { DateRange } from "react-day-picker";
import type { Trip } from "@/lib/types";

const formSchema = z.object({
  title: z.string().min(5, { message: "Título deve ter no mínimo 5 caracteres." }),
  destination: z.string().min(3, { message: "Destino deve ter no mínimo 3 caracteres." }),
  dateRange: z.object({
    from: z.date({ required_error: "Data de início é obrigatória." }),
    to: z.date({ required_error: "Data de término é obrigatória." })
  }),
  estimatedValue: z.coerce.number().min(0, { message: "Valor deve ser positivo." }),
  halfPriceValue: z.coerce.number().min(0, { message: "Valor deve ser positivo." }).optional(),
  hotelValue: z.coerce.number().min(0, { message: "Valor deve ser positivo." }).optional(),
  insuranceValue: z.coerce.number().min(0, { message: "Valor deve ser positivo." }),
  maxReservations: z.coerce.number().int().min(1, { message: "Mínimo de 1 reserva." }),
  description: z.string().optional(),
});

type TripFormData = Omit<Trip, 'id' | 'clients' | 'partners' | 'otherCosts' | 'paperworkComplete' | 'paymentsComplete' | 'schedulingConflicts' | 'status' | 'startDate' | 'endDate'> & {
    dateRange: { from: Date; to: Date };
};


interface TripFormProps {
    onSave: (data: Omit<Trip, 'id' | 'clients' | 'partners' | 'otherCosts' | 'paperworkComplete' | 'paymentsComplete' | 'schedulingConflicts' | 'status'>) => Promise<void>;
}

export function TripForm({ onSave }: TripFormProps) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      destination: "",
      estimatedValue: 0,
      halfPriceValue: 0,
      hotelValue: 0,
      insuranceValue: 0,
      maxReservations: 20,
      description: "",
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsSubmitting(true);
    const { dateRange, ...rest } = values;
    try {
        await onSave({
            ...rest,
            startDate: dateRange.from.toISOString(),
            endDate: dateRange.to.toISOString(),
        });
        toast({
            title: "Sucesso!",
            description: "Viagem cadastrada com sucesso.",
            variant: "default",
        });
    } catch(e) {
        toast({
            title: "Erro!",
            description: "Não foi possível cadastrar a viagem.",
            variant: "destructive",
        });
    } finally {
        setIsSubmitting(false);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                    <FormItem className="md:col-span-2">
                        <FormLabel>Título da Viagem</FormLabel>
                        <FormControl>
                        <Input placeholder="Ex: Expedição Serras Gaúchas" {...field} />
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
                        <Input placeholder="Ex: Gramado & Canela, RS" {...field} />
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
                            id="date"
                            variant={"outline"}
                            className={cn(
                                "w-full justify-start text-left font-normal",
                                !field.value?.from && "text-muted-foreground"
                            )}
                            >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {field.value?.from ? (
                                field.value.to ? (
                                <>
                                    {format(field.value.from, "dd/MM/y", { locale: ptBR })} -{" "}
                                    {format(field.value.to, "dd/MM/y", { locale: ptBR })}
                                </>
                                ) : (
                                format(field.value.from, "dd/MM/y", { locale: ptBR })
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
                        />
                        </PopoverContent>
                    </Popover>
                    <FormMessage />
                    </FormItem>
                )}
            />
            <FormField
                control={form.control}
                name="estimatedValue"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Valor por Pessoa (Inteira)</FormLabel>
                        <FormControl>
                        <Input type="number" placeholder="2500.00" {...field} />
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
                        <FormLabel>Valor por Pessoa (Meia)</FormLabel>
                        <FormControl>
                        <Input type="number" placeholder="1250.00" {...field} />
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
                        <FormLabel>Valor do Hotel (Opcional)</FormLabel>
                        <FormControl>
                        <Input type="number" placeholder="800.00" {...field} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
            />
            <FormField
                control={form.control}
                name="maxReservations"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Máximo de Reservas</FormLabel>
                        <FormControl>
                        <Input type="number" {...field} />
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
                        <FormLabel>Valor do Seguro (Opcional)</FormLabel>
                        <FormControl>
                        <Input type="number" placeholder="150.00" {...field} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
            />

            <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                    <FormItem className="md:col-span-2">
                        <FormLabel>Descrição da Viagem</FormLabel>
                        <FormControl>
                        <Textarea
                            placeholder="Descreva o roteiro, o que está incluso, etc."
                            {...field}
                        />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
            />
        </div>

        <Button type="submit" className="w-full md:w-auto" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar Viagem
        </Button>
      </form>
    </Form>
  );
}
