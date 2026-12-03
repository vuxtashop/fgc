export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relationship: string;
}

export type PaymentStatus = 'Pago' | 'Pendente' | 'Atrasado';

export type ReservationStatus =
  | 'Confirmado'
  | 'Reservado'
  | 'Lista de espera'
  | 'Cancelado';

export type GroupColor =
  | 'slate'
  | 'rose'
  | 'sky'
  | 'emerald'
  | 'amber'
  | 'violet'
  | 'orange'
  | 'teal';

export type BusSeatLayout = 'standard' | 'sequential';

export interface LinkedClient {
  clientId: string;
  relationship: string;
}

export interface Payment {
  id: string;
  amount: number;
  date: string; // ISO string date
  type?: 'trip' | 'insurance';
  note?: string;
}

export interface InsuranceTier {
  id: string;
  label: string;
  maxAge: number;
  price: number;
  providerCost?: number;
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
  busId?: string;
  partnerId?: string; // Link to global Partner record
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
  seatLayout?: BusSeatLayout;
  notes?: string;
}

export interface TripClient extends Client {
  hasInsurance?: boolean;
  insurancePaid?: boolean;
  insuranceValue?: number; // Valor cobrado do cliente (ex: R$ 52 ou R$ 57)
  insuranceCost?: number; // Custo real pago à seguradora (Affinity / Porto)
  isCourtesy?: boolean;
  discount?: number;
  customValue?: number; // Valor personalizado direto (sobrepõe inteira/meia)
  hotelValue?: number;
  payments?: Payment[];
  reservationStatus?: ReservationStatus;
  seatNumber?: number;
  busId?: string;
  groupTag?: string; // Identificador de grupo/família/embarque (Coluna I do Excel)
  groupColor?: GroupColor;
  boardingPoint?: string;
  paymentNotes?: string; // Combinado de parcelamento (ex: "4x R$ 350 a/c 10/11")
}

export interface Trip {
  id: string;
  title: string;
  destination: string;
  hotelName?: string;
  description?: string;
  estimatedValue: number;
  halfPriceValue?: number;
  childAgeLimit?: number; // Idade limite para tarifa criança (ex: 10 ou 11)
  hotelValue?: number;
  childHotelValue?: number; // Valor hotel criança (padrão: metade do hotelValue)
  insuranceValue?: number;
  insuranceProviderName?: string; // Ex: "Affinity", "Porto Seguro"
  insuranceTiers?: InsuranceTier[]; // Faixas de seguro por idade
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
  buses?: Bus[];
  busSeatLayout?: BusSeatLayout;
  aiAdvice?: string;
}

export type PartnerCategory =
  | 'Transporte'
  | 'Hospedagem'
  | 'Alimentação'
  | 'Passeio'
  | 'Guias'
  | 'Seguros'
  | 'Outro';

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
