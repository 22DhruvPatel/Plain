import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  formatCadPrice,
  type ServiceOffering,
} from "../../lib/service-catalog/listServiceOfferings.ts";
import type {
  CreateRequestInput,
  RequestUrgency,
} from "../../lib/service-requests/createRequest.ts";

interface ServiceRequestFormProps {
  offerings: ServiceOffering[];
  onSubmit: (input: CreateRequestInput) => Promise<void>;
  initialServiceId?: string;
  timeZone?: string;
}

export function ServiceRequestForm({
  offerings,
  onSubmit,
  initialServiceId = "",
  timeZone,
}: ServiceRequestFormProps) {
  const [serviceId, setServiceId] = useState(initialServiceId);
  const [needSummary, setNeedSummary] = useState("");
  const [urgency, setUrgency] = useState<RequestUrgency | "">("");
  const [preferredLocalTime, setPreferredLocalTime] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const selectedOffering = offerings.find((offering) => offering.id === serviceId);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError(null);
    setRequestError(null);
    if (!serviceId) {
      setValidationError("Select a service.");
      return;
    }
    if (!needSummary.trim() || needSummary.trim().length > 1000) {
      setValidationError("Describe what you need in 1 to 1000 characters.");
      return;
    }
    if (!urgency) {
      setValidationError("Select an urgency.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        serviceId,
        needSummary: needSummary.trim(),
        urgency,
        preferredLocalTime: preferredLocalTime || null,
      });
      setSubmitted(true);
    } catch (cause) {
      console.error("Customer request submission failed.", cause);
      setRequestError("We could not submit your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <section className="confirmation-card" role="status" aria-labelledby="request-received-title">
        <p className="eyebrow">Request received</p>
        <h2 id="request-received-title">Request received</h2>
        <p>Plain is matching your request automatically. Track its current status in My requests.</p>
        <p>Your preferred time is a request, not a confirmed appointment.</p>
        <p>No payment is collected for service requests.</p>
        <Link className="button-link" to="/customer/requests">View your requests</Link>
      </section>
    );
  }

  return (
    <form aria-label="New service request" noValidate onSubmit={handleSubmit}>
      {validationError && <p role="alert" className="form-error">{validationError}</p>}
      {requestError && <p role="alert" className="form-error">{requestError}</p>}

      <label htmlFor="request-service">Service</label>
      <select
        id="request-service"
        required
        value={serviceId}
        onChange={(event) => setServiceId(event.currentTarget.value)}
      >
        <option value="">Choose a fixed-price service</option>
        {offerings.map((offering) => (
          <option key={offering.id} value={offering.id}>{offering.name}</option>
        ))}
      </select>
      {selectedOffering && (
        <div className="service-summary" aria-live="polite">
          <p>{selectedOffering.customer_description}</p>
          <p className="service-price">{formatCadPrice(selectedOffering.fixed_price_cad_cents)}</p>
        </div>
      )}

      <label htmlFor="request-need">Describe what you need</label>
      <textarea
        id="request-need"
        required
        maxLength={1000}
        rows={5}
        aria-describedby="request-need-help"
        value={needSummary}
        onChange={(event) => setNeedSummary(event.currentTarget.value)}
      />
      <p className="field-help" id="request-need-help">
        Do not include passwords, credentials, or sensitive client information.
      </p>

      <label htmlFor="request-urgency">Urgency</label>
      <select
        id="request-urgency"
        required
        value={urgency}
        onChange={(event) => setUrgency(event.currentTarget.value as RequestUrgency | "")}
      >
        <option value="">Choose urgency</option>
        <option value="Low">Low</option>
        <option value="Normal">Normal</option>
        <option value="Urgent">Urgent</option>
      </select>

      <label htmlFor="request-preferred-time">Preferred local time (optional)</label>
      <input
        id="request-preferred-time"
        type="datetime-local"
        value={preferredLocalTime}
        onChange={(event) => setPreferredLocalTime(event.currentTarget.value)}
      />
      {timeZone && <p className="field-help">Times use your business time zone: {timeZone}.</p>}
      <p className="field-help">A preferred time is a request, not a confirmed appointment.</p>

      <button type="submit" disabled={submitting}>
        {submitting ? "Submitting..." : "Submit request"}
      </button>
      <p className="field-help">No payment is collected when you submit this request.</p>
    </form>
  );
}
