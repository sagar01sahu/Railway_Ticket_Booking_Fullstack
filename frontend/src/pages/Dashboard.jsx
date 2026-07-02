import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Dashboard() {
  const { user } = useAuth();

  return (
    <div className="page">
      <h1>Welcome, {user.username}</h1>
      <p className="muted">Role: {user.role}</p>

      <div className="card-grid">
        <Link className="dashboard-card" to="/search">
          <h3>Search Trains</h3>
          <p>Find trains between a source and destination.</p>
        </Link>
        <Link className="dashboard-card" to="/book">
          <h3>Book a Ticket</h3>
          <p>Reserve a seat on an available train.</p>
        </Link>
        {user.role === "ROLE_ADMIN" && (
          <Link className="dashboard-card" to="/admin">
            <h3>Admin Panel</h3>
            <p>Add trains and review all bookings.</p>
          </Link>
        )}
      </div>
    </div>
  );
}
