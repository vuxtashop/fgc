
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarIcon, PlusCircle, Trash2, Loader2, Search } from "lucide-react";
import React from "react";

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
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { mockClients } from "@/lib/data";
import type { Client } from "@/lib/types";

const emergencyContactSchema = z.object({
  name: z.string().min(2, { message: "Nome deve ter no mínimo 2 caracteres." }),
  phone: z.string().min(10, { message: "Telefone inválido." }),
  relationship: z.string().min(2, { message: "Parentesco deve ser preenchido." }),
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
});

interface ClientFormProps {
  onSave: (clientData: Omit<Client, 'id'>) => void;
}


export function ClientForm({ onSave }: ClientFormProps) {
  const { toast } = useToast();
  const [isVerifying, setIsVerifying] = React.useState(false);
  const [cpfVerified, setCpfVerified] = React.useState(false);
  const [cpfExists, setCpfExists] = React.useState<boolean | null>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      cpf: "",
      name: "",
      rg: "",
      address: "",
      whatsapp: "",
      email: "",
      emergencyContacts: [],
      hasDisability: false,
      disabilityDetails: "",
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "emergencyContacts",
  });
  
  const handleCpfVerification = async () => {
    const cpf = form.getValues("cpf");
    if (cpf.length < 11) {
        toast({
            title: "CPF Inválido",
            description: "Por favor, insira um CPF válido para verificação.",
            variant: "destructive"
        })
        return;
    }
    setIsVerifying(true);
    // Simulating API call
    await new Promise(resolve => setTimeout(resolve, 1000));
    const clientExists = mockClients.some(client => client.cpf.replace(/[^\d]/g, '') === cpf.replace(/[^\d]/g, ''));
    
    setCpfExists(clientExists);
    setCpfVerified(true);
    setIsVerifying(false);
  };

  function onSubmit(values: z.infer<typeof formSchema>) {
    console.log(values);
    onSave(values);
    toast({
      title: "Sucesso!",
      description: "Cliente cadastrado com sucesso.",
      variant: "default",
    });
    form.reset();
    setCpfVerified(false);
    setCpfExists(null);
  }
  
  const watchHasDisability = form.watch("hasDisability");

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <FormField
          control={form.control}
          name="cpf"
          render={({ field }) => (
            <FormItem>
              <FormLabel>CPF</FormLabel>
              <div className="flex gap-2">
                <FormControl>
                  <Input placeholder="000.000.000-00" {...field} disabled={cpfVerified} />
                </FormControl>
                <Button type="button" onClick={handleCpfVerification} disabled={isVerifying || cpfVerified}>
                  {isVerifying ? <Loader2 className="animate-spin" /> : <Search />}
                   Verificar
                </Button>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        
        {cpfExists === true && (
             <Alert variant="destructive">
                <AlertTitle>Cliente já cadastrado!</AlertTitle>
                <AlertDescription>
                    Este CPF já pertence a um cliente. Verifique os dados ou edite o cliente existente.
                </AlertDescription>
            </Alert>
        )}

        {cpfVerified && cpfExists === false && (
          <div className="space-y-8 animate-in fade-in">
             <Alert variant="default" className="bg-accent/50">
                <AlertTitle>CPF disponível!</AlertTitle>
                <AlertDescription>
                    Pode prosseguir com o cadastro do novo cliente.
                </AlertDescription>
            </Alert>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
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
              {fields.map((field, index) => (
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
                  <Button type="button" variant="destructive" size="icon" onClick={() => remove(index)}>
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
                onClick={() => append({ name: "", phone: "", relationship: "" })}
              >
                <PlusCircle className="mr-2 h-4 w-4" />
                Adicionar Contato
              </Button>
            </div>

            <Button type="submit" className="w-full md:w-auto">
              Salvar Cliente
            </Button>
          </div>
        )}
      </form>
    </Form>
  );
}
