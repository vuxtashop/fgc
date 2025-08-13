
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarIcon, PlusCircle, Trash2, Users, Briefcase, DollarSign } from "lucide-react";
import React, { useMemo } from "react";
import { notFound } from "next/navigation";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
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
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Separator } from "@/components/ui/separator";
import type { Client } from "@/lib/types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { mockClients, mockTrips } from "@/lib/data";
import { Badge } from "@/components/ui/badge";

const emergencyContactSchema = z.object({
  id: z.string(),
  name: z.string().min(2, { message: "Nome deve ter no mínimo 2 caracteres." }),
  phone: z.string().min(10, { message: "Telefone inválido." }),
  relationship: z.string().min(2, { message: "Parentesco deve ser preenchido." }),
});

const linkedClientSchema = z.object({
  clientId: z.string(),
  relationship: z.string().min(2, { message: "Relacionamento deve ser preenchido." }),
});

const formSchema = z.object({
  cpf: z.string().min(11, { message: "CPF inválido." }),
  name: z.string().min(2, { message: "Nome deve ter no mínimo 2 caracteres." }),
  birthDate: z.date({ required_error: "Data de nascimento é obrigatória." }),
  rg: z.string().min(5, { message: "RG inválido." }),
  address: z.string().min(10, { message: "Endereço muito curto." }),
  whatsapp: z.string().min(10, { message: "Número de WhatsApp inválido." }),
  email: z.string().email({ message: "E-mail inválido." }),
  emergencyContacts: z.array(emergencyContactSchema),
  hasDisability: z.boolean().default(false),
  disabilityDetails: z.string().optional(),
  linkedClients: z.array(linkedClientSchema),
});

interface EditClientFormProps {
  client: Client;
}

export function EditClientForm({ client }: EditClientFormProps) {
  const { toast } = useToast();
  if (!client) notFound();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      ...client,
      disabilityDetails: client.disabilityDetails || "",
      emergencyContacts: client.emergencyContacts || [],
      linkedClients: client.linkedClients || [],
    },
  });

  const { fields: emergencyContactFields, append: appendEmergency, remove: removeEmergency } = useFieldArray({
    control: form.control,
    name: "emergencyContacts",
  });

  const { fields: linkedClientFields, append: appendLinked, remove: removeLinked } = useFieldArray({
    control: form.control,
    name: "linkedClients",
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    console.log(values);
    toast({
      title: "Sucesso!",
      description: "Dados do cliente atualizados com sucesso.",
      variant: "default",
    });
  }
  
  const clientTripHistory = useMemo(() => {
    return mockTrips
      .map(trip => {
        const clientInTrip = trip.clients.find(c => c.id === client.id);
        if (clientInTrip) {
          return {
            tripTitle: trip.title,
            tripStatus: trip.status,
            clientPaymentStatus: clientInTrip.paymentStatus,
          };
        }
        return null;
      })
      .filter(Boolean);
  }, [client.id]);

  const watchHasDisability = form.watch("hasDisability");
  const otherClients = mockClients.filter(c => c.id !== client.id);

  const getClientName = (clientId: string) => {
    return mockClients.find(c => c.id === clientId)?.name || "Cliente desconhecido";
  };
  
  const getStatusVariant = (status: string | undefined) => {
    switch (status) {
      case 'Pago':
        return 'default'
      case 'Pendente':
        return 'secondary'
      case 'Atrasado':
        return 'destructive'
      default:
        return 'outline'
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            <FormField
              control={form.control}
              name="cpf"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>CPF</FormLabel>
                  <FormControl>
                    <Input {...field} disabled />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome Completo</FormLabel>
                  <FormControl>
                    <Input placeholder="Nome do cliente" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="birthDate"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Data de Nascimento</FormLabel>
                  <Popover>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant={"outline"}
                          className={cn(
                            "w-full pl-3 text-left font-normal",
                            !field.value && "text-muted-foreground"
                          )}
                        >
                          {field.value ? (
                            format(field.value, "PPP", { locale: ptBR })
                          ) : (
                            <span>Escolha uma data</span>
                          )}
                          <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={field.value}
                        onSelect={field.onChange}
                        disabled={(date) =>
                          date > new Date() || date < new Date("1900-01-01")
                        }
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="rg"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>RG</FormLabel>
                  <FormControl>
                    <Input placeholder="00.000.000-0" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="whatsapp"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>WhatsApp</FormLabel>
                  <FormControl>
                    <Input placeholder="(00) 90000-0000" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>E-mail</FormLabel>
                  <FormControl>
                    <Input placeholder="cliente@email.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="address"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Endereço Completo</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Rua, número, bairro, cidade, estado, CEP"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="hasDisability"
            render={({ field }) => (
              <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
                <div className="space-y-1 leading-none">
                  <FormLabel>
                    Possui alguma deficiência ou necessidade especial?
                  </FormLabel>
                  <FormDescription>
                    Marque esta opção se o cliente necessitar de atenção especial durante as viagens.
                  </FormDescription>
                </div>
              </FormItem>
            )}
          />

          {watchHasDisability && (
            <FormField
              control={form.control}
              name="disabilityDetails"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Detalhes da Necessidade Especial</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Descreva a necessidade do cliente para que possamos nos preparar adequadamente."
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          <Separator />

          <div>
            <h3 className="text-lg font-medium">Contatos de Emergência</h3>
            {emergencyContactFields.map((field, index) => (
              <div
                key={field.id}
                className="mt-4 grid grid-cols-1 items-end gap-4 rounded-md border p-4 md:grid-cols-[1fr_1fr_1fr_auto]"
              >
                <FormField
                  control={form.control}
                  name={`emergencyContacts.${index}.name`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nome</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`emergencyContacts.${index}.phone`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Telefone</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`emergencyContacts.${index}.relationship`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Parentesco</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Ex: Mãe, Irmão, Amigo" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="button" variant="destructive" size="icon" onClick={() => removeEmergency(index)}>
                  <Trash2 className="h-4 w-4" />
                  <span className="sr-only">Remover Contato</span>
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => appendEmergency({ id: `new-${Date.now()}`, name: "", phone: "", relationship: "" })}
            >
              <PlusCircle className="mr-2 h-4 w-4" />
              Adicionar Contato
            </Button>
          </div>

          <Separator />

          <div>
              <h3 className="text-lg font-medium mb-2 flex items-center"><Users className="mr-2 h-5 w-5" /> Clientes Vinculados</h3>
              <div className="space-y-4">
                {linkedClientFields.map((field, index) => (
                    <div key={field.id} className="flex items-end gap-4 rounded-md border p-4">
                        <div className="flex-1 space-y-2">
                             <Badge variant="secondary">{getClientName(form.getValues(`linkedClients.${index}.clientId`))}</Badge>
                            <FormField
                                control={form.control}
                                name={`linkedClients.${index}.relationship`}
                                render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Relacionamento</FormLabel>
                                    <FormControl>
                                    <Input {...field} placeholder="Ex: Esposa, Filho(a), Amigo(a)" />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                                )}
                            />
                        </div>
                         <Button type="button" variant="destructive" size="icon" onClick={() => removeLinked(index)}>
                            <Trash2 className="h-4 w-4" />
                            <span className="sr-only">Remover Vínculo</span>
                        </Button>
                    </div>
                ))}
                 <div className="flex items-end gap-2 pt-2">
                     <Select onValueChange={(clientId) => {
                         if (clientId && !form.getValues('linkedClients').some(lc => lc.clientId === clientId)) {
                            appendLinked({ clientId, relationship: "" })
                         }
                     }}>
                        <SelectTrigger>
                            <SelectValue placeholder="Vincular outro cliente" />
                        </SelectTrigger>
                        <SelectContent>
                            {otherClients.map(c => (
                                <SelectItem key={c.id} value={c.id} disabled={form.getValues('linkedClients').some(lc => lc.clientId === c.id)}>
                                    {c.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                 </div>
              </div>
          </div>
          
          <Separator />

          <div>
              <h3 className="text-lg font-medium mb-2 flex items-center"><Briefcase className="mr-2 h-5 w-5" /> Histórico de Viagens</h3>
              {clientTripHistory.length > 0 ? (
                <div className="space-y-2 rounded-md border p-4">
                  {clientTripHistory.map((trip, index) => (
                    <div key={index} className="flex justify-between items-center">
                        <div>
                            <p className="font-medium">{trip?.tripTitle}</p>
                            <p className="text-sm text-muted-foreground">Status da Viagem: {trip?.tripStatus}</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <DollarSign className="h-4 w-4 text-muted-foreground" />
                            <Badge variant={getStatusVariant(trip?.clientPaymentStatus)}>{trip?.clientPaymentStatus}</Badge>
                        </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Este cliente ainda não participou de nenhuma viagem.</p>
              )}
          </div>


          <Button type="submit" className="w-full md:w-auto">
            Salvar Alterações
          </Button>
        </div>
      </form>
    </Form>
  );
}

