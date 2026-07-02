export default function Alert({ type = "info", message }) {
  if (!message) return null;
  return <div className={`alert alert-${type}`}>{message}</div>;
}

export function extractErrorMessage(error) {
  if (error?.response?.data) {
    const data = error.response.data;
    if (typeof data === "string") return data;
    if (data.message) return data.message;
  }
  if (error?.message) return error.message;
  return "Something went wrong. Please try again.";
}
