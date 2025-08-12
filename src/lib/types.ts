export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relationship: string;
}

export type PaymentStatus = 'Pago' | 'Pendente' | 'Atrasado' | 'Parcelado';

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
  installments?: number;
  paidInstallments?: number;
  linkedClients?: LinkedClient[];
}

export type TripStatus = 'Em andamento' | 'Finalizada' | 'Cancelada';

export interface Trip {
  id: string;
  title: string;
  destination: string;
  estimatedValue: number;
  reservations: number;
  maxReservations: number;
  startDate: Date;
  clients: Client[];
  paperworkComplete: boolean;
  paymentsComplete: boolean;
  schedulingConflicts: boolean;
  status: TripStatus;
}
