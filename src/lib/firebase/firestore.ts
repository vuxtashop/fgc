
"use server"

import { db } from './config';
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import type { Partner, PartnerCategory } from '@/lib/types';
import { revalidatePath } from 'next/cache';

// Type guard to check if a string is a valid PartnerCategory
function isPartnerCategory(category: string): category is PartnerCategory {
  const categories: PartnerCategory[] = ['Transporte', 'Hospedagem', 'Alimentação', 'Passeio', 'Guias', 'Seguros', 'Outro'];
  return categories.includes(category as PartnerCategory);
}

// Helper function to convert a Firestore document to a Partner object
const docToPartner = (doc: QueryDocumentSnapshot<DocumentData>): Partner => {
  const data = doc.data();
  const category = isPartnerCategory(data.category) ? data.category : 'Outro';
  return {
    id: doc.id,
    name: data.name || '',
    category: category,
    phone: data.phone || '',
    email: data.email || '',
    cnpj: data.cnpj || '',
    pixKey: data.pixKey || '',
  };
};


// Function to get all partners from Firestore
export async function getPartners(): Promise<Partner[]> {
  const partnersCol = collection(db, 'partners');
  const partnerSnapshot = await getDocs(partnersCol);
  const partnerList = partnerSnapshot.docs.map(docToPartner);
  return partnerList;
}

// Function to add a new partner to Firestore
export async function addPartner(partnerData: Omit<Partner, 'id'>) {
    try {
        await addDoc(collection(db, 'partners'), partnerData);
        revalidatePath('/parceiros');
    } catch (error) {
        console.error("Error adding partner: ", error);
        throw new Error("Failed to add partner.");
    }
}

// Function to update an existing partner in Firestore
export async function updatePartner(partnerId: string, partnerData: Partial<Partner>) {
    try {
        const partnerRef = doc(db, 'partners', partnerId);
        await updateDoc(partnerRef, partnerData);
        revalidatePath('/parceiros');
    } catch (error) {
        console.error("Error updating partner: ", error);
        throw new Error("Failed to update partner.");
    }
}

// Function to delete a partner from Firestore
export async function deletePartner(partnerId: string) {
    try {
        const partnerRef = doc(db, 'partners', partnerId);
        await deleteDoc(partnerRef);
        revalidatePath('/parceiros');
    } catch (error) {
        console.error("Error deleting partner: ", error);
        throw new Error("Failed to delete partner.");
    }
}
