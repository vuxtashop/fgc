export interface EmergencyContact {
  id: number;
  name: string;
  phone: string;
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
  paymentStatus?: 'Pago' | 'Pendente' | 'Atrasado';
}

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
}
