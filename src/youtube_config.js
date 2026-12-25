// El servicio corre en el PC de Martín y sale por un túnel de Cloudflare
// (https://….trycloudflare.com), cuya dirección cambia en cada arranque.
// No hace falta escribirla aquí: iniciar.bat abre la página con ?api=,
// y el panel la guarda. El token se escribe en el panel; si llega ?token=,
// se guarda y se borra de la barra. Esta constante queda vacía a propósito.
// Opcional, y solo si es un túnel, localhost o 127.0.0.1:
//   window.BIO3D_YOUTUBE = { api, token, tokenHeader }
export const YOUTUBE_API_REMOTA = "";

export const youtubeConfig = {
  api: YOUTUBE_API_REMOTA,
  token: "",
  tokenHeader: "Authorization",
  timeoutMs: 180000,
  intervaloMs: 700,
};
