
export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relationship: string;
}

export type PaymentStatus = 'Pago' | 'Pendente' | 'Atrasado';

export interface LinkedClient {
  clientId: string;
  relationship: string;
}

export interface Client {
  id: string;
  name: string;
  birthDate: Date;
  rg: string;
  cpf: string;
  address: string;
  whatsapp: string;
  email: string;
  emergencyContacts: EmergencyContact[];
  hasDisability: boolean;
  disabilityDetails?: string;
  paymentStatus?: PaymentStatus;
  amountPaid?: number; // Valor total pago pelo cliente para uma viagem específica
  linkedClients?: LinkedClient[];
  isHalfPrice?: boolean; // Adicionado para identificar se o cliente paga meia
}

export type TripStatus = 'Em andamento' | 'Finalizada' | 'Cancelada';

export interface TripPartner {
  id: string;
  name: string;
  type: 'Transporte' | 'Hospedagem' | 'Alimentação' | 'Passeio' | 'Outro';
  cost: number;
}

export interface OtherCost {
  id: string;
  description: string;
  cost: number;
}

export interface Trip {
  id: string;
  title: string;
  destination: string;
  estimatedValue: number;
  halfPriceValue?: number; // Adicionado para valor de meia entrada
  maxReservations: number;
  startDate: Date;
  endDate: Date;
  clients: Client[];
  partners: TripPartner[];
  otherCosts: OtherCost[];
  paperworkComplete: boolean;
  paymentsComplete: boolean;
  schedulingConflicts: boolean;
  status: TripStatus;
}

export type PartnerCategory = 'Transporte' | 'Hospedagem' | 'Alimentação' | 'Passeio' | 'Guias' | 'Seguros' | 'Outro';

export interface Partner {
  id: string;
  name: string;
  category: PartnerCategory;
  phone: string;
  email: string;
  cnpj?: string;
  pixKey?: string;
}

export interface ManualEvent {
    id: string;
    title: string;
    date: Date;
}

export interface ManualTransaction {
    id: string;
    description: string;
    amount: number;
    type: 'income' | 'expense';
    date: Date;
}
