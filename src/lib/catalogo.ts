export type Ministerio = { id: string; nome: string; ordem: number };

export type Musica = {
  id: string;
  titulo: string;
  artista: string;
  ministerio_id: string;
  tom_original: string;
  tom_modificado: string | null;
  video_url: string | null;
  letra: string;
  informacoes_adicionais: string | null;
  created_at: string;
  updated_at: string;
  ministerio?: Ministerio;
};

export type Perfil = { id: string; papel: "geral" | "ministerio"; ministerio_id: string | null };

export const TONS = ["C", "C#", "Cm", "C#m", "D", "D#", "Dm", "D#m", "E", "Em", "F", "F#", "Fm", "F#m", "G", "G#", "Gm", "G#m", "A", "A#", "Am", "A#m", "B", "Bm"];

export function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function youtubeEmbed(url: string | null) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    let id = parsed.hostname.includes("youtu.be") ? parsed.pathname.slice(1) : parsed.searchParams.get("v");
    if (!id && parsed.pathname.includes("/embed/")) id = parsed.pathname.split("/embed/")[1];
    return id ? `https://www.youtube-nocookie.com/embed/${id.split("/")[0]}` : null;
  } catch { return null; }
}

export function urlYoutubeValida(valor: string) {
  if (!valor) return true;
  try {
    const host = new URL(valor).hostname.replace("www.", "");
    return host === "youtube.com" || host === "m.youtube.com" || host === "youtu.be";
  } catch { return false; }
}
