import { useState, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import { isValidIndianMobile, normalizeIndianMobile } from '../lib/crypto';
import { submitCustomerRequest } from '../lib/firestoreService';
import type {
  ContactDetails,
  CustomerSession,
  PreferredContactMethod,
} from '../types';

interface GeneralEnquiryModalProps {
  open: boolean;
  onClose: () => void;
  session: CustomerSession | null;
  savedContact: ContactDetails | null;
}

export function GeneralEnquiryModal({
  open,
  onClose,
  session,
  savedContact,
}: GeneralEnquiryModalProps) {
  const [category, setCategory] = useState<'General enquiry' | 'Custom requirement'>(
    'General enquiry'
  );
  const [customerName, setCustomerName] = useState(
    session?.name ?? savedContact?.name ?? ''
  );
  const [phone, setPhone] = useState(
    session?.mobile ?? savedContact?.phone ?? ''
  );
  const [email, setEmail] = useState('');
  const [preferredContactMethod, setPreferredContactMethod] =
    useState<PreferredContactMethod>('WhatsApp');
  const [intendedApplication, setIntendedApplication] = useState('');
  const [requiredQuantity, setRequiredQuantity] = useState('');
  const [budget, setBudget] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);
  const [submitId, setSubmitId] = useState(() =>
    `gen_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  );

  if (!open) return null;

  const handleClose = () => {
    setError(null);
    setSubmittedCode(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (customerName.trim().length < 2) {
      setError('Please enter your name.');
      return;
    }
    if (!isValidIndianMobile(phone)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address, or leave it blank.');
      return;
    }
    if (preferredContactMethod === 'Email' && !email.trim()) {
      setError('Please include your email address if you prefer email contact.');
      return;
    }
    if (message.trim().length < 6) {
      setError('Please share a brief note about what you are looking for.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitCustomerRequest({
        category,
        customerName: customerName.trim(),
        phone: normalizeIndianMobile(phone),
        email: email.trim() || undefined,
        preferredContactMethod,
        intendedApplication: intendedApplication.trim() || undefined,
        requiredQuantity: requiredQuantity.trim() || undefined,
        budget: budget.trim() || undefined,
        message: message.trim(),
        clientSubmitId: submitId,
      });
      setSubmittedCode(res.requestCode);
      setMessage('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to send your enquiry right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="general-enquiry-title"
    >
      <div className="w-full max-w-lg bg-white border border-[#EAEAEA] p-6 sm:p-8 relative my-8">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close enquiry modal"
          className="absolute right-4 top-4 p-1.5 text-[#888888] hover:text-[#111111] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {submittedCode ? (
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-[#111111]">
              <Check className="w-4 h-4" />
              <span>Request logged · {submittedCode}</span>
            </div>
            <h2
              id="general-enquiry-title"
              className="font-display font-bold text-2xl sm:text-3xl uppercase text-[#111111]"
            >
              Thank you, {customerName.trim()}.
            </h2>
            <p className="text-sm text-[#555555] leading-relaxed">
              Your {category.toLowerCase()} has been received by our Mumbai
              studio team. A textile specialist will reach out via{' '}
              {preferredContactMethod} with tailored recommendations.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setSubmittedCode(null);
                  setSubmitId(
                    `gen_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
                  );
                }}
                className="border border-[#111111] text-[#111111] px-4 py-2.5 text-xs font-medium cursor-pointer"
              >
                Send another enquiry
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="bg-[#111111] text-[#FFFFFF] px-5 py-2.5 text-xs font-medium cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#A7957E]">
              ALFY HOMES Concierge · Mumbai
            </p>
            <h2
              id="general-enquiry-title"
              className="mt-1 font-display font-bold text-2xl sm:text-3xl uppercase text-[#111111]"
            >
              General &amp; Custom Enquiry.
            </h2>
            <p className="mt-1.5 text-xs text-[#555555] leading-relaxed">
              Looking for hospitality yardage, motorised curtain tracks, or bespoke
              upholstery cloth? Send a brief directly to our staff team.
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4 text-xs">
              <div>
                <span className="block text-[#555555] mb-1.5">Enquiry type</span>
                <div className="grid grid-cols-2 border border-[#EAEAEA] bg-[#FAFAFA] p-0.5">
                  {(['General enquiry', 'Custom requirement'] as const).map(
                    (opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setCategory(opt)}
                        className={`py-2 font-medium cursor-pointer transition-colors ${
                          category === opt
                            ? 'bg-[#000000] text-white'
                            : 'text-[#555555] hover:text-[#111111]'
                        }`}
                      >
                        {opt}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-[#555555] mb-1">Full name *</span>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g., Rohan Mehta"
                    className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111]"
                  />
                </label>
                <label className="block">
                  <span className="block text-[#555555] mb-1">
                    Mobile number *
                  </span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="98200 12345"
                    className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-sm font-mono text-[#111111]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-[#555555] mb-1">
                    Email {preferredContactMethod === 'Email' ? '*' : '(optional)'}
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111]"
                  />
                </label>
                <label className="block">
                  <span className="block text-[#555555] mb-1">
                    Preferred contact method
                  </span>
                  <select
                    value={preferredContactMethod}
                    onChange={(e) =>
                      setPreferredContactMethod(
                        e.target.value as PreferredContactMethod
                      )
                    }
                    className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111]"
                  >
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Phone">Phone call</option>
                    <option value="Email">Email</option>
                  </select>
                </label>
              </div>

              {category === 'Custom requirement' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block">
                    <span className="block text-[#555555] mb-1">
                      Intended use
                    </span>
                    <input
                      type="text"
                      value={intendedApplication}
                      onChange={(e) => setIntendedApplication(e.target.value)}
                      placeholder="Sofa / Drapes"
                      className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111]"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[#555555] mb-1">
                      Approx. metres
                    </span>
                    <input
                      type="text"
                      value={requiredQuantity}
                      onChange={(e) => setRequiredQuantity(e.target.value)}
                      placeholder="e.g., 45 m"
                      className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111]"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[#555555] mb-1">
                      Target budget / m
                    </span>
                    <input
                      type="text"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      placeholder="₹1,200 – ₹2,500"
                      className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111]"
                    />
                  </label>
                </div>
              )}

              <label className="block">
                <span className="block text-[#555555] mb-1">
                  Your message or requirement *
                </span>
                <textarea
                  rows={3}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share room count, shade preference, timeline, or any specific mill / fabric notes..."
                  className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111]"
                />
              </label>

              {error && (
                <p
                  role="alert"
                  className="text-xs text-[#8A2C2C] bg-[#F9EDED] border border-[#E6C5C5] px-3 py-2"
                >
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="border border-[#EAEAEA] text-[#555555] hover:text-[#111111] px-4 py-2.5 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-[#000000] hover:bg-[#111111] disabled:opacity-50 text-white px-5 py-2.5 font-medium cursor-pointer"
                >
                  {submitting ? 'Sending...' : 'Send enquiry'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
