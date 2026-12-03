'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Copy,
  Edit,
  Loader2,
  MessageCircle,
  PlusCircle,
  Search,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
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
import type { Partner, PartnerCategory } from '@/lib/types';
import { PartnerForm } from './components/partner-form';
import { addPartner, deletePartner, getPartners, updatePartner } from '@/lib/firebase/firestore';
import { createWhatsAppLink, formatPhone, normalizeText } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

export default function ParceirosPage() {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<PartnerCategory | 'all'>('all');
  const { toast } = useToast();

  const fetchPartners = useCallback(async () => {
    setIsLoading(true);
    try {
      const partnersData = await getPartners();
      setPartners(partnersData);
    } catch (error) {
      console.error('Error fetching partners:', error);
      toast({
        title: 'Erro ao buscar parceiros',
        description: 'Verifique sua conexão e as regras do Firestore.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchPartners();
  }, [fetchPartners]);

  const filteredPartners = useMemo(() => {
    const norm = normalizeText(searchTerm);
    return partners.filter((p) => {
      const matchSearch =
        !norm ||
        normalizeText(p.name).includes(norm) ||
        normalizeText(p.phone).includes(norm) ||
        normalizeText(p.pixKey || '').includes(norm);
      const matchCat = categoryFilter === 'all' || p.category === categoryFilter;
      return matchSearch && matchCat;
    });
  }, [partners, searchTerm, categoryFilter]);

  const handleSave = async (partnerData: Omit<Partner, 'id'>) => {
    try {
      if (selectedPartner) {
        await updatePartner(selectedPartner.id, partnerData);
        toast({ title: 'Parceiro atualizado!' });
      } else {
        await addPartner(partnerData);
        toast({ title: 'Parceiro adicionado!' });
      }
      await fetchPartners();
    } catch {
      toast({ title: 'Erro ao salvar parceiro', variant: 'destructive' });
    }
    setIsFormOpen(false);
    setSelectedPartner(null);
  };

  const handleDelete = async (id: string) => {
    try {
      await deletePartner(id);
      await fetchPartners();
      toast({ title: 'Parceiro excluído.' });
    } catch {
      toast({ title: 'Erro ao excluir parceiro', variant: 'destructive' });
    }
  };

  const handleCopyPix = async (pix: string) => {
    try {
      await navigator.clipboard.writeText(pix);
      toast({ title: 'Chave PIX copiada!', description: pix });
    } catch {
      toast({ title: 'Não foi possível copiar o PIX', variant: 'destructive' });
    }
  };

  return (
    <>
      <PageHeader
        title="Parceiros"
        description="Hotéis, empresas de ônibus, guias e seguradoras — reaproveitados direto na aba Custos de qualquer viagem."
      >
        <Button
          onClick={() => {
            setSelectedPartner(null);
            setIsFormOpen(true);
          }}
        >
          <PlusCircle className="mr-2 h-4 w-4" />
          Novo Parceiro
        </Button>
      </PageHeader>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-lg">Fornecedores Cadastrados ({partners.length})</CardTitle>
              <CardDescription>Clique no PIX para copiar ou no WhatsApp para conversar.</CardDescription>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Buscar parceiro..."
                  className="pl-9 sm:w-56"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <Select
                value={categoryFilter}
                onValueChange={(v: PartnerCategory | 'all') => setCategoryFilter(v)}
              >
                <SelectTrigger className="sm:w-40">
                  <SelectValue placeholder="Categoria" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas Categorias</SelectItem>
                  <SelectItem value="Transporte">Transporte</SelectItem>
                  <SelectItem value="Hospedagem">Hospedagem</SelectItem>
                  <SelectItem value="Alimentação">Alimentação</SelectItem>
                  <SelectItem value="Passeio">Passeio</SelectItem>
                  <SelectItem value="Guias">Guias</SelectItem>
                  <SelectItem value="Seguros">Seguros</SelectItem>
                  <SelectItem value="Outro">Outro</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Nome</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead className="hidden md:table-cell">Telefone / WhatsApp</TableHead>
                  <TableHead className="hidden lg:table-cell">Chave PIX</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center">
                      <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
                    </TableCell>
                  </TableRow>
                ) : filteredPartners.length > 0 ? (
                  filteredPartners.map((partner) => (
                    <TableRow key={partner.id}>
                      <TableCell className="font-semibold text-slate-900">
                        <div>{partner.name}</div>
                        {partner.cnpj && (
                          <span className="text-[11px] font-normal text-muted-foreground">
                            CNPJ: {partner.cnpj}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{partner.category}</Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {partner.phone ? (
                          <a
                            href={createWhatsAppLink(partner.phone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:underline"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            {formatPhone(partner.phone)}
                          </a>
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {partner.pixKey ? (
                          <button
                            type="button"
                            onClick={() => handleCopyPix(partner.pixKey!)}
                            className="inline-flex items-center gap-1.5 rounded-md border bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:border-primary hover:text-primary"
                            title="Clique para copiar chave PIX"
                          >
                            <Copy className="h-3 w-3" />
                            <span className="max-w-[180px] truncate">{partner.pixKey}</span>
                          </button>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedPartner(partner);
                              setIsFormOpen(true);
                            }}
                          >
                            <Edit className="mr-1.5 h-3.5 w-3.5" />
                            Editar
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive"
                                aria-label={`Excluir parceiro ${partner.name}`}
                                title={`Excluir ${partner.name}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Excluir {partner.name}?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  O parceiro será removido permanentemente do catálogo.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleDelete(partner.id)}
                                  className="bg-destructive text-destructive-foreground"
                                >
                                  Excluir
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                      Nenhum parceiro encontrado.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedPartner ? 'Editar Parceiro' : 'Adicionar Novo Parceiro'}
            </DialogTitle>
          </DialogHeader>
          <PartnerForm
            partner={selectedPartner}
            onSave={handleSave}
            onCancel={() => setIsFormOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
