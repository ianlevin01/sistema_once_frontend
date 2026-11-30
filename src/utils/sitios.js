// Webs desde las que pueden llegar pedidos además de la tienda principal (Oncepuntos).
// La clave es el valor que se guarda en web_orders.sitio_origen; el valor es lo que se muestra.
export const SITIOS_WEB = {
  masxmenos: "masXmenos",
};

export const etiquetaSitio = (codigo) => SITIOS_WEB[codigo] || null;

// Estilo de la etiqueta que acompaña a los pedidos de otra web
export const estiloEtiquetaSitio = {
  fontSize: 10,
  fontFamily: "var(--font-mono)",
  fontWeight: 700,
  background: "#7c3aed",
  color: "#fff",
  borderRadius: 3,
  padding: "1px 6px",
  whiteSpace: "nowrap",
};
