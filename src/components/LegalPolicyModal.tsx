import React from 'react';
import { X, ShieldCheck, FileText } from 'lucide-react';
import { ThemeMode } from '../types';

export type LegalPolicyType = 'terms' | 'privacy' | null;

interface LegalPolicyModalProps {
  policyType: LegalPolicyType;
  onClose: () => void;
  theme: ThemeMode;
}

export const LegalPolicyModal: React.FC<LegalPolicyModalProps> = ({
  policyType,
  onClose,
  theme
}) => {
  if (!policyType) return null;

  const isDark = theme === 'dark';
  const isPrivacy = policyType === 'privacy';

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
      <div
        className={`relative w-full max-w-xl rounded-3xl border shadow-2xl p-6 sm:p-8 overflow-y-auto max-h-[90vh] ${
          isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className={`flex items-center justify-between pb-4 border-b ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className="flex items-center space-x-2.5">
            {isPrivacy ? (
              <ShieldCheck className="w-5 h-5 text-blue-500 shrink-0" />
            ) : (
              <FileText className="w-5 h-5 text-blue-500 shrink-0" />
            )}
            <h3 className="font-black text-base sm:text-lg">
              {isPrivacy ? 'Privacy Policy & DPDP Act Compliance' : 'Terms & Conditions'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              isDark ? 'hover:bg-slate-800 text-slate-400 hover:text-white' : 'hover:bg-slate-100 text-slate-500 hover:text-slate-900'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className={`mt-4 space-y-3.5 text-xs leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
          {isPrivacy ? (
            <>
              <div>
                <h4 className={`font-bold text-sm mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  1. Digital Personal Data Protection (DPDP) Act 2023
                </h4>
                <p>
                  Fykzi operates in compliance with India&apos;s DPDP Act 2023. We collect only the essential contact and location details needed to connect you with verified home service professionals and send booking updates.
                </p>
              </div>
              <div>
                <h4 className={`font-bold text-sm mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  2. Masked Phone Numbers &amp; Address Safety
                </h4>
                <p>
                  Your personal phone number is protected with masked calling. Your exact doorstep address is only shared with the verified technician assigned to your confirmed booking.
                </p>
              </div>
              <div>
                <h4 className={`font-bold text-sm mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  3. Aadhaar &amp; Partner Document Protection
                </h4>
                <p>
                  For Service Partners, identity documents are encrypted and Aadhaar numbers are strictly masked (only the last 4 digits are retained for verification) in accordance with UIDAI guidelines.
                </p>
              </div>
              <div>
                <h4 className={`font-bold text-sm mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  4. Data Deletion &amp; Grievance Support
                </h4>
                <p>
                  Zero marketing spam and zero third-party data sales. You may request permanent deletion of your account and booking history at any time by emailing{' '}
                  <span className="font-bold text-blue-500">grievance@fykzi.in</span>.
                </p>
              </div>
            </>
          ) : (
            <>
              <div>
                <h4 className={`font-bold text-sm mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  1. Doorstep Service Marketplace
                </h4>
                <p>
                  Fykzi connects customers with independent, background-verified technicians across Kerala. All listed Service Partners undergo Police Clearance Certificate (PCC) checks and trade verification.
                </p>
              </div>
              <div>
                <h4 className={`font-bold text-sm mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  2. Transparent Pricing &amp; Payment Protection
                </h4>
                <p>
                  Diagnostic and standard service charges are shown upfront before booking. A job is marked complete only after you inspect the work and share your 4-digit completion PIN with the technician.
                </p>
              </div>
              <div>
                <h4 className={`font-bold text-sm mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  3. 100% Damage Liability Guarantee
                </h4>
                <p>
                  Service Partners agree to accountability for accidental damage during service execution, backed by Fykzi&apos;s 24-hour safety escrow and claims protection up to ₹10,000.
                </p>
              </div>
              <div>
                <h4 className={`font-bold text-sm mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  4. Jurisdiction
                </h4>
                <p>
                  These terms are governed by the laws of India, with exclusive jurisdiction in the competent courts of Ernakulam/Kochi, Kerala.
                </p>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs transition-colors cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  );
};
