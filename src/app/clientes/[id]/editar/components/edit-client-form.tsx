

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { PlusCircle, Trash2, Users, Briefcase, DollarSign, Loader2 } from "lucide-react";
import React from "react";
import { useRouter } from "next/navigation";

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
import { Badge } from "@/components/ui/badge";
import { updateClient, checkCpfExists } from "@/lib/firebase/firestore";

const emergencyContactSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  phone: z.string().optional(),
  relationship: z.string().optional(),
});

const linkedClientSchema = z.object({
  clientId: z.string(),
  relationship: z.string().min(2, { message: "Relacionamento deve ser preenchido." }),
});

const formSchema = z.object({
  name: z.string().min(2, { message: "Nome deve ter no mínimo 2 caracteres." }),
  cpf: z.string().optional(),
  birthDate: z.string().optional(),
  rg: z.string().optional(),
  address: z.string().optional(),
  whatsapp: z.string().optional(),
  email: z.string().optional(),
  emergencyContacts: z.array(emergencyContactSchema).optional(),
  hasDisability: z.boolean().default(false),
  disabilityDetails: z.string().optional(),
  linkedClients: z.array(linkedClientSchema).optional(),
});


interface EditClientFormProps {
  client: Client;
  otherClients: Client[];
}

export function EditClientForm({ client, otherClients }: EditClientFormProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = React.useState(false);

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

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsSubmitting(true);
    try {
        const cpf = values.cpf?.replace(/\D/g, '');
        if (cpf) {
            const cpfExists = await checkCpfExists(cpf, client.id);
            if (cpfExists) {
                toast({
                    title: "CPF já cadastrado",
                    description: "Este CPF já está associado a outro cliente.",
                    variant: "destructive",
                });
                setIsSubmitting(false);
                return;
            }
        }

        const { ...dataToSave } = values;
        await updateClient(client.id, dataToSave);
        toast({
            title: "Sucesso!",
            description: "Dados do cliente atualizados com sucesso.",
            variant: "default",
        });
        router.refresh(); // Re-fetch server-side data
    } catch (error) {
        toast({
            title: "Erro!",
            description: "Não foi possível atualizar o cliente.",
            variant: "destructive",
        });
    } finally {
        setIsSubmitting(false);
    }
  }
  
  const watchHasDisability = form.watch("hasDisability");
  
  const getClientName = (clientId: string) => {
    return otherClients.find(c => c.id === clientId)?.name || client.name || "Cliente desconhecido";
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
              name="cpf"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>CPF (Opcional)</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="birthDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Data de Nascimento (Opcional)</FormLabel>
                  <FormControl>
                    <Input placeholder="DD/MM/AAAA" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="rg"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>RG (Opcional)</FormLabel>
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
                  <FormLabel>WhatsApp (Opcional)</FormLabel>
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
                  <FormLabel>E-mail (Opcional)</FormLabel>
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
                <FormLabel>Endereço Completo (Opcional)</FormLabel>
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
            <h3 className="text-lg font-medium">Contatos de Emergência (Opcional)</h3>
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
                {(linkedClientFields || []).map((field, index) => (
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
                         if (clientId && !form.getValues('linkedClients')?.some(lc => lc.clientId === clientId)) {
                            appendLinked({ clientId, relationship: "" })
                         }
                     }}>
                        <SelectTrigger>
                            <SelectValue placeholder="Vincular outro cliente" />
                        </SelectTrigger>
                        <SelectContent>
                            {otherClients.map(c => (
                                <SelectItem key={c.id} value={c.id} disabled={form.getValues('linkedClients')?.some(lc => lc.clientId === c.id)}>
                                    {c.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                 </div>
              </div>
          </div>
          
          <Separator />

          {/* Histórico de Viagens needs to be implemented with data from Firestore */}
          <div>
              <h3 className="text-lg font-medium mb-2 flex items-center"><Briefcase className="mr-2 h-5 w-5" /> Histórico de Viagens</h3>
                <p className="text-sm text-muted-foreground">Este cliente ainda não participou de nenhuma viagem.</p>
          </div>


          <Button type="submit" className="w-full md:w-auto" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar Alterações
          </Button>
        </div>
      </form>
    </Form>
  );
}
