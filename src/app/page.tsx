import Link from 'next/link';
import {
  ArrowRight,
  Calendar,
  Plane,
  PlusCircle,
  User,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { PageHeader } from '@/components/page-header';

export default function Dashboard() {
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Bem-vindo ao FGC Viagens. Aqui está um resumo das suas atividades."
      >
        <Button asChild>
          <Link href="/clientes/novo">
            <PlusCircle />
            Novo Cliente
          </Link>
        </Button>
      </PageHeader>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plane className="size-5" />
              Próxima Viagem
            </CardTitle>
            <CardDescription>
              Detalhes da sua próxima viagem agendada.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <h3 className="text-xl font-bold">Expedição Serras Gaúchas</h3>
              <p className="text-muted-foreground">
                Partida em 3 semanas - 15/08/2024
              </p>
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <User className="mr-2 size-4 text-muted-foreground" />
                  <span className="text-sm">25 / 40 Reservas</span>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/viagens/1">
                    Ver Detalhes
                    <ArrowRight className="ml-2 size-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="size-5" />
              Próximos Compromissos
            </CardTitle>
            <CardDescription>
              Suas pendências e eventos para o próximo mês.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              <li className="flex items-start gap-3">
                <div className="mt-1 size-2 rounded-full bg-primary" />
                <div>
                  <p className="font-medium">
                    Reunião com fornecedor de hotelaria
                  </p>
                  <p className="text-sm text-muted-foreground">Amanhã, 10:00</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <div className="mt-1 size-2 rounded-full bg-primary" />
                <div>
                  <p className="font-medium">Confirmar pagamentos da viagem X</p>
                  <p className="text-sm text-muted-foreground">
                    Prazo: 3 dias
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <div className="mt-1 size-2 rounded-full bg-accent" />
                <div>
                  <p className="font-medium">Enviar vouchers para clientes</p>
                  <p className="text-sm text-muted-foreground">
                    Prazo: 1 semana
                  </p>
                </div>
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Pendências
            </CardTitle>
            <CardDescription>
              Ações importantes que precisam da sua atenção.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-grow">
            <ul className="space-y-3">
              <li className="flex items-center gap-3">
                <div className="size-2 rounded-full bg-destructive" />
                <p>Pagamento do cliente João Silva atrasado.</p>
              </li>
              <li className="flex items-center gap-3">
                <div className="size-2 rounded-full bg-destructive" />
                <p>Falta documentação da cliente Maria Oliveira.</p>
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
