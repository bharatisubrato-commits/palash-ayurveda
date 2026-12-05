import React, { useState } from 'react';
import { Mail, MapPin, Phone, Send } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export function ContactPage() {
  const { siteContent, user, showToast } = useStore();
  const [name, setName] = useState(user?.displayName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2 || !email.includes('@') || message.trim().length < 5) {
      showToast('Please complete all required inquiry fields.', 'error');
      return;
    }

    setSubmitting(true);
    const inquiryId = `inq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      await setDoc(doc(db, 'contactInquiries', inquiryId), {
        name: name.trim().slice(0, 100),
        email: email.trim().slice(0, 200),
        phone: phone.trim().slice(0, 20),
        subject: subject.trim().slice(0, 140) || 'Ayurvedic Formulation Inquiry',
        message: message.trim().slice(0, 1500),
        status: 'new',
        createdAt: serverTimestamp(),
      });
      setSubmitted(true);
      setSubject('');
      setMessage('');
      showToast('Your message has been sent to our Ayurvedic care team.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `contactInquiries/${inquiryId}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <SeoHead
        title="Contact & Ayurvedic Consultation | Palash Ayurveda"
        description="Reach out to Palash Ayurveda for personalized hair & skin ritual guidance, order support, or wholesale inquiries."
        canonicalPath="/contact"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#B68D40] font-semibold mb-2">
              Customer &amp; Herbalist Support
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#14281D]">
              Connect with Palash Ayurveda
            </h1>
            <p className="mt-3 text-sm text-[#4A5D52] leading-relaxed">
              Questions about choosing the right hair growth oil, scalp cleanser, or seasonal immunity ritual? Our team responds within 24 business hours.
            </p>
          </div>

          <div className="bg-white border border-[#E2DACB] rounded-xl p-6 space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#1B4332] mt-1 shrink-0" />
              <div>
                <p className="font-semibold text-[#14281D]">Email Support</p>
                <p className="text-[#4A5D52]">{siteContent.supportEmail}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#1B4332] mt-1 shrink-0" />
              <div>
                <p className="font-semibold text-[#14281D]">Customer Care (Mon–Sat, 10 AM – 6 PM IST)</p>
                <p className="text-[#4A5D52] font-mono">{siteContent.supportPhone}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#1B4332] mt-1 shrink-0" />
              <div>
                <p className="font-semibold text-[#14281D]">Apothecary Studio</p>
                <p className="text-[#4A5D52]">{siteContent.storeAddress}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E2DACB] rounded-2xl p-8">
          <h2 className="font-display text-2xl font-semibold text-[#14281D] mb-5">
            Send an Inquiry
          </h2>

          {submitted && (
            <div className="mb-6 p-4 rounded-xl bg-[#F3EFE4] border border-[#1B4332]/30 text-sm text-[#14281D]">
              Thank you for writing to us. Your message has been logged and our care specialist will reply shortly.
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1.5">
                  Your Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={100}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1.5">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={200}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1.5">
                  Phone Number (Optional)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={20}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1.5">
                  Subject *
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  maxLength={140}
                  placeholder="Hair care routine recommendation"
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A5D52] mb-1.5">
                Message *
              </label>
              <textarea
                required
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={1500}
                placeholder="Tell us about your hair/skin concern or order number..."
                className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#1B4332] text-white text-sm font-medium rounded-lg hover:bg-[#14281D] disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Sending...' : 'Send Message'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
