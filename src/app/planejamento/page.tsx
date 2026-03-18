
"use client"

import { useState, useEffect, useCallback } from "react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Sparkles, Trash2, CheckCircle, Info, ChevronRight, MapPin, CalendarDays, History, CloudSun, Utensils, Gift, Plane } from "lucide-react";
import { planExcursions, type PlanExcursionsInput } from "@/ai/flows/trip-planner";
import { addPlanningIdea, getPlanningIdeas, updatePlanningStatus } from "@/lib/firebase/firestore";
import type { PlanningIdea } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useRouter } from "next/navigation";

export default function PlanejamentoPage() {
    const { toast } = useToast();
    const router = useRouter();
    const [isGenerating, setIsGenerating] = useState(false);
    const [ideas, setIdeas] = useState<PlanningIdea[]>([]);
    const [selectedIdea, setSelectedIdea] = useState<PlanningIdea | null>(null);
    const [isLoadingIdeas, setIsLoadingIdeas] = useState(true);

    const [form, setForm] = useState<PlanExcursionsInput>({
        ageGroup: "",
        season: "",
        estimatedCost: undefined,
        userPrompt: ""
    });

    const fetchIdeas = useCallback(async () => {
        setIsLoadingIdeas(true);
        try {
            const data = await getPlanningIdeas();
            setIdeas(data);
        } catch (error) {
            console.error("Erro ao carregar ideias:", error);
            toast({ title: "Erro", description: "Não foi possível carregar o histórico de ideias.", variant: "destructive" });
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
            // Garantir que custo seja válido ou undefined
            const sanitizedForm = {
                ...form,
                estimatedCost: (form.estimatedCost && !isNaN(form.estimatedCost)) ? form.estimatedCost : undefined
            };

            const result = await planExcursions(sanitizedForm);
            
            if (!result || !result.ideas || result.ideas.length === 0) {
                throw new Error("IA não retornou resultados.");
            }

            // Salvar cada ideia no banco de dados de forma sequencial para garantir persistência
            for (const idea of result.ideas) {
                const newIdea: Omit<PlanningIdea, 'id'> = {
                    ...idea,
                    ...sanitizedForm,
                    status: 'active',
                    createdAt: new Date().toISOString()
                };
                await addPlanningIdea(newIdea);
            }
            
            await fetchIdeas();
            toast({ title: "Novas ideias geradas!", description: "Confira as sugestões da IA abaixo." });
            setForm({ ageGroup: "", season: "", estimatedCost: undefined, userPrompt: "" });
        } catch (error) {
            console.error("Erro na geração:", error);
            toast({ title: "Erro na geração", description: "Não foi possível conectar ao roteirista de IA ou salvar os dados.", variant: "destructive" });
        } finally {
            setIsGenerating(false);
        }
    };

    const handleReject = async (id: string) => {
        try {
            await updatePlanningStatus(id, 'rejected');
            setIdeas(prev => prev.filter(i => i.id !== id));
            if (selectedIdea?.id === id) setSelectedIdea(null);
            toast({ title: "Ideia removida", description: "Esta sugestão não será mais exibida." });
        } catch (error) {
            toast({ title: "Erro ao remover", variant: "destructive" });
        }
    };

    const handleCreateTrip = (idea: PlanningIdea) => {
        const params = new URLSearchParams();
        params.set('title', idea.title);
        params.set('destination', idea.destination);
        params.set('value', idea.estimatedCost?.toString() || "");
        
        router.push(`/viagens/nova?${params.toString()}`);
    };

    return (
        <div className="space-y-8 pb-20">
            <PageHeader 
                title="Planejamento com IA"
                description="Use nossa inteligência artificial para descobrir novos destinos lucrativos para suas próximas excursões."
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* FORMULÁRIO DE ENTRADA */}
                <Card className="lg:col-span-1 shadow-md border-primary/10">
                    <CardHeader className="bg-primary/5 pb-4">
                        <CardTitle className="flex items-center gap-2 text-primary">
                            <Sparkles className="h-5 w-5" /> Parâmetros de Busca
                        </CardTitle>
                        <CardDescription>Defina o perfil desejado para dicas personalizadas.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4 pt-6">
                        <div className="space-y-2">
                            <Label>Público Alvo (Opcional)</Label>
                            <Select value={form.ageGroup} onValueChange={v => setForm({...form, ageGroup: v})}>
                                <SelectTrigger><SelectValue placeholder="Selecione o perfil" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Terceira Idade">Terceira Idade</SelectItem>
                                    <SelectItem value="Jovens / Aventura">Jovens / Aventura</SelectItem>
                                    <SelectItem value="Famílias com Crianças">Famílias com Crianças</SelectItem>
                                    <SelectItem value="Casais / Romântico">Casais / Romântico</SelectItem>
                                    <SelectItem value="Religioso">Religioso</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label>Período Estimado</Label>
                            <Input placeholder="Ex: Inverno, Julho, Natal..." value={form.season} onChange={e => setForm({...form, season: e.target.value})} />
                        </div>
                        <div className="space-y-2">
                            <Label>Orçamento Alvo (Por Cliente)</Label>
                            <Input 
                                type="number" 
                                placeholder="R$ 0,00" 
                                value={form.estimatedCost === undefined ? '' : form.estimatedCost} 
                                onChange={e => setForm({...form, estimatedCost: e.target.value === '' ? undefined : parseFloat(e.target.value)})} 
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>O que você busca?</Label>
                            <Textarea 
                                placeholder="Ex: Cidades históricas em Minas, ou praias calmas no litoral paulista..." 
                                className="h-24"
                                value={form.userPrompt}
                                onChange={e => setForm({...form, userPrompt: e.target.value})}
                            />
                        </div>
                    </CardContent>
                    <CardFooter>
                        <Button 
                            className="w-full h-12 text-lg font-bold shadow-lg gap-2" 
                            onClick={handleGenerate} 
                            disabled={isGenerating}
                        >
                            {isGenerating ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
                            {isGenerating ? "Roteirista Analisando..." : "Gerar Novas Ideias"}
                        </Button>
                    </CardFooter>
                </Card>

                {/* LISTA DE IDEIAS SALVAS */}
                <div className="lg:col-span-2 space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="text-xl font-bold flex items-center gap-2">
                            Sugestões Estratégicas 
                            <Badge variant="secondary" className="rounded-full">{ideas.length}</Badge>
                        </h3>
                        <Button variant="ghost" size="sm" onClick={fetchIdeas} disabled={isLoadingIdeas}>
                            {isLoadingIdeas ? <Loader2 className="h-4 w-4 animate-spin" /> : "Atualizar Lista"}
                        </Button>
                    </div>
                    
                    {isLoadingIdeas ? (
                        <div className="flex flex-col items-center justify-center h-60 border-2 border-dashed rounded-lg bg-muted/10">
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mb-2" />
                            <p className="text-muted-foreground">Carregando histórico de ideias...</p>
                        </div>
                    ) : ideas.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {ideas.map(idea => (
                                <Card key={idea.id} className="hover:shadow-lg transition-all border-l-4 border-l-primary group cursor-pointer" onClick={() => setSelectedIdea(idea)}>
                                    <CardHeader className="pb-2">
                                        <div className="flex justify-between items-start">
                                            <Badge variant="outline" className="bg-primary/5 text-[10px] uppercase truncate max-w-[120px]">{idea.destination}</Badge>
                                            <span className="text-[10px] text-muted-foreground">{new Date(idea.createdAt).toLocaleDateString()}</span>
                                        </div>
                                        <CardTitle className="text-lg group-hover:text-primary transition-colors line-clamp-1">{idea.title}</CardTitle>
                                    </CardHeader>
                                    <CardContent className="pb-2">
                                        <p className="text-sm text-muted-foreground line-clamp-2 italic">"{idea.itinerary.substring(0, 100)}..."</p>
                                        <div className="flex gap-2 mt-3 flex-wrap">
                                            {idea.ageGroup && <Badge className="text-[9px]" variant="secondary">{idea.ageGroup}</Badge>}
                                            {idea.season && <Badge className="text-[9px]" variant="secondary">{idea.season}</Badge>}
                                        </div>
                                    </CardContent>
                                    <CardFooter className="flex justify-between pt-2">
                                        <Button variant="ghost" size="sm" className="text-xs">Ver Detalhes <ChevronRight className="h-3 w-3 ml-1"/></Button>
                                        <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleReject(idea.id)}>
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                            <Button variant="ghost" size="icon" className="h-8 w-8 text-green-600" onClick={() => handleCreateTrip(idea)}>
                                                <CheckCircle className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </CardFooter>
                                </Card>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-80 border-2 border-dashed rounded-lg bg-muted/5 text-center px-10">
                            <div className="bg-primary/10 p-4 rounded-full mb-4">
                                <Lightbulb className="h-10 w-10 text-primary opacity-40" />
                            </div>
                            <h4 className="font-bold text-lg">Nenhuma ideia ativa</h4>
                            <p className="text-muted-foreground max-w-sm">Use o formulário ao lado para que nossa IA sugira destinos lucrativos para sua agência.</p>
                        </div>
                    )}
                </div>
            </div>

            {/* DIALOG DE DETALHES DA IDEIA */}
            <Dialog open={!!selectedIdea} onOpenChange={open => !open && setSelectedIdea(null)}>
                <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
                    {selectedIdea && (
                        <>
                            <div className="bg-primary p-8 text-primary-foreground relative">
                                <Badge className="mb-2 bg-white/20 hover:bg-white/30 text-white border-none">{selectedIdea.destination}</Badge>
                                <DialogTitle className="text-3xl font-black leading-tight">{selectedIdea.title}</DialogTitle>
                                <DialogDescription className="text-primary-foreground/80 mt-2 font-medium">
                                    Análise estratégica para público {selectedIdea.ageGroup || 'Geral'} • {selectedIdea.season || 'Qualquer época'}
                                </DialogDescription>
                                <Sparkles className="absolute top-8 right-8 h-12 w-12 opacity-20 animate-pulse" />
                            </div>
                            
                            <ScrollArea className="flex-1 p-8">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                    <section className="space-y-4">
                                        <div className="flex items-center gap-2 text-primary font-bold uppercase text-xs tracking-widest">
                                            <CalendarDays className="h-4 w-4" /> Roteiro Sugerido
                                        </div>
                                        <div className="bg-muted/30 p-4 rounded-lg border text-sm whitespace-pre-wrap leading-relaxed">
                                            {selectedIdea.itinerary}
                                        </div>

                                        <div className="flex items-center gap-2 text-primary font-bold uppercase text-xs tracking-widest pt-2">
                                            <Gift className="h-4 w-4" /> Encantamento (Brindes e Mimos)
                                        </div>
                                        <div className="bg-primary/5 p-4 rounded-lg border border-primary/10 text-sm italic">
                                            {selectedIdea.gifts}
                                        </div>
                                    </section>

                                    <section className="space-y-6">
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <Label className="flex items-center gap-1 text-[10px] uppercase text-muted-foreground"><MapPin className="h-3 w-3"/> Passeios</Label>
                                                <p className="text-xs font-medium border-l-2 border-primary/20 pl-2">{selectedIdea.tours}</p>
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="flex items-center gap-1 text-[10px] uppercase text-muted-foreground"><Utensils className="h-3 w-3"/> Gastronomia</Label>
                                                <p className="text-xs font-medium border-l-2 border-primary/20 pl-2">{selectedIdea.restaurants}</p>
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="flex items-center gap-1 text-[10px] uppercase text-muted-foreground"><CloudSun className="h-3 w-3"/> Clima</Label>
                                                <p className="text-xs font-medium border-l-2 border-primary/20 pl-2">{selectedIdea.climate}</p>
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="flex items-center gap-1 text-[10px] uppercase text-muted-foreground"><History className="h-3 w-3"/> Contexto</Label>
                                                <p className="text-xs font-medium border-l-2 border-primary/20 pl-2">{selectedIdea.history}</p>
                                            </div>
                                        </div>

                                        <Separator />

                                        <div className="bg-amber-50 border border-amber-100 p-4 rounded-lg space-y-2">
                                            <h4 className="text-xs font-bold text-amber-800 flex items-center gap-2 uppercase">
                                                <Info className="h-4 w-4" /> Dica do Planejador
                                            </h4>
                                            <p className="text-xs text-amber-700 leading-relaxed">
                                                Com base no custo de <strong>{selectedIdea.estimatedCost ? `R$ ${selectedIdea.estimatedCost}` : 'mercado'}</strong>, foque na ocupação de pelo menos 80% do veículo para garantir a margem de segurança.
                                            </p>
                                        </div>
                                    </section>
                                </div>
                            </ScrollArea>

                            <DialogFooter className="p-6 bg-muted/20 border-t flex items-center justify-between">
                                <Button variant="outline" onClick={() => handleReject(selectedIdea.id)} className="text-destructive border-destructive/20 hover:bg-destructive/5">
                                    <Trash2 className="h-4 w-4 mr-2" /> Recusar e Inativar
                                </Button>
                                <Button onClick={() => handleCreateTrip(selectedIdea)} className="bg-green-600 hover:bg-green-700 shadow-md">
                                    <Plane className="h-4 w-4 mr-2" /> Transformar em Viagem Real
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}

function Lightbulb(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .5 2.2 1.5 3.1.7.7 1.3 1.5 1.5 2.5" />
      <path d="M9 18h6" />
      <path d="M10 22h4" />
    </svg>
  )
}
