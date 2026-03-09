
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

// Firestore requires serializable data, so Date objects are often stored as Timestamps or ISO strings.
// We'll use string for simplicity in the client-side type definitions.
export interface Client {
  id: string;
  name: string;
  birthDate: string; // Changed from Date to string
  rg: string;
  cpf: string;
  address: string;
  whatsapp: string;
  email: string;
  emergencyContacts: EmergencyContact[];
  hasDisability: boolean;
  disabilityDetails?: string;
  // paymentStatus and amountPaid might be deprecated on the root client in favor of trip-specific tracking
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
  paymentStatus?: PaymentStatus;
  paymentDueDate?: string; // ISO string date
}

export interface OtherCost {
  id: string;
  description: string;
  cost: number;
  payments?: Payment[];
  paymentStatus?: PaymentStatus;
}

export interface TripClient extends Client {
    // Trip-specific details for a client
    hasInsurance?: boolean;
    discount?: number;
    hotelValue?: number;
    payments?: Payment[]; // Replaces amountPaid
    reservationStatus?: ReservationStatus;
    seatNumber?: number;
}

export interface Trip {
  id:string;
  title: string;
  destination: string;
  estimatedValue: number;
  halfPriceValue?: number;
  hotelValue?: number;
  insuranceValue?: number;
  maxReservations: number;
  startDate: string; // Changed from Date to string
  endDate: string; // Changed from Date to string
  clients: TripClient[];
  partners: TripPartner[];
  otherCosts: OtherCost[];
  hotelPayments?: Payment[];
  hotelPaymentDueDate?: string;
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
  email?: string;
  cnpj?: string;
  pixKey?: string;
}

export interface ManualEvent {
    id: string;
    title: string;
    date: string; // Changed from Date to string
}
