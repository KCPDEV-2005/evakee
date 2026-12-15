import React, { useState } from 'react';
import API_BASE from '../config/api';

const SERVICES = [
  'Logo Design',
  'Brand Identity',
  'Visual Identity',
  'Web Design and Development',
  'Other',
];

export default function ContactInquiryForm({ currentLang = 'en' }) {
  const [formData, setFormData] = useState({
    name: '',
    company: '',
    phone: '',
    email: '',
    budgetAmount: 15, // in thousands (5 - 100)
    isCustomBudget: false,
    customBudgetValue: '',
    service: 'Brand Identity',
    message: '',
  });

  const [status, setStatus] = useState({
    submitting: false,
    success: false,
    error: null,
  });

  const isIt = currentLang === 'it';

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ submitting: true, success: false, error: null });

    // Validate Indian phone number if provided
    if (formData.phone && formData.phone.trim()) {
      const cleanedPhone = formData.phone.replace(/[\s\-\(\)]/g, '');
      const indianPhoneRegex = /^(?:\+91|91|0)?[6-9]\d{9}$/;
      if (!indianPhoneRegex.test(cleanedPhone)) {
        setStatus({
          submitting: false,
          success: false,
          error: isIt
            ? 'Inserisci un numero di cellulare indiano valido a 10 cifre (es. +91 98765 43210).'
            : 'Please enter a valid 10-digit Indian phone number (e.g. +91 98765 43210 or 9876543210).',
        });
        return;
      }
    }

    const finalBudget = formData.isCustomBudget
      ? formData.customBudgetValue.trim() || 'Custom'
      : Number(formData.budgetAmount) >= 100
        ? '₹1L+'
        : `₹${formData.budgetAmount}k - ${Number(formData.budgetAmount) + 5 >= 100 ? '₹1L' : `₹${Number(formData.budgetAmount) + 5}k`}`;

    const payload = {
      name: formData.name,
      company: formData.company,
      phone: formData.phone,
      email: formData.email,
      budget: finalBudget,
      isCustomBudget: formData.isCustomBudget,
      service: formData.service,
      message: formData.message,
    };

    try {
      const res = await fetch(`${API_BASE}/inquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit inquiry');
      }

      setStatus({ submitting: false, success: true, error: null });
      setFormData({
        name: '',
        company: '',
        phone: '',
        email: '',
        budgetAmount: 15,
        isCustomBudget: false,
        customBudgetValue: '',
        service: 'Brand Identity',
        message: '',
      });
    } catch (err) {
      console.error('[Inquiry Submit Error]:', err);
      setStatus({ submitting: false, success: false, error: err.message });
    }
  };

  return (
    <section className="contact-inquiry">
      <div className="contact-inquiry__container">
        <div className="contact-inquiry__header">
          <span className="contact-inquiry__tag">
            {isIt ? 'INVIA UNA RICHIESTA' : 'START A PROJECT'}
          </span>
          <h2 className="contact-inquiry__title">
            {isIt
              ? 'Raccontaci della tua visione'
              : 'Let’s Build Something Meaningful Together!'}
          </h2>
          <p className="contact-inquiry__subtitle">
            {isIt
              ? 'Compila il modulo sottostante e ti risponderemo entro 24 ore lavorative.'
              : 'Share a few details about your project, and we’ll get back to you within 24 business hours.'}
          </p>
        </div>

        {status.success ? (
          <div className="contact-inquiry__success-box">
            <div className="contact-inquiry__success-icon">✓</div>
            <h3>{isIt ? 'Grazie per il tuo messaggio!' : 'Thank you for reaching out!'}</h3>
            <p>
              {isIt
                ? 'Abbiamo ricevuto la tua richiesta e ti contatteremo al più presto.'
                : 'Your inquiry has been received. Our team will review your project details and get in touch shortly.'}
            </p>
            <button
              type="button"
              className="contact-inquiry__reset-btn"
              onClick={() => setStatus({ submitting: false, success: false, error: null })}
            >
              {isIt ? 'Invia un’altra richiesta' : 'Send another inquiry'}
            </button>
          </div>
        ) : (
          <form className="contact-inquiry__form" onSubmit={handleSubmit}>
            {status.error && (
              <div className="contact-inquiry__alert error">
                <span>!</span> {status.error}
              </div>
            )}

            {/* Row 1: Name & Brand / Company */}
            <div className="contact-inquiry__row">
              <div className="contact-inquiry__field">
                <label htmlFor="inq-name">
                  {isIt ? 'Nome completo' : 'Full Name'} <span className="req">*</span>
                </label>
                <input
                  id="inq-name"
                  type="text"
                  name="name"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  placeholder={isIt ? 'Mario Rossi' : 'Enter your full name'}
                  autoComplete="name"
                />
              </div>

              <div className="contact-inquiry__field">
                <label htmlFor="inq-company">
                  {isIt ? 'Brand / Azienda' : 'Brand / Company Name'}
                </label>
                <input
                  id="inq-company"
                  type="text"
                  name="company"
                  value={formData.company}
                  onChange={handleChange}
                  placeholder={isIt ? 'Acme Studio' : 'Enter your brand or company name'}
                  autoComplete="organization"
                />
              </div>
            </div>

            {/* Row 2: Phone & Email */}
            <div className="contact-inquiry__row">
              <div className="contact-inquiry__field">
                <label htmlFor="inq-phone">
                  {isIt ? 'Numero di telefono (India)' : 'Phone Number'}
                </label>
                <input
                  id="inq-phone"
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="+91 XXXXX XXXXX"
                  autoComplete="tel"
                />
              </div>

              <div className="contact-inquiry__field">
                <label htmlFor="inq-email">
                  {isIt ? 'Email / Gmail' : 'Email Address'} <span className="req">*</span>
                </label>
                <input
                  id="inq-email"
                  type="email"
                  name="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
              </div>
            </div>

            {/* Row 3: Service Selection Dropdown */}
            <div className="contact-inquiry__field full-width">
              <label htmlFor="inq-service">
                {isIt ? 'Servizio richiesto' : 'What Services Do You Need?'} <span className="req">*</span>
              </label>
              <div className="contact-inquiry__select-wrapper">
                <select
                  id="inq-service"
                  name="service"
                  value={formData.service}
                  onChange={handleChange}
                >
                  {SERVICES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Row 4: Budget Slider & Custom Option */}
            <div className="contact-inquiry__field full-width budget-box">
              <div className="budget-box__top">
                <label>
                  {isIt ? 'Budget stimato' : 'Your Estimated Budget'}
                </label>
                <label className="budget-box__custom-toggle">
                  <input
                    type="checkbox"
                    name="isCustomBudget"
                    checked={formData.isCustomBudget}
                    onChange={handleChange}
                  />
                  <span>{isIt ? 'Importo personalizzato' : 'Custom budget'}</span>
                </label>
              </div>

              {!formData.isCustomBudget ? (
                <div className="budget-box__slider-wrap">
                  <div className="budget-box__value-badge">
                    {Number(formData.budgetAmount) >= 100
                      ? '₹1L+'
                      : `₹${formData.budgetAmount}k — ${Number(formData.budgetAmount) + 5 >= 100 ? '₹1L' : `₹${Number(formData.budgetAmount) + 5}k`}`}
                  </div>
                  <input
                    type="range"
                    name="budgetAmount"
                    min="5"
                    max="100"
                    step="5"
                    value={formData.budgetAmount}
                    onChange={handleChange}
                    className="budget-box__range"
                  />
                  <div className="budget-box__range-labels">
                    <span>₹5k</span>
                    <span>₹30k</span>
                    <span>₹50k — ₹1L</span>
                    <span>₹1L+</span>
                  </div>
                </div>
              ) : (
                <div className="budget-box__custom-input-wrap">
                  <input
                    type="text"
                    name="customBudgetValue"
                    value={formData.customBudgetValue}
                    onChange={handleChange}
                    placeholder={isIt ? 'Es. ₹75k+, oppure flessibile' : 'e.g. ₹75,000+ or flexible'}
                    className="budget-box__custom-input"
                  />
                </div>
              )}
            </div>

            {/* Row 5: Message */}
            <div className="contact-inquiry__field full-width">
              <label htmlFor="inq-message">
                {isIt ? 'Messaggio / Dettagli del progetto' : 'Tell Us About Your Project'}
              </label>
              <textarea
                id="inq-message"
                name="message"
                rows="5"
                value={formData.message}
                onChange={handleChange}
                placeholder={
                  isIt
                    ? 'Parlaci del tuo brand, obiettivi, tempistiche desiderate...'
                    : 'Tell us about your brand, goals, scope, and expected timeline...'
                }
              />
            </div>

            {/* Submit Button */}
            <div className="contact-inquiry__footer">
              <button
                type="submit"
                className="contact-inquiry__submit-btn"
                disabled={status.submitting}
              >
                {status.submitting
                  ? (isIt ? 'Invio in corso...' : 'Submitting inquiry...')
                  : (isIt ? 'Invia richiesta' : 'Send inquiry')}
                <span className="arrow-icon">→</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

