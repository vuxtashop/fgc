
export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relationship: string;
}

export type PaymentStatus = 'Pago' | 'Pendente' | 'Atrasado';

export type ReservationStatus = 'Confirmado' | 'Reservado' | 'Lista de espera' | 'Cancelado';

export interface LinkedClient {
  clientId: string;
  relationship: string;
}

export interface Payment {
  id: string;
  amount: number;
  date: string; // ISO string date
  type?: 'trip' | 'insurance';
}

export interface Client {
  id: string;
  name: string;
  birthDate: string;
  rg: string;
  cpf: string;
  address: string;
  whatsapp: string;
  email: string;
  emergencyContacts: EmergencyContact[];
  hasDisability: boolean;
  disabilityDetails?: string;
  paymentStatus?: PaymentStatus;
  amountPaid?: number; 
  linkedClients?: LinkedClient[];
  isHalfPrice?: boolean;
}

export type TripStatus = 'Em andamento' | 'Finalizada' | 'Cancelada';

export interface TripPartner {
  id: string;
  name: string;
  type: 'Transporte' | 'Hospedagem' | 'Alimentação' | 'Passeio' | 'Outro';
  cost: number;
  payments?: Payment[];
  scheduledPayments?: Payment[];
  paymentStatus?: PaymentStatus;
  paymentDueDate?: string; // Legacy support
  busId?: string; // ID do ônibus vinculado a este parceiro
}

export interface OtherCost {
  id: string;
  description: string;
  cost: number;
  isVariable?: boolean;
  unitValue?: number;
  payments?: Payment[];
  scheduledPayments?: Payment[];
  paymentStatus?: PaymentStatus;
}

export interface Bus {
  id: string;
  name: string;
  capacity: number;
}

export interface TripClient extends Client {
    hasInsurance?: boolean;
    insurancePaid?: boolean;
    isCourtesy?: boolean;
    discount?: number;
    hotelValue?: number;
    payments?: Payment[];
    reservationStatus?: ReservationStatus;
    seatNumber?: number;
    busId?: string; // ID of the bus assigned to this client
}

export interface Trip {
  id:string;
  title: string;
  destination: string;
  estimatedValue: number;
  halfPriceValue?: number;
  hotelValue?: number;
  insuranceValue?: number;
  maxReservations?: number;
  startDate: string;
  endDate: string;
  clients: TripClient[];
  partners: TripPartner[];
  otherCosts: OtherCost[];
  hotelPayments?: Payment[];
  hotelScheduledPayments?: Payment[];
  hotelPaymentDueDate?: string; // Legacy support
  paperworkComplete: boolean;
  paymentsComplete: boolean;
  schedulingConflicts: boolean;
  status: TripStatus;
  buses?: Bus[]; // List of buses for this trip
  aiAdvice?: string; // Persistent AI advice text
}

export type PartnerCategory = 'Transporte' | 'Hospedagem' | 'Alimentação' | 'Passeio' | 'Guias' | 'Seguros' | 'Outro';

export interface Partner {
  id: string;
  name: string;
  category: PartnerCategory;
  phone: string;
  email?: string;
  cnpj?: string;
  pixKey?: string;
}

export interface ManualEvent {
    id: string;
    title: string;
    date: string;
}

export type PlanningStatus = 'active' | 'rejected' | 'converted';

export interface PlanningIdea {
  id: string;
  destination: string;
  title: string;
  ageGroup?: string;
  season?: string;
  estimatedCost?: number;
  userPrompt?: string;
  itinerary: string;
  gifts: string;
  tours: string;
  restaurants: string;
  climate: string;
  history: string;
  status: PlanningStatus;
  createdAt: string;
}
