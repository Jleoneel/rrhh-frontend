// N-07 — Archivos protegidos: se piden con la cabecera Authorization y se abren
// o guardan ya recibidos, sin poner el token en la URL.
import Swal from "sweetalert2";
import api from "./axios";
import { esVisible, mensajeDeError } from "./archivoSeguro";

const BASE = import.meta.env.VITE_API_URL || "";
const pedir = (ruta) => api.get(ruta, { baseURL: BASE, responseType: "blob" });

async function avisar(error) {
  Swal.fire({
    icon: "error",
    title: "No se pudo abrir el archivo",
    text: await mensajeDeError(error),
    confirmButtonColor: "#ef4444",
  });
}

function guardar(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Abre en otra pestaña un archivo de /uploads (PDF o imagen; otro tipo se descarga). */
export async function abrirArchivo(ruta) {
  if (!ruta) return;
  // La pestaña se abre dentro del clic; después el navegador la bloquearía.
  const pestana = window.open("", "_blank");
  if (pestana) pestana.opener = null;
  try {
    const { data } = await pedir(ruta);
    if (pestana && esVisible(data.type)) {
      const url = URL.createObjectURL(data);
      pestana.location.replace(url);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      return;
    }
    pestana?.close();
    guardar(data, ruta.split("/").pop());
  } catch (error) {
    pestana?.close();
    await avisar(error);
  }
}

/** Descarga un archivo de la API (ruta completa, con /api) con el nombre dado. */
export async function descargarArchivo(ruta, nombre) {
  try {
    const { data } = await pedir(ruta);
    guardar(data, nombre);
  } catch (error) {
    await avisar(error);
  }
}
