"use client";
import { useRef, useState } from "react";
import { subirImagenPagina } from "./acciones";

/** Campo del editor para subir una foto desde la computadora o el celular. */
export function CampoImagen({ value, onChange, field, readOnly }: { value: string; onChange: (v: string) => void; field: { label?: string }; readOnly?: boolean }) {
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function elegir(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    setError("");
    if (archivo.size > 5 * 1024 * 1024) { setError("La foto pesa más de 5 MB"); return; }
    setSubiendo(true);
    const f = new FormData();
    f.set("archivo", archivo);
    const r = await subirImagenPagina(f);
    setSubiendo(false);
    if (input.current) input.current.value = "";
    if (r.error) setError(r.error);
    else if (r.url) onChange(r.url);
  }

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <span style={{ fontSize: 14, fontWeight: 600 }}>{field.label}</span>
      {value
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={value} alt="" style={{ width: "100%", maxHeight: 160, objectFit: "cover", borderRadius: 6, border: "1px solid #e6e4df" }} />
        : <div style={{ padding: 16, textAlign: "center", border: "1px dashed #c9c6bf", borderRadius: 6, fontSize: 13, color: "#5b606b" }}>Sin foto</div>}
      {!readOnly && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <label style={{ cursor: "pointer", padding: "8px 12px", borderRadius: 6, background: "#16181d", color: "#fff", fontSize: 13, fontWeight: 600 }}>
            {subiendo ? "Subiendo…" : value ? "Cambiar foto" : "Subir foto"}
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={elegir} disabled={subiendo} style={{ display: "none" }} />
          </label>
          {value && <button type="button" onClick={() => onChange("")} style={{ padding: "8px 12px", borderRadius: 6, border: "1px solid #e6e4df", background: "#fff", fontSize: 13 }}>Quitar</button>}
        </div>
      )}
      {error && <span role="alert" style={{ color: "#b42318", fontSize: 13 }}>{error}</span>}
    </div>
  );
}
