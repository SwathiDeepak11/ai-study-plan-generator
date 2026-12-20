import api, { errorMessage } from "./axios";

// Downloads a file from the backend. A normal link cannot send the login token, so we fetch it with Axios.
export async function downloadFile(url, filename, params) {
  let response;
  try {
    response = await api.get(url, { responseType: "blob", params });
  } catch (error) {
    let message = errorMessage(error);
    if (error.response?.data instanceof Blob) {
      try {
        message = JSON.parse(await error.response.data.text()).detail || message;
      } catch {
        // keep the default message
      }
    }
    throw new Error(message);
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(response.data);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
}