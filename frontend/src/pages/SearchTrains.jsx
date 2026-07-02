import { useState } from "react";
import { Link } from "react-router-dom";
import apiClient from "../api/client";
import Alert, { extractErrorMessage } from "../components/Alert";

export default function SearchTrains() {
  const [form, setForm] = useState({ source: "", destination: "" });
  const [trains, setTrains] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await apiClient.post("/public/getTrain", form);
      setTrains(response.data);
      setSearched(true);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <h1>Search Trains</h1>
      <form className="inline-form" onSubmit={handleSubmit}>
        <input
          name="source"
          placeholder="Source"
          value={form.source}
          onChange={handleChange}
          required
        />
        <input
          name="destination"
          placeholder="Destination"
          value={form.destination}
          onChange={handleChange}
          required
        />
        <button className="btn-primary" type="submit" disabled={loading}>
          {loading ? "Searching..." : "Search"}
        </button>
      </form>

      <Alert type="error" message={error} />

      {searched && trains.length === 0 && !error && (
        <p className="muted">No trains found for that route.</p>
      )}

      <div className="train-list">
        {trains.map((t) => (
          <div className="train-row" key={t.trainNumber}>
            <div>
              <strong>{t.trainName}</strong>
              <span className="muted"> #{t.trainNumber}</span>
            </div>
            <div>{t.departureTime} → {t.arrivalTime}</div>
            <div>{t.availableSeats} seats left</div>
            <Link className="btn-secondary" to="/book" state={{ trainId: t.id }}>
              Book
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
