'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Bus,
  Calendar,
  Handshake,
  LayoutDashboard,
  Lightbulb,
  PanelLeft,
  PlusCircle,
  Users,
} from 'lucide-react';

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  useSidebar,
} from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/icons';

const menuItems = [
  { href: '/', label: 'Início', icon: LayoutDashboard, exact: true },
  { href: '/viagens', label: 'Viagens', icon: Bus, exact: false },
  { href: '/clientes', label: 'Clientes', icon: Users, exact: false },
  { href: '/parceiros', label: 'Parceiros', icon: Handshake, exact: false },
  { href: '/agenda', label: 'Agenda', icon: Calendar, exact: false },
  { href: '/relatorios', label: 'Relatórios', icon: BarChart3, exact: false },
  { href: '/planejamento', label: 'Ideias IA', icon: Lightbulb, exact: false },
];

const PRINT_SEGMENTS = [
  '/lista-presenca',
  '/lista-seguro',
  '/lista-aniversariantes',
  '/lista-onibus',
  '/relatorio-financeiro',
];

function Header() {
  const { toggleSidebar } = useSidebar();
  const pathname = usePathname();

  const currentItem = menuItems.find((item) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href)
  );

  const hideNewClientBtn = pathname.startsWith('/clientes');
  const hideNewTripBtn = pathname === '/' || pathname === '/viagens' || pathname === '/viagens/nova';

  return (
    <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b bg-white/90 px-4 backdrop-blur supports-[backdrop-filter]:bg-white/80 lg:h-[60px] lg:px-6">
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="icon"
          className="h-9 w-9 shrink-0"
          onClick={toggleSidebar}
          aria-label="Alternar menu lateral"
        >
          <PanelLeft className="h-4 w-4" />
        </Button>
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-slate-900">
            {currentItem?.label || 'FGC Viagens'}
          </span>
          <span className="hidden text-xs text-muted-foreground sm:inline">
            • Gestão de Excursões
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {!hideNewClientBtn && (
          <Button asChild size="sm" variant="outline" className="hidden sm:inline-flex">
            <Link href="/clientes/novo">
              <Users className="mr-1.5 h-3.5 w-3.5" />
              Novo Cliente
            </Link>
          </Button>
        )}
        {!hideNewTripBtn && (
          <Button asChild size="sm">
            <Link href="/viagens/nova">
              <PlusCircle className="mr-1.5 h-3.5 w-3.5" />
              Nova Viagem
            </Link>
          </Button>
        )}
      </div>
    </header>
  );
}

function NavMenu() {
  const pathname = usePathname();
  return (
    <SidebarMenu className="space-y-1">
      {menuItems.map((item) => {
        const isActive = item.exact
          ? pathname === item.href
          : pathname.startsWith(item.href);

        return (
          <SidebarMenuItem key={item.href}>
            <SidebarMenuButton
              asChild
              variant="default"
              size="lg"
              isActive={isActive}
              tooltip={item.label}
              className="font-medium text-[15px] data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground data-[active=true]:font-bold data-[active=true]:shadow-sm"
            >
              <Link href={item.href}>
                <item.icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

export function MainLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Páginas dedicadas de impressão/PDF renderizam limpas sem menu lateral
  const isPrintRoute = PRINT_SEGMENTS.some((seg) => pathname?.endsWith(seg));
  if (isPrintRoute) {
    return <>{children}</>;
  }

  return (
    <SidebarProvider>
      <Sidebar className="no-print border-r border-sidebar-border">
        <SidebarHeader className="border-b border-sidebar-border px-3 py-3.5">
          <Link href="/" className="flex items-center gap-2.5 group">
            <Logo className="size-9 shrink-0 text-emerald-400 transition-transform group-hover:scale-105" />
            <div className="leading-tight">
              <span className="block text-base font-extrabold tracking-tight text-white">
                FGC Viagens
              </span>
              <span className="block text-[11px] font-medium text-slate-300/80">
                Painel de Excursões
              </span>
            </div>
          </Link>
        </SidebarHeader>
        <SidebarContent className="px-2.5 py-4">
          <NavMenu />
        </SidebarContent>
        <SidebarFooter className="border-t border-sidebar-border px-3 py-3">
          <div className="rounded-md bg-white/5 px-3 py-2 text-[11px] text-slate-300/80">
            <p className="font-semibold text-white">Atalho rápido</p>
            <p className="mt-0.5 leading-snug">
              Abra uma viagem para usar a Planilha Viva, Mapa de Ônibus e Recibos.
            </p>
          </div>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-w-0">
        <div className="flex min-h-screen flex-col">
          <Header />
          <div className="flex-1 p-4 sm:p-6">{children}</div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
