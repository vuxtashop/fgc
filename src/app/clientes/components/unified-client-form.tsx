'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm } from 'react-hook-form';
import { z } from 'zod';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Briefcase, Loader2, PlusCircle, Search, Trash2, Users } from 'lucide-react';

import type { Client, EmergencyContact, Trip } from '@/lib/types';
import {
  addClient,
  checkCpfExists,
  deleteClient,
  updateClient,
} from '@/lib/firebase/firestore';
import {
  formatBirthDate,
  formatCpf,
  formatPhone,
  maskBirthDateInput,
  maskCpfInput,
  maskPhoneInput,
  normalizeText,
  onlyDigits,
} from '@/lib/utils';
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
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useToast } from '@/hooks/use-toast';

const emergencyContactSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  phone: z.string().optional(),
  relationship: z.string().optional(),
});

const linkedClientSchema = z.object({
  clientId: z.string(),
  relationship: z.string().min(2, { message: 'Selecione o relacionamento.' }),
});

const formSchema = z.object({
  name: z.string().min(2, { message: 'Nome deve ter no mínimo 2 caracteres.' }),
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

type FormValues = z.infer<typeof formSchema>;

interface UnifiedClientFormProps {
  mode: 'create' | 'edit';
  client?: Client;
  otherClients: Client[];
  tripHistory?: Trip[];
  onCreated?: (newId: string) => void;
}

export function UnifiedClientForm({
  mode,
  client,
  otherClients,
  tripHistory = [],
  onCreated,
}: UnifiedClientFormProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: client
      ? {
          name: client.name,
          cpf: formatCpf(client.cpf) || '',
          birthDate: formatBirthDate(client.birthDate) || '',
          rg: client.rg || '',
          address: client.address || '',
          whatsapp: formatPhone(client.whatsapp) || '',
          email: client.email || '',
          emergencyContacts: (client.emergencyContacts || []).map((ec) => ({
            ...ec,
            phone: formatPhone(ec.phone) || '',
          })),
          hasDisability: Boolean(client.hasDisability),
          disabilityDetails: client.disabilityDetails || '',
          linkedClients: client.linkedClients || [],
        }
      : {
          name: '',
          cpf: '',
          birthDate: '',
          rg: '',
          address: '',
          whatsapp: '',
          email: '',
          emergencyContacts: [],
          hasDisability: false,
          disabilityDetails: '',
          linkedClients: [],
        },
  });

  const {
    fields: emergencyFields,
    append: appendEmergency,
    remove: removeEmergency,
  } = useFieldArray({
    control: form.control,
    name: 'emergencyContacts',
  });

  const {
    fields: linkedFields,
    append: appendLinked,
    remove: removeLinked,
  } = useFieldArray({
    control: form.control,
    name: 'linkedClients',
  });

  const watchHasDisability = form.watch('hasDisability');
  const watchedLinkedClients = form.watch('linkedClients');

  const availableToLink = useMemo(() => {
    const linkedIds = (watchedLinkedClients ?? []).map((lc) => lc.clientId);
    const base = otherClients.filter((c) => !linkedIds.includes(c.id));
    if (!searchTerm.trim()) return base;
    const norm = normalizeText(searchTerm);
    return base.filter((c) => normalizeText(c.name).includes(norm));
  }, [otherClients, watchedLinkedClients, searchTerm]);

  const getClientName = (id: string) =>
    otherClients.find((c) => c.id === id)?.name || 'Cliente vinculado';

  const onSubmit = async (values: FormValues) => {
    setIsSubmitting(true);
    try {
      const cpfDigits = onlyDigits(values.cpf);
      if (cpfDigits) {
        const exists = await checkCpfExists(cpfDigits, client?.id);
        if (exists) {
          toast({
            title: 'CPF já cadastrado',
            description: 'Este CPF já pertence a outro cliente na base.',
            variant: 'destructive',
          });
          setIsSubmitting(false);
          return;
        }
      }

      const normalizedEmergencyContacts: EmergencyContact[] = (
        values.emergencyContacts || []
      )
        .filter((ec) => ec.name || ec.phone)
        .map((ec, idx) => ({
          id: ec.id || `ec-${Date.now()}-${idx}`,
          name: (ec.name || '').trim(),
          phone: onlyDigits(ec.phone),
          relationship: (ec.relationship || '').trim(),
        }));

      const payload: Omit<Client, 'id'> = {
        name: values.name.trim(),
        cpf: cpfDigits,
        birthDate: onlyDigits(values.birthDate),
        rg: (values.rg || '').trim(),
        address: (values.address || '').trim(),
        whatsapp: onlyDigits(values.whatsapp),
        email: (values.email || '').trim(),
        emergencyContacts: normalizedEmergencyContacts,
        hasDisability: values.hasDisability,
        disabilityDetails: (values.disabilityDetails || '').trim(),
        linkedClients: values.linkedClients || [],
        paymentStatus: client?.paymentStatus || 'Pendente',
        isHalfPrice: client?.isHalfPrice || false,
      };

      if (mode === 'edit' && client) {
        await updateClient(client.id, payload);
        toast({ title: 'Cliente atualizado com sucesso!' });
        router.push('/clientes');
        router.refresh();
      } else {
        const newId = await addClient(payload);
        toast({
          title: 'Cliente cadastrado!',
          description: `"${payload.name}" foi salvo na base de clientes.`,
        });
        form.reset();
        onCreated?.(newId);
      }
    } catch (error) {
      console.error('Error saving client:', error);
      toast({
        title: 'Erro ao salvar',
        description: 'Não foi possível salvar os dados do cliente.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!client) return;
    setIsDeleting(true);
    try {
      await deleteClient(client.id);
      toast({ title: 'Cliente excluído', description: `${client.name} removido da base.` });
      router.push('/clientes');
      router.refresh();
    } catch {
      toast({
        title: 'Erro ao excluir',
        description: 'Clientes com histórico de viagens não podem ser excluídos.',
        variant: 'destructive',
      });
      setIsDeleting(false);
    }
  };

  const canDelete = mode === 'edit' && tripHistory.length === 0;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-7">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem className="md:col-span-2">
                <FormLabel>Nome Completo *</FormLabel>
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
                <FormLabel>CPF</FormLabel>
                <FormControl>
                  <Input
                    placeholder="000.000.000-00"
                    inputMode="numeric"
                    {...field}
                    onChange={(e) => field.onChange(maskCpfInput(e.target.value))}
                  />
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
                <FormLabel>Data de Nascimento</FormLabel>
                <FormControl>
                  <Input
                    placeholder="DD/MM/AAAA"
                    inputMode="numeric"
                    {...field}
                    onChange={(e) => field.onChange(maskBirthDateInput(e.target.value))}
                  />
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
                <FormLabel>WhatsApp</FormLabel>
                <FormControl>
                  <Input
                    placeholder="(11) 99999-9999"
                    inputMode="tel"
                    {...field}
                    onChange={(e) => field.onChange(maskPhoneInput(e.target.value))}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem className="md:col-span-2">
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
                <Textarea placeholder="Rua, número, bairro, cidade, estado, CEP" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="hasDisability"
          render={({ field }) => (
            <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-lg border p-4 bg-slate-50/70">
              <FormControl>
                <Checkbox checked={field.value} onCheckedChange={field.onChange} />
              </FormControl>
              <div className="space-y-1 leading-none">
                <FormLabel>Possui deficiência ou necessidade especial (PCD)?</FormLabel>
                <FormDescription>
                  Clientes marcados recebem prioridade automática nas primeiras poltronas do ônibus.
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
                  <Textarea placeholder="Ex: Mobilidade reduzida, preferência por corredor..." {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <Separator />

        {/* Contatos de Emergência */}
        <div className="space-y-3">
          <h3 className="text-base font-bold">Contatos de Emergência</h3>
          {emergencyFields.map((field, index) => (
            <div
              key={field.id}
              className="grid grid-cols-1 items-end gap-3 rounded-lg border p-4 md:grid-cols-[1fr_1fr_1fr_auto]"
            >
              <FormField
                control={form.control}
                name={`emergencyContacts.${index}.name`}
                render={({ field: f }) => (
                  <FormItem>
                    <FormLabel>Nome</FormLabel>
                    <FormControl>
                      <Input {...f} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`emergencyContacts.${index}.phone`}
                render={({ field: f }) => (
                  <FormItem>
                    <FormLabel>Telefone</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="(11) 99999-9999"
                        inputMode="tel"
                        {...f}
                        onChange={(e) => f.onChange(maskPhoneInput(e.target.value))}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`emergencyContacts.${index}.relationship`}
                render={({ field: f }) => (
                  <FormItem>
                    <FormLabel>Parentesco</FormLabel>
                    <FormControl>
                      <Input placeholder="Ex: Filho, Irmã" {...f} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <Button
                type="button"
                variant="destructive"
                size="icon"
                onClick={() => removeEmergency(index)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              appendEmergency({ id: `ec-${Date.now()}`, name: '', phone: '', relationship: '' })
            }
          >
            <PlusCircle className="mr-2 h-4 w-4" /> Adicionar Contato
          </Button>
        </div>

        <Separator />

        {/* Vínculos Familiares / Acompanhantes */}
        <div className="space-y-3">
          <h3 className="flex items-center text-base font-bold">
            <Users className="mr-2 h-5 w-5 text-primary" />
            Família e Acompanhantes Vinculados
          </h3>
          <p className="text-xs text-muted-foreground">
            Vínculos são sincronizados automaticamente nos dois sentidos e sugeridos em 1 clique ao incluir este cliente em viagens.
          </p>

          <div className="space-y-3">
            {linkedFields.map((field, index) => (
              <div
                key={field.id}
                className="flex flex-wrap items-end gap-3 rounded-lg border p-3.5 bg-slate-50/50"
              >
                <div className="flex-1 min-w-[200px] space-y-2">
                  <Badge variant="secondary" className="text-xs font-bold">
                    {getClientName(form.getValues(`linkedClients.${index}.clientId`))}
                  </Badge>
                  <FormField
                    control={form.control}
                    name={`linkedClients.${index}.relationship`}
                    render={({ field: f }) => (
                      <FormItem>
                        <FormLabel className="text-xs">Relacionamento</FormLabel>
                        <Select value={f.value} onValueChange={f.onChange}>
                          <FormControl>
                            <SelectTrigger className="bg-white">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Cônjuge">Cônjuge</SelectItem>
                            <SelectItem value="Pai/Mãe">Pai/Mãe</SelectItem>
                            <SelectItem value="Filho(a)">Filho(a)</SelectItem>
                            <SelectItem value="Irmão(ã)">Irmão(ã)</SelectItem>
                            <SelectItem value="Familiar">Familiar</SelectItem>
                            <SelectItem value="Amigo(a)">Amigo(a)</SelectItem>
                            <SelectItem value="Mesmo Grupo">Mesmo Grupo</SelectItem>
                            <SelectItem value="Outro">Outro</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />
                </div>
                <Button
                  type="button"
                  variant="destructive"
                  size="icon"
                  onClick={() => removeLinked(index)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}

            <Dialog open={isLinkDialogOpen} onOpenChange={setIsLinkDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" type="button" size="sm">
                  <PlusCircle className="mr-2 h-4 w-4" /> Vincular outro cliente
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Vincular Familiar / Acompanhante</DialogTitle>
                  <DialogDescription>
                    Pesquise e selecione um cliente para criar o vínculo bidirecional.
                  </DialogDescription>
                </DialogHeader>
                <div className="relative my-2">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por nome..."
                    className="pl-9"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <ScrollArea className="h-64">
                  <div className="space-y-1 pr-3">
                    {availableToLink.length > 0 ? (
                      availableToLink.map((target) => (
                        <div
                          key={target.id}
                          className="flex items-center justify-between rounded-md p-2 hover:bg-muted"
                        >
                          <span className="text-sm font-medium">{target.name}</span>
                          <Button
                            size="sm"
                            type="button"
                            onClick={() => {
                              appendLinked({ clientId: target.id, relationship: 'Cônjuge' });
                              setIsLinkDialogOpen(false);
                              setSearchTerm('');
                            }}
                          >
                            Vincular
                          </Button>
                        </div>
                      ))
                    ) : (
                      <p className="py-6 text-center text-sm text-muted-foreground">
                        Nenhum cliente encontrado.
                      </p>
                    )}
                  </div>
                </ScrollArea>
                <DialogFooter>
                  <Button variant="outline" type="button" onClick={() => setIsLinkDialogOpen(false)}>
                    Fechar
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Histórico de Viagens (apenas no modo edição) */}
        {mode === 'edit' && (
          <>
            <Separator />
            <div className="space-y-3">
              <h3 className="flex items-center text-base font-bold">
                <Briefcase className="mr-2 h-5 w-5 text-primary" />
                Histórico de Viagens ({tripHistory.length})
              </h3>
              {tripHistory.length > 0 ? (
                <div className="space-y-2">
                  {tripHistory.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-lg border p-3 text-sm"
                    >
                      <div>
                        <Link
                          href={`/viagens/${t.id}`}
                          className="font-bold text-slate-900 hover:text-primary hover:underline"
                        >
                          {t.title}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(t.startDate), 'dd/MM/yyyy', { locale: ptBR })} •{' '}
                          {t.destination}
                        </p>
                      </div>
                      <Badge variant={t.status === 'Finalizada' ? 'secondary' : 'default'}>
                        {t.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Este cliente ainda não participou de nenhuma viagem.
                </p>
              )}
            </div>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
          <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto font-bold">
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {mode === 'edit' ? 'Salvar Alterações' : 'Cadastrar Cliente'}
          </Button>

          {mode === 'edit' && client && (
            <AlertDialog>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <AlertDialogTrigger asChild>
                      <Button
                        type="button"
                        variant="destructive"
                        disabled={!canDelete || isDeleting}
                        className="w-full sm:w-auto"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Excluir Cliente
                      </Button>
                    </AlertDialogTrigger>
                  </TooltipTrigger>
                  {!canDelete && (
                    <TooltipContent>
                      <p>Clientes com histórico de viagens não podem ser excluídos.</p>
                    </TooltipContent>
                  )}
                </Tooltip>
              </TooltipProvider>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Excluir {client.name}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Esta ação remove permanentemente o cliente da base de dados.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDelete} disabled={isDeleting}>
                    {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Confirmar Exclusão
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </form>
    </Form>
  );
}
