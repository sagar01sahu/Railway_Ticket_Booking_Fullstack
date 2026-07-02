import { useEffect, useState } from "react";
import apiClient from "../api/client";
import Alert, { extractErrorMessage } from "../components/Alert";

const initialTrain = {
  trainNumber: "",
  trainName: "",
  source: "",
  destination: "",
  departureTime: "",
  arrivalTime: "",
  totalSeats: "",
};

export default function AdminPanel() {
  const [tab, setTab] = useState("trains");
  const [trains, setTrains] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [form, setForm] = useState(initialTrain);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadTrains() {
    try {
      const response = await apiClient.get("/admin/allTrains");
      setTrains(response.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  async function loadTickets() {
    try {
      const response = await apiClient.get("/admin/allTickets");
      setTickets(response.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  useEffect(() => {
    if (tab === "trains") loadTrains();
    if (tab === "tickets") loadTickets();
  }, [tab]);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleCreateTrain(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      await apiClient.post("/admin/createTrain", {
        ...form,
        totalSeats: Number(form.totalSeats),
      });
      setSuccess("Train created successfully.");
      setForm(initialTrain);
      loadTrains();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <h1>Admin Panel</h1>

      <div className="tab-bar">
        <button
          className={tab === "trains" ? "tab active" : "tab"}
          onClick={() => setTab("trains")}
        >
          Trains
        </button>
        <button
          className={tab === "tickets" ? "tab active" : "tab"}
          onClick={() => setTab("tickets")}
        >
          Tickets
        </button>
        <button
          className={tab === "create" ? "tab active" : "tab"}
          onClick={() => setTab("create")}
        >
          Add Train
        </button>
      </div>

      <Alert type="error" message={error} />
      <Alert type="success" message={success} />

      {tab === "trains" && (
        <table className="data-table">
          <thead>
            <tr>
              <th>Number</th>
              <th>Name</th>
              <th>Route</th>
              <th>Departs</th>
              <th>Arrives</th>
              <th>Seats</th>
            </tr>
          </thead>
          <tbody>
            {trains.map((t) => (
              <tr key={t.id}>
                <td>{t.trainNumber}</td>
                <td>{t.trainName}</td>
                <td>{t.source} → {t.destination}</td>
                <td>{t.departureTime}</td>
                <td>{t.arrivalTime}</td>
                <td>{t.availableSeats}/{t.totalSeats}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {tab === "tickets" && (
        <table className="data-table">
          <thead>
            <tr>
              <th>PNR</th>
              <th>Passenger</th>
              <th>Age</th>
              <th>Journey Date</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((t) => (
              <tr key={t.id}>
                <td>{t.pnr}</td>
                <td>{t.passengerName}</td>
                <td>{t.passengerAge}</td>
                <td>{t.journeyDate}</td>
                <td>{t.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {tab === "create" && (
        <form className="stacked-form" onSubmit={handleCreateTrain}>
          <label>
            Train Number
            <input name="trainNumber" value={form.trainNumber} onChange={handleChange} required />
          </label>
          <label>
            Train Name
            <input name="trainName" value={form.trainName} onChange={handleChange} required />
          </label>
          <label>
            Source
            <input name="source" value={form.source} onChange={handleChange} required />
          </label>
          <label>
            Destination
            <input name="destination" value={form.destination} onChange={handleChange} required />
          </label>
          <label>
            Departure Time
            <input
              type="time"
              step="1"
              name="departureTime"
              value={form.departureTime}
              onChange={handleChange}
              required
            />
          </label>
          <label>
            Arrival Time
            <input
              type="time"
              step="1"
              name="arrivalTime"
              value={form.arrivalTime}
              onChange={handleChange}
              required
            />
          </label>
          <label>
            Total Seats
            <input
              type="number"
              name="totalSeats"
              value={form.totalSeats}
              onChange={handleChange}
              required
              min={1}
            />
          </label>
          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? "Creating..." : "Create Train"}
          </button>
        </form>
      )}
    </div>
  );
}
