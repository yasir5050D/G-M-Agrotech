import { DestroyRef, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Firestore,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { RateCard, SprayJob } from '../models/spray.models';

const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
  firestoreDatabaseId: '(default)',
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

@Injectable({
  providedIn: 'root',
})
export class FirebaseClient {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  private app: FirebaseApp | null = null;
  private auth: Auth | null = null;
  private db: Firestore | null = null;
  private googleProvider: GoogleAuthProvider | null = null;

  readonly user = signal<User | null>(null);
  readonly authReady = signal<boolean>(false);

  constructor() {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.authReady.set(true);
  }

  private handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
    const current = this.auth?.currentUser;
    const errInfo: FirestoreErrorInfo = {
      error: error instanceof Error ? error.message : String(error),
      authInfo: {
        userId: current?.uid,
        email: current?.email,
        emailVerified: current?.emailVerified,
        isAnonymous: current?.isAnonymous,
        tenantId: current?.tenantId,
        providerInfo:
          current?.providerData?.map((provider) => ({
            providerId: provider.providerId,
            email: provider.email,
          })) || [],
      },
      operationType,
      path,
    };
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    throw new Error(JSON.stringify(errInfo));
  }

  private async testConnection(): Promise<void> {
    if (!this.db) return;
    try {
      await getDocFromServer(doc(this.db, 'test', 'connection'));
    } catch (error) {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        console.error('Please check your Firebase configuration.');
      }
    }
  }

  async signInWithGoogle(): Promise<User | null> {
    if (!this.auth || !this.googleProvider) return null;
    const credential = await signInWithPopup(this.auth, this.googleProvider);
    return credential.user;
  }

  async logOut(): Promise<void> {
    if (!this.auth) return;
    await signOut(this.auth);
  }

  async getIdToken(): Promise<string | null> {
    if (!this.auth?.currentUser) return null;
    return this.auth.currentUser.getIdToken();
  }

  private async syncUserProfile(firebaseUser: User): Promise<void> {
    if (!this.db || !firebaseUser.emailVerified) return;
    const docPath = `users/${firebaseUser.uid}`;
    const ref = doc(this.db, 'users', firebaseUser.uid);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          uid: firebaseUser.uid,
          name: (firebaseUser.displayName || 'Orchard Grower').slice(0, 120),
          email: (firebaseUser.email || '').slice(0, 160),
          role: 'GROWER',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      this.handleFirestoreError(error, OperationType.WRITE, docPath);
    }
  }

  async fetchCloudRateCard(): Promise<Partial<RateCard> | null> {
    if (!this.db) return null;
    const path = 'rate_cards/current_rates';
    try {
      const snap = await getDoc(doc(this.db, 'rate_cards', 'current_rates'));
      return snap.exists() ? (snap.data() as Partial<RateCard>) : null;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('client is offline') || msg.includes('unavailable')) {
        return null;
      }
      this.handleFirestoreError(error, OperationType.GET, path);
    }
  }

  async saveCloudRateCard(rateCard: RateCard, updatedBy: string): Promise<void> {
    if (!this.db || !this.auth?.currentUser) return;
    const path = 'rate_cards/current_rates';
    try {
      await setDoc(doc(this.db, 'rate_cards', 'current_rates'), {
        currency: 'INR',
        currencySymbol: '₹',
        ratePerLiterInr: rateCard.ratePerLiterInr,
        ratePer1000LTankeyInr: rateCard.ratePer1000LTankeyInr,
        ratePer1500LTankeyInr: rateCard.ratePer1500LTankeyInr,
        ratePer2000LTankeyInr: rateCard.ratePer2000LTankeyInr,
        operatorRatePerLiterInr: rateCard.operatorRatePerLiterInr,
        operatorRatePer1000LTankeyInr: rateCard.operatorRatePer1000LTankeyInr,
        operatorRatePer1500LTankeyInr: rateCard.operatorRatePer1500LTankeyInr,
        operatorRatePer2000LTankeyInr: rateCard.operatorRatePer2000LTankeyInr,
        ratePerTraditionalTreeInr: rateCard.ratePerTraditionalTreeInr,
        ratePerSemiDwarfTreeInr: rateCard.ratePerSemiDwarfTreeInr,
        ratePerHighDensityTreeInr: rateCard.ratePerHighDensityTreeInr,
        ratePerKanalInr: rateCard.ratePerKanalInr,
        pipeLabor200mInr: rateCard.pipeLabor200mInr,
        pipeLabor300mInr: rateCard.pipeLabor300mInr,
        waterAssistanceInr: rateCard.waterAssistanceInr,
        freeZoneRadiusKm: rateCard.freeZoneRadiusKm,
        mobilizationPerKmBeyond4Km: rateCard.mobilizationPerKmBeyond4Km,
        advanceDepositPercent: rateCard.advanceDepositPercent,
        maxDailyBookingsLimit: 4,
        updatedBy: updatedBy.slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      this.handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async fetchUserBookings(): Promise<Partial<SprayJob>[]> {
    if (!this.db || !this.auth?.currentUser) return [];
    const uid = this.auth.currentUser.uid;
    const path = 'bookings';
    try {
      const q = query(collection(this.db, path), where('ownerUid', '==', uid), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Partial<SprayJob>) }));
    } catch (error) {
      this.handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  async saveBooking(booking: {
    id: string;
    bookingNumber: string;
    growerName: string;
    farmName: string;
    phone: string;
    villageName: string;
    tankeySizeLiters: number;
    sprayServiceOption: 'self_spray' | 'operator_spray';
    targetDate: string;
    status: string;
    estimatedCostInr: number;
    preferredTimeSlot?: string;
    treatmentType?: string;
    chemicalProduct?: string;
  }): Promise<void> {
    if (!this.db || !this.auth?.currentUser) return;
    const docId = booking.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || `JOB-${Date.now()}`;
    const path = `bookings/${docId}`;
    const safeGrower = booking.growerName.trim().length >= 2 ? booking.growerName.trim().slice(0, 120) : 'Orchard Grower';
    const safeFarm = booking.farmName.trim().length >= 2 ? booking.farmName.trim().slice(0, 160) : 'Apple Orchard';
    const safePhone = booking.phone.trim().length >= 7 ? booking.phone.trim().slice(0, 30) : '+919419088214';
    const safeVillage = booking.villageName.trim().length >= 2 ? booking.villageName.trim().slice(0, 140) : 'Keller';
    const safeNumber = booking.bookingNumber.trim().length >= 3 ? booking.bookingNumber.trim().slice(0, 40) : docId;
    try {
      await setDoc(doc(this.db, 'bookings', docId), {
        bookingNumber: safeNumber,
        ownerUid: this.auth.currentUser.uid,
        growerName: safeGrower,
        farmName: safeFarm,
        phone: safePhone,
        villageName: safeVillage,
        tankeySizeLiters: [1000, 1500, 2000].includes(booking.tankeySizeLiters) ? booking.tankeySizeLiters : 1500,
        sprayServiceOption: booking.sprayServiceOption === 'operator_spray' ? 'operator_spray' : 'self_spray',
        targetDate: /^\d{4}-\d{2}-\d{2}$/.test(booking.targetDate)
          ? booking.targetDate
          : new Date().toISOString().substring(0, 10),
        status: booking.status.slice(0, 64),
        estimatedCostInr: Number(booking.estimatedCostInr) || 0,
        preferredTimeSlot: (booking.preferredTimeSlot || 'Early Morning (06:00 - 09:00)').slice(0, 80),
        treatmentType: (booking.treatmentType || 'Orchard Canopy Spray').slice(0, 180),
        chemicalProduct: (booking.chemicalProduct || 'Standard Approved Mix').slice(0, 180),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      this.handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async saveInquiry(inquiry: {
    name: string;
    phone: string;
    village: string;
    kanals?: number | null;
    subject: string;
    message?: string | null;
  }): Promise<void> {
    if (!this.db || !this.auth?.currentUser) return;
    const docId = `INQ-${Date.now()}`;
    const path = `inquiries/${docId}`;
    const safeName = inquiry.name.trim().length >= 2 ? inquiry.name.trim().slice(0, 120) : 'Orchard Grower';
    const safePhone = inquiry.phone.trim().length >= 7 ? inquiry.phone.trim().slice(0, 30) : '+919419088214';
    const safeVillage = inquiry.village.trim().length >= 2 ? inquiry.village.trim().slice(0, 140) : 'Keller';
    const safeSubject = inquiry.subject.trim().length >= 2 ? inquiry.subject.trim().slice(0, 160) : 'Booking Inquiry';
    try {
      await setDoc(doc(this.db, 'inquiries', docId), {
        ownerUid: this.auth.currentUser.uid,
        name: safeName,
        phone: safePhone,
        village: safeVillage,
        ...(typeof inquiry.kanals === 'number' && inquiry.kanals >= 1 && inquiry.kanals <= 1000
          ? { kanals: Math.round(inquiry.kanals) }
          : {}),
        subject: safeSubject,
        ...(inquiry.message && inquiry.message.trim() ? { message: inquiry.message.trim().slice(0, 1500) } : {}),
        status: 'NEW',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      this.handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}
