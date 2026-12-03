'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  CalendarDays,
  CheckCircle,
  ChevronRight,
  CloudSun,
  Gift,
  History,
  Info,
  Lightbulb,
  Loader2,
  MapPin,
  Plane,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@/components/ui/dialog';
import { planExcursions, type PlanExcursionsInput } from '@/ai/flows/trip-planner';
import {
  addPlanningIdea,
  getPlanningIdeas,
  updatePlanningStatus,
} from '@/lib/firebase/firestore';
import type { PlanningIdea } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';

export default function PlanejamentoPage() {
  const { toast } = useToast();
  const router = useRouter();
  const [isGenerating, setIsGenerating] = useState(false);
  const [ideas, setIdeas] = useState<PlanningIdea[]>([]);
  const [selectedIdea, setSelectedIdea] = useState<PlanningIdea | null>(null);
  const [isLoadingIdeas, setIsLoadingIdeas] = useState(true);

  const [form, setForm] = useState<PlanExcursionsInput>({
    ageGroup: '',
    season: '',
    estimatedCost: undefined,
    userPrompt: '',
  });

  const fetchIdeas = useCallback(async () => {
    setIsLoadingIdeas(true);
    try {
      const data = await getPlanningIdeas();
      setIdeas(data);
    } catch (error) {
      console.error('Erro ao carregar ideias:', error);
      toast({
        title: 'Erro',
        description: 'Não foi possível carregar o histórico de ideias.',
        variant: 'destructive',
      });
    } finally {
      setIsLoadingIdeas(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchIdeas();
  }, [fetchIdeas]);

  const handleGenerate = async () => {
    if (isGenerating) return;
    setIsGenerating(true);
    try {
      const sanitizedForm: PlanExcursionsInput = {
        ageGroup: form.ageGroup || undefined,
        season: form.season || undefined,
        estimatedCost:
          form.estimatedCost !== undefined && !isNaN(form.estimatedCost)
            ? form.estimatedCost
            : undefined,
        userPrompt: form.userPrompt || undefined,
      };

      const result = await planExcursions(sanitizedForm);
      if (!result?.ideas?.length) {
        throw new Error('IA não retornou resultados.');
      }

      for (const idea of result.ideas) {
        const newIdea: Omit<PlanningIdea, 'id'> = {
          ...idea,
          ...sanitizedForm,
          status: 'active',
          createdAt: new Date().toISOString(),
        };
        await addPlanningIdea(newIdea);
      }

      await fetchIdeas();
      toast({
        title: 'Novas ideias geradas!',
        description: 'Confira as sugestões salvas ao lado.',
      });
      setForm({ ageGroup: '', season: '', estimatedCost: undefined, userPrompt: '' });
    } catch (error) {
      console.error('Erro na geração:', error);
      toast({
        title: 'Erro na geração',
        description:
          'Não foi possível conectar ao roteirista de IA ou salvar os dados. Verifique a GEMINI_API_KEY.',
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleReject = async (id: string) => {
    try {
      await updatePlanningStatus(id, 'rejected');
      setIdeas((prev) => prev.filter((i) => i.id !== id));
      if (selectedIdea?.id === id) setSelectedIdea(null);
      toast({ title: 'Ideia removida' });
    } catch {
      toast({ title: 'Erro ao remover', variant: 'destructive' });
    }
  };

  const handleCreateTrip = (idea: PlanningIdea) => {
    const params = new URLSearchParams();
    params.set('title', idea.title);
    params.set('destination', idea.destination);
    if (idea.estimatedCost) params.set('value', String(idea.estimatedCost));
    params.set('ideaId', idea.id);
    router.push(`/viagens/nova?${params.toString()}`);
  };

  return (
    <div className="space-y-6 pb-16">
      <PageHeader
        title="Ideias e Planejamento com IA"
        description="Gere sugestões de roteiros rodoviários e transforme qualquer ideia em viagem real em 1 clique."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="border-primary/15 shadow-sm lg:col-span-1">
          <CardHeader className="bg-primary/5 pb-4">
            <CardTitle className="flex items-center gap-2 text-lg text-primary">
              <Sparkles className="h-5 w-5" /> Parâmetros da Excursão
            </CardTitle>
            <CardDescription>Opcionalmente filtre público, época e orçamento.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <div className="space-y-1.5">
              <Label>Público Alvo</Label>
              <Select
                value={form.ageGroup || ''}
                onValueChange={(v) => setForm({ ...form, ageGroup: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o perfil" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Terceira Idade">Terceira Idade</SelectItem>
                  <SelectItem value="Famílias com Crianças">Famílias com Crianças</SelectItem>
                  <SelectItem value="Casais / Romântico">Casais / Romântico</SelectItem>
                  <SelectItem value="Religioso">Religioso</SelectItem>
                  <SelectItem value="Jovens / Aventura">Jovens / Aventura</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Período Estimado</Label>
              <Input
                placeholder="Ex: Inverno, Julho, Natal..."
                value={form.season || ''}
                onChange={(e) => setForm({ ...form, season: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Orçamento Alvo (Por Passageiro)</Label>
              <Input
                type="number"
                placeholder="R$ 1.500,00"
                value={form.estimatedCost === undefined ? '' : form.estimatedCost}
                onChange={(e) =>
                  setForm({
                    ...form,
                    estimatedCost: e.target.value === '' ? undefined : parseFloat(e.target.value),
                  })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Preferências</Label>
              <Textarea
                placeholder="Ex: Águas termais, cidades históricas em Minas, litoral calmo..."
                className="h-24"
                value={form.userPrompt || ''}
                onChange={(e) => setForm({ ...form, userPrompt: e.target.value })}
              />
            </div>
          </CardContent>
          <CardFooter>
            <Button
              className="h-11 w-full font-bold gap-2"
              onClick={handleGenerate}
              disabled={isGenerating}
            >
              {isGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {isGenerating ? 'Gerando ideias...' : 'Gerar 3 Novas Ideias'}
            </Button>
          </CardFooter>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              Sugestões Salvas
              <Badge variant="secondary">{ideas.length}</Badge>
            </h3>
            <Button variant="ghost" size="sm" onClick={fetchIdeas} disabled={isLoadingIdeas}>
              {isLoadingIdeas ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Atualizar'}
            </Button>
          </div>

          {isLoadingIdeas ? (
            <div className="flex h-60 flex-col items-center justify-center rounded-xl border-2 border-dashed bg-white">
              <Loader2 className="mb-2 h-7 w-7 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Carregando sugestões...</p>
            </div>
          ) : ideas.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {ideas.map((idea) => (
                <Card
                  key={idea.id}
                  onClick={() => setSelectedIdea(idea)}
                  className="cursor-pointer border-l-4 border-l-primary transition-all hover:shadow-md"
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <Badge variant="outline" className="bg-primary/5 text-[10px] uppercase">
                        {idea.destination}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(idea.createdAt).toLocaleDateString('pt-BR')}
                      </span>
                    </div>
                    <CardTitle className="line-clamp-1 text-base font-bold">{idea.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="pb-2">
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {idea.itinerary}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {idea.ageGroup && (
                        <Badge className="text-[10px]" variant="secondary">
                          {idea.ageGroup}
                        </Badge>
                      )}
                      {idea.season && (
                        <Badge className="text-[10px]" variant="secondary">
                          {idea.season}
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                  <CardFooter className="flex justify-between pt-2">
                    <Button variant="ghost" size="sm" className="text-xs px-2">
                      Detalhes <ChevronRight className="ml-1 h-3 w-3" />
                    </Button>
                    <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => handleReject(idea.id)}
                        title="Descartar"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-emerald-600"
                        onClick={() => handleCreateTrip(idea)}
                        title="Transformar em viagem"
                      >
                        <CheckCircle className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardFooter>
                </Card>
              ))}
            </div>
          ) : (
            <div className="flex h-72 flex-col items-center justify-center rounded-xl border-2 border-dashed bg-white px-6 text-center">
              <Lightbulb className="mb-3 h-10 w-10 text-primary/40" />
              <h4 className="text-base font-bold">Nenhuma ideia ativa</h4>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Preencha os parâmetros ao lado e clique em Gerar 3 Novas Ideias.
              </p>
            </div>
          )}
        </div>
      </div>

      <Dialog open={Boolean(selectedIdea)} onOpenChange={(open) => !open && setSelectedIdea(null)}>
        <DialogContent className="flex max-h-[90vh] max-w-4xl flex-col overflow-hidden p-0">
          {selectedIdea && (
            <>
              <div className="bg-primary p-6 text-primary-foreground">
                <Badge className="mb-2 border-none bg-white/20 text-white">
                  {selectedIdea.destination}
                </Badge>
                <DialogTitle className="text-2xl font-extrabold">{selectedIdea.title}</DialogTitle>
                <DialogDescription className="mt-1 text-primary-foreground/80">
                  Público: {selectedIdea.ageGroup || 'Geral'} •{' '}
                  {selectedIdea.season || 'Qualquer época'}
                </DialogDescription>
              </div>

              <ScrollArea className="flex-1 p-6">
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-primary">
                      <CalendarDays className="h-4 w-4" /> Roteiro Sugerido
                    </div>
                    <div className="whitespace-pre-wrap rounded-lg border bg-slate-50 p-4 text-sm leading-relaxed">
                      {selectedIdea.itinerary}
                    </div>
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-primary">
                      <Gift className="h-4 w-4" /> Brindes e Mimos
                    </div>
                    <div className="rounded-lg border border-primary/15 bg-primary/5 p-4 text-sm">
                      {selectedIdea.gifts}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="flex items-center gap-1 text-[10px] uppercase text-muted-foreground">
                          <MapPin className="h-3 w-3" /> Passeios
                        </Label>
                        <p className="mt-1 border-l-2 border-primary/25 pl-2 text-xs">
                          {selectedIdea.tours}
                        </p>
                      </div>
                      <div>
                        <Label className="flex items-center gap-1 text-[10px] uppercase text-muted-foreground">
                          <Utensils className="h-3 w-3" /> Gastronomia
                        </Label>
                        <p className="mt-1 border-l-2 border-primary/25 pl-2 text-xs">
                          {selectedIdea.restaurants}
                        </p>
                      </div>
                      <div>
                        <Label className="flex items-center gap-1 text-[10px] uppercase text-muted-foreground">
                          <CloudSun className="h-3 w-3" /> Clima
                        </Label>
                        <p className="mt-1 border-l-2 border-primary/25 pl-2 text-xs">
                          {selectedIdea.climate}
                        </p>
                      </div>
                      <div>
                        <Label className="flex items-center gap-1 text-[10px] uppercase text-muted-foreground">
                          <History className="h-3 w-3" /> História
                        </Label>
                        <p className="mt-1 border-l-2 border-primary/25 pl-2 text-xs">
                          {selectedIdea.history}
                        </p>
                      </div>
                    </div>
                    <Separator />
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
                      <p className="flex items-center gap-1.5 font-bold uppercase">
                        <Info className="h-4 w-4" /> Dica de Margem
                      </p>
                      <p className="mt-1 leading-relaxed">
                        Com orçamento alvo de{' '}
                        <strong>
                          {selectedIdea.estimatedCost ? `R$ ${selectedIdea.estimatedCost}` : 'mercado'}
                        </strong>
                        , mire em pelo menos 80% de ocupação do ônibus para garantir uma margem saudável.
                      </p>
                    </div>
                  </div>
                </div>
              </ScrollArea>

              <DialogFooter className="flex items-center justify-between border-t bg-slate-50 p-4">
                <Button
                  variant="outline"
                  onClick={() => handleReject(selectedIdea.id)}
                  className="text-destructive border-destructive/30"
                >
                  <Trash2 className="mr-1.5 h-4 w-4" /> Recusar
                </Button>
                <Button
                  onClick={() => handleCreateTrip(selectedIdea)}
                  className="bg-emerald-600 hover:bg-emerald-700"
                >
                  <Plane className="mr-1.5 h-4 w-4" /> Transformar em Viagem Real
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
