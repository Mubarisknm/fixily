import React, { useState } from 'react';
import { ShieldCheck, Phone, Mail, MapPin, MessageSquare, Lock } from 'lucide-react';
import { ThemeMode, AppLanguage } from '../types';
import { useTranslation } from '../utils/translations';
import { FykziLogo } from './FykziLogo';
import { LegalPolicyModal, LegalPolicyType } from './LegalPolicyModal';

interface LegalFooterProps {
  theme: ThemeMode;
  language: AppLanguage;
  onOpenCancellationPolicy: () => void;
  onOpenPartnerLogin: () => void;
}

export const LegalFooter: React.FC<LegalFooterProps> = ({
  theme,
  language,
  onOpenCancellationPolicy,
  onOpenPartnerLogin
}) => {
  const { t } = useTranslation(language);
  const isDark = theme === 'dark';

  const [activeModal, setActiveModal] = useState<LegalPolicyType>(null);

  return (
    <>
      <footer className={`border-t py-12 transition-colors duration-200 ${
        isDark ? 'bg-slate-950 border-slate-900 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
      }`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          
          {/* Main Footer Columns */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            
            {/* Col 1: Brand & Kerala Trust */}
            <div className="space-y-3">
              <FykziLogo isDark={isDark} size="md" variant="full" />
              <p className="text-xs leading-relaxed">
                Kerala's premier doorstep service platform. Certified freelance specialists with police clearance (PCC) documents checked by Fykzi and 100% damage liability guarantee.
              </p>
              <div className="flex items-center space-x-2 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="w-4 h-4" />
                <span>DPDP Act 2023 Compliant Platform</span>
              </div>
            </div>

            {/* Col 2: Consumer Protection & Policies */}
            <div className="space-y-3">
              <h4 className={`text-xs font-black uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Consumer Protection
              </h4>
              <ul className="space-y-2 text-xs">
                <li>
                  <button
                    onClick={onOpenCancellationPolicy}
                    className="hover:text-blue-600 dark:hover:text-blue-400 text-left transition-colors"
                  >
                    • Cancellation &amp; Refund Policy
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setActiveModal('terms')}
                    className="hover:text-blue-600 dark:hover:text-blue-400 text-left transition-colors"
                  >
                    • Terms of Service &amp; Damage Liability
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setActiveModal('privacy')}
                    className="hover:text-blue-600 dark:hover:text-blue-400 text-left transition-colors"
                  >
                    • Privacy Policy (DPDP &amp; Aadhaar Masking)
                  </button>
                </li>
                <li>
                  <button
                    onClick={onOpenCancellationPolicy}
                    className="hover:text-blue-600 dark:hover:text-blue-400 text-left transition-colors"
                  >
                    • 24-Hour Dispute Hold &amp; Escrow
                  </button>
                </li>
              </ul>
            </div>

            {/* Col 3: Contact & Grievance Redressal */}
            <div className="space-y-3">
              <h4 className={`text-xs font-black uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Contact &amp; Grievance
              </h4>
              <div className="space-y-2 text-xs">
                <div className="flex items-start space-x-2">
                  <MapPin className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <span>Phase II, Carnival Infopark, Kakkanad, Kochi, Kerala — 682030</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Phone className="w-4 h-4 text-blue-600 shrink-0" />
                  <a href="tel:+914842901234" className="hover:underline font-bold">
                    +91 484 290 1234 (Kochi HQ)
                  </a>
                </div>
                <div className="flex items-center space-x-2">
                  <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                  <a href="https://wa.me/919895000112" target="_blank" rel="noreferrer" className="hover:underline font-bold text-emerald-600 dark:text-emerald-400">
                    WhatsApp: +91 98950 00112
                  </a>
                </div>
                <div className="flex items-center space-x-2">
                  <Mail className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>grievance@fykzi.in (Grievance Officer: Deepa Nair)</span>
                </div>
              </div>
            </div>

            {/* Col 4: Service Partner Portal */}
            <div className="space-y-3">
              <h4 className={`text-xs font-black uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Service Partners
              </h4>
              <p className="text-[11px] leading-relaxed">
                Dedicated workspace for verified Kerala technicians and service professionals.
              </p>
              <div className="space-y-2 pt-1">
                <button
                  onClick={onOpenPartnerLogin}
                  className="w-full py-2 px-3 rounded-xl border border-blue-500/30 text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 font-bold text-xs transition-colors flex items-center justify-between cursor-pointer"
                >
                  <span>Service Partner Portal</span>
                  <Lock className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

          </div>

          {/* Bottom Bar */}
          <div className="pt-8 border-t border-slate-200 dark:border-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <div className="text-center sm:text-left">
              © {new Date().getFullYear()} Fykzi Technologies Pvt Ltd. All rights reserved. • Built for Kerala.
            </div>

            <div className="flex items-center space-x-4 text-[11px]">
              <span>GSTIN: 32AABCF8912K1Z9</span>
              <span>•</span>
              <span>Kerala Police PCC Checked</span>
              <span>•</span>
              <span>RBI DPDP Compliant</span>
            </div>
          </div>

        </div>
      </footer>

      <LegalPolicyModal
        policyType={activeModal}
        onClose={() => setActiveModal(null)}
        theme={theme}
      />
    </>
  );
};
