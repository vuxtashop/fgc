
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useEffect } from "react";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Partner } from "@/lib/types";

const formSchema = z.object({
  name: z.string().min(2, { message: "Nome deve ter no mínimo 2 caracteres." }),
  category: z.enum(['Transporte', 'Hospedagem', 'Alimentação', 'Passeio', 'Guias', 'Seguros', 'Outro']),
  phone: z.string().min(10, { message: "Telefone inválido." }),
  email: z.string().email({ message: "E-mail inválido." }).optional().or(z.literal('')),
  cnpj: z.string().optional(),
  pixKey: z.string().optional(),
});

type PartnerFormData = Omit<Partner, 'id'> & { id?: string };

interface PartnerFormProps {
  partner: Partner | null;
  onSave: (partnerData: Omit<Partner, 'id'>) => void;
  onCancel: () => void;
}

export function PartnerForm({ partner, onSave, onCancel }: PartnerFormProps) {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      category: "Outro",
      phone: "",
      email: "",
      cnpj: "",
      pixKey: "",
    },
  });
  
  useEffect(() => {
    if (partner) {
      form.reset({
        ...partner,
        email: partner.email || "",
        cnpj: partner.cnpj || "",
        pixKey: partner.pixKey || "",
      });
    } else {
        form.reset({
            name: "",
            category: "Outro",
            phone: "",
            email: "",
            cnpj: "",
            pixKey: "",
        });
    }
  }, [partner, form]);


  function onSubmit(values: z.infer<typeof formSchema>) {
    const dataToSave = {
        id: partner?.id,
        ...values
    };
    // The onSave function in the parent doesn't need the id for creation.
    const { id, ...rest } = dataToSave;
    onSave(rest);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 pt-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                <FormItem className="md:col-span-2">
                    <FormLabel>Nome do Parceiro</FormLabel>
                    <FormControl>
                    <Input placeholder="Ex: Hotel Paraíso" {...field} />
                    </FormControl>
                    <FormMessage />
                </FormItem>
                )}
            />
             <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                <FormItem>
                    <FormLabel>Categoria</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                            <SelectTrigger>
                                <SelectValue placeholder="Selecione uma categoria" />
                            </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                            <SelectItem value="Transporte">Transporte</SelectItem>
                            <SelectItem value="Hospedagem">Hospedagem</SelectItem>
                            <SelectItem value="Alimentação">Alimentação</SelectItem>
                            <SelectItem value="Passeio">Passeio</SelectItem>
                            <SelectItem value="Guias">Guias</SelectItem>
                            <SelectItem value="Seguros">Seguros</SelectItem>
                            <SelectItem value="Outro">Outro</SelectItem>
                        </SelectContent>
                    </Select>
                    <FormMessage />
                </FormItem>
                )}
            />
            <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                <FormItem>
                    <FormLabel>Telefone / WhatsApp</FormLabel>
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
                <FormItem className="md:col-span-2">
                    <FormLabel>E-mail de Contato (Opcional)</FormLabel>
                    <FormControl>
                    <Input placeholder="contato@parceiro.com" {...field} />
                    </FormControl>
                    <FormMessage />
                </FormItem>
                )}
            />
             <FormField
                control={form.control}
                name="cnpj"
                render={({ field }) => (
                <FormItem>
                    <FormLabel>CNPJ (Opcional)</FormLabel>
                    <FormControl>
                    <Input placeholder="00.000.000/0001-00" {...field} />
                    </FormControl>
                    <FormMessage />
                </FormItem>
                )}
            />
             <FormField
                control={form.control}
                name="pixKey"
                render={({ field }) => (
                <FormItem>
                    <FormLabel>Chave PIX (Opcional)</FormLabel>
                    <FormControl>
                    <Input placeholder="Email, CNPJ, Telefone, etc." {...field} />
                    </FormControl>
                    <FormMessage />
                </FormItem>
                )}
            />
        </div>
        <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
            <Button type="submit">Salvar</Button>
        </div>
      </form>
    </Form>
  );
}
