import { useState } from "react";
import { useLocation } from "react-router-dom";
import apiClient from "../api/client";
import { useAuth } from "../context/AuthContext";
import Alert, { extractErrorMessage } from "../components/Alert";

export default function BookTicket() {
  const { user } = useAuth();
  const location = useLocation();

  const [form, setForm] = useState({
    trainId: location.state?.trainId || "",
    passengerName: "",
    age: "",
    startDate: "",
  });
  const [error, setError] = useState("");
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setTicket(null);

    if (!user.id) {
      setError(
        "Your account id isn't available yet — the backend needs to return the user id at login before booking can work."
      );
      return;
    }

    setLoading(true);
    try {
      const payload = {
        userId: user.id,
        trainId: Number(form.trainId),
        passengerName: form.passengerName,
        age: Number(form.age),
        startDate: form.startDate,
      };
      const response = await apiClient.post("/public/bookTicket", payload);
      setTicket(response.data);
      setForm({ trainId: "", passengerName: "", age: "", startDate: "" });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <h1>Book a Ticket</h1>
      <Alert type="error" message={error} />

      {ticket && (
        <div className="ticket-card">
          <h3>Booking confirmed</h3>
          <p>PNR: <strong>{ticket.pnr}</strong></p>
          <p>{ticket.trainName} — {ticket.source} to {ticket.destination}</p>
          <p>Passenger: {ticket.passengerName}</p>
          <p>Date: {ticket.startDate}</p>
          <p>Status: {ticket.status}</p>
        </div>
      )}

      <form className="stacked-form" onSubmit={handleSubmit}>
        <label>
          Train ID
          <input name="trainId" value={form.trainId} onChange={handleChange} required />
        </label>
        <label>
          Passenger Name
          <input
            name="passengerName"
            value={form.passengerName}
            onChange={handleChange}
            required
          />
        </label>
        <label>
          Age
          <input
            type="number"
            name="age"
            value={form.age}
            onChange={handleChange}
            required
            min={1}
          />
        </label>
        <label>
          Travel Date
          <input
            type="date"
            name="startDate"
            value={form.startDate}
            onChange={handleChange}
            required
          />
        </label>
        <button className="btn-primary" type="submit" disabled={loading}>
          {loading ? "Booking..." : "Confirm Booking"}
        </button>
      </form>
    </div>
  );
}
