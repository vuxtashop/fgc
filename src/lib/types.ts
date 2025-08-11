export interface EmergencyContact {
  id: number;
  name: string;
  phone: string;
}

export type PaymentStatus = 'Pago' | 'Pendente' | 'Atrasado' | 'Parcelado';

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
  paymentStatus?: PaymentStatus;
  installments?: number;
  paidInstallments?: number;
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
