'use client';

import React, { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  FileSpreadsheet,
  Upload,
  Loader2,
  CheckCircle2,
  Users,
  Bus,
  AlertCircle,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import {
  parseFgcWorkbook,
  buildTripFromParsedExcel,
  type ParsedFgcWorkbook,
} from '@/lib/excel-fgc';
import { addTrip, getClients, importClientsBatch } from '@/lib/firebase/firestore';
import { formatCurrency } from '@/lib/utils';
import { computeTripSummary } from '@/lib/trip-calculations';

interface ExcelImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultMode?: 'all' | 'clients';
  onImported?: () => void;
}

export function ExcelImportDialog({
  open,
  onOpenChange,
  defaultMode = 'all',
  onImported,
}: ExcelImportDialogProps) {
  const router = useRouter();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fileName, setFileName] = useState<string>('');
  const [parsed, setParsed] = useState<ParsedFgcWorkbook | null>(null);
  const [parseError, setParseError] = useState<string>('');
  const [importClients, setImportClients] = useState(true);
  const [selectedTripSheets, setSelectedTripSheets] = useState<string[]>([]);
  const [isImporting, setIsImporting] = useState(false);

  const resetState = () => {
    setFileName('');
    setParsed(null);
    setParseError('');
    setImportClients(true);
    setSelectedTripSheets([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen && !isImporting) {
      resetState();
    }
    onOpenChange(nextOpen);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setParseError('');
    setParsed(null);

    try {
      const buffer = await file.arrayBuffer();
      const result = parseFgcWorkbook(buffer);

      if (result.clients.length === 0 && result.trips.length === 0) {
        setParseError(
          'Não encontramos abas no padrão FGC (aba "Clientes" ou abas de viagens com coluna NOME/VAGAS).'
        );
        return;
      }

      setParsed(result);
      setImportClients(result.clients.length > 0);
      setSelectedTripSheets(
        defaultMode === 'clients' ? [] : result.trips.map((t) => t.sheetName)
      );
    } catch (err) {
      console.error('Erro ao ler planilha:', err);
      setParseError(
        'Não foi possível ler este arquivo Excel. Verifique se é um arquivo .xlsx ou .xls válido.'
      );
    }
  };

  const toggleTripSheet = (sheetName: string) => {
    setSelectedTripSheets((prev) =>
      prev.includes(sheetName)
        ? prev.filter((s) => s !== sheetName)
        : [...prev, sheetName]
    );
  };

  const handleConfirmImport = async () => {
    if (!parsed) return;
    if (!importClients && selectedTripSheets.length === 0) {
      toast({
        title: 'Nada selecionado',
        description: 'Marque ao menos os clientes ou uma viagem para importar.',
        variant: 'destructive',
      });
      return;
    }

    setIsImporting(true);
    try {
      let createdClientsCount = 0;
      let skippedClientsCount = 0;

      // 1. Coleta clientes da aba Clientes + quaisquer passageiros das viagens selecionadas
      const clientsToEnsure: Array<{ name: string; cpf: string; birthDate: string }> = [];
      if (importClients) {
        clientsToEnsure.push(...parsed.clients);
      }

      const chosenTrips = parsed.trips.filter((t) =>
        selectedTripSheets.includes(t.sheetName)
      );

      for (const trip of chosenTrips) {
        for (const p of trip.passengers) {
          clientsToEnsure.push({
            name: p.name,
            cpf: p.cpf,
            birthDate: p.birthDate,
          });
        }
      }

      if (clientsToEnsure.length > 0) {
        const res = await importClientsBatch(clientsToEnsure);
        createdClientsCount = res.created;
        skippedClientsCount = res.skipped;
      }

      // 2. Busca a base atualizada de clientes para vincular cada passageiro ao ID real no Firestore
      const createdTripIds: string[] = [];
      if (chosenTrips.length > 0) {
        const latestClients = await getClients();
        for (const parsedTrip of chosenTrips) {
          const tripPayload = buildTripFromParsedExcel(parsedTrip, latestClients);
          const newId = await addTrip(tripPayload);
          createdTripIds.push(newId);
        }
      }

      const summaryParts: string[] = [];
      if (createdClientsCount > 0) {
        summaryParts.push(`${createdClientsCount} novo(s) cliente(s)`);
      }
      if (skippedClientsCount > 0 && importClients) {
        summaryParts.push(`${skippedClientsCount} já existente(s) preservado(s)`);
      }
      if (createdTripIds.length > 0) {
        summaryParts.push(`${createdTripIds.length} viagem(ns) importada(s)`);
      }

      toast({
        title: 'Importação concluída!',
        description: summaryParts.join(' • ') || 'Dados sincronizados com sucesso.',
      });

      handleClose(false);
      onImported?.();

      if (createdTripIds.length === 1) {
        router.push(`/viagens/${createdTripIds[0]}`);
      } else {
        router.refresh();
      }
    } catch (error) {
      console.error('Erro ao importar planilha:', error);
      toast({
        title: 'Erro na importação',
        description: 'Não foi possível concluir a gravação no banco de dados.',
        variant: 'destructive',
      });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
            Importar Planilha Excel (Padrão FGC)
          </DialogTitle>
          <DialogDescription>
            Envie o arquivo <strong>Viagens_FGC.xlsx</strong> para importar clientes e viagens
            automaticamente — sem precisar redigitar nada. Clientes já cadastrados não são duplicados.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Área de upload */}
          <div
            onClick={() => !isImporting && fileInputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/80 px-6 py-7 text-center transition-colors hover:border-primary hover:bg-primary/5"
          >
            <Upload className="mb-2 h-8 w-8 text-primary" />
            <p className="text-sm font-semibold text-slate-900">
              {fileName ? fileName : 'Clique aqui para selecionar o arquivo .xlsx'}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Compatível com a aba &quot;Clientes&quot; e abas de viagens (ex: Águas de Lindóia, Poços de Caldas, Bertioga)
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={handleFileChange}
              disabled={isImporting}
            />
          </div>

          {parseError && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          {parsed && (
            <div className="space-y-4">
              {/* Clientes */}
              {parsed.clients.length > 0 && (
                <div className="flex items-center justify-between rounded-lg border bg-white p-3.5 shadow-sm">
                  <div className="flex items-center gap-3">
                    <Checkbox
                      id="import-clients-cb"
                      checked={importClients}
                      onCheckedChange={(v) => setImportClients(Boolean(v))}
                      disabled={isImporting}
                    />
                    <Label htmlFor="import-clients-cb" className="cursor-pointer space-y-0.5">
                      <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
                        <Users className="h-4 w-4 text-primary" />
                        Base de Clientes (Aba &quot;Clientes&quot;)
                      </span>
                      <span className="block text-xs font-normal text-muted-foreground">
                        {parsed.clients.length} registros únicos encontrados (CPFs e nomes duplicados são pulados automaticamente)
                      </span>
                    </Label>
                  </div>
                  <Badge variant="secondary">{parsed.clients.length} clientes</Badge>
                </div>
              )}

              {/* Viagens */}
              {parsed.trips.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Viagens detectadas na planilha ({parsed.trips.length})
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() =>
                        setSelectedTripSheets(
                          selectedTripSheets.length === parsed.trips.length
                            ? []
                            : parsed.trips.map((t) => t.sheetName)
                        )
                      }
                    >
                      {selectedTripSheets.length === parsed.trips.length
                        ? 'Desmarcar todas'
                        : 'Selecionar todas'}
                    </Button>
                  </div>

                  <ScrollArea className="max-h-60 rounded-lg border bg-white">
                    <div className="divide-y">
                      {parsed.trips.map((trip) => {
                        const checked = selectedTripSheets.includes(trip.sheetName);
                        const previewDraft = buildTripFromParsedExcel(trip, []);
                        const s = computeTripSummary({ id: 'preview', ...previewDraft });

                        return (
                          <div
                            key={trip.sheetName}
                            onClick={() => !isImporting && toggleTripSheet(trip.sheetName)}
                            className="flex cursor-pointer items-start justify-between gap-3 p-3.5 transition-colors hover:bg-slate-50"
                          >
                            <div className="flex items-start gap-3">
                              <Checkbox
                                checked={checked}
                                onCheckedChange={() => toggleTripSheet(trip.sheetName)}
                                onClick={(e) => e.stopPropagation()}
                                className="mt-0.5"
                                disabled={isImporting}
                              />
                              <div>
                                <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                  <Bus className="h-3.5 w-3.5 text-primary" />
                                  {trip.title}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {trip.hotelName ? `${trip.hotelName} • ` : ''}
                                  {trip.passengers.length} passageiros • {s.busCapacity} vagas •{' '}
                                  Recebido {formatCurrency(s.totalReceivedFromClients)}
                                </p>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <Badge
                                variant="outline"
                                className="border-emerald-200 bg-emerald-50 text-emerald-700 font-bold tabular-nums"
                              >
                                Saldo {formatCurrency(s.estimatedProfit)}
                              </Badge>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </ScrollArea>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 border-t pt-4">
          <Button
            type="button"
            variant="ghost"
            onClick={() => handleClose(false)}
            disabled={isImporting}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleConfirmImport}
            disabled={!parsed || isImporting || (!importClients && selectedTripSheets.length === 0)}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            {isImporting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Importando dados...
              </>
            ) : (
              <>
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Confirmar Importação
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
