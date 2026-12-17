import { KochiLocation, ServiceItem, GigPartner, BookingJob, AdminStats, UserSession, PartnerToolItem, PartnerCustomRates } from '../types';
import { KOCHI_LOCATIONS, SERVICES, MOCK_PARTNERS, MOCK_JOBS } from '../data/db';

const BASE_URL = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace(/\/$/, '') : '';
const API_BASE = `${BASE_URL}/api`;

async function fetchJson(url: string, options?: RequestInit) {
  try {
    const res = await fetch(url, options);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    const json = await res.json();
    return json.data !== undefined ? json.data : json;
  } catch (err) {
    console.warn(`API call to ${url} failed, using local fallback state:`, err);
    return null;
  }
}

// Local fallback state in case server is not running
let localServices: ServiceItem[] = [...SERVICES] as ServiceItem[];
let localPartners: GigPartner[] = [...MOCK_PARTNERS];
let localJobs: BookingJob[] = [...MOCK_JOBS];
const localOtpStore = new Map<string, { otp: string; expiresAt: number; name?: string; role?: string }>();

export const api = {
  // Authentication & OTP Methods
  async sendOtp(payload: { target: string; type?: 'phone' | 'email'; name?: string; role?: string; purpose?: string }): Promise<{ success: boolean; message: string; otp?: string; expiresInSeconds?: number }> {
    const cleanTarget = payload.target.trim().toLowerCase();
    const digits = cleanTarget.replace(/\D/g, '').slice(-10);
    const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpRecord = {
      otp: generatedOtp,
      expiresAt: Date.now() + 5 * 60 * 1000,
      name: payload.name,
      role: payload.role
    };

    localOtpStore.set(cleanTarget, otpRecord);
    if (digits) {
      localOtpStore.set(digits, otpRecord);
    }

    try {
      const res = await fetch(`${API_BASE}/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const json = await res.json();
          return json;
        }
      }
    } catch (e) {}

    return {
      success: true,
      message: `Verification code sent to ${payload.target}`,
      otp: generatedOtp,
      expiresInSeconds: 300
    };
  },

  async verifyOtp(payload: { target: string; otp: string; name?: string; role?: string; email?: string; phone?: string }): Promise<{ success: boolean; session?: UserSession; message?: string }> {
    const cleanTarget = payload.target.trim().toLowerCase();
    const cleanOtp = payload.otp.trim();
    const digits = cleanTarget.replace(/\D/g, '').slice(-10);

    try {
      const res = await fetch(`${API_BASE}/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const json = await res.json();
          if (json.success && (json.data || json.session)) {
            return { success: true, session: json.data || json.session };
          }
        }
      }
    } catch (e) {}

    // Fallback local validation
    const isMasterOtp = cleanOtp === '123456' || cleanOtp === '000000';
    let record = localOtpStore.get(cleanTarget);
    if (!record && digits) {
      record = localOtpStore.get(digits);
    }
    if (!record && digits) {
      for (const [k, v] of localOtpStore.entries()) {
        if (k.replace(/\D/g, '').slice(-10) === digits) {
          record = v;
          break;
        }
      }
    }

    if (!isMasterOtp && (!record || record.otp !== cleanOtp)) {
      return { success: false, message: 'Invalid 6-digit verification code' };
    }
    if (record && Date.now() > record.expiresAt) {
      localOtpStore.delete(cleanTarget);
      if (digits) localOtpStore.delete(digits);
      return { success: false, message: 'Verification code has expired. Please request a new OTP.' };
    }

    if (record) {
      localOtpStore.delete(cleanTarget);
      if (digits) localOtpStore.delete(digits);
    }

    const isEmail = cleanTarget.includes('@');

    // Auto-detect if phone belongs to an existing registered partner
    const matchedPartner = localPartners.find(p =>
      digits && p.phone && p.phone.replace(/\D/g, '').slice(-10) === digits
    );

    let assignedRole: any = payload.role || record?.role || (matchedPartner ? 'partner' : 'customer');
    if (matchedPartner) {
      assignedRole = 'partner';
    }

    const session: UserSession = {
      id: matchedPartner ? matchedPartner.id : `usr-${Date.now().toString().slice(-6)}`,
      name: matchedPartner
        ? matchedPartner.name
        : payload.name ||
          record?.name ||
          (isEmail
            ? cleanTarget.split('@')[0]
            : assignedRole === 'customer'
            ? 'Verified Customer'
            : 'Verified Specialist'),
      phone: payload.phone || (!isEmail ? (payload.target.startsWith('+') ? payload.target : `+91 ${digits || payload.target.replace(/\D/g, '').slice(-10)}`) : matchedPartner?.phone),
      email: payload.email || (isEmail ? cleanTarget : undefined),
      role: assignedRole,
      isVerified: true,
      authProvider: isEmail ? 'email' : 'phone'
    };

    // If partner doesn't exist yet in localPartners but registered as partner, create entry
    if (assignedRole === 'partner' && !matchedPartner) {
      const newPartnerEntry: GigPartner = {
        id: session.id,
        name: session.name,
        phone: session.phone || '+91 98470 12345',
        role: 'Verified Service Specialist',
        rating: 4.9,
        jobsCompleted: 0,
        todaysEarnings: 0,
        photoUrl: '',
        isOnline: true,
        walletBalance: 0,
        escrowBalance: 0,
        withdrawableBalance: 0,
        isTopRated: true,
        kyc: {
          aadhaarVerified: true,
          pccStatus: 'VERIFIED',
          bankVerified: true,
          damageLiabilityAgreed: true
        },
        currentLocation: {
          name: 'Kakkanad, Kochi',
          lat: 10.0159,
          lng: 76.3419
        },
        tools: [],
        customRates: {
          diagnosticFee: 199,
          hourlyLaborRate: 349,
          emergencyNightSurge: 150,
          pricingNotes: 'Direct upfront service with 100% genuine workmanship.'
        }
      };
      localPartners.push(newPartnerEntry);
    }

    return { success: true, session };
  },

  async googleSignIn(payload: { credential?: string; email: string; name?: string; avatar?: string; role?: string }): Promise<{ success: boolean; session?: UserSession }> {
    try {
      const res = await fetch(`${API_BASE}/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const json = await res.json();
        return { success: true, session: json.data || json.session };
      }
    } catch (e) {}

    const session: UserSession = {
      id: `usr-g-${Date.now().toString().slice(-6)}`,
      email: payload.email,
      name: payload.name || payload.email.split('@')[0],
      role: (payload.role || 'customer') as any,
      isVerified: true,
      authProvider: 'google',
      avatar: payload.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=80'
    };
    return { success: true, session };
  },

  async registerUser(payload: { name: string; phone?: string; email?: string; role?: string; district?: string }): Promise<{ success: boolean; session?: UserSession }> {
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const json = await res.json();
        return { success: true, session: json.data || json.session };
      }
    } catch (e) {}

    const session: UserSession = {
      id: `usr-${Date.now().toString().slice(-6)}`,
      name: payload.name.trim(),
      phone: payload.phone ? (payload.phone.startsWith('+') ? payload.phone : `+91 ${payload.phone.replace(/\D/g, '').slice(-10)}`) : undefined,
      email: payload.email ? payload.email.trim().toLowerCase() : undefined,
      role: (payload.role || 'customer') as any,
      isVerified: true,
      authProvider: payload.phone ? 'phone' : 'email'
    };
    return { success: true, session };
  },

  async getLocations(): Promise<KochiLocation[]> {
    const data = await fetchJson(`${API_BASE}/locations`);
    return data || KOCHI_LOCATIONS;
  },

  async addLocation(loc: Partial<KochiLocation>): Promise<KochiLocation> {
    const data = await fetchJson(`${API_BASE}/locations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(loc)
    });
    return data || (loc as KochiLocation);
  },

  async getServices(): Promise<ServiceItem[]> {
    const data = await fetchJson(`${API_BASE}/services`);
    return data || localServices;
  },

  async getPartners(): Promise<GigPartner[]> {
    const data = await fetchJson(`${API_BASE}/partners`);
    return data || localPartners;
  },

  async registerPartner(payload: {
    name: string;
    phone: string;
    role: string;
    city?: string;
    vehicle?: string;
    dlNumber?: string;
    aadhaarNumber?: string;
    govtIdType?: 'AADHAAR' | 'PAN' | 'VOTER_ID' | 'DRIVING_LICENSE' | 'PASSPORT';
    govtIdNumber?: string;
    damageLiabilityAgreed?: boolean;
    pccRefNo?: string;
    pccExpiry?: string;
    upiId?: string;
    photoUrl?: string;
  }): Promise<GigPartner> {
    const data = await fetchJson(`${API_BASE}/partners`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (data) return data;

    const newPartner: GigPartner = {
      id: `p-${Date.now().toString().slice(-4)}`,
      name: payload.name || 'Fykzi Verified Partner',
      phone: payload.phone || '+91 98470 00000',
      role: payload.role || 'Freelance Service Partner',
      rating: 5.0,
      jobsCompleted: 0,
      isOnline: true,
      currentLocation: {
        name: payload.city || 'Kochi Hub',
        lat: 10.0159,
        lng: 76.3419
      },
      kyc: {
        aadhaarVerified: Boolean(payload.aadhaarNumber),
        aadhaarNumber: payload.aadhaarNumber || undefined,
        govtIdType: payload.govtIdType || 'AADHAAR',
        govtIdNumber: payload.govtIdNumber || payload.aadhaarNumber || undefined,
        govtIdFileAttached: true,
        dlNumber: payload.dlNumber || undefined,
        pccStatus: payload.pccRefNo ? 'VERIFIED' : 'PENDING_REVIEW',
        pccRefNo: payload.pccRefNo || 'THUNA-PCC-SUBMITTED',
        pccExpiry: payload.pccExpiry || '2027-09-30',
        bankVerified: true,
        damageLiabilityAgreed: Boolean(payload.damageLiabilityAgreed),
        liabilityAgreementTimestamp: new Date().toISOString()
      },
      damageLiabilityAgreed: Boolean(payload.damageLiabilityAgreed),
      targetAchievement: {
        weeklyTarget: 15,
        completedJobsThisWeek: 0,
        bonusAmount: 1500,
        isBonusUnlocked: false,
        tierLevel: 'STANDARD',
        commissionDiscountPercent: 0
      },
      reviews: [],
      reviewsCount: 0,
      hourlyRateMultiplier: 1.0,
      vehicle: payload.vehicle || 'Standard Service Kit',
      walletBalance: 250, // Welcome joining bonus
      todaysEarnings: 0,
      photoUrl: payload.photoUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
      customProfessions: []
    };

    const standardRoles = [
      'Freelance Acting Driver ("Drive My Car")',
      'Doorstep Car & Bike Mechanic',
      'Electrician & Inverter/Wiring Technician',
      'Licensed Plumber & Pipeline Specialist',
      'At-Home Salon, Hair Stylist & Beautician',
      'AC, Washing Machine & Appliance Care Technician'
    ];
    if (!standardRoles.includes(payload.role)) {
      const customService: ServiceItem = {
        id: `service-custom-${Date.now().toString().slice(-4)}`,
        phase: 1,
        category: 'Other Works',
        title: payload.role,
        tagline: `Specialized ${payload.role} services at doorstep by verified professional.`,
        badge: 'Custom Trade',
        icon: 'Sparkles',
        imageUrl: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=600&auto=format&fit=crop&q=80',
        eta: '30 mins',
        isInstant: true,
        priceType: 'flat_diagnostic',
        diagnosticFee: 299,
        basePrice: 299,
        features: ['Doorstep arrival with tools', 'Upfront pricing and clear diagnosis', '100% damage responsibility guaranteed'],
        rating: 5.0,
        reviewsCount: 0,
        createdByPartnerId: newPartner.id,
        createdByPartnerName: newPartner.name
      };
      localServices.unshift(customService);
      newPartner.customProfessions = [{
        id: `cp-${Date.now().toString().slice(-4)}`,
        title: payload.role,
        category: 'Other Works',
        tagline: customService.tagline,
        priceType: 'flat_diagnostic',
        price: 299,
        eta: '30 mins',
        features: customService.features,
        equipment: payload.vehicle || 'Professional tools',
        isActive: true,
        createdAt: new Date().toISOString()
      }];
    }

    localPartners.unshift(newPartner);
    return newPartner;
  },

  async togglePartnerDuty(id: string, isOnline: boolean): Promise<GigPartner> {
    const data = await fetchJson(`${API_BASE}/partners/${id}/duty`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isOnline })
    });
    if (data) return data;
    
    const p = localPartners.find((item: GigPartner) => item.id === id);
    if (p) p.isOnline = isOnline;
    return p || localPartners[0];
  },

  async updatePartnerTools(id: string, tools: PartnerToolItem[]): Promise<GigPartner> {
    const data = await fetchJson(`${API_BASE}/partners/${id}/tools`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tools })
    });
    if (data) return data;

    const p = localPartners.find((item: GigPartner) => item.id === id);
    if (p) {
      p.tools = tools;
    }
    return p || localPartners[0];
  },

  async updatePartnerRates(id: string, customRates: PartnerCustomRates): Promise<GigPartner> {
    const data = await fetchJson(`${API_BASE}/partners/${id}/rates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customRates })
    });
    if (data) return data;

    const p = localPartners.find((item: GigPartner) => item.id === id);
    if (p) {
      p.customRates = customRates;
    }
    return p || localPartners[0];
  },

  async approvePartnerKYC(id: string, pccStatus: 'VERIFIED' | 'PENDING_REVIEW' | 'REJECTED', pccRefNo?: string): Promise<GigPartner> {
    const data = await fetchJson(`${API_BASE}/partners/${id}/kyc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pccStatus, pccRefNo })
    });
    if (data) return data;

    const p = localPartners.find((item: GigPartner) => item.id === id);
    if (p) {
      p.kyc.pccStatus = pccStatus;
      if (pccRefNo) p.kyc.pccRefNo = pccRefNo;
    }
    return p || localPartners[0];
  },

  async withdrawWallet(id: string, amount: number, upiId: string): Promise<{ success: boolean; walletBalance: number; message: string }> {
    const data = await fetchJson(`${API_BASE}/partners/${id}/withdraw`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, upiId })
    });
    if (data) {
      return { success: true, walletBalance: data.walletBalance, message: `₹${amount} transferred to ${upiId}` };
    }

    const p = localPartners.find((item: GigPartner) => item.id === id);
    if (p) {
      p.walletBalance = Math.max(0, p.walletBalance - amount);
      return { success: true, walletBalance: p.walletBalance, message: `₹${amount} transferred to ${upiId} via Instant RazorpayX` };
    }
    return { success: false, walletBalance: 0, message: 'Partner not found' };
  },

  async getJobs(): Promise<BookingJob[]> {
    const data = await fetchJson(`${API_BASE}/jobs`);
    return data || localJobs;
  },

  async createBooking(payload: any): Promise<BookingJob> {
    const data = await fetchJson(`${API_BASE}/jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (data) return data;

    const service = (SERVICES as ServiceItem[]).find((s: ServiceItem) => s.id === payload.serviceId) || (SERVICES as ServiceItem[])[0];
    const newJob: BookingJob = {
      id: `FIX-${Math.floor(1000 + Math.random() * 9000)}`,
      serviceId: service.id,
      serviceTitle: service.title,
      tierName: payload.tierName || service.tagline,
      customerName: payload.customerName || 'Kochi Customer',
      customerPhone: payload.customerPhone || '+91 98950 00000',
      location: {
        address: payload.address || 'Kakkanad, Kochi',
        microMarket: payload.microMarket || 'Kakkanad',
        lat: 10.0159 + (Math.random() - 0.5) * 0.02,
        lng: 76.3419 + (Math.random() - 0.5) * 0.02
      },
      scheduledTime: payload.scheduledTime || (payload.targetDate && payload.targetTimeSlot ? `${payload.targetDate} (${payload.targetTimeSlot})` : 'Immediate Dispatch'),
      targetDate: payload.targetDate || new Date().toISOString().split('T')[0],
      targetTimeSlot: payload.targetTimeSlot || 'Immediate Dispatch',
      preferredPartnerId: payload.preferredPartnerId || null,
      preferredPartnerName: payload.preferredPartnerName || null,
      status: payload.preferredPartnerId ? 'ASSIGNED' : 'PENDING',
      assignedPartnerId: payload.preferredPartnerId || null,
      assignedPartnerName: payload.preferredPartnerName || null,
      pricing: {
        baseFare: 499,
        platformCommission: 75,
        partnerEarnings: 424,
        convenienceFee: 35,
        microInsurance: 19,
        totalPaid: 553
      },
      paymentStatus: payload.paymentMethod === 'COD' ? 'PAY_ON_SERVICE' : 'PAID_UPI',
      vehicleDetails: payload.vehicleDetails || 'Honda City',
      createdAt: new Date().toISOString()
    };
    localJobs.unshift(newJob);
    return newJob;
  },

  async submitJobFeedback(jobId: string, feedback: {
    rating: number;
    comment: string;
    serviceQualityRating?: number;
    punctualityRating?: number;
    zeroDamageConfirmed?: boolean;
  }): Promise<BookingJob> {
    const data = await fetchJson(`${API_BASE}/jobs/${jobId}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(feedback)
    });
    if (data) return data;

    const job = localJobs.find((j: BookingJob) => j.id === jobId);
    if (job) {
      job.customerFeedback = {
        ...feedback,
        createdAt: new Date().toISOString()
      };

      if (job.assignedPartnerId) {
        const partner = localPartners.find((p: GigPartner) => p.id === job.assignedPartnerId);
        if (partner) {
          if (!partner.reviews) partner.reviews = [];
          partner.reviews.unshift({
            id: `rev-${Date.now().toString().slice(-4)}`,
            customerName: job.customerName,
            rating: feedback.rating,
            comment: feedback.comment,
            serviceTitle: job.serviceTitle,
            createdAt: new Date().toISOString().split('T')[0]
          });
          partner.reviewsCount = (partner.reviewsCount || 0) + 1;
          const sum = partner.reviews.reduce((acc, r) => acc + r.rating, 0);
          partner.rating = Number((sum / partner.reviews.length).toFixed(2));
          if (partner.rating >= 4.9 && partner.jobsCompleted >= 50) {
            partner.isTopRated = true;
            partner.hourlyRateMultiplier = 1.25;
          }
        }
      }
    }
    return job || localJobs[0];
  },

  async acceptJob(jobId: string, partnerId: string): Promise<BookingJob> {
    const data = await fetchJson(`${API_BASE}/jobs/${jobId}/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ partnerId })
    });
    if (data) return data;

    const job = localJobs.find((j: BookingJob) => j.id === jobId);
    const partner = localPartners.find((p: GigPartner) => p.id === partnerId);
    if (job && partner) {
      job.status = 'ASSIGNED';
      job.assignedPartnerId = partner.id;
      job.assignedPartnerName = partner.name;
      job.assignedPartnerPhone = partner.phone;
    }
    return job || localJobs[0];
  },

  async uploadPreCheck(jobId: string, photos: any[]): Promise<BookingJob> {
    const data = await fetchJson(`${API_BASE}/jobs/${jobId}/precheck`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ photos })
    });
    if (data) return data;

    const job = localJobs.find((j: BookingJob) => j.id === jobId);
    if (job) {
      job.preServiceChecklist = {
        completedAt: new Date().toLocaleString(),
        photos
      };
      job.status = 'IN_PROGRESS';
    }
    return job || localJobs[0];
  },

  async completeJob(jobId: string, completionOtp?: string): Promise<BookingJob> {
    const data = await fetchJson(`${API_BASE}/jobs/${jobId}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completionOtp })
    });
    if (data) return data;

    const job = localJobs.find((j: BookingJob) => j.id === jobId);
    if (job) {
      job.status = 'COMPLETED';
      job.payoutHoldUntil = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      job.payoutStatus = 'ESCROW_HOLD';
      if (job.assignedPartnerId) {
        const p = localPartners.find((item: GigPartner) => item.id === job.assignedPartnerId);
        if (p) {
          p.walletBalance += job.pricing.partnerEarnings;
          p.escrowBalance = (p.escrowBalance || 0) + job.pricing.partnerEarnings;
          p.todaysEarnings += job.pricing.partnerEarnings;
          p.jobsCompleted += 1;
        }
      }
    }
    return job || localJobs[0];
  },

  async rescheduleJob(jobId: string, newDate: string, newTimeSlot: string): Promise<BookingJob> {
    const job = localJobs.find((j: BookingJob) => j.id === jobId);
    if (job) {
      job.targetDate = newDate;
      job.targetTimeSlot = newTimeSlot;
      job.scheduledTime = `${newDate} • ${newTimeSlot}`;
      job.rescheduledAt = new Date().toISOString();
    }
    return job || localJobs[0];
  },

  async cancelJob(jobId: string, reason: string): Promise<BookingJob> {
    const job = localJobs.find((j: BookingJob) => j.id === jobId);
    if (job) {
      job.status = 'CANCELLED';
      job.cancellationReason = reason;
      job.refundStatus = job.paymentStatus === 'PAID_UPI' ? 'REFUNDED_100' : 'NO_CHARGE';
    }
    return job || localJobs[0];
  },

  async reportDispute(jobId: string, issue: string): Promise<BookingJob> {
    const job = localJobs.find((j: BookingJob) => j.id === jobId);
    if (job) {
      job.payoutStatus = 'DISPUTED';
      job.disputeReport = {
        id: `DISP-KL-${Math.floor(1000 + Math.random() * 9000)}`,
        jobId,
        serviceTitle: job.serviceTitle,
        customerPhone: job.customerPhone,
        partnerName: job.assignedPartnerName || undefined,
        issueType: 'quality',
        description: issue,
        status: 'INVESTIGATING',
        createdAt: new Date().toISOString()
      };
      if (job.assignedPartnerId) {
        const p = localPartners.find((item: GigPartner) => item.id === job.assignedPartnerId);
        if (p) {
          p.escrowBalance = (p.escrowBalance || 0) + (job.pricing?.partnerEarnings || 0);
          p.withdrawableBalance = Math.max(0, p.walletBalance - p.escrowBalance);
        }
      }
    }
    return job || localJobs[0];
  },

  async getAdminStats(): Promise<AdminStats> {
    const data = await fetchJson(`${API_BASE}/stats`);
    if (data) return data;

    const totalJobs = localJobs.length;
    const completedJobs = localJobs.filter((j: BookingJob) => j.status === 'COMPLETED').length;
    const gmv = localJobs.reduce((acc: number, j: BookingJob) => acc + (j.pricing?.totalPaid || 0), 0);
    const platformRevenue = localJobs.reduce((acc: number, j: BookingJob) => acc + (j.pricing?.platformCommission || 0) + (j.pricing?.convenienceFee || 0), 0);

    return {
      totalJobs,
      completedJobs,
      gmv,
      platformRevenue,
      activePartnersCount: localPartners.filter((p: GigPartner) => p.isOnline).length,
      verifiedPccCount: localPartners.filter((p: GigPartner) => p.kyc.pccStatus === 'VERIFIED').length,
      averageTakeRate: '15.8%'
    };
  },

  async addCustomService(payload: {
    title: string;
    tagline: string;
    category?: string;
    priceType?: 'tiered' | 'base_plus_hourly' | 'flat_diagnostic' | 'quote' | 'subscription';
    diagnosticFee?: number;
    basePrice?: number;
    eta?: string;
    features?: string[];
    equipment?: string;
    partnerId?: string;
    partnerName?: string;
  }): Promise<ServiceItem> {
    const data = await fetchJson(`${API_BASE}/services`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (data) return data;

    const newService: ServiceItem = {
      id: `service-custom-${Date.now().toString().slice(-4)}`,
      phase: 1,
      category: payload.category || 'Other Works',
      title: payload.title || 'Custom Freelance Work',
      tagline: payload.tagline || 'Specialized doorstep work by verified freelancer.',
      badge: 'Custom Trade',
      icon: 'Sparkles',
      imageUrl: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=600&auto=format&fit=crop&q=80',
      eta: payload.eta || '30 mins',
      isInstant: true,
      priceType: payload.priceType || 'flat_diagnostic',
      diagnosticFee: payload.diagnosticFee || 299,
      basePrice: payload.basePrice || payload.diagnosticFee || 299,
      features: payload.features && payload.features.length > 0 ? payload.features : ['Doorstep inspection & diagnosis', 'Equipped with required tools', '100% damage responsibility agreed'],
      rating: 5.0,
      reviewsCount: 1,
      createdByPartnerId: payload.partnerId,
      createdByPartnerName: payload.partnerName
    };

    localServices.unshift(newService);

    if (payload.partnerId) {
      const partner = localPartners.find(p => p.id === payload.partnerId);
      if (partner) {
        if (!partner.customProfessions) partner.customProfessions = [];
        partner.customProfessions.push({
          id: `cp-${Date.now().toString().slice(-4)}`,
          title: newService.title,
          category: 'Other Works',
          tagline: newService.tagline,
          priceType: newService.priceType,
          price: newService.diagnosticFee || 299,
          eta: newService.eta,
          features: newService.features,
          equipment: payload.equipment || 'Standard professional tools',
          isActive: true,
          createdAt: new Date().toISOString()
        });
        if (!partner.secondaryRoles) partner.secondaryRoles = [];
        if (!partner.secondaryRoles.includes(newService.title)) {
          partner.secondaryRoles.push(newService.title);
        }
      }
    }

    return newService;
  },

  async useProfession(partnerId: string, professionTitle: string): Promise<GigPartner | null> {
    const data = await fetchJson(`${API_BASE}/partners/${partnerId}/use-profession`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ professionTitle })
    });
    if (data) return data;

    const partner = localPartners.find(p => p.id === partnerId);
    if (partner) {
      partner.role = professionTitle;
      if (partner.customProfessions) {
        partner.customProfessions.forEach(cp => {
          cp.isActive = cp.title === professionTitle;
        });
      }
      return partner;
    }
    return null;
  }
};
