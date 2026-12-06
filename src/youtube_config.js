// URL del servicio de YouTube que vive en mrturizo/tenis-vision.
// Aún no está desplegado: déjala vacía y la página lo dice con claridad.
// Cuando exista, escribe aquí la MISMA base (sin barra final) que use tenis-vision.
// También se puede pisar sin editar este archivo:
//   window.BIO3D_YOUTUBE = { api, token, tokenHeader }
//   o la dirección de la página: ?api=https://…&token=…
export const YOUTUBE_API_REMOTA = "";

export const youtubeConfig = {
  api: YOUTUBE_API_REMOTA,
  token: "",
  tokenHeader: "Authorization",
  timeoutMs: 180000,
  intervaloMs: 700,
};
