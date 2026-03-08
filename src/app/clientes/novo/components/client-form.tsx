
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { PlusCircle, Trash2, Loader2, Users, Search } from "lucide-react";
import React, { useMemo } from "react";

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
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const emergencyContactSchema = z.object({
  name: z.string().optional(),
  phone: z.string().optional(),
  relationship: z.string().optional(),
});

const linkedClientSchema = z.object({
  clientId: z.string(),
  relationship: z.string().min(2, { message: "Relacionamento deve ser selecionado." }),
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


interface ClientFormProps {
  onSave: (clientData: Omit<Client, 'id'>) => Promise<void>;
  otherClients: Client[];
}

export function ClientForm({ onSave, otherClients }: ClientFormProps) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isLinkClientDialogOpen, setIsLinkClientDialogOpen] = React.useState(false);
  const [searchClientTerm, setSearchClientTerm] = React.useState('');

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      cpf: "",
      birthDate: "",
      rg: "",
      address: "",
      whatsapp: "",
      email: "",
      emergencyContacts: [],
      hasDisability: false,
      disabilityDetails: "",
      linkedClients: [],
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
    const clientData: Omit<Client, 'id'> = {
        ...values,
        paymentStatus: 'Pendente'
    };
    try {
        await onSave(clientData);
        toast({
          title: "Sucesso!",
          description: `Cliente "${values.name}" cadastrado com sucesso.`,
          variant: "default",
        });
        form.reset();
    } catch(e) {
        toast({
          title: "Erro!",
          description: "Não foi possível cadastrar o cliente.",
          variant: "destructive",
        });
    } finally {
        setIsSubmitting(false);
    }
  }
  
  const watchHasDisability = form.watch("hasDisability");
  
  const getClientName = (clientId: string) => {
    return otherClients.find(c => c.id === clientId)?.name || "Cliente desconhecido";
  };

  const linkedClientIds = form.watch('linkedClients')?.map(lc => lc.clientId) ?? [];
  
  const availableClientsToLink = useMemo(() => {
    const allAvailable = otherClients.filter(c => !linkedClientIds.includes(c.id));
    
    if (!searchClientTerm) {
        return allAvailable;
    }
    const normalizedSearchTerm = searchClientTerm
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

    return allAvailable.filter(
        mc => mc.name
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .includes(normalizedSearchTerm)
    );
  }, [searchClientTerm, otherClients, linkedClientIds]);

  const handleLinkClient = (clientToLink: Client) => {
    // We append with "Outro" by default, and the user can change it in the form.
    // Or we could show another step, but the user requested a combobox in the form logic.
    appendLinked({ clientId: clientToLink.id, relationship: "Outro" });
    setIsLinkClientDialogOpen(false);
    setSearchClientTerm('');
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <div className="space-y-8 animate-in fade-in">
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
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
                      <Input placeholder="000.000.000-00" {...field} />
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
                onClick={() => appendEmergency({ name: "", phone: "", relationship: "" })}
              >
                <PlusCircle className="mr-2 h-4 w-4" />
                Adicionar Contato
              </Button>
            </div>

            <Separator />
            
            <div>
              <h3 className="text-lg font-medium mb-2 flex items-center"><Users className="mr-2 h-5 w-5" /> Clientes Vinculados (Opcional)</h3>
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
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Selecione..." />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="Pai/Mãe">Pai/Mãe</SelectItem>
                                            <SelectItem value="Filho(a)">Filho(a)</SelectItem>
                                            <SelectItem value="Irmão(ã)">Irmão(ã)</SelectItem>
                                            <SelectItem value="Cônjuge">Cônjuge</SelectItem>
                                            <SelectItem value="Amigo(a)">Amigo(a)</SelectItem>
                                            <SelectItem value="Outro">Outro</SelectItem>
                                        </SelectContent>
                                    </Select>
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
                    <Dialog open={isLinkClientDialogOpen} onOpenChange={setIsLinkClientDialogOpen}>
                        <DialogTrigger asChild>
                            <Button variant="outline" type="button">
                                <PlusCircle className="mr-2 h-4 w-4"/>
                                Vincular outro cliente...
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Vincular Cliente</DialogTitle>
                                <DialogDescription>
                                    Pesquise e selecione um cliente para vincular.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="relative my-4">
                               <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                               <Input
                                    placeholder="Buscar cliente por nome..."
                                    className="pl-10"
                                    value={searchClientTerm}
                                    onChange={(e) => setSearchClientTerm(e.target.value)}
                               />
                            </div>
                            <ScrollArea className="h-72">
                                <div className="pr-4">
                                    {availableClientsToLink.length > 0 ? (
                                        availableClientsToLink.map(clientToLink => (
                                            <div key={clientToLink.id} className="flex items-center justify-between p-2 rounded-md hover:bg-muted">
                                                <p className="font-medium">{clientToLink.name}</p>
                                                <Button size="sm" type="button" onClick={() => handleLinkClient(clientToLink)}>
                                                    Vincular
                                                </Button>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="text-center text-muted-foreground py-4">Nenhum cliente disponível ou encontrado.</p>
                                    )}
                                </div>
                            </ScrollArea>
                            <DialogFooter>
                                <Button variant="outline" type="button" onClick={() => setIsLinkClientDialogOpen(false)}>Fechar</Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                </div>
              </div>
          </div>


            <Button type="submit" className="w-full md:w-auto" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar Cliente
            </Button>
          </div>
      </form>
    </Form>
  );
}
